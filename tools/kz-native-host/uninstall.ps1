$ErrorActionPreference = "Stop"
$HostName = "com.jingsou.kz_native_host"
$RegistryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"
$InstallDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeMessagingHost"

if (Test-Path -LiteralPath $RegistryPath) {
  $ManifestPath = (Get-Item -Path $RegistryPath).GetValue("")
  if ($ManifestPath -and (Test-Path -LiteralPath $ManifestPath -PathType Leaf)) {
    $Manifest = Get-Content -LiteralPath $ManifestPath -Raw | ConvertFrom-Json
    $ExpectedRoot = [IO.Path]::GetFullPath($InstallDir).TrimEnd('\') + '\'
    $ActualManifest = [IO.Path]::GetFullPath($ManifestPath)
    if (-not $ActualManifest.StartsWith($ExpectedRoot, [StringComparison]::OrdinalIgnoreCase)) {
      throw "UNINSTALL_PATH_OUTSIDE_INSTALL_ROOT：拒绝删除非镜搜安装路径。"
    }
    if ($Manifest.name -cne $HostName) { throw "UNINSTALL_MANIFEST_NAME_MISMATCH" }
  }
  Remove-Item -LiteralPath $RegistryPath -Recurse -Force
}
if (Test-Path -LiteralPath $InstallDir) {
  $Resolved = (Resolve-Path -LiteralPath $InstallDir).Path
  $Expected = [IO.Path]::GetFullPath($InstallDir)
  if ($Resolved -cne $Expected) { throw "UNINSTALL_PATH_MISMATCH" }
  Remove-Item -LiteralPath $InstallDir -Recurse -Force
}
Write-Host "JingSou Native Messaging Host 注册项和安装目录已卸载。"

$TempDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeHost\Temp"
if (Test-Path -LiteralPath $TempDir) {
  $ResolvedTemp = (Resolve-Path -LiteralPath $TempDir).Path
  $ExpectedTemp = [IO.Path]::GetFullPath($TempDir)
  if ($ResolvedTemp -cne $ExpectedTemp) { throw "UNINSTALL_TEMP_PATH_MISMATCH" }
  Remove-Item -LiteralPath $TempDir -Recurse -Force
}
