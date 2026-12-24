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
        self.og_url = ""
        self.twitter_card = ""
        self.twitter_description = ""
        self.og_image = ""
        self.images_without_alt = []
        self.internal_links = 0
        self.robots = ""
        self.meta_counts = defaultdict(int)
        self.canonical_count = 0
        self.schema_types = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "title":
            self.in_title = True
        elif tag == "h1":
            self.in_h1 = True
            self.h1_text = ""
        elif tag == "meta":
            if a.get("property"):
                self.meta_counts["property:" + a.get("property").lower()] += 1
            if a.get("name"):
                self.meta_counts["name:" + a.get("name").lower()] += 1
            if a.get("name", "").lower() == "robots":
                self.robots = a.get("content", "").lower()
            if a.get("name", "").lower() == "twitter:card":
                self.twitter_card = a.get("content", "").strip()
            if a.get("name", "").lower() == "twitter:description":
                self.twitter_description = a.get("content", "").strip()
            if a.get("name", "").lower() == "description":
                self.description = a.get("content", "").strip()
            if a.get("property") == "og:title":
                self.og_title = a.get("content", "").strip()
            if a.get("property") == "og:description":
                self.og_description = a.get("content", "").strip()
            if a.get("property") == "og:url":
                self.og_url = a.get("content", "").strip()
            if a.get("property") == "og:image":
                self.og_image = a.get("content", "").strip()
        elif tag == "link":
            if a.get("rel", "").lower() == "canonical":
                self.canonical = a.get("href", "").strip()
                self.canonical_count += 1
            if a.get("rel", "").lower() == "alternate" and a.get("hreflang"):
                self.hreflang.append((a["hreflang"].lower(), a.get("href", "").strip()))
        elif tag == "script" and a.get("type") == "application/ld+json":
            self.schema_types.append("jsonld")
        elif tag == "img" and "alt" not in a:
            self.images_without_alt.append(a.get("src", "(image source missing)"))
        elif tag == "a" and a.get("href"):
            href = a["href"].strip()
            if href and not href.startswith(("#", "//", "http://", "https://", "mailto:", "tel:", "javascript:")):
                self.internal_links += 1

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
           "schema": bool(parser.schema_types), "og_title": parser.og_title,
           "og_description": parser.og_description, "og_url": parser.og_url,
           "twitter_card": parser.twitter_card, "twitter_description": parser.twitter_description,
           "og_image": parser.og_image, "images_without_alt": parser.images_without_alt,
           "internal_links": parser.internal_links, "robots": parser.robots,
           "meta_counts": dict(parser.meta_counts), "canonical_count": parser.canonical_count}
    pages.append(row)
    if not row["title"]:
        errors.append(f"{route}: missing title")
    if not row["description"]:
        errors.append(f"{route}: missing meta description")
    if route == "/legal/":
        if "noindex" not in row["robots"]:
            errors.append(f"{route}: legal draft must remain noindex until reviewed")
    else:
        expected_url = BASE + route
        if not row["canonical"]:
            errors.append(f"{route}: missing canonical")
        elif row["canonical"] != expected_url or row["canonical_count"] != 1:
            errors.append(f"{route}: canonical must be unique and match {expected_url}")
        for key in ("property:og:title", "property:og:description", "property:og:url", "name:twitter:card"):
            if row["meta_counts"].get(key, 0) != 1:
                errors.append(f"{route}: expected exactly one {key}")
        if row["og_url"] != expected_url:
            errors.append(f"{route}: Open Graph URL does not match canonical")

    if len(row["h1"]) != 1:
        warnings.append(f"{route}: expected one H1, found {len(row['h1'])}")
    if "noindex" not in row["robots"] and route != "/legal/":
        if len(row["title"]) < 30 or len(row["title"]) > 65:
            warnings.append(f"{route}: title length is {len(row['title'])}; aim for 30–65 characters")
        if len(row["description"]) < 70 or len(row["description"]) > 170:
            warnings.append(f"{route}: meta description length is {len(row['description'])}; aim for 70–170 characters")
        if row["images_without_alt"]:
            warnings.append(f"{route}: {len(row['images_without_alt'])} image(s) are missing an alt attribute")
        if row["internal_links"] == 0:
            warnings.append(f"{route}: no crawlable internal links detected")
        if not row["og_image"]:
            warnings.append(f"{route}: missing Open Graph image")
        if not row["twitter_description"]:
            warnings.append(f"{route}: missing Twitter description")
    if not row["schema"] and route != "/legal/" and "noindex" not in row["robots"]:
        warnings.append(f"{route}: no JSON-LD detected")
    seen_lang = set()
    for lang, href in row["hreflang"]:
        if lang in seen_lang:
            errors.append(f"{route}: duplicate hreflang {lang}")
        seen_lang.add(lang)
        if not href.startswith(BASE + "/") and href != BASE + "/":
            errors.append(f"{route}: hreflang URL outside canonical site: {href}")

route_map = {row["route"]: row for row in pages}
for row in pages:
    source_url = BASE + row["route"]
    for lang, href in row["hreflang"]:
        if lang == "x-default":
            continue
        target_route = href[len(BASE):] if href.startswith(BASE) else ""
        target = route_map.get(target_route)
        if target and not any(target_href == source_url for _, target_href in target["hreflang"]):
            errors.append(f"{row['route']}: hreflang {lang} target does not reciprocate this page")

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
        xns = {"xhtml": "http://www.w3.org/1999/xhtml"}
        for url_node in tree.findall(".//sm:url", ns):
            for alternate in url_node.findall("xhtml:link", xns):
                alternate_url = alternate.get("href", "")
                if alternate_url and alternate_url not in urls:
                    errors.append(f"sitemap.xml: hreflang target is missing from sitemap: {alternate_url}")
        for row in pages:
            expected = BASE + row["route"]
            if expected not in urls and row["route"] != "/legal/" and "noindex" not in row["robots"]:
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
