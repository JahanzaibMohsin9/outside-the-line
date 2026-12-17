"""Run against npm start. Does not contact SubQ."""

import csv
import json
import os

from playwright.sync_api import sync_playwright

with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    errors = []

    def check(width, height):
        page = browser.new_page(viewport=dict(width=width, height=height))
        page.set_default_timeout(5000)
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto("http://127.0.0.1:8841", wait_until="networkidle")
        assert page.evaluate("document.documentElement.scrollWidth") <= width
        assert page.locator(".count").inner_text() == "1 to resolve"

        def click(text):
            page.get_by_text(text, exact=True).first.click()

        def close():
            page.get_by_label("Close", exact=True).click()

        click("Route 3")
        assert page.locator(".count").inner_text() == "2 to resolve"
        page.locator(".bubble").click()
        assert len(page.locator("dialog a.doc").all()) == 3
        click("Add to checklist")
        assert page.locator(".count").inner_text() == "1 to resolve"
        page.locator(".row.Missing").click()
        click("Add to checklist")
        assert page.locator(".count").inner_text() == "All included"
        click("Route 1")
        assert page.locator(".row.Inactive").count() == 2
        click("Check the current map draft")
        assert "high-visibility" not in page.locator("textarea").input_value()
        close()
        if page.get_by_text("Replay Savant results", exact=True).count():
            click("Replay Savant results")
            assert page.locator(".caseStrip button").count() == 16
            page.get_by_label("Next result").click()
            if page.get_by_text("6 linked checks").count():
                click("6 linked checks")
                assert page.locator(".caseStrip button").count() == 6
                pair = page.get_by_role("region", name="Evidence check")
                assert pair.locator("a").count() == 2
                assert (
                    pair.locator("a").first.get_attribute("href").endswith("#page=176")
                )
                assert pair.locator("a").last.get_attribute("href").endswith("#page=21")
                assert pair.inner_text().count("Text supplied") == 2
                page.locator(".trialGrid button").first.click()
                assert pair.inner_text().count("Absent from request") == 2
                page.locator(".trialGrid button").nth(1).click()
                page.locator(".caseStrip button").nth(1).click()
                assert "Map supplied" in pair.inner_text()
                assert page.evaluate("document.documentElement.scrollWidth") <= width
            click("Blind discovery")
            blind = page.get_by_role("region", name="Blind discovery")
            blind.locator(".blindCards").wait_for()
            assert blind.locator(".blindRow").count() == 10
            assert blind.locator(".blindCards section").count() == 2
            click("Read the handover Savant received")
            assert "designated remote lot" in blind.inner_text()
            page.get_by_label("Discovery trial").select_option("3")
            blind.locator(".blindRow summary").nth(3).click()
            row = blind.locator(".blindRow").nth(3)
            assert "Draft E" in row.inner_text()
            assert "Hudson Tea" in row.locator(".refExcerpt").inner_text()
            assert row.locator("a").first.get_attribute("href").endswith("#page=48")
            assert page.locator("dialog").evaluate(
                "el => el.scrollWidth <= el.clientWidth"
            )
            with page.expect_download() as artifact:
                click("Download discovery results and protocol")
            assert len(json.loads(artifact.value.path().read_text("utf8"))["runs"]) == 6
            close()
        click("Route 3")
        with page.expect_download() as result:
            page.locator(".export").click()
        with result.value.path().open(encoding="utf-8-sig", newline="") as f:
            rows = list(csv.reader(f))
        assert len(rows) == 5 and all(r[1] == "Included" for r in rows[2:])
        click("Reset")
        page.locator("#radius").fill("260")
        assert page.locator(".row.Review").count() == 1
        page.get_by_title("Zoom in").click()
        page.get_by_title("Fit to site").click()
        page.get_by_title("Map layers").click()
        page.locator(".layers input").nth(2).uncheck()
        assert page.locator(".bubble").count() == 0
        page.get_by_title("Map layers").click()
        click("Sources")
        assert page.locator("dialog .doc").count() == 5
        close()
        click("Benchmark")
        with page.expect_download() as output:
            click("Download fictional archive")
        assert (
            len(json.loads(output.value.path().read_text())["registers"]["index"])
            == 1440
        )
        click("16 case comparison")
        page.get_by_label("Next case").click()
        assert "Case 2 of 16" in page.locator("dialog").inner_text()
        close()
        click("Check the current map draft")
        assert "260 feet" in page.locator("textarea").input_value()
        page.locator("textarea").fill("A new scenario")
        close()
        page.goto("http://127.0.0.1:8841/#blind", wait_until="networkidle")
        page.locator("dialog .blindCards").wait_for()
        close()
        page.close()
        print(width, height, "passed")

    for size in [(1440, 900), (1280, 720), (393, 852)]:
        check(*size)
    assert not errors, errors
    browser.close()
