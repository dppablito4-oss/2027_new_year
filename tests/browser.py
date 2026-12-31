"""Local browser regressions with mock RPCs. Never contacts a remote service."""
import json
import mimetypes
import os
import re
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = "http://localhost:3333/"
MIDNIGHT = "2027-01-01T05:00:00Z"


class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(executable_path=os.getenv("CHROMIUM") or None)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def setUp(self):
        self.open_page()

    def open_page(self, width=390, height=844, mobile=True):
        self.page = self.browser.new_page(viewport={"width": width, "height": height},
                                          has_touch=mobile, is_mobile=mobile, timezone_id="America/Lima")
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.set_default_timeout(4500)
        self.page.add_init_script("window.now = Date.parse('2026-12-30T17:00:00Z'); Date.now = () => window.now")
        self.page.route("**/*", self.serve)
        self.server_time = "2026-12-30T17:00:00Z"
        self.fail_once = False
        self.created = []
        self.create_attempts = []
        self.create_responses = []
        self.heart_responses = []
        self.wishes = ["Paz"]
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
            self.create_attempts.append(card)
            if self.create_responses:
                status, payload = self.create_responses.pop(0)
                if status < 400:
                    self.created.append(card)
                return route.fulfill(status=status, json=payload, headers=self.headers)
            self.created.append(card)
            return route.fulfill(json={"slug": card["slug"]}, headers=self.headers)
        if url.path.endswith("/ny2027_add_heart"):
            if self.heart_responses:
                status, payload = self.heart_responses.pop(0)
                return route.fulfill(status=status, json=payload, headers=self.headers)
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
            card.update(letter_body="Carta de prueba", wishes=self.wishes, hearts=12)
        return route.fulfill(body=json.dumps(card), content_type="application/json", headers=self.headers)

    def visit(self, route=""):
        self.page.goto(BASE + route)
        self.page.wait_for_function("document.querySelector('#relationship-grid').childElementCount > 0")

    def test_static_social_preview(self):
        # Only the initial HTML is available to link crawlers, even for #/ links.
        page = self.browser.new_page(java_script_enabled=False)
        page.route("http://localhost:3333/**", self.serve)
        page.route("https://**/*", lambda route: route.abort())
        try:
            page.goto(BASE + "#/espera")
            def meta(key):
                attribute = "property" if key.startswith("og:") else "name"
                value = page.locator(f'head meta[{attribute}="{key}"]').get_attribute("content")
                self.assertTrue(value, key)
                return value

            canonical = "https://" + (ROOT / "CNAME").read_text().strip() + "/"
            self.assertEqual(meta("og:url"), canonical)
            self.assertEqual(meta("og:type"), "website")
            meta("og:site_name")
            self.assertEqual(meta("twitter:card"), "summary_large_image")
            for field in ("title", "description", "image", "image:alt"):
                self.assertEqual(meta("twitter:" + field), meta("og:" + field))
            image = meta("og:image")
            self.assertEqual(urlsplit(image)._replace(query="").geturl(), canonical + "og-2027.jpg")
            self.assertTrue(parse_qs(urlsplit(image).query).get("v"))
            self.assertEqual(meta("og:image:type"), "image/jpeg")
            self.assertEqual((meta("og:image:width"), meta("og:image:height")), ("1200", "630"))
            response = page.goto(image.replace(canonical, BASE))
            self.assertEqual(response.headers["content-type"], "image/jpeg")
            self.assertLess(len(response.body()), 300000)
            expect(page.locator("img")).to_have_js_property("naturalWidth", 1200)
            expect(page.locator("img")).to_have_js_property("naturalHeight", 630)
        finally:
            page.close()

    def test_lock_and_retry(self):
        self.visit("#/espera?vista=2027")
        expect(self.page.locator("#btn-ignite-pre")).to_be_visible()
        self.page.click("#btn-more")
        self.page.click("#btn-rehearse")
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

    def create(self, name, scheduled=False, wish=None, letter=None):
        self.page.fill("#input-to", name)
        self.page.fill("#input-from", "José")
        self.page.click("#btn-save-dedication")
        self.page.fill("#input-letter", letter or "Querida " + name)
        if wish:
            self.page.fill("#input-custom-wish", wish)
            self.page.click("#btn-add-custom-wish")
        self.page.click("#btn-save-dedication")
        if scheduled:
            self.page.click("#unlock-midnight")
        self.page.click("#btn-save-dedication")
        expect(self.page.locator("#btn-result-copy")).to_be_visible()

    def test_author_preview(self):
        self.visit()
        self.page.click("#btn-customize")
        self.create("Ana", scheduled=True)
        self.assertFalse(self.created[0]["open_now"])
        self.page.click("#btn-result-open")
        expect(self.page.locator("#story-landing")).to_be_visible()
        self.page.click("#btn-read-letter")
        self.page.click("#btn-skip-typing")
        expect(self.page.locator("#story-typewriter")).to_have_text("Querida Ana")
        preview_url = self.page.url
        self.page.click("#btn-mode-neon")
        expect(self.page.locator("#btn-result-wa")).to_be_visible()
        self.assertEqual(self.page.url, preview_url)
        self.page.click("#btn-result-open")
        self.page.wait_for_function("window.scrollY === 0")
        self.assertEqual(self.page.url, preview_url)
        self.assertEqual(len(self.created), 1)

    def test_small_screen_creator(self):
        page = self.page
        page.set_viewport_size({"width": 320, "height": 568})
        self.visit()
        self.assertGreaterEqual(page.locator("#btn-customize").bounding_box()["height"], 48)
        page.click("#btn-customize")
        expect(page.locator("#step-track .filled")).to_have_count(1)
        page.fill("#input-to", "  ")
        page.click("#btn-save-dedication")
        expect(page.locator("#input-to")).to_be_focused()
        page.fill("#input-to", "Ana")
        page.fill("#input-from", "José")
        page.click("#btn-save-dedication")
        page.click("#btn-save-dedication")
        expect(page.locator("#input-letter")).to_be_focused()
        page.fill("#input-letter", "Te espero en Lima")
        page.fill("#input-custom-wish", "Correr la maratón")
        page.click("#btn-save-dedication")
        page.click("#unlock-midnight")
        page.click(".personalize summary")
        page.click('[data-palette-id="gold"]')
        horizon = page.locator("[data-horizon-id]").last
        horizon.click()
        page.fill("#input-slug", "Nuestra carta")
        page.click("#btn-previous")
        page.click("#btn-previous")
        page.click('[data-rel-id="amigos"]')
        page.click("#btn-save-dedication")
        expect(page.locator("#input-letter")).to_have_value("Te espero en Lima")
        page.click("#btn-save-dedication")
        expect(page.locator("#unlock-midnight")).to_have_attribute("aria-checked", "true")
        expect(page.locator("#input-slug")).to_have_value("Nuestra carta")
        expect(page.locator('[data-palette-id="gold"]')).to_have_attribute("aria-checked", "true")
        self.assertTrue(page.locator(".creator .drawer-content").evaluate("el => el.scrollWidth <= el.clientWidth"))
        page.click("#btn-save-dedication")
        expect(page.locator("#result-timing")).to_contain_text("medianoche, hora de Lima")
        self.assertEqual(len(self.created), 1)
        card = self.created[0]
        self.assertIn("Correr la maratón", card["wishes"])
        self.assertTrue(card["slug"].startswith("nuestra-carta-"))
        self.assertEqual(card["theme"], "gold")
        self.assertEqual(card["horizon"], horizon.get_attribute("data-horizon-id"))
        self.assertFalse(card["open_now"])
        self.assertTrue(page.locator(".creator .drawer-content").evaluate("el => el.scrollWidth <= el.clientWidth"))

    def test_mobile_canvas_pause(self):
        page = self.page
        self.visit()
        page.evaluate("""() => {
            const ctx = document.querySelector('#stage-canvas').getContext('2d');
            const draw = ctx.drawImage.bind(ctx);
            window.draws = 0;
            ctx.drawImage = (...args) => { window.draws++; return draw(...args); };
        }""")
        page.wait_for_function("window.draws > 0")
        page.click("#btn-customize")
        page.evaluate("window.draws = 0")
        page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        self.assertEqual(page.evaluate("window.draws"), 0)
        page.keyboard.press("Escape")
        expect(page.locator("#btn-customize")).to_be_focused()
        page.wait_for_function("window.draws > 0")

    def test_sharing(self):
        page = self.page
        self.visit()
        page.evaluate("navigator.clipboard.writeText = async text => {window.copied = text}")
        page.click("#btn-customize")
        self.create("Ana", scheduled=True)
        link = BASE + "#/" + self.created[0]["slug"]
        wa = urlsplit(page.get_attribute("#btn-result-wa", "href"))
        self.assertEqual(wa.hostname, "wa.me")
        message = parse_qs(wa.query)["text"][0]
        self.assertTrue(message.endswith(link))
        self.assertIn("medianoche, hora de Lima", message)
        page.click("#btn-result-copy")
        self.assertEqual(page.evaluate("window.copied"), link)
        page.click("#btn-result-pre")
        expect(page.locator("#story-countdown-wrap")).to_be_visible()
        page.click("#btn-mode-neon")
        expect(page.locator("#result-url")).to_have_text(link)

    def test_desktop_creator(self):
        self.page.close()
        self.open_page(1366, 768, mobile=False)
        self.visit()
        self.page.click("#btn-customize")
        expect(self.page.locator("#drawer-customize")).to_have_css("opacity", "1")
        expect(self.page.locator("#neon-hero")).to_have_css("opacity", "0")
        dialog = self.page.locator("#drawer-customize").bounding_box()
        self.assertLess(dialog["width"], 768)
        self.assertAlmostEqual(dialog["x"] + dialog["width"] / 2, 683, delta=2)
        self.create("Ana")
        expect(self.page.locator("#result-timing")).to_have_text("Ya se puede abrir.")
        self.page.click("#btn-result-open")
        self.page.click("#btn-read-letter")
        self.page.click("#btn-skip-typing")
        expect(self.page.locator("#story-typewriter")).to_have_text("Querida Ana")

    def test_second_letter(self):
        self.visit()
        self.page.click("#btn-customize")
        self.page.click('[data-rel-id="amigos"]')
        self.create("Ana", scheduled=True, wish="Privado")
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
        expect(self.page.locator("#btn-more")).to_be_hidden()
        self.page.touchscreen.tap(195, 816)
        expect(self.page.locator("#story-landing")).to_be_visible()
        self.page.keyboard.press("n")
        expect(self.page.locator("#story-landing")).to_be_visible()
        expect(self.page.locator("#btn-more")).to_be_hidden()
        self.assertEqual(self.page.url, BASE + "#/abierta")

    def test_return_to_same_dedication(self):
        page = self.page
        url = BASE + "#/abierta?vista=anticipada"
        self.wishes = ["Paz", "Viajar juntos", "Cumplir nuestras metas", "Seguir aprendiendo", "Celebrar cada logro"]
        self.visit("#/abierta?vista=anticipada")
        page.click("#btn-read-letter")
        page.click("#btn-skip-typing")
        expect(page.locator("#story-typewriter")).to_have_text("Carta de prueba")
        page.locator(".wish-node").last.scroll_into_view_if_needed()
        page.wait_for_function("window.scrollY > 0")
        nodes = page.locator(".wish-node")
        expect(nodes).to_have_count(5)
        columns = nodes.evaluate_all("nodes => nodes.map(node => node.getBoundingClientRect().left)")
        self.assertEqual(len(set(columns)), 1)
        expect(page.locator("#timeline-ribbon-svg")).to_be_hidden()
        reads = []
        page.on("request", lambda request: reads.append(request.url)
                if request.url.endswith("/ny2027_read") else None)
        for button in ("#btn-mode-neon", "#btn-story-home"):
            page.click(button)
            page.wait_for_function("window.scrollY === 0")
            expect(page.locator("#story-headline")).to_be_focused()
            expect(page.locator("#story-typewriter")).to_have_text("Carta de prueba")
            self.assertEqual(page.url, url)
        self.assertEqual(reads, [])
        page.click("#btn-create-own")
        expect(page.locator("#drawer-customize")).to_be_visible()
        self.assertEqual(page.url, BASE + "#/")

    def test_return_from_locked_greeting(self):
        page = self.page
        self.visit("#/espera")
        expect(page.locator("#btn-mode-neon")).to_be_hidden()
        page.click("#btn-ignite-pre")
        page.click("#btn-mode-neon")
        expect(page.locator("#btn-ignite-pre")).to_be_focused()
        expect(page.locator("#story-landing")).to_be_hidden()
        self.assertEqual(page.url, BASE + "#/espera")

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
        self.page.click("#btn-read-letter")
        expect(self.page.locator("#story-typewriter")).to_have_text("Carta de prueba")
        expect(self.page.locator("#btn-skip-typing")).to_be_hidden()

    def test_home_rehearsal(self):
        self.visit()
        self.page.click("#btn-more")
        self.page.click("#btn-rehearse")
        expect(self.page.locator("body")).to_have_class("rehearsing")
        self.page.evaluate("now += 11000")
        self.page.wait_for_function("!document.body.classList.contains('rehearsing')")
        expect(self.page.locator("#story-landing")).to_be_hidden()

    def test_long_letter(self):
        self.visit()
        self.page.click("#btn-customize")
        self.create("Ana", letter="A" * 2000)
        self.page.click("#btn-result-open")
        self.page.click("#btn-read-letter")
        expect(self.page.locator("#btn-skip-typing")).to_be_visible()
        expect(self.page.locator("#story-typewriter")).to_have_text("A" * 2000, timeout=13000)
        expect(self.page.locator("#btn-skip-typing")).to_be_hidden()

    def test_create_collision_and_rate_limit(self):
        page = self.page
        self.visit()
        page.click("#btn-customize")
        page.fill("#input-to", "Ana")
        page.fill("#input-from", "José")
        page.click("#btn-save-dedication")
        page.fill("#input-letter", "Querida Ana")
        page.click("#btn-save-dedication")

        # Rate-limit error (429) displays toast and re-enables the form.
        self.create_responses = [(429, {"message": "rate limited"})]
        page.click("#btn-save-dedication")
        expect(page.locator("#toast")).to_contain_text("Espera unos minutos")
        expect(page.locator("#dedication-form")).to_be_visible()
        expect(page.locator("#btn-save-dedication")).to_be_enabled()
        expect(page.locator("#btn-save-dedication")).to_have_text("Crear dedicatoria")
        expect(page.locator("#btn-previous")).to_be_enabled()
        self.assertFalse(page.locator("#dedication-form").evaluate("el => el.inert"))
        self.assertEqual(len(self.created), 0)
        self.assertEqual(len(self.create_attempts), 1)

        # Slug collision (409 / 23505) automatically retries once with a fresh slug.
        self.create_responses = [(409, {"code": "23505", "message": "duplicate key"})]
        page.click("#btn-save-dedication")
        expect(page.locator("#btn-result-copy")).to_be_visible()
        self.assertEqual(len(self.create_attempts), 3)
        collided_slug = self.create_attempts[1]["slug"]
        retried_slug = self.create_attempts[2]["slug"]
        self.assertNotEqual(collided_slug, retried_slug)
        self.assertEqual(len(self.created), 1)
        self.assertEqual(self.created[0]["slug"], retried_slug)
        expect(page.locator("#result-url")).to_contain_text("#/" + retried_slug)

    def test_heart_failure_and_retry(self):
        page = self.page
        self.heart_responses = [(500, {"message": "server error"}), (200, 13)]
        self.visit("#/abierta")
        page.click("#btn-read-letter")
        page.click("#btn-skip-typing")
        btn = page.locator("#btn-send-heart")
        expect(page.locator("#land-hearts-count")).to_have_text("12")

        with page.expect_response(lambda r: r.url.endswith("/rpc/ny2027_add_heart") and r.request.method == "POST") as resp:
            btn.click()
        self.assertEqual(resp.value.status, 500)
        expect(page.locator("#toast")).to_contain_text("No se pudo enviar el corazón")
        expect(btn).not_to_have_class(re.compile(r"\bis-sent\b"))
        expect(page.locator("#land-hearts-count")).to_have_text("12")

        with page.expect_response(lambda r: r.url.endswith("/rpc/ny2027_add_heart") and r.request.method == "POST") as resp:
            btn.click()
        self.assertEqual(resp.value.status, 200)
        expect(btn).to_have_class(re.compile(r"\bis-sent\b"))
        expect(page.locator("#land-hearts-count")).to_have_text("13")

    def test_dedication_load_error_retry(self):
        page = self.page
        self.fail_once = True
        self.visit("#/abierta")
        expect(page.locator("#dedication-not-found")).to_be_visible()
        expect(page.locator("#btn-nf-retry")).to_be_visible()
        expect(page.locator("#btn-nf-create")).to_be_hidden()
        expect(page.locator("#neon-hero")).to_be_hidden()
        self.assertEqual(page.url, BASE + "#/abierta")

        page.click("#btn-nf-retry")
        expect(page.locator("#dedication-not-found")).to_be_hidden()
        expect(page.locator("#story-landing")).to_be_visible()
        expect(page.locator("#story-recipient")).to_have_text("Ana")
        self.assertEqual(page.url, BASE + "#/abierta")

    def test_real_midnight_on_open_story(self):
        page = self.page
        self.visit("#/abierta")
        expect(page.locator("#story-countdown-wrap")).to_be_visible()
        expect(page.locator("#story-headline")).to_have_text("Feliz Año Nuevo anticipado")

        page.evaluate("now = Date.parse('2027-01-01T05:00:00Z')")
        expect(page.locator("#story-countdown-wrap")).to_be_hidden()
        expect(page.locator("#story-headline")).to_have_text("Feliz Año Nuevo 2027")

        # Wait through another countdown tick after storyShowCountdown flips false
        # to verify updateCountdown never falls through into onMidnightFinale.
        page.evaluate("now += 1000")
        page.wait_for_timeout(1200)
        expect(page.locator("#story-landing")).to_be_visible()
        expect(page.locator("#story-countdown-wrap")).to_be_hidden()
        expect(page.locator("#story-headline")).to_have_text("Feliz Año Nuevo 2027")
        expect(page.locator("#neon-hero")).to_be_hidden()
        self.assertTrue(page.evaluate("document.body.classList.contains('story-mode')"))
        self.assertFalse(page.locator("#countdown-pill").evaluate("el => el.classList.contains('is-live')"))

    def test_real_midnight_on_home(self):
        page = self.page
        self.visit()
        expect(page.locator("#neon-hero")).to_be_visible()
        expect(page.locator("#neon-timer")).not_to_have_text("2027")

        page.evaluate("now = Date.parse('2027-01-01T05:00:00Z')")
        expect(page.locator("#neon-timer")).to_have_text("2027")
        expect(page.locator("#neon-timer")).to_have_class(re.compile(r"\bis-live\b"))
        expect(page.locator("#cd-digits")).to_have_text("2027")
        expect(page.locator("#countdown-pill")).to_have_class(re.compile(r"\bis-live\b"))
        expect(page.locator("#neon-hero")).to_be_hidden()

    def test_midnight_unlock_closes_open_drawer(self):
        page = self.page
        self.visit("#/espera")
        expect(page.locator("#btn-ignite-pre")).to_be_visible()
        page.click("#btn-world")
        expect(page.locator("#drawer-world")).to_be_visible()
        self.assertTrue(page.locator("#story-landing").evaluate("el => el.inert"))

        self.server_time = MIDNIGHT
        page.evaluate("now = Date.parse('2027-01-01T05:00:01Z')")
        expect(page.locator("#story-landing")).to_be_visible()
        expect(page.locator("#drawer-world")).to_be_hidden()
        expect(page.locator("#drawer-scrim")).to_be_hidden()
        self.assertFalse(page.locator("#story-landing").evaluate("el => el.inert"))
        expect(page.locator("#story-recipient")).to_have_text("Ana")
        page.click("#btn-read-letter")

    def test_desktop_wishes_ribbon_alignment(self):
        self.page.close()
        self.open_page(1366, 768, mobile=False)
        page = self.page
        self.wishes = ["Paz", "Viajar juntos", "Cumplir nuestras metas", "Celebrar cada logro"]
        self.visit("#/abierta")
        nodes = page.locator(".wish-node")
        expect(nodes).to_have_count(4)
        for i in range(4):
            nodes.nth(i).scroll_into_view_if_needed()
        expect(page.locator("#timeline-ribbon-svg")).to_be_visible()
        page.wait_for_function("""() => {
            const path = document.querySelector('#ribbon-core-path')?.getAttribute('d') || '';
            const items = Array.from(document.querySelectorAll('.wish-node'));
            return path.length > 0 && items.length === 4 && items.every(n => {
                if (!n.classList.contains('visible')) return false;
                const t = getComputedStyle(n).transform;
                return t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)';
            });
        }""")
        geometry = page.evaluate("""() => {
            const svg = document.querySelector('#timeline-ribbon-svg');
            const path = document.querySelector('#ribbon-core-path').getAttribute('d') || '';
            const svgRect = svg.getBoundingClientRect();
            const [, , vbW, vbH] = (svg.getAttribute('viewBox') || '0 0 1 1').split(/\\s+/).map(Number);
            const scaleX = svgRect.width / vbW;
            const scaleY = svgRect.height / vbH;
            const pts = [];
            const m = path.match(/M\\s*([-\\d.]+)\\s+([-\\d.]+)/);
            if (m) pts.push({ x: Number(m[1]) * scaleX, y: Number(m[2]) * scaleY });
            for (const c of path.matchAll(/C\\s*[-\\d.]+\\s+[-\\d.]+,\\s*[-\\d.]+\\s+[-\\d.]+,\\s*([-\\d.]+)\\s+([-\\d.]+)/g)) {
                pts.push({ x: Number(c[1]) * scaleX, y: Number(c[2]) * scaleY });
            }
            const nodes = Array.from(document.querySelectorAll('.wish-node')).map((node, i) => {
                const r = node.getBoundingClientRect();
                return {
                    y: r.top - svgRect.top + r.height / 2,
                    x: (i % 2 === 0 ? r.right : r.left) - svgRect.left,
                };
            });
            return { pts, nodes };
        }""")
        self.assertEqual(len(geometry["pts"]), 4)
        for i, (pt, node) in enumerate(zip(geometry["pts"], geometry["nodes"])):
            self.assertLessEqual(abs(pt["y"] - node["y"]), 2.0, f"node {i} y mismatch: {pt} vs {node}")
            self.assertLessEqual(abs(pt["x"] - node["x"]), 2.0, f"node {i} x mismatch: {pt} vs {node}")

    def test_desktop_locked_ignite_ticks_countdown(self):
        self.page.close()
        self.open_page(1366, 768, mobile=False)
        page = self.page
        self.visit("#/espera")
        expect(page.locator("#btn-ignite-pre")).to_be_visible()
        page.click("#btn-ignite-pre")
        expect(page.locator("#countdown-pill")).to_be_visible()
        digits = page.locator("#cd-digits")
        expect(digits).not_to_have_text("--:--:--")
        first = digits.text_content()
        page.evaluate("now += 2000")
        expect(digits).not_to_have_text(first)
        second = digits.text_content()
        self.assertNotEqual(second, "--:--:--")
        page.evaluate("now += 2000")
        expect(digits).not_to_have_text(second)
        expect(page.locator("#countdown-pill")).to_be_visible()

    def test_mobile_result_screen_canvas_pause(self):
        page = self.page
        self.visit()
        page.evaluate("""() => {
            const ctx = document.querySelector('#stage-canvas').getContext('2d');
            const draw = ctx.drawImage.bind(ctx);
            window.draws = 0;
            ctx.drawImage = (...args) => { window.draws++; return draw(...args); };
        }""")
        page.wait_for_function("window.draws > 0")
        page.click("#btn-customize")
        self.create("Ana")
        expect(page.locator("#btn-result-copy")).to_be_visible()
        page.evaluate("window.draws = 0")
        page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))))")
        self.assertEqual(page.evaluate("window.draws"), 0)
        page.keyboard.press("Escape")
        page.wait_for_function("window.draws > 0")


if __name__ == "__main__":
    unittest.main(verbosity=2)
