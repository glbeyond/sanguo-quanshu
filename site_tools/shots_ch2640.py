# 录入第二十六至四十回后的截图（1920 宽，整页）：site_shots/data_ch2640_*.png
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
        ("event_guayin_fengjin", "#/event/" + K["关羽挂印封金"]["id"]),
        ("event_qianli_danqi", "#/event/" + K["千里走单骑"]["id"]),
        ("event_guocheng_juyi", "#/event/" + K["古城聚义"]["id"]),
        ("event_sunce_yuji", "#/event/" + K["孙策斩于吉"]["id"]),
        ("event_guandu", "#/event/" + K["官渡之战"]["id"]),
        ("event_wuchao", "#/event/" + K["乌巢之战"]["id"]),
        ("event_bailangshan", "#/event/" + K["白狼山之战"]["id"]),
        ("event_xiangyang_hui", "#/event/" + K["襄阳之会"]["id"]),
        ("event_sangu", "#/event/" + K["三顾草庐"]["id"]),
        ("event_bowangpo", "#/event/" + K["博望坡之战"]["id"]),
        ("event_huoshao_xinye", "#/event/" + K["火烧新野"]["id"]),
        ("person_xushu", "#/person/" + K["徐庶"]["uni"]),
        ("person_zhugeliang", "#/person/" + K["诸葛亮"]["uni"]),
        ("person_mizhu", "#/person/" + K["麋竺"]["uni"]),
        ("person_ganning", "#/person/" + K["甘宁"]["uni"]),
        ("place_wolonggang", "#/place/" + K["卧龙冈"]["id"]),
        ("place_bolin_dukou", "#/place/" + K["博陵渡口"]["id"]),
        ("object_dilu", "#/object/" + K["的卢"]["id"]),
        ("lore_longzhong", "#/lore/" + K["隆中决策"]["id"]),
        ("dispute_hukou", "#/dispute/" + K["“壶口关”与“壶关城”"]["id"]),
        ("dispute_yiji", "#/dispute/" + K["“伊藉”与“伊籍”"]["id"]),
        ("dispute_taizhong", "#/dispute/" + K["“大中大夫”与“太中大夫”"]["id"]),
        ("dispute_fuying", "#/dispute/" + K["“傅婴”与“孙、传二将”"]["id"]),
    ] + [("source_ch%d" % c, "#/source/" + K["《三国演义》第%s回" % n]["id"]) for c, n in
         [(26, "二十六"), (27, "二十七"), (28, "二十八"), (29, "二十九"), (30, "三十"), (31, "三十一"), (32, "三十二"), (33, "三十三"), (34, "三十四"), (35, "三十五"), (36, "三十六"), (37, "三十七"), (38, "三十八"), (39, "三十九"), (40, "四十")]]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch2640_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("source_ch40_research", "#/source/" + K["《三国演义》第四十回"]["id"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch2640_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch2640_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
