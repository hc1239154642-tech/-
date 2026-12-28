$ErrorActionPreference = "Stop"
$TestRoot = Join-Path $env:RUNNER_TEMP ("kz-native-host-install-safety-" + [guid]::NewGuid().ToString("N"))
$OriginalLocalAppData = $env:LOCALAPPDATA
$global:RegistryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.jingsou.kz_native_host"
$RegistryPath = $global:RegistryPath
$InstallScript = Join-Path $PSScriptRoot "..\tools\kz-native-host\install.ps1"
$ExtensionId = "a" * 32
$global:BuildCalls = 0
$global:DotnetExitCode = 0
$global:FailNextRegistryWrite = $false
$global:RegistrySetCalls = 0
$script:AssertionCount = 0

if (Test-Path -LiteralPath $RegistryPath) {
  throw "TEST_REGISTRY_PREEXISTING: refusing to touch an existing user registration"
}

function Assert-True {
  param([bool]$Condition, [string]$Message)
  if (-not $Condition) { throw $Message }
  $script:AssertionCount++
}

function global:Read-Host {
  param([string]$Prompt)
  return "YES"
}

function global:dotnet {
  $global:BuildCalls++
  $arguments = @($args)
  $outputIndex = [Array]::IndexOf($arguments, "-o")
  if ($outputIndex -lt 0 -or $outputIndex + 1 -ge $arguments.Count) {
    $global:LASTEXITCODE = 97
    Set-Variable -Scope 1 -Name LASTEXITCODE -Value 97
    return
  }
  $outputPath = [string]$arguments[$outputIndex + 1]
  New-Item -ItemType Directory -Force -Path $outputPath | Out-Null
  [IO.File]::WriteAllText((Join-Path $outputPath "JingSou.KzNativeHost.exe"), ("host-build-" + $global:BuildCalls))
  cmd /c exit $global:DotnetExitCode
  $global:LASTEXITCODE = [int]$global:DotnetExitCode
  Set-Variable -Scope 1 -Name LASTEXITCODE -Value ([int]$global:DotnetExitCode)
}

function global:Set-Item {
  param([string]$Path, [object]$Value)
  if ($Path -eq $global:RegistryPath) {
    $global:RegistrySetCalls++
    if ($global:FailNextRegistryWrite -and $global:RegistrySetCalls -eq 1) {
      throw "TEST_REGISTRY_WRITE_INJECTED"
    }
  }
  Microsoft.PowerShell.Management\Set-Item -Path $Path -Value $Value
}

function Invoke-InstallExpectFailure {
  param([string]$ExpectedCode)
  $caught = $null
  try {
    & $InstallScript -ExtensionId $ExtensionId
  } catch {
    $caught = $_.Exception.Message
  }
  if ([string]::IsNullOrEmpty($caught) -or $caught -notlike ("*" + $ExpectedCode + "*")) {
    throw ("EXPECTED_INSTALL_FAILURE_" + $ExpectedCode + "_GOT_" + $caught)
  }
  $script:AssertionCount++
}

function Assert-NoStagingOrBackup {
  param([string]$AppRoot)
  if (Test-Path -LiteralPath $AppRoot) {
    $leftovers = @(Get-ChildItem -LiteralPath $AppRoot -Directory -Force |
      Where-Object { $_.Name -like "NativeMessagingHost.stage-*" -or $_.Name -like "NativeMessagingHost.backup-*" })
    Assert-True ($leftovers.Count -eq 0) "INSTALL_STAGE_OR_BACKUP_LEFT_BEHIND"
  }
}

try {
  New-Item -ItemType Directory -Path $TestRoot | Out-Null

  $OrphanRoot = Join-Path $TestRoot "orphan-local"
  $env:LOCALAPPDATA = $OrphanRoot
  $OrphanInstall = Join-Path $OrphanRoot "JingSou\NativeMessagingHost"
  New-Item -ItemType Directory -Path $OrphanInstall -Force | Out-Null
  $OrphanMarker = Join-Path $OrphanInstall "foreign-owned.marker"
  [IO.File]::WriteAllText($OrphanMarker, "keep-me")
  $BuildBefore = $global:BuildCalls
  Invoke-InstallExpectFailure "INSTALL_EXISTING_DIR_NOT_OWNED"
  Assert-True ([IO.File]::ReadAllText($OrphanMarker) -ceq "keep-me") "INSTALL_OVERWROTE_FOREIGN_DIRECTORY"
  Assert-True ($global:BuildCalls -eq $BuildBefore) "INSTALL_BUILT_BEFORE_OWNERSHIP_PREFLIGHT"
  Assert-True (-not (Test-Path -LiteralPath $RegistryPath)) "INSTALL_WROTE_REGISTRY_FOR_FOREIGN_DIRECTORY"

  $ForeignRoot = Join-Path $TestRoot "foreign-local"
  $env:LOCALAPPDATA = $ForeignRoot
  New-Item -ItemType Directory -Path $ForeignRoot -Force | Out-Null
  $ForeignManifest = Join-Path $TestRoot "foreign-host-manifest.json"
  New-Item -Path $RegistryPath -Force | Out-Null
  Microsoft.PowerShell.Management\Set-Item -Path $RegistryPath -Value $ForeignManifest
  $BuildBefore = $global:BuildCalls
  Invoke-InstallExpectFailure "INSTALL_REGISTRY_MANIFEST_PATH_MISMATCH"
  Assert-True (((Get-Item -Path $RegistryPath).GetValue("")) -ceq $ForeignManifest) "INSTALL_CHANGED_FOREIGN_REGISTRY"
  Assert-True ($global:BuildCalls -eq $BuildBefore) "INSTALL_BUILT_BEFORE_REGISTRY_PREFLIGHT"
  Remove-Item -LiteralPath $RegistryPath -Recurse -Force

  $JunctionRoot = Join-Path $TestRoot "junction-local"
  $env:LOCALAPPDATA = $JunctionRoot
  $JunctionAppRoot = Join-Path $JunctionRoot "JingSou"
  New-Item -ItemType Directory -Path $JunctionAppRoot -Force | Out-Null
  $OutsideTarget = Join-Path $TestRoot "outside-target"
  New-Item -ItemType Directory -Path $OutsideTarget | Out-Null
  $OutsideMarker = Join-Path $OutsideTarget "keep.txt"
  [IO.File]::WriteAllText($OutsideMarker, "outside-untouched")
  $JunctionInstall = Join-Path $JunctionAppRoot "NativeMessagingHost"
  New-Item -ItemType Junction -Path $JunctionInstall -Target $OutsideTarget | Out-Null
  $BuildBefore = $global:BuildCalls
  Invoke-InstallExpectFailure "INSTALL_PATH_REPARSE_POINT"
  Assert-True ([IO.File]::ReadAllText($OutsideMarker) -ceq "outside-untouched") "INSTALL_TOUCHED_JUNCTION_TARGET"
  Assert-True ($global:BuildCalls -eq $BuildBefore) "INSTALL_BUILT_BEFORE_REPARSE_PREFLIGHT"
  Remove-Item -LiteralPath $JunctionInstall -Force

  $NestedRoot = Join-Path $TestRoot "nested-reparse-local"
  $env:LOCALAPPDATA = $NestedRoot
  $NestedAppRoot = Join-Path $NestedRoot "JingSou"
  $NestedInstall = Join-Path $NestedAppRoot "NativeMessagingHost"
  New-Item -ItemType Directory -Path $NestedInstall -Force | Out-Null
  $NestedManifest = Join-Path $NestedInstall "host-manifest.json"
  $NestedExe = Join-Path $NestedInstall "JingSou.KzNativeHost.exe"
  $NestedManifestData = [ordered]@{
    name = "com.jingsou.kz_native_host"
    path = $NestedExe
    type = "stdio"
    allowed_origins = @("chrome-extension://$ExtensionId/")
  }
  [IO.File]::WriteAllText($NestedManifest, ($NestedManifestData | ConvertTo-Json -Depth 4))
  [IO.File]::WriteAllText($NestedExe, "owned-old-host")
  $NestedLink = Join-Path $NestedInstall "linked-assets"
  New-Item -ItemType Junction -Path $NestedLink -Target $OutsideTarget | Out-Null
  New-Item -Path $RegistryPath -Force | Out-Null
  Microsoft.PowerShell.Management\Set-Item -Path $RegistryPath -Value $NestedManifest
  $BuildBefore = $global:BuildCalls
  Invoke-InstallExpectFailure "INSTALL_NESTED_REPARSE_POINT"
  Assert-True ([IO.File]::ReadAllText($OutsideMarker) -ceq "outside-untouched") "INSTALL_TOUCHED_NESTED_JUNCTION_TARGET"
  Assert-True ([IO.File]::ReadAllText($NestedExe) -ceq "owned-old-host") "INSTALL_CHANGED_OWNED_HOST_BEHIND_NESTED_JUNCTION"
  Assert-True (((Get-Item -Path $RegistryPath).GetValue("")) -ceq $NestedManifest) "INSTALL_CHANGED_REGISTRY_BEFORE_NESTED_REPARSE_REJECTION"
  Assert-True ($global:BuildCalls -eq $BuildBefore) "INSTALL_BUILT_BEFORE_NESTED_REPARSE_PREFLIGHT"
  Remove-Item -LiteralPath $RegistryPath -Recurse -Force
  Remove-Item -LiteralPath $NestedLink -Force

  $SuccessRoot = Join-Path $TestRoot "success-local"
  $env:LOCALAPPDATA = $SuccessRoot
  New-Item -ItemType Directory -Path $SuccessRoot -Force | Out-Null
  & $InstallScript -ExtensionId $ExtensionId
  $AppRoot = Join-Path $SuccessRoot "JingSou"
  $InstallDir = Join-Path $AppRoot "NativeMessagingHost"
  $ManifestPath = Join-Path $InstallDir "host-manifest.json"
  $ExePath = Join-Path $InstallDir "JingSou.KzNativeHost.exe"
  $FirstExe = [IO.File]::ReadAllText($ExePath)
  $FirstManifest = [IO.File]::ReadAllText($ManifestPath)
  $Manifest = Get-Content -LiteralPath $ManifestPath -Raw | ConvertFrom-Json
  Assert-True ($Manifest.name -ceq "com.jingsou.kz_native_host") "INSTALL_MANIFEST_NAME_WRONG"
  Assert-True ($Manifest.path -ceq $ExePath) "INSTALL_MANIFEST_PATH_WRONG"
  Assert-True ($Manifest.allowed_origins.Count -eq 1 -and $Manifest.allowed_origins[0] -ceq ("chrome-extension://" + $ExtensionId + "/")) "INSTALL_MANIFEST_ORIGIN_WRONG"
  Assert-True (((Get-Item -Path $RegistryPath).GetValue("")) -ceq $ManifestPath) "INSTALL_REGISTRY_READBACK_WRONG"

  $global:DotnetExitCode = 23
  Invoke-InstallExpectFailure "HOST_BUILD_FAILED"
  Assert-True ([IO.File]::ReadAllText($ExePath) -ceq $FirstExe) "INSTALL_BUILD_FAILURE_CHANGED_OLD_EXECUTABLE"
  Assert-True ([IO.File]::ReadAllText($ManifestPath) -ceq $FirstManifest) "INSTALL_BUILD_FAILURE_CHANGED_OLD_MANIFEST"
  Assert-True (((Get-Item -Path $RegistryPath).GetValue("")) -ceq $ManifestPath) "INSTALL_BUILD_FAILURE_CHANGED_REGISTRY"
  Assert-NoStagingOrBackup $AppRoot
  $global:DotnetExitCode = 0

  $global:FailNextRegistryWrite = $true
  $global:RegistrySetCalls = 0
  Invoke-InstallExpectFailure "TEST_REGISTRY_WRITE_INJECTED"
  $global:FailNextRegistryWrite = $false
  Assert-True ([IO.File]::ReadAllText($ExePath) -ceq $FirstExe) "INSTALL_REGISTRY_FAILURE_CHANGED_OLD_EXECUTABLE"
  Assert-True ([IO.File]::ReadAllText($ManifestPath) -ceq $FirstManifest) "INSTALL_REGISTRY_FAILURE_CHANGED_OLD_MANIFEST"
  Assert-True (((Get-Item -Path $RegistryPath).GetValue("")) -ceq $ManifestPath) "INSTALL_REGISTRY_FAILURE_DID_NOT_RESTORE_REGISTRY"
  Assert-NoStagingOrBackup $AppRoot

  & $InstallScript -ExtensionId $ExtensionId
  $UpdatedExe = [IO.File]::ReadAllText($ExePath)
  Assert-True ($UpdatedExe -cne $FirstExe) "INSTALL_SUCCESSFUL_UPDATE_DID_NOT_REPLACE_EXECUTABLE"
  Assert-True (((Get-Item -Path $RegistryPath).GetValue("")) -ceq $ManifestPath) "INSTALL_UPDATE_REGISTRY_READBACK_WRONG"
  Assert-NoStagingOrBackup $AppRoot

  Write-Host ("PASS KZ native host install safety: " + $script:AssertionCount + " assertions (foreign directory/registry, junction, build rollback, registry rollback, successful update)")
} finally {
  $env:LOCALAPPDATA = $OriginalLocalAppData
  if (Test-Path -LiteralPath $RegistryPath) {
    Remove-Item -LiteralPath $RegistryPath -Recurse -Force -ErrorAction SilentlyContinue
  }
  if (Test-Path -LiteralPath $TestRoot) {
    Remove-Item -LiteralPath $TestRoot -Recurse -Force -ErrorAction SilentlyContinue
  }
}
