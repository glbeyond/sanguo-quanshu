# 第二十六至四十回上线后的订正截图（1920 宽，整页）：site_shots/data_ch2640fix_*.png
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
        ("home", "#/"),
        ("person_xushu", "#/person/" + K["徐庶"]["uni"]),
        ("person_caocao", "#/person/" + K["曹操"]["uni"]),
        ("event_shuijing", "#/event/" + K["刘备遇司马徽"]["id"]),
        ("source_ch14", "#/source/" + K["《三国演义》第十四回"]["id"]),
        ("source_ch35", "#/source/" + K["《三国演义》第三十五回"]["id"]),
        ("source_ch36", "#/source/" + K["《三国演义》第三十六回"]["id"]),
        ("source_ch39", "#/source/" + K["《三国演义》第三十九回"]["id"]),
        ("dispute_list", "#/category/dispute"),
    ]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch2640fix_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("source_ch39_research", "#/source/" + K["《三国演义》第三十九回"]["id"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch2640fix_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch2640fix_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
