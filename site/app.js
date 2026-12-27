/* 三国全书 · 阅读层
 * 首页只依赖 data/shell.js。分类摘要、词条包、分回原文按访问加载。
 * 不改动资料事实：陈述、引文、段落编号与编号都来自分片里的原记录。 */
(function () {
'use strict';
const SH = window.SANGUO_SHELL;
if (!SH) {
  const app = document.getElementById('app');
  if (app) app.insertAdjacentHTML('beforeend', '<p class="loading">索引没有载入。请通过本地服务器打开本站后再刷新。</p>');
  return;
}
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = { get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k,v){ try { localStorage.setItem(k,v); } catch (e) {} } };
const PAGE = 30;
const TYPE_ROUTE = ['event','place','object','force','office','lore','game','dispute'];
const EMPTY_PH = /^〔(文中未载|不填[^〕]*|文中未明写|未考[^〕]*|待考|未对校|未录入)〕$/;
const STATUS_TIP = { '已知':'文本中明确记载（不等于史实）', '推定':'由来源推断', '有争议':'来源之间冲突', '史料不详':'已查范围内无可靠记载', '尚未整理':'尚未核对', '待核对':'尚未核对' };
const SYS_ALL = ['历史','演义','民间','艺术','游戏','研究'];

const byId = {};
const passages = {};
const REG = {};
const cmps = {};
const searchById = {};
SH.search.forEach(s => { searchById[s.id] = s; });
const layerInfo = {};
SH.layers.forEach(l => { layerInfo[l.id] = l; });
const types = {};
SH.types.forEach(t => { types[t.id] = t; });
const REL_REVERSE = {};
(SH.relTypes || []).forEach(r => { REL_REVERSE[r.rel] = r.rev; });
SH.search.forEach(s => {
  byId[s.id] = { id:s.id, type:s.type, name:s.name, aliases:s.alias || [], system:(s.systems || [])[0] || '', layer:s.layer || '', stub:!!s.stub, uni:s.type === 'person' ? s.id : undefined, parent:s.parent || null, f:s.kind ? { '类型': s.kind } : {}, ev:[], href:s.href };
});
(SH.people || []).forEach(([per, uni, name]) => {
  if (!byId[per]) byId[per] = { id:per, type:'person', uni, name, aliases:[], system:'演义', layer:'L3', f:{}, ev:[], stub:false };
});

const state = { sys: store.get('sg.sys') || 'all', research: store.get('sg.research') === '1' };
let pageData = { entities:[], statements:[], participations:[], careers:[], holdings:[], quantities:[], comparisons:[], passages:[], pos:{} };
let routeGen = 0;
let popped = false;
let drawerBtn = null;
const jsonCache = {};
const jsonData = {};
const memStore = {};
try { Object.assign(memStore, JSON.parse(sessionStorage.getItem('sg.mem') || '{}')); } catch (e) {}

function isEmptyVal(v) { v = String(v == null ? '' : v).trim(); return !v || EMPTY_PH.test(v) || v === '待定'; }
const plain = t => String(t || '').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g, '$1').replace(/[〔〕]/g, '');
function oneSentence(t) {
  t = plain(t).replace(/\s+/g, '');
  if (!t) return '';
  const i = t.indexOf('。');
  if (i >= 0 && i <= 90) return t.slice(0, i + 1);
  return t.length > 72 ? t.slice(0, 72) + '…' : t;
}
function rich(s) {
  return esc(s).replace(/\[\[([A-Z]{3}-[A-Z0-9-]+)\|([^\]]+)\]\]/g, (m, id, t) => `<a class="${isStub(id) ? 'red' : ''}" href="${href(id)}">${t}</a>`)
    .replace(/〔([^〕]*)〕/g, '<span class="ph">$1</span>');
}
function lookup(id) {
  const e = byId[id];
  if (e && e._full) return e;
  if (searchById[id]) return searchById[id];
  return e || null;
}
function nameOf(id) {
  if (searchById[id]) return searchById[id].name;
  const e = byId[id];
  return e && e.name ? e.name : id;
}
function isStub(id) { const e = lookup(id); return !!(e && e.stub); }
function href(id) {
  if (/^UNI-/.test(id)) return '#/person/' + id;
  if (/^CMP-/.test(id)) return '#/compare/' + id;
  const s = searchById[id];
  if (s && s.href) return s.href;
  const e = byId[id];
  if (!e) return '#/';
  if (e.href) return e.href;
  if (e.type === 'person') return '#/person/' + (e.uni || id);
  return '#/' + e.type + '/' + id;
}
function A(id, text) { return `<a class="${isStub(id) ? 'red' : ''}" href="${href(id)}">${esc(text || nameOf(id))}</a>`; }
const ploc = p => (p.cn || '第一回') + ' ¶' + p.n;
const pbase = p => ((p.ch || 1) * 100 + p.n) * 100000;
function storyPos(r) {
  if (r && r.id && pageData.pos && pageData.pos[r.id] != null) return pageData.pos[r.id];
  let best = 1e15;  // 第一百回起 pbase 超过 1e9，哨兵值须更大
  (r && r.ev || []).forEach(v => {
    const p = passages[v.p];
    if (!p) return;
    const i = p.text ? Math.max(0, p.text.indexOf(v.quote || '')) : 0;
    best = Math.min(best, pbase(p) + i);
  });
  return best;
}
const layerTag = l => { const info = layerInfo[l] || { name:'' }; return `<span class="lt ${l}" title="${esc(l)} ${esc(info.name)}">${l}</span>`; };
function sysChip(s, extra) { return `<span class="sys${extra ? ' ' + extra : ''}" data-c="${esc(s)}">${esc(s)}</span>`; }
const stChip = s => `<span class="stc" data-s="${esc(s)}" title="${esc(STATUS_TIP[s] || '')}">${esc(s)}</span>`;
function layersOf(r) {
  const set = new Set();
  (r.ev || []).forEach(v => {
    const p = passages[v.p];
    if (p && byId[p.src]) set.add(byId[p.src].layer);
    else if (v.src && byId[v.src]) set.add(byId[v.src].layer);
    else if (v.layer) set.add(v.layer);
  });
  return Array.from(set).sort();
}
function badge(r) {
  if (!r || !r.id) return '';
  const ls = layersOf(r);
  const layers = (ls.length ? ls.map(layerTag).join('') : '<span class="lt L0" title="尚无出处">无出处</span>') + (r.sg ? '<span class="sgm" title="与另一条出自同一来源">≈</span>' : '');
  return `<button type="button" class="evb" data-ev="${esc(r.id)}" aria-label="查看出处"><span class="evb-label">查看出处</span><span class="evb-layers">${layers}</span></button>`;
}
function evUrl(v) { return v.url ? `<a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.url)}</a>` : ''; }
function cite(r) {
  return '<span class="cite">' + (r.ev || []).map(v => {
    const p = passages[v.p];
    if (!p) {
      const s = v.src && byId[v.src];
      const name = s ? s.name : (v.loc || '网络百科');
      const u = evUrl(v);
      return u ? `${esc(name)} · ${u}` : esc(name);
    }
    const s = byId[p.src];
    return `${esc(s ? s.name : '')} · ${esc(v.loc)}「${esc(v.quote || '')}」`;
  }).join('；') + '</span>';
}
function edName(p) {
  const s = byId[p.src];
  if (!s || !s.editions) return '';
  const e = s.editions.find(x => x.id === p.edn);
  return e ? e.name.replace(/[〔〕]/g, '') : '';
}
function sentence(st) { return st.desc ? rich(st.o.t) : `<span class="rel">${esc(st.rel)}</span>${rich(st.o.t)}${st.q ? ` <small class="q">（${rich(st.q)}）</small>` : ''}`; }
function stmtLine(st) { return `${sentence(st)} ${badge(st)}${cite(st)}`; }
function subjOf(s) { const e = byId[s.s]; if (!e) return s.s; return e.type === 'person' ? (e.uni || s.s) : e.id; }

function hasJSON(url) { return Object.prototype.hasOwnProperty.call(jsonData, url); }
function loadJSON(url) {
  if (hasJSON(url)) return Promise.resolve(jsonData[url]);
  if (!jsonCache[url]) {
    jsonCache[url] = fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.json(); }).then(j => { jsonData[url] = j; return j; }).catch(err => { delete jsonCache[url]; throw err; });
  }
  return jsonCache[url];
}
function entryUrl(id) { return 'data/entry/' + encodeURIComponent(id) + '.json'; }
function listUrl(type) { return 'data/lists/' + type + '.json'; }
function textUrl(id) {
  const ch = (SH.meta.chapters || []).find(c => c.src === id);
  if (ch) return 'data/text/ch' + String(ch.ch).padStart(2, '0') + '.json';
  return 'data/text/' + encodeURIComponent(id) + '.json';
}
function known(id) { return !!(searchById[id] || (SH.cmps || []).indexOf(id) >= 0); }
function mount(pack) {
  pageData = {
    entities: pack.entities || [], statements: pack.statements || [], participations: pack.participations || [],
    careers: pack.careers || [], holdings: pack.holdings || [], quantities: pack.quantities || [],
    comparisons: pack.comparisons || [], passages: pack.passages || [], sources: pack.sources || [], pos: pack.pos || {}
  };
  (pack.passages || []).forEach(p => { passages[p.id] = p; });
  (pack.sources || []).forEach(s => { s._full = true; byId[s.id] = s; REG[s.id] = s; });
  (pack.entities || []).forEach(e => {
    e._full = true; byId[e.id] = e; REG[e.id] = e;
    if (e.uni) byId[e.uni] = e;
  });
  ['statements','participations','careers','holdings','quantities'].forEach(k => (pack[k] || []).forEach(r => { if (r && r.id) REG[r.id] = r; }));
  (pack.comparisons || []).forEach(c => {
    cmps[c.id] = c;
    (c.cols || []).forEach((col, i) => {
      if (!col._made) {
        col._made = true; col.id = c.id + '#' + i;
        const p = passages[col.p];
        col.ev = [{ p: col.p, loc: p ? ploc(p) : '', quote: col.text, support: '直接记载' }];
        col.st = col.status;
      }
      REG[col.id] = col;
    });
  });
  (pack.entities || []).filter(e => e.claims).forEach(d => d.claims.forEach((c, i) => {
    if (!c._made) {
      c._made = true; c.id = d.id + '#' + i;
      const p = passages[c.p];
      c.ev = [{ p: c.p, loc: p ? ploc(p) : '', quote: c.text, support: '直接记载' }];
      if (!c.st) c.st = '待核对';
    }
    REG[c.id] = c;
  }));
}
function systemsIn(pack) {
  const set = new Set();
  (pack.entities || pageData.entities).forEach(e => { if (e.system) set.add(e.system); });
  ['statements','participations','careers','holdings','quantities'].forEach(k => (pack[k] || pageData[k] || []).forEach(r => { if (r.sys) set.add(r.sys); }));
  return set;
}

function setTheme(t) { document.documentElement.dataset.theme = t; $('#themeBtn').textContent = t === 'classic' ? '清爽' : '古籍'; store.set('sg.theme', t); }
function syncChrome() {
  document.body.classList.toggle('research', state.research);
  const app = $('#app'); if (app) app.dataset.filter = state.sys;
  const box = $('#rmode'); if (box) box.checked = state.research;
}
function showLoading(title) {
  $('#app').innerHTML = (title ? `<div class="title"><h1>${esc(title)}</h1></div>` : '') + '<p class="loading">正在载入这一页…</p>';
  document.documentElement.classList.add('routed');
}
function sysbar() {
  const opts = ['all'].concat(SH.systems);
  return `<div class="sysbar" role="group" aria-label="知识体系"><span class="sb-l">体系</span>${opts.map(o => `<button type="button" class="sbtn ${state.sys === o ? 'on' : ''}" data-sysf="${o}">${o === 'all' ? '并列' : esc(o)}</button>`).join('')}<label class="rm"><input type="checkbox" id="rmode" ${state.research ? 'checked' : ''}> 研究模式</label></div>`;
}
function section(id, title, body, opts) {
  opts = opts || {};
  return `<section class="sec${opts.ro ? ' ro' : ''}" id="s-${id}"><h2>${esc(title)}${opts.note ? `<small class="h2n">${opts.note}</small>` : ''}</h2>${body}<p class="empty-sys" hidden></p></section>`;
}
function toc(secs) {
  return `<nav class="toc" aria-label="目录"><b>目录</b><ol>${secs.map(s => `<li${s[2] ? ' class="ro"' : ''}><a href="#" data-goto="s-${s[0]}">${esc(s[1])}</a></li>`).join('')}</ol></nav>`;
}
function infoRow(k, v, extra) { return `<tr${extra ? ' class="' + extra + '"' : ''}><th>${esc(k)}</th><td>${v}</td></tr>`; }
function crumbs(list) { return `<nav class="crumbs" aria-label="面包屑">${list.map(c => c[1] ? `<a href="${c[1]}">${esc(c[0])}</a>` : `<span>${esc(c[0])}</span>`).join(' › ')}</nav>`; }
function page(html, title, opts) {
  opts = opts || {};
  $('#app').innerHTML = html;
  document.body.dataset.mono = opts.mono ? '1' : '0';
  document.title = (title ? title + ' · ' : '') + '三国全书';
  syncChrome();
  applyFilter();
}
function markIntroOverflow() {
  $$('.intro-box').forEach(box => {
    const el = $('.intro-clamp', box), btn = $('[data-more]', box);
    if (!el || !btn) return;
    const width = el.getBoundingClientRect().width;
    if (width < 8) { btn.hidden = true; return; }
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 22;
    const probe = el.cloneNode(true);
    probe.style.cssText = 'display:block;-webkit-line-clamp:unset;max-height:none;overflow:visible;height:auto;position:absolute;visibility:hidden;width:' + width + 'px';
    box.appendChild(probe);
    const overflow = probe.scrollHeight - lh * 2 > 1;
    probe.remove();
    btn.hidden = !overflow;
    box.classList.toggle('has-more', overflow);
    if (!overflow) { box.classList.remove('open'); el.classList.remove('open'); btn.textContent = '展开'; btn.setAttribute('aria-expanded', 'false'); }
  });
}
function table(head, rows, cls) { return `<div class="tw"><table class="tbl ${cls || ''}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`; }
function noRec(t) { return `<p class="none">${t}</p>`; }
function clampBox(html) { if (!html) return ''; return `<div class="intro-box"><div class="intro-clamp">${html}</div><button type="button" class="morebtn" hidden data-more aria-expanded="false">展开</button></div>`; }
const cut = (t, n) => t && t.length > n ? t.slice(0, n) + '…' : (t || '');

function chapOf(loc) { const m = /^(第[一二三四五六七八九十百零]+回)/.exec(loc || ''); return m ? m[1] : ''; }
function groupEv(evs) {
  const map = [];
  (evs || []).forEach(v => {
    const ch = chapOf(v.loc) || '出处';
    let g = map.find(x => x.ch === ch);
    if (!g) { g = { ch, ev: [] }; map.push(g); }
    g.ev.push(v);
  });
  return map;
}
function rangeHeading(evs) {
  const cs = [];
  (evs || []).forEach(v => { const c = chapOf(v.loc); if (c && cs.indexOf(c) < 0) cs.push(c); });
  if (!cs.length) return '前文';
  if (cs.length === 1) return cs[0];
  return cs[0] + '至' + cs[cs.length - 1].replace(/^第/, '');
}
function splitIntro(text, evs) {
  text = text || '';
  const marks = [...text.matchAll(/第[一二三四五六七八九十百零]+回：/g)];
  if (!marks.length) return [{ heading: '', text: text.trim(), ev: evs || [] }];
  const labeled = new Set(marks.map(m => m[0].slice(0, -1)));
  const stages = [];
  if (marks[0].index > 0) {
    const preEv = (evs || []).filter(v => !labeled.has(chapOf(v.loc)));
    stages.push({ heading: rangeHeading(preEv), text: text.slice(0, marks[0].index).trim(), ev: preEv });
  }
  marks.forEach((m, i) => {
    const ch = m[0].slice(0, -1);
    const start = m.index + m[0].length;
    const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
    stages.push({ heading: ch, text: text.slice(start, end).trim(), ev: (evs || []).filter(v => chapOf(v.loc) === ch) });
  });
  const used = new Set();
  stages.forEach(s => s.ev.forEach(v => used.add(v)));
  const rest = (evs || []).filter(v => !used.has(v));
  if (rest.length) stages.push({ heading: '其余出处', text: '', ev: rest });
  return stages.filter(s => s.text || (s.ev && s.ev.length));
}
function stageHTML(stmt, who) {
  const stages = splitIntro(stmt.o && stmt.o.t, stmt.ev || []);
  const note = stages.length > 1 ? '<p class="stage-note">下面按已有简介中的回目分段。每一处按钮只打开该回的引文，不把一段出处当成整篇新概括。</p>' : '';
  const body = stages.map((st, si) => {
    const groups = groupEv(st.ev);
    const buttons = groups.map(g => {
      const vid = stmt.id + '@' + si + '@' + g.ch;
      REG[vid] = { id: vid, name: who + ' · ' + g.ch, sys: stmt.sys, st: stmt.st, ev: g.ev };
      const label = groups.length > 1 ? (g.ch + ' · 查看出处') : '查看出处';
      return `<button type="button" class="evb" data-ev="${esc(vid)}" aria-label="${esc(label)}"><span class="evb-label">${esc(label)}</span><span class="evb-layers">${(layersOf(REG[vid]).map(layerTag).join('') || '')}</span></button>`;
    }).join('');
    return `<div class="stage" data-sys="${esc(stmt.sys || '')}">${st.heading ? `<h3>${esc(st.heading)}</h3>` : ''}${st.text ? `<div class="read">${rich(st.text)}</div>` : ''}<div class="stage-src">${buttons}</div></div>`;
  }).join('');
  return note + body;
}

function readQuery() {
  const raw = (location.hash || '').replace(/^#\/?/, '');
  return Object.fromEntries(new URLSearchParams(raw.split('?')[1] || ''));
}
function catHref(type, q) {
  const p = new URLSearchParams();
  ['sys', 'layer', 'kw'].forEach(k => { if (q[k]) p.set(k, q[k]); });
  const pageN = parseInt(q.page, 10);
  if (pageN > 1) p.set('page', String(pageN));
  const s = p.toString();
  return '#/category/' + type + (s ? '?' + s : '');
}
function searchHref(q) {
  const p = new URLSearchParams();
  if (q.q) p.set('q', q.q);
  if (q.type) p.set('type', q.type);
  if (q.sys) p.set('sys', q.sys);
  const pageN = parseInt(q.page, 10);
  if (pageN > 1) p.set('page', String(pageN));
  const s = p.toString();
  return '#/search' + (s ? '?' + s : '');
}
function pagerHTML(kind, type, q, page, pages) {
  if (pages <= 1) return '';
  const hrefOf = n => {
    const nq = Object.assign({}, q, { page: n });
    if (kind === 'search') return searchHref(nq);
    if (kind === 'layer') return '#/layer/' + type + (n > 1 ? '?page=' + n : '');
    return catHref(type, nq);
  };
  const first = page > 1 ? `<a rel="first" href="${hrefOf(1)}">首页</a>` : '<span class="off" aria-disabled="true">首页</span>';
  const prev = page > 1 ? `<a rel="prev" href="${hrefOf(page - 1)}">上一页</a>` : '<span class="off">上一页</span>';
  const next = page < pages ? `<a rel="next" href="${hrefOf(page + 1)}">下一页</a>` : '<span class="off">下一页</span>';
  const ell = '<span class="dots" aria-hidden="true">…</span>';
  let nums = '';
  const from = Math.max(1, page - 2), to = Math.min(pages, page + 2);
  // 页数多时，窗口之外用省略号隔开：首页在左、末页在右
  if (from > 1) nums += `<a href="${hrefOf(1)}">1</a>` + (from > 2 ? ell : '');
  for (let i = from; i <= to; i++) nums += i === page ? `<span class="on" aria-current="page">${i}</span>` : `<a href="${hrefOf(i)}">${i}</a>`;
  if (to < pages) nums += (to < pages - 1 ? ell : '') + `<a rel="last" href="${hrefOf(pages)}">末页</a>`;
  const jump = (cls) => `<form class="jumpform ${cls}" data-kind="${esc(kind)}" data-type="${esc(type)}" data-pages="${pages}"><span class="jtot">共 ${pages} 页</span><input type="text" inputmode="numeric" pattern="[0-9]*" value="${page}" aria-label="跳转到第几页"><button type="submit">跳转</button></form>`;
  const desk = `<nav class="pager pager-desk" aria-label="分页">${first}${prev}${nums}${next}${jump('')}</nav>`;
  const mob = `<nav class="pager pager-mob" aria-label="分页"><span class="mrow">${first}${prev}<span class="pg">第 ${page} / ${pages} 页</span>${next}</span>${jump('mjump')}</nav>`;
  return desk + mob;
}
function clampPage(kind, type, q, n, pages) {
  let page = parseInt(q.page || '1', 10);
  if (!page || page < 1) page = 1;
  if (page > pages) page = pages;
  const wanted = page > 1 ? String(page) : '';
  const have = q.page && q.page !== '1' ? String(parseInt(q.page, 10) || '') : '';
  if ((wanted || '') !== (have === 'NaN' ? '' : (parseInt(q.page, 10) > 1 ? String(parseInt(q.page, 10)) : ''))) {
    const fixed = kind === 'search' ? searchHref(Object.assign({}, q, { page })) : kind === 'layer' ? ('#/layer/' + type + (page > 1 ? '?page=' + page : '')) : catHref(type, Object.assign({}, q, { page }));
    if ((location.hash || '#/') !== fixed) history.replaceState(null, '', fixed);
  }
  return page;
}

function tensGroups(chs) {
  const out = [];
  for (let i = 0; i < chs.length; i += 10) {
    const slice = chs.slice(i, i + 10);
    const head = slice[0].name.replace(/回$/, '');
    const tail = slice[slice.length - 1].name.replace(/^第/, '').replace(/回$/, '');
    out.push({ label: head + '至' + tail + '回', items: slice });
  }
  return out;
}
function partGroups(chs) {
  const out = [], idx = {};
  chs.forEach(c => {
    const label = c.part || '';
    if (!Object.prototype.hasOwnProperty.call(idx, label)) {
      idx[label] = out.length;
      out.push({ label, items: [] });
    }
    out[idx[label]].items.push(c);
  });
  return out.filter(g => g.items.length);
}
function bookSubgroups(book, items) {
  const kind = (book && book.group) || '';
  if (kind === 'part' || items.some(c => c.part)) return partGroups(items);
  if (kind === 'tens' || (items.length && items.every(c => /回$/.test(c.name || '')))) return tensGroups(items);
  return items.length ? [{ label: '', items }] : [];
}
function catalogBooks() {
  const chs = SH.meta.chapters || [];
  const listed = SH.meta.books || [];
  const fallbackId = (listed[0] && listed[0].id) || 'yanyi';
  const byBook = {};
  chs.forEach(c => {
    const id = c.book || fallbackId;
    (byBook[id] = byBook[id] || []).push(c);
  });
  const out = [], seen = {};
  listed.forEach(b => {
    const items = byBook[b.id] || [];
    if (!items.length) return;   // 尚未收录的书不显示
    seen[b.id] = 1;
    out.push({ book: b, groups: bookSubgroups(b, items) });
  });
  Object.keys(byBook).forEach(id => {
    if (seen[id]) return;
    const items = byBook[id];
    const name = (items[0] && items[0].bookName) || (id === 'yanyi' ? '《三国演义》' : id);
    out.push({ book: { id, name }, groups: bookSubgroups({}, items) });
  });
  return out;
}
function chapterLinksHTML(items) {
  return `<div class="ch-links">${items.map(c => `<a href="#/source/${c.src}">${esc(c.name)}<small>${c.paragraphs} 段</small></a>`).join('')}</div>`;
}
function chapterIndexHTML() {
  const srcSet = new Set((SH.meta.chapters || []).map(c => c.src));
  const books = catalogBooks().map(b => {
    const id = 'book-' + String(b.book.id || '').replace(/[^A-Za-z0-9_-]/g, '');
    const groups = b.groups.map(g => `<section class="ch-groups">${g.label ? `<h3>${esc(g.label)}</h3>` : ''}${chapterLinksHTML(g.items)}</section>`).join('');
    return `<details class="ch-book" id="${esc(id)}"><summary><h2>${esc(b.book.name)}</h2><span class="ch-book-state" aria-hidden="true"></span></summary><div class="ch-book-body">${groups}</div></details>`;
  }).join('');
  const others = SH.search.filter(s => s.type === 'source' && !srcSet.has(s.id));
  const rest = others.length ? `<h2>其他文献</h2><ul class="plain">${others.map(s => `<li>${A(s.id, s.name)} ${sysChip(s.systems[0] || '')}</li>`).join('')}</ul>` : '';
  return books + rest;
}
function spotlightHTML() {
  const s = SH.spotlight;
  if (!s) return '';
  // 出处：书名已含回目（如“《三国演义》第一回”）时不再重复回目，只接段号；陈述写全（“刘备，字玄德”）
  const work = String(s.work || ''), loc = String(s.loc || '');
  const chm = /^(第[^ ¶]+回)\s*/.exec(loc);
  const where = chm && work.endsWith(chm[1]) ? work + ' ' + loc.slice(chm[0].length) : work + ' · ' + loc;
  return `<section class="spotlight"><h2>核对一句</h2><blockquote class="quote">「${esc(s.quote)}」</blockquote><p class="spot-meta">${esc(where)} · ${esc(s.who)}，${esc(s.rel)}${esc(s.text || '')}</p><p><a class="btn" href="${esc(s.src)}">阅读原文上下文</a>　<a href="${esc(s.entry)}">打开${esc(s.who)}</a></p></section>`;
}
function homeInner() {
  const c = SH.meta.counts || {};
  const ex = (SH.featured || []).map(f => `<a href="${esc(f.href)}">${esc(f.name)}</a>`).join('、');
  return `<section class="hero" id="home-hero"><h1>每一句话，都看得见出处</h1><p class="scope" id="home-scope">当前收录：${esc(SH.meta.dataset)}，待人工核对。共 ${c.entities || ''} 条。</p>
    <form class="bigsearch" id="bigsearch" role="search" autocomplete="off" action="#/search" onsubmit="return window.__sgSearch?window.__sgSearch(this):false"><input id="bq" type="search" placeholder="搜人物、事件、器物、字号…" aria-label="搜索全站"><button type="submit">搜索</button><p class="search-wait" hidden>索引准备中，搜索稍后可用。</p><div class="suggest" id="bsuggest" hidden></div></form>
    <p class="examples">例如：${ex}</p></section>
    <nav class="portals" aria-label="主要入口"><a href="#/categories"><b>查词条</b><small>人物、事件、地点与器物</small></a><a href="#/category/source"><b>读原文</b><small>第一至一百二十回，按回目进入</small></a><a href="#/category/dispute"><b>看争议与异写</b><small>同一部书里的不同写法</small></a></nav>
    <p class="examples" style="text-align:right"><label class="rm"><input type="checkbox" id="rmode" ${state.research ? 'checked' : ''}> 研究模式</label></p>
    ${spotlightHTML()}
    <section class="blk ro" id="cov-sec"><h2>原文覆盖</h2><div id="cov-slot"><p class="small">正在整理原文覆盖…</p></div></section>`;
}
let homeKept = false;
function viewHome() {
  if (!homeKept && $('#home-hero')) {
    homeKept = true;
    const scope = $('#home-scope');
    if (scope) scope.textContent = '当前收录：' + SH.meta.dataset + '，待人工核对。共 ' + (SH.meta.counts.entities || '') + ' 条。';
    document.title = '三国全书';
    document.body.dataset.mono = '0';
    syncChrome();
    if (state.research) ensureCoverage();
    return;
  }
  page(homeInner(), '首页');
  if (state.research) ensureCoverage();
}
async function ensureCoverage() {
  const slot = $('#cov-slot');
  if (!slot || slot.dataset.done) return;
  slot.dataset.done = '1';
  try {
    const cov = await loadJSON('data/coverage.json');
    if (!$('#cov-slot')) return;
    const max = cov.max || 1;
    $('#cov-slot').innerHTML = (cov.groups || []).map(g => `<h3 class="covh">${esc(g.name)}</h3><div class="covgrid">${(g.cells || []).map(c => `<a href="#/source/${g.id}?goto=p-${c.id}" style="--a:${(0.12 + 0.88 * c.c / max).toFixed(2)}" title="${esc(g.name)} ¶${c.n} ${esc(c.topic || '')} · ${c.c} 条"><b>¶${c.n}</b><small>${c.c}</small></a>`).join('')}</div>`).join('') + '<p class="small">每格是一段原文。颜色越深，由这一段整理出的内容越多。只在研究模式显示。</p>';
  } catch (e) {
    if ($('#cov-slot')) $('#cov-slot').innerHTML = '<p class="none">原文覆盖暂时没有载入。</p>';
  }
}

function otherSysHTML(present) {
  const miss = SYS_ALL.filter(s => !present.has(s));
  if (!miss.length) return { id: null, html: '' };
  const lis = miss.map(s => `<li data-sys="${esc(s)}">${esc(s)}：尚未整理。这不代表这个体系里没有相应材料。</li>`).join('');
  const have = SYS_ALL.filter(s => present.has(s)).map(s => esc(s)).join('、');
  return { id: 'others', html: section('others', '其他体系与收录情况', `<p>本页已收录的内容属于：${have || '（无）'}。《三国演义》的叙述和历史材料分开存放，不能把一边的句子当成另一边的证据。</p><ul class="othersys">${lis}</ul>`) };
}

function factBits(facts) {
  const NAMEISH = ['字', '小字', '本姓', '别写', '称号'];
  const BASIC = [['字号', f => NAMEISH.indexOf(f.rel) >= 0], ['祖籍', f => f.rel === '籍贯' || f.rel === '居地'], ['生卒年', f => /^(生卒年|生卒|生年|卒年)$/.test(f.rel)], ['外貌', f => f.rel === '外貌'], ['性格', f => f.rel === '性格']];
  const isBasic = f => BASIC.some(b => b[1](f));
  const nameText = f => { const t = f.o.t; if (f.rel === '称号') return '号' + t; if (f.rel === '别写') return t; return t.indexOf(f.rel) === 0 ? t : f.rel + t; };
  const items = [];
  BASIC.forEach(([label, test]) => facts.filter(test).forEach(f => {
    const txt = label === '字号' ? rich(nameText(f)) : `<b>${esc(label)}：</b>${rich(f.o.t)}`;
    items.push(`<li data-sys="${esc(f.sys)}">${sysChip(f.sys, 'row-sys')} ${txt}${f.q ? ` <small class="q">（${rich(f.q)}）</small>` : ''} ${f.st !== '已知' ? stChip(f.st) : ''} ${badge(f)}${cite(f)}</li>`);
  }));
  return { isBasic, items };
}

async function viewPerson(uni, my) {
  if (!searchById[uni]) return view404();
  const url = entryUrl(uni);
  if (!hasJSON(url)) showLoading(searchById[uni].name);
  const pack = await loadJSON(url);
  if (my !== routeGen) return;
  mount(pack);
  const per = pageData.entities.filter(e => e.type === 'person' && e.uni === uni);
  if (!per.length) return view404();
  const name = per[0].name;
  const perIds = per.map(e => e.id);
  const stmts = pageData.statements.filter(s => perIds.indexOf(s.s) >= 0);
  const leads = stmts.filter(s => s.desc);
  const facts = stmts.filter(s => !s.desc && !(s.o && s.o.ref && /^UNI-/.test(s.o.ref)));
  const rels = stmts.filter(s => !s.desc && s.o && s.o.ref && /^UNI-/.test(s.o.ref));
  const rev = pageData.statements.filter(s => s.o && s.o.ref === uni && perIds.indexOf(s.s) < 0);
  const parts = pageData.participations.filter(r => r.who === uni);
  const cars = pageData.careers.filter(r => r.who === uni);
  const carsRev = pageData.careers.filter(r => r.who !== uni && (r.target || '').indexOf('[[' + uni + '|') >= 0);
  const hlds = pageData.holdings.filter(r => r.who === uni);
  const zi = facts.filter(f => f.rel === '字');
  const aliases = (per[0].aliases || []).filter(a => !zi.some(f => (f.o.t || '').indexOf(a) >= 0));
  const present = systemsIn(pack);
  const tag = per.map(e => e.f && e.f['身份标签']).find(t => t && !isEmptyVal(t));
  const places = facts.filter(f => f.rel === '籍贯' || f.rel === '居地');
  const bits = factBits(facts);
  const aka = (zi.length ? zi.map(f => `<span data-sys="${esc(f.sys)}">字${rich(f.o.t)} ${badge(f)}</span>`).join('；') : '') + (aliases.length ? (zi.length ? '　' : '') + '别名：' + aliases.map(esc).join('、') : '');
  const ident = [];
  if (tag) ident.push(`<p>身份：${rich(tag)}</p>`);
  places.slice(0, 2).forEach(f => ident.push(`<p data-sys="${esc(f.sys)}">${esc(f.rel)}：${rich(f.o.t)} ${badge(f)}</p>`));
  const sideRows = [];
  zi.forEach(f => sideRows.push(infoRow('字', `<div class="irow" data-sys="${esc(f.sys)}">${rich(f.o.t)} ${badge(f)}</div>`)));
  if (aliases.length) sideRows.push(infoRow('别名', aliases.map(esc).join('、')));
  if (tag) sideRows.push(infoRow('身份', rich(tag)));
  places.forEach(f => sideRows.push(infoRow(f.rel, `<div class="irow" data-sys="${esc(f.sys)}">${rich(f.o.t)} ${badge(f)}</div>`)));
  facts.filter(f => f.rel === '外貌' || f.rel === '性格' || /生卒|生年|卒年/.test(f.rel)).forEach(f => sideRows.push(infoRow(f.rel, `<div class="irow" data-sys="${esc(f.sys)}">${rich(f.o.t)} ${badge(f)}</div>`)));
  const side = sideRows.length ? `<aside class="infobox"><div class="ib-t">基本资料</div><table class="ib">${sideRows.map((row, i) => i >= 3 ? row.replace('<tr', '<tr class="more-fact"') : row).join('')}</table></aside>` : '';

  const carTxt = new Set(cars.map(r => plain(r.target)));
  const exp = facts.filter(f => !bits.isBasic(f) && !carTxt.has(plain(f.o.t))).map(f => ({ k: storyPos(f), html: `<tr data-sys="${esc(f.sys)}"><td>${rich(f.o.t)}${f.q ? ` <small class="q">（${rich(f.q)}）</small>` : ''}</td><td>${esc(f.rel)}</td><td>—</td><td>${sysChip(f.sys)}</td><td>${badge(f)}${cite(f)}</td></tr>` }))
    .concat(cars.map(r => ({ k: storyPos(r), html: `<tr data-sys="${esc(r.sys)}"><td>${rich(r.target)}${r.note ? ` <small class="q">（${esc(r.note)}）</small>` : ''}</td><td>${rich(r.rtype)}</td><td>${isEmptyVal(r.period) ? '—' : rich(r.period)}</td><td>${sysChip(r.sys)}</td><td>${badge(r)}${cite(r)}</td></tr>` })))
    .concat(carsRev.map(r => ({ k: storyPos(r), html: `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)} <small>（据对方的记载）</small></td><td>${rich(r.rtype)}</td><td>${isEmptyVal(r.period) ? '—' : rich(r.period)}</td><td>${sysChip(r.sys)}</td><td>${badge(r)}${cite(r)}</td></tr>` })))
    .sort((a, b) => a.k - b.k).map(x => x.html);
  const games = pageData.entities.filter(e => e.type === 'game' && e.uni === uni);
  const evIds = parts.map(r => r.event);
  const idset = new Set([uni].concat(perIds, evIds));
  const cs = pageData.comparisons.filter(c => (c.targets || []).some(t => idset.has(t)));
  const dsp = disputesFrom(cs);
  const blocks = [];
  const tocItems = [];
  function add(id, title, html, opts) {
    if (!html) return;
    tocItems.push([id, title, opts && opts.ro]);
    blocks.push(section(id, title, html, opts));
  }
  if (leads.length) add('life', '人物经历', leads.map(s => `<div data-sys="${esc(s.sys)}">${sysChip(s.sys, 'row-sys')}${stageHTML(s, name)}</div>`).join(''), { note: '按原文先后' });
  if (bits.items.length) add('fact', '基本资料', `<ul class="basic">${bits.items.join('')}</ul>`);
  if (parts.length) add('rec', '事件与战绩', parTable(parts.slice().sort((a, b) => storyPos(a) - storyPos(b)), 'person'));
  if (exp.length) add('car', '个人履历', table(['经历', '类别', '时期', '体系', '出处'], exp), { note: '按原文先后' });
  if (hlds.length) add('hld', '持有器物', table(['器物', '体系', '方式', '时间', '出处'], hlds.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.obj)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.how)}</td><td>${rich(r.time)}</td><td>${badge(r)}${cite(r)}</td></tr>`)));
  if (rels.length || rev.length) add('rel', '人物关系', table(['体系', '关系', '对象', '出处'], rels.map(s => `<tr data-sys="${esc(s.sys)}"><td>${sysChip(s.sys)}</td><td>${esc(s.rel)} ${s.st === '有争议' ? stChip('有争议') : ''}</td><td>${rich(s.o.t)}</td><td>${badge(s)}${cite(s)}</td></tr>`).concat(rev.map(s => `<tr data-sys="${esc(s.sys)}"><td>${sysChip(s.sys)}</td><td>${esc(REL_REVERSE[s.rel] || ('被' + s.rel))}</td><td>${A(subjOf(s))} <small>（据对方的记载）</small></td><td>${badge(s)}${cite(s)}</td></tr>`))));
  if (games.length) add('game', '游戏设定', table(['游戏条目', '体系', '说明'], games.map(g => `<tr data-sys="游戏"><td>${A(g.id)}</td><td>${sysChip('游戏')}</td><td>${rich((g.f && g.f['属性 / 技能（原样）']) || '')} ${badge(g)}</td></tr>`)) + '<p class="note">游戏里的设定只作并列参考，不当作史实。</p>');
  if (cs.length) add('cmp', '来源对照', cs.map(c => compareBlock(c)).join(''), { note: '同一件事，各来源怎么说' });
  if (dsp.length) add('dsp', '相关争议', disputeCards(dsp));
  add('lit', '文献索引', litIndex(stmts.concat(per, parts, cars, hlds)), { ro: 1 });
  const extra = otherSysHTML(present);
  if (extra.html) { tocItems.push(['others', '其他体系与收录情况']); blocks.push(extra.html); }
  const head = `${crumbs([['首页', '#/'], ['人物', '#/category/person'], [name]])}<div class="sheet"><header class="sheet-head"><div class="title"><h1>${esc(name)}</h1></div>${aka ? `<p class="aka">${aka}</p>` : ''}<p class="sysline">资料体系：${[...present].map(s => sysChip(s)).join(' ') || '—'}</p>${ident.length ? `<div class="ident">${ident.join('')}</div>` : ''}${sysbar()}${toc(tocItems)}</header>${side}<div class="sheet-body">${blocks.join('')}</div></div>`;
  page(head, name, { mono: present.size <= 1 });
}

function disputesFrom(cs) {
  const set = new Set();
  cs.forEach(c => { if (c.dispute) set.add(c.dispute); });
  pageData.entities.filter(e => e.type === 'dispute' && (e.cmp || []).some(x => cs.some(c => c.id === x))).forEach(e => set.add(e.id));
  return Array.from(set).map(i => byId[i]).filter(Boolean);
}
function disputeCards(list) {
  if (!list.length) return '';
  return list.map(d => `<div class="dcard"><a href="${href(d.id)}"><b>${esc(d.name)}</b></a><br><small>${rich((d.f && d.f['问题描述']) || '')}</small></div>`).join('');
}
function compareBlock(c, full) {
  const dsp = c.dispute ? ` · <a href="${href(c.dispute)}">相关争议</a>` : '';
  return `<div class="cmp" id="${c.id}"><div class="cmp-h"><b>${rich(c.obj)}</b>${dsp}${full ? '' : ` · <a href="#/compare/${c.id}">单独查看</a>`}</div><div class="cmp-cols">${(c.cols || []).map(col => {
    const p = passages[col.p]; const s = p && byId[p.src];
    if (!p || !s) return '';
    return `<div class="ccol" data-sys="${esc(col.sys)}"><div class="ccol-h">${layerTag(s.layer)} ${sysChip(col.sys)} <a href="#/source/${s.id}">${esc(s.name)}</a></div><p class="cc-t">${rich(col.text)} ${badge(col)}${cite(col)}</p><dl><dt>差异</dt><dd><span class="diff">${rich(col.diff || '')}</span></dd></dl></div>`;
  }).join('')}</div>${c.remark ? `<p class="cmp-r">${rich(c.remark)}</p>` : ''}</div>`;
}
function litIndex(records) {
  const m = {};
  records.forEach(r => (r.ev || []).forEach(v => {
    const p = passages[v.p];
    if (p && byId[p.src]) { const s = byId[p.src]; (m[s.id] = m[s.id] || { s, ps: {} }); m[s.id].ps[p.id] = (m[s.id].ps[p.id] || 0) + 1; }
    else if (v.src && byId[v.src]) { const s = byId[v.src]; (m[s.id] = m[s.id] || { s, ps: {}, urls: {} }); const k = v.url || v.loc || s.id; (m[s.id].urls = m[s.id].urls || {})[k] = ((m[s.id].urls || {})[k] || 0) + 1; }
  }));
  const arr = Object.keys(m).map(k => m[k]).sort((a, b) => String(a.s.layer).localeCompare(String(b.s.layer)));
  if (!arr.length) return noRec('尚无出处记录。');
  return table(['层级', '作品', '引用段落或网址'], arr.map(x => `<tr data-sys="${esc(x.s.system)}"><td>${layerTag(x.s.layer)}</td><td><a href="#/source/${x.s.id}">${esc(x.s.name)}</a></td><td>${Object.keys(x.ps).map(pid => `<a href="#/source/${x.s.id}?goto=p-${pid}">${esc(ploc(passages[pid]))}</a>`).join('　')}${(x.urls ? Object.keys(x.urls).map(u => (u.indexOf('http') === 0 ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>` : esc(u))) : []).join('　')}</td></tr>`));
}
function evTypeLabel(ev) { return ((ev && ev.f && ev.f['类型']) || '').replace(/〔[^〕]*〕/g, ''); }
function parTable(rows, by) {
  const head = by === 'person' ? ['事件', '类型', '体系', '角色', '结果', '出处'] : ['人物', '体系', '角色', '结果', '出处'];
  const body = rows.map(r => {
    const ev = byId[r.event]; const typ = evTypeLabel(ev);
    return by === 'person'
      ? `<tr data-sys="${esc(r.sys)}" data-evtyp="${esc(typ)}"><td>${A(r.event)}</td><td>${esc(typ)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.role)}</td><td>${rich(r.result)}</td><td>${badge(r)}${cite(r)}</td></tr>`
      : `<tr data-sys="${esc(r.sys)}" data-evtyp="${esc(typ)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.role)}</td><td>${rich(r.result)}</td><td>${badge(r)}${cite(r)}</td></tr>`;
  });
  const kinds = [];
  rows.forEach(r => { const t = evTypeLabel(byId[r.event]); if (t && kinds.indexOf(t) < 0) kinds.push(t); });
  const filt = kinds.length > 1 ? `<div class="evf" role="group" aria-label="按类型筛选">${['全部'].concat(kinds).map((t, i) => `<button type="button" class="fbtn evf-btn${i === 0 ? ' on' : ''}" data-evf="${esc(t === '全部' ? '' : t)}">${esc(t)}</button>`).join('')}</div>` : '';
  return filt + table(head, body);
}
function applyEvTypeFilter(box, typ) {
  $$('tbody tr', box).forEach(tr => { tr.hidden = !!(typ && tr.dataset.evtyp !== typ); });
  $$('.evf-btn', box).forEach(b => b.classList.toggle('on', (b.dataset.evf || '') === (typ || '')));
}

const IB_HIDE = ['现代对应', '坐标', '位置精度', '真实性', '三个时间', '版本差异', '误传标记'];
const IB_LABEL = { '所属行政区（带时期）': '所属行政区' };
function entityHeadMeta(e) {
  const bits = [];
  if (e.type === 'event') {
    const chs = [];
    (e.ev || []).forEach(v => { const c = chapOf(v.loc); if (c && chs.indexOf(c) < 0) chs.push(c); });
    if (chs.length) bits.push(chs[0]);
    const kind = e.f && e.f['类型'];
    if (kind && !isEmptyVal(kind)) bits.push(plain(kind));
  } else if (e.type === 'object') {
    const hs = pageData.holdings.filter(r => r.obj === e.id);
    if (hs.length) bits.push('持有人：' + hs.map(r => nameOf(r.who)).filter((n, i, a) => a.indexOf(n) === i).join('、'));
  } else if (e.type === 'dispute') {
    const w = writingsFrom(e);
    if (w) bits.push('不同写法：' + w);
  } else {
    const kind = e.f && (e.f['类型'] || e.f['类别']);
    if (kind && !isEmptyVal(kind)) bits.push(plain(kind));
  }
  return bits.join(' · ');
}
function writingsFrom(e) {
  const src = (e.name || '') + ((e.f && e.f['问题描述']) || '');
  const qs = [];
  String(src).replace(/[“「]([^”」]{1,16})[”」]/g, (_, t) => { qs.push(t); return ''; });
  const uniq = [...new Set(qs)];
  return uniq.length >= 2 ? uniq.join(' / ') : '';
}
async function viewEntity(type, id, my) {
  if (!known(id)) return view404();
  const url = entryUrl(id);
  if (!hasJSON(url)) showLoading(searchById[id] ? searchById[id].name : '');
  const pack = await loadJSON(url);
  if (my !== routeGen) return;
  mount(pack);
  const e = pageData.entities.find(x => x.id === id) || byId[id];
  if (!e || e.type !== type) return view404();
  if (e.stub) return viewStub(e);
  const present = systemsIn(pack);
  const blocks = [];
  const tocItems = [];
  function add(sid, title, html, opts) { if (!html) return; tocItems.push([sid, title, opts && opts.ro]); blocks.push(section(sid, title, html, opts)); }
  const leads = pageData.statements.filter(s => s.s === e.id && s.desc);
  let recs = [e].concat(pageData.statements.filter(s => s.s === e.id || (s.o && s.o.ref === e.id)));
  if (type === 'event') {
    const parts = pageData.participations.filter(r => r.event === e.id);
    const q = pageData.quantities.filter(r => r.event === e.id);
    recs = recs.concat(parts, q);
    const rootOf = x => (x && x.parent && byId[x.parent] && byId[x.parent]._full) ? rootOf(byId[x.parent]) : x;
    const tnode = n => {
      const ks = pageData.entities.filter(x => x.parent === n.id && x.type === 'event');
      const kind = ((n.f && n.f['类型']) || '').replace(/〔[^〕]*〕/g, '');
      return `<li data-sys="${esc(n.system || '')}" class="${n.id === e.id ? 'cur' : ''}">${n.id === e.id ? `<b>${esc(n.name)}</b>` : A(n.id)} ${sysChip(n.system || '')} <small>${esc(kind)}</small>${ks.length ? '<ul>' + ks.map(tnode).join('') + '</ul>' : ''}</li>`;
    };
    const root = rootOf(e);
    if (root) add('tree', '事件层级', `<ul class="tree">${tnode(root)}</ul>`);
    add('par', '参与记录', parts.length ? parTable(parts, 'event') : '');
    if (q.length) add('qty', '数量记录', table(['对象', '数值', '口径', '是否争议', '体系', '出处'], q.map(r => `<tr data-sys="${esc(r.sys)}"><td>${rich(r.target)}</td><td>${rich(r.value)}</td><td>${rich(r.basis)}</td><td>${rich(r.dispute || '')}</td><td>${sysChip(r.sys)}</td><td>${badge(r)}${cite(r)}</td></tr>`)) + '<p class="note">数字均照原文，并注明口径。</p>');
  }
  if (type === 'place') {
    const evs = pageData.entities.filter(x => x.type === 'event');
    const kids = pageData.entities.filter(x => x.type === 'place' && x.id !== e.id);
    const ppl = pageData.statements.filter(s => s.o && s.o.ref === e.id && byId[s.s] && byId[s.s].type === 'person');
    if (evs.length || ppl.length || kids.length) add('pl', '相关事件与人物', `<h3>发生于此的事件</h3>${evs.length ? '<ul class="plain">' + evs.map(x => `<li data-sys="${esc(x.system)}">${A(x.id)} ${sysChip(x.system)} ${badge(x)}</li>`).join('') + '</ul>' : noRec('暂无。')}<h3>以此为籍贯或活动地的人物</h3>${ppl.length ? '<ul class="plain">' + ppl.map(s => `<li data-sys="${esc(s.sys)}">${A(subjOf(s))} · ${esc(s.rel)} ${badge(s)}</li>`).join('') + '</ul>' : noRec('暂无。')}${kids.length ? `<h3>下辖或包含</h3><ul class="plain">${kids.map(x => `<li>${A(x.id)}</li>`).join('')}</ul>` : ''}`);
    recs = recs.concat(ppl);
  }
  if (type === 'object') {
    const h = pageData.holdings.filter(r => r.obj === e.id);
    recs = recs.concat(h);
    if (h.length) add('hld', '持有记录', table(['持有人', '体系', '方式', '时间', '出处'], h.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.how)}</td><td>${rich(r.time)}</td><td>${badge(r)}${cite(r)}</td></tr>`)));
  }
  if (type === 'force' || type === 'office') {
    const mem = pageData.careers.filter(r => (r.target || '').indexOf('[[' + e.id + '|') >= 0);
    recs = recs.concat(mem);
    if (mem.length) add(type === 'force' ? 'mem' : 'hold', type === 'force' ? '成员与人员' : '任职记录', table(['人物', '体系', '类型', '时期', '出处'], mem.map(r => `<tr data-sys="${esc(r.sys)}"><td>${A(r.who)}</td><td>${sysChip(r.sys)}</td><td>${rich(r.rtype)}${r.note ? ` <small class="q">（${esc(r.note)}）</small>` : ''}</td><td>${rich(r.period)}</td><td>${badge(r)}${cite(r)}</td></tr>`)));
  }
  const otherRows = pageData.statements.filter(s => (s.s === e.id && !s.desc) || (s.o && s.o.ref === e.id));
  if (otherRows.length && type !== 'dispute') {
    const rows = otherRows.map(s => {
      const rev = s.s !== e.id;
      return `<tr data-sys="${esc(s.sys)}"><td>${sysChip(s.sys)}</td><td>${esc(rev ? (REL_REVERSE[s.rel] || ('被' + s.rel)) : s.rel)}</td><td>${rev ? A(subjOf(s)) : rich(s.o.t)}${!rev && s.q ? ` <small>（${rich(s.q)}）</small>` : ''}</td><td>${stChip(s.st)}</td><td>${badge(s)}${cite(s)}</td></tr>`;
    });
    add('rel', '相关记载', table(['体系', '关系', '内容', '状态', '出处'], rows));
  }
  const treeIds = new Set([e.id].concat(pageData.entities.filter(x => x.parent === e.id).map(x => x.id), e.parent ? [e.parent] : []));
  const cs = pageData.comparisons.filter(c => (c.targets || []).some(t => treeIds.has(t)));
  if (cs.length) add('cmp', '来源对照', cs.map(c => compareBlock(c)).join(''), { note: '同一件事，各来源怎么说' });
  const dsp = disputesFrom(cs);
  if (dsp.length) add('dsp', '相关争议', disputeCards(dsp));
  add('lit', '文献索引', litIndex(recs), { ro: 1 });
  const extra = otherSysHTML(present);
  if (extra.html) { tocItems.push(['others', '其他体系与收录情况']); blocks.push(extra.html); }
  const meta = entityHeadMeta(e);
  const lead = leads.length ? leads.map(s => `<div data-sys="${esc(s.sys)}">${stageHTML(s, e.name)}</div>`).join('') : '';
  const fieldRows = Object.keys(e.f || {}).filter(k => IB_HIDE.indexOf(k) < 0 && !isEmptyVal(e.f[k])).map(k => infoRow(IB_LABEL[k] || k, rich(e.f[k])));
  if (e.aliases && e.aliases.length) fieldRows.unshift(infoRow('别名', e.aliases.map(esc).join('、')));
  if (e.ev && e.ev.length) fieldRows.push(infoRow('本条出处', badge(e) + cite(e)));
  const box = fieldRows.length ? `<aside class="infobox"><div class="ib-t">基本资料</div><table class="ib">${fieldRows.join('')}</table></aside>` : '';
  const tname = types[type] ? types[type].name : type;
  page(`${crumbs([['首页', '#/'], [tname, '#/category/' + type], [e.name]])}<div class="sheet"><header class="sheet-head"><div class="title"><h1>${esc(e.name)}</h1>${e.st === '有争议' ? stChip('有争议') : ''}</div>${meta ? `<p class="aka">${esc(meta)}</p>` : ''}<p class="sysline">资料体系：${[...present].map(s => sysChip(s)).join(' ') || sysChip(e.system || '')}</p>${sysbar()}${lead && type !== 'person' ? '' : ''}${toc(tocItems)}</header>${box}<div class="sheet-body">${lead}${blocks.join('')}</div></div>`, e.name, { mono: present.size <= 1 });
}
function viewStub(e) {
  const refs = pageData.statements.filter(s => (s.o && s.o.ref === e.id) || ((s.o && s.o.t) || '').indexOf('[[' + e.id + '|') >= 0);
  page(`${crumbs([['首页', '#/'], [types[e.type].name, '#/category/' + e.type], [e.name]])}<div class="title"><h1>${esc(e.name)}</h1><span class="stc" data-s="尚未整理">待建设词条</span></div><div class="stub"><p><b>这个词条暂未收录。</b></p><p class="note">暂未收录不代表历史或作品里没有。</p>${refs.length ? '<h3>谁提到了它</h3><ul>' + refs.map(s => `<li>${A(subjOf(s))}</li>`).join('') + '</ul>' : ''}</div>`, e.name);
}

function renderPassage(p, hl) {
  let body = esc(p.text || '');
  if (hl && p.text && p.text.indexOf(hl) >= 0) {
    const i = p.text.indexOf(hl);
    body = esc(p.text.slice(0, i)) + '<mark class="hit">' + esc(hl) + '</mark>' + esc(p.text.slice(i + hl.length));
  }
  const topic = p.topic ? `<p class="passage-topic">${esc(p.kind || '')}${p.kind ? ' · ' : ''}${esc(p.topic)}</p>` : '';
  return `<article class="passage" id="p-${p.id}"><div class="passage-n">¶${p.n}</div><div><div class="passage-h"></div>${topic}<div class="passage-text">${body}</div></div></article>`;
}
function citeList(items) {
  if (!items || !items.length) return '<li class="none">暂无</li>';
  return items.map(it => {
    const label = (it.parts || []).map(part => part.href ? `<a href="${esc(part.href)}">${esc(part.text)}</a>` : esc(part.text || '')).join('');
    return `<li data-sys="${esc(it.sys || '')}">${label} ${it.st ? stChip(it.st) : ''}</li>`;
  }).join('');
}
async function viewSource(id, my, hl) {
  if (!searchById[id] && !(SH.meta.chapters || []).some(c => c.src === id)) return view404();
  const url = textUrl(id);
  const title = searchById[id] ? searchById[id].name : '';
  if (!hasJSON(url)) showLoading(title);
  const data = await loadJSON(url);
  if (my !== routeGen) return;
  const src = data.source;
  if (!src) return view404();
  mount({ entities: [src], sources: [src], passages: data.passages || [], statements: [], participations: [], careers: [], holdings: [], quantities: [], comparisons: [], pos: {} });
  const li = layerInfo[src.layer] || { name: '', eg: '', sys: '' };
  const paras = (data.passages || []).map(p => {
    const cites = (data.cites && data.cites[p.id]) || [];
    const byT = {};
    cites.forEach(c => { byT[c.kind] = (byT[c.kind] || 0) + 1; });
    const sum = Object.keys(byT).map(k => k + ' ' + byT[k]).join('，');
    return renderPassage(p, hl) .replace('</article>', `<details class="para-u ro"><summary>被引用 ${cites.length} 次${sum ? '（' + esc(sum) + '）' : ''}</summary><ul>${citeList(cites)}</ul></details></article>`);
  }).join('');
  const edn = (src.editions || []).map(x => x.name).filter(Boolean)[0] || '';
  const ednInfo = (src.editions || []).map(x => x.info).filter(Boolean)[0] || '';
  const fields = Object.keys(src.f || {}).filter(k => k !== '版权' && !isEmptyVal(src.f[k])).map(k => infoRow(k, (k === '网址' && String(src.f[k]).indexOf('http') === 0) ? `<a href="${esc(src.f[k])}" target="_blank" rel="noopener">${esc(src.f[k])}</a>` : rich(src.f[k]))).join('');
  const box = fields ? `<aside class="infobox"><div class="ib-t">文献</div><table class="ib">${infoRow('层级', layerTag(src.layer) + ' ' + esc(li.name))}${fields}</table></aside>` : '';
  const web = (data.webCites || []).length ? section('use', '引用此页的记录', `<ul>${citeList(data.webCites)}</ul>`, { ro: 1 }) : '';
  page(`${crumbs([['首页', '#/'], ['原文', '#/category/source'], [src.name]])}<div class="sheet"><header class="sheet-head"><div class="title"><h1>${esc(src.name)}</h1>${layerTag(src.layer)}</div><p class="ednote">${edn ? '版本：' + esc(plain(edn)) + '。' : ''}${ednInfo ? esc(plain(ednInfo)) : ''}</p><p class="sysline">${esc(li.name || '')}${li.sys ? ' · 通常属于「' + esc(li.sys) + '」' : ''}</p>${toc([['text', '原文'], ['ed', '版本'], ['cp', '版权与使用']])}</header>${box}<div class="sheet-body">${section('text', '原文', paras || noRec('这一页没有逐段原文。'), { note: (data.passages || []).length ? '共 ' + data.passages.length + ' 段' : '' })}${section('ed', '版本', table(['版本', '说明'], (src.editions || []).map(x => `<tr><td>${rich(x.name)}</td><td>${rich(x.info || '')}</td></tr>`)))}${section('cp', '版权与使用边界', `<p>${rich((src.f && src.f['版权']) || '')}</p>`)}${web}</div></div>`, src.name, { mono: true });
}

async function viewDispute(id, my) {
  return viewEntity('dispute', id, my);
}
async function viewCompare(id, my) {
  if ((SH.cmps || []).indexOf(id) < 0) return view404();
  const url = entryUrl(id);
  if (!hasJSON(url)) showLoading('来源对照');
  const pack = await loadJSON(url);
  if (my !== routeGen) return;
  mount(pack);
  const c = (pack.comparisons || []).find(x => x.id === id) || cmps[id];
  if (!c) return view404();
  page(`${crumbs([['首页', '#/'], ['来源对照']])}<div class="title"><h1>来源对照</h1></div><div class="rest">${compareBlock(c, true)}</div>`, '来源对照');
}

function dirItem(type, i) {
  let meta = '';
  if (type === 'person') meta = i.ident || '';
  else if (type === 'event') meta = [i.ch, i.kind].filter(Boolean).join(' · ');
  else if (type === 'object') meta = i.holder ? '持有人：' + i.holder : (i.kind || '');
  else if (type === 'dispute') meta = i.writings ? '不同写法：' + i.writings : '';
  else meta = i.kind || (i.systems || []).join('、');
  const blur = oneSentence(i.intro || '');
  return `<li id="row-${esc(i.id)}" data-row="${esc(i.id)}"><a href="${esc(i.href)}"><span class="nm">${esc(i.name)}</span>${meta ? `<span class="meta">${esc(meta)}</span>` : ''}${blur ? `<span class="blurb">${esc(blur)}</span>` : ''}</a></li>`;
}
function listTable(type, items) {
  const nameCell = i => `<td><a class="${i.stub ? 'red' : ''}" href="${esc(i.href)}"><b>${esc(i.name)}</b></a></td>`;
  const sysCell = i => `<td>${(i.systems || []).map(s => sysChip(s)).join(' ')}</td>`;
  if (type === 'person') return table(['姓名', '体系', '别名', '字', '简介', '归属'], items.map(i => `<tr class="plist" id="row-${esc(i.id)}" data-row="${esc(i.id)}">${nameCell(i)}${sysCell(i)}<td>${esc(i.alias || '')}</td><td>${esc(i.zi || '')}</td><td class="keyc intro">${i.intro ? clampBox(esc(i.intro)) : ''}</td><td>${esc(i.affil || '')}</td></tr>`), 'list plist');
  if (type === 'event') return table(['名称', '体系', '回目', '类型', '相关人物', '简介'], items.map(i => `<tr id="row-${esc(i.id)}" data-row="${esc(i.id)}">${nameCell(i)}${sysCell(i)}<td>${esc(i.ch || '')}</td><td>${esc(cut(i.kind || '', 24))}</td><td class="ppl">${(i.people || []).length ? clampBox((i.people || []).map(p => `<a href="${esc(p.href)}">${esc(p.name)}</a>`).join('、')) : '—'}</td><td class="keyc intro">${i.intro ? clampBox(esc(i.intro)) : ''}</td></tr>`), 'list clist');
  if (type === 'object') return table(['名称', '体系', '持有人', '类型', '简介'], items.map(i => `<tr id="row-${esc(i.id)}" data-row="${esc(i.id)}">${nameCell(i)}${sysCell(i)}<td>${esc(i.holder || '')}</td><td>${esc(i.kind || '')}</td><td class="keyc intro">${i.intro ? clampBox(esc(i.intro)) : ''}</td></tr>`), 'list');
  if (type === 'dispute') return table(['名称', '体系', '不同写法', '说明'], items.map(i => `<tr id="row-${esc(i.id)}" data-row="${esc(i.id)}">${nameCell(i)}${sysCell(i)}<td>${esc(i.writings || '')}</td><td class="keyc intro">${i.intro ? clampBox(esc(i.intro)) : ''}</td></tr>`), 'list');
  if (type === 'lore' || type === 'office') return table(['名称', '体系', '类型', '相关人物', '简介'], items.map(i => `<tr id="row-${esc(i.id)}" data-row="${esc(i.id)}">${nameCell(i)}${sysCell(i)}<td>${esc(cut(i.kind || '', 24))}</td><td class="ppl">${(i.people || []).length ? clampBox((i.people || []).map(p => `<a href="${esc(p.href)}">${esc(p.name)}</a>`).join('、')) : '—'}</td><td class="keyc intro">${i.intro ? clampBox(esc(i.intro)) : ''}</td></tr>`), 'list clist');
  return table(['名称', '体系', '类型', '简介'], items.map(i => `<tr id="row-${esc(i.id)}" data-row="${esc(i.id)}">${nameCell(i)}${sysCell(i)}<td>${esc(cut(i.kind || '', 24))}</td><td class="keyc">${esc(cut(i.intro || '', 80))}</td></tr>`), 'list');
}
async function viewCategory(type, q, my) {
  const t = types[type];
  if (!t) return view404();
  if (type === 'source') {
    page(`${crumbs([['首页', '#/'], ['索引', '#/categories'], [t.name]])}<div class="title"><h1>原文目录</h1></div><p class="small">原文先按书列出。点书名展开章回或分卷，再点条目打开。各书可分别展开或收起。</p>${chapterIndexHTML()}`, '原文');
    return;
  }
  const url = listUrl(type);
  if (!hasJSON(url)) showLoading(t.name);
  const all = await loadJSON(url);
  if (my !== routeGen) return;
  const fs = q.sys || '', fl = q.layer || '', kw = q.kw || '';
  const items = all.filter(i => (!fs || (i.systems || []).indexOf(fs) >= 0) && (!fl || (i.layers || []).indexOf(fl) >= 0) && (!kw || ((i.name || '') + (i.alias || '') + (i.zi || '') + (i.intro || '') + (i.kind || '') + (i.affil || '') + (i.holder || '') + (i.writings || '')).indexOf(kw) >= 0));
  const pages = Math.max(1, Math.ceil(items.length / PAGE));
  const pageN = items.length ? clampPage('category', type, q, items.length, pages) : 1;
  const slice = items.slice((pageN - 1) * PAGE, pageN * PAGE);
  const start = items.length ? (pageN - 1) * PAGE + 1 : 0;
  const end = Math.min(pageN * PAGE, items.length);
  const mk = (k, v, label, cur) => {
    const nq = { sys: q.sys || '', layer: q.layer || '', kw: q.kw || '' };
    nq[k] = v;
    if (!nq[k]) delete nq[k];
    return `<a class="fbtn ${cur === v ? 'on' : ''}" href="${catHref(type, nq)}">${label}</a>`;
  };
  const count = items.length ? `共 ${items.length} 条 · 当前 ${start}–${end} 条` : '共 0 条';
  const filtered = (fs || fl || kw) ? `（筛选自 ${all.length} 条）` : '';
  const filters = `<form id="kwform" class="kwform" data-type="${esc(type)}"><input type="search" name="kw" value="${esc(kw)}" placeholder="筛选名称、别名或简介" aria-label="筛选"><button type="submit">筛选</button></form><div class="filters"><div><span class="sb-l">体系</span>${mk('sys', '', '全部', fs)}${SH.systems.map(s => mk('sys', s, s, fs)).join('')}</div><div><span class="sb-l">层级</span>${mk('layer', '', '全部', fl)}${SH.layers.map(l => mk('layer', l.id, l.id, fl)).join('')}</div></div>`;
  const body = items.length ? `<div class="list-desk">${listTable(type, slice)}</div><ul class="dir">${slice.map(i => dirItem(type, i)).join('')}</ul>${pagerHTML('category', type, q, pageN, pages)}` : noRec('没有符合条件的条目。');
  page(`${crumbs([['首页', '#/'], ['索引', '#/categories'], [t.name]])}<div class="title"><h1>${esc(t.name)}</h1></div><p class="small">${esc(t.desc || '')}</p><p class="countline">${count}${filtered}</p>${filters}${body}`, t.name);
  if (window.performance && performance.mark) performance.mark('sg-list-ready');
}
function viewCategories() {
  const c = SH.meta.counts.byType || {};
  page(`${crumbs([['首页', '#/'], ['索引']])}<div class="title"><h1>索引</h1></div><div class="rest"><h2>按资料类型</h2><div class="cards">${SH.types.map(t => `<a class="card" href="#/category/${t.id}"><b>${esc(t.name)}</b><span class="n">${c[t.id] || 0}</span><small>${esc(t.desc || '')}</small></a>`).join('')}</div><h2>原文回目</h2>${chapterIndexHTML()}<h2>按来源层级</h2><ul class="layers wide">${SH.layers.map(l => `<li><a href="#/layer/${l.id}">${layerTag(l.id)} <b>${esc(l.name)}</b></a><small>${esc(l.eg || '')}</small></li>`).join('')}</ul><h2>按知识体系</h2><div class="syss">${SH.systems.map(s => `<a href="#/search?sys=${encodeURIComponent(s)}">${sysChip(s)}</a>`).join('')}</div></div>`, '索引');
}
function viewLayer(l, q) {
  const li = layerInfo[l];
  if (!li) return view404();
  const srcs = SH.search.filter(s => s.layer === l && s.type === 'source');
  const ents = SH.search.filter(s => s.layer === l && s.type !== 'source');
  const pages = Math.max(1, Math.ceil(ents.length / PAGE) || 1);
  const pageN = ents.length ? clampPage('layer', l, q, ents.length, pages) : 1;
  const slice = ents.slice((pageN - 1) * PAGE, pageN * PAGE);
  const groups = SH.types.filter(t => t.id !== 'source').map(t => [t, slice.filter(e => e.type === t.id)]).filter(x => x[1].length);
  const start = ents.length ? (pageN - 1) * PAGE + 1 : 0;
  const end = Math.min(pageN * PAGE, ents.length);
  page(`${crumbs([['首页', '#/'], ['索引', '#/categories'], ['层级 ' + l]])}<div class="title"><h1>${layerTag(l)} ${esc(li.name)}</h1></div><div class="rest"><p>${esc(li.eg || '')}</p><h2>属于此层的作品</h2>${srcs.length ? '<ul class="plain">' + srcs.map(s => `<li>${A(s.id, s.name)}</li>`).join('') + '</ul>' : noRec('暂未收录。')}<h2>以此层为主要出处的条目</h2><p class="countline">${ents.length ? `共 ${ents.length} 条 · 当前 ${start}–${end} 条` : '共 0 条'}</p>${groups.map(([t, es]) => `<h3>${esc(t.name)}</h3><div class="chips">${es.map(e => A(e.id, e.name)).join('')}</div>`).join('') || noRec('暂无。')}${pagerHTML('layer', l, q, pageN, pages)}</div>`, '层级 ' + l);
}
function doSearch(q, f, sysf) {
  q = (q || '').trim().toLowerCase();
  return SH.search.filter(i => (!f || i.type === f) && (!sysf || (i.systems || []).indexOf(sysf) >= 0) && (!q || (i.name + ' ' + (i.alias || []).join(' ') + ' ' + i.id).toLowerCase().indexOf(q) >= 0));
}
function hl(t, k) { const s = esc(t); if (!k) return s; return s.split(esc(k)).join('<mark>' + esc(k) + '</mark>'); }
function viewSearch(q) {
  const kw = q.q || '', f = q.type || '', sf = q.sys || '';
  const res = doSearch(kw, f, sf);
  const pages = Math.max(1, Math.ceil(res.length / PAGE) || 1);
  const pageN = res.length ? clampPage('search', '', q, res.length, pages) : 1;
  const slice = res.slice((pageN - 1) * PAGE, pageN * PAGE);
  const mk = (k, v, label, cur) => { const nq = { q: q.q || '', type: q.type || '', sys: q.sys || '' }; nq[k] = v; if (!nq[k]) delete nq[k]; return `<a class="fbtn ${cur === v ? 'on' : ''}" href="${searchHref(nq)}">${label}</a>`; };
  const start = res.length ? (pageN - 1) * PAGE + 1 : 0;
  const end = Math.min(pageN * PAGE, res.length);
  page(`${crumbs([['首页', '#/'], ['搜索']])}<div class="title"><h1>搜索</h1></div><form class="bigsearch" id="sform" data-base="1"><input id="sq" type="search" value="${esc(kw)}" placeholder="人物、字号、事件、器物…" aria-label="搜索"><button type="submit">搜索</button></form><div class="filters"><div><span class="sb-l">类型</span>${mk('type', '', '全部', f)}${SH.types.map(t => mk('type', t.id, t.name, f)).join('')}</div><div><span class="sb-l">体系</span>${mk('sys', '', '全部', sf)}${SH.systems.map(s => mk('sys', s, sf)).join('')}</div></div><p class="countline">${res.length ? `共 ${res.length} 条 · 当前 ${start}–${end} 条` : '共 0 条'}</p><p class="small">搜字号、别名也能命中，例如「玄德」。</p><ul class="results">${slice.map(i => `<li><a class="${i.stub ? 'red' : ''}" href="${esc(i.href)}"><b>${hl(i.name, kw)}</b></a> <span class="tp">${esc(types[i.type] ? types[i.type].name : i.type)}</span> ${(i.systems || []).map(s => sysChip(s)).join(' ')}${(i.alias || []).length ? ` <small>别名：${hl((i.alias || []).join('、'), kw)}</small>` : ''}</li>`).join('') || '<li class="none">没有结果。可以去 <a href="#/categories">索引</a> 看看。</li>'}</ul>${pagerHTML('search', '', q, pageN, pages)}`, '搜索');
  const form = $('#sform');
  if (form) form.addEventListener('submit', ev => { ev.preventDefault(); location.hash = searchHref(Object.assign({}, q, { q: $('#sq').value.trim(), page: 1 })); });
}
function viewAbout() {
  page(`${crumbs([['首页', '#/'], ['阅读指南']])}<div class="title"><h1>阅读指南</h1></div><div class="rest guide"><p><b>当前收录：${esc(SH.meta.dataset)}，内容待人工核对。</b></p><h2>1. 查看出处</h2><p>普通阅读时，句子旁边是「查看出处」。点开后先看引文，再看作品、版本、回目和段号，然后可以阅读原文上下文。研究模式改回显示来源层级，并在句后展开引文。</p><h2>2. 来源层级</h2><ul class="layers wide">${SH.layers.map(l => `<li>${layerTag(l.id)} <b>${esc(l.name)}</b><small>${esc(l.eg || '')}</small></li>`).join('')}</ul><h2>3. 知识体系</h2><p>${SH.systems.map(s => sysChip(s)).join(' ')}　目前以「演义」为主。没有内容的体系写「尚未整理」，<b>这不代表历史或作品里没有</b>。</p><h2>4. 状态</h2><p>${(SH.statuses['知识'] || []).map(stChip).join(' ')}　「已知」只表示原文里这样写，不代表史实。</p><h2>5. 从原文返回</h2><p>关闭出处后，焦点回到刚才的按钮。从原文返回时，回到打开出处前的位置。</p></div>`, '阅读指南');
}
function view404() { page(`<div class="title"><h1>没有找到这一页</h1></div><div class="rest"><p>这个地址没有对应的页面。<a href="#/">回首页</a>　<a href="#/categories">看索引</a></p></div>`, '未找到'); }
function viewFail() { page(`<div class="title"><h1>暂时没有载入</h1></div><div class="rest"><p>这一页没有载入成功。请刷新重试。</p></div>`, '未载入'); }

function saveMem(hash, data) {
  memStore[hash || '#/'] = data;
  try { sessionStorage.setItem('sg.mem', JSON.stringify(memStore)); } catch (e) {}
}
function rowById(id) {
  const nodes = document.querySelectorAll('[data-row]');
  let fallback = null;
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].getAttribute('data-row') !== id) continue;
    if (!fallback) fallback = nodes[i];
    if (nodes[i].offsetParent !== null) return nodes[i];
  }
  return fallback;
}
function restore(m) {
  window.scrollTo({ left: 0, top: m.y || 0, behavior: 'instant' });
  if (m.row) {
    const el = rowById(m.row);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > window.innerHeight - 8) el.scrollIntoView({ block: 'center', behavior: 'instant' });
      el.classList.add('backflash');
    }
  }
  if (m.focus) {
    let b = null;
    try { b = document.querySelector('[data-ev="' + CSS.escape(m.focus) + '"]'); } catch (e) { b = null; }
    if (b && b.focus) b.focus({ preventScroll: true });
  }
}
function goTo(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: 'instant' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1600);
}
function openDrawer(id, btn) {
  const r = REG[id];
  if (!r) return;
  drawerBtn = btn || null;
  const label = r.name || (r.rel ? `${r.rel}：${(r.o && r.o.t) || ''}` : (r.target || r.id));
  const evs = r.ev || [];
  const sg = r.sg ? `<div class="callout">与另一条出自同一来源：<b>${esc(String(r.sg).split(' · ').pop())}</b></div>` : '';
  $('#drawerBody').innerHTML = `<p class="d-t">${esc(plain(String(label)).slice(0, 80))}</p><p>${r.sys || r.system ? sysChip(r.sys || r.system) : ''} ${r.st ? stChip(r.st) : ''}</p>${sg}<h4>出处（${evs.length}）</h4>` + (evs.length ? evs.map(v => {
    const p = passages[v.p];
    const quote = v.quote ? `<blockquote class="quote">「${esc(v.quote)}」</blockquote>` : (p ? '<p class="small">这条出处对应整段，没有单独摘出的短句。</p>' : '');
    if (!p) {
      const s = v.src && byId[v.src];
      const layer = (s && s.layer) || v.layer || 'L5';
      const li = layerInfo[layer] || { name: '' };
      return `<div class="evc">${quote}<dl><dt>作品</dt><dd>${s ? `<a href="#/source/${s.id}">${esc(s.name)}</a>` : esc(v.loc || '网络百科')}</dd><dt>网址</dt><dd>${evUrl(v) || '—'}</dd><dt>层级</dt><dd>${layerTag(layer)} ${esc(li.name)}</dd><dt>支持性质</dt><dd>${esc(v.support || '')}</dd></dl></div>`;
    }
    const s = byId[p.src];
    const li = s ? (layerInfo[s.layer] || { name: '' }) : { name: '' };
    const hl = v.quote ? '&hl=' + encodeURIComponent(v.quote) : '';
    const srcHref = s ? `#/source/${s.id}?goto=p-${p.id}${hl}` : '#/';
    const edn = s && s.editions ? (s.editions.find(x => x.id === p.edn) || {}).name : '';
    return `<div class="evc">${quote}<dl><dt>作品</dt><dd>${s ? `<a href="#/source/${s.id}">${esc(s.name)}</a>` : ''}</dd><dt>版本</dt><dd>${edn ? esc(plain(edn)) : '—'}</dd><dt>回目</dt><dd>${esc(p.cn || '')}</dd><dt>段号</dt><dd><a href="${srcHref}">¶${p.n}</a></dd><dt>层级</dt><dd>${s ? layerTag(s.layer) + ' ' + esc(li.name) : ''}</dd><dt>支持性质</dt><dd>${esc(v.support || '')}</dd></dl><p><a class="btn ctx" href="${srcHref}">阅读原文上下文</a></p></div>`;
  }).join('') : '<div class="evc warn">暂无出处。</div>');
  $('#drawer').hidden = false; $('#overlay').hidden = false; document.body.classList.add('lock');
  const close = $('#drawerClose'); if (close) close.focus();
}
function closeDrawer(opts) {
  const box = $('#drawer');
  if (!box || box.hidden) return;
  box.hidden = true; $('#overlay').hidden = true; document.body.classList.remove('lock');
  const focus = !opts || opts.focus !== false;
  const b = drawerBtn; drawerBtn = null;
  if (focus && b && b.focus) b.focus();
}

function showSuggest(input) {
  const box = input.id === 'q' ? $('#suggest') : $('#bsuggest');
  if (!box) return;
  const v = input.value.trim();
  if (!v) { box.hidden = true; return; }
  const r = doSearch(v).slice(0, 8);
  box.innerHTML = r.length ? r.map(i => `<a href="${esc(i.href)}">${hl(i.name, v)} <small>${esc(types[i.type] ? types[i.type].name : '')} · ${(i.systems || []).join(' / ')}</small></a>`).join('') + `<a class="all" href="#/search?q=${encodeURIComponent(v)}">查看全部结果</a>` : '<span class="none">没有匹配，可能暂未收录</span>';
  box.hidden = false;
}
window.__sgSearch = function (form) {
  const input = form.querySelector('input[type="search"]');
  const v = input ? input.value.trim() : '';
  const sug = form.querySelector('.suggest'); if (sug) sug.hidden = true;
  location.hash = '#/search?q=' + encodeURIComponent(v);
  return false;
};

async function route() {
  const my = ++routeGen;
  closeDrawer({ focus: false });
  const raw = (location.hash || '').replace(/^#\/?/, '');
  const parts = raw.split('?');
  const path = parts[0];
  const q = Object.fromEntries(new URLSearchParams(parts[1] || ''));
  const seg = path.split('/').filter(Boolean).map(decodeURIComponent);
  const a = seg[0], b = seg[1];
  const isPop = popped; popped = false;
  const RD = SH.redirects || {};   // 争议裁定后已并入他处的词条：旧地址跳到保留的词条
  if (b && Object.prototype.hasOwnProperty.call(RD, b) && (a === 'person' || TYPE_ROUTE.indexOf(a) >= 0)) { location.replace('#/' + a + '/' + encodeURIComponent(RD[b]) + (parts[1] ? '?' + parts[1] : '')); return; }
  try {
    if (!a) viewHome();
    else if (a === 'person' && b) await viewPerson(b, my);
    else if (a === 'source' && b) await viewSource(b, my, q.hl || '');
    else if (TYPE_ROUTE.indexOf(a) >= 0 && b) await viewEntity(a, b, my);
    else if (a === 'category' && b) await viewCategory(b, q, my);
    else if (a === 'categories') viewCategories();
    else if (a === 'layer' && b) viewLayer(b, q);
    else if (a === 'search') viewSearch(q);
    else if (a === 'compare' && b) await viewCompare(b, my);
    else if (a === 'about' || a === 'template') viewAbout();
    else view404();
  } catch (err) {
    if (my !== routeGen) return;
    viewFail();
  }
  if (my !== routeGen) return;
  document.documentElement.classList.add('routed');
  const nav = $('#nav'); if (nav) nav.classList.remove('open');
  const menu = $('#menuBtn'); if (menu) menu.setAttribute('aria-expanded', 'false');
  const hash = location.hash || '#/';
  const mem = isPop ? memStore[hash] : null;
  requestAnimationFrame(() => {
    if (my !== routeGen) return;
    if (q.goto) goTo(q.goto);
    else if (mem) restore(mem);
    else window.scrollTo(0, 0);
  });
}

document.addEventListener('click', ev => {
  const a = ev.target.closest && ev.target.closest('a[href^="#/"]');
  if (!a) return;
  const rowEl = ev.target.closest('[data-row]');
  const fromDrawer = !!ev.target.closest('#drawer');
  saveMem(location.hash || '#/', { y: window.scrollY, row: rowEl ? rowEl.getAttribute('data-row') : '', focus: fromDrawer && drawerBtn ? drawerBtn.getAttribute('data-ev') : '' });
}, true);
document.addEventListener('click', ev => {
  const more = ev.target.closest && ev.target.closest('[data-more]');
  if (more) {
    ev.preventDefault();
    const box = more.closest('.intro-box'); const clamp = $('.intro-clamp', box); const tr = more.closest('tr');
    const open = box.classList.toggle('open'); if (clamp) clamp.classList.toggle('open', open);
    if (tr) tr.classList.toggle('is-open', $$('.intro-box.open', tr).length > 0);
    more.textContent = open ? '收起' : '展开'; more.setAttribute('aria-expanded', open ? 'true' : 'false'); return;
  }
  const evf = ev.target.closest && ev.target.closest('[data-evf]');
  if (evf) { ev.preventDefault(); applyEvTypeFilter(evf.closest('.sec') || $('#app'), evf.dataset.evf); return; }
  const t = ev.target.closest && ev.target.closest('[data-ev],[data-sysf],[data-goto]');
  if (!t) return;
  if (t.dataset.ev) { ev.preventDefault(); openDrawer(t.dataset.ev, t); }
  else if (t.dataset.sysf) { state.sys = t.dataset.sysf; store.set('sg.sys', state.sys); $$('.sbtn').forEach(b => b.classList.toggle('on', b.dataset.sysf === state.sys)); applyFilter(); }
  else if (t.dataset.goto) {
    ev.preventDefault(); const id = t.dataset.goto;
    const hrefAttr = t.getAttribute('href');
    if (t.tagName === 'A' && hrefAttr && hrefAttr !== '#' && (location.hash || '').indexOf(hrefAttr) !== 0) { location.hash = hrefAttr + (hrefAttr.indexOf('?') >= 0 ? '&' : '?') + 'goto=' + id; }
    else { closeDrawer({ focus: false }); goTo(id); }
  }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'rmode') { state.research = ev.target.checked; store.set('sg.research', state.research ? '1' : '0'); syncChrome(); if (state.research) ensureCoverage(); applyFilter(); }
});
document.addEventListener('submit', ev => {
  const form = ev.target;
  if (form.id === 'kwform') {
    ev.preventDefault();
    const type = form.dataset.type;
    const q = readQuery();
    q.kw = String(new FormData(form).get('kw') || '').trim();
    delete q.page;
    location.hash = catHref(type, q);
  } else if (form.classList.contains('jumpform')) {
    ev.preventDefault();
    const pages = parseInt(form.dataset.pages, 10) || 1;
    const raw = String(form.querySelector('input').value || '').trim();
    if (!/^[0-9]+$/.test(raw)) return;   // 空的或不是数字：不跳
    let n = parseInt(raw, 10);
    if (n < 1) n = 1;
    if (n > pages) n = pages;
    const q = readQuery();
    q.page = String(n);
    const kind = form.dataset.kind, type = form.dataset.type || '';
    location.hash = kind === 'search' ? searchHref(q) : kind === 'layer' ? ('#/layer/' + type + (n > 1 ? '?page=' + n : '')) : catHref(type, q);
  }
});
document.addEventListener('input', ev => { if (ev.target.id === 'q' || ev.target.id === 'bq') showSuggest(ev.target); });
document.addEventListener('click', ev => { if (!ev.target.closest('#hsearch') && !ev.target.closest('#bigsearch') && !ev.target.closest('#sform')) { const s = $('#suggest'); if (s) s.hidden = true; const b = $('#bsuggest'); if (b) b.hidden = true; } });
$('#drawerClose').addEventListener('click', () => closeDrawer());
$('#overlay').addEventListener('click', () => closeDrawer());
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') { closeDrawer(); const s = $('#suggest'); if (s) s.hidden = true; } });
$('#themeBtn').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'classic' ? 'modern' : 'classic'));
$('#menuBtn').addEventListener('click', () => { const n = $('#nav'); const o = n.classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o ? 'true' : 'false'); });
function setHH() { const top = $('.top'); if (top) document.documentElement.style.setProperty('--hh', top.offsetHeight + 'px'); }
window.addEventListener('resize', () => { setHH(); markIntroOverflow(); });
window.addEventListener('hashchange', route);
window.addEventListener('popstate', () => { popped = true; });
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
setHH();
setTheme(store.get('sg.theme') || 'modern');
syncChrome();
if (window.performance && performance.mark) performance.mark('sg-search-ready');
document.documentElement.dataset.search = 'ready';
route();
window.__SG = { SH, doSearch, REG, byId };
function applyFilter() {
  const app = $('#app'); if (!app) return;
  app.dataset.filter = state.sys;
  document.body.classList.toggle('research', state.research);
  $$('.sec', app).forEach(sec => {
    const items = $$('[data-sys]', sec);
    const note = $('.empty-sys', sec);
    if (!note) return;
    const vis = items.filter(el => el.offsetParent !== null).length;
    if (state.sys !== 'all' && items.length && !vis) { note.hidden = false; note.textContent = '「' + state.sys + '」体系下，这一部分尚未整理。这不代表历史或作品里没有。'; }
    else note.hidden = true;
  });
  markIntroOverflow();
}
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
