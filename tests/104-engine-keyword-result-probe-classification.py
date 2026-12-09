#!/usr/bin/env python3
"""Pure classification tests for the first-stage keyword DOM probe."""
import importlib.util
from pathlib import Path
root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("keyword_surface_probe",root/"tests/104-engine-keyword-result-probe.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
classify=module.classify_probe_status
assert classify(200,"https://cdn.startpage.com/sp/cdn/error-pages/blocked.html",{"challengeSignal":False,"resultCardCandidates":[]})=="ACCESS_BLOCKED"
assert classify(200,"https://www.qwant.com/",{"challengeSignal":False,"resultCardCandidates":[]})=="HOME_OR_SHELL_ONLY"
assert classify(200,"https://www.dogpile.com/search",{"challengeSignal":False,"resultCardCandidates":[{"selector":".flex"}]})=="STRUCTURAL_CANDIDATES_UNVERIFIED"
assert classify(200,"https://www.oscobo.com/search",{"challengeSignal":False,"resultCardCandidates":[]})=="NO_RESULT_STRUCTURE"
assert classify(500,"https://example.com/search",{"challengeSignal":False,"resultCardCandidates":[]})=="HTTP_ERROR"
assert classify(200,"https://example.com/search",{"challengeSignal":True,"resultCardCandidates":[]})=="ACCESS_BLOCKED"
print("PASS keyword probe classification: HTTP, block, homepage, no-structure and unverified-candidate states remain distinct")
