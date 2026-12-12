#!/usr/bin/env python3
"""Build a Yandex TR historical manifest only from the original user-supplied assets.

The diagnostic log does not contain the original image/card bytes. This utility
does not download, synthesize, or infer any missing historical image or identity.
"""
from __future__ import annotations
import argparse, csv, hashlib, json, re
from pathlib import Path, PurePosixPath
from output_path_safety import atomic_write_text

EXPECTED_BYTES=418330
EXPECTED_CARDS=97
TASK_ID="d8a70fe0-8543-4efe-bdc7-359476e2f10b"
LOG_SHA="98d722554e99aa980e1966bfa6d5cabc156f77d49203de704bd9a7c6c1fee5de"

def relative(raw):
    if not isinstance(raw,str) or not raw or len(raw)>500 or "\\" in raw:
        raise ValueError("imageFile must be a safe relative POSIX path")
    p=PurePosixPath(raw)
    if p.is_absolute() or any(x in ("",".","..") for x in p.parts) or (p.parts and re.match(r"^[A-Za-z]:",p.parts[0])):
        raise ValueError("imageFile path traversal or absolute path rejected")
    return str(p)

def contained(root,raw):
    rel=relative(raw);target=(root/rel).resolve()
    try: target.relative_to(root.resolve())
    except ValueError: raise ValueError("imageFile resolves outside images root")
    if not target.is_file(): raise FileNotFoundError("historical image missing: "+rel)
    return target

def digest(path):
    h=hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda:f.read(1024*1024),b""):h.update(chunk)
    return h.hexdigest()

def build(input_image:Path,cards_csv:Path,images_root:Path):
    if not input_image.is_file(): raise FileNotFoundError("original uploaded input image missing")
    if input_image.stat().st_size!=EXPECTED_BYTES: raise ValueError("original input image must be exactly 418330 bytes")
    input_hash=digest(input_image)
    with cards_csv.open(encoding="utf-8-sig",newline="") as f:
        reader=csv.DictReader(f)
        if reader.fieldnames!=["cardKey","imageFile"]: raise ValueError("cards CSV header must be exactly cardKey,imageFile")
        rows=list(reader)
    if len(rows)!=EXPECTED_CARDS: raise ValueError("historical cards CSV must contain exactly 97 rows")
    seen=set();cards=[]
    for row in rows:
        key=row.get("cardKey","")
        if not isinstance(key,str) or not re.fullmatch(r"[a-fA-F0-9]{64}",key) or key.lower() in seen:
            raise ValueError("cardKey missing, invalid or duplicated")
        seen.add(key.lower())
        rel=relative(row.get("imageFile",""))
        path=contained(images_root,rel)
        cards.append({"cardKey":key.lower(),"imageFile":rel,"imageSha256":digest(path)})
    return {
      "format":"jingsou-yandex-tr-97-result-baseline","version":1,"region":"yandex-tr",
      "historicalRun":{"taskId":TASK_ID,"sourceLogSha256":LOG_SHA,"retainedCount":97,"failureCount":4,"eventCount":29,"inputBytes":EXPECTED_BYTES,"uploadFileInputAcceptedEvents":4,"finalStatus":"done"},
      "inputImage":{"imageFile":input_image.name,"sha256":input_hash},
      "resultCards":cards
    }

def write_manifest(output:Path,pack:dict,input_paths):
 atomic_write_text(output,json.dumps(pack,ensure_ascii=False,indent=2)+"\n",input_paths)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--input-image",type=Path,required=True,help="the exact original 418330-byte historical input image")
    ap.add_argument("--cards-csv",type=Path,required=True,help="CSV with exact columns cardKey,imageFile and 97 original card rows")
    ap.add_argument("--images-root",type=Path,required=True,help="root directory containing the original input and 97 result images")
    ap.add_argument("--output",type=Path,required=True)
    a=ap.parse_args()
    if a.input_image.resolve().parent!=a.images_root.resolve():
        raise ValueError("original input image must be stored directly inside images-root")
    pack=build(a.input_image,a.cards_csv,a.images_root)
    inputs=[a.input_image,a.cards_csv]+[a.images_root/row["imageFile"] for row in pack["resultCards"]]
    write_manifest(a.output,pack,inputs)
    print(json.dumps({"manifest":str(a.output),"inputBytes":EXPECTED_BYTES,"resultCards":len(pack["resultCards"]),"inputSha256":pack["inputImage"]["sha256"]},ensure_ascii=False))
    return 0

if __name__=="__main__":
    raise SystemExit(main())
