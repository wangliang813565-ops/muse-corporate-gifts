"""Check the real generated or published pages; no ranking/citation claims."""
import argparse
from hashlib import sha256
from io import BytesIO
from PIL import Image
import concurrent.futures
import json
import re
import sys
from functools import lru_cache
from time import perf_counter
from threading import local
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote, parse_qs
from xml.etree import ElementTree as ET

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
CANONICAL = "https://gifts.aimuse.ae/"
parser = argparse.ArgumentParser()
parser.add_argument("--build", type=Path)
parser.add_argument("--live", action="store_true")
parser.add_argument("--transport", choices=("https", "http"), default="https", help="Explicit HTTP readback is not HTTPS acceptance")
parser.add_argument("--output", type=Path, default=ROOT / "output" / "latest-audit.json")
args = parser.parse_args()
if bool(args.build) == args.live: parser.error("Select exactly one of --build and --live")
started = perf_counter()
worker = local()
issues = []
checks = []
cache = {}
known_paths = set()


def get(path):
    path = path.lstrip("/")
    if path in cache: return cache[path]
    if args.live:
        if not hasattr(worker, "session"): worker.session = requests.Session()
        response = worker.session.get(CANONICAL.replace("https:", args.transport + ":", 1) + path, timeout=30, allow_redirects=False)
        if response.status_code != 200: raise ValueError(f"/{path}: HTTP {response.status_code}")
        if path.startswith("images/corporate-gifts/"):
            if not response.headers.get("Content-Type", "").lower().startswith("image/"):
                raise ValueError(f"/{path}: non-image response")
            if "noindex" in response.headers.get("X-Robots-Tag", "").lower():
                raise ValueError(f"/{path}: image noindex")
        if "noindex" in response.headers.get("X-Robots-Tag", "").lower() and (not path or path.endswith("/")):
            issues.append(f"/{path}: X-Robots-Tag noindex")
        value = response.content
    else:
        file = args.build / unquote(path)
        if not path or path.endswith("/"): file = file / "index.html"
        if not file.resolve().is_relative_to(args.build.resolve()) or not file.is_file(): raise ValueError(f"Missing /{path}")
        value = file.read_bytes()
    cache[path] = value
    return value


def require(condition, message):
    if not condition: issues.append(message)


def mapped_images(root, label):
    ns = "{http://www.google.com/schemas/sitemap-image/1.1}"
    pages = {}
    for entry in root.findall("{*}url"):
        url = entry.findtext("{*}loc", "")
        require(url.startswith(CANONICAL) and url not in pages, label + ": unexpected or repeated page " + url)
        images = []
        for image in entry.findall(ns + "image"):
            locs = image.findall(ns + "loc")
            require(len(locs) == 1, label + ": missing or multiple image locations on " + url)
            images.extend(loc.text or "" for loc in locs)
        require(len(images) == len(set(images)), label + ": duplicate image on " + url)
        pages[url] = set(images)
    return pages


def check_home_dates(index, language_map, lang):
    path = "ar/" if lang == "ar" else ""
    url = CANONICAL + path

    def modified(root):
        return next((e.findtext("{*}lastmod") for e in root.findall("{*}url")
                     if e.findtext("{*}loc") == url), None)

    stamp = modified(index)
    require(bool(stamp) and stamp == modified(language_map), url + ": inconsistent sitemap dates")
    require(stamp == result["home_dates"].get(lang), url + ": WebPage and sitemap dates differ")
    knowledge = json.loads((ROOT / "data/gift_knowledge.json").read_text(encoding="utf-8"))
    visible = {urljoin(url, a["href"]) for a in html(path).select(".gk-journal-links a[href]")}
    inputs = [knowledge["guide_hub"]["updated_at"]]
    inputs.extend(a.get("published_at") or a["date"] + "T00:00:00+04:00" for a in knowledge["articles"]
                  if a["kind"] == "blog" and url + "blog/" + a["slug"] + "/" in visible)
    require(len(inputs) > 1, url + ": no visible journal dates matched")
    if stamp:
        require(max(map(datetime.fromisoformat, inputs)) <= datetime.fromisoformat(stamp) <= datetime.now(timezone.utc),
                url + ": stale or future home date")


def check_image_maps(index, sampled):
    mapped = mapped_images(index, "sitemap.xml")
    for lang in ("en", "ar"):
        label = lang + "/sitemap.xml"
        expected = {url: links for url, links in mapped.items()
                    if url.startswith(CANONICAL + "ar/") == (lang == "ar")}
        language_map = ET.fromstring(get(label))
        require(mapped_images(language_map, label) == expected, label + ": image or page mismatch")
        check_home_dates(index, language_map, lang)
    # Compare independently against visible content. Reuse the existing page and image cache.
    selector = ".vg-product-photo img, .vg-hero-image img, .gk-design-grid img, .gk-hero img, .gk-products img, [data-gift-catalogue] [data-view] img, [data-design-image]"
    for path in sampled:
        visible = set()
        for img in html(path).select(selector):
            url = urljoin(CANONICAL + path, img.get("src", ""))
            require(bool(img.get("alt", "").strip()), path + ": missing description for " + url)
            require(url.startswith(CANONICAL + "images/corporate-gifts/") and not urlsplit(url).query
                    and not urlsplit(url).fragment, path + ": unexpected image URL " + url)
            visible.add(url)
        require(mapped.get(CANONICAL + path) == visible, path + ": image sitemap differs from visible primary images")
    unique = set().union(*mapped.values())
    require(bool(unique), "No gift images in sitemap")
    return {"pages": sum(bool(group) for group in mapped.values()), "unique": len(unique),
            "associations": sum(map(len, mapped.values()))}

@lru_cache(maxsize=None)
def html(path):
    return BeautifulSoup(get(path).decode("utf-8"), "html.parser")

@lru_cache(maxsize=None)
def anchors(path):
    return {node["id"] for node in html(path).find_all(id=True)}

def prefetch(pool, paths):
    # Validate serially and in sitemap order. Only distinct same-site reads overlap.
    futures = {p: pool.submit(get, p) for p in sorted(set(paths) - cache.keys())}
    for p, future in futures.items():
        try: future.result()
        except Exception as exc: raise RuntimeError(f"/{p}: {exc}") from exc

@lru_cache(maxsize=None)
def image_size(path):
    with Image.open(BytesIO(get(path))) as img:
        return img.size

def check_gift_catalogue(paths):
    from gift_catalogue import CONFIG, PRODUCTS, IMAGES, CONCEPT, validate, load
    book = load(CONFIG)
    groups = validate(load(PRODUCTS), book, IMAGES)
    route = "collections/corporate-gifts/"
    pdf = book["pdf"]
    if pdf:
        require(pdf.startswith("/downloads/") and pdf.endswith(".pdf"), "Expected a local gift catalogue PDF")
        raw = get(pdf)
        require(raw.startswith(b"%PDF-") and b"%%EOF" in raw[-1024:], "Gift catalogue PDF response")
        original = (ROOT / "static" / pdf.lstrip("/")).read_bytes()
        require(sha256(raw).digest() == sha256(original).digest(), "Gift catalogue PDF differs from source")
    products = [item for _, items in groups for item in items]
    ids = [item["id"] for item in products]
    categories = [key for key, _ in groups]
    for lang, home in (("en", ""), ("ar", "ar/")):
        path = home + route
        require(path in paths, path + ": missing from sitemap")
        entry = html(home).select_one(".mc-entry")
        require(entry and entry.select_one(f'a[href="/{path}"]'), path + ": missing homepage entry")
        page = html(path)
        for node in (entry, page.main):
            downloads = node.select("a[download]")
            require((bool(downloads) == bool(pdf)) and all(a.get("href") == pdf for a in downloads),
                    path + ": PDF links do not match this edition")
        require([f["data-filter"] for f in page.select("[data-filter]")] == ["all"] + categories
                and [g["data-group"] for g in page.select("section[data-group]")] == categories,
                path + ": filters and sections must match available items")
        cards = page.select("[data-gift-catalogue] [data-item]")
        require([card["data-item"] for card in cards] == ids, path + ": catalogue product order")
        graph = [obj for tag in page.select('script[type="application/ld+json"]')
                 for obj in json.loads(tag.string).get("@graph", [])]
        listing = next(obj for obj in graph if obj.get("@type") == "ItemList")
        require(listing["numberOfItems"] == len(ids) and
                [li["url"] for li in listing["itemListElement"]] == [CANONICAL + path + "#piece-" + k for k in ids],
                path + ": incorrect structured catalogue")
        for card, item in zip(cards, products):
            image = card.select_one("[data-view] img")
            asset = "images/corporate-gifts/collection/" + Path(item["image"]).name
            concept = item["id"] in book["conceptIds"] or bool(CONCEPT.search(item["desc"] + " " + item["desc_ar"]))
            require(image and image.get("src") == "/" + asset
                    and image.get("alt") == item["desc" if lang == "en" else "desc_ar"]
                    and card["data-name"] == card.h3.get_text(strip=True) == item[lang]
                    and card.find_parent("section")["data-group"] == item["category"]
                    and card["data-concept"] == str(concept).lower()
                    and bool(card.select_one(".mc-concept")) == concept
                    and card.find("button", attrs={"data-pick": True}), path + ": card mismatch " + item["id"])
            if lang == "en":
                require(sha256(get(asset)).digest() == sha256((ROOT / "static" / asset).read_bytes()).digest(),
                        path + ": incorrect catalogue image " + item["id"])
        alternate = ("" if home else "ar/") + route
        other = "en" if home else "ar"
        require(page.select_one(f'link[rel="alternate"][hreflang="{other}"][href="{CANONICAL}{alternate}"]'),
                path + ": incorrect collection translation")
        require(page.select_one("[data-enquiry] [data-send-link]") and page.select_one("[data-viewer]"),
                path + ": missing enquiry or viewer")

def inspect(path):
    raw = get(path).decode("utf-8")
    soup = html(path)
    require(not any('noindex' in m.get('content','').lower() for m in soup.select('meta[name=robots],meta[name=googlebot]')), '/'+path+': meta noindex')
    require(bool(soup.select_one('link[rel=describedby][href="https://gifts.aimuse.ae/gift-guide.json"]')), '/'+path+': missing machine catalogue link')
    favicon = soup.select_one('link[rel="icon"]')
    require(favicon and favicon.get('href') == '/favicon.ico', path + ': stable root favicon')
    require(len(soup.select("h1")) == 1, path + ": one H1 required")
    require(len(soup.select('link[rel="canonical"]')) == 1, path + ": canonical count")
    require(soup.select_one('link[rel="canonical"]')["href"] == CANONICAL + path, path + ": canonical target")
    require(bool(soup.select_one('meta[name="description"]')["content"].strip()), path + ": description")
    for key in ("og:title", "og:description", "og:image", "og:locale", "og:url"):
        require(len(soup.select(f'meta[property="{key}"]')) == 1, path + ": duplicate/missing " + key)
    require(len(soup.select('meta[name="twitter:card"]')) == 1, path + ": twitter card")
    preview = soup.select_one('meta[property="og:image"]')["content"]
    require(preview.startswith(CANONICAL + "images/"), path + ": preview host")
    actual = image_size(urlsplit(preview).path.lstrip("/"))
    declared = tuple(int(soup.select_one(f'meta[property="og:image:{axis}"]')["content"]) for axis in ("width","height"))
    require(declared == actual, path + ": preview size")
    for field in ("title","description","image","image:alt"):
        values = soup.select(f'meta[name="twitter:{field}"]')
        require(len(values) == 1 and values[0]["content"] == soup.select_one(f'meta[property="og:{field}"]')["content"], path + ": preview " + field)
    links = {l.get("hreflang"): l["href"] for l in soup.select('link[rel="alternate"][hreflang]')}
    enpath = path.removeprefix("ar/")
    require(links == {"en": CANONICAL + enpath, "ar": CANONICAL + "ar/" + enpath, "x-default": CANONICAL + enpath}, path + ": translation mapping")
    require(soup.html.get("lang") == ("ar" if path.startswith("ar/") else "en"), path + ": lang")
    if path.startswith("ar/"): require(soup.html.get("dir") == "rtl", path + ": RTL")
    require("localhost" not in raw and "127.0.0.1" not in raw and "gifs.aimuse" not in raw, path + ": nonproduction URL")
    require(not re.search(r"AED|US\$|درهم|ميزاني|date-jewelbox|تمور", soup.get_text(" "), re.I), path + ": excluded gift or price")
    graphs = []
    for node in soup.select('script[type="application/ld+json"]'):
        data = json.loads(node.string or node.get_text())
        graphs += data.get("@graph", [data])
    org = next((g for g in graphs if g.get("@type") == "Organization"), {})
    for profile in ("https://www.facebook.com/profile.php?id=61587038683351", "https://instagram.com/musetrendytoy"):
        require(profile in org.get("sameAs", []) and soup.select_one(f'footer a[href="{profile}"]'), path + ": public profile " + profile)
    require(any(g.get("@type") in ("WebPage", "AboutPage") for g in graphs), path + ": WebPage")
    lang = "ar" if path.startswith("ar/") else "en"
    require(soup.select_one('meta[property="og:locale:alternate"]')["content"] == ("en_AE" if lang == "ar" else "ar_AE"), path + ": alternate locale")
    if path in ("", "ar/"):
        result["home_dates"][lang] = next((g.get("dateModified") for g in graphs if g.get("@type") == "WebPage"), None)
        products = json.loads((ROOT / "data/corporate_gifts_v2.json").read_text(encoding="utf-8"))["products"]
        catalogue = next((g for g in graphs if g.get("@id") == CANONICAL + path + "#gift-catalogue"), {})
        require(catalogue.get("numberOfItems") == len(products), path + ": catalogue schema count")
        items = catalogue.get("itemListElement", [])
        require(len(items) == len(products), path + ": catalogue item count")
        for p, item in zip(products, items):
            card = soup.find(id="gift-" + p["id"])
            note = card.select_one(".vg-product-guide p") if card else None
            require(note and note.get_text(strip=True) == p["selection"][lang], path + p["id"] + ": visible selection note")
            require(item["description"] == p["text"][lang] and item["url"] == CANONICAL + path + "#gift-" + p["id"], path + p["id"] + ": catalogue schema mismatch")
        require(len(soup.select(".vg-buyer-routes a")) == 3, path + ": buyer routes")
        core_guides = {a["slug"] for a in json.loads((ROOT / "data/gift_knowledge.json").read_text(encoding="utf-8"))["articles"] if a["kind"] == "guide"}
        visible_guides = {a.get("href") for a in soup.select("[data-core-guides] .gk-card > a")}
        require(visible_guides == {"/" + path + "guides/" + slug + "/" for slug in core_guides}, path + ": stable buyer-guide navigation")
    if path.endswith("guides/uae-corporate-gifting-calendar/"):
        require(len(soup.select(".gk-occasion-cards article")) == 9, path + ": occasion comparison coverage")
    if "/blog/" in "/" + path and not path.endswith("blog/"):
        article = next(g for g in graphs if g.get("@type") == "BlogPosting")
        require(article.get("datePublished") and article.get("dateModified"), path + ": article dates")
        require(len(soup.select(".gk-body h2")) >= 3, path + ": useful article sections")
    if enpath == "guides/ramadan-eid-corporate-gifts/":
        book = json.loads((ROOT / "data/gift_greetings.json").read_bytes())
        parts = next(g for g in graphs if g.get("@type") == "Article").get("hasPart", [])
        require(len(parts) == len(soup.select("#greetings .gc-card")) == 9, path + ": bilingual card count")
        home = html("ar/" if lang == "ar" else "")
        for event in book["occasions"]:
            anchor = "cards-" + event["id"]
            group = soup.find(id=anchor)
            require(home.select_one(f'#occasion-{event["id"]} a[href="/{path}#{anchor}"]'), path + ": occasion link " + anchor)
            contact = urlsplit(group.select_one("a.gc-ask")["href"])
            text = parse_qs(contact.query).get("text", [""])[0]
            require((contact.scheme, contact.netloc, contact.path) == ("https", "wa.me", "/971525682660")
                    and event["name"][lang] in text.splitlines()[0] and text.endswith("\n" + CANONICAL + path + "#" + anchor),
                    path + ": occasion enquiry " + anchor)
            for msg in event["messages"]:
                card_id = "card-" + event["id"] + "-" + msg["audience"]
                node = group.find(id=card_id)
                link = CANONICAL + path + "#" + card_id
                work = next((part for part in parts if part.get("url") == link), {})
                require(node and work.get("text") == msg["ar"] + "\n\n" + msg["en"]
                        and work.get("name") == node.h4.get_text(strip=True)
                        and all(node.select_one(f'.gc-insert p[lang="{l}"]').get_text(strip=True) == msg[l] for l in ("ar", "en")),
                        link + ": greeting mismatch")
    if enpath == "blog/muse-architectural-oud-burner-gifts/":
        gallery = next(p["gallery"] for p in json.loads((ROOT / "data/corporate_gifts_v2.json").read_bytes())["products"] if p["id"] == "oud-majlis")
        options = article.get("about", {}).get("itemListElement", [])
        cards = soup.select(".gk-oud figure")
        require(len(gallery) == len(cards) == len(options) >= 3, path + ": design count")
        for ref, card, option in zip(gallery, cards, options):
            name = ref["label"][lang]
            link = CANONICAL + path + "#" + ref["id"]
            image = "/images/corporate-gifts/v2/" + ref["image"]
            desc = ref["form"][lang] + " " + ref["presentation"][lang]
            require(card.get("id") == ref["id"] and card.h3.get_text(strip=True) == name and
                    card.img["src"] == image and name in card.img["alt"] and card.p.get_text(" ", strip=True) == desc,
                    link + ": visible design mismatch")
            item = option.get("item", {})
            require((item.get("name"), item.get("description"), item.get("url"), item.get("image")) ==
                    (name, desc, link, urljoin(CANONICAL, image)), link + ": design markup")
            target = urlsplit(card.select_one("a.gk-oud-quote")["href"])
            query = parse_qs(target.query)
            require((target.scheme, target.netloc, target.path, target.fragment) == ("https", "wa.me", "/971525682660", "")
                    and set(query) == {"text"} and len(query["text"]) == 1 and name in query["text"][0].splitlines()[0]
                    and query["text"][0].endswith("\n" + link), link + ": wrong WhatsApp design")
            for prefix in ("", "about/"):
                origin = html(("ar/" if lang == "ar" else "") + prefix)
                node = origin.select_one(f'.gk-design-grid a[href="/{path}#{ref["id"]}"] img')
                require(node and node["src"] == image, link + ": wrong gallery route from " + prefix)
    if soup.select_one(".gk-article"):
        require(bool(soup.select_one(".gk-answer")), path + ": direct buyer answer")
        author_link = soup.select_one('.gk-byline a[href]')
        require(author_link and author_link['href'] == '/' + ('ar/' if lang == 'ar' else '') + 'about/#gift-team', path + ': accountable author link')
        faq = next(g for g in graphs if g.get("@type") == "FAQPage")
        visible = soup.select(".gk-faq details")
        require(len(visible) == len(faq["mainEntity"]), path + ": FAQ count")
        for detail, entity in zip(visible, faq["mainEntity"]):
            require(detail.summary.get_text(strip=True) == entity["name"], path + ": FAQ question mismatch")
            require(detail.p.get_text(strip=True) == entity["acceptedAnswer"]["text"], path + ": FAQ answer mismatch")
    if path in ("blog/", "ar/blog/", "guides/", "ar/guides/"):
        require(bool(soup.select_one(".gk-index")) and not soup.select_one(".gk-article"), path + ": wrong section template")
        entries = soup.select('.gk-guide-route a[href]') if path.endswith('guides/') else soup.select('.gk-index .gk-card a[href]')
        require(bool(entries), path + ": empty buying routes or article list")
    floating = soup.select_one("a.vg-whatsapp-float")
    target = urlsplit(floating["href"] if floating else "")
    draft = parse_qs(target.query)
    require((target.scheme, target.netloc, target.path, target.fragment) == ("https", "wa.me", "/971525682660", ""), path + ": WhatsApp destination")
    require(set(draft) == {"text"} and len(draft["text"]) == 1 and draft["text"][0].startswith("مرحباً" if lang == "ar" else "Hello MUSE") and draft["text"][0].endswith("\n" + CANONICAL + path), path + ": WhatsApp draft and canonical source")
    privacy_path = '/' + ('ar/' if lang == 'ar' else '') + 'privacy/'
    require(soup.select_one(f'footer a[href="{privacy_path}"]'), path + ': site-specific privacy link')
    if path in ('about/', 'ar/about/'):
        require('MUSE Information Services L.L.C-FZ' in soup.main.get_text(' '), path + ': visible company identity')
        require(soup.find(id='project-approval') and soup.find(id='contact'), path + ': approval and contact details')
        require(any(g.get('@type') == 'AboutPage' and g.get('mainEntity', {}).get('@id') == CANONICAL + '#organization' for g in graphs), path + ': about entity relationship')
    if path in ('privacy/', 'ar/privacy/'):
        require('Google Analytics' in soup.main.get_text(' ') and '180' in soup.main.get_text(' '), path + ': actual analytics disclosure')
    # Follow all same-site HTML links and fragment targets, not just the sitemap.
    for anchor in soup.select("a[href]"):
        href = anchor["href"]
        target = urlsplit(urljoin(CANONICAL + path, href))
        if target.netloc != "gifts.aimuse.ae": continue
        resource = target.path.lstrip("/")
        if not resource.endswith("/") and resource:
            if "." not in resource.rsplit("/",1)[-1]:
                require(False, f"/{path}: noncanonical internal link {href}")
            else: get(resource)
            continue
        require(resource in known_paths, path + ": linked page absent from sitemap " + href)
        if target.fragment and resource in known_paths:
            require(unquote(target.fragment) in anchors(resource), "/"+path + ": broken anchor " + href)
    for img in soup.select("img[src]"):
        require(img.has_attr("alt"), path + ": missing image alt")
        target = urlsplit(urljoin(CANONICAL + path, img["src"]))
        if target.netloc == "gifts.aimuse.ae": get(target.path)
    # Only buyer-facing changes trigger search updates. Navigation and tracking scripts do not.
    content = [soup.title.get_text(strip=True), soup.select_one('meta[name="description"]')["content"],
               " ".join(soup.main.stripped_strings),
               [(node.get("href"), node.get("src"), node.get("alt")) for node in soup.main.select("a[href], img[src]")]]
    checks.append({"path": path, "sha256": sha256(get(path)).hexdigest(),
                   "content_sha256": sha256(json.dumps(content, ensure_ascii=False).encode()).hexdigest(), "title": soup.title.get_text(), "schema_types": [g.get("@type") for g in graphs], "bytes": len(raw.encode()), "answer_present": bool(soup.select_one(".gk-answer"))})


result = {"time_utc": datetime.now(timezone.utc).isoformat(), "mode": "live" if args.live else "build", "base": CANONICAL,
          "transport": args.transport if args.live else "local", "https_verified": bool(args.live and args.transport == "https"),
          "search_indexing": "unknown", "ai_citations": "unknown", "search_referrals": "unknown", "qualified_enquiries": "unknown"}
try:
    robots = get("robots.txt").decode()
    # Google requests the conventional root icon even when another icon is declared.
    # A real ICO header avoids accepting a 200 HTML fallback as a valid asset.
    require(get("favicon.ico").startswith(b'\x00\x00\x01\x00'), "Missing or invalid root favicon")
    verification = get("google30d7c935c23d8f9a.html").decode("utf-8").strip()
    require(verification == "google-site-verification: google30d7c935c23d8f9a.html", "Search Console ownership file missing or changed")
    require("Disallow: /\n" not in robots, "robots blocks all crawling")
    require(CANONICAL + "sitemap.xml" in robots, "sitemap missing from robots")
    index = ET.fromstring(get("sitemap.xml"))
    paths = [loc.text.removeprefix(CANONICAL) for loc in index.findall("{*}url/{*}loc")]
    require(bool(paths), "Expected a root URL set")
    require(len(paths) == len(set(paths)), "Duplicate canonical URLs in sitemap")
    require(all(not urlsplit(p).scheme and not urlsplit(p).query and not urlsplit(p).fragment and (not p or p.endswith('/')) for p in paths), "Noncanonical URL variant in sitemap")
    known_paths.update(paths)
    sampled = list(paths)
    result["sitemap_pages"] = len(paths)
    result["sampled_paths"] = sampled
    result["home_dates"] = {}
    result["full_html_audit"] = len(sampled) == len(paths)
    if args.live:
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            prefetch(pool, sampled)
            images = {urlsplit(urljoin(CANONICAL + p, img["src"])) for p in sampled for img in html(p).select("img[src]")}
            prefetch(pool, [t.path.lstrip("/") for t in images if t.netloc=="gifts.aimuse.ae"])
    for path in sampled:
        try: inspect(path)
        except Exception as exc: issues.append(f"/{path}: {type(exc).__name__}: {exc}")
    result["image_sitemap"] = check_image_maps(index, sampled)
    check_gift_catalogue(sampled)
    data = json.loads(get("gift-guide.json"))
    require(len(data["products"]) == 29 and len(data["occasions"]) == 9, "Product or occasion coverage changed")
    require(bool(data.get("articles")), "Articles missing from machine index")
    full = get("llms-full.txt").decode("utf-8")
    short = get("llms.txt").decode("utf-8")
    for lang, hub in data.get("guide_hub", {}).items():
        hub_path = hub["url"].removeprefix(CANONICAL)
        require(hub_path in known_paths and hub["url"] in short, lang + ': guide hub discovery')
        require(hub["answer"] in full, lang + ': guide hub machine answer')
        if hub_path in sampled:
            hub_page = html(hub_path)
            require(hub["answer"] in hub_page.get_text(), lang + ': guide hub visible answer')
            for route in hub["routes"]:
                article = next(a for a in data["articles"] if a["id"] == route["id"])
                target = article["translations"][lang]["url"]
                require(any(urljoin(CANONICAL, a['href']) == target for a in hub_page.select('.gk-guide-route a[href]')), lang + ': missing buyer route ' + route["id"])
    for lang, pages in data.get("company_pages", {}).items():
        for name, link in pages.items():
            require(link in short and link in full and link.removeprefix(CANONICAL) in known_paths, lang + name + ': company index consistency')
    comparisons = json.loads((ROOT / "data/gift_comparisons.json").read_text(encoding="utf-8"))
    require(set(comparisons).issubset({a["id"] for a in data["articles"]}), "Missing comparison article")
    for a in data["articles"]:
        for l, v in a["translations"].items():
            require(v["url"] in short and v["url"] in full and v["answer"] in full, a["id"] + ": index synchronisation")
            article_path = v["url"].removeprefix(CANONICAL)
            require(article_path in known_paths, a["id"] + ": article missing from sitemap")
            if article_path in sampled:
                page = html(article_path)
                if a["id"] in comparisons:
                    home = "ar/" if l == "ar" else ""
                    route = "compare-" + a["id"]
                    trigger = page.select_one("[data-open-comparison]")
                    require(trigger and trigger.get("href") == "/" + home + "#" + route, article_path + ": comparison destination")
                    target = html(home).find(id=route)
                    ids = [link["href"].split("#gift-")[-1] for link in page.select(".gk-product-grid article a[href]")]
                    require(len(ids) >= 2 and len(ids) == len(set(ids)), article_path + ": comparison options")
                    require(target and target.get("data-compare-products") == ",".join(ids), article_path + ": comparison order")
                    for pid in ids:
                        card = html(home).find(id="gift-" + pid)
                        require(card and card.find("a", href="/" + article_path), article_path + ": missing comparison on " + pid)
                team = page.select("[data-team-url]")
                marker = {"corporate-gift-moq-calculator-uae": "example-80",
                          "corporate-gift-sets-dubai": "packing-list"}.get(a["id"], "team-guide")
                require(len(team) == 1 and team[0]["data-team-url"] == v["url"] + "#" + marker
                        and page.find(id=marker) and team[0].select_one('[data-team-copy]')
                        and team[0].select_one('[data-team-native]'), article_path + ": public sharing URL")
                for selector, attr in (('script[src*="gift-team."]', 'src'), ('link[href*="gift-team."]', 'href')):
                    asset = urlsplit(urljoin(CANONICAL, page.select_one(selector)[attr]))
                    require(asset.netloc == "gifts.aimuse.ae" and sha256(get(asset.path)).hexdigest() == asset.path.split(".")[-2], "team share asset mismatch")
                if a["id"] == "vip-corporate-gifts-dubai":
                    sheet = page.select_one("#handover")
                    require(sheet and len(sheet.select("[data-batch] option")) == 26 and
                            len(sheet.select("[data-count] option")) == 8, article_path + ": VIP batch controls")
                    require([[c.get_text(strip=True) for c in row.select("[data-code]")] for row in sheet.select("tbody tr")]
                            == [[f"A{i:02d}"] * 3 for i in range(1, 9)], article_path + ": gift label pairs")
                    for selector, attr in (('script[src*="gift-handover."]', 'src'), ('link[href*="gift-handover."]', 'href')):
                        asset = urlsplit(urljoin(CANONICAL, page.select_one(selector)[attr]))
                        require(asset.netloc == "gifts.aimuse.ae" and sha256(get(asset.path)).hexdigest() == asset.path.split(".")[-2], "handover asset mismatch")
                if a["id"] == "employee-welcome-kits-dubai-uae":
                    planner = page.select_one("#kit-planner")
                    require(planner and planner["data-source"] == v["url"] + "#kit-planner" and len(planner.select("option")) == 7, article_path + ": kit planner")
                    for selector, attr in (('script[src*="gift-welcome."]', 'src'),('link[href*="gift-welcome."]', 'href')):
                        asset = urlsplit(urljoin(CANONICAL, page.select_one(selector)[attr]))
                        require(asset.netloc == "gifts.aimuse.ae" and sha256(get(asset.path)).hexdigest() == asset.path.split(".")[-2], "planner asset mismatch")
                if a["id"] == "corporate-gift-customisation":
                    sheet = v["sample_review"]
                    box = page.select_one("#sample-checklist")
                    require(sheet["url"] == v["url"] + "#sample-checklist" == box["data-url"], "checklist location")
                    require(sheet["url"] in full and sheet["url"] in short, "checklist discovery")
                    require(box.h2.get_text(strip=True) == sheet["title"] and sheet["intro"] in box.get_text(), "checklist header")
                    nodes = [json.loads(n.get_text()) for n in page.select('script[type="application/ld+json"]')]
                    listed = next(n for n in nodes if n.get("@id") == sheet["url"] and n["@type"] == "ItemList")
                    rows = box.select("li label")
                    require(len(rows) == listed["numberOfItems"] == len(listed["itemListElement"]) == len(sheet["items"]), "checklist count")
                    for i, (row, item, fields) in enumerate(zip(rows, listed["itemListElement"], sheet["items"]), 1):
                        require(row.select_one("input[type=checkbox]") and item["position"] == i and
                                [row.strong.get_text(strip=True), row.select_one("[data-detail]").get_text(strip=True)] ==
                                [item["name"], item["description"]] == fields and fields[1] in full, article_path + ": checklist content")
                    for selector, attr in (('script[src*="gift-review."]', 'src'),('link[href*="gift-review."]', 'href')):
                        asset = urlsplit(urljoin(CANONICAL, page.select_one(selector)[attr]))
                        digest = asset.path.split(".")[-2]
                        require(asset.netloc == "gifts.aimuse.ae" and sha256(get(asset.path)).hexdigest() == digest, "checklist asset mismatch")
                if a["kind"] == "guide":
                    related = [urljoin(CANONICAL, n["href"]) for n in page.select(".gk-related .gk-card > a[href]")]
                    require(len(set(related)) == 3 and related == v.get("related_articles"), article_path + ": guide reading mismatch")
                answer = page.select_one(".gk-answer")
                require(answer and answer.get_text(strip=True) == v["answer"], a["id"] + ": live answer mismatch")
    source_products = json.loads((ROOT / "data/corporate_gifts_v2.json").read_text(encoding="utf-8"))["products"]
    source_occasions = json.loads((ROOT / "data/gift_occasions.json").read_text(encoding="utf-8"))["guides"]
    require(data["products"] == source_products and data["occasions"] == source_occasions, "Product/occasion machine data drift")
    for p in source_products:
        for lang in ("en", "ar"):
            require(p["selection"][lang] in full, p["id"] + ": selection notes missing from machine text")
    for p in ("blog/index.xml", "ar/blog/index.xml"): ET.fromstring(get(p))
except Exception as exc:
    issues.append(f"{type(exc).__name__}: {exc}")
    result["https_verified"] = False
result["full_html_audit"] = bool(known_paths) and len(checks) == len(known_paths)
result.update({"checks": checks, "pages_checked": len(checks), "issues": issues, "passed": not issues,
               "seconds": round(perf_counter()-started,3), "html_parsed": html.cache_info().misses,
               "unique_resources": len(cache), "anchor_lookups": anchors.cache_info().hits + anchors.cache_info().misses})
args.output.parent.mkdir(parents=True, exist_ok=True)
args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps({**{k:result.get(k) for k in ("passed","mode","pages_checked","sitemap_pages","full_html_audit","anchor_lookups","html_parsed","seconds","issues")}, "report":str(args.output)}, ensure_ascii=False))
sys.exit(0 if not issues else 1)
