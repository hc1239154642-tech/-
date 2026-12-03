#!/usr/bin/env python3
"""Boundary tests for fourth-batch keyword probe status classification."""
import importlib.util
from pathlib import Path
root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("keyword_next_probe",root/"tests/104-engine-keyword-result-probe-next.py")
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
classify=module.classify_probe_status
assert classify(403,"https://example.test/search",{})=="ACCESS_BLOCKED"
assert classify(429,"https://example.test/search",{})=="ACCESS_BLOCKED"
assert classify(200,"https://example.test/blocked",{})=="ACCESS_BLOCKED"
assert classify(200,"https://example.test/search",{"challengeSignal":True})=="ACCESS_BLOCKED"
assert classify(503,"https://example.test/search",{})=="HTTP_ERROR"
assert classify(None,"",{})=="HTTP_ERROR"
assert module.classify_navigation_error(RuntimeError("net::ERR_BLOCKED_BY_ADMINISTRATOR"))=="ENVIRONMENT_BLOCKED"
assert module.classify_navigation_error(TimeoutError("navigation timed out"))=="NAVIGATION_TIMEOUT"
assert module.classify_navigation_error(RuntimeError("unexpected browser failure"))=="NAVIGATION_ERROR"
assert module.safe_origin_path("https://example.test/search?q=private#fragment")=="https://example.test/search"
assert module.safe_origin_path("javascript:alert(1)")==""
assert module.safe_origin_path("https://user:secret@example.test/search?q=private")==""
assert module.allowed_final_host("swisscows","https://swisscows.com/en/web?query=landscape%20architecture")
assert not module.allowed_final_host("swisscows","https://evil.example/en/web?query=landscape%20architecture")
assert not module.allowed_final_host("swisscows","http://swisscows.com/en/web?query=landscape%20architecture")
assert not module.allowed_final_host("swisscows","https://user:secret@swisscows.com/en/web?query=landscape%20architecture")
assert module.allowed_final_host("duckduckgo-images","https://duckduckgo.com/?q=landscape%20architecture&iax=images&ia=images")
assert module.allowed_final_host("flickr","https://www.flickr.com/search/?text=landscape%20architecture")
assert module.allowed_final_host("yahoo-hk","https://hk.search.yahoo.com/search?p=landscape%20architecture")
base={"schema":1,"targets":[
 {"id":"swisscows","name":"Swisscows","url":"https://swisscows.com/en/web?query=landscape%20architecture","origin":"https://swisscows.com","path":"/en/web"},
 {"id":"yahoo-tw","name":"Yahoo","url":"https://tw.search.yahoo.com/search?p=landscape%20architecture","origin":"https://tw.search.yahoo.com","path":"/search"},
 {"id":"searxng-leptons","name":"Leptons","url":"https://search.leptons.xyz/searxng/search?q=landscape%20architecture","origin":"https://search.leptons.xyz","path":"/searxng/search"},
 {"id":"paulgo","name":"PaulGo","url":"https://paulgo.io/search?q=landscape%20architecture","origin":"https://paulgo.io","path":"/search"},
 {"id":"naver","name":"Naver","url":"https://search.naver.com/search.naver?where=nexearch&query=landscape%20architecture","origin":"https://search.naver.com","path":"/search.naver"},
 {"id":"duckduckgo-images","name":"DuckDuckGo 图片","url":"https://duckduckgo.com/?q=landscape%20architecture&iax=images&ia=images","origin":"https://duckduckgo.com","path":"/"},
 {"id":"flickr","name":"Flickr","url":"https://www.flickr.com/search/?text=landscape%20architecture","origin":"https://www.flickr.com","path":"/search/"},
 {"id":"yahoo-hk","name":"Yahoo 香港","url":"https://hk.search.yahoo.com/search?p=landscape%20architecture","origin":"https://hk.search.yahoo.com","path":"/search"}]}
assert module.valid_target_payload(base)
for mutate in [
 lambda x:x["targets"][0].update(url="http://swisscows.com/en/web?query=landscape%20architecture"),
 lambda x:x["targets"][0].update(url="https://evil.example/en/web?query=landscape%20architecture",origin="https://evil.example"),
 lambda x:x["targets"][0].update(url="https://user:secret@swisscows.com/en/web?query=landscape%20architecture"),
 lambda x:x["targets"][0].update(url="https://swisscows.com/en/web?query=landscape%20architecture#frag"),
 lambda x:x["targets"][0].update(url="https://swisscows.com/other?query=landscape%20architecture",path="/other"),
 lambda x:x["targets"][0].update(origin="https://evil.example"),
 lambda x:x["targets"][0].update(url="https://swisscows.com/en/web?query=private%20term"),
 lambda x:x["targets"][0].update(url="https://swisscows.com/en/web?query=landscape%20architecture&extra=1"),
]:
 import copy
 bad=copy.deepcopy(base);mutate(bad);assert not module.valid_target_payload(bad)
dup={"schema":1,"targets":base["targets"][:-1]+[base["targets"][0]]}
assert not module.valid_target_payload(dup)
for invalid in ([],{},None,3):
 import copy
 bad=copy.deepcopy(base);bad["targets"][0]["id"]=invalid
 assert not module.valid_target_payload(bad)
import asyncio
from types import SimpleNamespace
class FakeRoute:
 def __init__(self,method,url):
  self.request=SimpleNamespace(method=method,url=url)
  self.action=None
 async def continue_(self):self.action="continue"
 async def abort(self):self.action="abort"
async def check_routes():
 for method,url,expected in [
  ("GET","https://swisscows.com/en/web","continue"),
  ("POST","https://swisscows.com/en/web","abort"),
  ("GET","https://evil.example/redirect","abort")]:
  route=FakeRoute(method,url)
  await module.restrict_request(route,"swisscows")
  assert route.action==expected
asyncio.run(check_routes())
assert module.allowed_request("swisscows","GET","https://swisscows.com/en/web?query=landscape%20architecture")
assert not module.allowed_request("swisscows","POST","https://swisscows.com/en/web")
assert not module.allowed_request("swisscows","GET","https://evil.example/redirect")
assert not module.allowed_request("swisscows","GET","http://swisscows.com/en/web")
assert not module.valid_target_payload([])
assert not module.valid_target_payload({"schema":1,"targets":"not-a-list"})
assert classify(200,"https://example.test/",{"resultCardCandidates":[]})=="HOME_OR_SHELL_ONLY"
assert classify(200,"https://example.test/search",{"resultCardCandidates":[]})=="NO_RESULT_STRUCTURE"
assert classify(200,"https://example.test/search",{"resultCardCandidates":[{"selector":".candidate"}]})=="STRUCTURAL_CANDIDATES_UNVERIFIED"
print("PASS fourth-batch classifier: access blocks, HTTP failures, shells, empty pages and unverified candidates remain distinct")
