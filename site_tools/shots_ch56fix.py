# 第五、六回地名与称谓修订截图（1920 宽，整页）：site_shots/data_ch56fix_*.png
import json
from playwright.sync_api import sync_playwright
B = "http://localhost:8765/index.html"; O = "/workspace/sanguo-quanshu/site_shots/"
D = json.load(open('/workspace/sanguo-quanshu/site/data/sample.json'))
K = {e['name']: e for e in D['entities']}
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1920, "height": 1080}); pg = ctx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(B + "#/"); pg.evaluate("localStorage.setItem('sg.theme','modern');localStorage.setItem('sg.research','0')")
    shots = [
        ("place_pingyuanxian", "#/place/" + K["平原县"]["id"]),
        ("place_pingyuanguo", "#/place/" + K["平原国"]["id"]),
        ("dispute_hanfu", "#/dispute/" + K["韩馥的称谓：“冀州刺史”与“太守”"]["id"]),
        ("dispute_liudai", "#/dispute/" + K["刘岱的称谓：“兖州刺史”与“兖州太守”"]["id"]),
        ("office_pingyuanling", "#/office/" + K["平原县令"]["id"]),
        ("office_pingyuanxiang", "#/office/" + K["平原相"]["id"]),
        ("home", "#/"),
    ]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch56fix_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [
        ("place_pingyuanxian_research", "#/place/" + K["平原县"]["id"]),
        ("place_pingyuanguo_research", "#/place/" + K["平原国"]["id"]),
        ("dispute_hanfu_research", "#/dispute/" + K["韩馥的称谓：“冀州刺史”与“太守”"]["id"]),
    ]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch56fix_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch56fix_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
