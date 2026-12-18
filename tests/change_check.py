"""Exercise the actual packed app offline with no dependency on Savant."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / "release/Outside-the-Line.html").as_uri()
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    for width in [1366, 768, 390, 320]:
        page = browser.new_page(viewport={"width": width, "height": 960})
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url + "#change")
        page.locator(".chSummary").wait_for()
        assert page.locator(".chItems button").count() == 16
        assert page.locator(".chTrace a").count() == 3
        assert page.locator(".chPair svg").count() == 2
        assert "16th & Park" in page.locator(".chPair svg").last.get_attribute(
            "aria-label"
        )
        page.get_by_text("6:30–7:30 AM", exact=True).first.click()
        assert "19th & Park drops" in page.locator(".chShift p").inner_text()
        page.get_by_text("5–6 PM", exact=True).first.click()
        assert page.locator(".chRoute b").all_text_contents() == ["0", "0"]
        page.locator(".chItems button").nth(3).click()
        page.get_by_text("Inspect the withheld PDF symbols").click()
        assert page.locator(".chProof .printed img").count() == 2
        assert page.locator(".chProof .printed em").count() == 4
        page.get_by_text("Inspect the withheld PDF symbols").click()
        page.locator(".chTrace button").nth(1).click()
        assert "passage 36" in page.locator(".chProof").inner_text().lower()
        page.get_by_text("Compare readers", exact=True).click()
        assert page.locator(".chRank button").count() == 10
        page.locator(".chRank button").first.click()
        page.locator(".chSelect button").last.click()
        assert page.locator(".chSelect select").input_value() == "full"
        page.get_by_text("Which readers found this item?").click()
        assert page.locator(".chByItem button").count() == 30
        page.locator(".chByItem button").nth(23).click()
        assert page.locator(".chSelect select").input_value() == "specialist"
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        assert page.locator("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth")
        with page.expect_download() as receipt:
            page.get_by_text("Export brief", exact=True).click()
        text = receipt.value.path().read_text(encoding="utf8")
        assert "Three specialists / trial 3" in text and "#page=98" in text
        assert text.count("[MATCH]") + text.count("[CHECK]") == 16
        page.get_by_label("Close", exact=True).click()
        page.get_by_role("button", name="Change test", exact=True).click()
        page.locator(".chSummary").wait_for()
        assert not errors, errors
        page.close()
        print(width, "ok")
    browser.close()
