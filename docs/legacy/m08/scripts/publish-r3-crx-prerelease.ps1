# Build and optionally publish JingSou signed CRX3 + compact ZIP from immutable R3 source.
[CmdletBinding()]
param(
 [string]$SourceCommit='118f83ccf66aec8593a7fe555a523efabe763625',
 [string]$OutputDirectory='',
 [string]$PrivateKeyPath='',
 [switch]$AllowNewKey,
 [switch]$SkipRegression,
 [switch]$Publish,
 [string]$Tag='v1.21-m01-m08-r3-dev'
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
if ($SourceCommit -cnotmatch '^[0-9a-f]{40}$') { throw 'Invalid immutable SHA' }
if (-not $OutputDirectory) { $OutputDirectory=Join-Path $PSScriptRoot 'out-r3-crx' }
$OutputDirectory=[IO.Path]::GetFullPath($OutputDirectory)
foreach($exe in @('git','node','python')) {
 if(-not (Get-Command $exe -ErrorAction SilentlyContinue)) { throw "Missing executable: $exe" }
}
$pf86=[Environment]::GetEnvironmentVariable('ProgramFiles(x86)')
$candidates=@(
 (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
 (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
 (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
)
if($pf86) {
 $candidates+=Join-Path $pf86 'Google\Chrome\Application\chrome.exe'
 $candidates+=Join-Path $pf86 'Microsoft\Edge\Application\msedge.exe'
}
$browser=$candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if(-not $browser) { throw 'Chrome/Edge executable missing' }
if($PrivateKeyPath -and -not (Test-Path -LiteralPath $PrivateKeyPath)) { throw "Missing private key: $PrivateKeyPath" }
if(-not $PrivateKeyPath -and -not $AllowNewKey) {
 throw 'Supply -PrivateKeyPath to preserve extension ID, or explicitly -AllowNewKey for NEW TEST ID.'
}
if($Publish -and -not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'GitHub CLI gh required for -Publish' }
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$tmp=Join-Path $env:TEMP ('jingsou-r3-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
$oldCommit=$env:EXPECTED_SOURCE_COMMIT
$oldChannel=$env:JINGSOU_RELEASE_CHANNEL
try {
 $root=Join-Path $tmp 'source'
 & git clone --quiet --no-checkout 'https://github.com/hc1239154642-tech/-.git' $root
 if($LASTEXITCODE -ne 0) { throw 'git clone failed' }
 Push-Location $root
 try {
  & git checkout --quiet --detach $SourceCommit
  if($LASTEXITCODE -ne 0) { throw 'git checkout failed' }
  $head=(& git rev-parse HEAD).Trim()
  if($LASTEXITCODE -ne 0 -or $head -cne $SourceCommit) { throw "Source mismatch: $head" }
  $tree=(& git rev-parse 'HEAD^{tree}').Trim()
  $env:EXPECTED_SOURCE_COMMIT=$head
  $env:JINGSOU_RELEASE_CHANNEL='r3'
  if(-not $SkipRegression) {
   & node (Join-Path $root 'scripts\run-v1.21-full-regression.cjs')
   if($LASTEXITCODE -ne 0) { throw 'Regression failed: no candidate signed' }
   & python (Join-Path $root 'scripts\r3-build-provenance-test.py')
   if($LASTEXITCODE -ne 0) { throw 'Provenance test failed' }
  } else {
   Write-Warning 'Regression skipped: release notes MUST say NOT_RUN.'
  }
  $buildOut=Join-Path $tmp 'build'
  & python (Join-Path $root 'scripts\build-test-package.py') --output $buildOut --name jingsou-m08 --module M08
  if($LASTEXITCODE -ne 0) { throw 'Compact ZIP build failed' }
 } finally { Pop-Location }
 $report=Get-Content (Join-Path $buildOut 'BUILD-REPORT.json') -Raw -Encoding UTF8 | ConvertFrom-Json
 if($report.source_commit -cne $SourceCommit -or $report.source_tree -cne $tree -or $report.module -cne 'M08') { throw 'Build identity mismatch' }
 $zipPath=Join-Path $buildOut $report.archive
 if(-not (Test-Path -LiteralPath $zipPath)) { throw 'Missing built ZIP' }
 if((Get-FileHash -Algorithm SHA256 $zipPath).Hash.ToLowerInvariant() -cne $report.sha256.ToLowerInvariant()) { throw 'ZIP checksum mismatch' }
 $runtime=Join-Path $tmp 'runtime'
 Expand-Archive -LiteralPath $zipPath -DestinationPath $runtime -Force
 $m=Get-Content (Join-Path $runtime 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
 if($m.manifest_version -ne 3) { throw 'Manifest V3 required' }
 $argsChrome=@("--no-first-run","--pack-extension=$runtime")
 if($PrivateKeyPath) { $argsChrome+="--pack-extension-key=$([IO.Path]::GetFullPath($PrivateKeyPath))" }
 & $browser @argsChrome
 $crx="$runtime.crx"
 if(-not (Test-Path $crx)) { throw 'Browser did not generate CRX' }
 $bytes=[IO.File]::ReadAllBytes($crx)
 if($bytes.Length -lt 16 -or [Text.Encoding]::ASCII.GetString($bytes,0,4) -cne 'Cr24' -or [BitConverter]::ToUInt32($bytes,4) -ne 3) {
  throw 'Invalid CRX3 header'
 }
 $signer='Existing local key provided'
 $newKey="$runtime.pem"
 if(Test-Path -LiteralPath $newKey) {
  $signer='New signing key; NEW extension ID (not a seamless update)'
  $secureDir=Join-Path $HOME '.jingsou-private'
  New-Item -ItemType Directory -Force -Path $secureDir | Out-Null
  $destKey=Join-Path $secureDir ("r3-dev-"+$SourceCommit.Substring(0,12)+'.pem')
  if(Test-Path $destKey) { throw "Refusing to overwrite signing key: $destKey" }
  Move-Item -LiteralPath $newKey -Destination $destKey
  Write-Warning "PRIVATE KEY ONLY ON THIS COMPUTER: $destKey - never upload it to GitHub"
 }
 $base='JingSou-v1.21-M01-M08-R3-DEV-TEST-ONLY'
 $outCrx=Join-Path $OutputDirectory ($base+'.crx')
 $outZip=Join-Path $OutputDirectory ($base+'.zip')
 Copy-Item -LiteralPath $zipPath -Destination $outZip -Force
 Copy-Item -LiteralPath $crx -Destination $outCrx -Force
 $json=[ordered]@{
  stage='M01-M08 R3';source_commit=$SourceCommit;source_tree=$tree
  channel='DEV/TEST-ONLY/PRE-RELEASE';signing=$signer
  automatic_regression=$(if($SkipRegression){'NOT_RUN'}else{'PASS_LOCAL: full runner and provenance only'})
  chrome_edge_real_host='NOT_TESTED';stable=$false
 }
 $reportOut=Join-Path $OutputDirectory 'BUILD-REPORT-CRX.json'
 $json | ConvertTo-Json | Out-File -LiteralPath $reportOut -Encoding utf8
 $shaFile=Join-Path $OutputDirectory 'SHA256SUMS.txt'
 @($outCrx,$outZip) | ForEach-Object { '{0} *{1}' -f (Get-FileHash -Algorithm SHA256 -LiteralPath $_).Hash.ToLowerInvariant(),[IO.Path]::GetFileName($_) } | Out-File -LiteralPath $shaFile -Encoding ascii
 if($Publish) {
  & gh auth status
  if($LASTEXITCODE -ne 0) { throw 'GitHub CLI not authenticated' }
  $notes=Join-Path $tmp 'RELEASE-NOTES.txt'
  [IO.File]::WriteAllText($notes,"DEV pre-release TEST-ONLY. Source: $SourceCommit. Regression: $(if($SkipRegression){'NOT_RUN'}else{'PASS_LOCAL'}). Real host: NOT_TESTED. Signing: $signer.",[Text.Encoding]::UTF8)
  & gh release create $Tag $outCrx $outZip $shaFile $reportOut --repo 'hc1239154642-tech/-' --target $SourceCommit --title 'JingSou v1.21 M01-M08 R3 DEV TEST-ONLY' --notes-file $notes --prerelease
  if($LASTEXITCODE -ne 0) { throw 'GitHub release upload failed; files remain in local output folder' }
 }
 Write-Host "CRX3: $outCrx"
 Write-Host "Compact ZIP: $outZip"
 Write-Host "Checksums: $shaFile"
} finally {
 $env:EXPECTED_SOURCE_COMMIT=$oldCommit
 $env:JINGSOU_RELEASE_CHANNEL=$oldChannel
 if(Test-Path $tmp) { Remove-Item -LiteralPath $tmp -Force -Recurse -ErrorAction SilentlyContinue }
}
