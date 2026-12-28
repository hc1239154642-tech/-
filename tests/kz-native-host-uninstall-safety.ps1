$ErrorActionPreference = "Stop"
$OriginalLocalAppData = $env:LOCALAPPDATA
$TestRoot = Join-Path $env:TEMP ("jingsou-native-host-uninstall-" + [Guid]::NewGuid().ToString("N"))
$env:LOCALAPPDATA = $TestRoot
$HostName = "com.jingsou.kz_native_host"
$RegistryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"
$InstallDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeMessagingHost"
$ManifestPath = Join-Path $InstallDir "host-manifest.json"
$ExePath = Join-Path $InstallDir "JingSou.KzNativeHost.exe"
$TempDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeHost\Temp"
$UninstallScript = Join-Path $PSScriptRoot "..\tools\kz-native-host\uninstall.ps1"
$CreatedRegistry = $false
$CreatedTempJunction = $false
$CreatedInstallJunction = $false
$Assertions = 0

function Assert-True([bool]$Condition, [string]$Message) {
  $script:Assertions++
  if (-not $Condition) { throw "ASSERTION_FAILED: $Message" }
}
function Set-TestRegistration([string]$ManifestValue) {
  New-Item -Path $RegistryPath -Force | Out-Null
  Set-Item -Path $RegistryPath -Value $ManifestValue
  $script:CreatedRegistry = $true
}
function Invoke-ExpectedUninstallFailure([string]$ExpectedCode) {
  $caught = ""
  try { & $UninstallScript } catch { $caught = $_.Exception.Message }
  Assert-True ($caught.Contains($ExpectedCode)) "expected $ExpectedCode, got $caught"
}

if (Test-Path -LiteralPath $RegistryPath) {
  throw "TEST_SAFETY_ABORT: refusing to overwrite a pre-existing native host registration"
}
try {
  # Positive control: remove only an installation with exact registry, manifest,
  # executable and resolved-directory identity.
  New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
  New-Item -ItemType Directory -Force -Path $TempDir | Out-Null
  Set-Content -LiteralPath $ExePath -Value "test executable"
  $valid = [ordered]@{ name = $HostName; path = $ExePath; type = "stdio"; allowed_origins = @("chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/") }
  $valid | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $ManifestPath -Encoding utf8
  Set-TestRegistration $ManifestPath
  & $UninstallScript
  Assert-True (-not (Test-Path -LiteralPath $RegistryPath)) "valid registry key must be removed"
  Assert-True (-not (Test-Path -LiteralPath $InstallDir)) "valid owned install directory must be removed"
  Assert-True (-not (Test-Path -LiteralPath $TempDir)) "host temp directory must be removed"

  # Missing manifest must not turn an expected product directory into a
  # recursive-delete target.
  New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
  Set-Content -LiteralPath (Join-Path $InstallDir "user-data.txt") -Value "preserve"
  Set-TestRegistration $ManifestPath
  Invoke-ExpectedUninstallFailure "UNINSTALL_MANIFEST_MISSING"
  Assert-True (Test-Path -LiteralPath $RegistryPath) "missing-manifest registration must remain for repair"
  Assert-True (Test-Path -LiteralPath (Join-Path $InstallDir "user-data.txt")) "missing-manifest directory contents must be preserved"
  Remove-Item -LiteralPath $RegistryPath -Recurse -Force
  $CreatedRegistry = $false

  # A registry value outside the exact expected manifest path must fail closed.
  $outside = Join-Path $TestRoot "outside-manifest.json"
  Set-Content -LiteralPath $outside -Value "{}"
  Set-TestRegistration $outside
  Invoke-ExpectedUninstallFailure "UNINSTALL_REGISTRY_MANIFEST_PATH_MISMATCH"
  Assert-True (Test-Path -LiteralPath $RegistryPath) "foreign manifest registration must remain untouched"
  Assert-True (Test-Path -LiteralPath (Join-Path $InstallDir "user-data.txt")) "foreign registration must not delete install-directory data"
  Remove-Item -LiteralPath $RegistryPath -Recurse -Force
  $CreatedRegistry = $false

  # A manifest with a different host identity must never authorize deletion.
  Set-TestRegistration $ManifestPath
  $wrong = [ordered]@{ name = "other.native.host"; path = $ExePath; type = "stdio"; allowed_origins = @() }
  $wrong | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $ManifestPath -Encoding utf8
  Invoke-ExpectedUninstallFailure "UNINSTALL_MANIFEST_NAME_MISMATCH"
  Assert-True (Test-Path -LiteralPath $RegistryPath) "wrong-name registration must remain"
  Assert-True (Test-Path -LiteralPath (Join-Path $InstallDir "user-data.txt")) "wrong-name install directory contents must be preserved"

  # A correctly named manifest cannot authorize deletion when its executable
  # points outside the exact owned installation directory.
  $wrongPath = Join-Path $TestRoot "foreign-host.exe"
  Set-Content -LiteralPath $wrongPath -Value "foreign executable"
  $wrongExecutable = [ordered]@{ name = $HostName; path = $wrongPath; type = "stdio"; allowed_origins = @() }
  $wrongExecutable | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $ManifestPath -Encoding utf8
  Invoke-ExpectedUninstallFailure "UNINSTALL_MANIFEST_EXECUTABLE_PATH_MISMATCH"
  Assert-True (Test-Path -LiteralPath $RegistryPath) "foreign executable manifest registration must remain"
  Assert-True (Test-Path -LiteralPath (Join-Path $InstallDir "user-data.txt")) "foreign executable manifest must not delete install-directory data"

  # A foreign temp junction must fail before uninstall mutates the registry or
  # deletes the otherwise valid owned install. This prevents partial uninstall.
  Set-Content -LiteralPath $ExePath -Value "test executable"
  $validAgain = [ordered]@{ name = $HostName; path = $ExePath; type = "stdio"; allowed_origins = @("chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/") }
  $validAgain | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $ManifestPath -Encoding utf8
  $outsideTemp = Join-Path $TestRoot "outside-temp-target"
  New-Item -ItemType Directory -Force -Path $outsideTemp | Out-Null
  Set-Content -LiteralPath (Join-Path $outsideTemp "preserve.txt") -Value "outside"
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $TempDir) | Out-Null
  New-Item -ItemType Junction -Path $TempDir -Target $outsideTemp | Out-Null
  $CreatedTempJunction = $true
  Set-TestRegistration $ManifestPath
  Invoke-ExpectedUninstallFailure "UNINSTALL_TEMP_REPARSE_POINT"
  Assert-True (Test-Path -LiteralPath $RegistryPath) "foreign temp junction must not remove Native Messaging registration"
  Assert-True (Test-Path -LiteralPath $ExePath) "foreign temp junction must not delete the owned executable"
  Assert-True (Test-Path -LiteralPath (Join-Path $InstallDir "user-data.txt")) "foreign temp junction must not partially delete the install directory"
  Assert-True (Test-Path -LiteralPath (Join-Path $outsideTemp "preserve.txt")) "foreign temp target contents must remain untouched"
  Assert-True (Test-Path -LiteralPath $TempDir) "foreign temp junction must remain untouched"
  Remove-Item -LiteralPath $RegistryPath -Recurse -Force
  $CreatedRegistry = $false
  Remove-Item -LiteralPath $TempDir -Force
  $CreatedTempJunction = $false

  # A junction at the install root must also be rejected before following it.
  Remove-Item -LiteralPath $InstallDir -Recurse -Force
  $outsideInstall = Join-Path $TestRoot "outside-install-target"
  New-Item -ItemType Directory -Force -Path $outsideInstall | Out-Null
  $outsideManifest = [ordered]@{ name = $HostName; path = (Join-Path $outsideInstall "JingSou.KzNativeHost.exe"); type = "stdio"; allowed_origins = @() }
  $outsideManifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $outsideInstall "host-manifest.json") -Encoding utf8
  Set-Content -LiteralPath (Join-Path $outsideInstall "JingSou.KzNativeHost.exe") -Value "foreign host"
  Set-Content -LiteralPath (Join-Path $outsideInstall "preserve.txt") -Value "outside install"
  New-Item -ItemType Junction -Path $InstallDir -Target $outsideInstall | Out-Null
  $CreatedInstallJunction = $true
  Set-TestRegistration $ManifestPath
  Invoke-ExpectedUninstallFailure "UNINSTALL_PATH_REPARSE_POINT"
  Assert-True (Test-Path -LiteralPath $RegistryPath) "install junction must not remove Native Messaging registration"
  Assert-True (Test-Path -LiteralPath (Join-Path $outsideInstall "preserve.txt")) "install junction target contents must remain untouched"
  Assert-True (Test-Path -LiteralPath $InstallDir) "install junction must remain untouched"
  Remove-Item -LiteralPath $RegistryPath -Recurse -Force
  $CreatedRegistry = $false
  Remove-Item -LiteralPath $InstallDir -Force
  $CreatedInstallJunction = $false

  Write-Host "PASS KZ native host uninstall safety: $Assertions assertions (owned cleanup; missing/foreign/mismatched manifest, executable and temp/install reparse points fail-closed before mutation)"
}
finally {
  if ($CreatedInstallJunction -and (Test-Path -LiteralPath $InstallDir)) {
    Remove-Item -LiteralPath $InstallDir -Force -ErrorAction SilentlyContinue
  }
  if ($CreatedTempJunction -and (Test-Path -LiteralPath $TempDir)) {
    Remove-Item -LiteralPath $TempDir -Force -ErrorAction SilentlyContinue
  }
  if ($CreatedRegistry -and (Test-Path -LiteralPath $RegistryPath)) {
    Remove-Item -LiteralPath $RegistryPath -Recurse -Force -ErrorAction SilentlyContinue
  }
  if (Test-Path -LiteralPath $TestRoot) {
    Remove-Item -LiteralPath $TestRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
  $env:LOCALAPPDATA = $OriginalLocalAppData
}
