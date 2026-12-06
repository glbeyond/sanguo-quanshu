# 第三回数据更新的截图（1920 宽，整页）：site_shots/data_ch3_*.png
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
    for n, r in [("person_dongzhuo", "#/person/" + K["董卓"]["uni"]), ("event_wenmingyuan", "#/event/" + K["温明园议废立"]["id"]),
                 ("event_lvbu_dingyuan", "#/event/" + K["吕布杀丁原投董卓"]["id"]), ("event_list", "#/category/event"), ("home", "#/")]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch3_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("home_research", "#/"), ("source_ch3_research", "#/source/SRC-YY03-0001")]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch3_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    ctx.close(); b.close()
print(errs)
