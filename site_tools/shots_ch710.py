# 录入第七至十回后的截图（1920 宽，整页）：site_shots/data_ch710_*.png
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
        ("event_fengyiting", "#/event/" + K["凤仪亭事件"]["id"]),
        ("event_zhudongzhuo", "#/event/" + K["诛董卓"]["id"]),
        ("event_panhe", "#/event/" + K["磐河之战"]["id"]),
        ("event_xiangyang", "#/event/" + K["襄阳之围"]["id"]),
        ("event_changan", "#/event/" + K["李傕郭汜犯长安"]["id"]),
        ("event_xuzhou", "#/event/" + K["曹操兴兵伐徐州"]["id"]),
        ("person_zhaoyun", "#/person/" + K["赵云"]["uni"]),
        ("person_diaochan", "#/person/" + K["貂蝉"]["uni"]),
        ("person_dongzhuo", "#/person/" + K["董卓"]["uni"]),
        ("place_xiangfu_changan", "#/place/" + K["相府（长安）"]["id"]),
        ("place_qingsuomen9", "#/place/" + K["青琐门（第九回）"]["id"]),
        ("object_tieji", "#/object/" + K["铁戟（典韦）"]["id"]),
        ("dispute_huangwan", "#/dispute/" + K["“司隶校尉黄琬”是否即第六回的太尉黄琬"]["id"]),
        ("dispute_taoqian", "#/dispute/" + K["陶谦的称谓：“徐州刺史”与“太守”"]["id"]),
        ("source_ch7", "#/source/" + K["《三国演义》第七回"]["id"]),
        ("source_ch8", "#/source/" + K["《三国演义》第八回"]["id"]),
        ("source_ch9", "#/source/" + K["《三国演义》第九回"]["id"]),
        ("source_ch10", "#/source/" + K["《三国演义》第十回"]["id"]),
    ]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch710_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("source_ch10_research", "#/source/" + K["《三国演义》第十回"]["id"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch710_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch710_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
