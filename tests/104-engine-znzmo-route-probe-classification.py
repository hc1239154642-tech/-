#!/usr/bin/env python3
import importlib.util,copy
from pathlib import Path
p=Path(__file__).with_name("104-engine-znzmo-route-probe.py");s=importlib.util.spec_from_file_location("znzmo_probe",p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
base={"schema":1,"queryLabel":"neutral-english-keyword","targets":[{"id":"znzmo-3d","name":"知末 3D","url":"https://www.znzmo.com/3d.html?keyword=landscape%20architecture","origin":"https://www.znzmo.com","path":"/3d.html"},{"id":"znzmo-su","name":"知末 SU","url":"https://www.znzmo.com/su.html?keyword=landscape%20architecture","origin":"https://www.znzmo.com","path":"/su.html"},{"id":"znzmo-cad","name":"知末 CAD","url":"https://www.znzmo.com/cad.html?keyword=landscape%20architecture","origin":"https://www.znzmo.com","path":"/cad.html"}]}
assert m.valid_targets(base)
mutations=[lambda x:x["targets"][0].update(url="https://www.znzmo.com/3d.html?keyword=private"),lambda x:x["targets"][1].update(url="https://www.znzmo.com/su.html?keyword=private"),lambda x:x["targets"][2].update(url="https://www.znzmo.com/cad.html?keyword=private"),lambda x:x["targets"][2].update(url="https://evil.test/cad.html?keyword=landscape%20architecture",origin="https://evil.test"),lambda x:x["targets"][2].update(url="http://www.znzmo.com/cad.html?keyword=landscape%20architecture"),lambda x:x["targets"][2].update(url="https://user:pass@www.znzmo.com/cad.html?keyword=landscape%20architecture"),lambda x:x["targets"][2].update(url="https://www.znzmo.com:443/cad.html?keyword=landscape%20architecture")]
for f in mutations:
 bad=copy.deepcopy(base);f(bad);assert not m.valid_targets(bad)
assert not m.valid_targets({"schema":1,"queryLabel":"neutral-english-keyword","targets":base["targets"]+[base["targets"][0]]})
assert m.allowed_request("znzmo-3d","GET","https://www.znzmo.com/3d.html")
assert not m.allowed_request("znzmo-3d","POST","https://www.znzmo.com/3d.html")
assert not m.allowed_request("znzmo-3d","GET","https://evil.test/")
assert not m.allowed_request("znzmo-3d","GET","http://www.znzmo.com/")
assert not m.allowed_request("znzmo-3d","GET","https://u:p@www.znzmo.com/")
assert m.classify(200,"https://www.znzmo.com/3d.html",{"resultCardCandidates":[{"samples":[{"textLength":70,"imageCount":1,"linkCount":1}]}]})=="STRUCTURAL_CANDIDATES_UNVERIFIED"
assert m.classify(200,"https://www.znzmo.com/su.html",{"resultCardCandidates":[{"samples":[{"textLength":8,"imageCount":1,"linkCount":5}]}],"bodyTextLength":700})=="NO_RESULT_STRUCTURE"
assert m.classify(403,"https://www.znzmo.com/cad.html",{})=="HTTP_ERROR"
assert m.classify(200,"https://www.znzmo.com/login",{"authSignal":True})=="AUTH_SIGNAL"
assert m.classify(200,"https://www.znzmo.com/",{"bodyTextLength":50})=="HOME_OR_SHELL_ONLY"
print("PASS M156 ZNZMO route/request/classification boundaries: 19 assertions")
