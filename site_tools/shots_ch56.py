# 录入第五、六回后的截图（1920 宽，整页）：site_shots/data_ch56_*.png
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
        ("event_sanying", "#/event/" + K["三英战吕布"]["id"]),
        ("event_wenjiu", "#/event/" + K["关羽温酒斩华雄"]["id"]),
        ("event_taodong", "#/event/" + K["诸侯讨董卓"]["id"]),
        ("event_yuxi", "#/event/" + K["孙坚得传国玉玺"]["id"]),
        ("event_qiandu", "#/event/" + K["董卓迁都长安"]["id"]),
        ("person_huaxiong", "#/person/" + K["华雄"]["uni"]),
        ("person_sunjian", "#/person/" + K["孙坚"]["uni"]),
        ("place_hulaoguan", "#/place/" + K["虎牢关"]["id"]),
        ("place_sishuiguan", "#/place/" + K["汜水关"]["id"]),
        ("object_yuxi", "#/object/" + K["传国玉玺"]["id"]),
        ("dispute_pingyuan", "#/dispute/" + K["刘备的“平原县令”与“平原相”"]["id"]),
        ("source_ch5", "#/source/" + K["《三国演义》第五回"]["id"]),
        ("source_ch6", "#/source/" + K["《三国演义》第六回"]["id"]),
    ]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch56_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("source_ch6_research", "#/source/" + K["《三国演义》第六回"]["id"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch56_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch56_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
