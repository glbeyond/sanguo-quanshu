# 录入第十一至十五回后的截图（1920 宽，整页）：site_shots/data_ch1115_*.png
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
        ("event_taishici_sunce", "#/event/" + K["太史慈酣斗小霸王"]["id"]),
        ("event_yijia_xudu", "#/event/" + K["移驾许都"]["id"]),
        ("event_beihai", "#/event/" + K["北海之围"]["id"]),
        ("event_puyang_fu", "#/event/" + K["濮阳城中伏"]["id"]),
        ("event_jueci_xianggong", "#/event/" + K["李傕郭汜相攻"]["id"]),
        ("event_xiandi_donggui", "#/event/" + K["献帝东归"]["id"]),
        ("event_lvbu_xuzhou", "#/event/" + K["吕布袭徐州"]["id"]),
        ("event_sunce_jiangdong", "#/event/" + K["孙策平江东"]["id"]),
        ("person_xuchu", "#/person/" + K["许褚"]["uni"]),
        ("person_taishici", "#/person/" + K["太史慈"]["uni"]),
        ("person_sunce", "#/person/" + K["孙策"]["uni"]),
        ("place_xudu", "#/place/" + K["许都"]["id"]),
        ("place_linglingcheng", "#/place/" + K["零陵城"]["id"]),
        ("object_duanji", "#/object/" + K["短戟（太史慈）"]["id"]),
        ("dispute_yangbiao", "#/dispute/" + K["杨彪的官称：“太尉”与“侍中”"]["id"]),
        ("dispute_wujing", "#/dispute/" + K["“吴璟”与“吴景”"]["id"]),
        ("source_ch11", "#/source/" + K["《三国演义》第十一回"]["id"]),
        ("source_ch12", "#/source/" + K["《三国演义》第十二回"]["id"]),
        ("source_ch13", "#/source/" + K["《三国演义》第十三回"]["id"]),
        ("source_ch14", "#/source/" + K["《三国演义》第十四回"]["id"]),
        ("source_ch15", "#/source/" + K["《三国演义》第十五回"]["id"]),
    ]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch1115_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("source_ch15_research", "#/source/" + K["《三国演义》第十五回"]["id"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch1115_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch1115_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
