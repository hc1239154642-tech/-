#!/usr/bin/env python3
import importlib.util,copy
from pathlib import Path
p=Path(__file__).with_name("104-engine-keyword-route-probe.py");s=importlib.util.spec_from_file_location("route_probe",p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
base={"schema":1,"queryLabel":"neutral-english-keyword","targets":[
{"id":"naver-image-route","name":"Naver Images","url":"https://search.naver.com/search.naver?where=image&query=landscape%20architecture","origin":"https://search.naver.com","path":"/search.naver"},
{"id":"swisscows-image-route","name":"Swisscows Images","url":"https://swisscows.com/en/images?query=landscape%20architecture","origin":"https://swisscows.com","path":"/en/images"},
{"id":"3d66","name":"3D溜溜","url":"https://www.3d66.com/search.html?keyword=landscape%20architecture","origin":"https://www.3d66.com","path":"/search.html"},
{"id":"jjkjnet","name":"集简设计","url":"https://www.jjkjnet.com/search/index/keyword/landscape%20architecture.html","origin":"https://www.jjkjnet.com","path":"/search/index/keyword/landscape%20architecture.html"},
{"id":"znzmo-picture","name":"知末 图片","url":"https://www.znzmo.com/picture.html?keyword=landscape%20architecture","origin":"https://www.znzmo.com","path":"/picture.html"}]}
assert m.valid_targets(base)
mutations=[
 lambda x:x["targets"][0].update(url="https://search.naver.com/search.naver?where=nexearch&query=landscape%20architecture"),
 lambda x:x["targets"][0].update(url="https://search.naver.com/search.naver?where=image&query=private"),
 lambda x:x["targets"][1].update(url="https://swisscows.com/en/web?query=landscape%20architecture"),
 lambda x:x["targets"][2].update(url="https://evil.test/search.html?keyword=landscape%20architecture",origin="https://evil.test"),
 lambda x:x["targets"][3].update(path="/search"),
 lambda x:x["targets"][4].update(url="http://www.znzmo.com/picture.html?keyword=landscape%20architecture"),
 lambda x:x["targets"][4].update(url="https://user:pass@www.znzmo.com/picture.html?keyword=landscape%20architecture"),
 lambda x:x["targets"][4].update(url="https://www.znzmo.com:443/picture.html?keyword=landscape%20architecture"),
]
for mutate in mutations:
 bad=copy.deepcopy(base);mutate(bad);assert not m.valid_targets(bad)
assert not m.valid_targets({"schema":1,"queryLabel":"neutral-english-keyword","targets":base["targets"]+[base["targets"][0]]})
assert m.allowed_request("naver-image-route","GET","https://search.naver.com/search.naver")
assert not m.allowed_request("naver-image-route","POST","https://search.naver.com/search.naver")
assert not m.allowed_request("naver-image-route","GET","https://evil.test/")
assert not m.allowed_request("naver-image-route","GET","http://search.naver.com/")
assert not m.allowed_request("naver-image-route","GET","https://user:pass@search.naver.com/")
assert m.classify(200,"https://search.naver.com/search.naver",{"resultCardCandidates":[{"selector":".image","samples":[{"textLength":88,"imageCount":1,"linkCount":1}]}]})=="STRUCTURAL_CANDIDATES_UNVERIFIED"
assert m.classify(200,"https://swisscows.com/en/images",{"resultCardCandidates":[{"selector":".container","samples":[{"textLength":0,"imageCount":1,"linkCount":5},{"textLength":20,"imageCount":3,"linkCount":7}]}],"bodyTextLength":767})=="NO_RESULT_STRUCTURE"
assert m.classify(200,"https://swisscows.com/en/images",{"resultCardCandidates":[],"bodyTextLength":900})=="NO_RESULT_STRUCTURE"
assert m.classify(200,"https://site.test/blocked",{"resultCardCandidates":[]})=="ACCESS_BLOCKED"
assert m.classify(403,"https://site.test/",{})=="HTTP_ERROR"
assert m.classify(200,"https://site.test/",{"authSignal":True})=="AUTH_SIGNAL"
print("PASS M154 route/host/query/request/status boundaries: 20 assertions")
