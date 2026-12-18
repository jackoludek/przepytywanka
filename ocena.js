// Ocena odpowiedzi Mai: słowa kluczowe (od razu, bez sieci) i AI przez Łącznik z AI (laptop przez Tailscale, a gdy laptop śpi,
// Łącznik w tym telefonie). Most do Łącznika daje aplikacja na Androida (window.PrzepytywankaAndroid): sama dokłada sekret.
// W przeglądarce na komputerze (próby) strona woła Łącznik prosto, z sekretem z localStorage „pz.sekret”.
(function () {
  'use strict';

  // ---------- Słowa kluczowe ----------
  /** Tekst do porównań: małe litery, bez polskich znaków i interpunkcji, liczby zostają. */
  const zloz = (t) => String(t || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

  /** Ile grup słów kluczowych trafia odpowiedź. Grupa to lista początków słów (albo fraz); trafia, gdy któreś słowo odpowiedzi się nim zaczyna. */
  function trafienia(tekst, klucze) {
    const t = ' ' + zloz(tekst) + ' ';
    const grupy = (klucze || []).filter((g) => Array.isArray(g) && g.length);
    const trafione = grupy.filter((g) => g.some((k) => { const z = zloz(k); return z && t.includes(' ' + z); }));
    return { trafione: trafione.length, wszystkie: grupy.length, brak: grupy.filter((g) => !trafione.includes(g)) };
  }

  /** Gwiazdki ze słów kluczowych: 1 przy pustej odpowiedzi albo bez trafień, 7 przy wszystkich grupach. */
  function zKluczy(tekst, pytanie) {
    const z = zloz(tekst);
    if (!z || /^(nie wiem|nie pamietam|nie mam pojecia)$/.test(z)) return { gwiazdki: 1, uwaga: 'Brak odpowiedzi.', zrodlo: 'klucze' };
    const t = trafienia(tekst, pytanie.klucze);
    const gw = t.wszystkie ? Math.max(1, Math.min(7, Math.round(1 + 6 * t.trafione / t.wszystkie))) : 4;
    const uwaga = t.trafione === t.wszystkie ? 'Są wszystkie najważniejsze słowa.' : `Trafione ${t.trafione} z ${t.wszystkie} najważniejszych rzeczy.`;
    return { gwiazdki: gw, uwaga, zrodlo: 'klucze' };
  }

  // ---------- Łącznik z AI ----------
  const czekajace = new Map();
  let nr = 0;
  const L = window.Lacznik = {
    /** Odpowiedź z mostu Javy: id zapytania, kod HTTP (0 = błąd sieci) i treść. */
    odpowiedz(id, kod, tresc) {
      const r = czekajace.get(id);
      if (!r) return;
      czekajace.delete(id);
      clearTimeout(r.zegar);
      r.gotowe({ kod, tresc });
    },
    preferowany: 'laptop',
    laptopPadlO: 0,
    // Do prób: cel z tego zbioru udaje uśpiony komputer (czeka czas łączenia i oddaje błąd sieci). W zwykłej pracy pusty.
    blokuj: new Set(),
  };
  // Laptop, który nie połączy się w 1 s, uznajemy za uśpiony (reguła mowa-na-telefonie-bez-laptopa).
  const LACZENIE_LAPTOP_MS = 1000;
  const most = () => window.PrzepytywankaAndroid;
  const ADRES = { laptop: 'http://127.0.0.1:47850', telefon: 'http://127.0.0.1:47850' };

  // Przeglądarka na iPhonie i iPadzie: link od Jacka ma hasło tej osoby (#k=…), strona zapisuje je w pamięci i zdejmuje z paska adresu.
  // Serwer (kod\serwer, za Tailscale Funnel) daje jednorazowy klucz mowy i ocenę AI; sekretów Łącznika i klucza Soniox strona nie zna.
  // Zapytania to „proste” POST z text/plain i hasłem w adresie, więc przeglądarka nie robi zapytania wstępnego (OPTIONS) i nie traci na nie czasu.
  const SERWER_WWW = 'https://laptop.tail886df3.ts.net:10000/przepytywanka';
  const WWW = { api: SERWER_WWW, token: '' };
  try {
    const h = new URLSearchParams(location.hash.replace(/^#/, ''));
    // Hasło zostaje w adresie: „Dodaj do ekranu początkowego” na iPhonie i iPadzie bierze adres strony, a ikona ma osobną pamięć od Safari.
    if (h.get('k')) localStorage.setItem('pz.token', h.get('k'));
    if (h.get('api')) localStorage.setItem('pz.api', h.get('api'));
    WWW.token = localStorage.getItem('pz.token') || '';
    L.kto = localStorage.getItem('pz.kto') || '';
    WWW.api = (localStorage.getItem('pz.api') || SERWER_WWW).replace(/\/$/, '');
  } catch { /* pamięć wyłączona: bez serwera */ }
  // Hasło rodziny (Jacek, 16.12.2026: „wszystkie te linki się gubią … centralne miejsce … z każdego urządzenia”): strona Nauka
  // (https://jackoludek.github.io/nauka/#r=<hasło>) podaje je dalej w linku, a inne strony Mai trzymają je w „hista.rodzina”.
  // Odszyfrowuje rodzina.bin (format HS1 jak w historii Mai: AES-256-GCM, klucz z PBKDF2, SHA-256, 200 000 rund), w którym leży
  // hasło Przepytywanki dla Mai, więc link ze strony Nauka działa bez osobnego linku #k=. Hasło zostaje w adresie, jak #k=.
  // W paczce są też okrzyki Jacka (mp3): L.klipy[nazwa] to adres blob: dla elementu Audio Zofii. Paczkę odszyfrowuje się zawsze, gdy jest
  // hasło rodziny, ale zapytania czekają na nią tylko wtedy, gdy nie ma jeszcze hasła serwera.
  L.klipy = {};
  const paczka = (async () => {
    if (most() || !window.crypto || !crypto.subtle) return null;
    let h = '';
    try {
      const r = new URLSearchParams(location.hash.replace(/^#/, '')).get('r');
      if (r && /^[A-Za-z0-9_-]{16,64}$/.test(r)) localStorage.setItem('hista.rodzina', r);
      h = localStorage.getItem('hista.rodzina') || '';
    } catch { return null; }
    if (!h) return null;
    try {
      const b = new Uint8Array(await (await fetch('rodzina.bin', { cache: 'no-cache' })).arrayBuffer());
      if (String.fromCharCode(b[0], b[1], b[2]) !== 'HS1') return;
      const baza = await crypto.subtle.importKey('raw', new TextEncoder().encode(h), 'PBKDF2', false, ['deriveKey']);
      const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b.slice(3, 19), iterations: 200000, hash: 'SHA-256' }, baza, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(19, 31) }, k, b.slice(31))));
    } catch { return null; /* złe hasło albo brak pliku: strona działa jak bez linku */ }
  })();
  // Klucz Google (zapas mowy po 402 od Soniox): w aplikacji z mostu, w przeglądarce z paczki rodziny.
  L.gemini = '';
  try { if (most() && most().kluczGoogle) L.gemini = String(most().kluczGoogle() || ''); } catch { }
  paczka.then((j) => {
    if (j && typeof j.gemini === 'string' && /^[A-Za-z0-9._~-]{20,400}$/.test(j.gemini)) L.gemini = j.gemini;
    if (!j || !j.klipy) return;
    for (const n of Object.keys(j.klipy)) {
      try { const s = atob(j.klipy[n]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); L.klipy[n] = URL.createObjectURL(new Blob([u], { type: 'audio/mpeg' })); } catch { }
    }
  });
  L.gotowe = WWW.token ? Promise.resolve() : paczka.then((j) => {
    if (j && typeof j.token === 'string' && /^[0-9a-f]{20,128}$/.test(j.token)) { WWW.token = j.token; try { localStorage.setItem('pz.token', j.token); } catch { } }
  });
  const trybWww = () => !most() && !!WWW.token;
  // Strona w sieci bez hasła (ktoś otworzył goły adres): mowy i oceny AI nie ma, zostaje ocena ze słów kluczowych.
  const bezDostepu = () => !most() && !WWW.token && !/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  L.trybWww = trybWww;
  /** Jedno zapytanie do serwera Przepytywanki; ścieżki Łącznika zamienia na jego trasy. */
  function doSerwera(sciezka, cialo, czasMs) {
    let trasa, tresc = '';
    if (sciezka === '/zyje') trasa = '/api/zyje';
    else if (sciezka === '/v1/stt/klucz') { trasa = '/api/klucz'; tresc = cialo || '{}'; }
    else if (sciezka === '/json/v1/messages') { trasa = '/api/ocena'; try { tresc = JSON.stringify({ tresc: JSON.parse(cialo).messages[0].content }); } catch { tresc = '{}'; } }
    else if (sciezka === '/api/postep') { trasa = '/api/postep'; tresc = cialo || ''; }
    else return Promise.resolve({ kod: 204, tresc: '' }); // /gotowa i /v1/stt/zuzycie dotyczą tylko Łącznika w telefonie
    const ac = new AbortController();
    const zegar = setTimeout(() => ac.abort(), czasMs);
    const adres = WWW.api + trasa + '?k=' + encodeURIComponent(WWW.token);
    return fetch(adres, { method: tresc ? 'POST' : 'GET', headers: tresc ? { 'content-type': 'text/plain;charset=UTF-8' } : {}, body: tresc || undefined, signal: ac.signal, cache: 'no-store' })
      .then((r) => r.text().then((x) => ({ kod: r.status, tresc: x })))
      .catch((e) => ({ kod: 0, tresc: String(e && e.message || e) }))
      .finally(() => clearTimeout(zegar));
  }

  /** Jedno zapytanie do jednego Łącznika. Wynik zawsze { kod, tresc }, bez wyjątków. */
  function raz(cel, sciezka, cialo, laczenieMs, czasMs) {
    if (cel === 'serwer') return L.blokuj.has('serwer') ? new Promise((r) => setTimeout(() => r({ kod: 0, tresc: 'zablokowany do próby' }), 1000)) : doSerwera(sciezka, cialo, czasMs);
    return new Promise((gotowe) => {
      const id = 'z' + (++nr);
      if (L.blokuj.has(cel)) { setTimeout(() => gotowe({ kod: 0, tresc: 'zablokowany do próby' }), laczenieMs); return; }
      if (most()) {
        const zegar = setTimeout(() => { czekajace.delete(id); gotowe({ kod: 0, tresc: 'za długo' }); }, czasMs + 500);
        czekajace.set(id, { gotowe, zegar });
        try { most().zapytaj(id, cel, sciezka, cialo || '', laczenieMs, czasMs); } catch (e) { czekajace.delete(id); clearTimeout(zegar); gotowe({ kod: 0, tresc: String(e) }); }
        return;
      }
      // Próby w przeglądarce: prosto do Łącznika na tym komputerze.
      const ac = new AbortController();
      const zegar = setTimeout(() => ac.abort(), czasMs);
      const naglowki = { 'x-api-key': localStorage.getItem('pz.sekret') || '', 'x-brama-app': 'przepytywanka', 'anthropic-version': '2023-06-01' };
      if (cialo) naglowki['content-type'] = 'application/json';
      fetch(ADRES[cel] + sciezka, { method: cialo ? 'POST' : 'GET', headers: naglowki, body: cialo || undefined, signal: ac.signal })
        .then((r) => r.text().then((t) => gotowe({ kod: r.status, tresc: t })))
        .catch((e) => gotowe({ kod: 0, tresc: String(e && e.message || e) }))
        .finally(() => clearTimeout(zegar));
    });
  }

  /** Najpierw laptop (gdy nie padł w ostatniej minucie), potem telefon. Na drugi idzie tylko błąd sieci albo 5xx. */
  async function zapytaj(sciezka, cialo, czasMs) {
    await L.gotowe;
    if (bezDostepu()) return { kod: 0, tresc: 'bez hasła', cel: '' };
    const laptopSpi = Date.now() - L.laptopPadlO < 60000;
    const kolej = trybWww() ? ['serwer'] : laptopSpi ? ['telefon', 'laptop'] : ['laptop', 'telefon'];
    let ost = { kod: 0, tresc: '' };
    for (const cel of kolej) {
      const r = await raz(cel, sciezka, cialo, cel === 'laptop' ? LACZENIE_LAPTOP_MS : 3000, czasMs);
      if (cel === 'laptop') L.laptopPadlO = r.kod === 0 ? Date.now() : 0;
      if (r.kod !== 0 && r.kod < 500) return Object.assign(r, { cel });
      ost = Object.assign(r, { cel });
    }
    return ost;
  }

  /** Czy laptop odpowiada (do wyboru drogi, zanim padnie pierwsze pytanie). Odpowiedź 200 albo 401 znaczy, że Łącznik żyje. */
  L.sprawdzLaptop = async function () {
    await L.gotowe;
    if (bezDostepu()) return false;
    if (trybWww()) {
      const s = await raz('serwer', '/zyje', '', 0, 6000);
      L.serwerOdpowiada = s.kod === 200;
      try { const k = JSON.parse(s.tresc).kto; if (k) { L.kto = String(k); localStorage.setItem('pz.kto', L.kto); } } catch { /* bez imienia */ }
      return L.serwerOdpowiada;
    }
    const r = await raz('laptop', '/zyje', '', LACZENIE_LAPTOP_MS, 2500);
    L.laptopPadlO = r.kod === 0 ? Date.now() : 0;
    // Laptop śpi: Łącznik w telefonie dostaje znak życia, żeby pierwsza ocena nie czekała na jego rozruch (raz trwała 17 s).
    if (r.kod === 0) raz('telefon', '/gotowa', '', 3000, 5000);
    L.wyslijZuzycie();
    return r.kod !== 0;
  };

  // ---------- Minuty mowy z głównego klucza ----------
  // Sesja na głównym kluczu Soniox omija Łącznik, więc jej sekundy idą do kolejki w pamięci strony i stamtąd do Łącznika
  // (POST /v1/stt/zuzycie), od razu albo przy następnym połączeniu. Odpowiedź 2xx i 4xx zdejmuje wpis, błąd sieci i 5xx go zostawia.
  const KOLEJKA = 'pz.zuzycie';
  const czytajKolejke = () => { try { const k = JSON.parse(localStorage.getItem(KOLEJKA) || '[]'); return Array.isArray(k) ? k : []; } catch { return []; } };
  const zapiszKolejke = (k) => { try { localStorage.setItem(KOLEJKA, JSON.stringify(k.slice(-200))); } catch { /* pełna pamięć */ } };
  let wysyla = false;
  L.wyslijZuzycie = async function () {
    if (wysyla) return;
    wysyla = true;
    try {
      for (let k = czytajKolejke(); k.length; k = czytajKolejke()) {
        const w = k[0];
        const r = await zapytaj('/v1/stt/zuzycie', JSON.stringify({ silnik: 'soniox', sekundy: w.sekundy }), 8000);
        if (r.kod === 0 || r.kod >= 500) break;
        zapiszKolejke(czytajKolejke().slice(1));
      }
    } finally { wysyla = false; }
  };
  L.zglosMowe = function (sekundy) {
    if (!(sekundy > 0)) return;
    zapiszKolejke([...czytajKolejke(), { t: Date.now(), sekundy: Math.min(18000, Math.round(sekundy)) }]);
    L.wyslijZuzycie();
  };

  // ---------- Wspólny postęp Mai (postep.js) ----------
  // Plik postępu leży na serwerze Przepytywanki na laptopie (kod\serwer, /api/postep), ten sam dla strony i aplikacji. W przeglądarce idzie
  // z hasłem z linku; w aplikacji przez most Javy (cel „serwer”: Tailscale Funnel z hasłem z budowy, bez sekretu Łącznika). cialo puste = GET.
  L.postep = async function (cialo) {
    await L.gotowe;
    const czas = 30000;
    if (most()) {
      return new Promise((gotowe) => {
        const id = 'p' + (++nr);
        const zegar = setTimeout(() => { czekajace.delete(id); gotowe({ kod: 0, tresc: 'za długo' }); }, czas + 500);
        czekajace.set(id, { gotowe, zegar });
        try { most().zapytaj(id, 'serwer', '/api/postep', cialo || '', 4000, czas); } catch (e) { czekajace.delete(id); clearTimeout(zegar); gotowe({ kod: 0, tresc: String(e) }); }
      });
    }
    if (!trybWww()) return { kod: 0, tresc: 'bez serwera' };
    return doSerwera('/api/postep', cialo, czas);
  };
  // ---------- Klucz do mowy (Soniox) ----------
  // Klucz czeka na użycie 5 minut (Łącznik: 10–600 s), więc w tle wystarczy nowy co 4 minuty. Strona uznaje go za świeży o 30 s krócej.
  const KLUCZ_SEKUNDY = 300;
  /** Krótki klucz Soniox na jedno nagranie: { klucz, adres, model, waznyDo } albo { blad }. */
  L.kluczMowy = async function () {
    // Wspólny przełącznik silnika (Mowa i Lektor, 18.12.2026): strona mówi, że zna Soniox i Google (mowa-silnik.js), i podaje urządzenie z linku.
    let urz = ''; try { urz = localStorage.getItem('hista.urzadzenie') || ''; } catch { }
    const r = await zapytaj('/v1/stt/klucz', JSON.stringify({ sekundy: KLUCZ_SEKUNDY, jednorazowy: true, maxSesjaSekundy: 300, umiem: ['soniox', 'google'], ...(/^[a-z0-9_-]{1,32}$/.test(urz) ? { urzadzenie: urz } : {}) }), 8000);
    let j = null;
    try { j = JSON.parse(r.tresc); } catch { j = null; }
    // Google od Łącznika: klucz tymczasowy (auth_tokens/…), z którym mowa-silnik.js łączy się z Gemini Live.
    if (r.kod === 200 && j && j.silnik === 'google' && typeof j.api_key === 'string') {
      return { klucz: '', google: true, kluczG: j.api_key, adres: '', model: 'stt-rt-v5', kiedy: Date.now(), waznyDo: Date.now() + (KLUCZ_SEKUNDY - 30) * 1000, cel: r.cel, skad: 'google z Łącznika' };
    }
    if (r.kod === 200 && j && typeof j.api_key === 'string' && /^wss:\/\//.test(String(j.adres || 'wss://'))) {
      return { klucz: j.api_key, adres: j.adres || 'wss://stt-rt.soniox.com/transcribe-websocket', model: (j.konfiguracja && j.konfiguracja.model) || 'stt-rt-v5', kiedy: Date.now(), waznyDo: Date.now() + (KLUCZ_SEKUNDY - 30) * 1000, cel: r.cel };
    }
    if (bezDostepu()) return { blad: 'Mikrofon działa z linkiem od Jacka. Poproś go o link albo wpisz odpowiedź.' };
    if (trybWww() && r.kod === 0) return { blad: 'Mikrofon stoi, bo komputer w domu nie odpowiada. Wpisz odpowiedź albo spróbuj za chwilę.', bezSieci: true };
    if (trybWww() && r.kod === 401) return { blad: 'Ten link nie ma już dostępu. Poproś Jacka o nowy.' };
    if (r.kod === 0) return { blad: 'Mowa stoi: Łącznik z AI nie odpowiada ani na laptopie, ani w telefonie.' };
    const m = j && j.error && j.error.message;
    if (r.kod === 402) return { blad: 'Mowa stoi: skończył się limit rozpoznawania mowy.' };
    return { blad: m ? 'Mowa stoi: ' + m : `Mowa stoi: Łącznik z AI odpowiedział błędem ${r.kod}.` };
  };

  // ---------- Ocena AI ----------
  // Zasady oceny leżą w ocena-system.txt: ten sam plik wkleja serwer dla przeglądarki (kod\serwer, include_str!), więc ocena jest wszędzie ta sama.
  let SYSTEM = '';
  const systemGotowy = fetch('ocena-system.txt').then((r) => (r.ok ? r.text() : '')).then((x) => { SYSTEM = String(x || '').trim(); }).catch(() => {});

  function trescPytania(p, odp) {
    const klucze = (p.klucze || []).map((g) => g[0]).join('; ');
    return `Temat: ${p.temat}\nPytanie: ${p.pytanie}\nWzorzec: ${p.odpowiedz}\nSłowa kluczowe (początki słów): ${klucze}\nOdpowiedź Mai: ${odp}`;
  }

  /** Ocena AI: { gwiazdki, uwaga, zrodlo: 'ai' } albo { blad }. */
  async function ocenAi(p, odp) {
    await systemGotowy;
    if (!SYSTEM) return { blad: 'Brak zasad oceny.' };
    const cialo = JSON.stringify({ model: 'sonnet', max_tokens: 160, system: SYSTEM, messages: [{ role: 'user', content: trescPytania(p, odp) }], output_config: { effort: 'low' } });
    const r = await zapytaj('/json/v1/messages', cialo, 20000);
    if (r.kod !== 200) return { blad: r.kod ? `AI odpowiedziało błędem ${r.kod}.` : 'AI nie odpowiada.' };
    try {
      const j = JSON.parse(r.tresc);
      let t = j && j.content && j.content[0] && j.content[0].text;
      if (typeof t !== 'string') t = r.tresc;
      const a = t.indexOf('{'), b = t.lastIndexOf('}');
      const o = JSON.parse(t.slice(a, b + 1));
      const gw = Math.round(Number(o.gwiazdki));
      if (!(gw >= 1 && gw <= 7)) throw new Error('gwiazdki');
      return { gwiazdki: gw, uwaga: String(o.brakowalo || '').trim().slice(0, 220), zrodlo: 'ai', cel: r.cel };
    } catch {
      return { blad: 'AI odpowiedziało nie na temat.' };
    }
  }

  // Ta sama odpowiedź oceniana raz: zapytanie wysłane w trakcie mówienia (po pauzie) czeka, aż odpowiedź się skończy.
  const pamiec = new Map();
  /** Ocena AI z pamięcią: ten sam tekst tego samego pytania nie idzie drugi raz. */
  function ocenAiRaz(p, odp) {
    const k = p.id + '|' + zloz(odp);
    if (!pamiec.has(k)) {
      const obietnica = ocenAi(p, odp).then((w) => { if (w.blad) pamiec.delete(k); return w; });
      pamiec.set(k, obietnica);
      if (pamiec.size > 60) pamiec.delete(pamiec.keys().next().value);
    }
    return pamiec.get(k);
  }

  window.Ocena = { zloz, trafienia, zKluczy, ocenAi: ocenAiRaz, trescPytania, get SYSTEM() { return SYSTEM; } };
})();