#!/usr/bin/env python3
import copy,importlib.util
from pathlib import Path
p=Path(__file__).with_name("104-engine-keyword-card-detail3-probe.py")
s=importlib.util.spec_from_file_location("m157_probe",p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
base={"schema":1,"queryLabel":"neutral-english-keyword","targets":[
 {"id":"paulgo","name":"PaulGo","url":"https://paulgo.io/search?q=landscape%20architecture","origin":"https://paulgo.io","path":"/search","selectors":[".result",".result-default",".category-general",".result_inner",".thumbnail_link",".url_header"]},
 {"id":"flickr","name":"Flickr","url":"https://www.flickr.com/search/?text=landscape%20architecture","origin":"https://www.flickr.com","path":"/search/","selectors":[".photo-list-photo-view",".photo-list-photo-container",".view",".main"]}]}
assert m.valid_targets(base)
mutations=[
 lambda x:x["targets"][0].update(url="https://paulgo.io/search?q=private"),
 lambda x:x["targets"][0].update(url="https://evil.test/search?q=landscape%20architecture",origin="https://evil.test"),
 lambda x:x["targets"][0].update(url="http://paulgo.io/search?q=landscape%20architecture"),
 lambda x:x["targets"][0].update(url="https://user:pass@paulgo.io/search?q=landscape%20architecture"),
 lambda x:x["targets"][1].update(url="https://www.flickr.com/search/?text=private"),
 lambda x:x["targets"][1].update(selectors=["body"]),
 lambda x:x["targets"][1].update(url="https://www.flickr.com:443/search/?text=landscape%20architecture"),
]
for mutate in mutations:
 bad=copy.deepcopy(base);mutate(bad);assert not m.valid_targets(bad)
assert not m.valid_targets({"schema":1,"queryLabel":"neutral-english-keyword","targets":base["targets"]+[base["targets"][0]]})
assert m.allowed_request("paulgo","GET","https://paulgo.io/search")
assert not m.allowed_request("paulgo","POST","https://paulgo.io/search")
assert not m.allowed_request("paulgo","GET","https://evil.test/search")
assert not m.allowed_request("paulgo","GET","http://paulgo.io/search")
assert not m.allowed_request("paulgo","GET","https://u:p@paulgo.io/search")
paul={"textLength":120,"imageRecords":[{"path":"https://cdn.example.test/preview.jpg","width":240,"height":180,"alt":"building"}],"sourceLinkPaths":["https://publisher.example.test/project/"]}
assert m.classify_sample("paulgo",paul)
assert m.classify_sample("paulgo",{"textLength":120,"imageRecords":[{"path":"https://paulgo.io/image","naturalWidth":225,"naturalHeight":168}],"sourceLinkPaths":["https://publisher.example.test/project/"]})["kind"]=="general-web-result-thumbnail"
assert not m.classify_sample("paulgo",{"textLength":120,"imageRecords":[{"path":"https://paulgo.io/favicon.ico","width":16,"height":16}],"sourceLinkPaths":["https://publisher.example.test/project/"]})
assert not m.classify_sample("paulgo",{"textLength":120,"imageRecords":[],"sourceLinkPaths":["https://publisher.example.test/project/"]})
assert not m.classify_sample("paulgo",{"textLength":120,"imageRecords":[{"path":"https://cdn.example.test/preview.jpg","width":240,"height":180}],"sourceLinkPaths":["https://www.youtube.com/"]})
flickr={"textLength":0,"photoId":"123456789","imageRecords":[{"path":"https://live.staticflickr.com/65535/123456789_abcd.jpg"}],"sourceLinkPaths":["https://www.flickr.com/photos/example/123456789/"]}
assert m.classify_sample("flickr",flickr)
assert not m.classify_sample("flickr",{"textLength":80,"photoId":"123456789","imageRecords":[{"path":"https://live.staticflickr.com/65535/123456789_abcd.jpg"}],"sourceLinkPaths":["https://www.flickr.com/search/"]})
assert m.classify_sample("flickr",{"textLength":0,"imageRecords":[{"path":"https://live.staticflickr.com/65535/123456789_abcd.jpg"}],"sourceLinkPaths":["https://www.flickr.com/photos/example/123456789/"]})
assert not m.classify_sample("flickr",{"textLength":0,"imageRecords":[{"path":"https://live.staticflickr.com/65535/123456789_abcd.jpg"}],"sourceLinkPaths":["https://www.flickr.com/photos/example/"]})
assert not m.classify_sample("flickr",{"textLength":80,"photoId":"123456789","imageRecords":[{"path":"https://www.flickr.com/logo.svg"}],"sourceLinkPaths":["https://www.flickr.com/photos/example/123456789/"]})
assert m.classify_sample("flickr",{"textLength":0,"imageRecords":[{"path":"https://live.staticflickr.com/65535/123456789_abcd.jpg"}],"sourceLinkPaths":["https://www.flickr.com/photos/example/123456789/"]})
assert not m.classify_sample("flickr",{"textLength":0,"photoId":"123456789","imageRecords":[{"path":"https://live.staticflickr.com/65535/123456789_abcd.jpg"}],"sourceLinkPaths":["https://www.flickr.com/search/"]})
assert m.unresolved_flickr_tile({"textLength":0,"imageRecords":[{"path":"https://live.staticflickr.com/65535/123456789_abcd.jpg"}],"sourceLinkPaths":["https://www.flickr.com/search/"]})
assert not m.unresolved_flickr_tile({"textLength":0,"imageRecords":[{"path":"https://combo.staticflickr.com/logo.svg"}],"sourceLinkPaths":["https://www.flickr.com/search/"]})
assert m.classify_status(200,"https://www.flickr.com/search/",{"bodyTextLength":600,"structuralCandidateCount":12})=="STRUCTURAL_CANDIDATES_UNVERIFIED"
assert m.classify_status(403,"https://paulgo.io/search",{})=="ACCESS_BLOCKED"
assert m.classify_status(502,"https://paulgo.io/search",{})=="HTTP_ERROR"
assert m.classify_status(200,"https://paulgo.io/",{"bodyTextLength":100})=="HOME_OR_SHELL_ONLY"
assert m.classify_status(200,"https://paulgo.io/search",{"bodyTextLength":900,"resultCardCandidates":[]})=="NO_RESULT_CARD_EVIDENCE"
assert m.classify_status(200,"https://paulgo.io/search",{"bodyTextLength":900,"structuralCandidateCount":12})=="STRUCTURAL_CANDIDATES_UNVERIFIED"
assert m.classify_status(200,"https://paulgo.io/search",{"bodyTextLength":900,"structuralCandidateCount":0})=="NO_RESULT_CARD_EVIDENCE"
print("PASS M157 exact target/request/redirect and PaulGo/Flickr card evidence boundaries")
