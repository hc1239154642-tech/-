#!/usr/bin/env python3
import importlib.util
from pathlib import Path
p=Path(__file__).with_name("104-engine-keyword-card-detail4-probe.py")
s=importlib.util.spec_from_file_location("m158_probe",p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
base={"schema":1,"queryLabel":"neutral-english-keyword","targets":[
 {"id":"paulgo","name":"PaulGo","url":"https://paulgo.io/search?q=landscape%20architecture","origin":"https://paulgo.io","path":"/search","selectors":[".result",".result-default",".category-general",".result_inner",".thumbnail_link",".url_header"]},
 {"id":"flickr","name":"Flickr","url":"https://www.flickr.com/search/?text=landscape%20architecture","origin":"https://www.flickr.com","path":"/search/","selectors":[".photo-list-photo-view",".photo-list-photo-container",".view",".main"]}]}
assert m.m.valid_targets(base)
assert m.m.allowed_request("paulgo","GET","https://paulgo.io/search")
assert not m.m.allowed_request("paulgo","POST","https://paulgo.io/search")
assert not m.m.allowed_request("flickr","GET","https://live.staticflickr.com/photo.jpg")
assert not m.m.allowed_request("flickr","GET","https://evil.test/")
src=p.read_text(encoding="utf8")
for forbidden in [".click(",".fill(",".press(",".set_input_files(",".scroll(",".scrollTo(","page.content(","page.screenshot(","document.cookie","localStorage","sessionStorage","innerHTML","outerHTML"]:assert forbidden not in src,forbidden
for required in ["data-photo-id","data-photo-url","aria-controls","aria-expanded","photo.gne","categoryLinks","categoryButtons","photoRoutes","tilePhotoRoutes","moreButtons","same-host HTTPS GET","paginationEvidenceVerified"]:assert required in src,required
assert m.classify_detail("paulgo",{"categoryLinks":[],"categoryButtons":[]})=="GENERAL_WEB_RESULTS_ONLY"
assert m.classify_detail("paulgo",{"categoryLinks":[],"categoryButtons":[{}]})=="IMAGE_CATEGORY_CONTROL_CANDIDATE"
assert m.classify_detail("flickr",{"photoRoutes":["https://www.flickr.com/photos/user/123/"],"tilePhotoRoutes":[]})=="PHOTO_TILES_WITHOUT_DETAIL_LINK"
assert m.classify_detail("flickr",{"tilePhotoRoutes":["https://www.flickr.com/photos/user/123/"]})=="PHOTO_DETAIL_LINKS_FOUND"
print("PASS M158 exact-target, same-host GET, Flickr identity, PaulGo category and no-interaction contract")
