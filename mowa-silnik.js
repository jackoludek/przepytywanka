// Mowa przez Soniox, a gdy Soniox stoi (402: koniec środków), przez Google (Gemini Live, gemini-transcribe-live-1). Dla strony to zwykłe połączenie
// z Soniox: ta sama konfiguracja (pierwsza ramka tekstowa), te same ramki PCM 16 bit, te same wiadomości z tokenami, pusta ramka domyka, na końcu „finished”.
// Jacek, 17.12.2026: „przełącz model rozpoznawania mowy … na Google, bo nie mamy na razie Soniox”. Wspólny plik: wzór w Gegra Mai\kod\wspolne,
// kopie w schemacie historii Mai, w Matmie Mai (strona lekcji) i w Przepytywance. Zmieniasz wzór i kopiujesz do wszystkich.
// Google jak w Kiro Android (interfejs/app.js, „Drugi silnik mowy: Google”) i w Dyktowaniu (dyk-silnik, google.rs): pełniejszy podgląd zamiast uboższego
// pewnego odcinka, styk odcinków bez powtórzonych słów, nowe połączenie, gdy przy mowie 6 s nie ma tekstu, po 9 minutach i po goAway.
// Po odmowie Soniox strona przez godzinę łączy się od razu z Google (znak w localStorage „mowa.soniox402”), potem znowu próbuje Soniox.
//   const ws = MowaSilnik.otworz({ adres, protokoly, google: '<klucz główny Google>' });  // jak new WebSocket(adres, protokoly)
(function () {
  'use strict';
  const ADRES_SONIOX = 'wss://stt-rt.soniox.com/transcribe-websocket';
  const ADRES_G = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.';
  const MODEL_G = 'models/gemini-transcribe-live-1';
  const ZNAK = 'mowa.soniox402', PRZERWA_MS = 3600000;
  const CZUJKA_MS = 6000, SESJA_MS = 9 * 60000, KONIEC_MS = 2000, PAMIEC_MS = 8000;
  const dobryG = (k) => typeof k === 'string' && /^[A-Za-z0-9._\/~-]{20,400}$/.test(k);
  function sonioxStoi() { try { return Date.now() - Number(localStorage.getItem(ZNAK) || 0) < PRZERWA_MS; } catch { return false; } }
  function znak() { try { localStorage.setItem(ZNAK, String(Date.now())); } catch { /* bez pamięci */ } }
  function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  // ---------- Składanie tekstu Google (jak rozbierzG w Kiro Android) ----------
  const zloz = (t) => String(t || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const slowa = (t) => zloz(t).split(' ').filter(Boolean);
  function podobne(a, b) { if (a === b) return true; let w = 0; while (w < a.length && a[w] === b[w]) w++; return a.length >= 3 && b.length >= 3 && w >= 3 && Math.abs(a.length - b.length) <= 3; }
  function pelniejszy(pewny, podglad) {
    const a = slowa(pewny), b = slowa(podglad); let j = 0, wsp = 0;
    for (const w of a) { const k = b.findIndex((x, i) => i >= j && podobne(w, x)); if (k >= 0) { j = k + 1; wsp++; } }
    return b.length > a.length && (wsp * 4 >= a.length * 3 || (b.length >= a.length + 3 && wsp * 2 >= a.length));
  }
  function bezPowtorki(ogon, tekst) {
    const t = String(tekst || '').trim(); if (!ogon || !t) return t;
    const o = slowa(ogon), kaw = [...t.matchAll(/\S+/g)], z = kaw.map((m) => zloz(m[0]));
    for (let k = Math.min(o.length, kaw.length); k >= 1; k--) {
      let ok = true; for (let i = 0; i < k && ok; i++) ok = podobne(z[i], o[o.length - k + i]);
      if (!ok) continue; if (k === kaw.length) return '';
      const zn = /[.!?…]+$/.exec(kaw[k - 1][0]); return (zn ? zn[0] + ' ' : '') + t.slice(kaw[k].index).trim();
    }
    return t;
  }
  function wOgonie(ogon, tekst) {
    const o = slowa(ogon).slice(-24), s = slowa(tekst); if (!s.length || s.length > o.length) return false;
    for (let i = o.length - s.length; i >= 0; i--) if (s.every((w, j) => podobne(w, o[i + j]))) return true;
    return false;
  }
  function otworz(op) {
    op = op || {};
    const kluczG = dobryG(op.google) ? op.google : '';
    const P = { readyState: 0, silnik: '', binaryType: 'arraybuffer', onopen: null, onmessage: null, onclose: null, onerror: null };
    let konf = null, zamkniete = false, nagranie = [], nagranieB = 0, S = null, G = null;
    const doStrony = (o) => { if (!zamkniete && P.onmessage) P.onmessage({ data: typeof o === 'string' ? o : JSON.stringify(o) }); };
    function otwarte() { if (P.readyState !== 0 || zamkniete) return; P.readyState = 1; if (P.onopen) P.onopen({}); }
    function zamknij(kod, powod) {
      if (zamkniete) return; zamkniete = true; P.readyState = 3;
      if (S) { const w = S; S = null; try { w.close(); } catch { } }
      if (G) { clearTimeout(G.zegarKonca); const w = G.ws; G.ws = null; try { if (w) w.close(); } catch { } }
      setTimeout(() => { if (P.onclose) P.onclose({ code: kod || 1000, reason: powod || '', wasClean: (kod || 1000) === 1000 }); }, 0);
    }
    // ---------- Soniox: przelot bez zmian, kopia nagrania na wypadek przejścia na Google ----------
    function soniox() {
      P.silnik = 'soniox';
      let ws;
      try { ws = op.protokoly ? new WebSocket(op.adres || ADRES_SONIOX, op.protokoly) : new WebSocket(op.adres || ADRES_SONIOX); } catch { if (!google()) zamknij(1006, 'soniox'); return; }
      ws.binaryType = 'arraybuffer'; S = ws;
      ws.onopen = () => { if (S === ws) otwarte(); };
      ws.onmessage = (e) => {
        if (S !== ws) return;
        if (typeof e.data === 'string' && e.data.indexOf('error_code') >= 0) {
          let d = null; try { d = JSON.parse(e.data); } catch { }
          if (d && Number(d.error_code) === 402 && kluczG) { znak(); S = null; try { ws.close(); } catch { } google(); return; }
        }
        doStrony(e.data);
      };
      ws.onclose = (e) => { if (S === ws) { S = null; zamknij(e.code, e.reason); } };
      ws.onerror = () => { };
    }
    // ---------- Google ----------
    function google() {
      if (!kluczG || zamkniete) return false;
      P.silnik = 'google';
      G = { ws: null, gotowy: false, kolejka: [], pamiec: [], podglad: '', ogon: '', ogonZPodgladu: false, cisza: false, gotowe: '', wyslane: 0, tym: '',
        mowaOd: 0, mowaMs: 0, tekstOd: Date.now(), sesjaOd: 0, porazki: 0, konczy: false, skonczone: false, zmiana: false, zegarKonca: 0, poz: 0, ost: 0 };
      polaczG();
      for (const b of nagranie) doG(b);
      nagranie = []; nagranieB = 0;
      return true;
    }
    const staly = () => !/^auth_tokens\//.test(kluczG);
    function polaczG() {
      const url = ADRES_G + (staly() ? 'BidiGenerateContent?key=' : 'BidiGenerateContentConstrained?access_token=') + encodeURIComponent(kluczG);
      let ws; try { ws = new WebSocket(url); } catch { return padlo(1006, 'google'); }
      ws.binaryType = 'arraybuffer'; G.ws = ws; G.gotowy = false; G.sesjaOd = Date.now(); G.zmiana = false;
      ws.onopen = () => { if (G.ws !== ws) return; otwarte(); if (konf) setup(ws); };
      ws.onmessage = (e) => { if (G.ws === ws) zGoogle(e.data); };
      ws.onclose = (e) => { if (G.ws !== ws) return; G.ws = null; if (G.konczy) return dokoncz(); padlo(e.code, e.reason); };
      ws.onerror = () => { };
    }
    function setup(ws) {
      if (!ws || ws.readyState !== 1 || ws.__setup) return; ws.__setup = true;
      const t = (konf && konf.context && Array.isArray(konf.context.terms)) ? konf.context.terms : [];
      const slownik = [...new Set(t.map((x) => String(x || '').trim()).filter(Boolean))].slice(0, 100);
      try { ws.send(JSON.stringify({ setup: { model: MODEL_G, generationConfig: { responseModalities: ['TEXT'] }, inputAudioTranscription: { languageCodes: ['pl-PL'], customVocabulary: slownik } } })); } catch { }
    }
    function zatwierdzPodglad() {
      const stary = bezPowtorki(G.ogon, G.podglad); G.podglad = '';
      if (stary) dopisz(stary, true);
    }
    function dopisz(t, zPodgladu) { G.gotowe += (G.gotowe && !/^[.,;:!?…]/.test(t) ? ' ' : '') + t; G.ogon = t; G.ogonZPodgladu = zPodgladu; }
    function wyslijTekst(koniec) {
      const tok = [];
      if (G.gotowe.length > G.wyslane) { tok.push({ text: G.gotowe.slice(G.wyslane), is_final: true }, { text: '<end>', is_final: true }); G.wyslane = G.gotowe.length; }
      const widok = bezPowtorki(G.ogon, G.podglad);
      G.tym = widok ? (G.gotowe && !/^[.,;:!?…]/.test(widok) ? ' ' : '') + widok : '';
      if (G.tym && !koniec) tok.push({ text: G.tym, is_final: false });
      doStrony({ tokens: tok });
    }
    function zGoogle(dane) {
      let d; try { d = JSON.parse(typeof dane === 'string' ? dane : new TextDecoder().decode(dane)); } catch { return; }
      if (d.setupComplete) { G.gotowy = true; for (const x of G.kolejka.splice(0)) wyslijG(x); if (G.konczy) koniecG(); return; }
      if (d.goAway) G.zmiana = true;
      if (d.voiceActivity && d.voiceActivity.type === 'ACTIVITY_END') G.cisza = true;
      const sc = d.serverContent;
      if (!sc) return;
      let tekst = false;
      if (sc.inputTranscription) {
        const od = String(sc.inputTranscription.text || '').trim();
        const widok = bezPowtorki(G.ogon, G.podglad), zP = pelniejszy(od, widok);
        const t = zP ? widok : G.ogonZPodgladu ? (wOgonie(G.ogon, od) ? '' : bezPowtorki(G.ogon, od)) : od;
        if (zP || t) { G.podglad = ''; G.cisza = false; }
        if (t) { dopisz(t, zP); tekst = true; }
      }
      if (sc.interimInputTranscription) {
        const nowy = String(sc.interimInputTranscription.text || '').trim();
        if (G.cisza && G.podglad && nowy) zatwierdzPodglad();
        G.cisza = false; G.podglad = nowy; if (nowy) tekst = true;
      }
      if (tekst) { G.tekstOd = Date.now(); G.mowaOd = 0; G.mowaMs = 0; G.porazki = 0; }
      if (sc.inputTranscription || sc.interimInputTranscription) wyslijTekst(false);
      if (sc.turnComplete && G.konczy) dokoncz();
    }
    // PCM z ramki strony (częstotliwość z konfiguracji) na 16 kHz dla Google, z ciągłością między ramkami.
    function do16k(we) {
      const zr = Number(konf && konf.sample_rate) || 16000;
      if (zr === 16000 || !we.length) return we;
      const krok = zr / 16000, wy = new Int16Array(Math.ceil((we.length - G.poz) / krok) + 1);
      let p = G.poz, n = 0;
      while (p <= we.length - 1) { const i = Math.floor(p), f = p - i, a = i < 0 ? G.ost : we[i], b = we[Math.min(i + 1, we.length - 1)]; wy[n++] = a + (b - a) * f; p += krok; }
      G.poz = p - we.length; G.ost = we[we.length - 1];
      return wy.subarray(0, n);
    }
    function wyslijG(pcm) { try { G.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength)), mimeType: 'audio/pcm;rate=16000' } } })); } catch { } }
    function doG(buf) {
      const we = new Int16Array(buf); let szczyt = 0;
      for (let i = 0; i < we.length; i++) { const a = we[i] < 0 ? -we[i] : we[i]; if (a > szczyt) szczyt = a; }
      const pcm = do16k(we), ms = pcm.length / 16, teraz = Date.now();
      G.pamiec.push({ t: teraz, pcm }); while (G.pamiec.length && teraz - G.pamiec[0].t > PAMIEC_MS) G.pamiec.shift();
      if (G.ws && G.gotowy) wyslijG(pcm); else { G.kolejka.push(pcm); if (G.kolejka.length > 1200) G.kolejka.shift(); }
      if (szczyt > 1500) { if (!G.mowaOd) G.mowaOd = teraz; G.mowaMs += ms; }
      if (!G.ws || !G.gotowy || G.konczy || !staly()) return;
      if (G.mowaOd && G.mowaMs >= 2000 && teraz - Math.max(G.mowaOd, G.tekstOd) > CZUJKA_MS) odNowa(true);
      else if (!G.podglad && szczyt <= 1500 && (G.zmiana || teraz - G.sesjaOd > SESJA_MS)) odNowa(false);
    }
    // Nowe połączenie w biegu: to, co już słychać, zostaje, a nagranie od początku mowy bez tekstu idzie jeszcze raz.
    function odNowa(zMowa) {
      const w = G.ws; G.ws = null; try { if (w) w.close(); } catch { }
      if (G.podglad) { zatwierdzPodglad(); wyslijTekst(false); }
      const od = zMowa && G.mowaOd ? G.mowaOd - 300 : Infinity;
      G.kolejka = G.pamiec.filter((x) => x.t >= od).map((x) => x.pcm);
      G.mowaOd = 0; G.mowaMs = 0; G.tekstOd = Date.now();
      polaczG();
    }
    function padlo(kod, powod) {
      if (zamkniete || !G) return;
      if (kod === 1007 || kod === 1008) { doStrony({ error_code: 401, error_message: 'Google: ' + (powod || kod) }); return zamknij(kod, powod); }
      if (staly() && ++G.porazki <= 3) {
        if (G.podglad) { zatwierdzPodglad(); wyslijTekst(false); }
        const od = G.mowaOd ? G.mowaOd - 300 : Date.now() - 3000;
        G.kolejka = G.pamiec.filter((x) => x.t >= od).map((x) => x.pcm);
        setTimeout(() => { if (!zamkniete && G && !G.ws) polaczG(); }, 400 * G.porazki);
        return;
      }
      zamknij(kod || 1006, powod || 'google');
    }
    function koniecG() { try { G.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); } catch { } }
    function dokoncz() {
      if (!G || G.skonczone || zamkniete) return; G.skonczone = true; clearTimeout(G.zegarKonca);
      if (G.podglad) zatwierdzPodglad();
      wyslijTekst(true);
      doStrony({ tokens: [], finished: true });
      zamknij(1000, '');
    }
    P.send = function (x) {
      if (zamkniete) return;
      const tekst = typeof x === 'string';
      if (tekst && x && !konf) { try { const k = JSON.parse(x); if (k && (k.audio_format || k.model || k.sample_rate)) konf = k; } catch { } }
      const pusta = tekst ? x === '' : !(x && x.byteLength);
      if (P.silnik === 'soniox') {
        if (!tekst && x && x.byteLength && kluczG && nagranieB < 4000000) { nagranie.push(x.slice ? x.slice(0) : x); nagranieB += x.byteLength; }
        if (S && S.readyState === 1) S.send(x);
        return;
      }
      if (!G) return;
      if (tekst && !pusta) { if (konf) setup(G.ws); return; }
      if (pusta) {
        G.konczy = true;
        if (G.ws && G.gotowy) koniecG();
        G.zegarKonca = setTimeout(dokoncz, KONIEC_MS);
        return;
      }
      doG(x);
    };
    P.close = function () { zamknij(1000, ''); };
    if (kluczG && (sonioxStoi() || op.bezSoniox)) google(); else soniox();
    return P;
  }
  window.MowaSilnik = { otworz, sonioxStoi };
})();
