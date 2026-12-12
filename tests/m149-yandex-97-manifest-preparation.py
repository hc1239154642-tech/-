import csv, hashlib, importlib.util, json, tempfile, sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
def load(name,path):
    spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
prep=load("prepare97",ROOT/"tools/prepare_yandex_tr_97case_manifest.py")
replay=load("replay97",ROOT/"tools/yandex_tr_97case_replay.py")
def check(ok,label):
    assert ok,label
    print("PASS",label,flush=True)

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp);images=root/"images";images.mkdir()
    input_image=images/"input-original.bin";input_image.write_bytes(b"x"*418330)
    rows=[]
    for i in range(97):
        name=f"result-{i:03}.bin";(images/name).write_bytes(f"original-result-{i}".encode())
        rows.append({"cardKey":hashlib.sha256(f"original-card-{i}".encode()).hexdigest(),"imageFile":name})
    cards=root/"cards.csv"
    def write(rows):
        with cards.open("w",encoding="utf-8",newline="") as f:
            w=csv.DictWriter(f,fieldnames=["cardKey","imageFile"]);w.writeheader();w.writerows(rows)
    write(rows)
    pack=prep.build(input_image,cards,images)
    original=input_image.read_bytes()
    all_inputs=[input_image,cards]+[images/x['imageFile'] for x in pack['resultCards']]
    for target in (input_image,cards,images/'result-000.bin'):
        try:
            prep.write_manifest(target,pack,all_inputs)
            raise AssertionError('output must not overwrite input '+str(target))
        except ValueError as exc:check('OUTPUT_OVERLAPS_INPUT' in str(exc),'canonical input collision rejected: '+target.name)
        check(input_image.read_bytes()==original,'original input bytes preserved')
    for kind in ('symlink','hardlink'):
        alias=root/(kind+'.bin')
        try:
            if kind=='symlink':alias.symlink_to(input_image)
            else:alias.hardlink_to(input_image)
        except (OSError,NotImplementedError):
            check(True,kind+' creation unavailable on this runner');continue
        try:
            prep.write_manifest(alias,pack,all_inputs)
            raise AssertionError(kind+' alias must not overwrite input')
        except ValueError as exc:check('OUTPUT_OVERLAPS_INPUT' in str(exc),kind+' alias collision rejected')
        check(input_image.read_bytes()==original,'original bytes survive '+kind+' collision')
    saved_argv=sys.argv[:]
    try:
        sys.argv=['prepare','--input-image',str(input_image),'--cards-csv',str(cards),'--images-root',str(images),'--output',str(input_image)]
        try:prep.main();raise AssertionError('CLI must refuse output over input image')
        except ValueError as exc:check('OUTPUT_OVERLAPS_INPUT' in str(exc),'prepare CLI rejects output/input collision')
    finally:sys.argv=saved_argv
    check(input_image.read_bytes()==original,'prepare CLI collision preserves source bytes')
    manifest=root/"manifest.json";manifest.write_text(json.dumps(pack),encoding="utf-8")
    loaded,baseline=replay.load_manifest(manifest,images)
    check(len(loaded["resultCards"])==97 and baseline["retainedCount"]==97 and baseline["uniqueCardCount"]==97,"original input and all 97 source images are SHA-256 manifested and replay validator reads them")
    write(rows[:96])
    try:prep.build(input_image,cards,images);raise AssertionError("96 cards must be rejected")
    except ValueError as e:check("exactly 97" in str(e),"96 historical cards are rejected")
    dup=[dict(x) for x in rows];dup[1]["cardKey"]=dup[0]["cardKey"];write(dup)
    try:prep.build(input_image,cards,images);raise AssertionError("duplicate key must be rejected")
    except ValueError as e:check("duplicated" in str(e),"duplicate card identity is rejected")
    bad=[dict(x) for x in rows];bad[0]["imageFile"]="../outside.bin";write(bad)
    try:prep.build(input_image,cards,images);raise AssertionError("path traversal must be rejected")
    except ValueError as e:check("path traversal" in str(e),"image path traversal is rejected")
    write(rows);input_image.write_bytes(b"x"*418329)
    try:prep.build(input_image,cards,images);raise AssertionError("wrong original input size must be rejected")
    except ValueError as e:check("418330" in str(e),"input image must match historical 418330-byte evidence")
print('PASS; original-only Yandex TR manifest and output-path protection')
