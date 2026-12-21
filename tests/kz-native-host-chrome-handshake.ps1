$ErrorActionPreference = "Stop"
$TestRoot = Join-Path $env:RUNNER_TEMP ("kz-native-host-chrome-" + [guid]::NewGuid().ToString("N"))
$ExtensionDir = Join-Path $TestRoot "extension"
$ProfileDir = Join-Path $TestRoot "chrome-profile"
$HostName = "com.jingsou.kz_native_host"
$RegistryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$HostName"
$InstallScript = Join-Path $PSScriptRoot "..\tools\kz-native-host\install.ps1"
$UninstallScript = Join-Path $PSScriptRoot "..\tools\kz-native-host\uninstall.ps1"
$InstallDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeMessagingHost"
$TempDir = Join-Path $env:LOCALAPPDATA "JingSou\NativeHost\Temp"
$ChromeProcess = $null
$Listener = $null
$Rsa = $null
$Installed = $false

if (Test-Path -LiteralPath $RegistryPath) { throw "CHROME_TEST_SAFETY_ABORT: pre-existing native messaging registration" }
if (Test-Path -LiteralPath $InstallDir) { throw "CHROME_TEST_SAFETY_ABORT: pre-existing native host installation" }
if (Test-Path -LiteralPath $TempDir) {
  $ExistingTempFiles = @(Get-ChildItem -LiteralPath $TempDir -Force)
  if ($ExistingTempFiles.Count -gt 0) { throw "CHROME_TEST_SAFETY_ABORT: non-empty native host temp directory" }
  Remove-Item -LiteralPath $TempDir -Force
}

function global:Read-Host {
  param([string]$Prompt)
  return "YES"
}

function Get-ExtensionIdFromPublicKey([byte[]]$PublicKey) {
  $hash = [System.Security.Cryptography.SHA256]::HashData($PublicKey)
  $builder = [System.Text.StringBuilder]::new()
  for ($i = 0; $i -lt 16; $i++) {
    [void]$builder.Append([char](97 + (($hash[$i] -shr 4) -band 15)))
    [void]$builder.Append([char](97 + ($hash[$i] -band 15)))
  }
  return $builder.ToString()
}

function Read-HttpRequestBody([System.Net.Sockets.NetworkStream]$Stream) {
  $reader = [System.IO.StreamReader]::new($Stream, [System.Text.Encoding]::UTF8, $false, 8192, $true)
  $requestLine = $reader.ReadLine()
  if ([string]::IsNullOrWhiteSpace($requestLine) -or $requestLine -notmatch "^GET /result\?payload=([^ ]+) HTTP/1\.[01]$") {
    throw "CHROME_TEST_HTTP_REQUEST_INVALID: $requestLine"
  }
  $encodedPayload = $Matches[1]
  while ($true) {
    $line = $reader.ReadLine()
    if ($null -eq $line) { throw "CHROME_TEST_HTTP_HEADERS_TRUNCATED" }
    if ($line -eq "") { break }
  }
  return [System.Uri]::UnescapeDataString($encodedPayload)
}

function Get-ChromePageDiagnostics {
  param([object]$Target)
  $TargetObject = @($Target) | Select-Object -First 1
  $WebSocketUrl = [string]$TargetObject.webSocketDebuggerUrl
  if ([string]::IsNullOrWhiteSpace($WebSocketUrl)) { return "CDP_TARGET_WEBSOCKET_URL_MISSING" }
  $Socket = [System.Net.WebSockets.ClientWebSocket]::new()
  try {
    $Socket.ConnectAsync([Uri]::new($WebSocketUrl), [Threading.CancellationToken]::None).GetAwaiter().GetResult()
    $Expression = "JSON.stringify({href:location.href,ready:document.readyState,title:document.title,body:(document.body?.innerText||'').slice(0,800),scripts:Array.from(document.scripts).map(s=>({src:s.src,ready:s.readyState})),runtimeId:typeof chrome!=='undefined'?chrome.runtime?.id:null,connectNative:typeof chrome!=='undefined'?typeof chrome.runtime?.connectNative:'undefined'})"
    $Command = @{ id = 1; method = "Runtime.evaluate"; params = @{ expression = $Expression; returnByValue = $true } } | ConvertTo-Json -Compress -Depth 8
    $Bytes = [System.Text.Encoding]::UTF8.GetBytes($Command)
    $Socket.SendAsync([ArraySegment[byte]]::new($Bytes), [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None).GetAwaiter().GetResult()
    $Deadline = [DateTime]::UtcNow.AddSeconds(5)
    while ([DateTime]::UtcNow -lt $Deadline) {
      $Buffer = [byte[]]::new(65536)
      $Builder = [System.Text.StringBuilder]::new()
      do {
        $Cts = [Threading.CancellationTokenSource]::new()
        $Cts.CancelAfter(3000)
        try { $Part = $Socket.ReceiveAsync([ArraySegment[byte]]::new($Buffer), $Cts.Token).GetAwaiter().GetResult() }
        finally { $Cts.Dispose() }
        [void]$Builder.Append([System.Text.Encoding]::UTF8.GetString($Buffer, 0, $Part.Count))
      } while (-not $Part.EndOfMessage)
      $Message = $Builder.ToString() | ConvertFrom-Json
      if ($Message.id -eq 1) { return [string]$Message.result.result.value }
    }
    return "CDP_EVALUATION_TIMEOUT"
  } catch { return "CDP_DIAGNOSTIC_ERROR:" + $_.Exception.Message }
  finally { $Socket.Dispose() }
}

function Send-HttpResponse([System.Net.Sockets.NetworkStream]$Stream) {
  $body = [System.Text.Encoding]::UTF8.GetBytes('{"received":true}')
  $crlf = [string][char]13 + [string][char]10
  $header = "HTTP/1.1 200 OK" + $crlf + "Content-Type: application/json" + $crlf + "Content-Length: $($body.Length)" + $crlf + "Connection: close" + $crlf + $crlf
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  $Stream.Write($body, 0, $body.Length)
  $Stream.Flush()
}

try {
  New-Item -ItemType Directory -Path $ExtensionDir -Force | Out-Null
  $Rsa = [System.Security.Cryptography.RSA]::Create(2048)
  $PublicKey = $Rsa.ExportSubjectPublicKeyInfo()
  $ExtensionKey = [Convert]::ToBase64String($PublicKey)
  $ExtensionId = Get-ExtensionIdFromPublicKey $PublicKey

  $manifest = [ordered]@{
    manifest_version = 3
    name = "JingSou Native Host Chrome Integration Test"
    version = "1.0.0"
    key = $ExtensionKey
    permissions = @("nativeMessaging")
    host_permissions = @("http://127.0.0.1/*")
  }
  $manifest | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $ExtensionDir "manifest.json") -Encoding utf8

  $Listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
  $Listener.Start()
  $Port = ([System.Net.IPEndPoint]$Listener.LocalEndpoint).Port

  $testScript = @'
const REPORT_URL = "http://127.0.0.1:__PORT__/result";
function phase(name){try{document.title="JingSou Native Host: "+String(name).slice(0,100)}catch{}}
function signal(stage){const payload=encodeURIComponent(JSON.stringify({extensionId:chrome.runtime.id,stage}));const beacon=new Image();beacon.src=REPORT_URL+"?payload="+payload;}
phase("script-loaded");signal("script-loaded");
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lXcAAAAASUVORK5CYII=";
function waitForReply(port, payload) {
  const requestId = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { port.onMessage.removeListener(onMessage); reject(new Error("NATIVE_REPLY_TIMEOUT:" + payload.command)); }, 10000);
    const onMessage = message => {
      if (message?.requestId !== requestId) return;
      clearTimeout(timer); port.onMessage.removeListener(onMessage); resolve(message);
    };
    port.onMessage.addListener(onMessage);
    port.postMessage({ ...payload, requestId });
  });
}
async function report(value) {
  const payload = encodeURIComponent(JSON.stringify({ extensionId: chrome.runtime.id, ...value }));
  window.location.assign(REPORT_URL + "?payload=" + payload);
}
async function run() {
  let port = null;
  const codes = [];
  try {
    const bytes = Uint8Array.from(atob(PNG), value => value.charCodeAt(0));
    phase("digesting");
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    phase("digest-ready");
    const sha256 = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, "0")).join("");
    const base = { taskId: crypto.randomUUID(), tabId: 42, documentId: "chrome-native-host-ci-document",
      url: "https://yandex.kz/?source=tabbar", fileName: "chrome-native-host-ci.png", mime: "image/png",
      byteLength: bytes.length, sha256, ttlMs: 30000 };
    phase("connecting-native");
    port = chrome.runtime.connectNative("com.jingsou.kz_native_host");
    phase("native-connected");
    port.onDisconnect.addListener(() => {
      const message = chrome.runtime.lastError?.message || "NATIVE_HOST_DISCONNECTED";
      console.error("CHROME_NATIVE_HOST_DISCONNECTED", message);
    });
    phase("waiting-begin");
    const begin = await waitForReply(port, { ...base, command: "begin" });
    phase("begin-received");
    codes.push(begin.code);
    if (!begin.ok || begin.code !== "NATIVE_SESSION_STARTED" || !begin.sessionId) throw new Error("CHROME_BEGIN_REJECTED:" + begin.code);
    const session = { ...base, sessionId: begin.sessionId };
    const chunk = await waitForReply(port, { ...session, command: "chunk", chunkIndex: 0, chunkCount: 1, data: PNG });
    codes.push(chunk.code);
    if (!chunk.ok || chunk.code !== "NATIVE_CHUNK_ACCEPTED") throw new Error("CHROME_CHUNK_REJECTED:" + chunk.code);
    const finalized = await waitForReply(port, { ...session, command: "finalize" });
    codes.push(finalized.code);
    if (!finalized.ok || finalized.code !== "NATIVE_IMAGE_VERIFIED" || finalized.sha256 !== sha256) throw new Error("CHROME_FINALIZE_REJECTED:" + finalized.code);
    const ack = await waitForReply(port, { ...session, command: "ack" });
    codes.push(ack.code);
    if (!ack.ok || ack.code !== "NATIVE_SESSION_ACKNOWLEDGED") throw new Error("CHROME_ACK_REJECTED:" + ack.code);
    await report({ ok: true, codes, sha256, byteLength: bytes.length });
  } catch (error) { phase("error: "+String(error?.message||error)); await report({ ok: false, codes, error: String(error?.message || error) }); }
  finally { try { port?.disconnect(); } catch {} }
}
void run();
'@
  $testScript = $testScript.Replace("__PORT__", [string]$Port)
  Set-Content -LiteralPath (Join-Path $ExtensionDir "test.js") -Value $testScript -Encoding utf8
  $testPage = @'
<!doctype html>
<html><head><meta charset="utf-8"><title>JingSou Native Host Integration Test</title><script src="test.js"></script></head><body>Native messaging integration test running.</body></html>
'@
  Set-Content -LiteralPath (Join-Path $ExtensionDir "test.html") -Value $testPage -Encoding utf8



  & $InstallScript -ExtensionId $ExtensionId
  $Installed = $true
  if (-not (Test-Path -LiteralPath $RegistryPath)) { throw "CHROME_TEST_REGISTRY_MISSING" }
  if (-not (Test-Path -LiteralPath (Join-Path $InstallDir "JingSou.KzNativeHost.exe"))) { throw "CHROME_TEST_HOST_EXE_MISSING" }

  $ProgramFilesX86 = [Environment]::GetEnvironmentVariable("ProgramFiles(x86)")
  if ($env:JINGSOU_CHROME_FOR_TESTING) {
    $ChromeCandidates = @([string]$env:JINGSOU_CHROME_FOR_TESTING)
    if (-not (Test-Path -LiteralPath $ChromeCandidates[0])) { throw "CHROME_FOR_TESTING_BINARY_MISSING: $($ChromeCandidates[0])" }
    $ChromeBrowserKind = "Google Chrome for Testing"
  } else {
    $ChromeCandidates = @(
      (Join-Path $env:ProgramFiles "Google\Chrome\Application\chrome.exe"),
      (Join-Path $ProgramFilesX86 "Google\Chrome\Application\chrome.exe"),
      (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe")
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) }
    $ChromeCandidates = @($ChromeCandidates)
    $ChromeBrowserKind = "Google Chrome branded stable"
  }
  if (-not $ChromeCandidates) { throw "CHROME_TEST_BROWSER_NOT_INSTALLED" }
  # Where-Object can collapse a one-item pipeline result to a scalar string.
  # Wrap it again before indexing, or [0] returns only the first character ("C").
  $ChromeCandidates = @($ChromeCandidates)
  $Chrome = [string]$ChromeCandidates[0]
  $ChromeVersion = (Get-Item -LiteralPath $Chrome).VersionInfo.ProductVersion
  Write-Host "Native Messaging browser: $ChromeBrowserKind $ChromeVersion ($Chrome)"
  New-Item -ItemType Directory -Path $ProfileDir -Force | Out-Null
  $ChromeLog = Join-Path $TestRoot "chrome.log"
  $Arguments = @("--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--no-sandbox",
    "--disable-background-networking", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--enable-logging=stderr", "--log-file=$ChromeLog", "--remote-debugging-port=0",
    "--disable-extensions-except=$ExtensionDir", "--load-extension=$ExtensionDir",
    "--user-data-dir=$ProfileDir", "chrome-extension://$ExtensionId/test.html")
  $ChromeStart = [System.Diagnostics.ProcessStartInfo]::new()
  $ChromeStart.FileName = [string]$Chrome
  $ChromeStart.WorkingDirectory = $TestRoot
  $ChromeStart.UseShellExecute = $false
  $ChromeStart.CreateNoWindow = $true
  $ChromeStart.RedirectStandardError = $true
  $ChromeStart.RedirectStandardOutput = $true
  foreach ($Argument in $Arguments) { [void]$ChromeStart.ArgumentList.Add([string]$Argument) }
  $ReadyTask = $Listener.AcceptTcpClientAsync()
  $ChromeProcess = [System.Diagnostics.Process]::Start($ChromeStart)
  if ($null -eq $ChromeProcess) { throw "CHROME_TEST_PROCESS_START_FAILED" }
  $ChromeStdErrTask = $ChromeProcess.StandardError.ReadToEndAsync()
  $ChromeStdOutTask = $ChromeProcess.StandardOutput.ReadToEndAsync()

  # Prove the extension page is actually loaded before waiting for the native host callback.
  $DevToolsFile = Join-Path $ProfileDir "DevToolsActivePort"
  $DevToolsPort = $null
  $DevToolsTargets = @()
  $DevToolsDeadline = [DateTime]::UtcNow.AddSeconds(20)
  while ([DateTime]::UtcNow -lt $DevToolsDeadline -and -not $ChromeProcess.HasExited) {
    if (Test-Path -LiteralPath $DevToolsFile) {
      try {
        $DevToolsPort = [int]((Get-Content -LiteralPath $DevToolsFile -TotalCount 1).Trim())
        $DevToolsTargets = @(Invoke-RestMethod -Uri "http://127.0.0.1:$DevToolsPort/json/list" -TimeoutSec 2)
        if ($DevToolsTargets.Count -gt 0) { break }
      } catch { Start-Sleep -Milliseconds 250 }
    } else { Start-Sleep -Milliseconds 250 }
  }
  $ExtensionTarget = @($DevToolsTargets | Where-Object { $_.url -eq "chrome-extension://$ExtensionId/test.html" }) | Select-Object -First 1
  if (-not $ExtensionTarget) {
    $ChromeState = if ($ChromeProcess.HasExited) { "exited code=$($ChromeProcess.ExitCode)" } else { "still-running" }
    $stderr = if ($ChromeStdErrTask.IsCompleted) { $ChromeStdErrTask.Result } else { "stderr-pending" }
    $stdout = if ($ChromeStdOutTask.IsCompleted) { $ChromeStdOutTask.Result } else { "stdout-pending" }
    throw "CHROME_EXTENSION_PAGE_NOT_READY: $ChromeState; devtoolsPort=$DevToolsPort; targets=$($DevToolsTargets | ConvertTo-Json -Compress -Depth 5); stderr=$stderr; stdout=$stdout"
  }

  if (-not $ReadyTask.Wait(20000)) {
    $targets = $DevToolsTargets | ConvertTo-Json -Compress -Depth 5
    $pageState = Get-ChromePageDiagnostics -Target $ExtensionTarget
    throw "CHROME_EXTENSION_SCRIPT_NOT_EXECUTED: devtoolsPort=$DevToolsPort; pageState=$pageState; targets=$targets"
  }
  $ReadyClient = $ReadyTask.GetAwaiter().GetResult()
  try { $ReadyBody = Read-HttpRequestBody $ReadyClient.GetStream(); Send-HttpResponse $ReadyClient.GetStream() } finally { $ReadyClient.Dispose() }
  $ReadyResult = $ReadyBody | ConvertFrom-Json
  if ($ReadyResult.extensionId -cne $ExtensionId -or $ReadyResult.stage -cne "script-loaded") { throw "CHROME_EXTENSION_READY_SIGNAL_INVALID: $ReadyBody" }

  $AcceptTask = $Listener.AcceptTcpClientAsync()
  if (-not $AcceptTask.Wait(45000)) {
    $ChromeState = if ($ChromeProcess.HasExited) { "exited code=$($ChromeProcess.ExitCode)" } else { "still-running" }
    $ChromeLogTail = if (Test-Path -LiteralPath $ChromeLog) { (Get-Content -LiteralPath $ChromeLog -Tail 80 -ErrorAction SilentlyContinue) -join "`n" } else { "no Chrome log file" }
    $stderr = if ($ChromeStdErrTask.IsCompleted) { $ChromeStdErrTask.Result } else { "stderr-pending" }
    $stdout = if ($ChromeStdOutTask.IsCompleted) { $ChromeStdOutTask.Result } else { "stdout-pending" }
    $LatestTargets = @()
    if ($DevToolsPort) { try { $LatestTargets = @(Invoke-RestMethod -Uri "http://127.0.0.1:$DevToolsPort/json/list" -TimeoutSec 2) } catch {} }
    $TargetSummary = $LatestTargets | Select-Object type,title,url
    throw "CHROME_NATIVE_HOST_HANDSHAKE_TIMEOUT: $ChromeState; $ChromeLogTail; targets=$($TargetSummary | ConvertTo-Json -Compress -Depth 4); stderr=$stderr; stdout=$stdout"
  }
  $Client = $AcceptTask.GetAwaiter().GetResult()
  try {
    $Client.ReceiveTimeout = 10000
    $Body = Read-HttpRequestBody $Client.GetStream()
    Send-HttpResponse $Client.GetStream()
  } finally { $Client.Dispose() }
  $Result = $Body | ConvertFrom-Json
  if ($Result.extensionId -cne $ExtensionId) { throw "CHROME_EXTENSION_ID_MISMATCH: expected=$ExtensionId actual=$($Result.extensionId)" }
  if ($Result.ok -ne $true) { throw "CHROME_NATIVE_HOST_HANDSHAKE_FAILED: $($Result.error)" }
  $ExpectedCodes = @("NATIVE_SESSION_STARTED", "NATIVE_CHUNK_ACCEPTED", "NATIVE_IMAGE_VERIFIED", "NATIVE_SESSION_ACKNOWLEDGED")
  if (($Result.codes -join "|") -cne ($ExpectedCodes -join "|")) { throw "CHROME_NATIVE_HOST_REPLY_SEQUENCE_INVALID: $($Result.codes -join ',')" }
  if ($Result.byteLength -le 0 -or $Result.sha256 -notmatch "^[a-f0-9]{64}$") { throw "CHROME_NATIVE_HOST_BYTE_EVIDENCE_INVALID" }
  Write-Output "PASS real Chrome Native Messaging handshake: extension=$ExtensionId replies=$($Result.codes -join ',') bytes=$($Result.byteLength) SHA-256=$($Result.sha256)"

  if ($ChromeProcess -and -not $ChromeProcess.HasExited) {
    & taskkill.exe /PID $ChromeProcess.Id /T /F | Out-Null
    $ChromeProcess.WaitForExit(10000) | Out-Null
  }
  & $UninstallScript
  $Installed = $false
  if (Test-Path -LiteralPath $RegistryPath) { throw "CHROME_TEST_REGISTRY_NOT_REMOVED" }
  if (Test-Path -LiteralPath $InstallDir) { throw "CHROME_TEST_INSTALL_DIR_NOT_REMOVED" }
  if (Test-Path -LiteralPath $TempDir) { throw "CHROME_TEST_TEMP_DIR_NOT_REMOVED" }
  Write-Output "PASS Chrome Native Messaging host install and uninstall completed with exact registration ownership"
} finally {
  if ($ChromeProcess -and -not $ChromeProcess.HasExited) { try { & taskkill.exe /PID $ChromeProcess.Id /T /F | Out-Null } catch {} }
  if ($Installed -and (Test-Path -LiteralPath $RegistryPath)) { try { & $UninstallScript } catch { Write-Warning ("CHROME_TEST_CLEANUP_FAILED: " + $_.Exception.Message) } }
  if ($Listener) { $Listener.Stop() }
  if ($Rsa) { $Rsa.Dispose() }
  if (Test-Path -LiteralPath $TestRoot) { Remove-Item -LiteralPath $TestRoot -Recurse -Force -ErrorAction SilentlyContinue }
}
