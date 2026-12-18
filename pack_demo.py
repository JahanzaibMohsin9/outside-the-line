"""Produce a standalone demo from an allowlist of built public assets. No server or key."""

import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"


def inline(file):
    mime = {
        ".woff2": "font/woff2",
        ".woff": "font/woff",
        ".json": "application/json",
        ".svg": "image/svg+xml",
    }[file.suffix]
    return f"data:{mime};base64," + base64.b64encode(file.read_bytes()).decode("ascii")


def build():
    html = (DIST / "index.html").read_text("utf8")
    (js,) = (DIST / "assets").glob("index-*.js")
    (css,) = (DIST / "assets").glob("index-*.css")
    styles = re.sub(
        r'url\(["\']?/assets/([\w.-]+)["\']?\)',
        lambda m: "url(" + inline(DIST / "assets" / m[1]) + ")",
        css.read_text("utf8"),
    )
    bundle = {
        name: inline(DIST / name)
        for name in (
            "blind.json",
            "replay.json",
            "context.json",
            "cross.json",
            "atlas.json",
            "stress.json",
            "inbox.json",
            "change.json",
            "mark.svg",
            "hoboken.svg",
        )
    }
    html = html.replace("/mark.svg", bundle["mark.svg"])
    html = re.sub(
        r'<link rel="stylesheet"[^>]*>', lambda _: "<style>" + styles + "</style>", html
    )
    code = js.read_text("utf8").replace("</script", r"<\/script")
    html = re.sub(
        r'<script type="module".*?</script>',
        lambda _: (
            '<script type="module">window.__demo='
            + json.dumps(bundle)
            + ";\n"
            + code
            + "\n</script>"
        ),
        html,
    )
    if "/assets/" in styles or "window.__demo=" not in html:
        raise ValueError("Check unresolved assets")
    # Keep the runtime and font notices with the single-file distribution.
    notices = []
    for module in (
        "react",
        "react-dom",
        "scheduler",
        "lucide-react",
        "@fontsource-variable/inter",
        "@fontsource/ibm-plex-mono",
    ):
        license_text = (ROOT / "node_modules" / module / "LICENSE").read_text("utf8")
        notices.append(module + "\n" + license_text)
    from html import escape

    html = html.replace(
        "</body>",
        '<template id="third-party-notices">'
        + escape("\n\n".join(notices))
        + "</template></body>",
    )
    out = ROOT / "release" / "Outside-the-Line.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, "utf8")
    print(out.name, out.stat().st_size, "bytes")


if __name__ == "__main__":
    build()
