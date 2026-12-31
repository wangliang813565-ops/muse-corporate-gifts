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

### Product design in 3D

`/product-design/` and `/ar/product-design/` show original MUSE designs as interactive models. The first design is Wind Crown.

- `data/product_design.json` holds every word, finish, detail and dimension in both languages. The page, home entry, structured data, image sitemap and `llms.txt` all read it. Update both content dates when the page changes.
- `layouts/design/studio.html` is the page and `layouts/partials/design-entry.html` is the home entry. The copy, images and facts are complete without JavaScript.
- `tools/product-design/viewer.js` is the source of `static/js/product-design.js`. In that folder run `npm install`, then `npm run build`. The site build itself does not need Node.
- The guided demo has eight chapters. Their captions are `demo` in the data file; their camera, timing and motion are `CHAPTERS` in `viewer.js`, matched by `id`. `/product-design/#demo` starts it at once. Captions follow the product manual, so change them together with the design.
- `static/models/` holds public files only: the visible exterior, the chamber and the bowl, with English part names. Keep engineering files, internal assemblies and supplier records out of this repository.
- `wind-crown-stage.webp` is the first frame of the stage at 2:1. Render it again if the front view, default finish or background colour changes.
