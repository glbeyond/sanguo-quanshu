from playwright.sync_api import sync_playwright
B="http://localhost:8765/index.html"; O="/workspace/sanguo-quanshu/site_shots/"
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={"width":1920,"height":1080}); pg=ctx.new_page()
    pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    pg.goto(B+"#/"); pg.evaluate("localStorage.setItem('sg.theme','modern');localStorage.setItem('sg.research','0')")
    for n,r in [("person_zhangfei","#/person/UNI-YY01-0003"),("event_bianduyou","#/event/EVT-YY02-0018"),("event_list","#/category/event"),("home","#/")]:
        pg.goto(B+r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}v06_{n}_1920.png",full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','1')")
    for n,r in [("home_research","#/"),("source_ch2_research","#/source/SRC-YY02-0001")]:
        pg.goto(B+r); pg.reload(); pg.wait_for_timeout(400); pg.screenshot(path=f"{O}v06_{n}_1920.png",full_page=True)
    pg.evaluate("localStorage.setItem('sg.research','0')")
    ctx.close(); b.close()
print(errs)
