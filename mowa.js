// Mowa: mikrofon telefonu prosto do Soniox na żywo (WebSocket), jak w Kiro Android, ale surowym dźwiękiem PCM 16 kHz zamiast MediaRecorder:
// próbki są pod ręką, więc cyfrowa cisza (same zera, przy których Soniox milknie) dostaje szum ±1, a poziom głosu liczy się z tych samych próbek.
// Mikrofon nie czeka na laptopa (reguła mowa-na-telefonie-bez-laptopa, Jacek 15.12.2026): jednorazowy klucz Soniox z Łącznika z AI strona bierze
// w tle (przy starcie, przy fiszce, po powrocie aplikacji i przed jego wygaśnięciem), a gdy w chwili stuknięcia świeżego nie ma, łączy się od razu
// głównym kluczem Soniox z aplikacji (zapas). Minuty z zapasu idą do Łącznika później, z kolejki (Lacznik.zglosMowe).
// Nagranie zaczyna się w chwili stuknięcia: zanim połączenie się otworzy, kawałki czekają w kolejce i nic nie ginie.
// Koniec: słowo „odbiór” (albo „bez odbioru”), stuknięcie albo cisza po mowie (suwak 2–20 s, domyślnie 6 s; zasada 28).
(function () {
  'use strict';
  const START_MS = 20000;      // bez głosu po połączeniu: koniec po 20 s
  const BEZ_LACZA_MS = 60000;  // bez połączenia: nagranie czeka najwyżej minutę
  const ODSWIEZ_MS = 240000;   // klucz z Łącznika jest ważny 300 s: nowy w tle po 4 minutach
  const ODSWIEZ_BEZ_RUCHU = 3; // bez nowej fiszki najwyżej 3 odświeżenia (ok. 12 min), potem stuknięcie bierze zapas
  const STRUMIEN_MS = 30000;   // mikrofon zostaje otwarty 30 s po odpowiedzi: następne pytanie rusza bez czekania
  const SLOWA_KONCA = ['bez odbioru', 'odbior'];

  const workletUrl = 'pcm-worklet.js';

  const M = { slucha: false, nr: 0, opcje: null, ws: null, kolejka: [], ac: null, wezel: null, zrodlo: null, baza: '', gotowe: '', tym: '',
    start: 0, polaczoneOd: 0, ostatnio: 0, glos: false, zegar: 0, proby: 0, info: '', klucz: null, kluczPobiera: null, strumien: null, gasnie: 0,
    odswiez: 0, odswiezen: 0, wsGlowny: false, sekGlowny: 0, pomiar: null };

  const zloz = (t) => window.Ocena.zloz(t);
  const tekstTeraz = () => (M.baza + ' ' + M.gotowe + M.tym).replace(/\s+/g, ' ').trim();

  /** Tekst bez słowa kończącego na samym końcu albo null, gdy tekst nie kończy się „odbiór” ani „bez odbioru”. */
  function bezSlowaKonca(t) {
    const slowa = [...String(t || '').matchAll(/[^\s]+/g)];
    for (const fraza of SLOWA_KONCA) {
      const n = fraza.split(' ').length;
      if (slowa.length < n) continue;
      const ogon = slowa.slice(-n);
      if (zloz(ogon.map((m) => m[0]).join(' ')) !== fraza) continue;
      return String(t).slice(0, ogon[0].index).replace(/[\s,;:—–-]+$/u, '');
    }
    return null;
  }

  const swiezy = (k) => !!(k && Date.now() < k.waznyDo);
  /** Klucz z Łącznika w tle (laptop, a gdy milczy, Łącznik w telefonie). Nikt na niego nie czeka w chwili stuknięcia. */
  function pobierz() {
    if (swiezy(M.klucz)) return Promise.resolve(M.klucz);
    if (!M.kluczPobiera) {
      M.kluczPobiera = window.Lacznik.kluczMowy().then((k) => { M.kluczPobiera = null; if (!k.blad) { M.klucz = k; zaplanuj(); } return k; });
    }
    return M.kluczPobiera;
  }
  /** Nowy klucz przed wygaśnięciem starego, póki aplikacja jest na wierzchu i ktoś przepytuje (limit bez nowej fiszki). */
  function zaplanuj() {
    clearTimeout(M.odswiez);
    M.odswiez = setTimeout(() => {
      if (document.hidden || M.odswiezen >= ODSWIEZ_BEZ_RUCHU) return;
      M.odswiezen++;
      M.klucz = null;
      pobierz();
    }, ODSWIEZ_MS);
  }
  /** Przy starcie, przy każdej fiszce i po powrocie aplikacji: klucz zawczasu, licznik odświeżeń od nowa. */
  function przygotuj() {
    M.odswiezen = 0;
    if (swiezy(M.klucz)) zaplanuj();
    return pobierz();
  }
  /** Główny klucz Soniox z aplikacji (zapas bez laptopa); w przeglądarce na komputerze z localStorage „pz.sonioxZapas”. */
  function zapas() {
    let k = '';
    try { k = (window.PrzepytywankaAndroid && PrzepytywankaAndroid.kluczZapasowy && PrzepytywankaAndroid.kluczZapasowy()) || localStorage.getItem('pz.sonioxZapas') || ''; } catch { k = ''; }
    return /^[A-Za-z0-9._~-]{20,400}$/.test(k) ? { klucz: k, adres: 'wss://stt-rt.soniox.com/transcribe-websocket', model: M.model || 'stt-rt-v5', glowny: true, skad: 'zapas' } : null;
  }
  /**
   * Klucz w chwili stuknięcia albo po zerwaniu, bez czekania: świeży z Łącznika, a bez niego główny z aplikacji. Czeka się tylko wtedy,
   * gdy aplikacja nie ma głównego klucza (przeglądarka na komputerze). Zużyty klucz od razu ma następcę w tle.
   */
  function wezKlucz() {
    const k = M.klucz;
    M.klucz = null;
    if (swiezy(k)) { M.model = k.model; setTimeout(pobierz, 0); return Promise.resolve(Object.assign({}, k, { skad: 'zawczasu' })); }
    const z = zapas();
    setTimeout(pobierz, 0);
    if (z) return Promise.resolve(z);
    return pobierz().then((x) => { if (M.klucz === x) M.klucz = null; return Object.assign({}, x, { skad: 'czekam' }); });
  }

  // Jeden kontekst dźwięku na całą stronę: Safari na iPhonie i iPadzie wpuszcza dźwięk tylko z kontekstu odblokowanego stuknięciem,
  // a mikrofon po pytaniu Zofii rusza sam, już bez stuknięcia. Między odpowiedziami kontekst śpi (suspend), więc nie zjada baterii.
  function kontekst() {
    if (M.acStaly && M.acStaly.state !== 'closed') return M.acStaly;
    const AC = window.AudioContext || window.webkitAudioContext;
    // Safari na iPhonie i iPadzie nie łączy mikrofonu (48 kHz) z kontekstem 16 kHz, więc tam zostaje częstotliwość systemu;
    // Soniox dostaje ją w konfiguracji (sample_rate), a próbki są te same.
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    try { M.acStaly = ios ? new AC() : new AC({ sampleRate: 16000 }); } catch { M.acStaly = new AC(); }
    M.workletW = null;
    return M.acStaly;
  }
  function odblokuj() {
    try { const ac = kontekst(); if (ac.state === 'suspended') ac.resume(); if (!M.slucha) setTimeout(() => { if (!M.slucha && ac.state === 'running') ac.suspend(); }, 1500); } catch { /* bez dźwięku */ }
    document.removeEventListener('touchend', odblokuj, true);
    document.removeEventListener('click', odblokuj, true);
  }
  document.addEventListener('touchend', odblokuj, true);
  document.addEventListener('click', odblokuj, true);

  async function mikrofon() {
    clearTimeout(M.gasnie);
    if (M.strumien && M.strumien.getAudioTracks().some((t) => t.readyState === 'live')) return M.strumien;
    // Próby (proba-telefon.ps1): nagranie zamiast mikrofonu. W zwykłej pracy tego nie ma.
    if (window.__pzZrodloProby) return (M.strumien = await window.__pzZrodloProby());
    M.strumien = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    return M.strumien;
  }
  function zgasMikrofon(odRazu) {
    clearTimeout(M.gasnie);
    const zgas = () => { if (M.slucha) return; if (M.strumien) M.strumien.getTracks().forEach((t) => t.stop()); M.strumien = null; };
    if (odRazu) zgas(); else M.gasnie = setTimeout(zgas, STRUMIEN_MS);
  }

  function info(t) {
    if (t === M.info) return;
    M.info = t;
    if (M.opcje && M.opcje.naInfo) M.opcje.naInfo(t);
  }

  /**
   * Słuchanie odpowiedzi. opcje: terminy (podpowiedzi dla Soniox), cisza (s), naTekst(tekst), naPauze(tekstPewny), naInfo(zdanie),
   * naKoniec(tekst, powod) od razu przy końcu, naOstateczny(tekst) po domknięciu strumienia, naBlad(zdanie).
   */
  async function start(opcje) {
    if (M.slucha) return;
    const nr = ++M.nr;
    Object.assign(M, { slucha: true, opcje, baza: opcje.baza || '', gotowe: '', tym: '', kolejka: [], start: Date.now(), polaczoneOd: 0, ostatnio: Date.now(), glos: false, proby: 0, info: '', wsGlowny: false, sekGlowny: 0 });
    // Pomiar (ms od stuknięcia): klucz w ręku, połączenie otwarte, pierwsze słowo na ekranie; skąd klucz: zawczasu, zapas albo czekam.
    M.pomiar = { start: Date.now(), klucz: null, skad: '', otwarte: null, pierwszy: null };
    const kluczO = wezKlucz();
    // Kontekst dźwięku od razu, w samym stuknięciu: jego częstotliwość idzie w konfiguracji Soniox, więc połączenie rusza równolegle z mikrofonem
    // (włączenie mikrofonu i modułu dźwięku to na laptopie ok. 160 ms). Nagranie i tak czeka w kolejce, aż połączenie się otworzy.
    let ac;
    try {
      ac = kontekst();
      if (ac.state !== 'running') ac.resume();
      M.ac = ac;
    } catch {
      return koniecZBledem('Mikrofon się nie włączył. Spróbuj jeszcze raz.');
    }
    clearInterval(M.zegar);
    M.zegar = setInterval(pilnuj, 250);
    polacz(nr, kluczO);
    let strumien;
    try {
      strumien = await mikrofon();
    } catch (e) {
      if (nr !== M.nr) return;
      return koniecZBledem(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'Bez zgody na mikrofon nie da się słuchać. Włącz ją w ustawieniach aplikacji.' : 'Mikrofon się nie włączył. Spróbuj jeszcze raz.');
    }
    if (nr !== M.nr) return;
    try {
      if (M.workletW !== ac) { await ac.audioWorklet.addModule(workletUrl); M.workletW = ac; }
      if (nr !== M.nr) return;
      const zrodlo = ac.createMediaStreamSource(strumien);
      const wezel = new AudioWorkletNode(ac, 'pz-pcm');
      wezel.port.onmessage = (e) => naProbki(nr, e.data);
      zrodlo.connect(wezel);
      Object.assign(M, { zrodlo, wezel });
      if (ac.state === 'suspended') ac.resume();
    } catch {
      return koniecZBledem('Mikrofon się nie włączył. Spróbuj jeszcze raz.');
    }
  }

  function naProbki(nr, d) {
    if (nr !== M.nr || !M.slucha) return;
    if (d.szczyt > 1500) { M.ostatnio = Date.now(); M.glos = true; }
    const ws = M.ws;
    if (ws && ws.readyState === 1) { ws.send(d.pcm); if (M.wsGlowny) M.sekGlowny += d.pcm.byteLength / 2 / (M.ac ? M.ac.sampleRate : 16000); }
    else { M.kolejka.push(d.pcm); if (M.kolejka.length > 600) M.kolejka.shift(); }
  }

  // Wybór silnika jak na stronach Mai (Gegra, Matma): jawny historia-mai/mowa.json od Łącznika z AI ({ wspolny, urzadzenia, niedostepne }), zapamiętany.
  // Google od razu, gdy tak stoi wybór albo Soniox jest niedostępny; inaczej Soniox, a po jego 402 moduł mowa-silnik.js przechodzi na Google po cichu.
  const MOWA_JSON = 'https://jackoludek.github.io/historia-mai/mowa.json';
  let mowaCzytana = 0;
  function czytajWybor() {
    if (Date.now() - mowaCzytana < 60000) return;
    mowaCzytana = Date.now();
    fetch(MOWA_JSON + '?v=' + Date.now(), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j && typeof j === 'object') localStorage.setItem('hista.mowa', JSON.stringify(j)); }).catch(() => {});
  }
  function naGoogle() {
    let j = {};
    try { j = JSON.parse(localStorage.getItem('hista.mowa') || '{}') || {}; } catch { j = {}; }
    const nie = j.niedostepne || {};
    let u = ''; try { u = localStorage.getItem('hista.urzadzenie') || ''; } catch { }
    const w = u && j.urzadzenia && j.urzadzenia[u];
    const s = (w && typeof w === 'object' ? w.silnik : w) || j.wspolny || 'soniox';
    return !!nie.soniox || (s === 'google' && !nie.google) || (window.MowaSilnik && MowaSilnik.sonioxStoi());
  }
  czytajWybor();
  async function polacz(nr, kluczO) {
    czytajWybor();
    const g = (window.Lacznik && Lacznik.gemini) || '';
    // Z kluczem Google i wyborem Google nie czekamy na klucz Soniox: od razu Google.
    const k = g && window.MowaSilnik && naGoogle() ? { klucz: '', adres: '', model: 'stt-rt-v5', google: true, skad: 'google' } : await (kluczO || wezKlucz());
    if (nr !== M.nr || !M.slucha) return;
    if (M.pomiar && M.pomiar.klucz == null) { M.pomiar.klucz = Date.now() - M.pomiar.start; M.pomiar.skad = k.skad || ''; }
    if (k.blad && g && window.MowaSilnik) { k.blad = ''; k.google = true; k.klucz = ''; k.model = 'stt-rt-v5'; }
    // Klucz Google od Łącznika (wybór w Mowie i Lektorze) ma pierwszeństwo przed kluczem głównym z aplikacji.
    const gg = (k.google && k.kluczG) || g;
    if (k.blad) {
      if (++M.proby <= 2) { info('Łączę się jeszcze raz…'); setTimeout(() => polacz(nr), 1500); return; }
      return koniecZBledem(k.blad);
    }
    const wProtokole = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(k.klucz);
    let ws;
    try {
      if (window.MowaSilnik && gg) ws = MowaSilnik.otworz({ adres: k.adres || undefined, protokoly: wProtokole && k.klucz ? ['soniox-api-key', k.klucz] : null, google: gg, bezSoniox: !!k.google });
      else ws = wProtokole ? new WebSocket(k.adres, ['soniox-api-key', k.klucz]) : new WebSocket(k.adres);
    } catch { return ponow(nr); }
    ws.binaryType = 'arraybuffer';
    M.ws = ws;
    M.wsGlowny = !!k.glowny && !k.google;
    let otwarte = false;
    ws.onopen = () => {
      if (nr !== M.nr || M.ws !== ws) { ws.close(); return; }
      otwarte = true;
      if (!M.polaczoneOd) M.polaczoneOd = Date.now();
      if (M.pomiar && M.pomiar.otwarte == null) M.pomiar.otwarte = Date.now() - M.pomiar.start;
      // Pierwsze połączenie po zapasie: jego sekundy liczy się od razu, a kolejka (nagranie sprzed połączenia) idzie zaraz za konfiguracją.
      if (M.wsGlowny) M.sekGlowny += M.kolejka.reduce((s, x) => s + x.byteLength, 0) / 2 / (M.ac ? M.ac.sampleRate : 16000);
      const terminy = [...new Set([...(M.opcje.terminy || []), 'odbiór', 'bez odbioru'])].slice(0, 150);
      const konf = { model: k.model, audio_format: 'pcm_s16le', sample_rate: M.ac ? M.ac.sampleRate : 16000, num_channels: 1, language_hints: ['pl'], enable_endpoint_detection: true, context: { terms: terminy } };
      if (!wProtokole) konf.api_key = k.klucz;
      ws.send(JSON.stringify(konf));
      for (const x of M.kolejka.splice(0)) ws.send(x);
      if (M.info === 'Łączę się jeszcze raz…') info('');
    };
    ws.onmessage = (e) => { if (nr === M.nr && M.ws === ws) wiadomosc(e.data); };
    ws.onclose = () => {
      if (nr !== M.nr || M.ws !== ws || !M.slucha) return;
      // Zerwane w trakcie: to, co już słychać, zostaje, a nowe połączenie idzie po cichu (nowy klucz).
      M.baza = tekstTeraz(); M.gotowe = ''; M.tym = ''; M.ws = null;
      if (++M.proby > 3) return koniecZBledem(otwarte ? 'Połączenie z rozpoznawaniem mowy się urywa. Tekst zostaje.' : 'Mowa stoi: rozpoznawanie mowy nie przyjęło połączenia.');
      ponow(nr);
    };
  }
  function ponow(nr) {
    if (nr !== M.nr || !M.slucha) return;
    info('Łączę się jeszcze raz…');
    setTimeout(() => polacz(nr), 800);
  }

  function wiadomosc(dane) {
    let d;
    try { d = JSON.parse(dane); } catch { return; }
    if (d.error_code) {
      const kod = Number(d.error_code);
      if (kod === 402) return koniecZBledem('Mowa stoi: konto rozpoznawania mowy nie ma środków.');
      if (kod === 400 || kod === 401) return koniecZBledem('Mowa stoi: rozpoznawanie mowy nie przyjęło połączenia.');
      return; // inne: Soniox zamyka połączenie, a onclose łączy od nowa
    }
    let tym = '', slowa = false, koniecWyp = false;
    for (const t of d.tokens || []) {
      const x = String((t && t.text) || '');
      if (x === '<end>') koniecWyp = true;
      if (!x || /^<\w+>$/.test(x)) continue;
      slowa = true;
      if (t.is_final) M.gotowe += x; else tym += x;
    }
    M.tym = tym;
    if (slowa) { M.glos = true; M.ostatnio = Date.now(); }
    const caly = tekstTeraz();
    const pewny = (M.baza + ' ' + M.gotowe).replace(/\s+/g, ' ').trim();
    const bez = (koniecWyp || !tym.trim()) ? bezSlowaKonca(pewny) : null;
    if (bez !== null && pewny) {
      M.baza = bez; M.gotowe = ''; M.tym = '';
      if (M.opcje.naTekst) M.opcje.naTekst(bez);
      return stop('slowo');
    }
    if (caly && M.pomiar && M.pomiar.pierwszy == null) M.pomiar.pierwszy = Date.now() - M.pomiar.start;
    if (M.opcje.naTekst) M.opcje.naTekst(caly);
    if (koniecWyp && M.opcje.naPauze && pewny) M.opcje.naPauze(pewny);
  }

  function pilnuj() {
    if (!M.slucha) return;
    const t = Date.now();
    if (!M.polaczoneOd) {
      M.ostatnio = t;
      if (t - M.start > BEZ_LACZA_MS) return koniecZBledem('Mowa stoi: brak połączenia z rozpoznawaniem mowy. Tekst zostaje.');
      if (t - M.start > 6000) info('Łącze odpowiada wolno. Mów dalej, słowa dojdą.');
      return;
    }
    if (!M.glos) {
      if (t - M.polaczoneOd > START_MS) return stop('nic', 'Nic nie słyszę, więc wyłączyłem mikrofon.');
      if (t - M.polaczoneOd > 8000) info('Nic nie słyszę. Mów albo stuknij mikrofon.');
      return;
    }
    const lim = Math.max(2, Math.min(20, M.opcje.cisza || 6)) * 1000;
    const zostalo = lim - (t - M.ostatnio);
    if (zostalo <= 0) return stop('cisza');
    if (zostalo <= Math.min(5000, lim / 2)) info(`Cisza · kończę za ${Math.ceil(zostalo / 1000)} s`);
    else info('');
  }

  function sprzatnij() {
    clearInterval(M.zegar);
    // Sekundy z głównego klucza: Łącznik z AI ich nie widział, więc dostaje je z kolejki (od razu albo gdy laptop wstanie).
    if (M.sekGlowny > 0.5 && window.Lacznik && Lacznik.zglosMowe) Lacznik.zglosMowe(Math.round(M.sekGlowny));
    M.sekGlowny = 0;
    try { if (M.zrodlo) M.zrodlo.disconnect(); } catch { /* już odłączone */ }
    try { if (M.wezel) M.wezel.port.onmessage = null; } catch { /* nic */ }
    try { if (M.ac && M.ac.state === 'running') M.ac.suspend(); } catch { /* już śpi */ }
    Object.assign(M, { ac: null, zrodlo: null, wezel: null, kolejka: [] });
  }

  function koniecZBledem(zdanie) {
    const o = M.opcje;
    if (!M.slucha) return;
    M.slucha = false; M.nr++;
    const ws = M.ws; M.ws = null;
    try { if (ws) ws.close(); } catch { /* nic */ }
    sprzatnij();
    zgasMikrofon(false);
    if (o && o.naBlad) o.naBlad(zdanie, tekstTeraz());
  }

  /**
   * Koniec odpowiedzi po dobremu: dźwięk przestaje iść, pusta ramka tekstowa domyka strumień, Soniox oddaje ogon i „finished” (ok. 0,25 s).
   * naKoniec dostaje tekst od razu (ocena rusza bez czekania), a naOstateczny pełny tekst po domknięciu, najpóźniej po 1,5 s.
   */
  function stop(powod, zdanie) {
    if (!M.slucha) return;
    const o = M.opcje;
    M.slucha = false;
    M.nr++;
    const ws = M.ws; M.ws = null;
    sprzatnij();
    zgasMikrofon(false);
    info('');
    const teraz = tekstTeraz();
    if (o.naKoniec) o.naKoniec(teraz, powod, zdanie);
    if (!ws || ws.readyState !== 1) { try { if (ws) ws.close(); } catch { /* nic */ } if (o.naOstateczny) o.naOstateczny(teraz); return; }
    const K = { gotowe: M.gotowe, tym: M.tym, baza: M.baza, po: false };
    const domknij = () => {
      if (K.po) return;
      K.po = true;
      clearTimeout(K.zegar);
      try { ws.close(); } catch { /* nic */ }
      let t = (K.baza + ' ' + K.gotowe + K.tym).replace(/\s+/g, ' ').trim();
      const bez = bezSlowaKonca(t);
      if (bez !== null) t = bez;
      if (o.naOstateczny) o.naOstateczny(t);
    };
    ws.onmessage = (e) => {
      let d;
      try { d = JSON.parse(e.data); } catch { return; }
      if (d.error_code) return domknij();
      let tym = '';
      for (const t of d.tokens || []) {
        const x = String((t && t.text) || '');
        if (!x || /^<\w+>$/.test(x)) continue;
        if (t.is_final) K.gotowe += x; else tym += x;
      }
      K.tym = tym;
      if (d.finished) domknij();
    };
    ws.onclose = domknij;
    try { ws.send(''); } catch { domknij(); }
    K.zegar = setTimeout(domknij, 1500);
  }

  /** Aplikacja w tle: słuchanie kończy się (tekst zostaje), a mikrofon gaśnie od razu. */
  /** Gasi mikrofon od razu, gdy nikt nie mówi: na iPhonie otwarty mikrofon ścisza głos Zofii i kieruje go do słuchawki rozmów. */
  function zgas() { if (!M.slucha) zgasMikrofon(true); }
  function wTle() {
    if (M.slucha) stop('tlo');
    zgasMikrofon(true);
    clearTimeout(M.odswiez);
  }
  /** Do prób: zapomina klucz z Łącznika, więc następne stuknięcie bierze zapas. */
  function zapomnij() { clearTimeout(M.odswiez); M.klucz = null; }

  const dostepna = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.WebSocket && window.AudioWorkletNode);
  window.Mowa = { start, stop: (p) => stop(p || 'przycisk'), przygotuj, wTle, zgas, zapomnij, dostepna, bezSlowaKonca, get slucha() { return M.slucha; }, get pomiar() { return M.pomiar; }, get maKlucz() { return swiezy(M.klucz); } };
})();