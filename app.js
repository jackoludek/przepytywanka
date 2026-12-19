// Przepytywanka: Jacek czyta Mai fiszkę (pytanie i ściąga), Maja odpowiada na głos, tekst pojawia się dużym drukiem, a AI od razu daje 1–7 gwiazdek.
// Rundy po 10 pytań: słabe (1–4 gwiazdki) wracają na koniec tej samej rundy, a następna runda zaczyna od najsłabszych i dawno niewidzianych.
// Wszystko leży w pamięci strony (localStorage): wyniki pytań, rundy, historia każdej odpowiedzi i szkic bieżącej (tekst nigdy nie ginie).
(function () {
  'use strict';
  const ekran = document.getElementById('ekran');
  const esc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const liczba = (x, m = 1) => Number(x).toFixed(m).replace('.', ',');
  const J = () => window.JezykWygladu || {};

  // ---------- Znaki (pula Wzornika, jezyk\znaki.mjs, pole 24) ----------
  const ZNAKI = {
    x: 'M7,7 L17,17 M17,7 L7,17',
    opcje: 'M4,7.5 L13,7.5 M17,7.5 L20,7.5 M4,16.5 L7,16.5 M11,16.5 L20,16.5 M17,7.5 A2,2 0 1 1 13,7.5 A2,2 0 1 1 17,7.5 Z M11,16.5 A2,2 0 1 1 7,16.5 A2,2 0 1 1 11,16.5 Z',
    mikrofon: 'M9.5,7 A2.5,2.5 0 0 1 14.5,7 L14.5,12 A2.5,2.5 0 0 1 9.5,12 Z M6.5,11.5 A5.5,5.5 0 0 0 17.5,11.5 M12,17 L12,19.5',
    stop: 'M8,6 L16,6 A2,2 0 0 1 18,8 L18,16 A2,2 0 0 1 16,18 L8,18 A2,2 0 0 1 6,16 L6,8 A2,2 0 0 1 8,6 Z',
    strzalka: 'M9.25,6.5 L14.75,12 L9.25,17.5',
    wstecz: 'M14.75,6.5 L9.25,12 L14.75,17.5',
    // Z puli Wzornika: pełny trójkąt (środek ciężkości w 12,12) i pauza.
    graj: 'M8.5,5.5 L8.5,18.5 L19,12 Z',
    pauza: 'M8,6 L9.5,6 A1,1 0 0 1 10.5,7 L10.5,17 A1,1 0 0 1 9.5,18 L8,18 A1,1 0 0 1 7,17 L7,7 A1,1 0 0 1 8,6 Z M14.5,6 L16,6 A1,1 0 0 1 17,7 L17,17 A1,1 0 0 1 16,18 L14.5,18 A1,1 0 0 1 13.5,17 L13.5,7 A1,1 0 0 1 14.5,6 Z',
    // Gwiazdka z puli Wzornika (jezyk\znaki.mjs, „gwiazda”): pięć ramion, środek obrysu w 12,12.
    info: 'M12,10.6 L12,17.1 M12,6.9 L12,7.7',
    gwiazda: 'M12,4.31 L14,10.06 L20.08,10.19 L15.23,13.86 L17,19.69 L12,16.21 L7,19.69 L8.77,13.86 L3.92,10.19 L10,10.06 Z',
  };
  const znak = (n, cls) => `<svg class="znak${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ZNAKI[n]}"/></svg>`;
  const gwiazda = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="gwiazdka" d="${ZNAKI.gwiazda}"/></svg>`;
  const kolko = (akcja, n, dymek, extra = '') => `<button type="button" class="wz-przycisk wz-kolko" data-akcja="${akcja}" aria-label="${esc(dymek)}" data-dymek="${esc(dymek)}"${extra}>${znak(n)}</button>`;

  // ---------- Pamięć ----------
  const P = {
    wczytaj(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    zapisz(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* pełna pamięć: zostaje w oknie */ } },
  };
  const ust = Object.assign({ cisza: 6, zestaw: 'rzym', zofia: true }, P.wczytaj('pz.ustawienia', {}));
  const zapiszUst = () => P.zapisz('pz.ustawienia', ust);
  const sciagaOdRazu = () => (typeof ust.sciaga === 'boolean' ? ust.sciaga : !(window.Lacznik && /^maja$/i.test(Lacznik.kto || '')));
  const stanKlucz = (z) => 'pz.stan.' + z;
  const stanZ = (z) => Object.assign({ pytania: {}, rundy: [] }, P.wczytaj(stanKlucz(z), {}));
  let historia = P.wczytaj('pz.historia', []);
  const zapiszHistorie = () => { if (historia.length > 3000) historia = historia.slice(-3000); P.zapisz('pz.historia', historia); wPostep(); };

  // ---------- Zestawy ----------
  const Z = { spis: [], zestawy: {}, biezacy: null, stan: null };
  async function wczytajZestawy() {
    const spis = await fetch('zestawy/spis.json').then((r) => r.json()).catch(() => ({ zestawy: ['rzym'] }));
    for (const id of spis.zestawy || []) {
      try { const z = await fetch('zestawy/' + id + '.json').then((r) => r.json()); Z.zestawy[z.id] = z; Z.spis.push(z.id); } catch { /* zły plik: pomijamy */ }
    }
    const kolej = P.wczytaj('wz-przestaw:zestawy', null);
    if (Array.isArray(kolej)) Z.spis.sort((a, b) => (kolej.indexOf(a) + 1 || 999) - (kolej.indexOf(b) + 1 || 999));
    if (!Z.zestawy[ust.zestaw]) ust.zestaw = Z.spis[0];
    wybierzZestaw(ust.zestaw);
  }
  function wybierzZestaw(id) {
    Z.biezacy = Z.zestawy[id];
    Z.stan = stanZ(id);
    ust.zestaw = id;
    zapiszUst();
  }
  const zapiszStan = () => { P.zapisz(stanKlucz(Z.biezacy.id), Z.stan); wPostep(); };
  const pytanieO = (id) => Z.biezacy.pytania.find((p) => p.id === id);

  /** Wynik całości: średnia gwiazdek pytań, które już padły, i ile pytań ma 6–7 gwiazdek. */
  function wynik() {
    const gw = Z.biezacy.pytania.map((p) => Z.stan.pytania[p.id]).filter((s) => s && s.gw).map((s) => s.gw);
    return { srednia: gw.length ? gw.reduce((a, b) => a + b, 0) / gw.length : 0, padlo: gw.length, mocne: gw.filter((g) => g >= 6).length, wszystkie: Z.biezacy.pytania.length };
  }

  // ---------- Rundy ----------
  const ROZMIAR_RUNDY = 10;
  /**
   * Kolejka nowej rundy: najpierw pytania z 1–4 gwiazdkami (najsłabsze i najdawniej widziane pierwsze), potem te, których jeszcze nie było
   * (po jednym z każdego tematu na zmianę, żeby pierwsze rundy szły przez cały rozdział), potem 5 gwiazdek i na końcu 6–7, najdawniej widziane pierwsze.
   */
  function kolejkaRundy() {
    const p = Z.biezacy.pytania, s = Z.stan.pytania;
    const slabe = p.filter((q) => s[q.id] && s[q.id].gw && s[q.id].gw <= 4).sort((a, b) => s[a.id].gw - s[b.id].gw || s[a.id].kiedy - s[b.id].kiedy);
    const tematy = [];
    for (const q of p.filter((x) => !(s[x.id] && s[x.id].gw))) { let t = tematy.find((x) => x.t === q.temat); if (!t) tematy.push(t = { t: q.temat, q: [] }); t.q.push(q); }
    const nowe = [];
    for (let i = 0; tematy.some((t) => t.q.length > i); i++) for (const t of tematy) if (t.q[i]) nowe.push(t.q[i]);
    const reszta = (od, doG) => p.filter((q) => s[q.id] && s[q.id].gw >= od && s[q.id].gw <= doG).sort((a, b) => s[a.id].kiedy - s[b.id].kiedy);
    return [...slabe, ...nowe, ...reszta(5, 5), ...reszta(6, 7)].slice(0, ROZMIAR_RUNDY).map((q) => q.id);
  }
  let runda = P.wczytaj('pz.runda', null);
  // pz.runda.z: chwila ostatniej zmiany rundy, żeby przy łączeniu z innym urządzeniem wygrała nowsza (postep.js).
  const zapiszRunde = () => { P.zapisz('pz.runda', runda); P.zapisz('pz.runda.z', Date.now()); wPostep(); };
  function nowaRunda() {
    runda = { zestaw: Z.biezacy.id, kolejka: kolejkaRundy(), i: 0, start: Date.now() };
    zapiszRunde();
  }
  /** Ocena pytania w rundzie: 1–4 gwiazdki wracają raz na koniec tej samej rundy, a poprawiona w górę ocena zdejmuje powrót. */
  // gdzie: miejsce w kolejce, przy którym padła odpowiedź (ocena AI może przyjść, gdy runda poszła już dalej).
  function powrot(id, gw, gdzie) {
    if (!runda || gdzie == null) return;
    const k = runda.kolejka;
    if (k[gdzie] !== id || k.indexOf(id) < gdzie) return; // powtórka nie wraca drugi raz
    const dalej = k.indexOf(id, gdzie + 1);
    if (gw <= 4 && dalej < 0) k.push(id);
    if (gw > 4 && dalej > runda.i) k.splice(dalej, 1);
    zapiszRunde();
  }
  function koniecRundy() {
    const ids = [...new Set(runda.kolejka)];
    const gw = ids.map((id) => Z.stan.pytania[id]).filter((s) => s && s.gw).map((s) => s.gw);
    const w = wynik();
    Z.stan.rundy.push({ kiedy: Date.now(), srednia: gw.length ? gw.reduce((a, b) => a + b, 0) / gw.length : 0, pytan: ids.length, mocne: w.mocne });
    zapiszStan();
    const r = runda;
    runda = null;
    zapiszRunde();
    return r;
  }

  /** Ocena pytania: zostaje ostatnia; ocena Jacka nie daje się nadpisać ocenie AI, która przyjdzie później. */
  function zapiszOcene(id, gw, zrodlo, gdzie) {
    const s = Z.stan.pytania[id] || { ile: 0 };
    Object.assign(s, { gw, kiedy: Date.now(), zrodlo });
    Z.stan.pytania[id] = s;
    zapiszStan();
    powrot(id, gw, gdzie);
  }
  // ---------- Zofia (lektor) ----------
  // Jacek, 15.12.2026: aplikacja dla dzieci ma zawsze Zofię do czytania i rozpoznawanie mowy do odpowiedzi. Zofia czyta pytanie, a gdy
  // skończy, mikrofon słucha sam; po ocenie chwali, a przy 5 gwiazdkach i mniej czyta dobrą odpowiedź. Nagrania (edge-tts, pl-PL-ZofiaNeural)
  // leżą w glos\ (narzedzia\zrob-glos.mjs), spis w glos\spis.json. Jeden element Audio na stronę: Safari na iPhonie i iPadzie gra
  // na nim dalej bez stuknięcia, gdy raz ruszył od stuknięcia. Przed mówieniem mikrofon gaśnie, bo otwarty ścisza głos na iPhonie.
  const G = { spis: null, audio: null, kolejka: [], poKoncu: null, gra: false };
  const glosGotowy = fetch('glos/spis.json').then((r) => r.json()).then((s) => { G.spis = s; }).catch(() => { G.spis = {}; });
  function audio() {
    if (G.audio) return G.audio;
    G.audio = new Audio();
    G.audio.preload = 'auto';
    G.audio.addEventListener('ended', () => graj());
    G.audio.addEventListener('error', () => graj());
    return G.audio;
  }
  /** Gra następne nagranie z kolejki; po ostatnim woła poKoncu. */
  function graj() {
    const plik = G.kolejka.shift();
    if (!plik) {
      const f = G.poKoncu;
      G.poKoncu = null; G.gra = false; pokazGlos();
      if (f) f();
      return;
    }
    const a = audio();
    a.src = /^(blob|data):/.test(plik) ? plik : 'glos/' + plik;
    G.gra = true; pokazGlos();
    const p = a.play();
    if (p && p.catch) p.catch(() => { G.kolejka = []; G.gra = false; G.poKoncu = null; pokazGlos(); });
  }
  /** Zofia mówi nagrania o podanych kluczach spisu (pomija brakujące), a potem woła poKoncu. Okrzyk (adres blob:) gra przed nią. */
  function zofia(klucze, poKoncu, okrzyk) {
    cichoZofio();
    const pliki = ust.zofia && G.spis ? klucze.map((k) => G.spis[k]).filter(Boolean) : [];
    if (okrzyk) pliki.unshift(okrzyk);
    if (!pliki.length) return false;
    if (window.Mowa) Mowa.zgas();
    G.kolejka = pliki;
    G.poKoncu = poKoncu || null;
    graj();
    return true;
  }
  function cichoZofio() {
    G.kolejka = []; G.poKoncu = null;
    if (G.audio && !G.audio.paused) G.audio.pause();
    if (G.gra) { G.gra = false; pokazGlos(); }
  }
  /** Kółko ▶ / ❚❚ przy pytaniu idzie za tym, czy Zofia mówi. */
  function pokazGlos() {
    const b = document.querySelector('[data-akcja=posluchaj]');
    if (!b) return;
    const n = G.gra ? 'Zatrzymaj Zofię' : 'Posłuchaj pytania';
    b.setAttribute('aria-label', n); b.setAttribute('data-dymek', n); b.setAttribute('aria-pressed', String(G.gra));
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="znak-pelny" d="${G.gra ? ZNAKI.pauza : ZNAKI.graj}"/></svg>`;
  }
  /** Pytanie na głos, a potem mikrofon słucha sam (gdy na fiszce nic się w tym czasie nie zmieniło). */
  function przeczytajPytanie() {
    const tok = Q.sesja;
    return zofia([`${Z.biezacy.id}/q/${Q.id}`], () => {
      if (tok !== Q.sesja || widok !== 'pytanie' || Q.faza !== 'gotowy' || norm(pole() && pole().value)) return;
      setTimeout(() => { if (tok === Q.sesja && widok === 'pytanie' && Q.faza === 'gotowy') startMowy(); }, 400);
    });
  }
  // Okrzyki z South Parku (Jacek nagrał je z telefonu; leżą w paczce rodziny, Lacznik.klipy): co 2. albo 3. ocena, nigdy dwie z rzędu,
  // w puli bez powtórek. 6–7 gwiazdek: Score, Woohoo, Hot Pockets; 1–3: No albo „I'm going home”; 4–5 bez okrzyku. Wyjście w połowie: „going home”.
  const PULA = { dobrze: ['score', 'woohoo', 'hot-pockets'], zle: ['no', 'wychodze'] }, WK = { dobrze: [], zle: [] };
  let odKlipu = 1, ostatniKlip = '';
  const klipy = () => (window.Lacznik && Lacznik.klipy) || {};
  function okrzyk(rodzaj) {
    const jest = PULA[rodzaj].filter((n) => klipy()[n]);
    if (!jest.length) return '';
    const tak = odKlipu >= 2 || (odKlipu === 1 && Math.random() < 0.5);
    odKlipu = tak ? 0 : odKlipu + 1;
    if (!tak) return '';
    let w = WK[rodzaj].filter((n) => jest.includes(n));
    if (!w.length) { w = jest.slice().sort(() => Math.random() - 0.5); if (w.length > 1 && w[w.length - 1] === ostatniKlip) w.unshift(w.pop()); }
    ostatniKlip = w.pop(); WK[rodzaj] = w;
    return klipy()[ostatniKlip];
  }
  /** Po pierwszej ocenie odpowiedzi: pochwała według gwiazdek, przy 5 i mniej z dobrą odpowiedzią. */
  function zofiaPoOcenie(A) {
    if (A.mowiono || A.jacek) return;
    A.mowiono = true;
    const g = A.ocena.gwiazdki;
    const k = g >= 7 ? ['p7'] : g === 6 ? ['p6'] : [g === 5 ? 'p5' : g === 4 ? 'p4' : 'p1', `${Z.biezacy.id}/a/${A.id}`];
    zofia(k, null, g >= 6 ? okrzyk('dobrze') : g <= 3 ? okrzyk('zle') : '');
  }

  // ---------- Ekrany ----------
  let widok = 'start';

  // Przestawianie (zasada 10): rzędy przycisków i karty ustawień przestawia przytrzymanie 0,5 s albo Alt+strzałka (klocek Wzornika).
  // Każde rysowanie stawia zapisaną kolejność, a każde przestawienie ma „Cofnij” przez 6 s, z tym samym płynnym ruchem.
  const kolejnosci = new Map();
  const kolejnoscZ = (p) => [...p.children].map((c) => c.dataset.id || c.textContent.trim());
  function przestawiane(korzen) {
    for (const p of korzen.querySelectorAll('[data-przestaw]')) {
      if (J().przywrocKolejnosc) J().przywrocKolejnosc(p);
      kolejnosci.set(p.dataset.przestaw, kolejnoscZ(p));
    }
  }
  function plynnie(p, zmiana) {
    const stare = new Map([...p.children].map((x) => [x, x.getBoundingClientRect()]));
    zmiana();
    for (const [x, r0] of stare) {
      const r1 = x.getBoundingClientRect(), dx = r0.left - r1.left, dy = r0.top - r1.top;
      if ((Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) && x.animate) x.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
    }
  }
  document.addEventListener('wz-przestaw', (e) => {
    const n = e.target && e.target.dataset && e.target.dataset.przestaw;
    if (!n) return;
    const przed = kolejnosci.get(n), po = Array.isArray(e.detail) ? e.detail : kolejnoscZ(e.target);
    kolejnosci.set(n, po);
    if (n === 'zestawy') Z.spis = po.filter((x) => Z.zestawy[x]);
    if (!przed || !J().cofnij) return;
    J().cofnij(() => {
      P.zapisz('wz-przestaw:' + n, przed);
      kolejnosci.set(n, przed);
      if (n === 'zestawy') Z.spis = przed.filter((x) => Z.zestawy[x]);
      const p = document.querySelector(`[data-przestaw="${n}"]`);
      if (p && J().przywrocKolejnosc) plynnie(p, () => J().przywrocKolejnosc(p));
    });
  });

  function pokaz(html, nazwa) {
    widok = nazwa;
    if (nazwa !== 'koniec') cichoZofio();
    if (window.Mowa && Mowa.slucha && nazwa !== 'pytanie') Mowa.stop('wyjscie');
    ekran.innerHTML = html;
    window.scrollTo(0, 0);
    przestawiane(ekran);
  }

  /** Wykres: ile pytań ma 6–7 gwiazdek po każdej rundzie (ostatnie 10 rund), z liczbą nad słupkiem. */
  function wykres() {
    const r = Z.stan.rundy.slice(-10);
    if (!r.length) return '';
    const W = 320, H = 96, g = 24, n = Math.max(r.length, 5), s = (W - 8) / n, max = Math.max(10, Math.ceil(Math.max(...r.map((x) => x.mocne)) * 1.15));
    const slupki = r.map((x, i) => {
      const h = Math.max(2, Math.round((x.mocne / max) * (H - g - 20)));
      const X = 4 + i * s + s * 0.2, w = s * 0.6, y = H - g - h;
      return `<rect class="slupek${i === r.length - 1 ? ' ostatni' : ''}" x="${X.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${h}" rx="4"/>` +
        `<text class="nad" x="${(X + w / 2).toFixed(1)}" y="${y - 6}" text-anchor="middle">${x.mocne}</text>` +
        `<text x="${(X + w / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${Z.stan.rundy.length - r.length + i + 1}</text>`;
    }).join('');
    return `<div class="wykres"><span class="drugi">Pytania na 6–7 gwiazdek po każdej rundzie</span><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Pytania na 6–7 gwiazdek po kolejnych rundach: ${r.map((x) => x.mocne).join(', ')}"><line class="os" x1="0" x2="${W}" y1="${H - g + 0.5}" y2="${H - g + 0.5}"/>${slupki}</svg></div>`;
  }

  function tematy() {
    const t = [];
    for (const p of Z.biezacy.pytania) { let x = t.find((y) => y.t === p.temat); if (!x) t.push(x = { t: p.temat, n: 0, m: 0 }); x.n++; const s = Z.stan.pytania[p.id]; if (s && s.gw >= 6) x.m++; }
    return `<section class="wz-karta tematy" aria-label="Tematy">${t.map((x) => `<div class="temat"><span>${esc(x.t)}</span><span class="drugi">${x.m} z ${x.n}</span><div class="wz-pasek-postepu" role="progressbar" aria-label="${esc(x.t)}: ${x.m} z ${x.n} pytań na 6–7 gwiazdek" aria-valuemin="0" aria-valuemax="${x.n}" aria-valuenow="${x.m}" style="--k-ile:${Math.round(100 * x.m / x.n)}%"><i></i></div></div>`).join('')}</section>`;
  }

  function sciaga() {
    const li = (z, t) => `<li>${z}<span>${esc(t)}</span></li>`;
    const s = (n) => `<span class="znak">${znak(n)}</span>`;
    return `<div class="wz-arkusz wz-plywa" id="sciaga" role="dialog" aria-label="Ściąga" data-ruchomy data-zamykany hidden>
      <div class="gora"><button type="button" class="wz-przycisk wz-kolko" data-zamknij aria-label="Zamknij ściągę" data-dymek="Zamknij ściągę">${znak('x')}</button></div>
      <div class="srodek"><div class="wz-sciaga">
        <section class="wz-karta"><h3>Przyciski</h3><ul>
          ${li(`<span class="znak"><svg class="znak" viewBox="0 0 24 24" aria-hidden="true"><path d="${ZNAKI.graj}" style="fill:currentColor;stroke:none"/></svg></span>`, 'Zofia czyta pytanie jeszcze raz')}
          ${li(s('mikrofon'), 'Słuchaj odpowiedzi Mai')}
          ${li(`<span class="znak"><svg class="znak" viewBox="0 0 24 24" aria-hidden="true"><path d="${ZNAKI.stop}" style="fill:currentColor;stroke:none"/></svg></span>`, 'Zakończ odpowiedź')}
          ${li(`<span class="znak pelna">${gwiazda()}</span>`, 'Popraw ocenę jednym stuknięciem')}
          ${li(s('x'), 'Wróć do startu')}
          ${li(s('opcje'), 'Ustawienia i historia')}
        </ul></section>
        <section class="wz-karta"><h3>Głos i gesty</h3><ul>
          ${li('<kbd>odbiór</kbd>', 'Koniec odpowiedzi głosem')}
          ${li(`<kbd>${ust.cisza} s</kbd>`, 'Cisza też kończy odpowiedź')}
          ${li('<kbd>0,5 s</kbd>', 'Przytrzymaj i przesuń: inna kolejność')}
        </ul></section>
      </div></div>
    </div>`;
  }

  function ekranStart() {
    const w = wynik();
    const trwa = runda && runda.zestaw === Z.biezacy.id && runda.i < runda.kolejka.length;
    const przycisk = trwa
      ? `<button type="button" class="wz-przycisk wz-pelny duzy" data-akcja="dalej-runda"><span class="t">Dokończ rundę · ${runda.i + 1} z ${runda.kolejka.length}</span></button>`
      : `<button type="button" class="wz-przycisk wz-pelny duzy" data-akcja="nowa-runda"><span class="t">Zacznij rundę</span></button>`;
    pokaz(`<div class="gora"><button type="button" class="wz-przycisk wz-kolko info" data-otworz="sciaga" aria-label="Pokaż ściągę" data-dymek="Pokaż ściągę">${znak('info')}</button><span></span>${kolko('ustawienia', 'opcje', 'Otwórz ustawienia')}</div>
      <section class="wz-karta wynik-zestawu">
        <div><span class="drugi">${esc(Z.biezacy.przedmiot || '')}</span><h1>${esc(Z.biezacy.nazwa)}</h1></div>
        <div class="liczby">
          <div class="liczba"><b>${w.padlo ? liczba(w.srednia) : '–'} <small>z 7</small></b><span class="drugi">średnio gwiazdek${w.padlo ? `, ${w.padlo} z ${w.wszystkie} pytań` : ''}</span></div>
          <div class="liczba"><b>${w.mocne} <small>z ${w.wszystkie}</small></b><span class="drugi">pytań na 6–7 gwiazdek</span></div>
        </div>
        ${wykres()}
      </section>
      ${przycisk}
      <p class="drugi pod-przyciskiem">${trwa ? 'Runda czeka tam, gdzie stanęła.' : `${ROZMIAR_RUNDY} pytań, najpierw najsłabsze.`}</p>
      ${tematy()}
      ${sciaga()}`, 'start');
    if (window.Lacznik) Lacznik.sprawdzLaptop();
    if (window.Mowa && Mowa.dostepna()) Mowa.przygotuj();
  }
  // ---------- Fiszka ----------
  // Q: bieżące pytanie. A: bieżąca odpowiedź (jedna na nagranie albo wpisany tekst), z własnym wpisem w historii.
  const Q = { id: null, p: null, faza: 'gotowy', A: null, sesja: 0, spekulacje: 0 };
  const pole = () => document.getElementById('pole');
  const norm = (x) => String(x || '').replace(/\s+/g, ' ').trim();
  const STAN_SLUCHAM = 'Słucham. Na koniec „odbiór” albo stuknij mikrofon.';
  function stan(t, blad) {
    const s = document.getElementById('stan');
    if (!s) return;
    s.textContent = t || '';
    s.classList.toggle('blad', !!blad);
  }
  function rosnij() {
    const p = pole();
    if (!p) return;
    const blisko = p.scrollHeight - p.scrollTop - p.clientHeight <= 40;
    p.style.height = 'auto';
    p.style.height = Math.min(p.scrollHeight + 2, Math.round(window.innerHeight * 0.4)) + 'px';
    if (blisko) p.scrollTop = p.scrollHeight;
  }
  function zapiszSzkic(t) {
    if (!runda) return;
    P.zapisz('pz.szkic', { zestaw: Z.biezacy.id, id: Q.id, runda: runda.start, tekst: t, kiedy: Date.now() });
  }
  /** Tekst z mowy: nowy kawałek na końcu odsłania się płynnie (klocek Wzornika), poprawka stoi od razu. */
  function odslon(t) {
    const p = pole();
    if (!p) return;
    if (J().odslaniaj) J().odslaniaj(p);
    if (p.value !== t) p.value = t;
    rosnij();
    zapiszSzkic(t);
  }
  function wpiszOdRazu(t) {
    const p = pole();
    if (!p) return;
    if (J().wpiszOdRazu) J().wpiszOdRazu(p, t); else p.value = t;
    rosnij();
    zapiszSzkic(t);
  }

  function ekranPytanie() {
    if (!runda || runda.i >= runda.kolejka.length) return ekranStart();
    const id = runda.kolejka[runda.i];
    const p = pytanieO(id);
    if (!p) { runda.kolejka.splice(runda.i, 1); zapiszRunde(); return ekranPytanie(); }
    Object.assign(Q, { id, p, faza: 'gotowy', A: null, spekulacje: 0 });
    Q.sesja++;
    const n = runda.kolejka.length, i = runda.i;
    const powtorka = runda.kolejka.indexOf(id) < i;
    pokaz(`<div class="gora">${kolko('start', 'x', 'Wróć do startu')}<div class="srodek"><span class="drugi">${i + 1} z ${n}${powtorka ? ' · jeszcze raz' : ''}</span><div class="wz-pasek-postepu" role="progressbar" aria-label="Pytanie ${i + 1} z ${n}" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${i}" style="--k-ile:${Math.round(100 * i / n)}%"><i></i></div></div>${ust.zofia ? `<button type="button" class="wz-przycisk wz-kolko" data-akcja="posluchaj" aria-pressed="false"></button>` : '<span></span>'}</div>
      <section class="wz-karta fiszka">
        <div class="${p.obrazek ? 'z-obrazkiem' : ''}"><div class="tresc"><span class="drugi">${esc(p.temat)}</span><h1 class="pytanie">${esc(p.pytanie)}</h1></div>${p.obrazek ? `<img src="obrazki/${esc(p.obrazek)}" alt="">` : ''}</div>
      </section>
      <section class="wz-karta sciaga${sciagaOdRazu() ? '' : ' ukryte'}" aria-label="Ściąga"><span class="drugi">Ściąga</span><p>${esc(p.odpowiedz)}</p></section>
      <section class="wz-karta odpowiedz"><textarea id="pole" rows="2" placeholder="Tu pojawi się odpowiedź Mai" aria-label="Odpowiedź Mai" spellcheck="false" autocomplete="off"></textarea><span class="drugi stan" id="stan" role="status"></span></section>
      <div id="dol"></div>`, 'pytanie');
    const szkic = P.wczytaj('pz.szkic', null);
    if (szkic && szkic.zestaw === Z.biezacy.id && szkic.id === id && szkic.runda === runda.start && szkic.tekst) { pole().value = szkic.tekst; rosnij(); }
    pole().addEventListener('input', (e) => {
      if (!e.isTrusted) return;
      if (Mowa.slucha) Mowa.stop('pisanie');
      if (Q.faza === 'ocenione' || Q.faza === 'oceniam') { Q.A = null; Q.faza = 'gotowy'; }
      rosnij();
      zapiszSzkic(pole().value);
      rysujDol();
    });
    rysujDol();
    pokazGlos();
    if (window.Mowa && Mowa.dostepna()) Mowa.przygotuj();
    if (!(szkic && szkic.id === id && szkic.tekst)) przeczytajPytanie();
  }

  const odmiana = (n) => (n === 1 ? 'gwiazdkę' : n <= 4 ? 'gwiazdki' : 'gwiazdek');
  const SKAD = { ai: 'ocena AI', klucze: 'ocena bez AI', jacek: 'Twoja ocena' };
  function rysujDol() {
    const d = document.getElementById('dol');
    if (!d) return;
    const f = Q.faza;
    if (f === 'gotowy' || f === 'slucha') {
      const slucha = f === 'slucha';
      const pusto = !norm(pole() && pole().value);
      const m = slucha ? 'Zakończ odpowiedź' : 'Słuchaj odpowiedzi Mai';
      d.innerHTML = `<div class="akcje" data-przestaw="akcje" data-przestaw-ukryte>
        <button type="button" class="wz-przycisk" data-id="pomin" data-akcja="pomin"${slucha ? ' aria-disabled="true"' : ''}><span class="t">Pomiń</span></button>
        <button type="button" class="wz-przycisk wz-kolko wz-pelny mikrofon" data-id="mikrofon" data-akcja="mikrofon" aria-pressed="${slucha}" aria-label="${m}" data-dymek="${m}">${slucha ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="znak-pelny" d="${ZNAKI.stop}"/></svg>` : znak('mikrofon')}</button>
        <button type="button" class="wz-przycisk" data-id="ocen" data-akcja="ocen"${pusto || slucha ? ' aria-disabled="true"' : ''}><span class="t">Oceń</span></button>
      </div>`;
      przestawiane(d);
      return;
    }
    const o = Q.A && Q.A.ocena;
    const gw = o ? o.gwiazdki : 0;
    if (o) { const s = document.querySelector('.sciaga'); if (s) s.classList.remove('ukryte'); }
    d.innerHTML = `<div class="gwiazdki${o ? '' : ' czeka'}" role="group" aria-label="Gwiazdki, stuknij, żeby poprawić">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" class="wz-przycisk wz-kolko${n <= gw ? ' pelna' : ''}" data-akcja="gw" data-gw="${n}" aria-label="Daj ${n} ${odmiana(n)}" data-dymek="Daj ${n} ${odmiana(n)}">${gwiazda()}</button>`).join('')}</div>
      <section class="wz-karta ocena" aria-label="Ocena">
        <div class="wiersz"><b>${o ? `${gw} z 7` : 'Oceniam…'}</b><span class="drugi">${o ? SKAD[o.zrodlo] || '' : ''}</span></div>
        ${o && o.uwaga ? `<p class="uwaga">${esc(o.uwaga)}</p>` : ''}
      </section>
      <div class="wz-rzad" data-przestaw="po-ocenie" data-przestaw-ukryte><button type="button" class="wz-przycisk" data-id="jeszcze" data-akcja="jeszcze"><span class="t">Jeszcze raz</span></button><button type="button" class="wz-przycisk wz-pelny" data-id="dalej" data-akcja="dalej"${o ? '' : ' aria-disabled="true"'}><span class="t">Dalej</span></button></div>`;
    przestawiane(d);
  }

  // ---------- Mowa i ocena ----------
  function startMowy() {
    cichoZofio();
    if (!window.Mowa || !Mowa.dostepna()) return stan('Ten telefon nie daje stronie mikrofonu. Wpisz odpowiedź i stuknij Oceń.', true);
    const tok = Q.sesja, id = Q.id, moja = () => tok === Q.sesja && widok === 'pytanie' && Q.id === id;
    const baza = norm(pole().value);
    Q.faza = 'slucha'; Q.A = null; Q.spekulacje = 0;
    rysujDol();
    stan(STAN_SLUCHAM);
    Mowa.start({
      terminy: Z.biezacy.terminy || [],
      cisza: ust.cisza,
      baza,
      naTekst: (t) => { if (moja()) odslon(t); },
      naPauze: (t) => { if (moja()) spekuluj(t); },
      naInfo: (z) => { if (moja() && Q.faza === 'slucha') stan(z || STAN_SLUCHAM); },
      naKoniec: (t, powod, zdanie) => { if (moja()) koniecOdpowiedzi(t, powod, zdanie); },
      naOstateczny: (t) => { if (moja()) ostateczny(t); },
      naBlad: (z, t) => { if (!moja()) return; Q.faza = 'gotowy'; if (norm(t)) odslon(norm(t)); rysujDol(); stan(z, true); },
    });
  }
  /** W trakcie mówienia, po pauzie: ocena AI tego, co już padło, idzie zawczasu (najwyżej 3 razy na odpowiedź). Gdy odpowiedź się na tym skończy, wynik już jest. */
  function spekuluj(t) {
    const x = norm(t);
    if (Q.spekulacje >= 3 || Ocena.zloz(x).length < 3) return;
    Q.spekulacje++;
    Ocena.ocenAi(Q.p, x);
  }
  function koniecOdpowiedzi(t, powod, zdanie) {
    const x = norm(t);
    if (powod === 'pisanie') { Q.faza = 'gotowy'; rysujDol(); stan(''); return; }
    if (!x) { Q.faza = 'gotowy'; rysujDol(); stan(zdanie || 'Nic nie usłyszałem. Stuknij mikrofon i spróbuj jeszcze raz.'); return; }
    if (norm(pole().value) !== x) odslon(x);
    ocen(x);
  }
  /** Po domknięciu strumienia Soniox oddaje czasem jeszcze ostatnie słowo: wtedy pole i ocena idą za pełnym tekstem. */
  function ostateczny(t) {
    const x = norm(t), A = Q.A;
    if (!x || !A || Ocena.zloz(x) === Ocena.zloz(A.tekst)) return;
    odslon(x);
    if (A.jacek) { A.tekst = x; A.wpis.tekst = x; zapiszHistorie(); return; }
    ocen(x, A);
  }

  /**
   * Ocena odpowiedzi: AI względem wzorca, a gdy nie zdąży w 2 s (albo nie ma sieci), słowa kluczowe z dopiskiem „ocena bez AI”.
   * Ocena AI, która przyjdzie później, zastępuje ocenę ze słów kluczowych, chyba że Jacek już poprawił gwiazdki sam.
   * Każda odpowiedź od razu trafia do historii (tekst nigdy nie ginie).
   */
  function ocen(tekst, poprzednia) {
    const t = norm(tekst);
    if (!t) return;
    let A = poprzednia;
    if (!A) {
      A = { id: Q.id, p: Q.p, gdzie: runda ? runda.i : null, tekst: t, ocena: null, jacek: false, nr: 0,
        wpis: { t: Date.now(), zestaw: Z.biezacy.id, id: Q.id, pytanie: Q.p.pytanie, tekst: t, gw: null, zrodlo: null, uwaga: '' } };
      historia.push(A.wpis);
      const s = Z.stan.pytania[Q.id] || {};
      s.ile = (s.ile || 0) + 1;
      Z.stan.pytania[Q.id] = s;
      zapiszStan();
    } else { A.tekst = t; A.wpis.tekst = t; }
    zapiszHistorie();
    Q.A = A;
    const nr = ++A.nr;
    const ma = () => nr === A.nr && !A.jacek;
    if (!A.ocena) { Q.faza = 'oceniam'; rysujDol(); }
    stan('');
    const lokalna = Ocena.zKluczy(t, A.p);
    let pokazana = false;
    const zegar = setTimeout(() => { if (!ma()) return; pokazana = true; ustawOcene(lokalna, A); }, 2000);
    Ocena.ocenAi(A.p, t).then((w) => {
      if (!ma()) return;
      clearTimeout(zegar);
      if (w.blad) { if (!pokazana) ustawOcene(lokalna, A); return; }
      ustawOcene(w, A);
    });
  }
  function ustawOcene(o, A) {
    A.ocena = o;
    Object.assign(A.wpis, { gw: o.gwiazdki, zrodlo: o.zrodlo, uwaga: o.uwaga || '' });
    zapiszHistorie();
    zapiszOcene(A.id, o.gwiazdki, o.zrodlo, A.gdzie);
    if (Q.A === A && widok === 'pytanie') {
      Q.faza = 'ocenione'; rysujDol();
      // Zofia chwali według oceny AI. Ocena ze słów kluczowych przychodzi pierwsza, gdy AI nie zdąży w 2 s: wtedy Zofia czeka na AI jeszcze 4 s.
      clearTimeout(A.zofiaZegar);
      if (o.zrodlo === 'ai') zofiaPoOcenie(A);
      else if (o.zrodlo === 'klucze') A.zofiaZegar = setTimeout(() => { if (Q.A === A && widok === 'pytanie' && A.ocena && A.ocena.zrodlo === 'klucze') zofiaPoOcenie(A); }, 4000);
    }
  }
  /** Jacek poprawia gwiazdki jednym stuknięciem; jego ocena zostaje, a „Cofnij” przez 6 s oddaje poprzednią. */
  function gwJacka(n) {
    const A = Q.A;
    if (!A) return;
    const przed = { ocena: A.ocena, jacek: A.jacek };
    A.jacek = true;
    ustawOcene({ gwiazdki: n, uwaga: A.ocena ? A.ocena.uwaga : '', zrodlo: 'jacek' }, A);
    if (J().cofnij) J().cofnij(() => {
      A.jacek = przed.jacek;
      if (przed.ocena) ustawOcene(przed.ocena, A);
      else { A.ocena = null; if (Q.A === A) { Q.faza = 'oceniam'; rysujDol(); } ocen(A.tekst, A); }
    });
  }
  // ---------- Koniec rundy ----------
  function ekranKoniec(r) {
    const ids = [...new Set(r.kolejka)];
    const wiersze = ids.map((id) => ({ p: pytanieO(id), s: Z.stan.pytania[id] })).filter((x) => x.p);
    const gw = wiersze.filter((x) => x.s && x.s.gw).map((x) => x.s.gw);
    const sr = gw.length ? gw.reduce((a, b) => a + b, 0) / gw.length : 0;
    const w = wynik();
    pokaz(`<div class="gora">${kolko('start', 'x', 'Wróć do startu')}<h2>Koniec rundy</h2><span></span></div>
      <section class="wz-karta wynik-zestawu">
        <div class="liczby">
          <div class="liczba"><b>${gw.length ? liczba(sr) : '–'} <small>z 7</small></b><span class="drugi">średnio w tej rundzie</span></div>
          <div class="liczba"><b>${w.mocne} <small>z ${w.wszystkie}</small></b><span class="drugi">pytań na 6–7 gwiazdek</span></div>
        </div>
        ${wykres()}
      </section>
      <button type="button" class="wz-przycisk wz-pelny duzy" data-akcja="nowa-runda"><span class="t">Następna runda</span></button>
      <section class="wz-karta lista-wynikow" aria-label="Pytania z tej rundy">${wiersze.map((x) => `<div class="wiersz-wyniku"><span>${esc(x.p.pytanie)}</span><span class="gw">${x.s && x.s.gw ? x.s.gw + ' z 7' : '–'}</span></div>`).join('')}</section>`, 'koniec');
    zofia(['koniec']);
  }

  // ---------- Ustawienia i historia ----------
  const ZDJECIA = 'Wikimedia Commons: wilczyca (CC0), Forum Romanum (BeBo86, CC BY-SA 3.0), Koloseum (Tournasol7, CC BY-SA 4.0), akwedukt Pont du Gard (Benh LIEU SONG, CC BY-SA 3.0), Panteon (Jean-Pol GRANDMONT, CC BY 4.0), Via Appia (Paul Hermans, CC BY-SA 3.0), Łuk Konstantyna (Diego Delso, CC BY-SA 4.0), legionista (Carole Raddato, CC BY-SA 2.0), August z Prima Porta (Till Niermann, domena publiczna), Konstantyn (Wilfredor, CC0), ICHTHYS w Efezie (Mufunyo, CC BY-SA 3.0).';
  function ekranUstawienia() {
    const wersja = window.PrzepytywankaAndroid && PrzepytywankaAndroid.wersja ? PrzepytywankaAndroid.wersja() : 'w przeglądarce';
    pokaz(`<div class="gora">${kolko('start', 'wstecz', 'Wróć')}<h2>Ustawienia</h2><span></span></div>
      <div class="grupy" data-przestaw="ustawienia">
      <section class="wz-karta ustawienia" data-id="zofia">
        <div class="wz-lista"><button type="button" class="wz-przycisk wz-wiersz" role="switch" aria-checked="${ust.zofia}" data-akcja="zofia"><span class="t">Zofia czyta pytania</span><span class="wz-przelacznik"></span></button></div>
        <p class="drugi">Potem mikrofon słucha sam, a po ocenie Zofia chwali i czyta dobrą odpowiedź.</p>
        <div class="wz-lista"><button type="button" class="wz-przycisk wz-wiersz" role="switch" aria-checked="${sciagaOdRazu()}" data-akcja="sciaga-od-razu"><span class="t">Ściąga od razu</span><span class="wz-przelacznik"></span></button></div>
        <p class="drugi">Wyłącz, gdy Maja ćwiczy sama: ściąga pokaże się po ocenie.</p>
      </section>
      <section class="wz-karta ustawienia" data-id="cisza">
        <label class="wz-suwak"><span>Cisza kończy odpowiedź po</span><output id="cisza-o">${ust.cisza} s</output><input type="range" id="cisza" min="2" max="20" step="1" value="${ust.cisza}" aria-label="Cisza kończy odpowiedź po sekundach"></label>
        <p class="drugi">Odpowiedź kończy też słowo „odbiór” i stuknięcie mikrofonu.</p>
      </section>
      <section class="wz-karta ustawienia" data-id="zestawy"><span class="drugi">Zestawy pytań${Z.spis.length > 1 ? ' · przytrzymaj, żeby przestawić' : ''}</span>
        <div class="wz-lista" data-przestaw="zestawy">${Z.spis.map((id) => { const z = Z.zestawy[id]; return `<button type="button" class="wz-przycisk wz-wiersz" data-id="${esc(id)}" data-akcja="zestaw" aria-pressed="${id === ust.zestaw}"><span class="t">${esc(z.nazwa)}</span><span class="t wz-drugi">${z.pytania.length} pytań</span></button>`; }).join('')}</div>
      </section>
      <div class="wz-lista" data-id="historia"><button type="button" class="wz-przycisk wz-wiersz" data-akcja="historia"><span class="t">Historia odpowiedzi</span><span class="t wz-drugi">${historia.length} ›</span></button></div>
      </div>
      <section class="wz-karta zrodla"><span class="drugi">O programie</span><p class="drugi">Przepytywanka ${esc(wersja)}. Pytania: ${esc(Z.biezacy.zrodlo || '')}</p><p class="drugi">Zdjęcia: ${esc(ZDJECIA)}</p></section>`, 'ustawienia');
    const s = document.getElementById('cisza');
    s.addEventListener('input', () => { ust.cisza = Number(s.value); document.getElementById('cisza-o').textContent = ust.cisza + ' s'; zapiszUst(); });
  }
  function ekranHistoria() {
    const kiedy = (t) => new Date(t).toLocaleString('pl-PL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    const wpisy = historia.slice(-300).reverse();
    pokaz(`<div class="gora">${kolko('ustawienia', 'wstecz', 'Wróć do ustawień')}<h2>Historia</h2><span></span></div>
      ${wpisy.length ? wpisy.map((w) => `<section class="wz-karta lista-wynikow"><div class="wiersz-wyniku"><span class="drugi">${esc(w.pytanie)}</span><span class="gw">${w.gw ? w.gw + ' z 7' : '–'}</span><span class="tekst">${esc(w.tekst)}</span><span class="drugi">${kiedy(w.t)}${w.zrodlo ? ' · ' + (SKAD[w.zrodlo] || '') : ''}</span></div></section>`).join('') : '<p class="drugi pod-przyciskiem">Tu staną odpowiedzi Mai, każda z gwiazdkami.</p>'}`, 'historia');
  }

  // ---------- Przyciski ----------
  const AKCJE = {
    'nowa-runda': () => { nowaRunda(); ekranPytanie(); },
    'dalej-runda': () => ekranPytanie(),
    start: () => {
      const wPolowie = widok === 'pytanie' && runda && runda.i > 0;
      ekranStart();
      if (wPolowie && klipy().wychodze && Math.random() < 0.7) zofia([], null, klipy().wychodze);
    },
    ustawienia: () => ekranUstawienia(),
    historia: () => ekranHistoria(),
    zestaw: (b) => { wybierzZestaw(b.dataset.id); ekranUstawienia(); },
    mikrofon: () => { if (Mowa.slucha) Mowa.stop('przycisk'); else startMowy(); },
    posluchaj: () => { if (G.gra) cichoZofio(); else { if (Mowa.slucha) Mowa.stop('przycisk'); zofia([`${Z.biezacy.id}/q/${Q.id}`]); } },
    'sciaga-od-razu': (b) => { ust.sciaga = !sciagaOdRazu(); zapiszUst(); b.setAttribute('aria-checked', String(ust.sciaga)); },
    zofia: (b) => { ust.zofia = !ust.zofia; zapiszUst(); b.setAttribute('aria-checked', String(ust.zofia)); if (!ust.zofia) cichoZofio(); },
    ocen: () => ocen(pole().value),
    gw: (b) => gwJacka(Number(b.dataset.gw)),
    jeszcze: () => {
      const A = Q.A, bylo = pole().value;
      Q.A = null; Q.faza = 'gotowy';
      wpiszOdRazu('');
      startMowy();
      if (J().cofnij) J().cofnij(() => { if (Mowa.slucha) Mowa.stop('pisanie'); Q.A = A; Q.faza = A && A.ocena ? 'ocenione' : 'gotowy'; wpiszOdRazu(bylo); rysujDol(); stan(''); });
    },
    pomin: () => przejdzDalej(true),
    dalej: () => przejdzDalej(false),
  };
  /** Następne pytanie. Pominięte nie dostaje oceny, a tekst, który już stał w polu, zostaje w historii. „Cofnij” wraca do niego przez 6 s. */
  function przejdzDalej(pominiete) {
    if (!runda) return ekranStart();
    const t = norm(pole() && pole().value);
    if (pominiete && t && !Q.A) { historia.push({ t: Date.now(), zestaw: Z.biezacy.id, id: Q.id, pytanie: Q.p.pytanie, tekst: t, gw: null, zrodlo: null, uwaga: 'pominięte' }); zapiszHistorie(); }
    const bylo = runda.i;
    runda.i++;
    zapiszRunde();
    P.zapisz('pz.szkic', null);
    if (pominiete && J().cofnij) J().cofnij(() => { if (!runda) return; runda.i = bylo; zapiszRunde(); ekranPytanie(); });
    if (runda.i >= runda.kolejka.length) return ekranKoniec(koniecRundy());
    ekranPytanie();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-akcja]');
    if (!b || b.getAttribute('aria-disabled') === 'true') return;
    const f = AKCJE[b.dataset.akcja];
    if (f) f(b);
  });

  // ---------- Most z aplikacją na Androida ----------
  window.Aplikacja = {
    wstecz() {
      const s = document.getElementById('sciaga');
      if (s && !s.hidden) { s.querySelector('[data-zamknij]').click(); return true; }
      if (widok === 'historia') { ekranUstawienia(); return true; }
      if (widok !== 'start') { ekranStart(); return true; }
      return false;
    },
    wTle() { cichoZofio(); if (window.Mowa) Mowa.wTle(); synchronizuj(); },
    naWierzchu() { if (window.Mowa && Mowa.dostepna() && !Mowa.slucha) Mowa.przygotuj(); if (window.Lacznik) Lacznik.wyslijZuzycie(); synchronizuj(); },
  };
  // ---------- Wspólny postęp Mai: telefon, strona i laptop (postep.js, serwer /api/postep) ----------
  // Każda zmiana (odpowiedź, ocena, runda) zapisuje się najpierw tutaj, a po 4 s idzie na serwer. Bez serwera (laptop śpi, brak sieci)
  // zostaje na urządzeniu i idzie przy następnej próbie: co minutę, przy starcie, po powrocie aplikacji albo karty. Łączenie jest sumą,
  // więc nic nie ginie, także gdy dwa urządzenia ćwiczyły w tym samym czasie. Próby (#proba, ?proba, strona z 127.0.0.1) nie synchronizują.
  var PS = { trwa: null, znowu: false, zegar: 0, blad: false, ostatnio: 0 };
  function bezPostepu() {
    if (/proba/.test(location.hash + location.search)) return true;
    if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) && !P.wczytaj('pz.postep.proba', false)) return true;
    return !!P.wczytaj('pz.postep.wylaczony', false);
  }
  function wPostep() { clearTimeout(PS.zegar); PS.zegar = setTimeout(synchronizuj, 4000); }
  function zbierz() {
    const stan = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('pz.stan.')) stan[k.slice(8)] = P.wczytaj(k, {}); }
    return { historia: P.wczytaj('pz.historia', []), stan, runda: { r: P.wczytaj('pz.runda', null), z: P.wczytaj('pz.runda.z', 0) } };
  }
  /** Wynik łączenia na tym urządzeniu: pamięć strony i zapis. Obiekty w pamięci zostają te same (bieżąca odpowiedź dostaje jeszcze ocenę). */
  function przyjmij(m, lok) {
    if (Postep.rowne(m, lok)) return false;
    P.zapisz('pz.historia', m.historia);
    for (const z of Object.keys(m.stan)) P.zapisz(stanKlucz(z), m.stan[z]);
    const mam = new Map(historia.map((w) => [Postep.klucz(w), w]));
    for (const w of m.historia) { const s = mam.get(Postep.klucz(w)); if (s) Object.assign(s, w); else historia.push(w); }
    historia.sort((a, b) => a.t - b.t);
    if (historia.length > Postep.MAKS_HISTORII) historia.splice(0, historia.length - Postep.MAKS_HISTORII);
    const ms = Z.biezacy && m.stan[Z.biezacy.id];
    if (ms) {
      for (const id of Object.keys(ms.pytania)) { if (Z.stan.pytania[id]) Object.assign(Z.stan.pytania[id], ms.pytania[id]); else Z.stan.pytania[id] = ms.pytania[id]; }
      Z.stan.rundy.splice(0, Z.stan.rundy.length, ...ms.rundy);
    }
    // Rundę z innego urządzenia bierzemy tylko poza fiszką: w trakcie pytania zostaje ta, która trwa.
    if (!Postep.rowne(m.runda, lok.runda) && widok !== 'pytanie') { runda = m.runda.r; P.zapisz('pz.runda', runda); P.zapisz('pz.runda.z', m.runda.z); }
    if (widok === 'start') ekranStart();
    return true;
  }
  function synchronizuj() {
    if (!window.Postep || !window.Lacznik || !Lacznik.postep || bezPostepu()) return Promise.resolve();
    if (PS.trwa) { PS.znowu = true; return PS.trwa; }
    PS.trwa = (async () => {
      try {
        for (let i = 0; i < 4; i++) {
          const g = await Lacznik.postep('');
          if (g.kod !== 200) { PS.blad = true; return; }
          const zd = JSON.parse(g.tresc), lok = zbierz();
          const m = Postep.zlacz(lok, zd.dane || {});
          przyjmij(m, lok);
          if (zd.dane && Postep.rowne(m, Postep.zlacz(zd.dane, {}))) { PS.blad = false; PS.ostatnio = Date.now(); return; }
          const p = await Lacznik.postep(JSON.stringify({ wersja: zd.wersja, dane: m }));
          if (p.kod === 200) { PS.blad = false; PS.ostatnio = Date.now(); return; }
          if (p.kod !== 409) { PS.blad = true; return; }
        }
      } catch (e) { PS.blad = true; } finally {
        PS.trwa = null;
        if (PS.znowu) { PS.znowu = false; setTimeout(synchronizuj, 500); }
      }
    })();
    return PS.trwa;
  }
  setInterval(() => { if (PS.blad || Date.now() - PS.ostatnio > 300000) synchronizuj(); }, 60000);
  document.addEventListener('visibilitychange', () => synchronizuj());
  window.Przepytywanka = { Q, Z, G, ust, synchronizuj, get postep() { return PS; }, get runda() { return runda; }, get historia() { return historia; }, kolejkaRundy, ekranStart, ekranPytanie, ocen };

  // ---------- Sceny próbne (zrzuty bez telefonu): index.html#proba=<scena> w przeglądarce ----------
  // Dane próbne lądują w pamięci tej strony w przeglądarce bez okna, nie w telefonie (tam strona nie ma adresu z #proba).
  function proba(scena) {
    const ids = Z.biezacy.pytania.map((p) => p.id);
    if (scena !== 'start' && !scena.startsWith('mowa-')) {
      const teraz = Date.now();
      ids.slice(0, 23).forEach((id, i) => { Z.stan.pytania[id] = { gw: [7, 6, 4, 5, 7, 3, 6][i % 7], kiedy: teraz - i * 60000, ile: 1, zrodlo: 'ai' }; });
      Z.stan.rundy = [{ mocne: 3 }, { mocne: 7 }, { mocne: 9 }, { mocne: 12 }].map((r, i) => Object.assign(r, { kiedy: teraz - (4 - i) * 3600000, srednia: 4 + i * 0.4, pytan: 10 }));
    }
    const wPytaniu = (id) => { runda = { zestaw: Z.biezacy.id, kolejka: [id, ...ids.slice(30, 39)], i: 0, start: Date.now() }; ekranPytanie(); };
    const A = (gw, zrodlo, uwaga) => { Q.A = { id: Q.id, p: Q.p, gdzie: 0, tekst: pole().value, ocena: gw ? { gwiazdki: gw, zrodlo, uwaga } : null, jacek: false, nr: 1, wpis: {} }; Q.faza = gw ? 'ocenione' : 'oceniam'; rysujDol(); };
    if (scena === 'start' || scena === 'start-wyniki') return ekranStart();
    if (scena.startsWith('mowa-')) return wPytaniu(scena.slice(5));
    if (scena === 'pytanie') return wPytaniu('wilczyca');
    if (scena === 'slucha') { wPytaniu('konsulowie'); pole().value = 'Zwoływali senat i zgromadzenie ludowe, a na wojnie dowodzili'; rosnij(); Q.faza = 'slucha'; rysujDol(); return stan(STAN_SLUCHAM); }
    if (scena === 'oceniam') { wPytaniu('legionista'); pole().value = 'Żołnierz piechoty, miał hełm, tarczę i miecz.'; rosnij(); return A(0); }
    if (scena === 'ocena') { wPytaniu('legionista'); pole().value = 'Żołnierz piechoty, miał hełm, tarczę i miecz.'; rosnij(); return A(5, 'ai', 'Brakowało oszczepu i pancerza.'); }
    if (scena === 'koniec') { runda = { zestaw: Z.biezacy.id, kolejka: ids.slice(0, 12), i: 12, start: Date.now() }; return ekranKoniec(runda); }
    if (scena === 'ustawienia') return ekranUstawienia();
    if (scena === 'sciaga') { ekranStart(); return setTimeout(() => { document.querySelector('[data-otworz=sciaga]').click(); if (document.activeElement) document.activeElement.blur(); }, 50); }
    if (scena === 'historia') { historia = ids.slice(0, 5).map((id, i) => ({ t: Date.now() - i * 90000, id, pytanie: pytanieO(id).pytanie, tekst: pytanieO(id).odpowiedz, gw: 7 - i, zrodlo: i % 2 ? 'klucze' : 'ai' })); return ekranHistoria(); }
    ekranStart();
  }

  Promise.all([wczytajZestawy(), glosGotowy]).then(() => {
    const m = /^#proba=([\w-]+)/.exec(location.hash);
    if (m && !window.PrzepytywankaAndroid) proba(m[1]); else { ekranStart(); synchronizuj(); }
  });
})();