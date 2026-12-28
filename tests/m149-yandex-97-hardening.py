import ast,os,subprocess,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];TOOLS=ROOT/'tools';sys.path.insert(0,str(TOOLS))
import output_path_safety as safety
from output_path_safety import atomic_write_text,contained_file
from runtime_archive_contract import expected_archive_paths,is_runtime_file
def check(ok,label):
 if not ok:raise AssertionError(label)
 print('PASS',label,flush=True)
with tempfile.TemporaryDirectory() as tmp:
 root=Path(tmp);src=root/'original.bin';src.write_bytes(b'original evidence')
 for mode in ('same-path','symlink','hardlink'):
  alias=src if mode=='same-path' else root/(mode+'.bin')
  try:
   if mode=='symlink':alias.symlink_to(src)
   elif mode=='hardlink':alias.hardlink_to(src)
  except (OSError,NotImplementedError):check(True,mode+' unsupported');continue
  try:atomic_write_text(alias,'replacement',[src]);raise AssertionError('input alias overwritten')
  except ValueError as exc:check('OUTPUT_OVERLAPS_INPUT' in str(exc),mode+' output collision rejected')
  check(src.read_bytes()==b'original evidence',mode+' original bytes preserved')
 report=root/'report.json';original_replace=safety.os.replace
 def fail_replace(source,target):raise OSError('injected atomic replace failure')
 safety.os.replace=fail_replace
 try:
  try:atomic_write_text(report,'report',[src]);raise AssertionError('injected replace failure not raised')
  except OSError as exc:check('injected atomic replace failure' in str(exc),'atomic replace failure is surfaced')
 finally:safety.os.replace=original_replace
 check(not list(root.glob('.report.json.*.tmp')),'failed atomic write removes isolated temporary file')
 check(src.read_bytes()==b'original evidence','failed atomic write preserves source bytes')
 nested=root/'inside';nested.mkdir();outside=root/'outside.bin';outside.write_bytes(b'outside')
 try:(nested/'escape.bin').symlink_to(outside)
 except (OSError,NotImplementedError):pass
 else:
  try:contained_file(nested,'escape.bin');raise AssertionError('symlink escape accepted')
  except ValueError as exc:check('INPUT_PATH_ESCAPES_ROOT' in str(exc),'resolved symlink escape rejected')
tracked={'manifest.json','background.js','popup.html','icons/16.png','LICENSES/LICENSE.txt','resource/hub.html','research/history.html','research/ignored.html','CURRENT-BASELINE.md','AGENTS.md','docs/note.md','tests/test.py','tools/helper.py','.github/ci.yml','random.bin','release-gate.js','metrics/ab-comparison.js','BUILD-IDENTITY.json'}
expected=expected_archive_paths(tracked)
check(expected=={'manifest.json','background.js','popup.html','icons/16.png','LICENSES/LICENSE.txt','resource/hub.html','research/history.html','BUILD-IDENTITY.json'},'shared archive contract exact membership')
check(not is_runtime_file('CURRENT-BASELINE.md') and not is_runtime_file('AGENTS.md'),'handoff docs excluded from ZIP')
check('is_runtime_file' in (TOOLS/'build_alpha.py').read_text(encoding='utf-8'),'build_alpha uses shared runtime archive contract')
check('DEV_ONLY_SYMBOLS' in (TOOLS/'build_alpha.py').read_text(encoding='utf-8'),'DEV_ONLY file names and symbols share one source')
check('expected_archive_paths' in (TOOLS/'rc3_audit.py').read_text(encoding='utf-8'),'rc3_audit uses the same shared runtime archive contract')
for name in ('build_alpha.py','render_engine_icons.py','imu_inventory.py','main_integration_guard.py'):
 path=(TOOLS/name) if name!='main_integration_guard.py' else TOOLS/name
 source=path.read_text(encoding='utf-8');tree=ast.parse(source)
 check(not any(isinstance(n,ast.Assert) for n in ast.walk(tree)),name+' has no optimizable assert')
 check('require(' in source,name+' uses explicit mandatory gate')
for label,flags,extra in [('normal',[],{}),('python -O',['-O'],{}),('PYTHONOPTIMIZE=1',[],{'PYTHONOPTIMIZE':'1'})]:
 env=os.environ.copy();env.update(extra)
 # The child interpreter does not inherit the parent's sys.path.insert(); pass
 # the tools module directory explicitly so the probe tests require(), not import failure.
 env['PYTHONPATH']=str(TOOLS)+(os.pathsep+env['PYTHONPATH'] if env.get('PYTHONPATH') else '')
 code="from build_gate_checks import require; require(False,'OPTIMIZATION_GATE_ACTIVE')"
 result=subprocess.run([sys.executable,*flags,'-c',code],cwd=ROOT,env=env,text=True,capture_output=True)
 check(result.returncode!=0 and 'OPTIMIZATION_GATE_ACTIVE' in result.stderr,'explicit gate survives '+label+'; stderr='+result.stderr[-500:])
guard=subprocess.run([sys.executable,'-O',str(TOOLS/'main_integration_guard.py'),'--self-test'],cwd=ROOT,text=True,capture_output=True)
check(guard.returncode==0,'main integration guard self-test remains active under python -O; stdout='+guard.stdout[-2000:]+'; stderr='+guard.stderr[-4000:])
print('PASS; optimization, path identity, symlink containment and archive contract')
