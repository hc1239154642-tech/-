"""Path identity and atomic report writes; never replace an input asset."""
from __future__ import annotations
import os,tempfile
from pathlib import Path
def assert_output_disjoint(output:Path,inputs)->None:
 target=Path(output);resolved=target.resolve(strict=False)
 for raw in inputs:
  if raw is None:continue
  source=Path(raw)
  if not source.exists():continue
  if resolved==source.resolve(strict=True):raise ValueError("OUTPUT_OVERLAPS_INPUT: "+str(source))
  try:
   if target.exists() and os.path.samefile(target,source):raise ValueError("OUTPUT_OVERLAPS_INPUT: "+str(source))
  except FileNotFoundError:pass
def contained_file(root:Path,relative:str)->Path:
 root_real=Path(root).resolve(strict=True);target=(root_real/relative).resolve(strict=True)
 try:target.relative_to(root_real)
 except ValueError as exc:raise ValueError("INPUT_PATH_ESCAPES_ROOT: "+relative) from exc
 if not target.is_file():raise FileNotFoundError("INPUT_FILE_MISSING: "+relative)
 return target
def atomic_write_text(output:Path,content:str,inputs=())->None:
 target=Path(output);inputs=tuple(Path(x) for x in inputs if x is not None)
 assert_output_disjoint(target,inputs);target.parent.mkdir(parents=True,exist_ok=True)
 fd,raw_tmp=tempfile.mkstemp(prefix="."+target.name+".",suffix=".tmp",dir=str(target.parent));tmp=Path(raw_tmp)
 try:
  assert_output_disjoint(tmp,inputs)
  with os.fdopen(fd,"w",encoding="utf-8",newline="") as stream:
   stream.write(content);stream.flush();os.fsync(stream.fileno())
  assert_output_disjoint(target,inputs);os.replace(tmp,target)
 except BaseException:
  try:os.close(fd)
  except OSError:pass
  try:tmp.unlink()
  except FileNotFoundError:pass
  raise
