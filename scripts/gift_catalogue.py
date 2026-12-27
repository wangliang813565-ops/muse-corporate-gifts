"""Validate a public product pack outside the repository before importing its reviewed fields."""
import argparse
import json
from pathlib import Path
import re
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / "data/gift_catalogue.json"
PRODUCTS = ROOT / "data/catalogue/products.json"
IMAGES = ROOT / "static/images/corporate-gifts/collection"
KEYS = ("id", "category", "image", "width", "height", "en", "ar", "desc", "desc_ar")
PRIVATE = re.compile(r"1688|alibaba|taobao|https?://|www\.|[\u4e00-\u9fff￥¥$€£@]|"
                     r"\b(AED|USD|RMB|CNY|supplier|wholesale)\b|درهم|ريال|المورد", re.I)
CONCEPT = re.compile(r"design concept|concept design|تصوّر تصميمي|تصور تصميمي|تصميم مقترح", re.I)


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def validate(rows, config, images):
    categories = [c["id"] for c in config["categories"]]
    if not rows or not isinstance(rows, list) or len(set(categories)) != len(categories):
        raise ValueError("Empty catalogue or duplicate categories")
    seen, assets = set(), set()
    for i, row in enumerate(rows, 1):
        if not isinstance(row, dict) or set(row) != set(KEYS):
            raise ValueError(f"Item {i}: use only the approved public product fields")
        key = row["id"]
        if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", key) or key in seen or key == "hala-charm":
            raise ValueError(f"Item {i}: invalid, duplicate or retired ID")
        seen.add(key)
        if row["category"] not in categories:
            raise ValueError(f"Item {i}: unknown category")
        for field in ("en", "ar", "desc", "desc_ar"):
            value = row[field]
            alphabet = r"[\u0621-\u064a]" if field in ("ar", "desc_ar") else r"[a-zA-Z]"
            if not isinstance(value, str) or not re.search(alphabet, value) or PRIVATE.search(value):
                raise ValueError(f"Item {i}: review public {field} text")
        if re.search(r"\bhala\b.*\b(charm|key ?(ring|chain))\b|(?:تعليقة|ميدالية).*هلا",
                     row["en"] + " " + row["ar"], re.I):
            raise ValueError(f"Item {i}: retired standalone Hala charm")
        if not re.fullmatch(r"images/[A-Za-z0-9_-]+\.(webp|jpg|jpeg|png)", row["image"]):
            raise ValueError(f"Item {i}: local product photos only")
        name = Path(row["image"]).name
        asset = images / name
        if name.lower() in assets or asset.resolve().parent != images.resolve() or asset.is_symlink():
            raise ValueError(f"Item {i}: duplicate or unsafe image")
        assets.add(name.lower())
        with Image.open(asset) as im:
            if im.format != Image.registered_extensions()[asset.suffix] or im.size != (row["width"], row["height"]):
                raise ValueError(f"Item {i}: image format or size mismatch")
            if im.info.keys() & {"exif", "xmp", "comment", "XML:com.adobe.xmp"}:
                raise ValueError(f"Item {i}: review image metadata outside the site")
            im.verify()
    return [(c, [r for r in rows if r["category"] == c]) for c in categories
            if any(r["category"] == c for r in rows)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, help="Reviewed folder containing products.json and images/")
    parser.add_argument("--apply", action="store_true", help="Import into the local worktree only")
    args = parser.parse_args()
    source = args.folder.resolve(strict=True)
    manifest, images = source / "products.json", source / "images"
    if manifest.resolve().parent != source or images.resolve().parent != source or images.is_symlink():
        raise ValueError("Expected products.json and images/ directly in the reviewed folder")
    rows = load(manifest)
    groups = validate(rows, load(CONFIG), images)
    if args.apply:
        IMAGES.mkdir(parents=True, exist_ok=True)
        for item in rows:
            name = Path(item["image"]).name
            dest = IMAGES / name
            if dest.is_symlink() or dest.resolve().parent != IMAGES.resolve():
                raise ValueError("Unsafe destination")
            data = (images / name).read_bytes()
            if not dest.exists() or dest.read_bytes() != data:
                dest.write_bytes(data)
        PRODUCTS.write_text(json.dumps(rows, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(json.dumps(dict(imported=args.apply, products=len(rows), categories={k: len(v) for k, v in groups})))


if __name__ == "__main__":
    main()
