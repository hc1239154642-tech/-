import csv, hashlib, importlib.util, json, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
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
print("TOTAL 5 PASS; original-only Yandex TR 97-card manifest preparation")
