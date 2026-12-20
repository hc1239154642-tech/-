$ErrorActionPreference = "Stop"
$HostName = "com.jingsou.kz_native_host"
$RegistryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"
$InstallDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeMessagingHost"
$ExpectedInstallDir = [IO.Path]::GetFullPath($InstallDir).TrimEnd('\')
$ManifestPath = Join-Path $InstallDir "host-manifest.json"
$ExpectedManifestPath = [IO.Path]::GetFullPath($ManifestPath)
$ExpectedExePath = [IO.Path]::GetFullPath((Join-Path $InstallDir "JingSou.KzNativeHost.exe"))

# Never recursively delete an install directory until both its resolved path
# and its manifest identity prove that it belongs to this host.
$RegistryExists = Test-Path -LiteralPath $RegistryPath
if ($RegistryExists) {
  $RegisteredManifest = (Get-Item -LiteralPath $RegistryPath).GetValue("")
  if ([string]::IsNullOrWhiteSpace($RegisteredManifest) -or
      [IO.Path]::GetFullPath($RegisteredManifest) -cne $ExpectedManifestPath) {
    throw "UNINSTALL_REGISTRY_MANIFEST_PATH_MISMATCH"
  }
}

if (Test-Path -LiteralPath $InstallDir) {
  $InstallItem = Get-Item -LiteralPath $InstallDir -Force
  if (($InstallItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
    throw "UNINSTALL_PATH_REPARSE_POINT"
  }
  $ResolvedInstallDir = (Resolve-Path -LiteralPath $InstallDir).Path
  if ([IO.Path]::GetFullPath($ResolvedInstallDir).TrimEnd('\') -cne $ExpectedInstallDir) {
    throw "UNINSTALL_PATH_MISMATCH"
  }
  if (-not (Test-Path -LiteralPath $ManifestPath -PathType Leaf)) {
    throw "UNINSTALL_MANIFEST_MISSING"
  }
  $Manifest = Get-Content -LiteralPath $ManifestPath -Raw | ConvertFrom-Json
  if ($Manifest.name -cne $HostName) { throw "UNINSTALL_MANIFEST_NAME_MISMATCH" }
  if ([string]::IsNullOrWhiteSpace($Manifest.path) -or
      [IO.Path]::GetFullPath($Manifest.path) -cne $ExpectedExePath) {
    throw "UNINSTALL_MANIFEST_EXECUTABLE_PATH_MISMATCH"
  }
}

# Preflight every recursive-delete target before mutating registry or install state.
# A late temp-path failure must not leave a half-uninstalled Native Messaging Host.
$TempDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeHost\Temp"
$TempExists = Test-Path -LiteralPath $TempDir
if ($TempExists) {
  $TempItem = Get-Item -LiteralPath $TempDir -Force
  if (($TempItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
    throw "UNINSTALL_TEMP_REPARSE_POINT"
  }
  $ResolvedTemp = (Resolve-Path -LiteralPath $TempDir).Path
  $ExpectedTemp = [IO.Path]::GetFullPath($TempDir)
  if ([IO.Path]::GetFullPath($ResolvedTemp) -cne $ExpectedTemp) { throw "UNINSTALL_TEMP_PATH_MISMATCH" }
}

if ($RegistryExists) { Remove-Item -LiteralPath $RegistryPath -Recurse -Force }
if (Test-Path -LiteralPath $InstallDir) { Remove-Item -LiteralPath $InstallDir -Recurse -Force }
if ($TempExists) { Remove-Item -LiteralPath $TempDir -Recurse -Force }
Write-Host "JingSou Native Messaging Host 注册项和安装目录已卸载。"
