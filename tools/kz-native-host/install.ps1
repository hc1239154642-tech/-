[CmdletBinding()]
param([string]$ExtensionId)

$ErrorActionPreference = "Stop"
$HostName = "com.jingsou.kz_native_host"
$RegistryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
if ([string]::IsNullOrWhiteSpace($env:LOCALAPPDATA) -or -not (Test-Path -LiteralPath $env:LOCALAPPDATA -PathType Container)) {
  throw "INSTALL_LOCALAPPDATA_MISSING"
}
$AppRoot = Join-Path $env:LOCALAPPDATA "JingSou"
$InstallDir = Join-Path $AppRoot "NativeMessagingHost"
$ManifestPath = Join-Path $InstallDir "host-manifest.json"
$ExePath = Join-Path $InstallDir "JingSou.KzNativeHost.exe"

function Assert-NoReparsePoint {
  param([string]$Path, [string]$ErrorCode)
  if (Test-Path -LiteralPath $Path) {
    $item = Get-Item -LiteralPath $Path -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
      throw $ErrorCode
    }
  }
}

function Get-OwnedInstallState {
  if (-not (Test-Path -LiteralPath $InstallDir)) { return $false }
  Assert-NoReparsePoint -Path $InstallDir -ErrorCode "INSTALL_PATH_REPARSE_POINT"
  $directory = Get-Item -LiteralPath $InstallDir -Force
  if (-not $directory.PSIsContainer) { throw "INSTALL_PATH_NOT_DIRECTORY" }

  $nestedReparse = Get-ChildItem -LiteralPath $InstallDir -Force -Recurse -ErrorAction Stop |
    Where-Object { ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0 } |
    Select-Object -First 1
  if ($null -ne $nestedReparse) { throw "INSTALL_NESTED_REPARSE_POINT" }

  if (-not (Test-Path -LiteralPath $ManifestPath -PathType Leaf)) { throw "INSTALL_EXISTING_DIR_NOT_OWNED" }
  Assert-NoReparsePoint -Path $ManifestPath -ErrorCode "INSTALL_MANIFEST_REPARSE_POINT"
  try {
    $existingManifest = Get-Content -LiteralPath $ManifestPath -Raw | ConvertFrom-Json -ErrorAction Stop
  } catch {
    throw "INSTALL_EXISTING_MANIFEST_INVALID"
  }
  if ($existingManifest.name -cne $HostName) { throw "INSTALL_EXISTING_MANIFEST_NAME_MISMATCH" }
  if ($existingManifest.path -cne $ExePath) { throw "INSTALL_EXISTING_MANIFEST_PATH_MISMATCH" }
  if (-not (Test-Path -LiteralPath $ExePath -PathType Leaf)) { throw "INSTALL_EXISTING_EXECUTABLE_MISSING" }
  Assert-NoReparsePoint -Path $ExePath -ErrorCode "INSTALL_EXECUTABLE_REPARSE_POINT"
  return $true
}

if (-not $ExtensionId) {
  Write-Host "请先打开 chrome://extensions，确认镜搜是当前实际加载的扩展。"
  Write-Host "复制该扩展卡片显示的 ID（32 位 a-p 字符），不要使用商店 ID 或猜测值。"
  $ExtensionId = Read-Host "实际加载的镜搜扩展 ID"
}
if ($ExtensionId -cnotmatch '^[a-p]{32}$') { throw "EXTENSION_ID_INVALID：必须是当前加载扩展的精确 32 位 ID。" }

$Confirm = Read-Host "确认此 ID 来自当前 Chrome 的 chrome://extensions？输入 YES 继续"
if ($Confirm -cne "YES") { throw "INSTALL_CANCELLED" }

if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
  throw "DOTNET_SDK_REQUIRED：请安装 .NET 8 SDK 后重新运行；未写入注册表或更改现有安装。"
}

if (Test-Path -LiteralPath $AppRoot) {
  Assert-NoReparsePoint -Path $AppRoot -ErrorCode "INSTALL_APP_ROOT_REPARSE_POINT"
  $appRootItem = Get-Item -LiteralPath $AppRoot -Force
  if (-not $appRootItem.PSIsContainer) { throw "INSTALL_APP_ROOT_NOT_DIRECTORY" }
}
$RegistryExistedBefore = Test-Path -LiteralPath $RegistryPath
$PreviousRegistryValue = $null
if ($RegistryExistedBefore) {
  $PreviousRegistryValue = [string](Get-Item -LiteralPath $RegistryPath).GetValue("")
  if ($PreviousRegistryValue -cne $ManifestPath) { throw "INSTALL_REGISTRY_MANIFEST_PATH_MISMATCH" }
}

$HadInstallDir = Get-OwnedInstallState
$OldManifestHash = $null
$OldExeHash = $null
if ($HadInstallDir) {
  $OldManifestHash = (Get-FileHash -LiteralPath $ManifestPath -Algorithm SHA256).Hash
  $OldExeHash = (Get-FileHash -LiteralPath $ExePath -Algorithm SHA256).Hash
}

$AppRootCreated = $false
if (-not (Test-Path -LiteralPath $AppRoot)) {
  New-Item -ItemType Directory -Path $AppRoot | Out-Null
  $AppRootCreated = $true
}
Assert-NoReparsePoint -Path $AppRoot -ErrorCode "INSTALL_APP_ROOT_REPARSE_POINT"

$RunId = [guid]::NewGuid().ToString("N")
$StageDir = Join-Path $AppRoot ("NativeMessagingHost.stage-" + $RunId)
$BackupDir = Join-Path $AppRoot ("NativeMessagingHost.backup-" + $RunId)
$StageManifestPath = Join-Path $StageDir "host-manifest.json"
$StageExePath = Join-Path $StageDir "JingSou.KzNativeHost.exe"
$BackupMoved = $false
$NewInstallMoved = $false

try {
  New-Item -ItemType Directory -Path $StageDir | Out-Null
  & dotnet publish (Join-Path $Root "JingSou.KzNativeHost.csproj") -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o $StageDir
  $BuildExitCode = $LASTEXITCODE
  if ($BuildExitCode -ne 0) {
    throw "HOST_BUILD_FAILED：构建失败，现有安装和注册表均未更改。"
  }

  if (-not (Test-Path -LiteralPath $StageExePath -PathType Leaf)) { throw "HOST_EXECUTABLE_MISSING" }
  Assert-NoReparsePoint -Path $StageExePath -ErrorCode "HOST_EXECUTABLE_REPARSE_POINT"
  $HostManifest = [ordered]@{
    name = $HostName
    description = "JingSou Yandex KZ Native Picker Bridge"
    path = $ExePath
    type = "stdio"
    allowed_origins = @("chrome-extension://$ExtensionId/")
  }
  $ManifestJson = $HostManifest | ConvertTo-Json -Depth 4
  [IO.File]::WriteAllText($StageManifestPath, $ManifestJson, [Text.UTF8Encoding]::new($false))
  $ReadBack = Get-Content -LiteralPath $StageManifestPath -Raw | ConvertFrom-Json -ErrorAction Stop
  if ($ReadBack.allowed_origins.Count -ne 1 -or $ReadBack.allowed_origins[0] -cne "chrome-extension://$ExtensionId/" -or $ReadBack.path -cne $ExePath -or $ReadBack.name -cne $HostName) {
    throw "HOST_MANIFEST_STAGING_READBACK_MISMATCH"
  }

  $RegistryExistsNow = Test-Path -LiteralPath $RegistryPath
  if ($RegistryExistsNow -ne $RegistryExistedBefore) { throw "INSTALL_CONCURRENT_REGISTRY_CHANGE" }
  if ($RegistryExistedBefore) {
    $RegistryValueNow = [string](Get-Item -LiteralPath $RegistryPath).GetValue("")
    if ($RegistryValueNow -cne $PreviousRegistryValue) { throw "INSTALL_CONCURRENT_REGISTRY_CHANGE" }
  }
  $InstallExistsNow = Get-OwnedInstallState
  if ($InstallExistsNow -ne $HadInstallDir) { throw "INSTALL_CONCURRENT_INSTALL_CHANGE" }
  if ($HadInstallDir) {
    $ManifestHashNow = (Get-FileHash -LiteralPath $ManifestPath -Algorithm SHA256).Hash
    $ExeHashNow = (Get-FileHash -LiteralPath $ExePath -Algorithm SHA256).Hash
    if ($ManifestHashNow -cne $OldManifestHash -or $ExeHashNow -cne $OldExeHash) {
      throw "INSTALL_CONCURRENT_INSTALL_CHANGE"
    }
  }

  try {
    if ($HadInstallDir) {
      Move-Item -LiteralPath $InstallDir -Destination $BackupDir
      $BackupMoved = $true
    }
    Move-Item -LiteralPath $StageDir -Destination $InstallDir
    $NewInstallMoved = $true
    New-Item -Path $RegistryPath -Force | Out-Null
    Set-Item -Path $RegistryPath -Value $ManifestPath
    $RegistryReadBack = [string](Get-Item -Path $RegistryPath).GetValue("")
    if ($RegistryReadBack -cne $ManifestPath) { throw "HOST_REGISTRY_READBACK_MISMATCH" }
  } catch {
    $OriginalError = $_
    $RollbackErrors = @()
    if ($NewInstallMoved -and (Test-Path -LiteralPath $InstallDir)) {
      try {
        Remove-Item -LiteralPath $InstallDir -Recurse -Force -ErrorAction Stop
      } catch {
        $RollbackErrors += ("remove new install: " + $_.Exception.Message)
      }
    }
    if ($BackupMoved -and (Test-Path -LiteralPath $BackupDir)) {
      try {
        Move-Item -LiteralPath $BackupDir -Destination $InstallDir -ErrorAction Stop
      } catch {
        $RollbackErrors += ("restore previous install: " + $_.Exception.Message)
      }
    }
    try {
      if ($RegistryExistedBefore) {
        if (-not (Test-Path -LiteralPath $RegistryPath)) { New-Item -Path $RegistryPath -Force | Out-Null }
        Set-Item -Path $RegistryPath -Value $PreviousRegistryValue
      } elseif (Test-Path -LiteralPath $RegistryPath) {
        $CurrentRegistryValue = [string](Get-Item -LiteralPath $RegistryPath).GetValue("")
        if ([string]::IsNullOrEmpty($CurrentRegistryValue) -or $CurrentRegistryValue -ceq $ManifestPath) {
          Remove-Item -LiteralPath $RegistryPath -Recurse -Force -ErrorAction Stop
        } else {
          throw "INSTALL_REGISTRY_OWNERSHIP_CHANGED_DURING_ROLLBACK"
        }
      }
    } catch {
      $RollbackErrors += ("restore registry: " + $_.Exception.Message)
    }
    if ($RollbackErrors.Count -gt 0) {
      throw ("INSTALL_ROLLBACK_FAILED: " + ($RollbackErrors -join "; ") + "; original: " + $OriginalError.Exception.Message)
    }
    throw $OriginalError
  }

  if ($BackupMoved -and (Test-Path -LiteralPath $BackupDir)) {
    try {
      Remove-Item -LiteralPath $BackupDir -Recurse -Force -ErrorAction Stop
    } catch {
      Write-Warning ("INSTALL_BACKUP_CLEANUP_FAILED: previous files retained at " + $BackupDir)
    }
  }
} finally {
  if (Test-Path -LiteralPath $StageDir) {
    try {
      Remove-Item -LiteralPath $StageDir -Recurse -Force -ErrorAction Stop
    } catch {
      Write-Warning ("INSTALL_STAGE_CLEANUP_FAILED: " + $_.Exception.Message)
    }
  }
  if (Test-Path -LiteralPath $BackupDir) {
    Write-Warning ("INSTALL_BACKUP_RETAINED: " + $BackupDir)
  }
  if ($AppRootCreated -and (Test-Path -LiteralPath $AppRoot)) {
    $remaining = @(Get-ChildItem -LiteralPath $AppRoot -Force -ErrorAction SilentlyContinue)
    if ($remaining.Count -eq 0) {
      Remove-Item -LiteralPath $AppRoot -Force -ErrorAction SilentlyContinue
    }
  }
}

Write-Host "Native Messaging Host 已注册到当前 Windows 用户。"
Write-Host "Extension ID: $ExtensionId"
Write-Host "Host manifest: $ManifestPath"
Write-Host "更新采用 staging + backup；构建或注册表回读失败会恢复原安装。"
Write-Host "请在 Chrome 扩展设置中重新加载镜搜；若 unpacked 扩展 ID 改变，必须重新运行安装器。"
