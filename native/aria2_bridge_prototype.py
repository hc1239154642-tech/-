#!/usr/bin/env python3
"""JingSou aria2 Native Messaging prototype (NOT an installed/production host).
Fixed localhost RPC only. Windows packaging/registry registration is intentionally absent.
Requires JINGSOU_ALLOWED_ORIGIN and ARIA2_RPC_SECRET in host process environment.
"""
import ipaddress
import json
import os
import re
import socket
import struct
import sys
import urllib.error
import urllib.parse
import urllib.request

MAX_MESSAGE = 1024 * 1024
GID = re.compile(r"^[0-9a-fA-F]{16}$")
OPS = {"capabilities", "enqueue", "status", "pause", "resume", "cancel"}

def safe_url(value):
    if not isinstance(value, str) or len(value) > 8192:
        raise ValueError("INVALID_URL")
    u = urllib.parse.urlsplit(value)
    if (u.scheme != "https" or not u.hostname or u.username or u.password or u.fragment
            or u.port not in (None, 443)):
        raise ValueError("UNSAFE_DOWNLOAD_URL")
    host = u.hostname.lower().rstrip(".")
    if not host or "." not in host or host.endswith((".local", ".internal", ".localhost", ".test", ".invalid")):
        raise ValueError("UNSAFE_DOWNLOAD_HOST")
    try:
        # Prevent direct private IP and private DNS resolution at admission.
        # This is NOT enough against redirect or DNS rebinding in aria2; treat
        # externally supplied URLs as untrusted until a hardened host is audited.
        addresses = {info[4][0] for info in socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)}
        if not addresses or any(not ipaddress.ip_address(ip).is_global for ip in addresses):
            raise ValueError("UNSAFE_DOWNLOAD_HOST")
    except (OSError, ValueError) as exc:
        raise ValueError("UNSAFE_DOWNLOAD_HOST") from exc
    return value

def framed_read(inp):
    prefix = inp.read(4)
    if len(prefix) != 4:
        raise ValueError("INVALID_FRAME")
    count = struct.unpack("<I", prefix)[0]
    if count < 2 or count > MAX_MESSAGE:
        raise ValueError("INVALID_FRAME_LENGTH")
    payload = inp.read(count)
    if len(payload) != count:
        raise ValueError("TRUNCATED_FRAME")
    return json.loads(payload.decode("utf-8"))

def framed_write(out, obj):
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if len(data) > MAX_MESSAGE:
        raise ValueError("RESPONSE_TOO_LARGE")
    out.write(struct.pack("<I", len(data)))
    out.write(data)
    out.flush()

def bounded(value, minimum, maximum, default):
    try:
        n = int(value)
    except (ValueError, TypeError):
        return default
    return max(minimum, min(maximum, n))

def aria_rpc(method, params, *, secret):
    if not secret:
        raise RuntimeError("NOT_CONFIGURED")
    payload = json.dumps({"jsonrpc": "2.0", "id": "jingsou",
                          "method": "aria2." + method,
                          "params": ["token:" + secret, *params]}).encode()
    request = urllib.request.Request("http://127.0.0.1:6800/jsonrpc", payload,
                                     {"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=4) as resp:
            if resp.status != 200:
                raise RuntimeError("ARIA2_RPC_ERROR")
            data = json.loads(resp.read(MAX_MESSAGE).decode("utf-8"))
    except (OSError, ValueError, urllib.error.URLError) as exc:
        raise RuntimeError("ARIA2_UNAVAILABLE") from exc
    if "error" in data:
        raise RuntimeError("ARIA2_RPC_ERROR")
    return data.get("result")

def handle(message, *, origin, allowed_origin, secret, rpc=aria_rpc):
    if not allowed_origin or not origin or origin != allowed_origin or not re.fullmatch(
        r"chrome-extension://[a-p]{32}/", origin
    ):
        raise PermissionError("UNAUTHORIZED_ORIGIN")
    if not isinstance(message, dict) or message.get("protocol") != "jingsou-provider-v1" or message.get("provider") != "aria2":
        raise ValueError("INVALID_PROTOCOL")
    op = message.get("op")
    if op not in OPS:
        raise ValueError("UNSUPPORTED_OPERATION")
    args = message.get("args")
    if not isinstance(args, dict):
        raise ValueError("INVALID_ARGUMENTS")
    if op == "capabilities":
        # Cannot claim available until actual RPC connection succeeds.
        version = rpc("getVersion", [], secret=secret)
        return {"provider": "aria2", "available": True,
                "version": str(version.get("version", "unknown"))[:30]}
    if op == "enqueue":
        url = safe_url(args.get("url"))
        settings = args.get("settings") or {}
        if not isinstance(settings, dict) or not args.get("taskId") or not args.get("resultId"):
            raise ValueError("INVALID_ARGUMENTS")
        c = bounded(settings.get("connections"), 1, 16, 4)
        # Controlled output directory must be configured on aria2 server.
        # Never accept arbitrary --dir, --out, headers or credentials from extension.
        options = {"split": str(c), "max-connection-per-server": str(c),
                   "min-split-size": "1M", "continue": "true",
                   "follow-torrent": "false", "follow-metalink": "false"}
        gid = rpc("addUri", [[url], options], secret=secret)
        if not GID.fullmatch(str(gid)):
            raise RuntimeError("INVALID_ARIA2_GID")
        return {"gid": gid}
    gid = args.get("gid")
    if not isinstance(gid, str) or not GID.fullmatch(gid):
        raise ValueError("INVALID_GID")
    if op == "status":
        keys = ["gid", "status", "totalLength", "completedLength", "downloadSpeed", "errorCode"]
        return rpc("tellStatus", [gid, keys], secret=secret)
    return {"gid": rpc({"pause": "pause", "resume": "unpause", "cancel": "remove"}[op],
                       [gid], secret=secret)}

def main():
    # Chrome supplies the calling extension origin as argv[1] on Windows.
    origin = sys.argv[1] if len(sys.argv) > 1 else ""
    try:
        msg = framed_read(sys.stdin.buffer)
        data = handle(msg, origin=origin, allowed_origin=os.environ.get("JINGSOU_ALLOWED_ORIGIN", ""),
                      secret=os.environ.get("ARIA2_RPC_SECRET", ""))
        reply = {"ok": True, "data": data}
    except (ValueError, PermissionError, RuntimeError, KeyError, TypeError) as exc:
        # Error codes only; avoid echoing URLs, secrets or local paths.
        code = str(exc)
        if code not in {"INVALID_URL", "UNSAFE_DOWNLOAD_URL", "UNSAFE_DOWNLOAD_HOST",
                        "INVALID_FRAME", "INVALID_FRAME_LENGTH", "TRUNCATED_FRAME",
                        "UNAUTHORIZED_ORIGIN", "INVALID_PROTOCOL", "UNSUPPORTED_OPERATION",
                        "INVALID_ARGUMENTS", "INVALID_GID", "ARIA2_UNAVAILABLE",
                        "ARIA2_RPC_ERROR", "INVALID_ARIA2_GID", "NOT_CONFIGURED",
                        "RESPONSE_TOO_LARGE"}:
            code = "HOST_ERROR"
        reply = {"ok": False, "errorCode": code}
    framed_write(sys.stdout.buffer, reply)

if __name__ == "__main__":
    main()
