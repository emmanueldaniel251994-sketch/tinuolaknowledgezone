#!/usr/bin/env python3
"""School inference worker draft. Not a public listener: bind to localhost only.

A separately provisioned HTTPS reverse proxy with access restrictions and TLS is
required for a remote Supabase Edge Function to reach this service. Never put
the worker token in frontend code, and NEVER expose the llama.cpp server.
"""
import hmac
import json
import os
import threading
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from server import answer, LESSONS

HOST="0.0.0.0" if os.environ.get("TAMBO_DEPLOYED_HTTPS_INGRESS") == "confirmed" else "127.0.0.1"
PORT=int(os.environ.get("TAMBO_WORKER_PORT","8766"))
TOKEN=os.environ.get("TAMBO_INFERENCE_TOKEN","")
if len(TOKEN)<32:
    raise SystemExit("TAMBO_INFERENCE_TOKEN must be a strong random secret of at least 32 characters")
MAX_BODY=2048
MAX_QUEUE_WAIT=int(os.environ.get("TAMBO_QUEUE_WAIT_SECONDS","8"))
if not 1 <= MAX_QUEUE_WAIT <= 50:
    raise SystemExit("TAMBO_QUEUE_WAIT_SECONDS must be between 1 and 50")
MAX_WAITING=int(os.environ.get("TAMBO_MAX_WAITING","8"))
if not 1 <= MAX_WAITING <= 30:
    raise SystemExit("TAMBO_MAX_WAITING must be between 1 and 30")
# One active model request; additional queued requests wait for their turn.
slots=threading.BoundedSemaphore(value=1+MAX_WAITING)
model_lock=threading.Lock()

class Handler(BaseHTTPRequestHandler):
    def respond(self,status,content):
        raw=json.dumps(content).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        if self.path!="/infer":
            return self.respond(404,{"error":"Not found"})
        authorization=self.headers.get("Authorization","")
        expected="Bearer "+TOKEN
        if not hmac.compare_digest(authorization,expected):
            return self.respond(401,{"error":"Unauthorized"})
        if self.headers.get("Content-Type","").split(";")[0].strip()!="application/json":
            return self.respond(415,{"error":"JSON only"})
        try:
            size=int(self.headers.get("Content-Length","0"))
        except ValueError:
            return self.respond(400,{"error":"Invalid length"})
        if not 0<size<=MAX_BODY:
            return self.respond(413,{"error":"Invalid size"})
        try:
            data=json.loads(self.rfile.read(size))
            if not isinstance(data,dict):
                return self.respond(400,{"error":"Invalid request"})
            course=data.get("courseId")
            week=data.get("week")
            question=data.get("question")
            if not isinstance(course,str) or course not in LESSONS or type(week) is not int or not 1<=week<=12 or not isinstance(question,str) or not 2<=len(question.strip())<=900:
                return self.respond(400,{"error":"Invalid course, week or question"})
        except (UnicodeDecodeError,ValueError,TypeError):
            return self.respond(400,{"error":"Invalid JSON"})
        if not slots.acquire(blocking=False):
            return self.respond(429,{"error":"Inference queue is full"})
        try:
            if not model_lock.acquire(timeout=MAX_QUEUE_WAIT):
                return self.respond(429,{"error":"Inference wait exceeded"})
            try:
                response,truncated=answer(question,course,week)
            finally:
                model_lock.release()
            return self.respond(200,{"answer":response,"truncated":truncated})
        except RuntimeError:
            return self.respond(503,{"error":"Model temporarily unavailable"})
        except Exception:
            return self.respond(503,{"error":"Inference failed"})
        finally:
            slots.release()

    def do_GET(self):
        if self.path=="/health":
            return self.respond(200,{"status":"worker-online","courses":len(LESSONS)})
        if self.path=="/ready":
            try:
                with urllib.request.urlopen("http://127.0.0.1:8080/health", timeout=2) as result:
                    model=json.load(result)
                if model.get("status")=="ok":
                    return self.respond(200,{"status":"model-ready","courses":len(LESSONS)})
            except (OSError, ValueError, urllib.error.URLError, TimeoutError):
                pass
            return self.respond(503,{"status":"model-not-ready"})
        return self.respond(404,{"error":"Not found"})

    def log_message(self,fmt,*args):
        # Don't print student queries or access tokens.
        print("Worker HTTP:",fmt%args)

if __name__=="__main__":
    print("School inference worker bound to",HOST,PORT)
    if HOST != "127.0.0.1":
        print("WARNING: Public binding requires HTTPS termination and edge access controls.")
    ThreadingHTTPServer((HOST,PORT),Handler).serve_forever()
