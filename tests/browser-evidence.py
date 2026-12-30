"""Offline Playwright checks. Run from the repository root after npm run build:web -- --pages."""
import base64
import copy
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
    errors, external, lookups = [], [], []
    allow_lookup = False
    page.on("pageerror", lambda e: errors.append(str(e)))

    def serve(route):
        url = route.request.url
        if allow_lookup and url.startswith("https://dpp-overlay.bsvb.net/"):
            cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "GET, POST"}
            if route.request.method == "OPTIONS":
                return route.fulfill(status=204, headers=cors)
            if url.endswith("/lookup"):
                lookups.append(route.request.post_data_json)
                # A server returning a shorter history must be rejected before external observations.
                return route.fulfill(json={"outputs": [{"beef": list(base64.b64decode(row["beef"])), "outputIndex": row["outputIndex"]} for row in prefix["records"]]}, headers=cors)
            if url.endswith("/publisher-policy"):
                return route.fulfill(json=bundle["policy"], headers=cors)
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
    assert "Checks incomplete" not in page.inner_text("#report")
    assert "File checked on this device" in page.inner_text("#report")
    help_button = page.get_by_role("button", name="Explain this result")
    help_button.click()
    assert page.get_by_role("dialog").is_visible()
    page.keyboard.press("Escape")
    assert not page.get_by_role("dialog").is_visible()
    assert help_button.evaluate("node => node === document.activeElement")
    tap("Inside the file · Version 3")
    tap("What was verified?")
    tap("Product information · 2 missing")
    assert "Missing" in page.locator("li").filter(has_text="Repair instructions").inner_text()
    tap("Public fields · v3")
    assert "Hearth 10" in page.locator("#report dl").inner_text()
    tap("Restricted file · fingerprint only")
    page.locator("#report input[type=file]").first.set_input_files({
        "name": "mismatch.bin", "mimeType": "application/octet-stream", "buffer": b"mismatch"
    })
    page.get_by_text("File differs", exact=False).wait_for()
    tap("What was verified?")
    tap("Product claims")
    search = page.get_by_label("Find a claim")
    search.fill("manufacturer")
    page.locator("#report summary").filter(has_text="Manufacturer · Version").first.click()
    page.get_by_text("Technical details",exact=True).first.click()
    page.get_by_text("Signed with this key", exact=True).first.wait_for()
    tap("Product claims")
    tap("Product journey")
    timeline = page.get_by_role("slider", name="View passport version")
    timeline.press("Home")
    assert timeline.get_attribute("aria-valuetext") == "Version 1 of 3"
    timeline.press("ArrowRight")
    assert timeline.get_attribute("aria-valuetext") == "Version 2 of 3"
    page.locator("#report summary").filter(has_text="v3 ·").first.click()
    page.get_by_label("Earlier comparison version").click()
    assert "Version 1 → 3" in page.inner_text("#report")
    page.locator("#report summary").filter(has_text="v1 ·").first.click()
    tap("Verify version 1")
    page.get_by_text("There are newer entries.", exact=False).wait_for()
    with page.expect_download() as save:
        tap("Download proof through this version")
    prefix = json.loads(save.value.path().read_text())
    assert len(prefix["records"]) == 1
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click("#again")
    open_file(prefix)
    page.wait_for_selector("#report:not([hidden])")
    assert "Hearth 10" in page.inner_text("#report")
    assert "History checks passed" not in page.inner_text("#report")
    page.click("#again")
    altered = copy.deepcopy(bundle)
    altered["records"][0]["outputIndex"] += 1
    for invalid in [altered, {**bundle, "subject": bundle["subject"]+"X"},
                    {**bundle, "report": {"status": "pass"}}, {**bundle, "records": []},
                    {**bundle, "format": "passcheck-999"}]:
        open_file(invalid)
        page.wait_for_selector("#error:not([hidden])")
        assert page.is_hidden("#report")
        assert page.is_hidden("#start")
        assert page.get_by_role("button", name="Choose another file").is_visible()
    open_file(bundle)
    tap("Compare with product")
    field = page.get_by_label("Paste the product QR link")
    field.fill(bundle["subject"][:-1]+"9")
    tap("Compare codes")
    page.get_by_text("The codes don’t match.", exact=False).wait_for()
    assert "History checks passed" not in page.inner_text("#report")
    assert not field.is_visible()
    tap("Compare with product")
    field.fill(bundle["subject"])
    tap("Compare codes")
    page.get_by_text("The codes match.", exact=False).wait_for()
    assert not external and not lookups
    allow_lookup = True
    tap("Check for updates")
    page.get_by_text("The records don’t match", exact=False).wait_for()
    assert "Try again when you’re online" not in page.inner_text("#report")
    assert "The codes match." in page.inner_text("#report")
    assert lookups == [{"service": "ls_dpp", "query": {"passportId": bundle["subject"]}}]
    assert "History checks passed" not in page.inner_text("#report")
    assert not errors and not external, (errors, external)
    page.goto(base+"embed.html")
    widget=page.locator("passcheck-verifier")
    widget.get_by_text("Check passport", exact=True).wait_for()
    calls=len(lookups)
    widget.locator('input[type="file"]').set_input_files("docs/proofs/valid.json")
    widget.get_by_text("File checked on this device").wait_for()
    widget.get_by_text("Product journey").click()
    widget.get_by_role("slider").press("Home")
    assert widget.get_by_role("slider").get_attribute("aria-valuetext") == "Version 1 of 3"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    widget.get_by_label("Passport link").fill("invalid")
    assert not widget.get_by_text("File checked on this device").is_visible()
    widget.get_by_text("Check passport", exact=True).click()
    widget.get_by_role("status").filter(has_text="link").wait_for()
    assert len(lookups)==calls and not errors and not external, (errors,external)
    print(engine.name, "passed")
    browser.close()


with sync_playwright() as pw:
    for engine in (pw.chromium, pw.webkit):
        run(engine)
