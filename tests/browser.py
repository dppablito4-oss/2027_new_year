"""Local browser regressions with mock RPCs. Never contacts a remote service."""
import json
import mimetypes
import os
import unittest
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = "http://localhost:3333/"
MIDNIGHT = "2027-01-01T05:00:00Z"


class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def setUp(self):
        self.page = self.browser.new_page(viewport={"width": 390, "height": 844},
                                          has_touch=True, is_mobile=True, timezone_id="America/Lima")
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.set_default_timeout(4500)
        self.page.add_init_script("window.now = Date.parse('2026-12-30T17:00:00Z'); Date.now = () => window.now")
        self.page.route("**/*", self.serve)
        self.server_time = "2026-12-30T17:00:00Z"
        self.fail_once = False
        self.created = []
        self.headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*",
                        "Access-Control-Allow-Methods": "POST, OPTIONS"}

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def serve(self, route):
        request = route.request
        url = urlsplit(request.url)
        if url.hostname == "localhost":
            path = ROOT / (url.path.lstrip("/") or "index.html")
            return route.fulfill(path=path, content_type=mimetypes.guess_type(str(path))[0])
        if not url.hostname.endswith(".supabase.co"):
            return route.abort()
        if request.method == "OPTIONS":
            return route.fulfill(status=204, headers=self.headers)
        if url.path.endswith("/ny2027_create"):
            card = request.post_data_json["p_card"]
            self.created.append(card)
            return route.fulfill(json={"slug": card["slug"]}, headers=self.headers)
        if url.path.endswith("/ny2027_add_heart"):
            return route.fulfill(json=3, headers=self.headers)
        self.assertEqual(url.path, "/rest/v1/rpc/ny2027_read")
        if self.fail_once:
            self.fail_once = False
            return route.abort()
        slug = request.post_data_json["p_slug"]
        locked = slug == "espera" and self.server_time < MIDNIGHT
        card = dict(slug=slug, recipient_name="Ana" if slug != "otra" else "Eva", sender_name="José",
                    server_now=self.server_time, unlock_at=MIDNIGHT, locked=locked)
        if not locked:
            card.update(letter_body="Carta de prueba", wishes=["Paz"], hearts=12)
        return route.fulfill(body=json.dumps(card), content_type="application/json", headers=self.headers)

    def visit(self, route=""):
        self.page.goto(BASE + route)
        self.page.wait_for_function("document.querySelector('#relationship-grid').childElementCount > 0")

    def test_lock_and_retry(self):
        self.visit("#/espera?vista=2027")
        expect(self.page.locator("#btn-ignite-pre")).to_be_visible()
        self.page.locator("#btn-rehearse").click()
        self.page.keyboard.press("r")
        self.page.evaluate("now += 12000")
        self.assertFalse(self.page.evaluate("document.body.classList.contains('rehearsing')"))
        expect(self.page.locator("#story-landing")).to_be_hidden()
        self.fail_once = True
        self.page.evaluate("now = Date.parse('2027-01-01T05:00:01Z')")
        expect(self.page.locator("#toast")).to_contain_text("Reintentando")
        self.server_time = MIDNIGHT
        self.page.evaluate("now += 6000")
        expect(self.page.locator("#story-landing")).to_be_visible()
        expect(self.page.locator("#story-recipient")).to_have_text("Ana")

    def create(self, name):
        self.page.fill("#input-to", name)
        self.page.fill("#input-from", "José")
        self.page.fill("#input-letter", "Querida " + name)
        self.page.click("#btn-save-dedication")
        expect(self.page.locator("#btn-result-copy")).to_be_visible()

    def test_author_preview(self):
        self.visit()
        self.page.click("#btn-customize")
        self.page.click("#unlock-midnight")
        self.create("Ana")
        self.assertFalse(self.created[0]["open_now"])
        self.page.click("#btn-result-open")
        expect(self.page.locator("#story-landing")).to_be_visible()
        self.page.locator("#story-letter-section").scroll_into_view_if_needed()
        self.page.click("#btn-skip-typing")
        expect(self.page.locator("#story-typewriter")).to_have_text("Querida Ana")

    def test_second_letter(self):
        self.visit()
        self.page.click("#btn-customize")
        self.page.click('[data-rel-id="amigos"]')
        self.page.fill("#input-custom-wish", "Privado")
        self.page.click("#btn-add-custom-wish")
        self.page.click("#unlock-midnight")
        self.create("Ana")
        self.page.click("#btn-result-new")
        for field in ("to", "from", "letter", "custom-wish", "slug"):
            expect(self.page.locator("#input-" + field)).to_have_value("")
        self.create("Eva")
        self.assertTrue(self.created[1]["open_now"])
        self.assertEqual(self.created[1]["relationship"], "novios")
        self.assertNotIn("Privado", self.created[1]["wishes"])
        self.assertNotEqual(self.created[0]["slug"], self.created[1]["slug"])

    def test_hidden_dock(self):
        self.visit("#/abierta")
        expect(self.page.locator("#story-landing")).to_be_visible()
        expect(self.page.locator("#btn-rehearse")).to_be_hidden()
        self.page.touchscreen.tap(195, 816)
        expect(self.page.locator("#story-landing")).to_be_visible()
        self.page.keyboard.press("n")
        expect(self.page.locator("#btn-rehearse")).to_be_visible()
        self.page.keyboard.press("h")
        expect(self.page.locator("#btn-rehearse")).to_be_hidden()

    def test_navigation(self):
        self.visit("#/%")
        expect(self.page.locator("#btn-nf-home")).to_be_visible()
        self.page.click("#btn-nf-home")
        expect(self.page.locator("#neon-hero")).to_be_visible()
        self.page.evaluate("location.hash = '#/abierta'")
        self.page.click("#btn-create-own")
        expect(self.page.locator("#drawer-customize")).to_be_visible()
        self.assertTrue(self.page.url.endswith("#/"))
        self.page.keyboard.press("Escape")
        expect(self.page.locator("#neon-hero")).to_be_visible()
        self.page.go_back()
        expect(self.page.locator("#story-landing")).to_be_visible()

    def test_late_heart(self):
        pending = []
        self.page.route("**/rpc/ny2027_add_heart", lambda r: pending.append(r)
                        if r.request.method == "POST" else self.serve(r))
        self.visit("#/abierta")
        expect(self.page.locator("#story-recipient")).to_have_text("Ana")
        with self.page.expect_request("**/rpc/ny2027_add_heart"):
            self.page.locator("#btn-send-heart").evaluate("button => button.click()")
        self.page.evaluate("location.hash = '#/otra'")
        expect(self.page.locator("#story-recipient")).to_have_text("Eva")
        with self.page.expect_response("**/rpc/ny2027_add_heart"):
            pending[0].fulfill(json=3, headers=self.headers)
        self.page.wait_for_function("document.readyState === 'complete'")
        expect(self.page.locator("#land-hearts-count")).to_have_text("12")

    def test_city_focus(self):
        self.visit()
        self.page.click("#btn-world")
        first = self.page.locator(".world-item").first
        first.focus()
        self.page.evaluate("now += 1000")
        self.page.wait_for_timeout(1200)
        expect(first).to_be_focused()
        self.page.keyboard.press("Enter")
        expect(first).to_have_attribute("aria-pressed", "true")

    def test_reduced_motion(self):
        self.page.emulate_media(reduced_motion="reduce")
        self.visit("#/abierta")
        self.page.locator("#story-letter-section").scroll_into_view_if_needed()
        expect(self.page.locator("#story-typewriter")).to_have_text("Carta de prueba")
        expect(self.page.locator("#btn-skip-typing")).to_be_hidden()

    def test_home_rehearsal(self):
        self.visit()
        self.page.click("#btn-rehearse")
        expect(self.page.locator("body")).to_have_class("rehearsing")
        self.page.evaluate("now += 11000")
        self.page.wait_for_function("!document.body.classList.contains('rehearsing')")
        expect(self.page.locator("#story-landing")).to_be_hidden()

    def test_long_letter(self):
        self.visit()
        self.page.click("#btn-customize")
        self.page.fill("#input-to", "Ana")
        self.page.fill("#input-from", "José")
        self.page.fill("#input-letter", "A" * 2000)
        self.page.click("#btn-save-dedication")
        self.page.click("#btn-result-open")
        self.page.locator("#story-letter-section").scroll_into_view_if_needed()
        expect(self.page.locator("#btn-skip-typing")).to_be_visible()
        expect(self.page.locator("#story-typewriter")).to_have_text("A" * 2000, timeout=13000)


if __name__ == "__main__":
    unittest.main(verbosity=2)
