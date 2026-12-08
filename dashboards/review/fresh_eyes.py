"""Screenshot every card of the feature dashboards, for the fresh-eyes pass (PLAYBOOK step 3b).
Usage: python3 review/fresh_eyes.py 263 265 266 267  -> review/shots/<dashboard>/<nn>.png and index.json (card titles by file).
Signs in to Metabase with METABASE_USER_EMAIL and METABASE_PASSWORD from the environment. Read only: it only opens pages."""
import json, os, sys, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.environ.get("METABASE_URL", "https://metabase.rentok.com")
OUT = Path(__file__).parent / "shots"


def session() -> str:
    body = json.dumps({"username": os.environ["METABASE_USER_EMAIL"], "password": os.environ["METABASE_PASSWORD"]}).encode()
    req = urllib.request.Request(BASE + "/api/session", body, {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req))["id"]


def main(ids):
    sid = session()
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 1600, "height": 1000}, device_scale_factor=1)
        ctx.add_cookies([{"name": "metabase.SESSION", "value": sid, "url": BASE}])
        page = ctx.new_page()
        for did in ids:
            d = OUT / str(did)
            d.mkdir(parents=True, exist_ok=True)
            page.goto(f"{BASE}/dashboard/{did}", wait_until="load", timeout=180000); page.wait_for_selector("[data-testid='dashcard']", timeout=120000); page.wait_for_timeout(15000)
            cards = page.locator("[data-testid='dashcard']")
            index = []
            for i in range(cards.count()):
                c = cards.nth(i)
                c.scroll_into_view_if_needed()
                page.wait_for_timeout(400)
                try:
                    page.wait_for_load_state("networkidle", timeout=60000)
                except Exception:
                    pass
                text = (c.inner_text(timeout=5000) or "").strip().split("\n")[0][:120]
                f = d / f"{i:02d}.png"
                c.screenshot(path=str(f))
                index.append({"file": f.name, "first_line": text})
            (d / "index.json").write_text(json.dumps(index, indent=1))
            print(did, len(index), "cards")
        b.close()


if __name__ == "__main__":
    main(sys.argv[1:] or ["263", "265", "266", "267"])
