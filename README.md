# MUSE Corporate Gifts

Public gifting site: https://gifts.aimuse.ae/ (English), https://gifts.aimuse.ae/ar/ (Arabic).

Hugo 0.159.2. Build: `hugo --minify`. Source for the approved gifting page and public assets only; the separate toys website and its subpages are unaffected.

### Corporate gift catalogue

The bilingual catalogue uses `content/{en,ar}/gift-catalogue.md` and `data/gift_catalogue.json`. Keep both pages in draft while the source photos and PDF are being reviewed. The existing homepage selection and enquiry form remain independent.

Set `pdf` to the reviewed local file under `/downloads/`. Each entry of `groups` has a unique `id`, a bilingual `title` and an ordered list of `items`. Each item has a globally unique lower-case `id`, bilingual `name` and `alt`, and an `image` path under `/images/corporate-gifts/`. Use objects with `en` and `ar` keys for bilingual fields. The first group receives the larger image layout. Set the reviewed cover image, localised alternative text and actual last modification time on each page before removing draft status.

Run the site auditor against the isolated production build, then the live release. It verifies both landing paths, home links, product order, alternative text, image sitemaps, PDF bytes and language pairing. Check the mobile viewer and enquiry preview without sending a message. Confirm that all previous public paths are preserved.
