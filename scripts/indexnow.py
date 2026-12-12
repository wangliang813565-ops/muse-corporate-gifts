"""Notify IndexNow of new/changed MUSE Gifts pages after a verified static release."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import secrets
import sys

import requests

HOST = "gifts.aimuse.ae"
BASE = f"https://{HOST}/"
ENDPOINT = "https://api.indexnow.org/indexnow"
DEFAULT = Path("C:/dev/geo-upgrade-20260929/muse-corporate-gifts/output/indexnow-gifts")


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def read(path):
    return json.loads(path.read_text("utf-8"))


def report(path, live, fresh=True):
    r = read(path)
    require(r["base"] == BASE and r["mode"] == ("live" if live else "build")
            and r["passed"] and not r["issues"] and r["full_html_audit"], "Incomplete audit")
    if live:
        require(r["https_verified"] and r["transport"] == "https", "HTTPS audit required")
        if fresh:
            age = datetime.now(timezone.utc) - datetime.fromisoformat(r["time_utc"])
            require(0 <= age.total_seconds() < 900, "Refresh production audit")
    rows = {x["path"]: (x["sha256"], x["content_sha256"]) for x in r["checks"]}
    require(len(rows) == len(r["checks"]) == r["sitemap_pages"] == r["pages_checked"]
            and set(rows) == set(r["sampled_paths"]) and {"", "ar/"} <= rows.keys(), "Incomplete page set")
    for p, hashes in rows.items():
        require(re.fullmatch(r"(?:[a-z0-9_-]+/)*", p) and all(re.fullmatch("[a-f0-9]{64}", h) for h in hashes),
                "Invalid page path or digest")
    return rows


def proof(state):
    value = (state / "proof").read_text("ascii").strip()
    require(re.fullmatch("[0-9a-f]{32}", value), "Invalid site proof")
    return value


def prepare(state, build, baseline):
    require((build / "index.html").is_file() and (build / "sitemap.xml").is_file(), "Need Hugo public root")
    require(not state.resolve().is_relative_to(build.resolve()), "State must stay out of public")
    if baseline:
        previous = report(baseline, True, fresh=False)
        state.mkdir(parents=True, exist_ok=False)
        (state / "proof").write_text(secrets.token_hex(16), "ascii")
        (state / "last.json").write_text(json.dumps({p: v[1] for p, v in previous.items()}), "utf-8")
    require((state / "last.json").is_file(), "Missing site state")
    key = proof(state)
    target = build / (key + ".txt")
    require(not target.is_symlink() and (not target.exists() or target.read_text("ascii") == key), "Proof collision")
    target.write_text(key, "ascii")
    return {"proof_staged": True}


def submit(state, local, live, send):
    current = report(live, True)
    require(current == report(local, False), "Live/build mismatch")
    before = read(state / "last.json")
    require(before and "" in before and "ar/" in before, "Missing baseline")
    after = {p: v[1] for p, v in current.items()}
    changed = sorted(BASE + p for p in after if before.get(p) != after[p])
    require(len(changed) <= 10000, "Too many URLs for one batch")
    result = {"urls": changed, "count": len(changed), "indexing": "unknown", "status": "dry_run"}
    if not send:
        return result
    pending = state / "pending.json"
    require(not pending.exists(), "Unresolved submission. Inspect previous receipt before sending")
    key = proof(state)
    url = BASE + key + ".txt"
    check = requests.get(url, timeout=20, allow_redirects=False)
    require(check.status_code == 200 and check.content == key.encode(), "Site proof not live")
    if not changed:
        return dict(result, status="no_changes")
    now = datetime.now(timezone.utc)
    receipt = state / (now.strftime("%Y%m%dT%H%M%S%fZ") + ".json")
    result.update(status="unknown", time_utc=now.isoformat())
    with pending.open("x", encoding="utf-8") as lock:
        json.dump(result, lock)
    require(before == read(state / "last.json"), "Concurrent release detected")
    response = requests.post(ENDPOINT, json={"host": HOST, "key": key, "keyLocation": url,
                             "urlList": changed}, timeout=30, allow_redirects=False)
    code = response.status_code
    result.update(http=code, status={200: "received", 202: "pending_key_check"}.get(code, "not_confirmed"))
    receipt.write_text(json.dumps(result, indent=2), "utf-8")
    if code in (200, 202):
        tmp = state / "last.tmp"
        tmp.write_text(json.dumps(after), "utf-8")
        tmp.replace(state / "last.json")
    if code in (200, 202, 400, 403, 422, 429):
        pending.unlink()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--state", type=Path, default=DEFAULT)
    actions = parser.add_subparsers(dest="command", required=True)
    stage = actions.add_parser("prepare")
    stage.add_argument("--build", required=True, type=Path)
    stage.add_argument("--initialize-from-live", type=Path)
    notify = actions.add_parser("submit")
    notify.add_argument("--local", type=Path, required=True)
    notify.add_argument("--live", type=Path, required=True)
    notify.add_argument("--send", action="store_true")
    args = parser.parse_args()
    try:
        if args.command == "prepare":
            result = prepare(args.state, args.build, args.initialize_from_live)
        else:
            result = submit(args.state, args.local, args.live, args.send)
    except (ValueError, OSError, KeyError, TypeError) as exc:
        # Never include a proof URL, request payload or exception body in logs.
        reason = str(exc) if type(exc) is ValueError and str(exc).isprintable() and len(str(exc)) < 75 else type(exc).__name__
        sys.exit("IndexNow stopped: " + reason)
    print(json.dumps(result))
    return int(result.get("status") == "not_confirmed")


if __name__ == "__main__":
    sys.exit(main())
