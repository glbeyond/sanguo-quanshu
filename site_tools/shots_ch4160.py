# 录入第四十一至六十回后的截图（1920 宽，整页）：site_shots/data_ch4160_*.png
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
        ("event_zhaoyun_jiuzhu", "#/event/" + K["赵云单骑救主"]["id"]),
        ("event_changban_qiao", "#/event/" + K["张飞大闹长阪桥"]["id"]),
        ("event_shezhan_qunru", "#/event/" + K["舌战群儒"]["id"]),
        ("event_qunyinghui", "#/event/" + K["群英会"]["id"]),
        ("event_caochuan_jiejian", "#/event/" + K["草船借箭"]["id"]),
        ("event_chibi", "#/event/" + K["赤壁之战"]["id"]),
        ("event_huarong_shicao", "#/event/" + K["关羽义释曹操"]["id"]),
        ("event_liubei_zhaoqin", "#/event/" + K["刘备招亲"]["id"]),
        ("event_sanqi_zhouyu", "#/event/" + K["孔明三气周瑜"]["id"]),
        ("event_machao_xingbing", "#/event/" + K["马超兴兵"]["id"]),
        ("event_gexu_qipao", "#/event/" + K["曹操割须弃袍"]["id"]),
        ("event_liubei_ruchuan", "#/event/" + K["刘备入川"]["id"]),
        ("person_zhouyu", "#/person/" + K["周瑜"]["uni"]),
        ("person_pangtong", "#/person/" + K["庞统"]["uni"]),
        ("person_machao", "#/person/" + K["马超"]["uni"]),
        ("person_zhangsong", "#/person/" + K["张松"]["uni"]),
        ("person_sunfuren", "#/person/" + K["孙夫人"]["uni"]),
        ("place_jingzhoucheng", "#/place/" + K["荆州城"]["id"]),
        ("place_tongguan", "#/place/" + K["潼关"]["id"]),
        ("object_jinnang", "#/object/" + K["锦囊（孔明三计）"]["id"]),
        ("lore_mengde_xinshu", "#/lore/" + K["孟德新书"]["id"]),
        ("dispute_shuijun_duodu", "#/dispute/" + K["蔡瑁、张允水军职名：“水军大都督”“水军副都督”与“水军都督”"]["id"]),
        ("dispute_caizhong", "#/dispute/" + K["蔡中、蔡和与蔡瑁之关系：“族弟”与“之弟”"]["id"]),
        ("dispute_hefei", "#/dispute/" + K["“合淝”与“合肥”写法不一"]["id"]),
        ("dispute_dianjun", "#/dispute/" + K["曹操早年校尉之职：“典军校尉”与“点军校尉”"]["id"]),
    ] + [("source_ch%d" % c, "#/source/" + K["《三国演义》第%s回" % n]["id"]) for c, n in
         [(41, "四十一"), (42, "四十二"), (43, "四十三"), (44, "四十四"), (45, "四十五"), (46, "四十六"), (47, "四十七"), (48, "四十八"), (49, "四十九"), (50, "五十"),
          (51, "五十一"), (52, "五十二"), (53, "五十三"), (54, "五十四"), (55, "五十五"), (56, "五十六"), (57, "五十七"), (58, "五十八"), (59, "五十九"), (60, "六十")]]
    for n, r in shots:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch4160_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n, r in [("source_ch60_research", "#/source/" + K["《三国演义》第六十回"]["id"])]:
        pg.goto(B + r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}data_ch4160_{n}_1920.png", full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    pg.goto(B + "#/"); pg.reload(); pg.wait_for_timeout(300); pg.click("#clogBtn"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{O}data_ch4160_changelog_1920.png")
    ctx.close(); b.close()
print(errs)
