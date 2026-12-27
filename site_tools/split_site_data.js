/* 读取 site/data/sample.json，写出浏览用的分片。不增删资料，不改陈述、引文、编号。 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { createListApi } = require('./list_logic.js');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'site', 'data');
const D = JSON.parse(fs.readFileSync(path.join(DATA, 'sample.json'), 'utf8'));
const api = createListApi(D);
const { byId, uniMap, passages, storyPos, plain, nameOf, isEmptyVal,
        relatedPeople, personAliases, personZi, personAffil } = api;

const LINK = /\[\[([A-Z]{3}-[A-Z0-9-]+)\|/g;
function links(s) {
  const out = [];
  String(s || '').replace(LINK, (_, id) => { out.push(id); return ''; });
  return out;
}
function chapterOfLoc(loc) {
  const m = /^(第[一二三四五六七八九十百零]+回)/.exec(loc || '');
  return m ? m[1] : '';
}
function oneSentence(t) {
  t = plain(t).replace(/\s+/g, '');
  if (!t) return '';
  const i = t.indexOf('。');
  if (i >= 0 && i <= 80) return t.slice(0, i + 1);
  return t.length > 72 ? t.slice(0, 72) + '…' : t;
}
function hrefOf(id) {
  if (/^UNI-/.test(id)) return '#/person/' + id;
  if (/^CMP-/.test(id)) return '#/compare/' + id;
  const e = byId[id];
  if (!e) return '#/';
  if (e.type === 'person') return '#/person/' + e.uni;
  return '#/' + e.type + '/' + id;
}
function subjOf(s) {
  const e = byId[s.s];
  if (!e) return s.s;
  return e.type === 'person' ? (e.uni || s.s) : e.id;
}

const stmtsByS = {}, stmtsByRef = {}, stmtsByLink = {};
D.statements.forEach(s => {
  (stmtsByS[s.s] = stmtsByS[s.s] || []).push(s);
  const ref = s.o && s.o.ref;
  if (ref) (stmtsByRef[ref] = stmtsByRef[ref] || []).push(s);
  links((s.o && s.o.t) || '').concat(links(s.q || '')).forEach(id => {
    (stmtsByLink[id] = stmtsByLink[id] || []).push(s);
  });
});
const partByWho = {}, partByEvent = {};
D.participations.forEach(r => {
  (partByWho[r.who] = partByWho[r.who] || []).push(r);
  (partByEvent[r.event] = partByEvent[r.event] || []).push(r);
});
const carByWho = {}, carByTarget = {};
D.careers.forEach(r => {
  (carByWho[r.who] = carByWho[r.who] || []).push(r);
  links(r.target).forEach(id => { (carByTarget[id] = carByTarget[id] || []).push(r); });
});
const hldByWho = {}, hldByObj = {};
D.holdings.forEach(r => {
  (hldByWho[r.who] = hldByWho[r.who] || []).push(r);
  (hldByObj[r.obj] = hldByObj[r.obj] || []).push(r);
});
const qtyByEvent = {};
D.quantities.forEach(r => { (qtyByEvent[r.event] = qtyByEvent[r.event] || []).push(r); });
const cmpByTarget = {}, disputeByCmp = {};
D.comparisons.forEach(c => {
  (c.targets || []).forEach(t => { (cmpByTarget[t] = cmpByTarget[t] || []).push(c); });
});
D.entities.forEach(e => {
  if (e.type !== 'dispute') return;
  (e.cmp || []).forEach(id => { (disputeByCmp[id] = disputeByCmp[id] || []).push(e); });
});
const kidsOf = {};
D.entities.forEach(e => { if (e.parent) (kidsOf[e.parent] = kidsOf[e.parent] || []).push(e); });
const eventsAt = {}, placesUnder = {};
D.entities.forEach(e => {
  if (e.type === 'event') links(e.f && e.f['地点']).forEach(id => { (eventsAt[id] = eventsAt[id] || []).push(e); });
  if (e.type === 'place') links(e.f && e.f['所属行政区（带时期）']).forEach(id => { (placesUnder[id] = placesUnder[id] || []).push(e); });
});

function uniq(arr) {
  const seen = new Set(), out = [];
  (arr || []).forEach(x => { if (x && !seen.has(x.id)) { seen.add(x.id); out.push(x); } });
  return out;
}
function descendants(id, acc) {
  (kidsOf[id] || []).forEach(k => { if (!acc.find(x => x.id === k.id)) { acc.push(k); descendants(k.id, acc); } });
  return acc;
}
function ancestors(e, acc) {
  let p = e && e.parent && byId[e.parent];
  while (p) { acc.push(p); p = p.parent && byId[p.parent]; }
  return acc;
}

function buildPack(routeId) {
  let cores = [];
  if (/^UNI-/.test(routeId)) cores = (uniMap[routeId] || []).slice();
  else if (/^CMP-/.test(routeId)) {
    const c = D.comparisons.find(x => x.id === routeId);
    if (!c) return null;
    cores = [];
    const bag = emptyBag();
    bag.comparisons.push(c);
    return finish(bag, [c]);
  } else {
    const e = byId[routeId];
    if (!e) return null;
    cores = [e];
  }
  const bag = emptyBag();
  cores.forEach(e => bag.entities.push(e));
  const core = cores[0];
  const type = core && core.type;
  const ids = new Set(cores.map(e => e.id));
  if (/^UNI-/.test(routeId)) ids.add(routeId);

  function takeStmts(list) { (list || []).forEach(s => bag.statements.push(s)); }
  function take(arr, key) { (arr || []).forEach(x => bag[key].push(x)); }

  if (/^UNI-/.test(routeId)) {
    cores.forEach(e => takeStmts(stmtsByS[e.id]));
    takeStmts(stmtsByRef[routeId]);
    takeStmts(stmtsByLink[routeId]);
    cores.forEach(e => takeStmts(stmtsByLink[e.id]));
    take(partByWho[routeId], 'participations');
    take(carByWho[routeId], 'careers');
    take(carByTarget[routeId], 'careers');
    take(hldByWho[routeId], 'holdings');
    const evIds = bag.participations.map(r => r.event);
    evIds.concat([routeId]).concat(cores.map(e => e.id)).forEach(id => take(cmpByTarget[id], 'comparisons'));
  } else if (type === 'event') {
    ancestors(core, []).forEach(e => bag.entities.push(e));
    descendants(core.id, []).forEach(e => bag.entities.push(e));
    takeStmts(stmtsByS[core.id]);
    takeStmts(stmtsByRef[core.id]);
    takeStmts(stmtsByLink[core.id]);
    take(partByEvent[core.id], 'participations');
    take(qtyByEvent[core.id], 'quantities');
    const treeIds = bag.entities.map(e => e.id);
    treeIds.forEach(id => take(cmpByTarget[id], 'comparisons'));
  } else if (type === 'place') {
    takeStmts(stmtsByS[core.id]);
    takeStmts(stmtsByRef[core.id]);
    takeStmts(stmtsByLink[core.id]);
    (eventsAt[core.id] || []).forEach(e => bag.entities.push(e));
    (placesUnder[core.id] || []).forEach(e => bag.entities.push(e));
    take(cmpByTarget[core.id], 'comparisons');
  } else if (type === 'object') {
    takeStmts(stmtsByS[core.id]);
    takeStmts(stmtsByRef[core.id]);
    takeStmts(stmtsByLink[core.id]);
    take(hldByObj[core.id], 'holdings');
    take(cmpByTarget[core.id], 'comparisons');
  } else if (type === 'force' || type === 'office') {
    takeStmts(stmtsByS[core.id]);
    takeStmts(stmtsByRef[core.id]);
    takeStmts(stmtsByLink[core.id]);
    take(carByTarget[core.id], 'careers');
    take(cmpByTarget[core.id], 'comparisons');
  } else if (type === 'dispute') {
    takeStmts(stmtsByS[core.id]);
    (core.cmp || []).forEach(id => {
      const c = D.comparisons.find(x => x.id === id);
      if (c) bag.comparisons.push(c);
    });
  } else if (type === 'source') {
    takeStmts(stmtsByS[core.id]);
    takeStmts(stmtsByRef[core.id]);
  } else {
    takeStmts(stmtsByS[core.id]);
    takeStmts(stmtsByRef[core.id]);
    takeStmts(stmtsByLink[core.id]);
    take(cmpByTarget[core.id], 'comparisons');
  }
  bag.comparisons.forEach(c => {
    if (c.dispute && byId[c.dispute]) bag.entities.push(byId[c.dispute]);
    (disputeByCmp[c.id] || []).forEach(d => bag.entities.push(d));
  });
  return finish(bag);
}
function emptyBag() {
  return { entities: [], statements: [], participations: [], careers: [], holdings: [], quantities: [], comparisons: [] };
}
function finish(bag) {
  bag.entities = uniq(bag.entities);
  bag.statements = uniq(bag.statements);
  bag.participations = uniq(bag.participations);
  bag.careers = uniq(bag.careers);
  bag.holdings = uniq(bag.holdings);
  bag.quantities = uniq(bag.quantities);
  bag.comparisons = uniq(bag.comparisons);
  const passIds = new Set();
  const srcIds = new Set();
  function eatEv(ev) {
    (ev || []).forEach(v => {
      if (v.p) passIds.add(v.p);
      if (v.src) srcIds.add(v.src);
    });
  }
  bag.entities.forEach(e => { eatEv(e.ev); (e.claims || []).forEach(c => { if (c.p) passIds.add(c.p); }); });
  ['statements', 'participations', 'careers', 'holdings', 'quantities'].forEach(k => bag[k].forEach(r => eatEv(r.ev)));
  bag.comparisons.forEach(c => (c.cols || []).forEach(col => { if (col.p) passIds.add(col.p); }));
  const pmetas = [];
  const pos = {};
  passIds.forEach(id => {
    const p = passages[id];
    if (!p) return;
    srcIds.add(p.src);
    const meta = { id: p.id, n: p.n, ch: p.ch, cn: p.cn, src: p.src, edn: p.edn, kind: p.kind, topic: p.topic };
    pmetas.push(meta);
  });
  function putPos(r) {
    if (!r || !r.id) return;
    const k = storyPos(r);
    if (k < 1e15) pos[r.id] = k;
  }
  ['statements', 'participations', 'careers', 'holdings', 'quantities'].forEach(k => bag[k].forEach(putPos));
  bag.entities.forEach(putPos);
  const sources = [];
  srcIds.forEach(id => { if (byId[id]) sources.push(byId[id]); });
  return {
    entities: bag.entities,
    statements: bag.statements,
    participations: bag.participations,
    careers: bag.careers,
    holdings: bag.holdings,
    quantities: bag.quantities,
    comparisons: bag.comparisons,
    passages: pmetas,
    sources,
    pos
  };
}

function recBits(r) {
  if (r.type) return { kind: ({ person: '人物', force: '势力 / 组织', office: '官职爵位', event: '事件（含战争）', place: '地点', object: '器物', lore: '典故言论', source: '作品 / 文献', game: '游戏条目', dispute: '争议 / 异写' })[r.type] || '条目', parts: [{ href: hrefOf(r.type === 'person' ? r.uni : r.id), text: r.name }], sys: r.system || r.sys || '', st: r.st || '' };
  if (r.rel) {
    const id = subjOf(r);
    return { kind: '陈述', parts: [{ href: hrefOf(id), text: nameOf(id) }, { text: ' · ' + r.rel }], sys: r.sys || '', st: r.st || '' };
  }
  if (r.event && r.who) return { kind: '参与记录', parts: [{ text: '参与记录：' }, { href: hrefOf(r.who), text: nameOf(r.who) }, { text: ' @ ' }, { href: hrefOf(r.event), text: nameOf(r.event) }], sys: r.sys || '', st: r.st || '' };
  if (r.obj && r.who) return { kind: '持有记录', parts: [{ text: '持有记录：' }, { href: hrefOf(r.who), text: nameOf(r.who) }, { text: ' ← ' }, { href: hrefOf(r.obj), text: nameOf(r.obj) }], sys: r.sys || '', st: r.st || '' };
  if (r.who && r.target) return { kind: '履历', parts: [{ text: '履历：' }, { href: hrefOf(r.who), text: nameOf(r.who) }], sys: r.sys || '', st: r.st || '' };
  if (r.event) return { kind: '数量记录', parts: [{ text: '数量记录：' }, { href: hrefOf(r.event), text: nameOf(r.event) }], sys: r.sys || '', st: r.st || '' };
  if (r.layer && r.diff) return { kind: '对照栏', parts: [{ text: '对照栏' }], sys: r.sys || '', st: r.status || r.st || '' };
  if (r.tag) return { kind: '争议说法', parts: [{ text: r.tag }], sys: r.sys || '', st: r.st || '待核对' };
  return { kind: '记录', parts: [{ text: r.id }], sys: r.sys || '', st: r.st || '' };
}

function buildCoverageAndText() {
  const cnt = {};
  function add(r) {
    if (r.type === 'source') return;
    (r.ev || []).forEach(v => { if (!v.p) return; cnt[v.p] = (cnt[v.p] || 0) + 1; });
  }
  D.entities.forEach(add);
  D.statements.forEach(add);
  D.participations.forEach(add);
  D.careers.forEach(add);
  D.holdings.forEach(add);
  D.quantities.forEach(add);
  D.comparisons.forEach(c => (c.cols || []).forEach(col => { if (col.p) cnt[col.p] = (cnt[col.p] || 0) + 1; }));
  D.entities.filter(e => e.claims).forEach(d => d.claims.forEach(c => { if (c.p) cnt[c.p] = (cnt[c.p] || 0) + 1; }));
  const byPass = {};
  function pushCite(pid, rec) {
    if (!pid || !passages[pid]) return;
    (byPass[pid] = byPass[pid] || []).push(recBits(rec));
  }
  D.entities.forEach(e => { if (e.type === 'source') return; (e.ev || []).forEach(v => pushCite(v.p, e)); });
  D.statements.forEach(s => (s.ev || []).forEach(v => pushCite(v.p, s)));
  D.participations.forEach(s => (s.ev || []).forEach(v => pushCite(v.p, s)));
  D.careers.forEach(s => (s.ev || []).forEach(v => pushCite(v.p, s)));
  D.holdings.forEach(s => (s.ev || []).forEach(v => pushCite(v.p, s)));
  D.quantities.forEach(s => (s.ev || []).forEach(v => pushCite(v.p, s)));
  D.comparisons.forEach(c => (c.cols || []).forEach((col, i) => pushCite(col.p, Object.assign({ id: c.id + '#' + i, layer: true, diff: col.diff, sys: col.sys, status: col.status }, col))));
  D.entities.filter(e => e.claims).forEach(d => d.claims.forEach((c, i) => pushCite(c.p, Object.assign({ id: d.id + '#' + i, tag: c.tag, sys: c.sys }, c))));

  const chapterSrc = {};
  (D.meta.chapters || []).forEach(c => { chapterSrc[c.src] = c; });
  const groups = [];
  let max = 1;
  (D.meta.chapters || []).forEach(ch => {
    const src = byId[ch.src];
    const ps = D.passages.filter(p => p.src === ch.src);
    const cells = ps.map(p => { const n = cnt[p.id] || 0; if (n > max) max = n; return { id: p.id, n: p.n, c: n, topic: p.topic }; });
    groups.push({ id: ch.src, name: src ? src.name : ch.name, ch: ch.ch, cells });
    const cites = {};
    ps.forEach(p => { if (byPass[p.id]) cites[p.id] = byPass[p.id]; });
    writeJSON(path.join(DATA, 'text', 'ch' + String(ch.ch).padStart(2, '0') + '.json'), {
      ch: ch.ch, source: src, passages: ps, cites
    });
  });
  D.entities.filter(e => e.type === 'source' && !chapterSrc[e.id]).forEach(src => {
    const cites = {};
    Object.keys(byPass).forEach(pid => {
      const p = passages[pid];
      if (p && p.src === src.id) cites[pid] = byPass[pid];
    });
    const webCites = [];
    function eat(r) {
      (r.ev || []).forEach(v => { if (!v.p && v.src === src.id) webCites.push(recBits(r)); });
    }
    D.entities.forEach(eat); D.statements.forEach(eat); D.participations.forEach(eat); D.careers.forEach(eat); D.holdings.forEach(eat); D.quantities.forEach(eat);
    writeJSON(path.join(DATA, 'text', src.id + '.json'), { ch: 0, source: src, passages: [], cites, webCites });
  });
  writeJSON(path.join(DATA, 'coverage.json'), { max, groups });
}

function leadOf(e) {
  const ss = (stmtsByS[e.id] || []).filter(s => s.desc);
  return ss.map(s => plain(s.o.t)).join('');
}
function writingsOf(e) {
  const src = (e.name || '') + (e.f && e.f['问题描述'] || '');
  const qs = [];
  String(src).replace(/[“「]([^”」]{1,16})[”」]/g, (_, t) => { qs.push(t); return ''; });
  const uniq = [...new Set(qs)];
  return uniq.length >= 2 ? uniq.join(' / ') : '';
}
function peopleBrief(type, e) {
  if (!e || !['event', 'office', 'lore'].includes(type)) return [];
  return relatedPeople(type, e).map(id => ({ id, name: nameOf(id), href: hrefOf(id) }));
}
function holderBrief(e) {
  const rows = (hldByObj[e.id] || []).slice().sort((a, b) => storyPos(a) - storyPos(b));
  const seen = new Set(), out = [];
  rows.forEach(r => {
    if (seen.has(r.who)) return;
    seen.add(r.who);
    out.push({ id: r.who, name: nameOf(r.who), href: hrefOf(r.who) });
  });
  return out;
}
function chOfEntity(e) {
  let best = null, bk = 1e9;
  (e.ev || []).forEach(v => {
    const p = passages[v.p];
    if (!p) return;
    const k = ((p.ch || 1) * 100 + p.n);
    if (k < bk) { bk = k; best = p.cn || chapterOfLoc(v.loc); }
  });
  return best || '';
}

function buildLists() {
  const dir = path.join(DATA, 'lists');
  fs.mkdirSync(dir, { recursive: true });
  const byType = {};
  D.types.forEach(t => { byType[t.id] = []; });
  const seenUni = new Set();
  D.entities.forEach(e => {
    if (e.type === 'person') {
      if (seenUni.has(e.uni)) return;
      seenUni.add(e.uni);
      const es = uniMap[e.uni].filter(x => x.type === 'person');
      const p = es[0];
      const zi = personZi(es);
      const intro = es.map(leadOf).join('');
      const tag = es.map(x => x.f && x.f['身份标签']).find(t => t && !isEmptyVal(t)) || '';
      const ziText = zi.map(f => plain(f.o.t)).filter(Boolean).join('；');
      byType.person.push({
        id: e.uni, href: '#/person/' + e.uni, name: p.name,
        systems: [...new Set(uniMap[e.uni].map(x => x.system))],
        layers: [...new Set(es.map(x => x.layer))].sort(),
        alias: personAliases(es, zi).join('、'),
        zi: ziText,
        ident: ziText ? ('字' + ziText.split('；')[0]) : plain(tag),
        intro, affil: personAffil(e.uni, p.name).join(' → ')
      });
      return;
    }
    const intro = e.type === 'dispute' ? plain(e.f && e.f['问题描述']) : leadOf(e);
    const kindRaw = (e.f && (e.f['类型'] || e.f['类别'])) || '';
    const row = {
      id: e.id, href: hrefOf(e.id), name: e.name,
      systems: [e.system], layers: [e.layer],
      kind: isEmptyVal(kindRaw) ? '' : plain(kindRaw),
      intro, alias: (e.aliases || []).join('、'),
      stub: !!e.stub
    };
    if (e.type === 'event') row.ch = chOfEntity(e);
    if (e.type === 'event' || e.type === 'office' || e.type === 'lore') row.people = peopleBrief(e.type, e);
    if (e.type === 'object') {
      row.holders = holderBrief(e);
      row.holder = row.holders.map(h => h.name).join('、');
    }
    if (e.type === 'dispute') row.writings = writingsOf(e);
    if (!row.stub) delete row.stub;
    byType[e.type].push(row);
  });
  Object.keys(byType).forEach(t => writeJSON(path.join(dir, t + '.json'), byType[t]));
  return byType;
}

function buildShell(lists) {
  const search = [];
  const people = [];
  const seen = new Set();
  D.entities.forEach(e => {
    if (e.type === 'person') {
      people.push([e.id, e.uni, e.name]);
      if (seen.has(e.uni)) return;
      seen.add(e.uni);
      const es = uniMap[e.uni];
      const pers = es.filter(x => x.type === 'person');
      search.push({
        id: e.uni, type: 'person', name: pers[0].name,
        alias: [...new Set(pers.reduce((a, x) => a.concat(x.aliases || []), []))],
        systems: [...new Set(es.map(x => x.system))],
        layer: pers[0].layer,
        href: '#/person/' + e.uni
      });
      return;
    }
    const item = {
      id: e.id, type: e.type, name: e.name, alias: e.aliases || [],
      systems: [e.system], layer: e.layer, href: hrefOf(e.id)
    };
    if (e.stub) item.stub = true;
    if (e.parent) item.parent = e.parent;
    const kind = e.f && e.f['类型'];
    if (kind && !isEmptyVal(kind)) item.kind = plain(kind);
    if (e.type === 'event') {
      const at = links(e.f && e.f['地点']);
      if (at.length) item.at = at;
    }
    if (e.type === 'place') {
      const up = links(e.f && e.f['所属行政区（带时期）']);
      if (up.length) item.up = up;
    }
    search.push(item);
  });
  const byType = {};
  D.types.forEach(t => { byType[t.id] = (lists[t.id] || []).length; });
  const liubei = D.entities.find(e => e.name === '刘备' && e.type === 'person');
  const zi = (stmtsByS[liubei.id] || []).find(s => s.rel === '字' && s.desc !== true);
  const ev0 = (zi.ev || [])[0];
  const p0 = passages[ev0.p];
  const src0 = byId[p0.src];
  // 首页“核对一句”：引文补足到所在整句（证据引文本身不变，高亮仍用原引文）
  const fullSentence = (txt, q) => {
    const i = txt.indexOf(q); if (i < 0) return q;
    let a = i; while (a > 0 && !'。！？；\n'.includes(txt[a - 1])) a--;
    let b = i + q.length; while (b < txt.length && !'。！？；\n'.includes(txt[b])) b++;
    if (b < txt.length && txt[b] !== '\n') b++;
    return txt.slice(a, b).trim();
  };
  const spotlight = {
    who: '刘备', rel: '字', text: plain(zi.o.t),
    quote: fullSentence(p0.text || '', ev0.quote), loc: ev0.loc, cn: p0.cn, n: p0.n,
    work: src0.name, edn: (src0.editions.find(x => x.id === p0.edn) || {}).name || '',
    support: ev0.support,
    entry: '#/person/' + liubei.uni,
    src: '#/source/' + src0.id + '?goto=p-' + p0.id + '&hl=' + encodeURIComponent(ev0.quote),
    evId: zi.id
  };
  const featured = [
    { href: '#/person/UNI-YY01-0001', name: '刘备', kind: '人物' },
    { href: '#/event/EVT-YY01-0014', name: '桃园结义', kind: '事件' },
    { href: '#/object/OBJ-YY01-0002', name: '青龙偃月刀', kind: '器物' }
  ];
  const shell = {
    meta: {
      title: D.meta.title, version: D.meta.version, notice: D.meta.notice,
      dataset: D.meta.dataset, paragraphs: D.meta.paragraphs,
      books: D.meta.books || [],
      chapters: D.meta.chapters,
      counts: { entities: search.length, byType, passages: D.passages.length }
    },
    layers: D.layers, systems: D.systems, statuses: D.statuses, types: D.types,
    relTypes: D.relTypes, diffs: D.diffs,
    search, people, featured, spotlight,
    cmps: D.comparisons.map(c => c.id),
    redirects: D.redirects || {}   // 争议裁定中并入他处的词条：旧编号 → 保留词条编号
  };
  const js = 'window.SANGUO_SHELL=' + JSON.stringify(shell) + ';\n';
  fs.writeFileSync(path.join(DATA, 'shell.js'), js);
  return js.length;
}

function writeJSON(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(obj));
}

function gz(n) { return zlib.gzipSync(Buffer.from(n)).length; }

function main() {
  fs.mkdirSync(path.join(DATA, 'entry'), { recursive: true });
  fs.mkdirSync(path.join(DATA, 'text'), { recursive: true });
  fs.mkdirSync(path.join(DATA, 'lists'), { recursive: true });
  console.log('生成分类摘要…');
  const lists = buildLists();
  console.log('生成词条包…');
  const routes = [];
  const seenUni = new Set();
  D.entities.forEach(e => {
    if (e.type === 'person') {
      if (seenUni.has(e.uni)) return;
      seenUni.add(e.uni);
      routes.push(e.uni);
    } else if (e.type === 'source') {
      return;
    } else routes.push(e.id);
  });
  D.comparisons.forEach(c => routes.push(c.id));
  let nbytes = 0;
  routes.forEach(id => {
    const pack = buildPack(id);
    if (!pack) throw new Error('无法打包 ' + id);
    const file = path.join(DATA, 'entry', id + '.json');
    const text = JSON.stringify(pack);
    fs.writeFileSync(file, text);
    nbytes += text.length;
  });
  console.log('生成分回原文与覆盖统计…');
  buildCoverageAndText();
  const shellBytes = buildShell(lists);
  const shellGz = gz(fs.readFileSync(path.join(DATA, 'shell.js')));
  console.log('routes', routes.length, 'pack bytes', nbytes, 'shell', shellBytes, 'shell.gz', shellGz);
  // 校验：不增删、引文仍在
  const liu = JSON.parse(fs.readFileSync(path.join(DATA, 'entry', 'UNI-YY01-0001.json'), 'utf8'));
  const zi = liu.statements.find(s => s.rel === '字');
  if (!zi || zi.o.t !== '玄德' || zi.ev[0].quote.indexOf('字玄德') < 0) throw new Error('刘备字条被改动');
  if (zi.ev[0].p !== 'TXT-YY01-P05') throw new Error('段落编号被改动');
  const ch1 = JSON.parse(fs.readFileSync(path.join(DATA, 'text', 'ch01.json'), 'utf8'));
  const para = ch1.passages.find(p => p.id === 'TXT-YY01-P05');
  if (!para.text.includes(zi.ev[0].quote)) throw new Error('引文不在原文中');
  if (lists.person.length !== 1356) throw new Error('人物条数 ' + lists.person.length);
  const shell = JSON.parse(fs.readFileSync(path.join(DATA, 'shell.js'), 'utf8').replace(/^window\.SANGUO_SHELL=/, '').replace(/;\n$/, ''));
  const hit = shell.search.filter(s => (s.name + ' ' + s.alias.join(' ')).includes('玄德'));
  if (!hit.some(s => s.name === '刘备')) throw new Error('搜索索引找不到玄德');
  if (D.entities.length !== 5312 || D.statements.length !== 7966 || D.passages.length !== 3222) throw new Error('全量条数不符');
  console.log('校验通过');
}

main();
