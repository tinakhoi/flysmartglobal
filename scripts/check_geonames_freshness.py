#!/usr/bin/env python3
"""Check GeoNames dump freshness using HTTP metadata only; never downloads datasets or writes to D1."""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

SOURCES = {
    "cities15000": "https://download.geonames.org/export/dump/cities15000.zip",
    "alternateNamesV2": "https://download.geonames.org/export/dump/alternateNamesV2.zip",
}
MAX_AGE_HOURS = 72


def request_headers(url: str, opener=urlopen):
    request = Request(url, method="HEAD", headers={"User-Agent": "FLYSMARTGLOBAL-GeoNames-Freshness/1.0"})
    try:
        response = opener(request, timeout=20)
    except HTTPError as exc:
        if exc.code not in (403, 405, 501):
            raise
        request = Request(url, method="GET", headers={"Range": "bytes=0-0", "User-Agent": "FLYSMARTGLOBAL-GeoNames-Freshness/1.0"})
        response = opener(request, timeout=20)
    with response:
        return response.status, dict(response.headers.items())


def inspect_source(name: str, url: str, now: datetime, opener=urlopen) -> dict[str, object]:
    try:
        status_code, headers = request_headers(url, opener)
        last_modified = headers.get("Last-Modified") or headers.get("last-modified")
        etag = headers.get("ETag") or headers.get("etag")
        size = headers.get("Content-Length") or headers.get("content-length")
        if not last_modified:
            state, age_hours, modified_at = "unknown", None, None
        else:
            modified = parsedate_to_datetime(last_modified)
            if modified.tzinfo is None:
                modified = modified.replace(tzinfo=timezone.utc)
            age_hours = round((now - modified.astimezone(timezone.utc)).total_seconds() / 3600, 2)
            modified_at = modified.astimezone(timezone.utc).isoformat()
            state = "current" if age_hours <= MAX_AGE_HOURS else "stale"
        return {
            "name": name, "url": url, "http_status": status_code,
            "last_modified": modified_at, "age_hours": age_hours,
            "etag": etag, "content_length": size, "status": state,
        }
    except Exception as exc:
        return {
            "name": name, "url": url, "status": "unknown",
            "error": f"{type(exc).__name__}: {exc}",
        }


def build_report(now: datetime, opener=urlopen) -> dict[str, object]:
    sources = [inspect_source(name, url, now, opener) for name, url in SOURCES.items()]
    statuses = {item["status"] for item in sources}
    overall = "stale" if "stale" in statuses else ("unknown" if "unknown" in statuses else "current")
    return {
        "provider": "GeoNames",
        "checked_at": now.astimezone(timezone.utc).isoformat(),
        "max_age_hours": MAX_AGE_HOURS,
        "method": "HTTP HEAD metadata with a one-byte Range GET fallback; no dataset download",
        "d1_modified": False,
        "automatic_import": False,
        "status": overall,
        "sources": sources,
    }


def render_summary(report: dict[str, object]) -> str:
    lines = [
        "# GeoNames source freshness",
        "",
        f"- Overall status: **{report['status']}**",
        f"- Checked at: {report['checked_at']}",
        f"- Stale threshold: {report['max_age_hours']} hours",
        "- This check reads HTTP metadata only; it does not download datasets, import records, or modify D1.",
        "",
        "| Source | Status | Last modified (UTC) | Age (hours) | ETag |",
        "|---|---|---|---:|---|",
    ]
    for item in report["sources"]:
        lines.append(f"| {item['name']} | {item['status']} | {item.get('last_modified') or 'unknown'} | {item.get('age_hours') if item.get('age_hours') is not None else '—'} | {item.get('etag') or '—'} |")
        if item.get("error"):
            lines.append(f"\nError for {item['name']}: {item['error']}")
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("geonames-freshness.json"))
    parser.add_argument("--summary", type=Path, default=Path("geonames-freshness.md"))
    parser.add_argument("--github-output", type=Path)
    args = parser.parse_args()
    report = build_report(datetime.now(timezone.utc))
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    summary = render_summary(report)
    args.summary.write_text(summary, encoding="utf-8")
    if args.github_output:
        with args.github_output.open("a", encoding="utf-8") as stream:
            stream.write(f"status={report['status']}\n")
    print(summary)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
