#!/usr/bin/env python3
"""Local-only regression tests; no real AI provider, model, or API key required."""
import importlib.util
import json
import tempfile
import threading
import time
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest import mock
from urllib.error import HTTPError
from urllib.request import Request, urlopen

SERVER_PATH = Path(__file__).with_name("server.py")
class LocalTutorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        target = Path(cls.temp.name)
        # Two dummy lessons validate mechanics without using private course files.
        # Production expects a multi-path curriculum, so the test fixture mirrors
        # that invariant instead of weakening load_lessons().
        test_weeks = [{
            "title": "Test Week", "objective": "Define the idea",
            "notes": "Definition with a fictional example",
            "practice": "Try an exercise",
            "workedExample": "A short worked example", "glossary": []
        } for _ in range(12)]
        sample = {"test-course": {"name": "Test Course", "weeks": test_weeks}}
        for i in range(8):
            sample["placeholder-%d" % i] = {
                "name": "Placeholder %d" % i, "weeks": test_weeks
            }
        (target / "curriculum.json").write_text(json.dumps(sample), encoding="utf-8")
        spec = importlib.util.spec_from_file_location("tambo_test_server", SERVER_PATH)
        cls.module = importlib.util.module_from_spec(spec)
        original = SERVER_PATH.read_text(encoding="utf-8").replace(
            'ROOT = Path(__file__).resolve().parent', 'ROOT = Path(' + repr(str(target)) + ')')
        exec(compile(original, str(SERVER_PATH), "exec"), cls.module.__dict__)
        cls.module.PORT = 0
        cls.http = ThreadingHTTPServer(("127.0.0.1", 0), cls.module.Handler)
        cls.module.PORT = cls.http.server_port
        cls.worker = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.worker.start()
        cls.base = f"http://127.0.0.1:{cls.module.PORT}"

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.worker.join(timeout=3)
        cls.temp.cleanup()

    def request(self, path, payload=None, headers=None, host=None):
        data = None if payload is None else json.dumps(payload).encode()
        request = Request(self.base + path, data=data, method="POST" if payload is not None else "GET",
                          headers=dict({"Content-Type": "application/json"} if payload is not None else {}, **(headers or {})))
        if host:
            request.add_header("Host", host)
        try:
            with urlopen(request, timeout=5) as response:
                return response.status, response.read(), response.headers.get("Content-Type")
        except HTTPError as exc:
            return exc.code, exc.read(), exc.headers.get("Content-Type")

    def test_health_and_catalog(self):
        status, data, _ = self.request("/health")
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(data)["scope"], "local-only")
        status, data, _ = self.request("/courses")
        self.assertEqual(status, 200)
        self.assertEqual(len(json.loads(data)["courses"][0]["weeks"]), 12)

    def test_browser_routes(self):
        for name, content in [("index.html", "<html>Test</html>"), ("app.js", "console.log('ok')"), ("app.css", "body{}")]:
            (Path(self.temp.name) / name).write_text(content, encoding="utf-8")
        for route, mime in [("/", "text/html"), ("/app.js", "text/javascript"), ("/app.css", "text/css")]:
            status, body, content_type = self.request(route)
            self.assertEqual(status, 200)
            self.assertIn(mime, content_type)
            self.assertTrue(body)

    def test_reject_bad_course_and_question(self):
        for payload in [
            {"courseId": "other", "week": 1, "question": "Explain this"},
            {"courseId": "test-course", "week": 0, "question": "Explain this"},
            {"courseId": "test-course", "week": 1, "question": "x"},
        ]:
            status, _, _ = self.request("/ask", payload)
            self.assertEqual(status, 400)

    def test_local_answer_and_truncation(self):
        with mock.patch.object(self.module, "answer", return_value=("Test answer.", True)):
            status, raw, _ = self.request("/ask", {
                "courseId": "test-course", "week": 1, "question": "Explain this"
            })
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(raw)["answer"], "Test answer.")
        self.assertTrue(json.loads(raw)["truncated"])

    def test_busy_returns_429(self):
        self.assertTrue(self.module.INFERENCE_LOCK.acquire(blocking=False))
        try:
            status, body, _ = self.request("/ask", {
                "courseId": "test-course", "week": 1, "question": "Explain this"
            })
            self.assertEqual(status, 429)
            self.assertIn("another question", json.loads(body)["error"])
        finally:
            self.module.INFERENCE_LOCK.release()

    def test_disallowed_origin(self):
        status, _, _ = self.request("/ask", {"courseId": "test-course", "week": 1, "question": "Explain"}, headers={"Origin": "https://untrusted.example"})
        self.assertEqual(status, 403)

    def test_bad_host(self):
        status, _, _ = self.request("/health", host="untrusted.example")
        self.assertEqual(status, 403)

if __name__ == "__main__":
    unittest.main(verbosity=2)
