#!/usr/bin/env python3
"""Unit tests for conservative M151 result-card evidence classification."""
import importlib.util
from pathlib import Path

root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("keyword_card_probe",root/"tests/104-engine-keyword-card-detail-probe.py")
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
classify=module.classify_result_cards

def sample(text=120,images=None,links=None):
    return {"textLength":text,"imageCount":len(images or []),"linkCount":len(links or []),
            "imagePaths":images or [],"linkPaths":links or []}

# Generic page shell, same-origin assets and navigation are not search results.
shell=[{"selector":".flex","samples":[sample(images=["https://www.dogpile.com/img/logo.svg"],
      links=["https://www.dogpile.com/","https://www.facebook.com/ArfieFromDogpile"])]}]
assert classify(shell,"https://www.dogpile.com/search")==[]

# App-store/social links alone must not promote a page to result-card evidence.
stores=[{"selector":"._6wOas","samples":[sample(images=["https://www.qwant.com/assets/banner.png"],
      links=["https://play.google.com/store/apps/details","https://itunes.apple.com/us/app/qwant"])]}]
assert classify(stores,"https://www.qwant.com/")==[]

# A candidate needs an external image plus at least two distinct external result hosts.
real=[{"selector":".result-card","samples":[sample(images=["https://images.example-cdn.com/a.jpg"],
      links=["https://publisher-one.example/a","https://publisher-two.example/b"])]}]
assert len(classify(real,"https://search.example/"))==1

# Textless and same-origin-image candidates remain inconclusive.
weak=[{"selector":".candidate","samples":[sample(text=5,images=["https://cdn.search.example/a.jpg"],
      links=["https://publisher-one.example/a","https://publisher-two.example/b"])]}]
assert classify(weak,"https://search.example/")==[]
print("PASS M151 classifier: shell/store false positives rejected; external image + distinct result hosts required")
