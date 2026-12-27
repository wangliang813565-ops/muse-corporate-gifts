import unittest
from scripts.gift_catalogue import CONFIG, IMAGES, PRODUCTS, load, validate


class GiftCatalogueTests(unittest.TestCase):
    def setUp(self):
        self.config = load(CONFIG)
        self.items = load(PRODUCTS)
        self.first = self.items[0]

    def test_shown_categories_follow_config_and_keep_pack_order(self):
        rows = [dict(self.items[0], category="office"),
                dict(self.items[1], category="heritage"),
                dict(self.items[2], category="office")]
        groups = validate(rows, self.config, IMAGES)
        self.assertEqual(groups, [("heritage", [rows[1]]), ("office", [rows[0], rows[2]])])

    def test_reject_ambiguous_or_private_data(self):
        for patch in ({"category": "other"}, {"id": "hala-charm"},
                      {"en": "Hala keychain"}, {"supplier": "private"},
                      {"desc": "https://example.invalid/product"}, {"ar": "English only"},
                      {"image": "../escape.webp"}, {"width": self.first["width"] + 1}):
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                validate([dict(self.first, **patch)], self.config, IMAGES)

    def test_reject_repeated_product_or_photo(self):
        for key in ("id", "image"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                validate([self.first, dict(self.items[1], **{key: self.first[key]})], self.config, IMAGES)
