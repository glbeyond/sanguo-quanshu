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
const cmps = {}; D.comparisons.forEach(c => cmps[c.id] = c);
const sgs = {}; D.sgroups.forEach(g => sgs[g.id] = g);
const types = {}; D.types.forEach(t => types[t.id] = t);
const layerInfo = {}; D.layers.forEach(l => layerInfo[l.id] = l);
const uniMap = {}; D.entities.forEach(e => { if (e.uni) (uniMap[e.uni] = uniMap[e.uni] || []).push(e); });
const REG = {};  // 所有可点开出处的记录
[['statements'],['participations'],['careers'],['holdings'],['quantities']].forEach(([k]) => (D[k]||[]).forEach(r => REG[r.id] = r));
D.entities.forEach(e => REG[e.id] = e);
D.comparisons.forEach(c => c.cols.forEach((col,i) => { col.id = c.id+'#'+i; col.ev = [{p:col.p, loc:'第一回 ¶'+passages[col.p].n, quote:col.text, support:'直接记载'}]; col.st = col.status; REG[col.id] = col; }));
D.entities.filter(e => e.claims).forEach(d => d.claims.forEach((c,i) => { c.id = d.id+'#'+i; c.ev=[{p:c.p,loc:'第一回 ¶'+passages[c.p].n,quote:c.text,support:'直接记载'}]; c.st='待核对'; REG[c.id]=c; }));
const REL_REVERSE = {}; (D.relTypes || []).forEach(r => REL_REVERSE[r.rel] = r.rev);
const STATUS_TIP = { '已知':'文本中明确记载（不等于史实）', '推定':'由来源推断', '有争议':'来源之间冲突', '史料不详':'已查范围内无可靠记载', '尚未整理':'尚未核对（默认值）', '待核对':'尚未核对' };

/* ---------- 小工具 ---------- */
function rich(s) {  // 转义 + [[id|文字]] 内链 + 〔占位〕高亮
  return esc(s).replace(/\[\[([A-Z]{3}-[A-Z0-9-]+)\|([^\]]+)\]\]/g, (m,id,t) => `<a class="${isStub(id)?'red':''}" href="${href(id)}">${t}</a>`)
               .replace(/〔([^〕]*)〕/g, '<span class="ph">〔$1〕</span>');
}
function isStub(id){ const e = byId[id]; return !!(e && e.stub); }
function href(id) {
  if (/^UNI-/.test(id)) return '#/person/' + id;
  if (/^CMP-/.test(id)) return '#/compare/' + id;
  if (/^BAT-/.test(id)) return '#/batch/' + id;
  const e = byId[id]; if (!e) return '#/';
  return e.type === 'person' ? '#/person/' + e.uni : '#/' + e.type + '/' + id;
}
function nameOf(id) { if (/^UNI-/.test(id)) return (uniMap[id]||[{name:id}])[0].name; return byId[id] ? byId[id].name : id; }
function A(id, text) { return `<a class="${isStub(id)?'red':''}" href="${href(id)}">${esc(text || nameOf(id))}</a>`; }
const layerTag = l => `<span class="lt ${l}" title="${esc(l)} ${esc(layerInfo[l].name)}">${l}</span>`;
const sysChip = s => `<span class="sys" data-c="${esc(s)}">${esc(s)}</span>`;
const stChip = s => `<span class="stc" data-s="${esc(s)}" title="${esc(STATUS_TIP[s]||'')}">${esc(s)}</span>`;
const rsChip = s => `<span class="stc" data-s="${esc(s)}" title="审核状态">审核：${esc(s)}</span>`;
function layersOf(r) {
  const set = new Set();
  (r.ev||[]).forEach(v => { const p = passages[v.p]; if (p) set.add(byId[p.src].layer); });
  return Array.from(set).sort();
}
function badge(r) {  // 层级徽章：点开出处
  const ls = layersOf(r);
  const inner = ls.length ? ls.map(layerTag).join('') : '<span class="lt L0" title="尚无出处">无出处</span>';
  return `<button type="button" class="evb" data-ev="${esc(r.id)}" aria-label="查看出处">${inner}${r.sg?'<span class="sgm" title="同源标记">≈</span>':''}</button>`;
}
function cite(r) {
  return '<span class="cite">' + (r.ev||[]).map(v => { const p = passages[v.p]; if(!p) return ''; const s = byId[p.src];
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
  return `<section class="sec" id="s-${id}" data-title="${esc(title)}"><h2>${esc(title)}${opts.note?`<small class="h2n">${opts.note}</small>`:''}</h2>${body}<p class="empty-sys" hidden></p></section>`;
}
function toc(secs) {
  return `<nav class="toc" aria-label="目录"><b>目录</b><ol>${secs.map(s => `<li><a href="#" data-goto="s-${s[0]}">${esc(s[1])}</a></li>`).join('')}</ol></nav>`;
}
function infoRow(k, v) { return `<tr><th>${esc(k)}</th><td>${v}</td></tr>`; }
function crumbs(list) { return `<nav class="crumbs" aria-label="面包屑">${list.map(c => c[1] ? `<a href="${c[1]}">${esc(c[0])}</a>` : `<span>${esc(c[0])}</span>`).join(' › ')}</nav>`; }
function demoTag() { return `<span class="demo-tag" title="${esc(D.meta.notice)}">${esc(D.meta.dataset.replace(/（.*）/,''))} · 待人工核对</span>`; }
function page(html, title) { $('#app').innerHTML = html; document.title = (title ? title + ' · ' : '') + '三国全书'; applyFilter(); }
function table(head, rows, cls) {
  return `<div class="tw"><table class="tbl ${cls||''}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
function noRec(t) { return `<p class="none">${t}</p>`; }
function statusCell(r) { return stChip(r.st); }

/* ---------- 对照组 ---------- */
function compareBlock(c, full) {
  const dsp = c.dispute ? ` · <a href="${href(c.dispute)}">相关争议 ${esc(c.dispute)}</a>` : '';
  return `<div class="cmp" id="${c.id}"><div class="cmp-h"><b>${rich(c.obj)}</b> <span class="idc">${c.id}</span>${dsp}${full?'':` · <a href="#/compare/${c.id}">单独查看</a>`}</div>
   <div class="cmp-cols">${c.cols.map(col => { const p = passages[col.p]; const s = byId[p.src];
     return `<div class="ccol" data-sys="${esc(col.sys)}"><div class="ccol-h">${layerTag(s.layer)} ${sysChip(col.sys)} <a href="#/source/${s.id}">${esc(s.name)}</a></div>
      <p class="cc-t">${rich(col.text)} ${badge(col)}${cite(col)}</p>
      <dl><dt>差异</dt><dd><span class="diff">${rich(col.diff)}</span></dd><dt>同源</dt><dd>${rich(col.sg)}</dd><dt>段落</dt><dd><code>${esc(p.id)}</code></dd></dl></div>`; }).join('')}</div>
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
  return list.map(d => `<div class="dcard"><a href="${href(d.id)}"><b>${esc(d.name)}</b></a> ${stChip(d.st)} <span class="idc">${d.id}</span><br><small>${rich(d.f['问题描述'])} · 当前处理：${rich(d.f['当前处理'])}</small></div>`).join('');
}

/* ---------- 文献索引（自动汇总） ---------- */
function litIndex(records) {
  const m = {};
  records.forEach(r => (r.ev||[]).forEach(v => { const p = passages[v.p]; if (!p) return; const s = byId[p.src];
    (m[s.id] = m[s.id] || { s, ps: {} }); (m[s.id].ps[p.id] = (m[s.id].ps[p.id]||0) + 1); }));
  const arr = Object.values(m).sort((a,b) => a.s.layer.localeCompare(b.s.layer));
  if (!arr.length) return noRec('尚无出处记录。');
  return table(['层级','作品','本页引用的段落（引用条数）'], arr.map(x => `<tr data-sys="${esc(x.s.system)}"><td>${layerTag(x.s.layer)}</td><td><a href="#/source/${x.s.id}">${esc(x.s.name)}</a></td><td>${Object.entries(x.ps).map(([p,n]) => `<a href="#/source/${x.s.id}" data-goto="p-${p}"><code>${esc(p)}</code></a> ×${n}`).join('　')}</td></tr>`));
}
function metaBox(e, extra) {
  return `<div class="meta"><span>编号 <code>${esc(e.id)}</code></span>${e.uni?`<span>统一入口 <code>${esc(e.uni)}</code></span>`:''}<span>来源批次 ${e.batch?`<a href="#/batch/${e.batch}">${esc(e.batch)}</a>`:'—'}</span><span>知识状态 ${stChip(e.st)}</span><span>${rsChip(e.rs)}</span>${extra||''}</div>`;
}

/* ---------- 参与记录 / 战绩（自动汇总） ---------- */
function evLevel(e) { const m = /^(战争|战役|战斗|个人交锋|军事行动|个人事件|政治事件|异象事件|社会事件)/.exec(e.f['类型'] || ''); return m ? m[1] : '其他'; }
const MIL = ['战争','战役','战斗','个人交锋'];
function parTable(rows, by) {
  return table(by === 'person' ? ['事件','类型','体系','角色','功劳归属','结果','出处'] : ['人物','体系','角色','功劳归属','结果','出处'],
    rows.map(r => { const ev_ = byId[r.event];
      return by === 'person'
      ? `<tr data-sys="${esc(r.sys)}"><td>${A(r.event)}</td><td>${esc(ev_.f['类型'].replace(/〔[^〕]*〕/g,''))}${MIL.includes(evLevel(ev_))?'':' <small class="nm">非军事，不计战绩</small>'}</td><td>${sysChip(r.sys)}</td><td>${rich(r.role)}</td><td>${rich(r.credit)}</td><td>${rich(r.result)}</td><td>${badge(r)}${cite(r)}</td></tr>`
      : `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.role)}</td><td>${rich(r.credit)}</td><td>${rich(r.result)}</td><td>${badge(r)}${cite(r)}</td></tr>`; }));
}
function recordSummary(rows) {
  const mil = rows.filter(r => MIL.includes(evLevel(byId[r.event])));
  if (!mil.length) return `<div class="summ">已收录的军事类参与记录：<b>0</b> 条。</div>`;
  const out = [];
  D.systems.forEach(s => {
    const rs = mil.filter(r => r.sys === s); if (!rs.length) return;
    const lv = MIL.map(l => [l, rs.filter(r => evLevel(byId[r.event]) === l).length]).filter(x => x[1]);
    out.push(`<div class="sbox" data-sys="${s}">${sysChip(s)} <b>${rs.length}</b> 条　${lv.map(x => x[0]+' '+x[1]).join(' · ')}　（各条结果见下表，原样摘录）</div>`);
  });
  return `<div class="summ"><div class="summ-t">自动汇总（由下方参与记录统计，无需手写）</div>${out.join('')}
   <p class="note">口径：各体系分开计数、<b>不相加</b>；战争 / 战役 / 战斗分层计数、不重复累计；只统计已收录的记录，<b>不代表此人完整战绩</b>。</p></div>`;
}

/* ---------- 页面：首页 ---------- */
function typeCount(t) { return t === 'person' ? Object.keys(uniMap).filter(u => uniMap[u].some(e => e.type==='person')).length : D.entities.filter(e => e.type === t).length; }
function coverage() {
  const cnt = {}; Object.values(REG).forEach(r => (r.ev||[]).forEach(v => { if (r.type === 'source') return; cnt[v.p] = (cnt[v.p]||0) + 1; }));
  return D.passages.map(p => ({ p, n: cnt[p.id] || 0 }));
}
function viewHome() {
  const stubs = D.entities.filter(e => e.stub);
  const open = D.entities.filter(e => e.type === 'dispute');
  const batches = D.batches.slice().reverse();
  const src = D.entities.find(e => e.type === 'source');
  const cov = coverage(); const maxn = Math.max.apply(null, cov.map(c => c.n)) || 1;
  const nStm = D.statements.length, nRec = D.participations.length + D.careers.length + D.holdings.length + D.quantities.length;
  const html = `
  <section class="hero">
    <h1>每一句话，都看得见出处</h1>
    <p class="sub">当前数据：${esc(D.meta.dataset)}，待人工核对。每条陈述都带来源层级（L1–L5）和第一回的段落编号与原文引文，点开即见出处。</p>
    <form class="bigsearch" id="bigsearch" autocomplete="off"><input id="bq" type="search" placeholder="试试：刘备、玄德、桃园、青龙偃月刀、曹操…" aria-label="搜索全站"><button type="submit">搜索</button></form>
    <div class="quick">快速入口：${D.meta.featured.map(f => A(f[0], f[1])).join(' · ')}</div>
  </section>

  <section class="blk"><h2>分类入口<small class="h2n">${esc(D.meta.dataset)}</small></h2>
    <div class="cards">${D.types.map(t => `<a class="card" href="#/category/${t.id}"><b>${esc(t.name)}</b><span class="n">${typeCount(t.id)}</span><small>${esc(t.desc)}</small></a>`).join('')}</div>
    <p class="small stats">本回共录入 ${D.entities.length} 条资料、${nStm} 条通用陈述、${D.participations.length} 条参与记录、${D.careers.length} 条履历、${D.holdings.length} 条持有记录、${D.quantities.length} 条数量记录；原文 ${D.meta.paragraphs} 段。</p>
  </section>

  <section class="blk two">
    <div><h2>最近录入</h2>
      ${batches.map(b => { const s = byId[b.src]; const es = D.entities.filter(e => e.batch === b.id);
        const by = {}; es.forEach(e => by[e.type] = (by[e.type]||0) + 1);
        return `<div class="bat"><div class="bat-h"><a href="#/batch/${b.id}"><b>${esc(b.id)}</b></a> ${layerTag(b.layer)} ${sysChip(b.system)} ${rsChip(b.status)} <span class="ph2">${esc(b.date)}</span></div>
        <div class="bat-s">${A(s.id)} · ${rich(b.scope)}</div>
        <div class="bat-e">${D.types.filter(t => by[t.id]).map(t => `<a href="#/category/${t.id}">${esc(t.name)} ${by[t.id]}</a>`).join(' · ')}</div>
        <div class="bat-s small">${rich(b.note)}</div></div>`; }).join('')}
      <h3>录入的人物（部分）</h3>
      <div class="chips">${Object.keys(uniMap).slice(0, 14).map(u => `<a href="#/person/${u}">${esc(uniMap[u][0].name)}</a>`).join('')}<a class="more" href="#/category/person">全部 ${typeCount('person')} 位 →</a></div>
      <p class="more"><a href="#/source/${src.id}">查看原文与段落索引 →</a></p>
    </div>
    <div>
      <h2>来源层级</h2>
      <ul class="layers">${D.layers.map(l => { const n = D.entities.filter(e => e.layer === l.id && e.type !== 'source').length; return `<li><a href="#/layer/${l.id}">${layerTag(l.id)} <b>${esc(l.name)}</b> <span class="cnt">${n ? n + ' 条' : '尚未录入'}</span></a><small>${esc(l.eg)}</small></li>`; }).join('')}</ul>
      <h2 class="h2s">知识体系</h2>
      <div class="syss">${D.systems.map(s => { const n = D.entities.filter(e => e.system === s && e.type !== 'source').length; return `<a href="#/search?sys=${encodeURIComponent(s)}">${sysChip(s)}<small>${n ? n : '尚未整理'}</small></a>`; }).join('')}</div>
      <p class="small">目前只录入了“演义”体系的一部作品；历史、民间、艺术、游戏、研究各页签显示“尚未整理”，不代表没有。</p>
    </div>
  </section>

  <section class="blk"><h2>原文覆盖<small class="h2n">${D.meta.paragraphs} 段</small></h2>
    <div class="covgrid">${cov.map(c => `<a href="#/source/${src.id}?goto=p-${c.p.id}" style="--a:${(0.12 + 0.88 * c.n / maxn).toFixed(2)}" title="¶${c.p.n} ${esc(c.p.topic)} · ${c.n} 条记录引用"><b>¶${c.p.n}</b><small>${c.n}</small></a>`).join('')}</div>
    <p class="small">每个格子是原文一段，数字是引用它的记录数；颜色越深，这一段被抽取得越多。</p>
  </section>

  <section class="blk two">
    <div><h2>待建设词条<small class="h2n">红链接</small></h2>
      ${stubs.length ? '<ul class="plain">' + stubs.map(s => `<li>${A(s.id)} ${sysChip(s.system)}</li>`).join('') + '</ul>' : '<p class="none">暂无。被引用却尚未建页的词条会出现在这里。</p>'}</div>
    <div><h2>争议 / 异写提示</h2>${disputeCards(open)}<p class="more"><a href="#/category/dispute">全部 →</a></p></div>
  </section>`;
  page(html, '首页');
  const f = $('#bigsearch'); f.addEventListener('submit', ev => { ev.preventDefault(); location.hash = '#/search?q=' + encodeURIComponent($('#bq').value.trim()); });
}

/* ---------- 页面：人物（统一入口） ---------- */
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
  const aliases = Array.from(new Set(per.reduce((a,e) => a.concat(e.aliases), [])));
  const tags = per.map(e => ({sys:e.system, t:e.f['身份标签'], r:e}));
  const evIds = parts.map(r => r.event);
  const cs = cmpFor([uni].concat(perIds, evIds));
  const dsp = disputesFor(cs);
  const sysPresent = new Set(ids_.map(e => e.system));
  const idChips = ['历史','演义','民间','艺术','游戏'].map(s => {
    const es = ids_.filter(e => e.system === s);
    return es.length ? es.map(e => `<a class="idchip on" data-sys="${s}" href="#/${e.type==='game'?'game/'+e.id:'person/'+uni}" title="${esc(e.id)}">${sysChip(s)}<code>${esc(e.id)}</code></a>`).join('')
                     : `<span class="idchip off" title="该体系尚未整理（不代表没有）">${sysChip(s)}<em>尚未整理</em></span>`; }).join('');

  const infoFacts = ['字','小字','称号','籍贯','居地','年龄','外貌'].map(k => {
    const fs = facts.filter(f => f.rel === k); if (!fs.length) return '';
    return infoRow(k, fs.map(f => `<div class="irow" data-sys="${esc(f.sys)}">${sysChip(f.sys)} ${rich(f.o.t)} ${badge(f)}${cite(f)}</div>`).join(''));
  }).join('');
  const info = `<aside class="infobox"><div class="ib-t">${esc(name)}</div>
    <div class="ib-sub">人物 · 统一入口</div>
    <table class="ib">
      ${infoRow('统一编号', `<code>${esc(uni)}</code>`)}
      ${infoRow('体系分身', `<div class="idchips">${idChips}</div>`)}
      ${aliases.length ? infoRow('别名 / 字号', aliases.map(esc).join('、')) : ''}
      ${tags.map(t => infoRow('身份标签', `<div class="irow" data-sys="${esc(t.sys)}">${sysChip(t.sys)} ${rich(t.t)} ${badge(t.r)}${cite(t.r)}</div>`)).join('')}
      ${infoFacts}
    </table>
    <p class="ib-n">同名而不同体系的“分身”各自独立记录、各有出处；本页只是把它们并列在一起。</p></aside>`;

  const secs = [['fact','基本资料与事迹'],['rec','参与记录与战绩'],['car','履历'],['hld','持有器物'],['rel','人物关系'],['game','游戏设定'],['cmp','来源对照'],['dsp','相关争议'],['lit','文献索引'],['edit','编辑信息']];
  const lead = `<div class="lead">
    ${leads.map(s => `<p class="lp" data-sys="${esc(s.sys)}">${sysChip(s.sys)} ${stmtLine(s)}</p>`).join('')}
    ${toc(secs)}</div>`;

  const rest = [
    section('fact','基本资料与事迹', facts.length ? table(['关系 / 属性','内容','状态','出处'], facts.map(f => `<tr data-sys="${esc(f.sys)}"><td>${esc(f.rel)}</td><td>${rich(f.o.t)}${f.q?` <small class="q">（${rich(f.q)}）</small>`:''}</td><td>${stChip(f.st)}</td><td>${badge(f)}${cite(f)}</td></tr>`)) : noRec('尚无陈述。'), {note:'每行一条陈述，均带出处'}),
    section('rec','参与记录与战绩', recordSummary(parts) + (parts.length ? parTable(parts.slice().sort((a,b)=>a.sys.localeCompare(b.sys)),'person') : noRec('尚无参与记录。')), {note:'自动汇总'}),
    section('car','履历', (cars.length||carsRev.length) ? table(['体系','对象 / 官职 / 势力','类型','时期','出处'],
        cars.map(r => `<tr data-sys="${esc(r.sys)}"><td>${sysChip(r.sys)}</td><td>${rich(r.target)}</td><td>${rich(r.rtype)}</td><td>${rich(r.period)}</td><td>${badge(r)}${cite(r)}</td></tr>`)
        .concat(carsRev.map(r => `<tr data-sys="${esc(r.sys)}" class="revrow"><td>${sysChip(r.sys)}</td><td>${A(r.who)} <small>（对方履历反推）</small></td><td>${rich(r.rtype)}</td><td>${rich(r.period)}</td><td>${badge(r)}${cite(r)}</td></tr>`))) : noRec('尚无履历记录。'), {note:'势力、主从、官职'}),
    section('hld','持有器物', hlds.length ? table(['器物','体系','方式','时间','出处'], hlds.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.obj)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.how)}</td><td>${rich(r.time)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) : noRec('尚无持有记录。'), {note:'自动汇总'}),
    section('rel','人物关系', (rels.length||rev.length) ? table(['体系','关系','对象','出处'],
        rels.map(s => `<tr data-sys="${esc(s.sys)}"><td>${sysChip(s.sys)}</td><td>${esc(s.rel)} ${s.st==='有争议'?stChip('有争议'):''}</td><td>${rich(s.o.t)}</td><td>${badge(s)}${cite(s)}</td></tr>`)
        .concat(rev.map(s => `<tr data-sys="${esc(s.sys)}" class="revrow"><td>${sysChip(s.sys)}</td><td>${esc(REL_REVERSE[s.rel]||('被'+s.rel))} ${s.st==='有争议'?stChip('有争议'):''}</td><td>${A(subjOf(s))} <small>（由对方记录自动反推）</small></td><td>${badge(s)}${cite(s)}</td></tr>`))) : noRec('尚无关系记录。')),
    section('game','游戏设定', games.length ? table(['游戏条目','体系','说明'], games.map(g => `<tr data-sys="游戏"><td>${A(g.id)}</td><td>${sysChip('游戏')}</td><td>${rich(g.f['属性 / 技能（原样）'])} ${badge(g)}</td></tr>`)) + '<p class="note">游戏设定独立成层，只并列展示，不参与历史事实判断。</p>' : noRec('尚无游戏条目。'), {note:'独立成层'}),
    section('cmp','来源对照', cs.length ? cs.map(c => compareBlock(c)).join('') : noRec('尚无对照组。'), {note:'同一件事，各来源怎么说'}),
    section('dsp','相关争议', dsp.length ? disputeCards(dsp) : noRec('暂无。')),
    section('lit','文献索引', litIndex(stmts.concat(per, parts, cars, hlds)), {note:'自动汇总'}),
    section('edit','编辑信息', per.concat(games).map(e => metaBox(e)).join(''))
  ].join('');

  page(`${crumbs([['首页','#/'],['人物','#/category/person'],[name]])}
    <div class="title"><h1>${esc(name)}</h1>${demoTag()}</div>
    ${sysbar()}
    <article class="entry">${lead}${info}<div class="rest">${rest}</div></article>`, name);
}
function subjOf(s) { const e = byId[s.s]; return e.type === 'person' ? e.uni : e.id; }

/* ---------- 页面：通用词条（事件 / 地点 / 器物 / 势力 / 官职 / 典故 / 游戏） ---------- */
function infoboxGeneric(e) {
  const rows = Object.entries(e.f).map(([k,v]) => infoRow(k, rich(v))).join('');
  return `<aside class="infobox"><div class="ib-t">${esc(e.name)}</div><div class="ib-sub">${esc(types[e.type].name)}${stubFlag(e)}</div>
   <table class="ib">${infoRow('编号', `<code>${esc(e.id)}</code>`)}${infoRow('体系 / 层级', sysChip(e.system) + ' ' + layerTag(e.layer))}${e.aliases.length?infoRow('别名', e.aliases.map(esc).join('、')):''}${rows}
   ${infoRow('本条出处', e.ev.length ? badge(e)+cite(e) : '—')}</table>
   <p class="ib-n">信息框字段来自录入模板；整条的出处徽章在最后一行，逐句出处见正文。</p></aside>`;
}
function stubFlag(e) { return e.stub ? ' · 待建设' : ''; }
function stmtParagraphs(e) {
  return D.statements.filter(s => s.s === e.id && s.desc).map(s => `<p class="lp" data-sys="${esc(s.sys)}">${sysChip(s.sys)} ${stmtLine(s)}</p>`).join('');
}
function otherStmts(e) {
  const mine = D.statements.filter(s => s.s === e.id && !s.desc);
  const rev = D.statements.filter(s => s.o.ref === e.id);
  const rows = mine.map(s => `<tr data-sys="${esc(s.sys)}"><td>${sysChip(s.sys)}</td><td>${esc(s.rel)}</td><td>${rich(s.o.t)}${s.q?` <small>（${rich(s.q)}）</small>`:''}</td><td>${stChip(s.st)}</td><td>${badge(s)}${cite(s)}</td></tr>`)
    .concat(rev.map(s => `<tr data-sys="${esc(s.sys)}" class="revrow"><td>${sysChip(s.sys)}</td><td>${esc(REL_REVERSE[s.rel]||('被'+s.rel))}</td><td>${A(subjOf(s))} <small>（反向关联自动生成）</small></td><td>${stChip(s.st)}</td><td>${badge(s)}${cite(s)}</td></tr>`));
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
       <p class="note">战争 → 战役 → 战斗 → 个人交锋按层级挂接；每一层各自有参与记录，统计时分层计数、不重复累计。</p>`));
    if (parts.length || true) { secs.push(['par','参与记录']); body.push(section('par','参与记录', parts.length ? parTable(parts,'event') : noRec('尚无参与记录。'), {note:'人物页的战绩由此自动汇总'})); }
    if (q.length) { secs.push(['qty','数量记录']); body.push(section('qty','数量记录', table(['对象','数值','口径','是否争议','体系','出处'], q.map(r => `<tr data-sys="${esc(r.sys)}"><td>${rich(r.target)}</td><td>${rich(r.value)}</td><td>${rich(r.basis)}</td><td>${rich(r.dispute)}</td><td>${sysChip(r.sys)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) + '<p class="note">数字必须带口径（宣称 / 实际 / 估计…），不同来源的数字不直接合并。</p>')); }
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
       <p class="note">地点的“所属行政区”和“现代对应”分开记，并标时期与精度；精度不足不填坐标。</p>`));
    recs = recs.concat(ppl);
  }
  if (type === 'object') {
    const h = D.holdings.filter(r => r.obj === e.id); recs = recs.concat(h);
    secs.push(['hld','持有记录']); body.push(section('hld','持有记录', h.length ? table(['持有人','体系','方式','时间','状态','出处'], h.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.how)}</td><td>${rich(r.time)}</td><td>${stChip(r.st)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) : noRec('尚无持有记录。'), {note:'自动汇总到人物页'}));
  }
  if (type === 'force') {
    const mem = D.careers.filter(r => r.target.includes('[['+e.id+'|')); recs = recs.concat(mem);
    if (mem.length) { secs.push(['mem','成员 / 人员流动']); body.push(section('mem','成员 / 人员流动', table(['人物','体系','类型','时期','出处'], mem.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.rtype)}</td><td>${rich(r.period)}</td><td>${badge(r)}${cite(r)}</td></tr>`)))); }
  }
  if (type === 'office') {
    const holders = D.careers.filter(r => r.target.includes('[['+e.id+'|')); recs = recs.concat(holders);
    secs.push(['hold','任职记录']); body.push(section('hold','任职记录', holders.length ? table(['人物','体系','类型','时期','出处'], holders.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.rtype)}</td><td>${rich(r.period)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) : noRec('尚无任职记录。'), {note:'官职只放定义，任职放在人物履历里'}));
  }
  if (type === 'game') {
    const u = e.f['对应人物'].match(/\[\[(UNI-[A-Z0-9-]+)/); if (u) { secs.push(['gl','对应人物']); body.push(section('gl','对应人物', `<p>${A(u[1])} <small>（该人物页的“游戏设定”一节会列出本条目）</small></p><p class="note">游戏数据原样记录，不换算成历史事实，也不当作历史论据。</p>`)); }
  }
  const other = otherStmts(e);
  if (other) { secs.push(['rel','相关陈述与反向关联']); body.push(section('rel','相关陈述与反向关联', other)); }
  const cs = cmpFor([e.id].concat(D.entities.filter(x => x.parent === e.id).map(x => x.id), e.parent ? [e.parent] : []));
  if (cs.length) { secs.push(['cmp','来源对照']); body.push(section('cmp','来源对照', cs.map(c => compareBlock(c)).join(''), {note:'同一件事，各来源怎么说'})); }
  const dsp = disputesFor(cs);
  if (dsp.length) { secs.push(['dsp','相关争议']); body.push(section('dsp','相关争议', disputeCards(dsp))); }
  secs.push(['lit','文献索引']); body.push(section('lit','文献索引', litIndex(recs), {note:'自动汇总'}));
  secs.push(['edit','编辑信息']); body.push(section('edit','编辑信息', metaBox(e)));
  const t = types[type];
  page(`${crumbs([['首页','#/'],[t.name,'#/category/'+type],[e.name]])}
   <div class="title"><h1>${esc(e.name)}</h1>${demoTag()}${e.st==='有争议'?stChip('有争议'):''}</div>
   ${sysbar()}
   <article class="entry"><div class="lead">${stmtParagraphs(e) || '<p class="none">此词条尚无正文陈述。</p>'}${toc(secs)}</div>${infoboxGeneric(e)}<div class="rest">${body.join('')}</div></article>`, e.name);
}
function viewStub(e) {
  const refs = D.statements.filter(s => s.o.ref === e.id || (s.o.t||'').includes('[['+e.id+'|'));
  page(`${crumbs([['首页','#/'],[types[e.type].name,'#/category/'+e.type],[e.name]])}
   <div class="title"><h1>${esc(e.name)}</h1>${demoTag()}<span class="stc" data-s="尚未整理">待建设词条</span></div>
   <div class="stub"><p><b>这个词条还没有建页。</b>它是一个“红链接”：别的页面提到了它，但还没有录入对应来源。</p>
   <p>体系 ${sysChip(e.system)}　层级 <span class="lt L0">未定</span>　类型：${rich(e.f['类型']||'')}</p>
   <p class="note">红链接不会被当作“历史上没有”。录入第一批来源后，本页自动变成正常词条。</p>
   ${refs.length?'<h3>谁提到了它</h3><ul>'+refs.map(s=>`<li>${A(subjOf(s))}</li>`).join('')+'</ul>':''}
   <p><a href="#/about" class="btn">阅读指南 →</a></p></div>`, e.name);
}

/* ---------- 页面：来源 / 文献 ---------- */
function viewSource(e) {
  const ps = D.passages.filter(p => p.src === e.id);
  const users = {}; Object.values(REG).forEach(r => { if (r.type === 'source') return; (r.ev||[]).forEach(v => { if (passages[v.p] && passages[v.p].src === e.id) (users[v.p] = users[v.p] || []).push(r); }); });
  const li = layerInfo[e.layer];
  const bat = D.batches.filter(b => b.src === e.id);
  const paraHtml = ps.map(p => { const us = users[p.id] || [];
    const byT = {}; us.forEach(r => { const k = r.type ? types[r.type].name : (r.rel ? '陈述' : r.event && r.who ? '参与记录' : r.obj ? '持有记录' : r.target && r.who ? '履历' : r.event ? '数量记录' : r.tag ? '争议说法' : '对照栏'); byT[k] = (byT[k]||0) + 1; });
    return `<div class="para" id="p-${p.id}"><div class="para-h"><b>¶${p.n}</b> <span class="tp">${esc(p.kind)}</span> <small>${esc(p.topic)}</small> <code>${p.id}</code></div>
      <div class="para-t">${esc(p.text)}</div>
      <details class="para-u"><summary>被引用 ${us.length} 次${Object.keys(byT).length ? '（' + Object.entries(byT).map(x => x.join(' ')).join('，') + '）' : ''}</summary>
        <ul>${us.map(r => `<li data-sys="${esc(r.sys||r.system||'')}">${recLabel(r)} ${r.st?stChip(r.st):''}</li>`).join('') || '<li class="none">暂无</li>'}</ul></details></div>`; }).join('');
  const html = `${crumbs([['首页','#/'],['来源 / 文献','#/category/source'],[e.name]])}
   <div class="title"><h1>${esc(e.name)}</h1>${demoTag()}${layerTag(e.layer)}</div>
   <article class="entry"><div class="lead">
     <p class="lp"><span class="srcline">${layerTag(e.layer)} <b>${esc(li.name)}</b> · 通常属于「${esc(li.sys)}」体系</span><br>
     <small>来源层级说明：${esc(li.eg)}。层级越靠前越接近当时的记录，但“靠前”≠“一定对”，可信度另行评价。</small></p>
     ${toc([['ed','版本'],['text','原文与段落索引'],['batch','录入批次'],['cp','版权与使用边界'],['edit','编辑信息']])}</div>
     <aside class="infobox"><div class="ib-t">${esc(e.name)}</div><div class="ib-sub">作品 / 文献</div><table class="ib">${infoRow('编号',`<code>${e.id}</code>`)}${infoRow('层级',layerTag(e.layer)+' '+esc(li.name))}${Object.entries(e.f).filter(([k])=>k!=='版权').map(([k,v])=>infoRow(k,rich(v))).join('')}</table>
     <p class="ib-n">字段对应录入模板“作品 / 文献”卡。下方原文即本站所有引文的出处；每条引文都是对应段落的逐字子串。</p></aside>
     <div class="rest">
     ${section('ed','版本', table(['版本编号','版本名','信息'], e.editions.map(x => `<tr><td><code>${x.id}</code></td><td>${rich(x.name)}</td><td>${rich(x.info)}</td></tr>`)))}
     ${section('text','原文与段落索引', paraHtml, {note:'共 ' + ps.length + ' 段 · 点“被引用”看哪些条目引了这一段'})}
     ${section('batch','录入批次', bat.length ? bat.map(b => `<div class="bat"><div class="bat-h"><a href="#/batch/${b.id}"><b>${b.id}</b></a> ${layerTag(b.layer)} ${sysChip(b.system)} ${rsChip(b.status)}</div><div class="bat-s">${rich(b.scope)} · ${rich(b.note)}</div></div>`).join('') : noRec('本作品尚未建立录入批次。'))}
     ${section('cp','版权与使用边界', `<p>${rich(e.f['版权'])}</p><p class="note">本站引用的是公有领域的原文；现代整理本、译文、评论另行判断。</p>`)}
     ${section('edit','编辑信息', metaBox(e))}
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
  const html = `${crumbs([['首页','#/'],['争议','#/category/dispute'],[e.name]])}
  <div class="title"><h1>${esc(e.name)}</h1>${demoTag()}${stChip(e.st)}<span class="idc">${e.id}</span></div>
  <article class="entry"><div class="lead">
    <p class="lp"><b>问题：</b>${rich(e.f['问题描述'])}</p>
    <p class="lp"><b>类型：</b>${rich(e.f['类型'])}　<b>状态：</b>${esc(e.f['状态'])}　<b>当前处理：</b>${rich(e.f['当前处理'])}</p>
    <div class="callout"><b>阅读提示</b>：争议页不替你下结论。各说法并列，各带层级与出处；“同源”的说法不算独立证据；“已查范围内未见”不等于“没有”。</div>
    ${toc([['cl','各方说法'],['cmp','来源对照'],['rel','相关条目'],['lit','文献索引'],['edit','编辑信息']])}</div>
  <aside class="infobox"><div class="ib-t">${esc(e.name)}</div><div class="ib-sub">争议</div><table class="ib">${infoRow('编号',`<code>${e.id}</code>`)}${Object.entries(e.f).map(([k,v])=>infoRow(k,rich(v))).join('')}</table>
   <p class="ib-n">对应模板“争议”卡：说法、层级、出处、同源、当前处理、状态。</p></aside>
  <div class="rest">
   ${section('cl','各方说法', `<div class="claims">${e.claims.map(c => { const p = passages[c.p], s = byId[p.src];
      return `<div class="claim" data-sys="${esc(c.sys)}"><div class="claim-h"><b>${esc(c.tag)}</b> ${layerTag(s.layer)} ${sysChip(c.sys)} <a href="#/source/${s.id}">${esc(s.name)}</a></div>
      <p>${rich(c.text)} ${badge(c)}${cite(c)}</p><dl><dt>同源</dt><dd>${rich(c.sg)}</dd><dt>段落</dt><dd><code>${esc(p.id)}</code></dd></dl>${c.note?`<p class="note">${rich(c.note)}</p>`:''}</div>`; }).join('')}</div>`)}
   ${section('cmp','来源对照', cs.map(c => compareBlock(c, true)).join('') || noRec('未关联对照组。'))}
   ${section('rel','相关条目', '<ul class="plain">' + Array.from(rel).map(t => `<li>${A(t)}</li>`).join('') + '</ul>')}
   ${section('lit','文献索引', litIndex(e.claims), {note:'自动汇总'})}
   ${section('edit','编辑信息', metaBox(e))}
  </div></article>`;
  page(html, e.name);
}
function viewCompare(id) {
  const c = cmps[id]; if (!c) return view404();
  page(`${crumbs([['首页','#/'],['来源对照']])}<div class="title"><h1>来源对照组</h1>${demoTag()}</div><div class="rest">${compareBlock(c, true)}
   <h3>差异标记词</h3><p class="small">${D.diffs.map(d => `<span class="diff" title="${esc(d.d)}">${esc(d.id)}</span>`).join(' ')}</p></div>`, '来源对照');
}

/* ---------- 页面：批次 ---------- */
function viewBatch(id) {
  const b = D.batches.find(x => x.id === id); if (!b) return view404();
  const es = D.entities.filter(e => e.batch === id);
  page(`${crumbs([['首页','#/'],['录入批次'],[b.id]])}<div class="title"><h1>录入批次 ${esc(b.id)}</h1>${demoTag()}</div>
  <div class="rest"><p>${layerTag(b.layer)} ${sysChip(b.system)} 来源：${A(b.src)} · 范围：${rich(b.scope)} · 日期 ${rich(b.date)} · ${rsChip(b.status)}</p><p>${rich(b.note)}</p>
  <h2>本批抽取的条目（${es.length}）</h2>${table(['条目','类型','体系','状态','编号'], es.map(e => `<tr data-sys="${esc(e.system)}"><td>${A(e.id, e.name)}</td><td>${esc(types[e.type].name)}</td><td>${sysChip(e.system)}</td><td>${stChip(e.st)}</td><td><code>${e.id}</code></td></tr>`))}
  <p class="note">批次对应录入模板的“批次表”。录入后统一进入“待审”，审核通过才对外显示为“已知”。</p></div>`, b.id);
}

/* ---------- 页面：分类 / 层级 / 搜索 ---------- */
function viewCategories() {
  page(`${crumbs([['首页','#/'],['分类']])}<div class="title"><h1>分类浏览</h1></div><div class="rest">
   <h2>按资料类型</h2><div class="cards">${D.types.map(t => `<a class="card" href="#/category/${t.id}"><b>${esc(t.name)}</b><span class="n">${typeCount(t.id)}</span><small>${esc(t.desc)}</small></a>`).join('')}</div>
   <h2>按来源层级</h2><ul class="layers wide">${D.layers.map(l => `<li><a href="#/layer/${l.id}">${layerTag(l.id)} <b>${esc(l.name)}</b></a><small>${esc(l.eg)}</small></li>`).join('')}</ul>
   <h2>按知识体系</h2><div class="syss">${D.systems.map(s => `<a href="#/search?sys=${encodeURIComponent(s)}">${sysChip(s)}</a>`).join('')}</div>
   <p class="note">一个词条可以同时属于多个分类；分类、体系、层级是三套互不替代的筛选方式。</p></div>`, '分类');
}
function listItems(type) {
  if (type === 'person') {
    return Object.keys(uniMap).filter(u => uniMap[u].some(e => e.type === 'person')).map(u => { const es = uniMap[u], p = es.filter(e => e.type==='person');
      return { id:u, type:'person', name:p[0].name, systems:Array.from(new Set(es.map(e => e.system))), layers:Array.from(new Set(es.map(e => e.layer))).sort(), st:p.some(e=>e.st==='有争议')?'有争议':p[0].st, key:'别名：'+(Array.from(new Set(p.reduce((x,e)=>x.concat(e.aliases),[]))).join('、')||'—'), href:'#/person/'+u, es }; });
  }
  return D.entities.filter(e => e.type === type).map(e => ({ id:e.id, type, name:e.name, systems:[e.system], layers:[e.layer], st:e.st, key:Object.values(e.f)[0] || '', href:href(e.id), es:[e], stub:e.stub }));
}
function viewCategory(type, q) {
  const t = types[type]; if (!t) return view404();
  let items = listItems(type); const fs = q.sys || '', fl = q.layer || '', kw = q.kw || '';
  const total = items.length;
  items = items.filter(i => (!fs || i.systems.includes(fs)) && (!fl || i.layers.includes(fl)) && (!kw || (i.name + i.key + i.id).includes(kw)));
  const mk = (k, v, label, cur) => `<a class="fbtn ${cur===v?'on':''}" href="#/category/${type}?${new URLSearchParams(Object.assign({}, q, {[k]:v})).toString()}">${label}</a>`;
  const html = `${crumbs([['首页','#/'],['分类','#/categories'],[t.name]])}
  <div class="title"><h1>${esc(t.name)}</h1>${demoTag()}</div><p class="small lead-s">${esc(t.desc)}　共 ${total} 条，当前显示 ${items.length} 条。</p>
  <div class="filters"><div><span class="sb-l">体系</span>${mk('sys','','全部',fs)}${D.systems.map(s => mk('sys',s,s,fs)).join('')}</div>
   <div><span class="sb-l">层级</span>${mk('layer','','全部',fl)}${D.layers.map(l => mk('layer',l.id,l.id,fl)).join('')}</div></div>
  ${table(['名称','体系' + (type==='person'?'分身':''),'层级','状态','关键信息','编号'], items.map(i => `<tr><td><a class="${i.stub?'red':''}" href="${i.href}"><b>${esc(i.name)}</b></a>${i.stub?' <small>待建设</small>':''}</td>
     <td>${i.systems.map(sysChip).join(' ')}</td><td>${i.layers.map(layerTag).join('')}</td><td>${stChip(i.st)}</td><td class="keyc">${rich(String(i.key).replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g,'$1').slice(0,60))}</td><td><code>${esc(i.id)}</code></td></tr>`), 'list')}
  ${items.length ? '' : noRec('没有符合条件的条目（也可能是还没整理）。')}`;
  page(html, t.name);
}
function viewLayer(l) {
  const li = layerInfo[l]; if (!li) return view404();
  const srcs = D.entities.filter(e => e.type === 'source' && e.layer === l);
  const ents = D.entities.filter(e => e.type !== 'source' && e.layer === l);
  const groups = D.types.filter(t => t.id !== 'source').map(t => [t, ents.filter(e => e.type === t.id)]).filter(x => x[1].length);
  page(`${crumbs([['首页','#/'],['分类','#/categories'],['层级 '+l]])}<div class="title"><h1>${layerTag(l)} ${esc(li.name)}</h1></div>
  <div class="rest"><p>${esc(li.eg)}　· 通常属于「${esc(li.sys)}」体系。</p>
  <h2>属于此层的作品</h2>${srcs.length ? '<ul class="plain">' + srcs.map(s => `<li>${A(s.id)} ${sysChip(s.system)}</li>`).join('') + '</ul>' : noRec('尚未录入。这一层还没有任何作品，页面上对应的内容显示“尚未整理”。')}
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
  <form class="bigsearch" id="sform"><input id="sq" type="search" value="${esc(kw)}" placeholder="人物、字号、事件、器物、编号…"><button>搜索</button></form>
  <div class="filters"><div><span class="sb-l">类型</span>${mk('type','','全部',f)}${D.types.map(t => mk('type',t.id,t.name,f)).join('')}</div>
   <div><span class="sb-l">体系</span>${mk('sys','','全部',sf)}${D.systems.map(s => mk('sys',s,s,sf)).join('')}</div></div>
  <p class="small">共 ${res.length} 个结果。搜字号、别名也能命中（如“玄德”）；同名人物会合并在同一个统一入口，各体系分身在页内并列。</p>
  <ul class="results">${res.map(i => `<li><a class="${i.stub?'red':''}" href="${i.href}"><b>${hl(i.name, kw)}</b></a> <span class="tp">${esc(types[i.type].name)}</span> ${i.systems.map(sysChip).join(' ')}${i.alias.length?` <small>别名：${hl(i.alias.join('、'), kw)}</small>`:''} <code>${esc(i.id)}</code></li>`).join('') || '<li class="none">没有结果。可以去 <a href="#/categories">分类</a> 看看，或这个词条还没有录入。</li>'}</ul>`, '搜索');
  $('#sform').addEventListener('submit', ev => { ev.preventDefault(); location.hash = '#/search?' + new URLSearchParams(Object.assign({}, q, {q:$('#sq').value.trim()})).toString(); });
}
function hl(t, k) { const s = esc(t); if (!k) return s; const ek = esc(k); return s.split(ek).join('<mark>' + ek + '</mark>'); }

/* ---------- 页面：阅读指南 / 模板说明 / 404 ---------- */
function viewAbout() {
  page(`${crumbs([['首页','#/'],['阅读指南']])}<div class="title"><h1>阅读指南</h1></div><div class="rest guide">
  <p>这是《三国全书》展示层原型。<b>当前数据：${esc(D.meta.dataset)}，待人工核对。</b>所有条目都由 AI 从该回原文抽取，每条陈述附逐字引文和段落编号 ¶；尚无人工审核。</p>
  <h2>1. 每句话后面的徽章</h2>
  <p>句子后面的 ${layerTag('L3')} 表示它的来源层级，点开看出处（作品、版本、段落编号、原文引文、同源关系）。多个来源会并排显示多个层级。<span class="sgm">≈</span> 表示“同源标记”。没有出处的条目显示 <span class="lt L0">无出处</span>。</p>
  <h2>2. 来源层级</h2><ul class="layers wide">${D.layers.map(l => `<li>${layerTag(l.id)} <b>${esc(l.name)}</b><small>${esc(l.eg)}</small></li>`).join('')}</ul>
  <h2>3. 知识体系</h2><p>${D.systems.map(sysChip).join(' ')}　体系决定“这一条属于哪套知识”。本回只录入了“演义”体系；切到其他体系时会写“尚未整理”，<b>这不代表历史或作品里没有</b>。</p>
  <h2>4. 状态</h2><p>${D.statuses['知识'].map(stChip).join(' ')}　“已知”仅表示<b>本回原文里明确这样写</b>，不代表史实；指代需要推断的写“推定”。</p>
  <h2>5. 普通阅读 / 研究模式</h2><p>研究模式在每句话后直接展开出处与引文，适合核对；普通模式只留徽章。</p>
  <h2>6. 自动汇总</h2><p>人物页的“参与记录与战绩”“履历”“持有器物”“人物关系”“文献索引”，由事件、器物等页面里的记录自动汇总；关系会自动反推。</p>
  <h2>7. 异写与指代提示</h2><p>本回出现的同名异写（如“朱隽 / 朱儁”“封谞 / 封胥”“丈八点钢矛 / 丈八蛇矛”）放在“争议 / 异写”里，仅是同一文本内的提示。</p>
  <h2>8. 这个原型里没有的东西</h2><p>没有 AI 问答、时间轴动画、地图、关系图谱，也没有历史 / 民间 / 游戏层的数据。</p>
  <h2>9. 换数据</h2><p>数据在 <a href="data/sample.json">data/sample.json</a>，结构与录入模板一致。</p></div>`, '阅读指南');
}
function view404() { page(`<div class="title"><h1>没有找到这一页</h1></div><div class="rest"><p>这个地址没有对应的页面（目前只收录了《三国演义》第一回的条目）。<a href="#/">回首页</a>　<a href="#/categories">看分类</a></p></div>`, '未找到'); }

/* ---------- 出处抽屉 ---------- */
function openDrawer(id) {
  const r = REG[id]; if (!r) return;
  const label = r.rel ? `${r.rel}：${(r.o&&r.o.t)||''}` : (r.name || r.text || r.target || r.id);
  const evs = r.ev || [];
  $('#drawerBody').innerHTML = `
   <p class="d-t">${rich(String(label).slice(0,120))}</p>
   <p>${r.sys||r.system?sysChip(r.sys||r.system):''} ${r.st?stChip(r.st):''} <span class="idc">${esc(String(r.id).split('#')[0])}</span></p>
   ${r.sg ? `<div class="callout">同源标记：<b>${esc(r.sg.split(' · ').pop())}</b><br><small>${esc((sgs[r.sg.split(' · ').pop()]||{}).desc||'')}</small></div>` : ''}
   <h4>出处（${evs.length}）</h4>
   ${evs.length ? evs.map(v => { const p = passages[v.p], s = byId[p.src], li = layerInfo[s.layer];
     return `<div class="evc"><div class="evc-h">${layerTag(s.layer)} <b>${esc(li.name)}</b></div>
       <dl><dt>作品</dt><dd><a href="#/source/${s.id}">${esc(s.name)}</a></dd>
       <dt>版本</dt><dd>${rich(s.editions.find(e=>e.id===p.edn).name)}</dd>
       <dt>段落编号</dt><dd><a href="#/source/${s.id}" data-goto="p-${p.id}"><code>${esc(p.id)}</code></a> · ${esc(p.kind)}</dd>
       <dt>位置</dt><dd>${esc(v.loc)}</dd><dt>支持性质</dt><dd>${esc(v.support)}</dd>
       <dt>引文</dt><dd class="quote">「${esc(v.quote)}」</dd></dl></div>`; }).join('')
     : '<div class="evc warn">尚无出处。正式站里，没有出处的陈述不能显示为“已知”。</div>'}
   <p class="small">审核：${esc(r.rs||'待审')} · 本抽屉对应录入模板“出处”栏：作品 / 版本 / 段落编号 / 位置 / 支持性质 / 引文。</p>`;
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
  else if (a === 'batch') viewBatch(b);
  else if (a === 'about' || a === 'template') viewAbout();
  else view404();
  $('#nav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded','false');
  window.scrollTo(0, 0);
  const gt = q.goto; if (gt) goTo(gt);
}
function goTo(id) { const el = document.getElementById(id); if (el) { el.scrollIntoView({behavior:'smooth', block:'center'}); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); } }

/* ---------- 事件绑定 ---------- */
document.addEventListener('click', ev => {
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
  box.innerHTML = r.length ? r.map(i => `<a href="${i.href}">${hl(i.name, v)} <small>${esc(types[i.type].name)} · ${i.systems.join(' / ')}</small></a>`).join('') + `<a class="all" href="#/search?q=${encodeURIComponent(v)}">查看全部结果 →</a>` : '<span class="none">没有匹配，可能尚未录入</span>';
  box.hidden = false;
});
document.addEventListener('click', ev => { if (!ev.target.closest('#hsearch')) $('#suggest').hidden = true; });
$('#suggest').addEventListener('click', () => { $('#suggest').hidden = true; $('#q').value = ''; });
window.addEventListener('hashchange', route);
function setHH(){ document.documentElement.style.setProperty('--hh', $('.top').offsetHeight + 'px'); }
window.addEventListener('resize', setHH); setHH();
setTheme(store.get('sg.theme') || 'modern');
route();
window.__SG = { D, REG, byId, uniMap };  // 便于控制台调试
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
    $('#clogBody').innerHTML = `<p class="cl-tip">时间为 ${esc(tz)} 时间（柏林时间）；每项列出提交编号（点击到 GitHub）、提交说明和改动内容。</p>` +
      CL.versions.map(v => `<article class="cl-v"><div class="cl-vh"><span class="cl-ver">${esc(v.ver)}</span><span class="cl-t">${esc(v.title)}</span><span class="cl-time">${esc(fmt(v.time))}</span></div>
        <ul>${(v.notes||[]).map(n => `<li>${esc(n)}</li>`).join('')}</ul>
        ${(v.commits||[]).length ? `<ul class="cl-c">${v.commits.map(c => `<li>${shaLinks(c.sha)} ${esc(c.msg)}<span class="tm">${esc(fmt(c.time))}${c.note ? ` · <span class="nt">${esc(c.note)}</span>` : ''}</span></li>`).join('')}</ul>` : ''}
      </article>`).join('') + `<a class="cl-all" href="${CL.commitsUrl}" target="_blank" rel="noopener">查看全部提交 →</a>`;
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
