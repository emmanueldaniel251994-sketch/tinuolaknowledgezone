#!/usr/bin/env python3
"""Isolated worker authorization, validation and queue tests. No model needed."""
import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest import mock

BASE=Path(__file__).resolve().parent
class WorkerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.saved=os.environ.get("TAMBO_INFERENCE_TOKEN")
        os.environ["TAMBO_INFERENCE_TOKEN"]="test-only-token-not-used-in-production-123456789"
        import importlib.util
        spec=importlib.util.spec_from_file_location("tambo_worker_test",BASE/"school_worker.py")
        cls.worker=importlib.util.module_from_spec(spec)
        # server import expects a curriculum file; stub only for this unit test.
        stub=type(sys)("server")
        stub.answer=lambda q,c,w:("Mock educational answer",False)
        stub.LESSONS={"test-course":{"weeks":[{}]*12}}
        cls.previous=sys.modules.get("server")
        sys.modules["server"]=stub
        try:
            spec.loader.exec_module(cls.worker)
        finally:
            if cls.previous is None:sys.modules.pop("server",None)
            else:sys.modules["server"]=cls.previous
        cls.http=ThreadingHTTPServer(("127.0.0.1",0),cls.worker.Handler)
        cls.thread=threading.Thread(target=cls.http.serve_forever,daemon=True)
        cls.thread.start()
        cls.url="http://127.0.0.1:"+str(cls.http.server_port)

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown();cls.http.server_close();cls.thread.join(3)
        if cls.saved is None:os.environ.pop("TAMBO_INFERENCE_TOKEN",None)
        else:os.environ["TAMBO_INFERENCE_TOKEN"]=cls.saved

    def query(self,payload,token=None):
        headers={"Content-Type":"application/json"}
        if token is not None:headers["Authorization"]="Bearer "+token
        req=urllib.request.Request(self.url+"/infer",data=json.dumps(payload).encode(),
                                   headers=headers,method="POST")
        try:
            with urllib.request.urlopen(req,timeout=3) as resp:
                return resp.status,json.load(resp)
        except urllib.error.HTTPError as exc:
            return exc.code,json.load(exc)
    @property
    def valid(self):
        return {"courseId":"test-course","week":1,"question":"Explain a test concept."}
    @property
    def secret(self):
        return "test-only-token-not-used-in-production-123456789"

    def test_reject_missing_token(self):
        self.assertEqual(self.query(self.valid)[0],401)
    def test_reject_invalid_token(self):
        self.assertEqual(self.query(self.valid,"wrong-token")[0],401)
    def test_validate_course(self):
        bad={**self.valid,"courseId":"unassigned"}
        self.assertEqual(self.query(bad,self.secret)[0],400)
    def test_validate_question(self):
        bad={**self.valid,"question":"x"}
        self.assertEqual(self.query(bad,self.secret)[0],400)
    def test_health_reports_worker_online(self):
        with urllib.request.urlopen(self.url+"/health",timeout=3) as response:
            self.assertEqual(json.load(response)["status"],"worker-online")

    def test_readiness_requires_model(self):
        real_open=urllib.request.urlopen
        def intercept(req,*args,**kwargs):
            url=req.full_url if hasattr(req,"full_url") else str(req)
            if url.startswith("http://127.0.0.1:8080/"):
                raise urllib.error.URLError("model offline")
            return real_open(req,*args,**kwargs)
        with mock.patch.object(self.worker.urllib.request,"urlopen",side_effect=intercept):
            try:
                urllib.request.urlopen(self.url+"/ready",timeout=3)
                self.fail("Offline model must report 503")
            except urllib.error.HTTPError as exc:
                self.assertEqual(exc.code,503)
                self.assertEqual(json.load(exc)["status"],"model-not-ready")

    def test_mock_answer(self):
        status,res=self.query(self.valid,self.secret)
        self.assertEqual(status,200)
        self.assertEqual(res["answer"],"Mock educational answer")
    def test_queue_timeout_returns_refundable_busy_response(self):
        with mock.patch.object(self.worker,"model_lock") as lock:
            lock.acquire.return_value=False
            status,_=self.query(self.valid,self.secret)
            self.assertEqual(status,429)
            lock.acquire.assert_called_once_with(timeout=self.worker.MAX_QUEUE_WAIT)

    def test_full_queue(self):
        slots=self.worker.slots
        count=1+self.worker.MAX_WAITING
        for _ in range(count):self.assertTrue(slots.acquire(False))
        try:
            status,_=self.query(self.valid,self.secret)
            self.assertEqual(status,429)
        finally:
            for _ in range(count):slots.release()
if __name__=="__main__":unittest.main(verbosity=2)
