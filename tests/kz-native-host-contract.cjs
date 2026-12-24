'use strict';
const assert=require('node:assert/strict');
let assertionCount=0;
const A={ok(...args){assertionCount++;return assert.ok(...args)},equal(...args){assertionCount++;return assert.equal(...args)}};
const fs=require('node:fs');
const vm=require('node:vm');
const manifest=JSON.parse(fs.readFileSync('manifest.json','utf8'));
const optionsHtml=fs.readFileSync('options.html','utf8');
const options=fs.readFileSync('options.js','utf8');
const host=fs.readFileSync('tools/kz-native-host/Program.cs','utf8');
const background=fs.readFileSync('background.js','utf8');
const install=fs.readFileSync('tools/kz-native-host/install.ps1','utf8');
const uninstall=fs.readFileSync('tools/kz-native-host/uninstall.ps1','utf8');
const readme=fs.readFileSync('tools/kz-native-host/README.md','utf8');
const project=fs.readFileSync('tools/kz-native-host/JingSou.KzNativeHost.csproj','utf8');
A.ok(project.includes('net8.0-windows')&&project.includes('<UseWPF>true</UseWPF>'));
A.ok(readme.includes('chrome://extensions')&&readme.includes('allowed_origins'));
A.ok(readme.includes('SHA-256')&&readme.includes('2 分钟'));
A.ok(readme.includes('真实 Chrome 相机点击会弹出 Windows 文件窗口'));
A.ok(readme.includes('不得把空快照视为有效授权'));
A.ok(host.includes('using System.IO;'),'Windows host must explicitly import System.IO for Stream and FileStream APIs');
A.ok(host.includes('Stream')&&host.includes('FileStream'));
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
A.ok(host.includes('fileNamePattern.SetValue(filePath)')&&host.includes('fileNamePattern.Current.Value')&&host.includes('NATIVE_DIALOG_VALUE_READBACK_MISMATCH'),'file dialog filename must be read back before Invoke');
const selectionStart=host.indexOf('internal static SelectionResult SelectUnique');
const selectionBody=selectionStart>=0?host.slice(selectionStart):'';
const setIndex=selectionBody.indexOf('fileNamePattern.SetValue(filePath)');
const readIndex=selectionBody.indexOf('fileNamePattern.Current.Value',setIndex);
const mismatchIndex=selectionBody.indexOf('NATIVE_DIALOG_VALUE_READBACK_MISMATCH',readIndex);
const compareIndex=selectionBody.indexOf('string.Equals(actualValue, filePath, StringComparison.OrdinalIgnoreCase)',readIndex);
const invokeIndex=selectionBody.indexOf('((InvokePattern)invokeObject).Invoke()');
A.ok(setIndex>=0&&readIndex>setIndex&&mismatchIndex>readIndex&&compareIndex>readIndex&&invokeIndex>mismatchIndex,
  'filename SetValue, readback, mismatch rejection and Invoke must occur in strict order inside SelectUnique');
A.ok(compareIndex>=0,'filename readback comparison must remain case-insensitive for Windows paths');
A.ok(host.includes('ParentProcessId')&&host.includes('NATIVE_PARENT_NOT_CHROME'));
A.ok(host.includes('NATIVE_SESSION_EXPIRED')&&host.includes('CleanupExpiredSessions'));
A.ok(host.includes('ResolveSafeTempRoot')&&host.includes('EnsureNotReparsePointDirectory'));
A.ok(host.includes('FileAttributes.ReparsePoint')&&host.includes('NATIVE_TEMP_PATH_REPARSE_POINT'));
A.ok(host.includes('SELFTEST_TEMP_REPARSE_ROOT')&&host.includes('SELFTEST_TEMP_REPARSE_NESTED'));
A.ok(host.includes('SELFTEST_TEMP_CLEANUP_SCOPE'),'expired cleanup must be scoped to host-owned GUID files and preserve unrelated data');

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
const selectStart=host.indexOf('private static Reply Select');
const selectEnd=host.indexOf('private static Reply Ack',selectStart);
const selectBody=selectStart>=0&&selectEnd>selectStart?host.slice(selectStart,selectEnd):'';
const directConsumeIndex=selectBody.indexOf('Sessions[s.Id] = ConsumeDialogArm(s)');
const localConsumeIndex=selectBody.indexOf('s = ConsumeDialogArm(s)');
const consumeIndex=directConsumeIndex>=0?directConsumeIndex:localConsumeIndex;
const persistedIndex=directConsumeIndex>=0?directConsumeIndex:selectBody.indexOf('Sessions[s.Id] = s;',localConsumeIndex);
const stateReadbackIndex=directConsumeIndex>=0?selectBody.indexOf('s = Sessions[s.Id];',directConsumeIndex):persistedIndex;
const pickerInvokeIndex=selectBody.indexOf('ChromeFileDialog.SelectUnique');
A.ok(consumeIndex>=0&&persistedIndex>=consumeIndex&&stateReadbackIndex>persistedIndex&&pickerInvokeIndex>stateReadbackIndex,
  'select must consume and persist its one-shot arm, read back the session, then invoke UI Automation');
A.ok(host.includes('SELFTEST_DIALOG_ARM_ONE_SHOT'),'one-shot picker authorization must have a runtime self-test');

A.ok(background.includes('"NATIVE_DIALOG_SNAPSHOT_FAILED"'),'snapshot failure must be a safe preselection fallback');

const armIndex=background.indexOf('command:"arm"'),cameraClickIndex=background.indexOf('const armed=await chrome.scripting.executeScript');
A.ok(armIndex>=0&&cameraClickIndex>armIndex,'extension must arm the dialog identity immediately before camera click');

A.ok(install.includes("^[a-p]{32}$"));
A.ok(install.includes('chrome-extension://$ExtensionId/'));
A.ok(!/chrome-extension:\/\/\*\//.test(install));
A.ok(install.includes('HKCU:')&&install.includes('allowed_origins'));
A.ok(uninstall.includes('Remove-Item -LiteralPath $RegistryPath'));
A.ok(uninstall.includes('UNINSTALL_REGISTRY_MANIFEST_PATH_MISMATCH'));
A.ok(uninstall.includes('UNINSTALL_MANIFEST_MISSING'));
A.ok(uninstall.includes('UNINSTALL_MANIFEST_NAME_MISMATCH'));
A.ok(uninstall.includes('UNINSTALL_MANIFEST_EXECUTABLE_PATH_MISMATCH'));
A.ok(uninstall.includes('$ExpectedManifestPath')&&uninstall.includes('$ExpectedExePath'));
const uninstallRegistryDelete=uninstall.indexOf('Remove-Item -LiteralPath $RegistryPath');
const uninstallInstallDelete=uninstall.indexOf('Remove-Item -LiteralPath $InstallDir');
A.ok(uninstallRegistryDelete>uninstall.indexOf('UNINSTALL_REGISTRY_MANIFEST_PATH_MISMATCH'),
  'registry deletion must follow exact registered-manifest ownership proof');
A.ok(uninstallInstallDelete>uninstall.indexOf('UNINSTALL_MANIFEST_EXECUTABLE_PATH_MISMATCH'),
  'recursive install deletion must follow path, manifest name and executable ownership checks');
A.ok(uninstall.includes('UNINSTALL_PATH_MISMATCH'));
const uninstallTempPreflight=uninstall.indexOf('if ($TempExists)');
const uninstallRegistryMutation=uninstall.indexOf('Remove-Item -LiteralPath $RegistryPath');
const uninstallInstallMutation=uninstall.indexOf('Remove-Item -LiteralPath $InstallDir');
const uninstallTempMutation=uninstall.indexOf('Remove-Item -LiteralPath $TempDir');
A.ok(uninstallTempPreflight>=0&&uninstallRegistryMutation>uninstallTempPreflight&&
  uninstallInstallMutation>uninstallTempPreflight&&uninstallTempMutation>uninstallInstallMutation,
  'all recursive-delete targets must be preflighted before registry or install mutation');
A.ok(!manifest.permissions.includes('debugger'));
A.ok(manifest.permissions.includes('nativeMessaging'),'nativeMessaging must be requested by default at install/update');
A.ok(!manifest.optional_permissions.includes('nativeMessaging'),'nativeMessaging must not wait for an extra popup click');
A.ok(manifest.permissions.includes('management'),'download-extension detection permission must be granted by default');
A.ok(!manifest.optional_permissions.includes('management'),'management permission must not be deferred to a manual detection click');
A.ok(optionsHtml.includes('id="shortcutEnabled" type="checkbox" checked'),'F4 setting must be checked by default');
A.ok(background.includes('if(typeof defaults.shortcutEnabled!=="boolean")initial.shortcutEnabled=true;'),'first install must persist F4 enabled by default');
A.ok(options.includes('if (await chrome.permissions.contains({permissions: ["management"]}).catch(() => false)) {')&&options.includes('void refreshDownloadManagers();'),'installed download managers must be detected on options initialization');
A.ok(!options.includes('chrome.permissions.request({permissions: ["management"]})'),'manual refresh must not request a second management permission');
A.ok(!manifest.key,'the installer must bind the actual loaded extension ID because no stable key is pinned');
const popup=fs.readFileSync('popup.js','utf8');
A.ok(popup.includes('chrome.permissions.request({permissions:[\"nativeMessaging\"]})'));
A.ok(popup.includes('yandex-kz-reverse-images'),'permission denial must route to the KZ Images fallback');
A.ok(host.includes('NATIVE_PICKER_SELECTION_ISSUED')&&host.includes('NATIVE_IMAGE_INTEGRITY_MISMATCH'));
A.ok(background.includes('KZ_NATIVE_PRESELECTION_FALLBACK_CODES'));
for(const code of ['NATIVE_DIALOG_NOT_FOUND','NATIVE_CHROME_PARENT_NOT_FOUND','NATIVE_PARENT_NOT_CHROME','NATIVE_DIALOG_AMBIGUOUS','NATIVE_DIALOG_PREEXISTING','NATIVE_DIALOG_UNRECOGNIZED','NATIVE_DIALOG_HANDLE_INVALID','NATIVE_DIALOG_CONTROLS_AMBIGUOUS','NATIVE_DIALOG_PATTERN_UNAVAILABLE','NATIVE_DIALOG_VALUE_READBACK_MISMATCH','NATIVE_DIALOG_IDENTITY_CHANGED','NATIVE_DIALOG_DISAPPEARED','NATIVE_UIA_ACCESS_DENIED'])
  A.ok(background.includes('"'+code+'"'),'safe pre-selection fallback missing '+code);
A.ok(!background.includes('"NATIVE_DIALOG_ACTION_FAILED"'),'uncertain invoke failure must not auto-retry or duplicate the upload');
const kzStart=background.indexOf("async function runKzNativePickerHandoff("),kzEnd=background.indexOf("\nasync function uploadSearchImage",kzStart),kzFlow=background.slice(kzStart,kzEnd);
A.ok(kzFlow.includes("cameraInjectionDispatched=true;")&&kzFlow.includes("cameraInjectionResolved=true;"),"camera injection dispatch and response must be tracked separately");
A.ok(kzFlow.includes("(cameraInjectionDispatched&&!cameraInjectionResolved)||(clickAttempted&&!selected)"),"ambiguous injection response or post-click failure must be treated as possible handoff");
A.ok(kzFlow.includes("error=kzNativeUncertainHandoffError(error);"),"uncertain native handoff must use an immutable-safe wrapper");
A.ok(!kzFlow.includes("error.handoffMayHaveOccurred=true"),"must not mutate an arbitrary rejection object in place");
const nativeErrorSource=background.match(/function kzNativeError\(code, fallbackSafe=false, handoffMayHaveOccurred=false\) \{[\s\S]*?\n\}/);
const uncertainErrorSource=background.match(/function kzNativeUncertainHandoffError\(error\) \{[\s\S]*?\n\}/);
A.ok(nativeErrorSource&&uncertainErrorSource,"uncertain handoff wrapper and base error factory must exist");
const errorFactory=vm.runInNewContext(nativeErrorSource[0]+"\n"+uncertainErrorSource[0]+"\n({kzNativeUncertainHandoffError})",{Error});
const frozenOriginal=Object.freeze(Object.assign(Error("NATIVE_DIALOG_PREEXISTING"),{code:"NATIVE_DIALOG_PREEXISTING",kzNativeFallbackSafe:true}));
const wrappedFrozen=errorFactory.kzNativeUncertainHandoffError(frozenOriginal);
A.ok(wrappedFrozen!==frozenOriginal&&wrappedFrozen.cause===frozenOriginal,"frozen rejection objects must be wrapped without mutation");
A.equal(wrappedFrozen.code,"NATIVE_DIALOG_PREEXISTING","retain the original diagnostic code");
A.equal(wrappedFrozen.kzNativeFallbackSafe,false,"uncertain handoff must revoke any preselection fallback grant");
A.equal(wrappedFrozen.handoffMayHaveOccurred,true,"uncertain handoff must explicitly block duplicate fallback");
const wrappedPrimitive=errorFactory.kzNativeUncertainHandoffError("injected primitive rejection");
A.equal(wrappedPrimitive.code,"KZ_NATIVE_HANDOFF_UNCERTAIN","primitive rejection must receive a stable uncertainty code");
A.equal(wrappedPrimitive.cause,"injected primitive rejection","primitive rejection cause must be retained");
A.ok(background.includes('KZ_NATIVE_PRESELECTION_FALLBACK_CODES.has(message.code)'),'only proven pre-selection failures may enter KZ Images fallback');
const fallbackSet=background.match(/const KZ_NATIVE_PRESELECTION_FALLBACK_CODES = new Set\(\[([\s\S]*?)\]\);/);
A.ok(fallbackSet,'explicit Native Host preselection allowlist must exist');
const fallbackCodes=[...fallbackSet[1].matchAll(/"([^"]+)"/g)].map(row=>row[1]);
for(const code of ['NATIVE_DIALOG_ACTION_FAILED','KZ_NATIVE_HOST_DISCONNECTED','KZ_NATIVE_HOST_TIMEOUT','KZ_NATIVE_HOST_POST_FAILED','KZ_FILE_READBACK_UNVERIFIED','KZ_FILE_BYTES_READBACK_MISMATCH'])
  A.ok(!fallbackCodes.includes(code),'uncertain handoff/readback must not enter fallback allowlist: '+code);
A.equal((background.match(/error\.kzNativeFallbackSafe\s*=\s*true/g)||[]).length,0,
  'catch handlers must not widen the explicit fallback decision');


A.ok(install.includes('$StageDir')&&install.includes('$BackupDir'),'installer must build in an isolated staging directory and retain a rollback backup');
A.ok(install.includes('INSTALL_REGISTRY_MANIFEST_PATH_MISMATCH'));
A.ok(install.includes('INSTALL_EXISTING_DIR_NOT_OWNED'));
A.ok(install.includes('INSTALL_PATH_REPARSE_POINT')&&install.includes('INSTALL_NESTED_REPARSE_POINT'));
A.ok(install.includes('INSTALL_CONCURRENT_INSTALL_CHANGE')&&install.includes('INSTALL_CONCURRENT_REGISTRY_CHANGE'));
A.ok(install.includes('HOST_BUILD_FAILED')&&install.includes('INSTALL_ROLLBACK_FAILED'));
A.ok(install.includes('Move-Item -LiteralPath $StageDir -Destination $InstallDir'));
A.ok(install.indexOf('dotnet publish')<install.indexOf('Move-Item -LiteralPath $InstallDir -Destination $BackupDir'),
  'live install must not move or mutate before staged publish succeeds');
A.ok(install.indexOf('Move-Item -LiteralPath $StageDir -Destination $InstallDir')<install.indexOf('Set-Item -Path $RegistryPath -Value $ManifestPath'),
  'registry write must follow staged install promotion');

console.log('PASS KZ native host source contract: '+assertionCount+' assertions; Windows UIA and real Chrome picker remain separate host acceptance');
