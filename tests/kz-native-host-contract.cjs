'use strict';
const assert=require('node:assert/strict');
let assertionCount=0;
const A={ok(...args){assertionCount++;return assert.ok(...args)},equal(...args){assertionCount++;return assert.equal(...args)}};
const fs=require('node:fs');
const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
const host=fs.readFileSync('tools/kz-native-host/Program.cs','utf8');
const background=fs.readFileSync('background.js','utf8');
const install=fs.readFileSync('tools/kz-native-host/install.ps1','utf8');
const uninstall=fs.readFileSync('tools/kz-native-host/uninstall.ps1','utf8');
const project=fs.readFileSync('tools/kz-native-host/JingSou.KzNativeHost.csproj','utf8');
A.ok(project.includes('net8.0-windows')&&project.includes('<UseWPF>true</UseWPF>'));
A.ok(host.includes('MaxMessageBytes = 1_048_576'));
A.ok(host.includes('MaxChunkBytes = 192 * 1024'));
A.ok(host.includes('MaxImageBytes = 40 * 1024 * 1024'));
A.ok(host.includes('IncrementalHash.CreateHash(HashAlgorithmName.SHA256)'));
A.ok(host.includes('HasExpectedImageSignature'));
A.ok(host.includes('NATIVE_IDENTITY_MISMATCH'));
A.ok(host.includes('r.TaskId == s.TaskId && r.TabId == s.TabId && r.DocumentId == s.DocumentId'));
A.ok(host.includes('NATIVE_DIALOG_AMBIGUOUS')&&host.includes('NATIVE_DIALOG_NOT_FOUND'));
A.ok(host.includes('SnapshotCurrentDialogHandles')&&host.includes('ExistingDialogHandles'));
A.ok(host.includes('NATIVE_DIALOG_PREEXISTING')&&host.includes('NATIVE_DIALOG_UNRECOGNIZED'));
A.ok(host.includes('ClassifyDialogCandidate')&&host.includes('SELFTEST_DIALOG_NEW'));
A.ok(host.includes('SELFTEST_DIALOG_PREEXISTING')&&host.includes('SELFTEST_DIALOG_UNRECOGNIZED'));
A.ok(host.includes('FindChromeModalWindows')&&host.includes('dialog.Current.NativeWindowHandle'));
A.ok(host.includes('ControlType.Edit')&&host.includes('ControlType.Button'));
A.ok(host.includes('ParentProcessId')&&host.includes('NATIVE_PARENT_NOT_CHROME'));
A.ok(host.includes('NATIVE_SESSION_EXPIRED')&&host.includes('CleanupExpiredSessions'));
A.ok(host.includes('"arm" => Arm(r)')&&host.includes('NATIVE_SESSION_ARMED'),'host must refresh the dialog baseline after upload and before selection');
A.ok(host.includes('Sessions[s.Id] = s with { ExistingDialogHandles = snapshot.Handles, DialogArmed = true }'),'arm must replace the begin-time dialog snapshot only after a valid snapshot');
A.ok(host.includes('record DialogSnapshot(bool Ok, string Code, int[] Handles)'),'dialog snapshot must carry explicit success/failure');
const beginBody=host.slice(host.indexOf('private static Reply Begin'),host.indexOf('private static Reply Chunk'));
const armBody=host.slice(host.indexOf('private static Reply Arm'),host.indexOf('private static Reply Select'));
A.ok(!beginBody.includes('SnapshotCurrentDialogHandles'),'Begin must not perform a redundant stale dialog snapshot');
A.ok(armBody.includes('SnapshotCurrentDialogHandles'),'Arm must own the sole authoritative pre-click dialog snapshot');

A.ok(host.includes('if (!snapshot.Ok)')&&host.includes('NATIVE_DIALOG_SNAPSHOT_FAILED'),'arm must fail closed when dialog enumeration fails');
A.ok(host.includes('Sessions[s.Id] = s with { DialogArmed = false }'),'a failed re-arm must revoke any earlier dialog authorization');

A.ok(host.includes('if (!s.DialogArmed)')&&host.includes('NATIVE_SESSION_NOT_ARMED'),'select must require a successful arm receipt');
A.ok(background.includes('"NATIVE_DIALOG_SNAPSHOT_FAILED"'),'snapshot failure must be a safe preselection fallback');

const armIndex=background.indexOf('command:"arm"'),cameraClickIndex=background.indexOf('const armed=await chrome.scripting.executeScript');
A.ok(armIndex>=0&&cameraClickIndex>armIndex,'extension must arm the dialog identity immediately before camera click');

A.ok(install.includes("^[a-p]{32}$"));
A.ok(install.includes('chrome-extension://$ExtensionId/'));
A.ok(!/chrome-extension:\/\/\*\//.test(install));
A.ok(install.includes('HKCU:')&&install.includes('allowed_origins'));
A.ok(uninstall.includes('Remove-Item -LiteralPath $RegistryPath'));
A.ok(uninstall.includes('UNINSTALL_PATH_OUTSIDE_INSTALL_ROOT'));
A.ok(!manifest.permissions.includes('debugger'));
A.ok(!manifest.permissions.includes('nativeMessaging'),'nativeMessaging must remain optional, not required');
A.ok(manifest.optional_permissions.includes('nativeMessaging'),'nativeMessaging must be requested on demand');
A.ok(!manifest.key,'the installer must bind the actual loaded extension ID because no stable key is pinned');
const popup=fs.readFileSync('popup.js','utf8');
A.ok(popup.includes('chrome.permissions.request({permissions:[\"nativeMessaging\"]})'));
A.ok(popup.includes('yandex-kz-reverse-images'),'permission denial must route to the KZ Images fallback');
A.ok(host.includes('NATIVE_PICKER_SELECTION_ISSUED')&&host.includes('NATIVE_IMAGE_INTEGRITY_MISMATCH'));
A.ok(background.includes('KZ_NATIVE_PRESELECTION_FALLBACK_CODES'));
for(const code of ['NATIVE_DIALOG_NOT_FOUND','NATIVE_CHROME_PARENT_NOT_FOUND','NATIVE_PARENT_NOT_CHROME','NATIVE_DIALOG_AMBIGUOUS','NATIVE_DIALOG_PREEXISTING','NATIVE_DIALOG_UNRECOGNIZED','NATIVE_DIALOG_HANDLE_INVALID','NATIVE_DIALOG_CONTROLS_AMBIGUOUS','NATIVE_DIALOG_PATTERN_UNAVAILABLE','NATIVE_DIALOG_IDENTITY_CHANGED','NATIVE_DIALOG_DISAPPEARED','NATIVE_UIA_ACCESS_DENIED'])
  A.ok(background.includes('"'+code+'"'),'safe pre-selection fallback missing '+code);
A.ok(!background.includes('"NATIVE_DIALOG_ACTION_FAILED"'),'uncertain invoke failure must not auto-retry or duplicate the upload');
const kzStart=background.indexOf("async function runKzNativePickerHandoff("),kzEnd=background.indexOf("\nasync function uploadSearchImage",kzStart),kzFlow=background.slice(kzStart,kzEnd);
A.ok(kzFlow.includes("cameraInjectionDispatched=true;")&&kzFlow.includes("cameraInjectionResolved=true;"),"camera injection dispatch and response must be tracked separately");
A.ok(kzFlow.includes("(cameraInjectionDispatched&&!cameraInjectionResolved)||(clickAttempted&&!selected)"),"ambiguous injection response or post-click failure must be treated as possible handoff");
A.ok(kzFlow.includes("error.handoffMayHaveOccurred=true"),"uncertain native handoff must block duplicate KZ Images fallback");
A.ok(!kzFlow.includes("error.handoffMayHaveOccurred=Boolean(error?.handoffMayHaveOccurred)"),"must not retain the previous no-op uncertainty assignment");
A.ok(background.includes('KZ_NATIVE_PRESELECTION_FALLBACK_CODES.has(message.code)'),'only proven pre-selection failures may enter KZ Images fallback');
const fallbackSet=background.match(/const KZ_NATIVE_PRESELECTION_FALLBACK_CODES = new Set\(\[([\s\S]*?)\]\);/);
A.ok(fallbackSet,'explicit Native Host preselection allowlist must exist');
const fallbackCodes=[...fallbackSet[1].matchAll(/"([^"]+)"/g)].map(row=>row[1]);
for(const code of ['NATIVE_DIALOG_ACTION_FAILED','KZ_NATIVE_HOST_DISCONNECTED','KZ_NATIVE_HOST_TIMEOUT','KZ_NATIVE_HOST_POST_FAILED','KZ_FILE_READBACK_UNVERIFIED','KZ_FILE_BYTES_READBACK_MISMATCH'])
  A.ok(!fallbackCodes.includes(code),'uncertain handoff/readback must not enter fallback allowlist: '+code);
A.equal((background.match(/error\.kzNativeFallbackSafe\s*=\s*true/g)||[]).length,0,
  'catch handlers must not widen the explicit fallback decision');

console.log('PASS KZ native host source contract: '+assertionCount+' assertions; Windows UIA and real Chrome picker remain separate host acceptance');
