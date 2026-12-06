#!/usr/bin/env python3
import importlib.util,copy
from pathlib import Path
p=Path(__file__).with_name("104-engine-keyword-card-detail2-probe.py");s=importlib.util.spec_from_file_location("detail2",p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
base={"schema":1,"targets":[{"id":"swisscows","name":"Swisscows","url":"https://swisscows.com/en/web?query=landscape%20architecture","origin":"https://swisscows.com","path":"/en/web","selectors":[".container",".content"]},{"id":"naver","name":"Naver","url":"https://search.naver.com/search.naver?where=nexearch&query=landscape%20architecture","origin":"https://search.naver.com","path":"/search.naver","selectors":[".sds-comps-vertical-layout",".sds-comps-image",".item"]}]}
assert m.valid_targets(base)
mutations=[lambda x:x["targets"][0].update(url="http://swisscows.com/en/web?query=landscape%20architecture"),lambda x:x["targets"][0].update(url="https://evil.test/en/web?query=landscape%20architecture",origin="https://evil.test"),lambda x:x["targets"][0].update(url="https://user:secret@swisscows.com/en/web?query=landscape%20architecture"),lambda x:x["targets"][0].update(url="https://swisscows.com/en/web?query=private"),lambda x:x["targets"][1].update(selectors=["body"]),lambda x:x["targets"][1].update(url="https://search.naver.com/search.naver?where=nexearch&query=private"),lambda x:x["targets"][1].update(url="https://search.naver.com/search.naver?where=nexearch&query=landscape%20architecture#x")]
for f in mutations:
 b=copy.deepcopy(base);f(b);assert not m.valid_targets(b)
assert not m.valid_targets({"schema":1,"targets":base["targets"]+[base["targets"][0]]})
assert m.safe_path("https://swisscows.com/en/web?q=private#x")=="https://swisscows.com/en/web"
assert m.safe_path("https://u:p@swisscows.com/en/web?q=x")==""
assert m.allowed_request("swisscows","GET","https://swisscows.com/en/web")
assert not m.allowed_request("swisscows","POST","https://swisscows.com/en/web")
assert not m.allowed_request("swisscows","GET","https://evil.test/")
assert not m.allowed_request("swisscows","GET","http://swisscows.com/")
assert not m.allowed_request("swisscows","GET","https://u:p@swisscows.com/")
print("PASS M153 target/URL/selector/redirect/request boundary: 14 assertions")