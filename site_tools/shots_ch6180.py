# 录入第六十一至八十回后的截图（1920 宽，整页）：site_shots/data_ch6180_*.png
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
    shots = [
        ("home", "#/"),
        ("person_guanlu", "#/person/" + K["管辂"]["uni"]),
        ("person_wushi", "#/person/" + K["吴氏（刘备王妃）"]["uni"]),
        ("person_guanyu", "#/person/" + K["关羽"]["uni"]),
        ("event_dingjunshan", "#/event/" + K["定军山之战"]["id"]),
        ("event_shuiyan_qijun", "#/event/" + K["水淹七军"]["id"]),
        ("event_baiyi_dujiang", "#/event/" + K["白衣渡江"]["id"]),
        ("event_caopi_cuanhan", "#/event/" + K["曹丕篡汉"]["id"]),
        ("event_liubei_jidiwei", "#/event/" + K["刘备即帝位"]["id"]),
        ("place_maicheng", "#/place/" + K["麦城"]["id"]),
        ("dispute_jinyi", "#/dispute/" + K["“金袆”与“金祎”写法不一"]["id"]),
        ("dispute_xiandi_xialuo", "#/dispute/" + K["献帝下落：封山阳公与“已遇害”之说"]["id"]),
        ("dispute_qiaozhou", "#/dispute/" + K["谯周官称：“光禄大夫”与“司业”"]["id"]),
        ("source_ch80", "#/source/" + K["《三国演义》第八十回"]["id"]),
        ("source_index", "#/category/source"),
    ]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch6180_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("source_ch80_research", "#/source/" + K["《三国演义》第八十回"]["id"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch6180_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch6180_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
