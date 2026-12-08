# 归属 / 势力修补后的截图（1920 宽）：site_shots/data_affil_*.png
import json
from playwright.sync_api import sync_playwright
B = "http://localhost:8797/index.html"; O = "/workspace/sanguo-quanshu/site_shots/"
D = json.load(open('/workspace/sanguo-quanshu/site/data/sample.json'))
K = {e['name']: e for e in D['entities']}
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1920, "height": 1080}); pg = ctx.new_page()
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.goto(B + "#/"); pg.evaluate("localStorage.setItem('sg.theme','modern');localStorage.setItem('sg.research','0')")
    # 人物索引：归属一列（首屏）
    pg.goto(B + "#/category/person"); pg.reload(); pg.wait_for_timeout(800)
    pg.screenshot(path=f"{O}data_affil_person_index_1920.png")
    for n, r in [
        ("force_caocao", "#/force/" + K["曹操集团"]["id"]),
        ("force_dongwu", "#/force/" + K["东吴"]["id"]),
        ("person_liubei", "#/person/" + K["刘备"]["uni"]),
        ("person_pangde", "#/person/" + K["庞德"]["uni"]),
        ("home", "#/"),
    ]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(500); pg.screenshot(path=f"{O}data_affil_{n}_1920.png", full_page=(n != "force_caocao"))
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_affil_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
