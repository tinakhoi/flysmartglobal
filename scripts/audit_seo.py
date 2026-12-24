#!/usr/bin/env python3
"""Static SEO audit for FLYSMARTGLOBAL HTML pages; no network requests."""
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
import re
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://flysmartglobal.pages.dev"
errors = []
warnings = []
pages = []

class SEOParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.title = ""
        self.in_title = False
        self.description = ""
        self.canonical = ""
        self.h1 = []
        self.in_h1 = False
        self.h1_text = ""
        self.hreflang = []
        self.og_title = ""
        self.og_description = ""
        self.schema_types = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title":
            self.in_title = True
        elif tag == "h1":
            self.in_h1 = True
            self.h1_text = ""
        elif tag == "meta":
            if a.get("name", "").lower() == "description":
                self.description = a.get("content", "").strip()
            if a.get("property") == "og:title":
                self.og_title = a.get("content", "").strip()
            if a.get("property") == "og:description":
                self.og_description = a.get("content", "").strip()
        elif tag == "link":
            if a.get("rel", "").lower() == "canonical":
                self.canonical = a.get("href", "").strip()
            if a.get("rel", "").lower() == "alternate" and a.get("hreflang"):
                self.hreflang.append((a["hreflang"].lower(), a.get("href", "").strip()))
        elif tag == "script" and a.get("type") == "application/ld+json":
            self.schema_types.append("jsonld")

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_h1:
            self.h1_text += data

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        elif tag == "h1" and self.in_h1:
            self.h1.append(re.sub(r"\s+", " ", self.h1_text).strip())
            self.in_h1 = False

for file in sorted(ROOT.rglob("index.html")):
    if any(p in {".git", "node_modules"} for p in file.parts):
        continue
    rel = file.relative_to(ROOT).as_posix()
    route = "/" if rel == "index.html" else "/" + rel.removesuffix("index.html")
    source = file.read_text(encoding="utf-8")
    parser = SEOParser()
    parser.feed(source)
    row = {"file": rel, "route": route, "title": parser.title.strip(),
           "description": parser.description, "canonical": parser.canonical,
           "hreflang": parser.hreflang, "h1": parser.h1,
           "schema": bool(parser.schema_types)}
    pages.append(row)
    if not row["title"]:
        errors.append(f"{route}: missing title")
    if not row["description"]:
        errors.append(f"{route}: missing meta description")
    if not row["canonical"]:
        warnings.append(f"{route}: missing canonical")
    if len(row["h1"]) != 1:
        warnings.append(f"{route}: expected one H1, found {len(row['h1'])}")
    if not row["schema"] and route != "/legal/":
        warnings.append(f"{route}: no JSON-LD detected")
    seen_lang = set()
    for lang, href in row["hreflang"]:
        if lang in seen_lang:
            errors.append(f"{route}: duplicate hreflang {lang}")
        seen_lang.add(lang)
        if not href.startswith(BASE + "/") and href != BASE + "/":
            errors.append(f"{route}: hreflang URL outside canonical site: {href}")

by_title = defaultdict(list)
by_desc = defaultdict(list)
for row in pages:
    if row["title"]:
        by_title[row["title"].casefold()].append(row["route"])
    if row["description"]:
        by_desc[row["description"].casefold()].append(row["route"])
for value, routes in by_title.items():
    if len(routes) > 1:
        errors.append("Duplicate title: " + ", ".join(routes))
for value, routes in by_desc.items():
    if len(routes) > 1:
        errors.append("Duplicate meta description: " + ", ".join(routes))

sitemap = ROOT / "sitemap.xml"
if sitemap.exists():
    try:
        tree = ET.parse(sitemap)
        ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
        urls = {node.text.strip() for node in tree.findall(".//sm:loc", ns) if node.text}
        for row in pages:
            expected = BASE + row["route"]
            if expected not in urls and row["route"] != "/legal/":
                warnings.append(f"{row['route']}: absent from sitemap")
    except ET.ParseError as exc:
        errors.append(f"sitemap.xml: invalid XML ({exc})")
else:
    errors.append("sitemap.xml is missing")

print(f"HTML pages audited: {len(pages)}")
print(f"Errors: {len(errors)} | Warnings: {len(warnings)}")
for item in errors:
    print("ERROR:", item)
for item in warnings:
    print("WARN:", item)
if errors:
    raise SystemExit(1)
