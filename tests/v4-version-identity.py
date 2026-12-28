import json, subprocess, sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from version_identity import validate_display_version
n=0
def check(label,fn):
 global n
 fn(); n+=1; print('PASS',n,label)
def rejects(m):
 try: validate_display_version(m)
 except ValueError:return
 raise AssertionError('unexpected acceptance '+repr(m))
def prior(v):return json.loads(subprocess.check_output(['git','show',v+':manifest.json'],cwd=root))
for commit in ['41fe53a','818860e','b5f5069']:
 check('historical override rejected '+commit,lambda commit=commit:rejects(prior(commit)))
for label in ['4.0.0.18 HOST-TEST','4.0.0.21 HOST-TEST','4.0.0.21','',None,'V3 Beta','V2 Alpha']:
 check('V4 display override rejected '+repr(label),lambda label=label:rejects({'version':'4.0.0.21','version_name':label}))
for version in ['4.0.0.21','4.0.0.22','4.0.0.23','4.0.0.24','4.0.0.25','5.0.0.0']:
 check('no override accepted '+version,lambda version=version:validate_display_version({'version':version}))
check('historical V3 build compatibility',lambda:validate_display_version({'version':'3.0.0.2','version_name':'legacy'}))
m=json.loads((root/'manifest.json').read_text());validate_display_version(m)
assert m['version']=='4.0.0.28' and m['name']=='镜搜'
old=prior('b5f5069');expected=list(old['permissions']);expected.insert(expected.index('debugger'),'alarms');expected.remove('debugger');expected.extend(['management','nativeMessaging'])
assert m['permissions']==expected, 'only the documented alarms addition, retired CDP debugger removal, and requested management/nativeMessaging permissions are admitted'
expected_optional=[x for x in old['optional_permissions'] if x not in ('management','nativeMessaging')]+['webNavigation','webRequest','clipboardRead','contentSettings']
assert m['optional_permissions']==expected_optional
assert 'nativeMessaging' not in m['optional_permissions'] and m['permissions'].count('nativeMessaging')==1, 'nativeMessaging must be a unique required permission by user request'
assert 'management' not in m['optional_permissions'] and m['permissions'].count('management')==1, 'management must be a unique required permission for automatic download-extension detection'
assert 'contentSettings' not in m['permissions'] and m['optional_permissions'].count('contentSettings')==1, 'clipboard site rules must remain optional and unique'
expected_hosts=[x for x in old['host_permissions'] if x!='https://yandex.ge/*']+['https://yandex.com.ge/*']
expected_hosts.insert(expected_hosts.index('https://www.bing.com/*')+1,'https://bing.com/*')
expected_hosts.extend(['http://*/*','https://*/*'])
assert m['host_permissions']==expected_hosts, 'documented Yandex Georgia replacement, Bing apex alias, and explicit F4 all-sites host access are admitted'
expected_content_scripts=json.loads(json.dumps(old['content_scripts']))
for item in expected_content_scripts:
 item['matches']=[x for x in item['matches'] if x!='https://yandex.ge/*']
 if 'https://yandex.kz/*' in item['matches']:
  item['matches'].extend(['https://www.yandex.kz/*','https://www.yandex.com.tr/*'])
assert m['content_scripts']==expected_content_scripts, 'remove obsolete Yandex.ge match and add only the Yandex KZ/TR www upload aliases; .com.ge remains manual-only'
assert 'optional_host_permissions' not in m, 'F4 wildcard hosts must be required install-time permissions, not optional post-install prompts'
excluded=('version','permissions','optional_permissions','optional_host_permissions','host_permissions','content_scripts')
assert {k:v for k,v in m.items() if k not in excluded}=={k:v for k,v in old.items() if k not in ('version','version_name') and k not in excluded}
assert 'chrome.runtime.getManifest().version;' in (root/'popup.js').read_text()
assert 'getManifest().version_name' not in (root/'popup.js').read_text()
check('manifest and popup contract; other manifest fields unchanged',lambda:None)
source_identity=json.loads((root/'BUILD-IDENTITY.json').read_text())
assert source_identity.get('artifact_type')=='SOURCE_TREE_METADATA'
assert source_identity.get('authority')=='NON_AUTHORITATIVE_FOR_INSTALLABLE_BUILDS'
assert 'tools/build_alpha.py' in source_identity.get('note','')
check('tracked source metadata cannot masquerade as stale installable build identity',lambda:None)
print('TOTAL',n,'PASS')
