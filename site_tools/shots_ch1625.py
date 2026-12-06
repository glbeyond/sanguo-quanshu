# 录入第十六至二十五回后的截图（1920 宽，整页）：site_shots/data_ch1625_*.png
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
        ("event_yuanmen_sheji", "#/event/" + K["吕布辕门射戟"]["id"]),
        ("event_xiahoudun_danjing", "#/event/" + K["夏侯惇拔矢啖睛"]["id"]),
        ("event_baimenlou", "#/event/" + K["白门楼斩吕布"]["id"]),
        ("event_xutian", "#/event/" + K["许田打围"]["id"]),
        ("event_yidaizhao", "#/event/" + K["献帝赐衣带诏"]["id"]),
        ("event_zhujiu", "#/event/" + K["煮酒论英雄"]["id"]),
        ("event_guanyu_chezhou", "#/event/" + K["关羽斩车胄"]["id"]),
        ("event_niheng", "#/event/" + K["祢衡骂曹"]["id"]),
        ("event_jiping", "#/event/" + K["吉平下毒"]["id"]),
        ("event_tushan_sanshi", "#/event/" + K["关羽约三事降曹"]["id"]),
        ("event_baima", "#/event/" + K["白马之战"]["id"]),
        ("person_niheng", "#/person/" + K["祢衡"]["uni"]),
        ("person_lvbu", "#/person/" + K["吕布"]["uni"]),
        ("person_guanyu", "#/person/" + K["关羽"]["uni"]),
        ("person_chengong", "#/person/" + K["陈宫"]["uni"]),
        ("place_baimenlou", "#/place/" + K["白门楼"]["id"]),
        ("place_tushan_xiapi", "#/place/" + K["土山（下邳）"]["id"]),
        ("object_chitu", "#/object/" + K["赤兔马"]["id"]),
        ("object_yudai_yidaizhao", "#/object/" + K["玉带（衣带诏）"]["id"]),
        ("dispute_chitu", "#/dispute/" + K["“赤兔马”与“赤免马”"]["id"]),
        ("dispute_liuzhen", "#/dispute/" + K["刘贞封爵：“涿鹿亭侯”与“陆城亭侯”"]["id"]),
        ("dispute_cheji", "#/dispute/" + K["“车骑将军”：车胄与董承"]["id"]),
    ] + [("source_ch%d" % c, "#/source/" + K["《三国演义》第%s回" % n]["id"]) for c, n in
         [(16, "十六"), (17, "十七"), (18, "十八"), (19, "十九"), (20, "二十"), (21, "二十一"), (22, "二十二"), (23, "二十三"), (24, "二十四"), (25, "二十五")]]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch1625_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("source_ch25_research", "#/source/" + K["《三国演义》第二十五回"]["id"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch1625_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch1625_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
