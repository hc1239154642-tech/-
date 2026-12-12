[CmdletBinding()]
param([string]$ExtensionId)

$ErrorActionPreference = "Stop"
$HostName = "com.jingsou.kz_native_host"
$RegistryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$InstallDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeMessagingHost"
$ManifestPath = Join-Path $InstallDir "host-manifest.json"

if (-not $ExtensionId) {
  Write-Host "请先打开 chrome://extensions，确认镜搜是当前实际加载的扩展。"
  Write-Host "复制该扩展卡片显示的 ID（32 位 a-p 字符），不要使用商店 ID 或猜测值。"
  $ExtensionId = Read-Host "实际加载的镜搜扩展 ID"
}
if ($ExtensionId -cnotmatch '^[a-p]{32}$') { throw "EXTENSION_ID_INVALID：必须是当前加载扩展的精确 32 位 ID。" }

$Confirm = Read-Host "确认此 ID 来自当前 Chrome 的 chrome://extensions？输入 YES 继续"
if ($Confirm -cne "YES") { throw "INSTALL_CANCELLED" }

if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
  throw "DOTNET_SDK_REQUIRED：请安装 .NET 8 SDK 后重新运行；未写入注册表。"
}

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
dotnet publish (Join-Path $Root "JingSou.KzNativeHost.csproj") -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o $InstallDir
if ($LASTEXITCODE -ne 0) { throw "HOST_BUILD_FAILED：未写入注册表。" }

$ExePath = Join-Path $InstallDir "JingSou.KzNativeHost.exe"
if (-not (Test-Path -LiteralPath $ExePath -PathType Leaf)) { throw "HOST_EXECUTABLE_MISSING" }
$HostManifest = [ordered]@{
  name = $HostName
  description = "JingSou Yandex KZ Native Picker Bridge"
  path = $ExePath
  type = "stdio"
  allowed_origins = @("chrome-extension://$ExtensionId/")
}
$ManifestJson = $HostManifest | ConvertTo-Json -Depth 4
[IO.File]::WriteAllText($ManifestPath, $ManifestJson, [Text.UTF8Encoding]::new($false))
$ReadBack = Get-Content -LiteralPath $ManifestPath -Raw | ConvertFrom-Json
if ($ReadBack.allowed_origins.Count -ne 1 -or $ReadBack.allowed_origins[0] -cne "chrome-extension://$ExtensionId/" -or $ReadBack.path -cne $ExePath) {
  Remove-Item -LiteralPath $ManifestPath -Force -ErrorAction SilentlyContinue
  throw "HOST_MANIFEST_READBACK_MISMATCH"
}
New-Item -Path $RegistryPath -Force | Out-Null
Set-Item -Path $RegistryPath -Value $ManifestPath
$RegistryReadBack = (Get-Item -Path $RegistryPath).GetValue("")
if ($RegistryReadBack -cne $ManifestPath) { throw "HOST_REGISTRY_READBACK_MISMATCH" }

Write-Host "Native Messaging Host 已注册到当前 Windows 用户。"
Write-Host "Extension ID: $ExtensionId"
Write-Host "Host manifest: $ManifestPath"
Write-Host "请在 Chrome 扩展设置中重新加载镜搜；若 unpacked 扩展 ID 改变，必须重新运行安装器。"
