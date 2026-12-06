#!/usr/bin/env python3
import importlib.util,copy
from pathlib import Path
p=Path(__file__).with_name("104-engine-keyword-next-generic-probe.py");s=importlib.util.spec_from_file_location("next_probe",p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
base={"schema":1,"queryLabel":"neutral-english-keyword","targets":[
{"id":"mungfali","name":"Mungfali","url":"https://mungfali.com/explore.php?q=landscape%20architecture","origin":"https://mungfali.com","path":"/explore.php"},
{"id":"huaban","name":"花瓣","url":"https://huaban.com/search?q=landscape%20architecture","origin":"https://huaban.com","path":"/search"},
{"id":"xiaohongshu","name":"小红书","url":"https://www.xiaohongshu.com/search_result?keyword=landscape%20architecture&source=web_search_result_notes","origin":"https://www.xiaohongshu.com","path":"/search_result"},
{"id":"wechat-search","name":"微信搜一搜","url":"https://weixin.sogou.com/weixin?type=2&query=landscape%20architecture","origin":"https://weixin.sogou.com","path":"/weixin"},
{"id":"yahoo-web","name":"Yahoo 网页","url":"https://search.yahoo.com/search?p=landscape%20architecture","origin":"https://search.yahoo.com","path":"/search"}]}
assert m.valid_targets(base)
mutations=[
 lambda x:x["targets"][0].update(url="https://mungfali.com/explore.php?q=private"),
 lambda x:x["targets"][1].update(url="https://huaban.com/search?q=private"),
 lambda x:x["targets"][2].update(url="https://www.xiaohongshu.com/search_result?keyword=private&source=web_search_result_notes"),
 lambda x:x["targets"][3].update(url="https://weixin.sogou.com/weixin?type=1&query=landscape%20architecture"),
 lambda x:x["targets"][4].update(url="https://evil.test/search?p=landscape%20architecture",origin="https://evil.test"),
 lambda x:x["targets"][4].update(url="http://search.yahoo.com/search?p=landscape%20architecture"),
 lambda x:x["targets"][4].update(url="https://user:pass@search.yahoo.com/search?p=landscape%20architecture"),
 lambda x:x["targets"][4].update(url="https://search.yahoo.com:443/search?p=landscape%20architecture"),
]
for mutate in mutations:
 bad=copy.deepcopy(base);mutate(bad);assert not m.valid_targets(bad)
assert not m.valid_targets({"schema":1,"queryLabel":"neutral-english-keyword","targets":base["targets"]+[base["targets"][0]]})
assert m.allowed_request("mungfali","GET","https://mungfali.com/explore.php")
assert not m.allowed_request("mungfali","POST","https://mungfali.com/explore.php")
assert not m.allowed_request("mungfali","GET","https://evil.test/")
assert not m.allowed_request("mungfali","GET","http://mungfali.com/")
assert not m.allowed_request("mungfali","GET","https://u:p@mungfali.com/")
assert m.classify(200,"https://huaban.com/search",{"resultCardCandidates":[{"samples":[{"textLength":70,"imageCount":1,"linkCount":1}]}]})=="STRUCTURAL_CANDIDATES_UNVERIFIED"
assert m.classify(200,"https://site.test/search",{"resultCardCandidates":[{"samples":[{"textLength":10,"imageCount":1,"linkCount":5}]}],"bodyTextLength":800})=="NO_RESULT_STRUCTURE"
assert m.classify(200,"https://site.test/login",{"authSignal":True})=="AUTH_SIGNAL"
assert m.classify(200,"https://site.test/",{"bodyTextLength":50})=="HOME_OR_SHELL_ONLY"
assert m.classify(403,"https://site.test/",{})=="HTTP_ERROR"
print("PASS M155 five-engine route/request/result-classification boundaries: 20 assertions")
