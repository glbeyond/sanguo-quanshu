/* 三国全书 · 展示层原型  —— 纯静态 hash 路由 SPA，无外部依赖
 * 数据：window.SANGUO_DATA（data/sample.js，由 data/sample.json 同源生成）
 * 核心约定：每个“陈述 / 记录”都带 体系(sys) + 出处(ev[]) + 状态(st) + 同源(sg)，
 *           页面上每一句话后面都有层级徽章，点开看出处。 */
(function () {
'use strict';
const D = window.SANGUO_DATA;
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch(e){} } };

/* ---------- 索引 ---------- */
const byId = {}; D.entities.forEach(e => byId[e.id] = e);
const passages = {}; D.passages.forEach(p => passages[p.id] = p);
const ploc = p => (p.cn || '第一回') + ' ¶' + p.n;           // 段落位置：回目 + 段号
const pbase = p => ((p.ch || 1) * 100 + p.n) * 100000;      // 跨回目的原文先后
const SOURCES = D.entities.filter(e => e.type === 'source');
const YANYI_SOURCES = SOURCES.filter(e => e.system === '演义');
const cmps = {}; D.comparisons.forEach(c => cmps[c.id] = c);
const sgs = {}; D.sgroups.forEach(g => sgs[g.id] = g);
const types = {}; D.types.forEach(t => types[t.id] = t);
const layerInfo = {}; D.layers.forEach(l => layerInfo[l.id] = l);
const uniMap = {}; D.entities.forEach(e => { if (e.uni) (uniMap[e.uni] = uniMap[e.uni] || []).push(e); });
const REG = {};  // 所有可点开出处的记录
[['statements'],['participations'],['careers'],['holdings'],['quantities']].forEach(([k]) => (D[k]||[]).forEach(r => REG[r.id] = r));
D.entities.forEach(e => REG[e.id] = e);
D.comparisons.forEach(c => c.cols.forEach((col,i) => { col.id = c.id+'#'+i; col.ev = [{p:col.p, loc:ploc(passages[col.p]), quote:col.text, support:'直接记载'}]; col.st = col.status; REG[col.id] = col; }));
D.entities.filter(e => e.claims).forEach(d => d.claims.forEach((c,i) => { c.id = d.id+'#'+i; c.ev=[{p:c.p,loc:ploc(passages[c.p]),quote:c.text,support:'直接记载'}]; c.st='待核对'; REG[c.id]=c; }));
const REL_REVERSE = {}; (D.relTypes || []).forEach(r => REL_REVERSE[r.rel] = r.rev);
const STATUS_TIP = { '已知':'文本中明确记载（不等于史实）', '推定':'由来源推断', '有争议':'来源之间冲突', '史料不详':'已查范围内无可靠记载', '尚未整理':'尚未核对', '待核对':'尚未核对' };

/* ---------- 小工具 ---------- */
function rich(s) {  // 转义 + [[id|文字]] 内链 + 〔占位〕高亮
  return esc(s).replace(/\[\[([A-Z]{3}-[A-Z0-9-]+)\|([^\]]+)\]\]/g, (m,id,t) => `<a class="${isStub(id)?'red':''}" href="${href(id)}">${t}</a>`)
               .replace(/〔([^〕]*)〕/g, '<span class="ph">$1</span>');
}
const EMPTY_PH = /^〔(文中未载|不填[^〕]*|文中未明写|未考[^〕]*|待考|未对校|未录入)〕$/;
function isEmptyVal(v){ v = String(v == null ? '' : v).trim(); return !v || EMPTY_PH.test(v) || v === '待定'; }
const plain = t => String(t||'').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g,'$1').replace(/[〔〕]/g,'');
function storyPos(r) { let best = 1e9; (r.ev||[]).forEach(v => { const p = passages[v.p]; if (!p) return; const i = Math.max(0, p.text.indexOf(v.quote||'')); best = Math.min(best, pbase(p) + i); }); return best; }
function isStub(id){ const e = byId[id]; return !!(e && e.stub); }
function href(id) {
  if (/^UNI-/.test(id)) return '#/person/' + id;
  if (/^CMP-/.test(id)) return '#/compare/' + id;
  const e = byId[id]; if (!e) return '#/';
  return e.type === 'person' ? '#/person/' + e.uni : '#/' + e.type + '/' + id;
}
function nameOf(id) { if (/^UNI-/.test(id)) return (uniMap[id]||[{name:id}])[0].name; return byId[id] ? byId[id].name : id; }
function A(id, text) { return `<a class="${isStub(id)?'red':''}" href="${href(id)}">${esc(text || nameOf(id))}</a>`; }
const layerTag = l => `<span class="lt ${l}" title="${esc(l)} ${esc(layerInfo[l].name)}">${l}</span>`;
const sysChip = s => `<span class="sys" data-c="${esc(s)}">${esc(s)}</span>`;
const stChip = s => `<span class="stc" data-s="${esc(s)}" title="${esc(STATUS_TIP[s]||'')}">${esc(s)}</span>`;
function layersOf(r) {
  const set = new Set();
  (r.ev||[]).forEach(v => {
    const p = passages[v.p];
    if (p && byId[p.src]) set.add(byId[p.src].layer);
    else if (v.src && byId[v.src]) set.add(byId[v.src].layer);
    else if (v.layer) set.add(v.layer);
  });
  return Array.from(set).sort();
}
function badge(r) {  // 层级徽章：点开出处
  const ls = layersOf(r);
  const inner = ls.length ? ls.map(layerTag).join('') : '<span class="lt L0" title="尚无出处">无出处</span>';
  return `<button type="button" class="evb" data-ev="${esc(r.id)}" aria-label="查看出处">${inner}${r.sg?'<span class="sgm" title="与另一条出自同一来源">≈</span>':''}</button>`;
}
function evUrl(v) { return v.url ? `<a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.url)}</a>` : ''; }
function cite(r) {
  return '<span class="cite">' + (r.ev||[]).map(v => { const p = passages[v.p];
    if(!p) {
      const s = v.src && byId[v.src];
      const name = s ? s.name : (v.loc || '网络百科');
      const u = evUrl(v);
      return u ? `${esc(name)} · ${u}` : esc(name);
    }
    const s = byId[p.src];
    return `${esc(s.name)} · ${esc(v.loc)}「${esc(v.quote||'')}」`; }).join('；') + '</span>';
}
function edName(p){ const s = byId[p.src]; const e = s.editions.find(x => x.id === p.edn); return e ? e.name.replace(/[〔〕]/g,'') : ''; }
function sentence(st) { return st.desc ? rich(st.o.t) : `<span class="rel">${esc(st.rel)}</span>${rich(st.o.t)}${st.q?` <small class="q">（${rich(st.q)}）</small>`:''}`; }
function stmtLine(st) { return `${sentence(st)} ${badge(st)}${cite(st)}`; }
function ids(list) { return list.filter(Boolean); }

/* ---------- 视图状态 ---------- */
const state = { sys: store.get('sg.sys') || 'all', research: store.get('sg.research') === '1' };
function setTheme(t) { document.documentElement.dataset.theme = t; $('#themeBtn').textContent = t === 'classic' ? '清爽' : '古籍'; store.set('sg.theme', t); }

/* ---------- 通用组件 ---------- */
function sysbar() {
  const opts = ['all'].concat(D.systems);
  return `<div class="sysbar" role="group" aria-label="知识体系切换">
    <span class="sb-l">体系：</span>
    ${opts.map(o => `<button type="button" class="sbtn ${state.sys===o?'on':''}" data-sysf="${o}">${o==='all'?'并列':o}</button>`).join('')}
    <label class="rm"><input type="checkbox" id="rmode" ${state.research?'checked':''}> 研究模式（行内显示出处）</label>
  </div>`;
}
function section(id, title, body, opts) {
  opts = opts || {};
  return `<section class="sec${opts.ro?' ro':''}" id="s-${id}" data-title="${esc(title)}"><h2>${esc(title)}${opts.note?`<small class="h2n">${opts.note}</small>`:''}</h2>${body}<p class="empty-sys" hidden></p></section>`;
}
function toc(secs) {
  return `<nav class="toc" aria-label="目录"><b>目录</b><ol>${secs.map(s => `<li${s[2]?' class="ro"':''}><a href="#" data-goto="s-${s[0]}">${esc(s[1])}</a></li>`).join('')}</ol></nav>`;
}
function infoRow(k, v) { return `<tr><th>${esc(k)}</th><td>${v}</td></tr>`; }
function crumbs(list) { return `<nav class="crumbs" aria-label="面包屑">${list.map(c => c[1] ? `<a href="${c[1]}">${esc(c[0])}</a>` : `<span>${esc(c[0])}</span>`).join(' › ')}</nav>`; }
function page(html, title) { $('#app').innerHTML = html; document.title = (title ? title + ' · ' : '') + '三国全书'; applyFilter(); markIntroOverflow(); }
function markIntroOverflow() {
  $$('.intro-box').forEach(box => {
    const el = $('.intro-clamp', box), btn = $('[data-more]', box);
    if (!el || !btn) return;
    const wasOpen = box.classList.contains('open');
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
    const probe = el.cloneNode(true);
    probe.classList.remove('open');
    probe.style.cssText = 'display:block;-webkit-line-clamp:unset;max-height:none;overflow:visible;height:auto;position:absolute;left:0;top:0;visibility:hidden;width:' + el.getBoundingClientRect().width + 'px;font:inherit;line-height:inherit;';
    box.appendChild(probe);
    const full = probe.scrollHeight;
    probe.remove();
    const overflow = full - lh * 2 > 1;
    btn.hidden = !overflow;
    box.classList.toggle('has-more', overflow);
    if (!overflow) {
      box.classList.remove('open'); el.classList.remove('open');
      btn.textContent = '展开'; btn.setAttribute('aria-expanded','false');
      const tr = box.closest('tr');
      if (tr && !$$('.intro-box.open', tr).length) tr.classList.remove('is-open');
    }
  });
}
function table(head, rows, cls) {
  return `<div class="tw"><table class="tbl ${cls||''}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function noRec(t) { return `<p class="none">${t}</p>`; }
function statusCell(r) { return stChip(r.st); }

/* ---------- 对照组 ---------- */
function compareBlock(c, full) {
  const dsp = c.dispute ? ` · <a href="${href(c.dispute)}">相关争议</a>` : '';
  return `<div class="cmp" id="${c.id}"><div class="cmp-h"><b>${rich(c.obj)}</b>${dsp}${full?'':` · <a href="#/compare/${c.id}">单独查看</a>`}</div>
   <div class="cmp-cols">${c.cols.map(col => { const p = passages[col.p]; const s = byId[p.src];
     return `<div class="ccol" data-sys="${esc(col.sys)}"><div class="ccol-h">${layerTag(s.layer)} ${sysChip(col.sys)} <a href="#/source/${s.id}">${esc(s.name)}</a></div>
      <p class="cc-t">${rich(col.text)} ${badge(col)}${cite(col)}</p>
      <dl><dt>差异</dt><dd><span class="diff">${rich(col.diff)}</span></dd><dt>同源</dt><dd>${rich(col.sg)}</dd></dl></div>`; }).join('')}</div>
   <p class="cmp-r">${rich(c.remark)}</p></div>`;
}
function cmpFor(idset) {
  const s = new Set(idset);
  return D.comparisons.filter(c => c.targets.some(t => s.has(t)));
}
function disputesFor(cs) {
  const set = new Set(); cs.forEach(c => c.dispute && set.add(c.dispute));
  D.entities.filter(e => e.type === 'dispute' && (e.cmp||[]).some(x => cs.some(c => c.id === x))).forEach(e => set.add(e.id));
  return Array.from(set).map(i => byId[i]);
}
function disputeCards(list) {
  if (!list.length) return '';
  return list.map(d => `<div class="dcard"><a href="${href(d.id)}"><b>${esc(d.name)}</b></a><br><small>${rich(d.f['问题描述'])} · 当前处理：${rich(d.f['当前处理'])}</small></div>`).join('');
}

/* ---------- 文献索引 ---------- */
function litIndex(records) {
  const m = {};
  records.forEach(r => (r.ev||[]).forEach(v => {
    const p = passages[v.p];
    if (p) { const s = byId[p.src]; (m[s.id] = m[s.id] || { s, ps: {}, urls: {} }); (m[s.id].ps[p.id] = (m[s.id].ps[p.id]||0) + 1); }
    else if (v.src && byId[v.src]) { const s = byId[v.src]; (m[s.id] = m[s.id] || { s, ps: {}, urls: {} }); const k = v.url || v.loc || s.id; m[s.id].urls[k] = (m[s.id].urls[k]||0) + 1; }
  }));
  const arr = Object.values(m).sort((a,b) => a.s.layer.localeCompare(b.s.layer));
  if (!arr.length) return noRec('尚无出处记录。');
  return table(['层级','作品','引用段落或网址（条数）'], arr.map(x => `<tr data-sys="${esc(x.s.system)}"><td>${layerTag(x.s.layer)}</td><td><a href="#/source/${x.s.id}">${esc(x.s.name)}</a></td><td>${Object.entries(x.ps).map(([p,n]) => `<a href="#/source/${x.s.id}" data-goto="p-${p}">${esc(ploc(passages[p]))}</a> ×${n}`).join('　')}${Object.entries(x.urls||{}).map(([u,n]) => (u.startsWith('http')?`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>`:esc(u)) + ' ×'+n).join('　')}</td></tr>`));
}
/* ---------- 事件与战绩 ---------- */
function evLevel(e) { const m = /^(战争|战役|战斗|个人交锋|军事行动|个人事件|政治事件|异象事件|社会事件)/.exec(e.f['类型'] || ''); return m ? m[1] : '其他'; }
const MIL = ['战争','战役','战斗','个人交锋'];
function evTypeLabel(ev) { return (ev.f['类型'] || '').replace(/〔[^〕]*〕/g,''); }
function parTable(rows, by) {
  const head = by === 'person' ? ['事件','类型','体系','角色','结果','出处'] : ['人物','体系','角色','结果','出处'];
  const body = rows.map(r => { const ev_ = byId[r.event]; const typ = evTypeLabel(ev_);
      return by === 'person'
      ? `<tr data-sys="${esc(r.sys)}" data-evtyp="${esc(typ)}"><td>${A(r.event)}</td><td>${esc(typ)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.role)}</td><td>${rich(r.result)}</td><td>${badge(r)}${cite(r)}</td></tr>`
      : `<tr data-sys="${esc(r.sys)}" data-evtyp="${esc(typ)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.role)}</td><td>${rich(r.result)}</td><td>${badge(r)}${cite(r)}</td></tr>`; });
  const types = [];
  rows.forEach(r => { const t = evTypeLabel(byId[r.event]); if (t && !types.includes(t)) types.push(t); });
  const filt = types.length > 1
    ? `<div class="evf" role="group" aria-label="按类型筛选">${['全部'].concat(types).map((t,i) => `<button type="button" class="fbtn evf-btn${i===0?' on':''}" data-evf="${esc(t==='全部'?'':t)}">${esc(t)}</button>`).join('')}</div>`
    : '';
  return filt + table(head, body);
}
function applyEvTypeFilter(box, typ) {
  $$('tbody tr', box).forEach(tr => { tr.hidden = !!(typ && tr.dataset.evtyp !== typ); });
  $$('.evf-btn', box).forEach(b => b.classList.toggle('on', (b.dataset.evf || '') === (typ || '')));
}

/* ---------- 页面：首页 ---------- */
function typeCount(t) { return t === 'person' ? Object.keys(uniMap).filter(u => uniMap[u].some(e => e.type==='person')).length : D.entities.filter(e => e.type === t).length; }
function coverage() {
  const cnt = {}; Object.values(REG).forEach(r => (r.ev||[]).forEach(v => { if (r.type === 'source' || !v.p) return; cnt[v.p] = (cnt[v.p]||0) + 1; }));
  return D.passages.map(p => ({ p, n: cnt[p.id] || 0 }));
}
function viewHome() {
  const open = D.entities.filter(e => e.type === 'dispute');
  const cov = coverage(); const maxn = Math.max.apply(null, cov.map(c => c.n)) || 1;
  const chapNote = (D.meta.chapters || []).map(c => `${c.name} ${c.paragraphs} 段`).join('、');
  const html = `
  <section class="hero">
    <h1>每一句话，都看得见出处</h1>
    <p class="sub">当前数据：${esc(D.meta.dataset)}，待人工核对。每条陈述都带来源层级（L1–L5）和所在回目的段落编号与原文引文，点开即见出处。</p>
    <form class="bigsearch" id="bigsearch" autocomplete="off"><input id="bq" type="search" placeholder="试试：刘备、玄德、桃园、青龙偃月刀、曹操…" aria-label="搜索全站"><button type="submit">搜索</button></form>
    <div class="quick">快速入口：${D.meta.featured.map(f => A(f[0], f[1])).join(' · ')}</div>
  </section>

  <section class="blk"><h2>分类入口<small class="h2n">${esc(D.meta.dataset)}</small></h2>
    <div class="cards">${D.types.map(t => `<a class="card" href="#/category/${t.id}"><b>${esc(t.name)}</b><span class="n">${typeCount(t.id)}</span><small>${esc(t.desc)}</small></a>`).join('')}</div>
    <p class="small stats">目前收录 ${D.entities.length} 个词条，原文 ${D.meta.paragraphs} 段${chapNote ? '（' + esc(chapNote) + '）' : ''}。</p>
  </section>

  <section class="blk two">
    <div>
      <h2>主要人物</h2>
      <div class="chips">${Object.keys(uniMap).slice(0, 14).map(u => `<a href="#/person/${u}">${esc(uniMap[u][0].name)}</a>`).join('')}<a class="more" href="#/category/person">全部 ${typeCount('person')} 位 →</a></div>
      <p class="more">查看原文与段落索引：${YANYI_SOURCES.map(s => `<a href="#/source/${s.id}">${esc(s.name.replace(/^《三国演义》/, ''))} →</a>`).join('　')}</p>
    </div>
    <div>
      <h2>来源层级</h2>
      <ul class="layers">${D.layers.map(l => { const n = D.entities.filter(e => e.layer === l.id && e.type !== 'source').length; return `<li><a href="#/layer/${l.id}">${layerTag(l.id)} <b>${esc(l.name)}</b> <span class="cnt">${n ? n + ' 条' : '暂未收录'}</span></a><small>${esc(l.eg)}</small></li>`; }).join('')}</ul>
      <h2 class="h2s">知识体系</h2>
      <div class="syss">${D.systems.map(s => { const n = D.entities.filter(e => e.system === s && e.type !== 'source').length; return `<a href="#/search?sys=${encodeURIComponent(s)}">${sysChip(s)}<small>${n ? n : '尚未整理'}</small></a>`; }).join('')}</div>
      <p class="small">目前以《三国演义》的“演义”体系为主，部分地点补充了“研究”体系下的网络百科说明；历史、民间、艺术、游戏各页签仍显示“尚未整理”，不代表没有。</p>
    </div>
  </section>

  <section class="blk ro"><h2>原文覆盖<small class="h2n">${D.meta.paragraphs} 段</small></h2>
    ${YANYI_SOURCES.map(s => { const cs = cov.filter(c => c.p.src === s.id); return cs.length ? `${YANYI_SOURCES.length > 1 ? `<h3 class="covh">${esc(s.name)}</h3>` : ''}<div class="covgrid">${cs.map(c => `<a href="#/source/${s.id}?goto=p-${c.p.id}" style="--a:${(0.12 + 0.88 * c.n / maxn).toFixed(2)}" title="${esc(ploc(c.p))} ${esc(c.p.topic)} · 由此段整理出 ${c.n} 条内容"><b>¶${c.p.n}</b><small>${c.n}</small></a>`).join('')}</div>` : ''; }).join('')}
    <p class="small">每格是一段原文，数字越大、颜色越深，由这一段整理出的内容越多（仅研究模式显示）。</p>
  </section>

  <section class="blk">
    <div><h2>争议 / 异写提示</h2>${disputeCards(open)}<p class="more"><a href="#/category/dispute">全部 →</a></p>
  </section>`;
  page(html, '首页');
  const f = $('#bigsearch'); f.addEventListener('submit', ev => { ev.preventDefault(); location.hash = '#/search?q=' + encodeURIComponent($('#bq').value.trim()); });
}

/* ---------- 页面：人物 ---------- */
function viewPerson(uni) {
  const ids_ = uniMap[uni];
  if (!ids_) return view404();
  const per = ids_.filter(e => e.type === 'person'), games = ids_.filter(e => e.type === 'game');
  if (!per.length) return view404();
  const name = per[0].name;
  const perIds = per.map(e => e.id);
  const stmts = D.statements.filter(s => perIds.includes(s.s));
  const leads = stmts.filter(s => s.desc);
  const facts = stmts.filter(s => !s.desc && !(s.o.ref && /^UNI-/.test(s.o.ref)));
  const rels = stmts.filter(s => !s.desc && s.o.ref && /^UNI-/.test(s.o.ref));
  const rev = D.statements.filter(s => s.o.ref === uni && !perIds.includes(s.s));
  const parts = D.participations.filter(r => r.who === uni);
  const cars = D.careers.filter(r => r.who === uni);
  const carsRev = D.careers.filter(r => r.who !== uni && r.target.includes('[[' + uni + '|'));
  const hlds = D.holdings.filter(r => r.who === uni);
  const zi = facts.filter(f => f.rel === '字');
  const aliases = personAliases(per, zi);
  const tags = per.map(e => ({sys:e.system, t:e.f['身份标签'], r:e})).filter(t => t.t && !isEmptyVal(t.t));
  const evIds = parts.map(r => r.event);
  const cs = cmpFor([uni].concat(perIds, evIds));
  const dsp = disputesFor(cs);
  const sysRow = ['历史','演义','民间','艺术','游戏'].map(s => {
    const es = ids_.filter(e => e.system === s);
    return es.length ? `<a class="idchip on" data-sys="${s}" href="#/${es[0].type==='game'?'game/'+es[0].id:'person/'+uni}">${sysChip(s)}</a>`
                     : `<span class="idchip off" title="该体系尚未整理（不代表没有）">${sysChip(s)}<em>尚未整理</em></span>`; }).join('');

  // 基本资料：字号类 + 祖籍 + 外貌 + 性格 + 生卒年（有出处才显示）
  const NAMEISH = ['字','小字','本姓','别写','称号'];
  const BASIC = [['字号', f => NAMEISH.includes(f.rel)], ['祖籍', f => f.rel === '籍贯' || f.rel === '居地'], ['生卒年', f => /^(生卒年|生卒|生年|卒年)$/.test(f.rel)], ['外貌', f => f.rel === '外貌'], ['性格', f => f.rel === '性格']];
  const isBasic = f => BASIC.some(b => b[1](f));
  const nameText = f => { const t = f.o.t; if (f.rel === '称号') return '号' + t; if (f.rel === '别写') return t; return t.startsWith(f.rel) ? t : f.rel + t; };
  const basicItems = BASIC.map(([label, test]) => facts.filter(test).map(f => {
      const txt = label === '字号' ? rich(nameText(f)) : `<b>${esc(label)}：</b>${rich(f.o.t)}`;
      return `<li data-sys="${esc(f.sys)}">${sysChip(f.sys)} ${txt}${f.q?` <small class="q">（${rich(f.q)}）</small>`:''} ${f.st !== '已知' ? stChip(f.st) : ''} ${badge(f)}${cite(f)}</li>`; }).join('')).join('');
  // 个人履历：经历类陈述 + 履历记录，按原文先后排列
  const carTxt = new Set(cars.map(r => plain(r.target)));
  const exp = facts.filter(f => !isBasic(f) && !carTxt.has(plain(f.o.t))).map(f => ({k:storyPos(f), html:`<tr data-sys="${esc(f.sys)}"><td>${rich(f.o.t)}${f.q?` <small class="q">（${rich(f.q)}）</small>`:''}</td><td>${esc(f.rel)}</td><td>—</td><td>${sysChip(f.sys)}</td><td>${badge(f)}${cite(f)}</td></tr>`}))
    .concat(cars.map(r => ({k:storyPos(r), html:`<tr data-sys="${esc(r.sys)}"><td>${rich(r.target)}</td><td>${rich(r.rtype)}</td><td>${isEmptyVal(r.period)?'—':rich(r.period)}</td><td>${sysChip(r.sys)}</td><td>${badge(r)}${cite(r)}</td></tr>`})))
    .concat(carsRev.map(r => ({k:storyPos(r), html:`<tr data-sys="${esc(r.sys)}" class="revrow"><td>${A(r.who)} <small>（据对方的记载）</small></td><td>${rich(r.rtype)}</td><td>${isEmptyVal(r.period)?'—':rich(r.period)}</td><td>${sysChip(r.sys)}</td><td>${badge(r)}${cite(r)}</td></tr>`})))
    .sort((a,b) => a.k - b.k).map(x => x.html);

  const info = `<aside class="infobox"><div class="ib-t">${esc(name)}</div>
    <div class="ib-sub">人物</div>
    <table class="ib">
      ${infoRow('所属体系', `<div class="idchips">${sysRow}</div>`)}
      ${zi.length ? infoRow('字', zi.map(f => `<div class="irow" data-sys="${esc(f.sys)}">${rich(f.o.t)} ${badge(f)}${cite(f)}</div>`).join('')) : ''}
      ${aliases.length ? infoRow('别名', aliases.map(esc).join('、')) : ''}
      ${tags.map(t => infoRow('身份', `<div class="irow" data-sys="${esc(t.sys)}">${rich(t.t)} ${badge(t.r)}${cite(t.r)}</div>`)).join('')}
    </table></aside>`;

  const secs = [['fact','基本资料'],['rec','事件与战绩'],['car','个人履历'],['hld','持有器物'],['rel','人物关系']].concat(games.length ? [['game','游戏设定']] : [], [['cmp','来源对照'],['dsp','相关争议'],['lit','文献索引',1]]);
  const lead = `<div class="lead">
    ${leads.map(s => `<p class="lp" data-sys="${esc(s.sys)}">${sysChip(s.sys)} ${stmtLine(s)}</p>`).join('')}
    ${toc(secs)}</div>`;

  const rest = [
    section('fact','基本资料', basicItems ? `<ul class="basic">${basicItems}</ul>` : noRec('已收录的回目中未载此人的字号、祖籍、外貌等基本资料。')),
    section('rec','事件与战绩', parts.length ? parTable(parts.slice().sort((a,b)=>storyPos(a)-storyPos(b)),'person') : noRec('已收录的回目中未载此人参与的事件。')),
    section('car','个人履历', exp.length ? table(['经历','类别','时期','体系','出处'], exp) : noRec('已收录的回目中未载此人的履历。'), {note:'按原文先后排列'}),
    section('hld','持有器物', hlds.length ? table(['器物','体系','方式','时间','出处'], hlds.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.obj)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.how)}</td><td>${rich(r.time)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) : noRec('已收录的回目中未载此人持有的器物。')),
    section('rel','人物关系', (rels.length||rev.length) ? table(['体系','关系','对象','出处'],
        rels.map(s => `<tr data-sys="${esc(s.sys)}"><td>${sysChip(s.sys)}</td><td>${esc(s.rel)} ${s.st==='有争议'?stChip('有争议'):''}</td><td>${rich(s.o.t)}</td><td>${badge(s)}${cite(s)}</td></tr>`)
        .concat(rev.map(s => `<tr data-sys="${esc(s.sys)}" class="revrow"><td>${sysChip(s.sys)}</td><td>${esc(REL_REVERSE[s.rel]||('被'+s.rel))} ${s.st==='有争议'?stChip('有争议'):''}</td><td>${A(subjOf(s))} <small>（据对方的记载）</small></td><td>${badge(s)}${cite(s)}</td></tr>`))) : noRec('已收录的回目中未载此人的人物关系。')),
    games.length ? section('game','游戏设定', table(['游戏条目','体系','说明'], games.map(g => `<tr data-sys="游戏"><td>${A(g.id)}</td><td>${sysChip('游戏')}</td><td>${rich(g.f['属性 / 技能（原样）'])} ${badge(g)}</td></tr>`)) + '<p class="note">游戏里的设定只作并列参考，不当作史实。</p>') : '',
    section('cmp','来源对照', cs.length ? cs.map(c => compareBlock(c)).join('') : noRec('暂无。'), {note:'同一件事，各来源怎么说'}),
    section('dsp','相关争议', dsp.length ? disputeCards(dsp) : noRec('暂无。')),
    section('lit','文献索引', litIndex(stmts.concat(per, parts, cars, hlds)), {ro:1})
  ].join('');

  page(`${crumbs([['首页','#/'],['人物','#/category/person'],[name]])}
    <div class="title"><h1>${esc(name)}</h1></div>
    ${sysbar()}
    <article class="entry">${lead}${info}<div class="rest">${rest}</div></article>`, name);
}
function personAliases(per, zi) {
  const all = Array.from(new Set(per.reduce((a,e) => a.concat(e.aliases), [])));
  return all.filter(a => !zi.some(f => (f.o.t||'').includes(a)));
}
function personZi(per) { const ids = per.map(e => e.id); return D.statements.filter(s => ids.includes(s.s) && s.rel === '字'); }
function personAffil(uni, name) {  // 归属：只用已收录回目中的履历记录（势力 / 人物），按原文先后
  const out = [];
  D.careers.filter(r => r.who === uni).sort((a,b) => storyPos(a) - storyPos(b)).forEach(r => {
    const m = /\[\[((?:FOR|UNI)-[A-Z0-9-]+)\|([^\]]+)\]\]/.exec(r.target); if (!m) return;
    const n = nameOf(m[1]); if (n.includes(name)) return;  // 自己领头的队伍不算“归属”
    if (out[out.length-1] !== n) out.push(n);
  });
  return out;
}
function subjOf(s) { const e = byId[s.s]; return e.type === 'person' ? e.uni : e.id; }

/* ---------- 页面：通用词条（事件 / 地点 / 器物 / 势力 / 官职 / 典故 / 游戏） ---------- */
const IB_HIDE = ['现代对应','坐标','位置精度','真实性','三个时间','版本差异','误传标记'];
const IB_LABEL = {'所属行政区（带时期）':'所属行政区'};
function infoboxGeneric(e) {
  const rows = Object.entries(e.f).filter(([k,v]) => !IB_HIDE.includes(k) && !isEmptyVal(v)).map(([k,v]) => infoRow(IB_LABEL[k] || k, rich(v))).join('');
  return `<aside class="infobox"><div class="ib-t">${esc(e.name)}</div><div class="ib-sub">${esc(types[e.type].name)}${stubFlag(e)}</div>
   <table class="ib">${infoRow('体系 / 层级', sysChip(e.system) + ' ' + layerTag(e.layer))}${e.aliases.length?infoRow('别名', e.aliases.map(esc).join('、')):''}${rows}
   ${infoRow('本条出处', e.ev.length ? badge(e)+cite(e) : '—')}</table></aside>`;
}
function stubFlag(e) { return e.stub ? ' · 待建设' : ''; }
function stmtParagraphs(e) {
  return D.statements.filter(s => s.s === e.id && s.desc).map(s => `<p class="lp" data-sys="${esc(s.sys)}">${sysChip(s.sys)} ${stmtLine(s)}</p>`).join('');
}
function otherStmts(e) {
  const mine = D.statements.filter(s => s.s === e.id && !s.desc);
  const rev = D.statements.filter(s => s.o.ref === e.id);
  const rows = mine.map(s => `<tr data-sys="${esc(s.sys)}"><td>${sysChip(s.sys)}</td><td>${esc(s.rel)}</td><td>${rich(s.o.t)}${s.q?` <small>（${rich(s.q)}）</small>`:''}</td><td>${stChip(s.st)}</td><td>${badge(s)}${cite(s)}</td></tr>`)
    .concat(rev.map(s => `<tr data-sys="${esc(s.sys)}" class="revrow"><td>${sysChip(s.sys)}</td><td>${esc(REL_REVERSE[s.rel]||('被'+s.rel))}</td><td>${A(subjOf(s))}</td><td>${stChip(s.st)}</td><td>${badge(s)}${cite(s)}</td></tr>`));
  return rows.length ? table(['体系','关系 / 属性','内容','状态','出处'], rows) : '';
}
function viewEntity(type, id) {
  const e = byId[id]; if (!e || e.type !== type) return view404();
  if (type === 'source') return viewSource(e);
  if (type === 'dispute') return viewDispute(e);
  if (e.stub) return viewStub(e);
  const secs = []; const body = [];
  const myIds = [e.id];
  let recs = [e].concat(D.statements.filter(s => s.s === e.id || s.o.ref === e.id));
  if (type === 'event') {
    const kids = D.entities.filter(x => x.parent === e.id), par = e.parent ? byId[e.parent] : null;
    const parts = D.participations.filter(r => r.event === e.id), q = D.quantities.filter(r => r.event === e.id);
    recs = recs.concat(parts, q);
    const rootOf = x => x.parent ? rootOf(byId[x.parent]) : x;
    const tnode = n => { const ks = D.entities.filter(x => x.parent === n.id); return `<li data-sys="${esc(n.system)}" class="${n.id===e.id?'cur':''}">${n.id===e.id?`<b>${esc(n.name)}</b>`:A(n.id)} ${sysChip(n.system)} <small>${esc(n.f['类型'].replace(/〔[^〕]*〕/g,''))}</small>${ks.length?'<ul>'+ks.map(tnode).join('')+'</ul>':''}</li>`; };
    secs.push(['tree','事件层级']); body.push(section('tree','事件层级', `<ul class="tree">${tnode(rootOf(e))}</ul>
       <p class="note">层级：战争 → 战役 → 战斗 → 个人交锋</p>`));
    if (parts.length || true) { secs.push(['par','参与记录']); body.push(section('par','参与记录', parts.length ? parTable(parts,'event') : noRec('尚无参与记录。'))); }
    if (q.length) { secs.push(['qty','数量记录']); body.push(section('qty','数量记录', table(['对象','数值','口径','是否争议','体系','出处'], q.map(r => `<tr data-sys="${esc(r.sys)}"><td>${rich(r.target)}</td><td>${rich(r.value)}</td><td>${rich(r.basis)}</td><td>${rich(r.dispute)}</td><td>${sysChip(r.sys)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) + '<p class="note">数字均照原文，并注明口径。</p>')); }
    const lore = D.statements.filter(s => s.o.ref === e.id && byId[s.s] && byId[s.s].type === 'lore');
    if (lore.length) { secs.push(['lore','相关典故']); body.push(section('lore','相关典故', '<ul class="plain">' + lore.map(s => `<li data-sys="${esc(s.sys)}">${A(s.s)} ${sysChip(s.sys)} ${badge(s)}</li>`).join('') + '</ul>')); }
  }
  if (type === 'place') {
    const evs = D.entities.filter(x => x.type === 'event' && /\[\[(LOC-[A-Z0-9-]+)\|/.test(x.f['地点']||'') && x.f['地点'].includes('[['+e.id+'|'));
    const ppl = D.statements.filter(s => s.o.ref === e.id && byId[s.s].type === 'person');
    const kids = D.entities.filter(x => x.type==='place' && (x.f['所属行政区（带时期）']||'').includes('[['+e.id+'|'));
    secs.push(['pl','相关事件与人物']); body.push(section('pl','相关事件与人物',
      `<h3>发生于此的事件</h3>${evs.length?'<ul class="plain">'+evs.map(x=>`<li data-sys="${esc(x.system)}">${A(x.id)} ${sysChip(x.system)} ${badge(x)}</li>`).join('')+'</ul>':noRec('暂无。')}
       <h3>以此为籍贯 / 活动地的人物</h3>${ppl.length?'<ul class="plain">'+ppl.map(s=>`<li data-sys="${esc(s.sys)}">${A(subjOf(s))} · ${esc(s.rel)} ${sysChip(s.sys)} ${badge(s)}</li>`).join('')+'</ul>':noRec('暂无。')}
       ${kids.length?`<h3>下辖 / 包含</h3><ul class="plain">${kids.map(x=>`<li>${A(x.id)}</li>`).join('')}</ul>`:''}
`));
    recs = recs.concat(ppl);
  }
  if (type === 'object') {
    const h = D.holdings.filter(r => r.obj === e.id); recs = recs.concat(h);
    secs.push(['hld','持有记录']); body.push(section('hld','持有记录', h.length ? table(['持有人','体系','方式','时间','状态','出处'], h.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.how)}</td><td>${rich(r.time)}</td><td>${stChip(r.st)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) : noRec('尚无持有记录。')));
  }
  if (type === 'force') {
    const mem = D.careers.filter(r => r.target.includes('[['+e.id+'|')); recs = recs.concat(mem);
    if (mem.length) { secs.push(['mem','成员 / 人员流动']); body.push(section('mem','成员 / 人员流动', table(['人物','体系','类型','时期','出处'], mem.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.rtype)}</td><td>${rich(r.period)}</td><td>${badge(r)}${cite(r)}</td></tr>`)))); }
  }
  if (type === 'office') {
    const holders = D.careers.filter(r => r.target.includes('[['+e.id+'|')); recs = recs.concat(holders);
    secs.push(['hold','任职记录']); body.push(section('hold','任职记录', holders.length ? table(['人物','体系','类型','时期','出处'], holders.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.rtype)}</td><td>${rich(r.period)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) : noRec('尚无任职记录。')));
  }
  if (type === 'game') {
    const u = e.f['对应人物'].match(/\[\[(UNI-[A-Z0-9-]+)/); if (u) { secs.push(['gl','对应人物']); body.push(section('gl','对应人物', `<p>${A(u[1])} </p><p class="note">游戏数据原样记录，不换算成历史事实，也不当作历史论据。</p>`)); }
  }
  const other = otherStmts(e);
  if (other) { secs.push(['rel','相关记载']); body.push(section('rel','相关记载', other)); }
  const cs = cmpFor([e.id].concat(D.entities.filter(x => x.parent === e.id).map(x => x.id), e.parent ? [e.parent] : []));
  if (cs.length) { secs.push(['cmp','来源对照']); body.push(section('cmp','来源对照', cs.map(c => compareBlock(c)).join(''), {note:'同一件事，各来源怎么说'})); }
  const dsp = disputesFor(cs);
  if (dsp.length) { secs.push(['dsp','相关争议']); body.push(section('dsp','相关争议', disputeCards(dsp))); }
  secs.push(['lit','文献索引',1]); body.push(section('lit','文献索引', litIndex(recs), {ro:1}));
  const t = types[type];
  page(`${crumbs([['首页','#/'],[t.name,'#/category/'+type],[e.name]])}
   <div class="title"><h1>${esc(e.name)}</h1>${e.st==='有争议'?stChip('有争议'):''}</div>
   ${sysbar()}
   <article class="entry"><div class="lead">${stmtParagraphs(e) || '<p class="none">文中对此未作单独记载。</p>'}${toc(secs)}</div>${infoboxGeneric(e)}<div class="rest">${body.join('')}</div></article>`, e.name);
}
function viewStub(e) {
  const refs = D.statements.filter(s => s.o.ref === e.id || (s.o.t||'').includes('[['+e.id+'|'));
  page(`${crumbs([['首页','#/'],[types[e.type].name,'#/category/'+e.type],[e.name]])}
   <div class="title"><h1>${esc(e.name)}</h1><span class="stc" data-s="尚未整理">待建设词条</span></div>
   <div class="stub"><p><b>这个词条暂未收录。</b>别的页面提到了它，但本站还没有整理相关内容。</p>
   <p>体系 ${sysChip(e.system)}　层级 <span class="lt L0">未定</span>　类型：${rich(e.f['类型']||'')}</p>
   <p class="note">暂未收录不代表历史或作品里没有。</p>
   ${refs.length?'<h3>谁提到了它</h3><ul>'+refs.map(s=>`<li>${A(subjOf(s))}</li>`).join('')+'</ul>':''}
   <p><a href="#/about" class="btn">阅读指南 →</a></p></div>`, e.name);
}

/* ---------- 页面：来源 / 文献 ---------- */
function viewSource(e) {
  const ps = D.passages.filter(p => p.src === e.id);
  const users = {}; Object.values(REG).forEach(r => { if (r.type === 'source') return; (r.ev||[]).forEach(v => { if (passages[v.p] && passages[v.p].src === e.id) (users[v.p] = users[v.p] || []).push(r); }); });
  const li = layerInfo[e.layer];
  const paraHtml = ps.map(p => { const us = users[p.id] || [];
    const byT = {}; us.forEach(r => { const k = r.type ? types[r.type].name : (r.rel ? '陈述' : r.event && r.who ? '参与记录' : r.obj ? '持有记录' : r.target && r.who ? '履历' : r.event ? '数量记录' : r.tag ? '争议说法' : '对照栏'); byT[k] = (byT[k]||0) + 1; });
    return `<div class="para" id="p-${p.id}"><div class="para-h"><b>¶${p.n}</b> <span class="tp">${esc(p.kind)}</span> <small>${esc(p.topic)}</small> </div>
      <div class="para-t">${esc(p.text)}</div>
      <details class="para-u ro"><summary>被引用 ${us.length} 次${Object.keys(byT).length ? '（' + Object.entries(byT).map(x => x.join(' ')).join('，') + '）' : ''}</summary>
        <ul>${us.map(r => `<li data-sys="${esc(r.sys||r.system||'')}">${recLabel(r)} ${r.st?stChip(r.st):''}</li>`).join('') || '<li class="none">暂无</li>'}</ul></details></div>`; }).join('');
  const html = `${crumbs([['首页','#/'],['来源 / 文献','#/category/source'],[e.name]])}
   <div class="title"><h1>${esc(e.name)}</h1>${layerTag(e.layer)}</div>
   <article class="entry"><div class="lead">
     <p class="lp"><span class="srcline">${layerTag(e.layer)} <b>${esc(li.name)}</b> · 通常属于「${esc(li.sys)}」体系</span><br>
     <small>来源层级说明：${esc(li.eg)}。层级越靠前越接近当时的记录，但“靠前”≠“一定对”，可信度另行评价。</small></p>
     ${toc([['ed','版本'],['text','原文'],['cp','版权与使用边界']])}</div>
     <aside class="infobox"><div class="ib-t">${esc(e.name)}</div><div class="ib-sub">作品 / 文献</div><table class="ib">${infoRow('层级',layerTag(e.layer)+' '+esc(li.name))}${Object.entries(e.f).filter(([k,v])=>k!=='版权' && !isEmptyVal(v)).map(([k,v])=>infoRow(k, (k==='网址' && String(v).startsWith('http')) ? `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>` : rich(v))).join('')}</table>
     <p class="ib-n">下方原文即本站引文的出处。</p></aside>
     <div class="rest">
     ${section('ed','版本', table(['版本','说明'], e.editions.map(x => `<tr><td>${rich(x.name)}</td><td>${rich(x.info)}</td></tr>`)))}
     ${section('text','原文', paraHtml, {note:'共 ' + ps.length + ' 段'})}
     ${section('cp','版权与使用边界', `<p>${rich(e.f['版权'])}</p><p class="note">本站引用的是公有领域的原文；现代整理本、译文、评论另行判断。</p>`)}
     </div></article>`;
  page(html, e.name);
}
function recLabel(r) {
  if (r.type) return A(r.id);
  if (r.rel) { const s = byId[r.s]; return `${A(subjOf(r))} · ${esc(r.rel)}`; }
  if (r.event && r.who) return `参与记录：${A(r.who)} @ ${A(r.event)}`;
  if (r.obj && r.who) return `持有记录：${A(r.who)} ← ${A(r.obj)}`;
  if (r.who && r.target) return `履历：${A(r.who)}`;
  if (r.event) return `数量记录：${A(r.event)}`;
  if (r.layer && r.diff) return `对照栏：${esc(r.id)}`;
  if (r.tag) return `争议说法：${esc(r.id)}`;
  return esc(r.id);
}

/* ---------- 页面：争议 ---------- */
function viewDispute(e) {
  const cs = (e.cmp||[]).map(i => cmps[i]);
  const rel = new Set(); cs.forEach(c => c.targets.forEach(t => rel.add(t)));
  const notes = D.statements.filter(s => s.s === e.id);
  const html = `${crumbs([['首页','#/'],['争议','#/category/dispute'],[e.name]])}
  <div class="title"><h1>${esc(e.name)}</h1></div>
  <article class="entry noinfo"><div class="lead">
    <p class="lp"><b>问题：</b>${rich(e.f['问题描述'])}</p>
    <p class="lp"><b>类型：</b>${rich(e.f['类型'])}　<b>说明：</b>${esc(e.f['状态'])}　<b>当前处理：</b>${rich(e.f['当前处理'])}</p>
    ${stmtParagraphs(e)}
    <div class="callout"><b>阅读提示</b>：争议页不替你下结论。各说法并列，各带层级与出处；“同源”的说法不算独立证据；“已查范围内未见”不等于“没有”。</div>
    ${toc([['cl','各方说法'],['cmp','来源对照'],['rel','相关条目'],['lit','文献索引',1]])}</div>
  <div class="rest">
   ${section('cl','各方说法', `<div class="claims">${e.claims.map(c => { const p = passages[c.p], s = byId[p.src];
      return `<div class="claim" data-sys="${esc(c.sys)}"><div class="claim-h"><b>${esc(c.tag)}</b> ${layerTag(s.layer)} ${sysChip(c.sys)} <a href="#/source/${s.id}">${esc(s.name)}</a></div>
      <p>${rich(c.text)} ${badge(c)}${cite(c)}</p><dl><dt>同源</dt><dd>${rich(c.sg)}</dd></dl>${c.note?`<p class="note">${rich(c.note)}</p>`:''}</div>`; }).join('')}</div>`)}
   ${section('cmp','来源对照', cs.map(c => compareBlock(c, true)).join('') || noRec('未关联对照组。'))}
   ${section('rel','相关条目', '<ul class="plain">' + Array.from(rel).map(t => `<li>${A(t)}</li>`).join('') + '</ul>')}
   ${section('lit','文献索引', litIndex([e].concat(notes)), {ro:1})}
  </div></article>`;
  page(html, e.name);
}
function viewCompare(id) {
  const c = cmps[id]; if (!c) return view404();
  page(`${crumbs([['首页','#/'],['来源对照']])}<div class="title"><h1>来源对照组</h1></div><div class="rest">${compareBlock(c, true)}
   <div class="ro"><h3>差异标记词</h3><p class="small">${D.diffs.map(d => `<span class="diff" title="${esc(d.d)}">${esc(d.id)}</span>`).join(' ')}</p></div></div>`, '来源对照');
}

/* ---------- 页面：分类 / 层级 / 搜索 ---------- */
function viewCategories() {
  page(`${crumbs([['首页','#/'],['分类']])}<div class="title"><h1>分类浏览</h1></div><div class="rest">
   <h2>按资料类型</h2><div class="cards">${D.types.map(t => `<a class="card" href="#/category/${t.id}"><b>${esc(t.name)}</b><span class="n">${typeCount(t.id)}</span><small>${esc(t.desc)}</small></a>`).join('')}</div>
   <h2>按来源层级</h2><ul class="layers wide">${D.layers.map(l => `<li><a href="#/layer/${l.id}">${layerTag(l.id)} <b>${esc(l.name)}</b></a><small>${esc(l.eg)}</small></li>`).join('')}</ul>
   <h2>按知识体系</h2><div class="syss">${D.systems.map(s => `<a href="#/search?sys=${encodeURIComponent(s)}">${sysChip(s)}</a>`).join('')}</div>
</div>`, '分类');
}
function listItems(type) {
  if (type === 'person') {
    return Object.keys(uniMap).filter(u => uniMap[u].some(e => e.type === 'person')).map(u => { const es = uniMap[u], p = es.filter(e => e.type==='person');
      const zi = personZi(p); const lead = D.statements.find(s => p.some(e => e.id === s.s) && s.desc);
      return { id:u, type:'person', name:p[0].name, systems:Array.from(new Set(es.map(e => e.system))), layers:Array.from(new Set(es.map(e => e.layer))).sort(),
        alias:personAliases(p, zi).join('、'), zi:zi.map(f => plain(f.o.t)).join('；'), intro:lead ? plain(lead.o.t) : '', affil:personAffil(u, p[0].name).join(' → '), href:'#/person/'+u, es }; });
  }
  return D.entities.filter(e => e.type === type).map(e => { const lead = D.statements.find(s => s.s === e.id && s.desc);
    const kind = e.f['类型'] || e.f['类别'] || '';
    return { id:e.id, type, name:e.name, systems:[e.system], layers:[e.layer], kind:isEmptyVal(kind) ? '' : plain(kind), intro:plain(type === 'dispute' ? e.f['问题描述'] : (lead ? lead.o.t : '')), alias:e.aliases.join('、'), href:href(e.id), es:[e], stub:e.stub }; });
}
const cut = (t, n) => t.length > n ? t.slice(0, n) + '…' : t;
const clipCell = (t, cls) => `<td class="${esc(cls||'')}"${t?` title="${esc(t)}"`:''}><div class="clamp2">${esc(t||'')}</div></td>`;

function uniqueIds(ids) {
  const seen = new Set(), out = [];
  ids.forEach(id => { if (id && !seen.has(id)) { seen.add(id); out.push(id); } });
  return out;
}
function personTerms() {
  if (personTerms._c) return personTerms._c;
  const terms = [];
  Object.keys(uniMap).forEach(u => {
    const p = (uniMap[u] || []).find(e => e.type === 'person');
    if (!p) return;
    [p.name].concat(p.aliases || []).forEach(t => { if (t && String(t).length >= 2) terms.push({ t: String(t), u, n: String(t).length }); });
  });
  terms.sort((a, b) => b.n - a.n || a.t.localeCompare(b.t, 'zh'));
  personTerms._c = terms;
  return terms;
}
function peopleInText(text) {
  text = String(text || '');
  if (!text) return [];
  const hits = [], taken = [];
  personTerms().forEach(({ t, u, n }) => {
    let start = 0;
    while (start <= text.length - n) {
      const i = text.indexOf(t, start);
      if (i < 0) break;
      if (!taken.some(([s, e]) => i < e && s < i + n)) { taken.push([i, i + n]); hits.push({ u, i }); break; }
      start = i + 1;
    }
  });
  hits.sort((a, b) => a.i - b.i);
  return uniqueIds(hits.map(h => h.u));
}
function eventPeople(eid) {
  const ev = byId[eid], title = ev ? ev.name : '';
  const rows = D.participations.filter(r => r.event === eid).map((r, i) => {
    const name = nameOf(r.who), role = r.role || '', ti = title.indexOf(name);
    let rank;
    if (ti >= 0) rank = 0;
    else if (/首领|主将|拜为兄|出马|出榜者|传道者|谋诛者|告变者|调兵擒|授书者|拦路截击|设棒|诈倒者|上疏者|献策者|献奇兵|应榜者|称“|自称|结义者/.test(role)) rank = 1;
    else if (/^被|受赠者|受告者|被告知者|被结交|先被/.test(role)) rank = 4;
    else if (/成员|参见者|来投|前来助战|将兵|引一千/.test(role)) rank = 3;
    else rank = 2;
    return { who: r.who, rank, i, ti: ti >= 0 ? ti : 999 };
  });
  rows.sort((a, b) => a.rank - b.rank || a.ti - b.ti || a.i - b.i);
  return uniqueIds(rows.map(r => r.who));
}
function personNameList(who) {
  const e = (uniMap[who] || [])[0] || byId[who];
  return e ? [e.name].concat(e.aliases || []).filter(t => t && String(t).length >= 2) : [nameOf(who)].filter(t => t && t.length >= 2);
}
function officePeople(oid) {
  const rows = D.careers.filter(r => (r.target || '').includes('[[' + oid + '|'));
  const posOf = who => {
    const names = personNameList(who);
    let best = 1e9;
    rows.forEach(r => (r.ev || []).forEach(v => {
      const p = passages[v.p], q = v.quote || '';
      names.forEach(t => {
        const j = q.indexOf(t);
        if (j < 0) return;
        const i = p ? p.text.indexOf(q) : -1;
        best = Math.min(best, (p ? pbase(p) : storyPos(r)) + (i >= 0 ? i : 0) + j);
      });
    }));
    if (best === 1e9) rows.filter(r => r.who === who).forEach(r => { best = Math.min(best, storyPos(r)); });
    return best;
  };
  return uniqueIds(rows.map((r, i) => ({ who: r.who, pos: posOf(r.who), i })).sort((a, b) => a.pos - b.pos || a.i - b.i).map(r => r.who));
}
function lorePhrases(e) {
  const chunks = [];
  if (e.f && e.f['原文或故事']) chunks.push(e.f['原文或故事']);
  (e.ev || []).forEach(v => { if (v.quote) chunks.push(String(v.quote).replace(/^[“「]+|[”」]+$/g, '')); });
  const m = e.name && e.name.match(/「([^」]+)」/);
  if (m) chunks.push(m[1]);
  const out = [];
  chunks.forEach(c => { const t = String(c || '').replace(/[\[\]〔〕]/g, '').trim(); if (t.length >= 6) out.push(t); });
  return Array.from(new Set(out));
}
function stmtMatchesLore(st, phrases) {
  const blob = ((st.o && st.o.t) || '') + ' ' + (st.q || '');
  return phrases.some(p => {
    if (blob.includes(p)) return true;
    if (p.length > 24) {
      for (let i = 0; i <= p.length - 10; i += 4) { if (blob.includes(p.slice(i, i + 10))) return true; }
    }
    return false;
  });
}
function loreAdjacentEvents(e) {
  const ids = [];
  (e.ev || []).forEach(v => {
    const p = passages[v.p], q = v.quote || '';
    if (!p || !q) return;
    const i = p.text.indexOf(q);
    if (i < 0) return;
    D.entities.forEach(ev => {
      if (ev.type !== 'event') return;
      (ev.ev || []).forEach(w => {
        if (w.p !== v.p || !w.quote) return;
        const j = p.text.indexOf(w.quote);
        if (j < 0) return;
        const a1 = i, a2 = i + q.length, b1 = j, b2 = j + w.quote.length;
        const gap = Math.max(a1, b1) < Math.min(a2, b2) ? 0 : (b1 >= a2 ? b1 - a2 : a1 - b2);
        if (gap <= 8) ids.push(ev.id);
      });
    });
  });
  return uniqueIds(ids);
}
function lorePeople(e) {
  const texts = [e.name].concat(e.aliases || []);
  if (e.f && e.f['原文或故事']) texts.push(e.f['原文或故事']);
  (e.ev || []).forEach(v => { if (v.quote) texts.push(v.quote); });
  D.statements.filter(s => s.s === e.id && s.o && s.o.t).forEach(s => texts.push(s.o.t));

  const phrases = lorePhrases(e);
  const fromSt = [];
  if (phrases.length) {
    D.statements.forEach(s => {
      if (!s.s || s.s === e.id) return;
      const sub = byId[s.s] || ((uniMap[s.s] || [])[0]);
      if (!sub || sub.type !== 'person') return;
      if (!stmtMatchesLore(s, phrases)) return;
      const who = sub.uni || s.s;
      fromSt.push(who);
      texts.push((s.o && s.o.t) || '');
    });
  }

  const evIds = uniqueIds(
    D.statements.filter(s => s.s === e.id && s.o && s.o.ref && byId[s.o.ref] && byId[s.o.ref].type === 'event').map(s => s.o.ref)
      .concat(loreAdjacentEvents(e))
  );

  const found = peopleInText(texts.join('｜'));
  const evPeople = evIds.flatMap(eventPeople);

  const speakers = [], subjects = [];
  const sm = e.name.match(/^(.*?)(?:授书之语|幼时之言|举事之言|之言|之语|评)/);
  if (sm && sm[1]) peopleInText(sm[1]).forEach(u => speakers.push(u));
  const subjBits = [];
  const m1 = e.name.match(/评([^之语]+)之语/);
  if (m1) subjBits.push(m1[1]);
  const m2 = e.name.match(/赞([^诗「]+)诗/);
  if (m2) subjBits.push(m2[1]);
  const m3 = e.name.match(/毕竟([^性]+)性命/);
  if (m3) subjBits.push(m3[1]);
  peopleInText(subjBits.join('｜')).forEach(u => subjects.push(u));

  return uniqueIds(speakers.concat(subjects, evPeople, fromSt, found));
}
function relatedPeople(type, e) {
  if (!e) return [];
  if (type === 'event') return eventPeople(e.id);
  if (type === 'office') return officePeople(e.id);
  if (type === 'lore') return lorePeople(e);
  return [];
}
function clampBox(html) {
  if (!html) return '';
  return `<div class="intro-box"><div class="intro-clamp">${html}</div><button type="button" class="morebtn" hidden data-more aria-expanded="false">展开</button></div>`;
}
function peopleCell(ids) {
  if (!ids || !ids.length) return '<td class="ppl">—</td>';
  return `<td class="ppl">${clampBox(ids.map(id => A(id)).join('、'))}</td>`;
}

function viewCategory(type, q) {
  const t = types[type]; if (!t) return view404();
  let items = listItems(type); const fs = q.sys || '', fl = q.layer || '', kw = q.kw || '';
  const total = items.length;
  items = items.filter(i => (!fs || i.systems.includes(fs)) && (!fl || i.layers.includes(fl)) && (!kw || (i.name + (i.alias||'') + (i.intro||'')).includes(kw)));
  const mk = (k, v, label, cur) => `<a class="fbtn ${cur===v?'on':''}" href="#/category/${type}?${new URLSearchParams(Object.assign({}, q, {[k]:v})).toString()}">${label}</a>`;
  const nameCell = i => `<td><a class="${i.stub?'red':''}" href="${i.href}"><b>${esc(i.name)}</b></a></td>`;
  const sysCell = i => `<td>${i.systems.map(sysChip).join(' ')}</td>`;
  const peopleCol = { event: '事件相关人', lore: '典故相关人', office: '相关人物' }[type];
  const tbl = type === 'person'
    ? table(['姓名','体系','别名','字','简介','归属'], items.map(i => `<tr class="plist">${nameCell(i)}${sysCell(i)}${clipCell(i.alias)}${clipCell(i.zi)}<td class="keyc intro">${i.intro?clampBox(esc(i.intro)):''}</td>${clipCell(i.affil)}</tr>`), 'list plist')
    : peopleCol
    ? table(['名称','体系','类型', peopleCol, '简介'], items.map(i => `<tr>${nameCell(i)}${sysCell(i)}<td>${esc(cut(i.kind, 24))}</td>${peopleCell(relatedPeople(type, i.es[0]))}<td class="keyc intro">${i.intro?clampBox(esc(i.intro)):''}</td></tr>`), 'list clist')
    : table(['名称','体系','类型','简介'], items.map(i => `<tr>${nameCell(i)}${sysCell(i)}<td>${esc(cut(i.kind, 24))}</td><td class="keyc">${esc(cut(i.intro, 60))}</td></tr>`), 'list');
  const html = `${crumbs([['首页','#/'],['分类','#/categories'],[t.name]])}
  <div class="title"><h1>${esc(t.name)}</h1></div><p class="small lead-s">${esc(t.desc)}　共 ${total} 条，当前显示 ${items.length} 条。</p>
  <div class="filters"><div><span class="sb-l">体系</span>${mk('sys','','全部',fs)}${D.systems.map(s => mk('sys',s,s,fs)).join('')}</div>
   <div><span class="sb-l">层级</span>${mk('layer','','全部',fl)}${D.layers.map(l => mk('layer',l.id,l.id,fl)).join('')}</div></div>
  ${items.length ? tbl : noRec('没有符合条件的条目（也可能是还没整理）。')}`;
  page(html, t.name);
}
function viewLayer(l) {
  const li = layerInfo[l]; if (!li) return view404();
  const srcs = D.entities.filter(e => e.type === 'source' && e.layer === l);
  const ents = D.entities.filter(e => e.type !== 'source' && e.layer === l);
  const groups = D.types.filter(t => t.id !== 'source').map(t => [t, ents.filter(e => e.type === t.id)]).filter(x => x[1].length);
  page(`${crumbs([['首页','#/'],['分类','#/categories'],['层级 '+l]])}<div class="title"><h1>${layerTag(l)} ${esc(li.name)}</h1></div>
  <div class="rest"><p>${esc(li.eg)}　· 通常属于「${esc(li.sys)}」体系。</p>
  <h2>属于此层的作品</h2>${srcs.length ? '<ul class="plain">' + srcs.map(s => `<li>${A(s.id)} ${sysChip(s.system)}</li>`).join('') + '</ul>' : noRec('暂未收录。这一层还没有任何作品。')}
  <h2>以此层为主要出处的条目（${ents.length}）</h2>${groups.length ? groups.map(([t, es]) => `<h3>${esc(t.name)} <small>${es.length}</small></h3><div class="chips">${es.map(e => A(e.id, e.name)).join('')}</div>`).join('') : noRec('暂无。')}</div>`, '层级 ' + l);
}
function searchItems() {
  const out = [];
  Object.keys(uniMap).forEach(u => { const es = uniMap[u].filter(e => e.type === 'person'); if (es.length) out.push({ id:u, type:'person', name:es[0].name, alias:Array.from(new Set(es.reduce((a,e)=>a.concat(e.aliases),[]))), systems:Array.from(new Set(uniMap[u].map(e=>e.system))), href:'#/person/'+u }); });
  D.entities.filter(e => e.type !== 'person').forEach(e => out.push({ id:e.id, type:e.type, name:e.name, alias:e.aliases, systems:[e.system], href:href(e.id), stub:e.stub }));
  return out;
}
function doSearch(q, f, sysf) {
  q = (q||'').trim();
  return searchItems().filter(i => (!f || i.type === f) && (!sysf || i.systems.includes(sysf)) && (!q || (i.name + ' ' + i.alias.join(' ') + ' ' + i.id).toLowerCase().includes(q.toLowerCase())));
}
function viewSearch(q) {
  const kw = q.q || '', f = q.type || '', sf = q.sys || '';
  const res = doSearch(kw, f, sf);
  const mk = (k, v, label, cur) => `<a class="fbtn ${cur===v?'on':''}" href="#/search?${new URLSearchParams(Object.assign({}, q, {[k]:v})).toString()}">${label}</a>`;
  page(`${crumbs([['首页','#/'],['搜索']])}<div class="title"><h1>搜索</h1></div>
  <form class="bigsearch" id="sform"><input id="sq" type="search" value="${esc(kw)}" placeholder="人物、字号、事件、器物…"><button>搜索</button></form>
  <div class="filters"><div><span class="sb-l">类型</span>${mk('type','','全部',f)}${D.types.map(t => mk('type',t.id,t.name,f)).join('')}</div>
   <div><span class="sb-l">体系</span>${mk('sys','','全部',sf)}${D.systems.map(s => mk('sys',s,s,sf)).join('')}</div></div>
  <p class="small">共 ${res.length} 个结果。搜字号、别名也能命中（如“玄德”）。</p>
  <ul class="results">${res.map(i => `<li><a class="${i.stub?'red':''}" href="${i.href}"><b>${hl(i.name, kw)}</b></a> <span class="tp">${esc(types[i.type].name)}</span> ${i.systems.map(sysChip).join(' ')}${i.alias.length?` <small>别名：${hl(i.alias.join('、'), kw)}</small>`:''}</li>`).join('') || '<li class="none">没有结果。可以去 <a href="#/categories">分类</a> 看看，或这个词条暂未收录。</li>'}</ul>`, '搜索');
  $('#sform').addEventListener('submit', ev => { ev.preventDefault(); location.hash = '#/search?' + new URLSearchParams(Object.assign({}, q, {q:$('#sq').value.trim()})).toString(); });
}
function hl(t, k) { const s = esc(t); if (!k) return s; const ek = esc(k); return s.split(ek).join('<mark>' + ek + '</mark>'); }

/* ---------- 页面：阅读指南 / 模板说明 / 404 ---------- */
function viewAbout() {
  page(`${crumbs([['首页','#/'],['阅读指南']])}<div class="title"><h1>阅读指南</h1></div><div class="rest guide">
  <p><b>当前收录：${esc(D.meta.dataset)}，内容待人工核对。</b>每条记载都附原文引文和段落编号 ¶。</p>
  <h2>1. 每句话后面的徽章</h2>
  <p>句子后面的 ${layerTag('L3')} 表示它的来源层级，点开看出处（作品、版本、段落、原文引文）。多个来源会并排显示多个层级。<span class="sgm">≈</span> 表示与另一条出自同一来源。没有出处的条目显示 <span class="lt L0">无出处</span>。</p>
  <h2>2. 来源层级</h2><ul class="layers wide">${D.layers.map(l => `<li>${layerTag(l.id)} <b>${esc(l.name)}</b><small>${esc(l.eg)}</small></li>`).join('')}</ul>
  <h2>3. 知识体系</h2><p>${D.systems.map(sysChip).join(' ')}　体系决定“这一条属于哪套知识”。目前以“演义”体系为主，部分地点补充了“研究”体系下的网络百科说明；切到尚未整理的体系时会写“尚未整理”，<b>这不代表历史或作品里没有</b>。</p>
  <h2>4. 状态</h2><p>${D.statuses['知识'].map(stChip).join(' ')}　“已知”仅表示<b>原文里明确这样写</b>，不代表史实；指代需要推断的写“推定”。</p>
  <h2>5. 普通阅读 / 研究模式</h2><p>研究模式在每句话后直接展开出处与引文，并显示原文覆盖、文献索引等核对用内容；普通模式只留徽章。</p>
  <h2>6. 异写与指代提示</h2><p>原文中出现的同名异写与指代不明处（如“朱隽 / 朱儁”“封谞 / 封胥”“段圭 / 段珪”“何曲 / 何苗”“丁原 / 丁建阳”“相国 / 丞相”“丈八点钢矛 / 丈八蛇矛”）放在“争议 / 异写”里，仅是同一部作品内的提示。</p>
  <h2>7. 目前没有的内容</h2><p>没有 AI 问答、时间轴动画、地图、关系图谱，也没有历史 / 民间 / 游戏层的数据。</p></div>`, '阅读指南');
}
function view404() { page(`<div class="title"><h1>没有找到这一页</h1></div><div class="rest"><p>这个地址没有对应的页面（目前只收录了${esc(D.meta.dataset.replace(/（[^）]*）$/, ''))}的条目）。<a href="#/">回首页</a>　<a href="#/categories">看分类</a></p></div>`, '未找到'); }

/* ---------- 出处抽屉 ---------- */
function openDrawer(id) {
  const r = REG[id]; if (!r) return;
  const label = r.rel ? `${r.rel}：${(r.o&&r.o.t)||''}` : (r.name || r.text || r.target || r.id);
  const evs = r.ev || [];
  $('#drawerBody').innerHTML = `
   <p class="d-t">${rich(String(label).slice(0,120))}</p>
   <p>${r.sys||r.system?sysChip(r.sys||r.system):''} ${r.st?stChip(r.st):''}</p>
   ${r.sg ? `<div class="callout">与另一条出自同一来源：<b>${esc(r.sg.split(' · ').pop())}</b><br><small>${esc((sgs[r.sg.split(' · ').pop()]||{}).desc||'')}</small></div>` : ''}
   <h4>出处（${evs.length}）</h4>
   ${evs.length ? evs.map(v => { const p = passages[v.p];
     if (!p) {
       const s = v.src && byId[v.src]; const layer = (s && s.layer) || v.layer || 'L5'; const li = layerInfo[layer];
       return `<div class="evc"><div class="evc-h">${layerTag(layer)} <b>${esc(li.name)}</b></div>
         <dl><dt>作品</dt><dd>${s ? `<a href="#/source/${s.id}">${esc(s.name)}</a>` : esc(v.loc||'网络百科')}</dd>
         <dt>网址</dt><dd>${evUrl(v) || '—'}</dd>
         <dt>支持性质</dt><dd>${esc(v.support || '网络百科')}</dd>
         ${v.quote ? `<dt>引文</dt><dd class="quote">「${esc(v.quote)}」</dd>` : ''}</dl></div>`;
     }
     const s = byId[p.src], li = layerInfo[s.layer];
     return `<div class="evc"><div class="evc-h">${layerTag(s.layer)} <b>${esc(li.name)}</b></div>
       <dl><dt>作品</dt><dd><a href="#/source/${s.id}">${esc(s.name)}</a></dd>
       <dt>版本</dt><dd>${rich(s.editions.find(e=>e.id===p.edn).name)}</dd>
       <dt>位置</dt><dd><a href="#/source/${s.id}" data-goto="p-${p.id}">${esc(v.loc)}</a> · ${esc(p.kind)}</dd><dt>支持性质</dt><dd>${esc(v.support)}</dd>
       <dt>引文</dt><dd class="quote">「${esc(v.quote)}」</dd></dl></div>`; }).join('')
     : '<div class="evc warn">暂无出处。</div>'}`;
  $('#drawer').hidden = false; $('#overlay').hidden = false; document.body.classList.add('lock'); $('#drawerClose').focus();
}
function closeDrawer() { $('#drawer').hidden = true; $('#overlay').hidden = true; document.body.classList.remove('lock'); }

/* ---------- 体系过滤 ---------- */
function applyFilter() {
  const app = $('#app'); app.dataset.filter = state.sys; document.body.classList.toggle('research', state.research);
  $$('.ib tr', app).forEach(tr => { tr.hidden = false; const it = $$('[data-sys]', tr); if (it.length && !it.some(el => el.offsetParent !== null)) tr.hidden = true; });
  $$('.sec', app).forEach(sec => {
    const items = $$('[data-sys]', sec); const note = $('.empty-sys', sec);
    const vis = items.filter(el => el.offsetParent !== null).length;
    if (state.sys !== 'all' && items.length && !vis) { note.hidden = false; note.textContent = `「${state.sys}」体系下，这一部分尚未整理。这不代表历史或作品里没有。`; }
    else note.hidden = true;
  });
  markIntroOverflow();
}

/* ---------- 路由 ---------- */
function route() {
  closeDrawer();
  const raw = location.hash.replace(/^#\/?/, ''); const [path, qs] = raw.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || '')); const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  const [a, b] = seg;
  if (!a) viewHome();
  else if (a === 'person') viewPerson(b);
  else if (['event','place','object','force','office','lore','source','game','dispute'].includes(a)) viewEntity(a, b);
  else if (a === 'category') viewCategory(b, q);
  else if (a === 'categories') viewCategories();
  else if (a === 'layer') viewLayer(b);
  else if (a === 'search') viewSearch(q);
  else if (a === 'compare') viewCompare(b);
  else if (a === 'about' || a === 'template') viewAbout();
  else view404();
  $('#nav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded','false');
  window.scrollTo(0, 0);
  const gt = q.goto; if (gt) goTo(gt);
}
function goTo(id) { const el = document.getElementById(id); if (el) { el.scrollIntoView({behavior:'smooth', block:'center'}); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); } }

/* ---------- 事件绑定 ---------- */
document.addEventListener('click', ev => {
  const more = ev.target.closest('[data-more]');
  if (more) { ev.preventDefault(); const box = more.closest('.intro-box'); const clamp = $('.intro-clamp', box); const tr = more.closest('tr');
    const open = box.classList.toggle('open'); clamp.classList.toggle('open', open);
    if (tr) tr.classList.toggle('is-open', $$('.intro-box.open', tr).length > 0);
    more.textContent = open ? '收起' : '展开'; more.setAttribute('aria-expanded', open ? 'true' : 'false'); return; }
  const evf = ev.target.closest('[data-evf]');
  if (evf) { ev.preventDefault(); const box = evf.closest('.sec') || evf.closest('.rest') || $('#app'); applyEvTypeFilter(box, evf.dataset.evf); return; }
  const t = ev.target.closest('[data-ev],[data-sysf],[data-goto]'); if (!t) return;
  if (t.dataset.ev) { ev.preventDefault(); openDrawer(t.dataset.ev); }
  else if (t.dataset.sysf) { state.sys = t.dataset.sysf; store.set('sg.sys', state.sys); $$('.sbtn').forEach(b => b.classList.toggle('on', b.dataset.sysf === state.sys)); applyFilter(); }
  else if (t.dataset.goto) {
    ev.preventDefault(); const id = t.dataset.goto;
    if (t.tagName === 'A' && t.getAttribute('href') && t.getAttribute('href') !== '#' && location.hash.indexOf(t.getAttribute('href')) === -1) { location.hash = t.getAttribute('href') + '?goto=' + id; closeDrawer(); }
    else { closeDrawer(); goTo(id); }
  }
});
document.addEventListener('change', ev => { if (ev.target.id === 'rmode') { state.research = ev.target.checked; store.set('sg.research', state.research ? '1' : '0'); applyFilter(); } });
$('#drawerClose').addEventListener('click', closeDrawer); $('#overlay').addEventListener('click', closeDrawer);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { closeDrawer(); $('#suggest').hidden = true; } });
$('#themeBtn').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'classic' ? 'modern' : 'classic'));
$('#menuBtn').addEventListener('click', () => { const n = $('#nav'); const o = n.classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); });
$('#hsearch').addEventListener('submit', ev => { ev.preventDefault(); $('#suggest').hidden = true; location.hash = '#/search?q=' + encodeURIComponent($('#q').value.trim()); });
$('#q').addEventListener('input', () => {
  const v = $('#q').value.trim(), box = $('#suggest'); if (!v) { box.hidden = true; return; }
  const r = doSearch(v).slice(0, 6);
  box.innerHTML = r.length ? r.map(i => `<a href="${i.href}">${hl(i.name, v)} <small>${esc(types[i.type].name)} · ${i.systems.join(' / ')}</small></a>`).join('') + `<a class="all" href="#/search?q=${encodeURIComponent(v)}">查看全部结果 →</a>` : '<span class="none">没有匹配，可能暂未收录</span>';
  box.hidden = false;
});
document.addEventListener('click', ev => { if (!ev.target.closest('#hsearch')) $('#suggest').hidden = true; });
$('#suggest').addEventListener('click', () => { $('#suggest').hidden = true; $('#q').value = ''; });
window.addEventListener('hashchange', route);
function setHH(){ document.documentElement.style.setProperty('--hh', $('.top').offsetHeight + 'px'); }
window.addEventListener('resize', () => { setHH(); markIntroOverflow(); }); setHH();
setTheme(store.get('sg.theme') || 'modern');
route();
window.__SG = { D, REG, byId, uniMap, relatedPeople, eventPeople, officePeople, lorePeople };  // 便于控制台调试
})();

/* ===== 版本更新历史 ===== */
(function () {
  'use strict';
  const $ = (q, r) => (r || document).querySelector(q);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const CL = window.SANGUO_CHANGELOG, btn = $('#clogBtn'), box = $('#clog'), ov = $('#clogOverlay');
  if (!CL || !btn || !box) return;
  const tz = CL.tz || 'Europe/Berlin';
  const fmt = iso => { try { return new Intl.DateTimeFormat('zh-CN', { timeZone: tz, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false }).format(new Date(iso)).replace(/\//g,'-'); } catch (e) { return iso; } };
  const shaLinks = a => a.map(x => `<a href="${CL.repo}/commit/${esc(x)}" target="_blank" rel="noopener"><code>${esc(x)}</code></a>`).join(' + ');
  let opener = null;
  function render() {
    $('#clogBody').innerHTML = `<p class="cl-tip">时间为柏林时间。</p>` +
      CL.versions.map(v => `<article class="cl-v"><div class="cl-vh"><span class="cl-ver">${esc(v.ver)}</span><span class="cl-t">${esc(v.title)}</span><span class="cl-time">${esc(fmt(v.time))}</span></div>
        <ul>${(v.notes||[]).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
        ${(v.commits||[]).length ? `<ul class="cl-c ro">${v.commits.map(c => `<li>${shaLinks(c.sha)} ${esc(c.msg)}<span class="tm">${esc(fmt(c.time))}${c.note ? ` · <span class="nt">${esc(c.note)}</span>` : ''}</span></li>`).join('')}</ul>` : ''}
      </article>`).join('') + `<a class="cl-all ro" href="${CL.commitsUrl}" target="_blank" rel="noopener">查看全部提交 →</a>`;
  }
  function openCl() { render(); opener = document.activeElement; box.hidden = false; ov.hidden = false; document.body.classList.add('lock'); $('#clogBody').scrollTop = 0; $('#clogClose').focus(); }
  function closeCl() { if (box.hidden) return; box.hidden = true; ov.hidden = true; document.body.classList.remove('lock'); if (opener && opener.focus) opener.focus(); }
  btn.addEventListener('click', openCl);
  $('#clogClose').addEventListener('click', closeCl); ov.addEventListener('click', closeCl);
  document.addEventListener('keydown', ev => {
    if (box.hidden) return;
    if (ev.key === 'Escape') { closeCl(); return; }
    if (ev.key === 'Tab') { const f = [...box.querySelectorAll('a[href],button')]; if (!f.length) return; const first = f[0], last = f[f.length-1];
      if (ev.shiftKey && (document.activeElement === first || document.activeElement === box)) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); } }
  });
})();
