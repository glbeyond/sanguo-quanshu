import json
from playwright.sync_api import sync_playwright
B="http://localhost:8765/index.html"
D=json.load(open('/workspace/sanguo-quanshu/site/data/sample.json'))
routes=["#/","#/categories","#/about","#/search","#/search?q=%E7%8E%84%E5%BE%B7","#/search?q=%E6%A1%83%E5%9B%AD","#/nope"]
seen=set()
for e in D['entities']:
    if e['type']=='person':
        r="#/person/"+e['uni']
        if r in seen: continue
        seen.add(r); routes.append(r)
    else: routes.append("#/%s/%s"%(e['type'],e['id']))
for t in D['types']: routes.append("#/category/"+t['id'])
for l in D['layers']: routes.append("#/layer/"+l['id'])
for c in D['comparisons']: routes.append("#/compare/"+c['id'])
FORBID=("UNI-","PER-","EVT-","OBJ-","LOC-","FOR-","OFF-","ALL-","SRC-","DSP-","CMP-","BAT-","TXT-","EDN-","ST-YY","sample.json","自动汇总","统一入口","体系分身","〔文中未载〕","〔不填","〔未录入〕","〔未对校〕","〔待考〕","待审","审核","录入模板","纯静态","无外部依赖","AI 从","AI 按","由 AI","无需手写","自动反推","自动生成","编辑信息","录入批次","展示层原型","编者拟题","oldid","ctext","Marco","默认值","录入者","分身")
errs=[]; bads=[]
with sync_playwright() as p:
    b=p.chromium.launch()
    for mobile in (False,True):
        ctx=b.new_context(viewport={"width":390,"height":844} if mobile else {"width":1280,"height":900})
        pg=ctx.new_page()
        pg.on("console",lambda m:errs.append(("console",m.type,m.text)) if m.type in("error","warning") else None)
        pg.on("pageerror",lambda e:errs.append(("pageerror",str(e))))
        pg.on("requestfailed",lambda r:errs.append(("reqfail",r.url)))
        pg.on("response",lambda r:errs.append(("http",r.status,r.url)) if r.status>=400 else None)
        for r in routes:
            pg.goto(B+r); pg.wait_for_timeout(60)
            txt=pg.inner_text("#app")
            bad=[k for k in ("undefined","[object","NaN","[[","]]","DEMO","示例")+FORBID if k in txt]
            ov=pg.evaluate("document.documentElement.scrollWidth>document.documentElement.clientWidth")
            ttl=pg.evaluate("[...document.querySelectorAll('[title]')].map(e=>e.title).join('|')")
            bad+=["title:"+k for k in FORBID if k in ttl]
            ev=pg.query_selector("#app .evb")
            if ev and not mobile:
                ev.click(); pg.wait_for_timeout(50); dt=pg.inner_text("#drawer"); pg.keyboard.press("Escape")
                bad+=["drawer:"+k for k in FORBID if k in dt]
            if bad or ov or len(txt)<60: bads.append(("M" if mobile else "D",r,bad,ov,len(txt)))
        pg.goto(B+"#/"); 
        whole=pg.inner_text("body"); pg.click("#clogBtn"); cl=pg.inner_text("#clog"); pg.keyboard.press("Escape")
        bads.append(("chrome+changelog",[k for k in FORBID+("示例","提交","GitHub","Europe") if k in whole+cl]))
        ctx.close()
    b.close()
print("routes",len(routes)); print("BAD:",bads); print("ERRORS:",errs)
