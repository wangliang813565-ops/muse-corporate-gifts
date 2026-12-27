# MUSE Corporate Gifts

Public gifting site: https://gifts.aimuse.ae/ (English), https://gifts.aimuse.ae/ar/ (Arabic).

Hugo 0.159.2. Build: `hugo --minify`. Source for the approved gifting page and public assets only; the separate toys website and its subpages are unaffected.

### Corporate gift catalogue

The English and Arabic pages share one ordered list in `data/catalogue/products.json`. The site keeps the existing product pages and homepage selection separate.

1. Review the new pack outside the repository. Keep supplier, evidence and purchasing records private. Match new sourced items to the internal evidence before publication. Review the approved public images and both languages.
2. Run `python scripts/gift_catalogue.py PATH_TO_PACK` to check the manifest and local files. Add `--apply` only for the reviewed pack. This copies the approved product fields and photos into the local working tree. It never deploys or deletes earlier files.
3. Supply a JSON array with `id`, `category`, `image` (a path like `images/item.webp`), `width`, `height`, `en`, `ar`, `desc`, and `desc_ar`. Keep IDs stable across editions. The standalone Hala bag charm has been retired. Do not reassign its ID. The descriptions are image alternatives.
4. `data/gift_catalogue.json` orders the seven supported categories and identifies sample-only designs by ID. Empty groups disappear. The first heritage image is the lead. Keep both page covers, translated image text and modification dates current. Check the PDF against this edition before setting `pdf` to a reviewed file under `/downloads/`. An empty value hides the previous edition's download links in a working preview.
5. Run the site auditor against the isolated build. Check the mobile viewer, Arabic layout, language switching and the long enquiry copy option without sending a message. Verify the same routes after an authorised release.
