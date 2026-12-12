import json
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from scripts import indexnow as ix


class NotificationTests(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        folder = Path(root.name)
        self.state = folder / "state"
        self.build = folder / "public"
        self.build.mkdir()
        for name in ("index.html", "sitemap.xml"):
            (self.build / name).touch()
        self.local, self.live = folder / "build.json", folder / "live.json"
        self.rows = {"": "a", "ar/": "b", "blog/": "c"}
        self.audit()
        ix.prepare(self.state, self.build, self.live)
        self.rows.update({"blog/": "d", "ar/blog/": "e"})
        self.audit()

    def audit(self, **overrides):
        for mode, path in (("live", self.live), ("build", self.local)):
            r = dict(mode=mode, time_utc=datetime.now(timezone.utc).isoformat(), base=ix.BASE, passed=True,
                     issues=[], full_html_audit=True, transport="https", https_verified=True,
                     sitemap_pages=len(self.rows), pages_checked=len(self.rows), sampled_paths=list(self.rows),
                     checks=[dict(path=p, sha256=h*64, content_sha256=h*64) for p, h in self.rows.items()])
            if mode == "live":
                r.update(overrides)
            path.write_text(json.dumps(r), "utf8")

    def run_batch(self, send=True):
        return ix.submit(self.state, self.local, self.live, send)

    def test_changed_only(self):
        with patch.object(ix.requests, "get") as get, patch.object(ix.requests, "post") as post:
            self.assertEqual(self.run_batch(False)["count"], 2)
            get.assert_not_called()
            get.return_value.status_code = 200
            get.return_value.content = ix.proof(self.state).encode()
            post.return_value.status_code = 202
            self.assertEqual(self.run_batch()["status"], "pending_key_check")
            self.assertEqual(post.call_args.kwargs["json"]["urlList"], [ix.BASE+"ar/blog/", ix.BASE+"blog/"])
            self.assertEqual(self.run_batch()["status"], "no_changes")
            post.assert_called_once()

    def test_bad_input(self):
        for changes in (dict(https_verified=False), dict(passed=False), dict(issues=["noindex"]),
                        dict(base="https://other.example/"), dict(time_utc="2020-01-01T00:00:00Z")):
            self.audit(**changes)
            with self.assertRaises(ValueError):
                self.run_batch(False)
        for path in ("https://elsewhere/", "../", "/ar/", "ar/?utm_source=x/", "#x/"):
            self.rows[path] = "a"
            self.audit()
            with self.assertRaises(ValueError):
                self.run_batch(False)
            del self.rows[path]

    def test_hash_drift(self):
        r = ix.read(self.local)
        r["checks"][0]["sha256"] = "c"*64
        self.local.write_text(json.dumps(r), "utf8")
        with self.assertRaises(ValueError):
            self.run_batch(False)

    def test_proof_and_timeout(self):
        with patch.object(ix.requests, "get") as get, patch.object(ix.requests, "post") as post:
            get.return_value.status_code = 200
            get.return_value.content = b"wrong"
            with self.assertRaises(ValueError):
                self.run_batch()
            post.assert_not_called()
            get.return_value.content = ix.proof(self.state).encode()
            post.side_effect = ix.requests.Timeout()
            with self.assertRaises(ix.requests.Timeout):
                self.run_batch()
            with self.assertRaises(ValueError):
                self.run_batch()
            post.assert_called_once()
        (self.state / "proof").write_text("../bad", "ascii")
        with self.assertRaises(ValueError):
            ix.prepare(self.state, self.build, None)
