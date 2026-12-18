// Wspólny postęp Mai (Jacek, 16.12.2026: „Te rzeczy, które ćwiczyliśmy na aplikacji na telefonie … postęp … musi być zsynchronizowany
// z wszystkimi innymi wersjami”). Jeden plik na serwerze Przepytywanki (kod\serwer, /api/postep), ten sam dla aplikacji na telefonie,
// strony na iPadzie i iPhonie i laptopa. Każde urządzenie bierze plik, łączy go ze swoim stanem i oddaje. Łączenie niczego nie gubi:
// historia to suma odpowiedzi, przy pytaniu zostaje nowszy wynik, rundy się sumują, a bieżąca runda idzie za ostatnią zmianą.
// Dane: { historia: [wpis], stan: { <zestaw>: { pytania: { <id>: { gw, kiedy, zrodlo, ile } }, rundy: [{ kiedy, … }] } }, runda: { r, z } }.
(function () {
  'use strict';
  const RANGA = { jacek: 3, ai: 2, klucze: 1 };
  const MAKS_HISTORII = 3000, MAKS_RUND = 500;
  /** Jedna odpowiedź ma ten sam klucz na każdym urządzeniu: chwila odpowiedzi, zestaw i pytanie. */
  const klucz = (w) => w.t + '|' + (w.zestaw || '') + '|' + (w.id || '');
  const ranga = (w) => (w.gw ? 1 + (RANGA[w.zrodlo] || 0) : 0);
  /** Ten sam wpis z dwóch urządzeń: zostaje ten z oceną (Jacek, potem AI, potem słowa kluczowe), przy remisie dłuższy tekst. */
  function lepszy(a, b) {
    const ra = ranga(a), rb = ranga(b);
    if (ra !== rb) return rb > ra ? b : a;
    return String(b.tekst || '').length > String(a.tekst || '').length ? b : a;
  }
  function historia(a, b) {
    const m = new Map();
    for (const w of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])]) {
      if (!w || typeof w !== 'object' || typeof w.t !== 'number') continue;
      const k = klucz(w), s = m.get(k);
      m.set(k, s ? lepszy(s, w) : w);
    }
    return [...m.values()].sort((x, y) => x.t - y.t || (klucz(x) < klucz(y) ? -1 : 1)).slice(-MAKS_HISTORII);
  }
  function stanZestawu(a, b) {
    a = a || {}; b = b || {};
    const pa = a.pytania || {}, pb = b.pytania || {}, pytania = {};
    for (const id of [...new Set([...Object.keys(pa), ...Object.keys(pb)])].sort()) {
      const x = pa[id], y = pb[id];
      if (!x || !y) { pytania[id] = x || y; continue; }
      const nowszy = (y.kiedy || 0) > (x.kiedy || 0) ? y : x;
      pytania[id] = Object.assign({}, nowszy, { ile: Math.max(x.ile || 0, y.ile || 0) });
    }
    const r = new Map();
    for (const x of [...(a.rundy || []), ...(b.rundy || [])]) if (x && x.kiedy) r.set(x.kiedy, x);
    return { pytania, rundy: [...r.values()].sort((x, y) => x.kiedy - y.kiedy).slice(-MAKS_RUND) };
  }
  function runda(a, b) {
    a = a || { r: null, z: 0 }; b = b || { r: null, z: 0 };
    const za = a.z || 0, zb = b.z || 0;
    if (zb > za || (zb === za && !a.r && b.r)) return { r: b.r || null, z: zb };
    return { r: a.r || null, z: za };
  }
  /** Połączenie dwóch stanów (kolejność bez znaczenia poza remisem rundy: wtedy pierwszy). */
  function zlacz(a, b) {
    a = a || {}; b = b || {};
    const sa = a.stan || {}, sb = b.stan || {}, stan = {};
    for (const z of [...new Set([...Object.keys(sa), ...Object.keys(sb)])].sort()) stan[z] = stanZestawu(sa[z], sb[z]);
    return { historia: historia(a.historia, b.historia), stan, runda: runda(a.runda, b.runda) };
  }
  /** JSON z kluczami po kolei: dwa takie same stany dają ten sam napis, bez względu na kolejność pól. */
  function stabilny(v) {
    if (Array.isArray(v)) return '[' + v.map(stabilny).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => JSON.stringify(k) + ':' + stabilny(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  const rowne = (a, b) => stabilny(a) === stabilny(b);
  const g = typeof window !== 'undefined' ? window : globalThis;
  g.Postep = { zlacz, rowne, klucz, MAKS_HISTORII };
})();
