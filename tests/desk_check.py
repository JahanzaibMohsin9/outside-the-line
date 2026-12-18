"""Verify both builds including file:// with all external requests blocked."""

import os
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
offline = (root / "release" / "Outside-the-Line.html").as_uri()
online = "http://127.0.0.1:8841/"
with sync_playwright() as w:
    browser = w.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
    for url in [offline, online]:
        for width, height in [(1440, 900), (1280, 720), (393, 852), (320, 670)]:
            page = browser.new_page(viewport=dict(width=width, height=height))
            page.set_default_timeout(3500)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))

            def block(route):
                if (
                    url == online
                    and route.request.url.startswith(online)
                    and route.request.method == "GET"
                ):
                    return route.continue_()
                errors.append(route.request.url[:100])
                route.abort()

            page.route("http**://**/*", block)
            page.goto(url, wait_until="networkidle")

            def click(name):
                page.get_by_role("button", name=name, exact=True).click()

            def close():
                click("Close")

            page.locator(".bubble").click()
            page.locator(".recordLink").click()
            page.locator(".sourcePaper").wait_for()
            assert page.locator(".deskDialog").evaluate(
                "e=>e.scrollWidth<=e.clientWidth"
            )
            assert page.locator(".inspector").evaluate(
                "e=>e.scrollWidth<=e.clientWidth"
            )
            assert "260 feet" in page.locator(".sourcePaper").inner_text()
            page.locator(".near summary").click()
            clause = page.locator(".near>div").filter(has_text="re-surveyed")
            clause.locator("button").click()
            click("Accept change")
            click("Undo")
            click("Accept change")
            page.locator(".decisionBar .take").click()
            click("Set aside")
            if width > 760:
                page.locator(".queue button").filter(
                    has_text="Hourly truck limit"
                ).click()
            else:
                page.get_by_label("Select finding").select_option("3")
            assert page.get_by_role("button", name="Accept change").is_disabled()
            page.locator(".alt").filter(has_text="p. 36").locator("button").click()
            click("Accept change")
            with page.expect_download() as output:
                click("Export review")
            body = output.value.path().read_text("utf8")
            for text in (
                "re-surveyed",
                "ROD:48 · reviewer",
                "reviewer selected ROD:36",
                "Set aside",
                "Pending",
                "Hudson Tea",
            ):
                assert text in body, text
            click("Compare all six trials")
            page.locator(".blindCards").wait_for()
            close()
            click("Savant audit")
            assert "3 reviewed" in page.locator(".inboxHead").inner_text()
            if url == online:
                click("New audit")
                assert "remote lot" in page.get_by_label("Handover text").input_value()
            close()
            page.goto(url + "#cross")
            cross = page.get_by_role("region", name="Cross-document challenge")
            cross.locator(".crossCase").wait_for()
            assert cross.locator("button.crossLine").count() == 4
            assert (
                cross.locator(".crossCase a")
                .first.get_attribute("href")
                .endswith("#page=176")
            )
            cross.locator("button.crossLine").nth(2).click()
            assert "public comment" in cross.inner_text()
            cross.locator(".stress > summary").click()
            trace = cross.locator(".trace")
            assert "12A · PDF 41" in trace.inner_text()
            assert "ROD · PDF 45" in trace.inner_text()
            click("Next quote")
            assert "ROD · PDF 47" in trace.inner_text()
            assert page.locator("dialog").evaluate("e=>e.scrollWidth<=e.clientWidth")
            cross.locator(".stress > summary").click()
            click("Truck cap")
            cross.locator("button.crossLine").first.click()
            assert "evidence incomplete" in cross.inner_text()
            assert "ambiguous" in cross.inner_text()
            page.get_by_label("Challenge draft").select_option("C2")
            assert "Supported after repair" in cross.inner_text()
            cross.locator(".crossQuote summary").first.click()
            assert "conducted interim remediation" in cross.inner_text()
            assert page.locator("dialog").evaluate("e=>e.scrollWidth<=e.clientWidth")
            with page.expect_download() as report:
                cross.locator("a.replayLink[download]").click()
            assert len(json.loads(report.value.path().read_text("utf8"))["runs"]) == 12
            close()
            page.locator(".impactLaunch").click()
            page.locator(".matrix").wait_for()
            assert page.locator(".heat").count() == 30
            assert "16th & Park" in page.locator(".diffText").inner_text()
            with page.expect_download() as shift:
                click("Export shift brief")
            brief = shift.value.path().read_text("utf8")
            assert "19th" in brief and "0 → 2" in brief and "ROD:37" in brief
            click("Printed table")
            assert page.locator(".printed em").count() == 2
            click("2 findings")
            assert "Which route" in page.locator(".impResult").inner_text()
            page.locator(".findingSwitch button").last.click()
            assert "lane groups" in page.locator(".impResult").inner_text()
            page.locator(".impTabs button").first.click()
            page.get_by_text("See a wrong-site result", exact=False).click()
            assert "Tonnelle" in page.locator(".impResult").inner_text()
            assert "Mismatch" in page.locator(".impStatus").inner_text()
            click("Compare the original symbols")
            assert page.locator(".printed em").count() == 1
            click("Pin selection")
            assert page.locator("dialog").evaluate("e=>e.scrollWidth<=e.clientWidth")
            click("Use route 1 on map")
            assert (
                page.get_by_role("button", name="Route 1", exact=True).get_attribute(
                    "aria-pressed"
                )
                == "true"
            )
            click("Callbacks")
            page.locator(".cbGrid").wait_for()
            assert page.locator(".cbGrid button").count() == 52
            assert "149/156" in page.locator(".callback").inner_text()
            assert "Comment noted." in page.locator(".cbCase").inner_text()
            click("Answer + opening")
            assert "129/156" in page.locator(".callback").inner_text()
            page.locator(".cbGrid button").nth(29).click()
            page.locator(".cbOpening summary").last.click()
            assert "local lookup" in page.locator(".cbCase").inner_text()
            click("Trial 3")
            click("Exact answer")
            page.locator("button.cbLine").last.click()
            assert "34/52" in page.locator(".cbBoard").inner_text()
            click("Next callback")
            assert "F31" in page.locator(".cbNum").inner_text()
            with page.expect_download() as note:
                click("Export callback note")
            text = note.value.path().read_text("utf8")
            assert "F31" in text and "Comment 115" in text and "#page=" in text
            assert page.locator("dialog").evaluate("e=>e.scrollWidth<=e.clientWidth")
            close()
            assert not errors, errors
            page.close()
            print("local" if url == online else "offline", width, "OK")
    browser.close()
