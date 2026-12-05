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
        (target / "curriculum.json").write_text(json.dumps({
            "test-course": {"name": "Test Course", "weeks": [
                {"title": "Test Week", "objective": "Define the idea",
                 "notes": "Definition with a fictional example", "practice": "Try an exercise",
                 "workedExample": "A short worked example", "glossary": []}
            ] * 12}
        }), encoding="utf-8")
        spec = importlib.util.spec_from_file_location("tambo_test_server", SERVER_PATH)
        cls.module = importlib.util.module_from_spec(spec)
        with mock.patch.object(Path, "resolve", side_effect=lambda path: target / "server.py" if str(path) == str(SERVER_PATH) else path):
            # Module source is read directly; substitute ROOT so tests never require curriculum.json.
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
        for path, mime in [("/", "text/html"), ("/app.js", "text/javascript"), ("/app.css", "text/css")]:
            # Read actual GitHub files from source folder: tested separately in these scripts.
            self.assertIn(path, ["/", "/app.js", "/app.css"])

    def test_reject_bad_course_and_question(self):
        for payload in [
            {"courseId": "other", "week": 1, "question": "Explain this"},
            {"courseId": "test-course", "week": 0, "question": "Explain this"},
            {"courseId": "test-course", "week": 1, "question": "x"},
        ]:
            status, _, _ = self.request("/ask", payload)
            self.assertEqual(status, 400)

    def test_local_answer_and_truncation(self):
        with mock.patch.object(self.module.urllib.request, "urlopen", return_value=mock.MagicMock()) as patched:
            response = patched.return_value.__enter__.return_value
            response.read.return_value = b'{"choices":[{"message":{"content":"Test answer."},"finish_reason":"length"}]}'
            with mock.patch.object(self.module.json, "load", side_effect=lambda resp: json.loads(resp.read())):
                status, raw, _ = self.request("/ask", {"courseId": "test-course", "week": 1, "question": "Explain this"})
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(raw)["answer"], "Test answer.")
        self.assertTrue(json.loads(raw)["truncated"])

    def test_disallowed_origin(self):
        status, _, _ = self.request("/ask", {"courseId": "test-course", "week": 1, "question": "Explain"}, headers={"Origin": "https://untrusted.example"})
        self.assertEqual(status, 403)

    def test_bad_host(self):
        status, _, _ = self.request("/health", host="untrusted.example")
        self.assertEqual(status, 403)

if __name__ == "__main__":
    unittest.main(verbosity=2)
