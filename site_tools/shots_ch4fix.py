# 第四回地名与人物修订的截图（1920 宽，整页）：site_shots/data_ch4fix_*.png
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
        ("person_dongtaihou", "#/person/" + K["董太后"]["uni"]),
        ("place_yangcheng_ch2", "#/place/" + K["阳城（第二回）"]["id"]),
        ("place_yangcheng_ch4", "#/place/" + K["阳城（第四回）"]["id"]),
        ("place_peiguo", "#/place/" + K["沛国"]["id"]),
        ("place_qiaojun", "#/place/" + K["谯郡"]["id"]),
        ("place_qiaoxian", "#/place/" + K["谯县"]["id"]),
        ("home", "#/"),
    ]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch4fix_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("home_research", "#/"),
                 ("place_yangcheng_ch4_research", "#/place/" + K["阳城（第四回）"]["id"]),
                 ("person_dongtaihou_research", "#/person/" + K["董太后"]["uni"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch4fix_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    ctx.close(); b.close()
print(errs)
