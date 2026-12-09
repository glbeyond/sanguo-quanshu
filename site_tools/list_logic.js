/* 从展示层抽出的列表计算。只读全量数据，生成分类摘要；不改动任何事实字段。 */
function createListApi(D) {
  const byId = {};
  D.entities.forEach(e => { byId[e.id] = e; });
  const passages = {};
  D.passages.forEach(p => { passages[p.id] = p; });
  const uniMap = {};
  D.entities.forEach(e => { if (e.uni) (uniMap[e.uni] = uniMap[e.uni] || []).push(e); });
  const pbase = p => ((p.ch || 1) * 100 + p.n) * 100000;
  const EMPTY_PH = /^〔(文中未载|不填[^〕]*|文中未明写|未考[^〕]*|待考|未对校|未录入)〕$/;
  function isEmptyVal(v){ v = String(v == null ? '' : v).trim(); return !v || EMPTY_PH.test(v) || v === '待定'; }
  const plain = t => String(t||'').replace(/\[\[[^|\]]+\|([^\]]+)\]\]/g,'$1').replace(/[〔〕]/g,'');
  function storyPos(r) { let best = 1e15; (r.ev||[]).forEach(v => { const p = passages[v.p]; if (!p) return; const i = Math.max(0, p.text.indexOf(v.quote||'')); best = Math.min(best, pbase(p) + i); }); return best; }
  function nameOf(id) { if (/^UNI-/.test(id)) return (uniMap[id]||[{name:id}])[0].name; return byId[id] ? byId[id].name : id; }

function personAliases(per, zi) {
  const all = Array.from(new Set(per.reduce((a,e) => a.concat(e.aliases), [])));
  return all.filter(a => !zi.some(f => (f.o.t||'').includes(a)));
}
function personZi(per) { const ids = per.map(e => e.id); return D.statements.filter(s => ids.includes(s.s) && s.rel === '字'); }
let LORD_FORCE = null;
function lordForceMap() {
  if (LORD_FORCE) return LORD_FORCE;
  // 主公本人与其领导的势力视为同一归属（临时联盟不计），以免“吕布 → 吕布集团”这类重复
  const lordForce = {};
  D.statements.forEach(s => {
    if (s.rel !== '领导者' || !s.o) return;
    const f = byId[s.s]; if (!f || f.type !== 'force' || /^临时联盟/.test((f.f || {})['类型'] || '')) return;
    const re = /\[\[(UNI-[A-Z0-9-]+)\|/g; let m;   // 领导者陈述中链接到的每位首领（如东吴：孙策、孙权）
    while ((m = re.exec(s.o.t || ''))) (lordForce[m[1]] = lordForce[m[1]] || []).push(s.s);
  });
  // 同一人领导多个势力时，取履历成员最多者（如曹操：曹操集团而非青州兵）
  const memCount = id => D.careers.filter(r => (r.target || '').indexOf('[[' + id + '|') >= 0).length;
  Object.keys(lordForce).forEach(k => { lordForce[k] = lordForce[k].map(id => [id, memCount(id)]).sort((a, b) => b[1] - a[1])[0][0]; });
  return (LORD_FORCE = lordForce);
}
function personAffil(uni, name) {  // 归属：履历记录（势力 / 主公）+ “上级”“党羽”陈述，按原文先后合并，连续重复只记一次
  const AFFIL_REL = { '上级': 1, '党羽': 1 };
  // 自己领头的队伍不算“归属”：名称含本人名字，或本人是该势力“领导者”陈述所指之人
  const led = new Set(D.statements.filter(s => s.rel === '领导者' && s.o && s.o.ref === uni && byId[s.s] && byId[s.s].type === 'force').map(s => s.s));
  const lordForce = lordForceMap();
  const items = [];
  D.careers.filter(r => r.who === uni).forEach(r => {
    const m = /\[\[((?:FOR|UNI)-[A-Z0-9-]+)\|([^\]]+)\]\]/.exec(r.target); if (!m) return;
    items.push({ id: m[1], k: storyPos(r) });
  });
  D.statements.forEach(s => {
    if (!AFFIL_REL[s.rel] || !s.o || !s.o.ref || !/^UNI-/.test(s.o.ref)) return;
    const sub = byId[s.s]; if (!sub || !sub.uni) return;
    if (s.rel === '上级' && sub.uni === uni && s.o.ref !== uni) items.push({ id: s.o.ref, k: storyPos(s) });   // 本人 —上级→ 某人
    if (s.rel === '党羽' && s.o.ref === uni && sub.uni !== uni) items.push({ id: sub.uni, k: storyPos(s) });   // 首领 —党羽→ 本人
  });
  const out = [];
  items.sort((a, b) => a.k - b.k).forEach(x => {
    const id = lordForce[x.id] || x.id;
    if (led.has(id) || id === uni) return;
    const n = nameOf(id); if (n.includes(name)) return;
    if (out[out.length-1] !== n) out.push(n);
  });
  return out;
}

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
    let best = 1e15;
    rows.forEach(r => (r.ev || []).forEach(v => {
      const p = passages[v.p], q = v.quote || '';
      names.forEach(t => {
        const j = q.indexOf(t);
        if (j < 0) return;
        const i = p ? p.text.indexOf(q) : -1;
        best = Math.min(best, (p ? pbase(p) : storyPos(r)) + (i >= 0 ? i : 0) + j);
      });
    }));
    if (best === 1e15) rows.filter(r => r.who === who).forEach(r => { best = Math.min(best, storyPos(r)); });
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

  return { byId, uniMap, passages, storyPos, plain, nameOf, isEmptyVal, relatedPeople, eventPeople, officePeople, lorePeople, personAliases, personZi, personAffil };
}
module.exports = { createListApi };
