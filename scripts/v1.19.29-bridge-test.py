import importlib.util
import io
import json
import pathlib
import struct
import unittest
from unittest import mock

ROOT=pathlib.Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("aria2bridge", ROOT/"native"/"aria2_bridge_prototype.py")
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
ORIGIN="chrome-extension://"+"a"*32+"/"

class BridgeTests(unittest.TestCase):
    def test_frame(self):
        sample={"protocol":"jingsou-provider-v1","provider":"aria2","op":"status","args":{"gid":"0123456789abcdef"}}
        stream=io.BytesIO()
        mod.framed_write(stream, sample)
        stream.seek(0)
        self.assertEqual(mod.framed_read(stream),sample)
        with self.assertRaises(ValueError):
            mod.framed_read(io.BytesIO(struct.pack("<I",mod.MAX_MESSAGE+1)))
    def test_origin_and_operations(self):
        calls=[]
        def rpc(method,params,*,secret):
            calls.append((method,params,secret))
            return {"version":"1.37"} if method=="getVersion" else "0123456789abcdef"
        req=lambda op,args:dict(protocol="jingsou-provider-v1",provider="aria2",op=op,args=args)
        with self.assertRaises(PermissionError):
            mod.handle(req("capabilities",{}),origin="chrome-extension://"+"b"*32+"/",
                       allowed_origin=ORIGIN,secret="secret",rpc=rpc)
        self.assertEqual(mod.handle(req("capabilities",{}),origin=ORIGIN,
                         allowed_origin=ORIGIN,secret="secret",rpc=rpc)["available"],True)
        self.assertEqual(mod.handle(req("pause",{"gid":"0123456789abcdef"}),origin=ORIGIN,
                         allowed_origin=ORIGIN,secret="secret",rpc=rpc)["gid"],"0123456789abcdef")
        self.assertEqual(calls[-1][0],"pause")
        with self.assertRaises(ValueError):
            mod.handle(req("deleteAll",{}),origin=ORIGIN,allowed_origin=ORIGIN,secret="secret",rpc=rpc)
        with self.assertRaises(ValueError):
            mod.handle(req("status",{"gid":"../../x"}),origin=ORIGIN,allowed_origin=ORIGIN,secret="secret",rpc=rpc)
    def test_url_guards_and_enqueue(self):
        info=[(2,1,6,"",("8.8.8.8",443))]
        def rpc(method,params,*,secret):
            self.assertEqual(method,"addUri")
            self.assertEqual(params[1]["max-connection-per-server"],"4")
            self.assertNotIn("header",params[1])
            self.assertNotIn("dir",params[1])
            return "0123456789abcdef"
        base={"protocol":"jingsou-provider-v1","provider":"aria2","op":"enqueue",
              "args":{"url":"https://images.example.com/a.png","taskId":"t","resultId":"r",
                      "settings":{"connections":4}}}
        with mock.patch.object(mod.socket,"getaddrinfo",return_value=info):
            self.assertEqual(mod.handle(base,origin=ORIGIN,allowed_origin=ORIGIN,
                             secret="secret",rpc=rpc)["gid"],"0123456789abcdef")
        for u in ["http://example.com/a.jpg","https://localhost/a.jpg",
                  "https://192.168.1.1/a","https://example.internal/a","https://a:b@example.com/a"]:
            with self.assertRaises(ValueError):
                mod.safe_url(u)
        with mock.patch.object(mod.socket,"getaddrinfo",
                               return_value=[(2,1,6,"",("192.168.1.9",443))]):
            with self.assertRaises(ValueError):
                mod.safe_url("https://images.example.com/a.png")
if __name__=="__main__":
    unittest.main()
