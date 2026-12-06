from playwright.sync_api import sync_playwright
B="http://localhost:8765/index.html"; O="/workspace/sanguo-quanshu/site_shots/"
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for theme in ("modern","classic"):
        ctx=b.new_context(viewport={"width":1280,"height":900}); pg=ctx.new_page()
        pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
        pg.goto(B+"#/"); pg.evaluate("t=>{localStorage.setItem('sg.theme',t);localStorage.setItem('sg.research','0')}",theme)
        for n,r in [("home","#/"),("person_liubei","#/person/UNI-YY01-0001"),("person_list","#/category/person"),("event_daxingshan","#/event/EVT-YY01-0018")]:
            pg.goto(B+r); pg.reload(); pg.wait_for_timeout(250); pg.screenshot(path=f"{O}v04_{n}_{theme}.png",full_page=True)
        pg.goto(B+"#/"); pg.reload(); pg.wait_for_timeout(200)
        pg.locator("footer").screenshot(path=f"{O}v04_footer_{theme}.png")
        ctx.close()
    ctx=b.new_context(viewport={"width":390,"height":844}); pg=ctx.new_page(); pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(B+"#/"); pg.evaluate("localStorage.setItem('sg.theme','modern')")
    pg.goto(B+"#/person/UNI-YY01-0001"); pg.reload(); pg.wait_for_timeout(250); pg.screenshot(path=O+"v04_mobile_person_liubei.png",full_page=True)
print(errs)
