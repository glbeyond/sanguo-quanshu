# 第八十一至一百回数据更新截图：site_shots/data_ch81100_*.png
import json
from playwright.sync_api import sync_playwright
B = "http://localhost:8796/index.html"; O = "/workspace/sanguo-quanshu/site_shots/"
D = json.load(open('/workspace/sanguo-quanshu/site/data/sample.json'))
K = {e['name']: e for e in D['entities']}
src100 = [c['src'] for c in D['meta']['chapters'] if c['ch'] == 100][0]
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for mob in (False, True):
        ctx = b.new_context(viewport={"width": 390, "height": 844} if mob else {"width": 1920, "height": 1080}); pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(B + "#/"); pg.evaluate("localStorage.setItem('sg.theme','modern');localStorage.setItem('sg.research','0')")
        sfx = "390" if mob else "1920"
        for n, r in [("home", "#/"), ("person_jiangwei", "#/person/" + K["姜维"]["uni"]), ("person_menghuo", "#/person/" + K["孟获"]["uni"]),
                     ("force_xiqiang", "#/force/" + K["西羌"]["id"]), ("source_index", "#/category/source"), ("source_ch100", "#/source/" + src100),
                     ("event_doudzhen", "#/event/" + K["武侯斗阵辱仲达"]["id"]), ("dispute_lelin", "#/dispute/" + K["乐𬘭/乐琳"]["id"])]:
            if mob and n not in ("home", "person_jiangwei", "source_index"): continue
            pg.goto(B + r); pg.reload(); pg.wait_for_timeout(700); pg.screenshot(path=f"{O}data_ch81100_{n}_{sfx}.png", full_page=(n in ("home", "person_jiangwei") or mob))
        if not mob:
            pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
            pg.screenshot(path=f"{O}data_ch81100_changelog_1920.png")
        ctx.close()
    b.close()
print(errs)
