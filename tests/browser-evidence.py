"""Offline Playwright checks. Run from the repository root after npm run build:web -- --pages."""
import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

base = "https://passcheck.example/"
fixtures = Path("tests/fixtures")
hearth = json.loads((fixtures / "hearth.json").read_text())
bundle = {
    "format": "passcheck-1", "network": "main",
    "subject": "https://dpp.bsvb.net/01/09522156492290/21/792B7797E3D8",
    "policy": json.loads((fixtures / "policy.json").read_text()),
    "records": [
        {"beef": base64.b64encode(bytes(o["beef"])).decode(), "outputIndex": o["outputIndex"]}
        for o in hearth["outputs"]
    ],
}


def run(engine):
    options = {"channel": os.environ["CHROME_CHANNEL"]} if engine.name == "chromium" and "CHROME_CHANNEL" in os.environ else {}
    browser = engine.launch(**options)
    page = browser.new_page(viewport={"width": 360, "height": 800})
    page.set_default_timeout(6000)
    errors, external = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def serve(route):
        url = route.request.url
        if not url.startswith(base):
            external.append(url)
            return route.abort()
        route.fulfill(path="dist/web/" + (url[len(base):] or "index.html"))

    def open_file(data):
        page.locator("#proof").set_input_files({
            "name": "proof.json", "mimeType": "application/json", "buffer": json.dumps(data).encode()
        })

    def tap(name):
        page.get_by_text(name, exact=True).first.click()

    page.route("**/*", serve)
    page.goto(base)
    page.click("#manual summary")
    page.click("#trial")
    tap("Try changing the evidence")
    tap("Change the frame material")
    assert "Change detected" in page.inner_text("#report")
    tap("Hide the transfer hold")
    assert "Missing record detected" in page.inner_text("#report")
    with page.expect_download() as save:
        tap("Save public proof")
    trial = json.loads(save.value.path().read_text())
    page.click("#again")
    open_file(trial)
    page.wait_for_selector("#report:not([hidden])")
    page.click("#again")
    trial["branch"]["transactions"].pop()
    open_file(trial)
    page.wait_for_selector("#error:not([hidden])")
    assert page.is_hidden("#report")
    open_file(bundle)
    page.wait_for_selector("#report:not([hidden])")
    tap("What was verified?")
    tap("Public fields · v3")
    assert "Hearth 10" in page.locator("#report dl").inner_text()
    tap("Restricted file · fingerprint only")
    page.locator("#report input[type=file]").first.set_input_files({
        "name": "mismatch.bin", "mimeType": "application/octet-stream", "buffer": b"mismatch"
    })
    page.get_by_text("File differs", exact=False).wait_for()
    tap("What was verified?")
    tap("Product journey")
    page.locator("#report summary").filter(has_text="v3 ·").first.click()
    page.get_by_label("Earlier comparison version").click()
    assert "Version 1 → 3" in page.inner_text("#report")
    page.locator("#report summary").filter(has_text="v1 ·").first.click()
    tap("Verify version 1")
    page.get_by_text("Later entries exist.", exact=False).wait_for()
    with page.expect_download() as save:
        tap("Download proof through this version")
    prefix = json.loads(save.value.path().read_text())
    assert len(prefix["records"]) == 1
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click("#again")
    open_file(prefix)
    page.wait_for_selector("#report:not([hidden])")
    assert "Hearth 10" in page.inner_text("#report")
    assert not errors and not external, (errors, external)
    print(engine.name, "passed")
    browser.close()


with sync_playwright() as pw:
    for engine in (pw.chromium, pw.webkit):
        run(engine)
