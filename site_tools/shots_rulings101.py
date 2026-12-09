# 第一百零一至一百二十回争议裁定截图：site_shots/data_rulings101_*.png
import json
from playwright.sync_api import sync_playwright
B = "http://localhost:8796/index.html"; O = "/workspace/sanguo-quanshu/site_shots/"
D = json.load(open('/workspace/sanguo-quanshu/site/data/sample.json'))
K = {(e['name'], e['type']): e for e in D['entities']}
P = lambda n: "#/person/" + K[(n, 'person')]['uni']
DS = lambda n: "#/dispute/" + K[(n, 'dispute')]['id']
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for mob in (False, True):
        ctx = b.new_context(viewport={"width": 390, "height": 844} if mob else {"width": 1920, "height": 1080}); pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(B + "#/"); pg.evaluate("localStorage.setItem('sg.theme','modern');localStorage.setItem('sg.research','0')")
        sfx = "390" if mob else "1920"
        for n, r in [("person_zhonghui", P("钟会")), ("person_wenyu", P("文俶（文鸯）")), ("dispute_taifu", DS("太傅府/太传府")),
                     ("dispute_simayan", DS("司马炎受禅后称“晋王”/“晋主”")), ("person_luKang", P("陆抗")), ("person_zhangyi", P("张翼"))]:
            if mob and n not in ("person_zhonghui", "person_wenyu", "dispute_taifu"): continue
            pg.goto(B + r); pg.reload(); pg.wait_for_timeout(700); pg.screenshot(path=f"{O}data_rulings101_{n}_{sfx}.png", full_page=True)
        if not mob:
            pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
            pg.screenshot(path=f"{O}data_rulings101_changelog_1920.png")
        ctx.close()
    b.close()
print(errs)
