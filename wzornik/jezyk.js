// Język wyglądu Jacka 0.1.0: barwy ról obu motywów i światło za kursorem. Wygenerowane przez jezyk/generuj.mjs.
window.JezykWygladu = {"wersja":"0.1.0","stan":"2026-12-18","jasny":{"tlo":"#ffffff","tlo-drugie":"#f5f5f7","karta":"#ffffff","tekst":"#1d1d1f","tekst-drugi":"#636366","obwodka":"rgb(0 0 0 / 0.12)","obwodka-pola":"#86868b","rama-zwykla":"#d1d1d6","rama-blad":"#d70015","rama-uwaga":"#d46b00","rama-dobrze":"#248a3d","antyrama":"#ffffff","akcent":"#0071e3","na-akcencie":"#ffffff","fokus":"#0071e3","link":"#0066cc","blad":"#d70015","przycisk-szary":"#e8e8ed","stan-jest":"#e5e5ea","stan-pracuje":"#34c759","stan-czeka":"#ff9f0a","stan-skonczyl":"#d70015","stan-wybrane":"#0071e3","stan-szukanie":"#a843db","stan-lider":"#a843db","stan-zaznaczenie":"#7138cc","na-stanie-jest":"#1d1d1f","na-stanie-pracuje":"#1d1d1f","na-stanie-czeka":"#1d1d1f","na-stanie-skonczyl":"#ffffff","na-stanie-wybrane":"#ffffff","na-stanie-szukanie":"#ffffff","na-stanie-lider":"#ffffff","na-stanie-zaznaczenie":"#ffffff","skala-zly":"rgb(255 56 60 / 0.42)","skala-slaby":"rgb(255 141 40 / 0.42)","skala-sredni":"rgb(255 204 0 / 0.42)","skala-dobry":"rgb(52 199 89 / 0.42)","skala-napis":"#1d1d1f","szklo-blysk-krawedzi":"rgb(255 255 255 / 0.95)","szklo-poswiata-wcisniecia":"rgb(255 255 255 / 0.45)"},"ciemny":{"tlo":"#000000","tlo-drugie":"#1c1c1e","karta":"#000000","tekst":"#ffffff","tekst-drugi":"#c7c7cc","obwodka":"rgb(255 255 255 / 0.16)","obwodka-pola":"#7c7c80","rama-zwykla":"#48484a","rama-blad":"#ff453a","rama-uwaga":"#ff9f0a","rama-dobrze":"#30d158","antyrama":"#2c2c2e","akcent":"#409cff","na-akcencie":"#000000","fokus":"#409cff","link":"#2997ff","blad":"#ff6961","przycisk-szary":"#2c2c2e","stan-jest":"#1c1c1e","stan-pracuje":"#30d158","stan-czeka":"#ff9f0a","stan-skonczyl":"#d70015","stan-wybrane":"#409cff","stan-szukanie":"#a843db","stan-lider":"#a843db","stan-zaznaczenie":"#9e61ff","na-stanie-jest":"#ffffff","na-stanie-pracuje":"#1d1d1f","na-stanie-czeka":"#1d1d1f","na-stanie-skonczyl":"#ffffff","na-stanie-wybrane":"#000000","na-stanie-szukanie":"#ffffff","na-stanie-lider":"#ffffff","na-stanie-zaznaczenie":"#000000","skala-zly":"rgb(255 66 69 / 0.42)","skala-slaby":"rgb(255 146 48 / 0.42)","skala-sredni":"rgb(255 214 0 / 0.42)","skala-dobry":"rgb(48 209 88 / 0.42)","skala-napis":"#ffffff","szklo-blysk-krawedzi":"rgb(255 255 255 / 0.4)","szklo-poswiata-wcisniecia":"rgb(255 255 255 / 0.26)"}};
// Światło za kursorem na przyciskach wariantu 4: ustawia --mx i --my, resztę robi jezyk.css.
(() => {
  const ustaw = (e) => {
    const el = e.target.closest && e.target.closest('.wz-przycisk');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
    el.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
  };
  document.addEventListener('pointermove', ustaw, { passive: true });
  document.addEventListener('pointerdown', ustaw, { passive: true });
})();

// Zachowania klocków (zadanie 6). Działają same po dołączeniu jezyk.js; program dostaje zdarzenia i woła JezykWygladu.menu i JezykWygladu.cofnij.
(() => {
  const J = window.JezykWygladu = window.JezykWygladu || {};
  const czas = (n, z) => { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--wz-czas-" + n)); return isFinite(v) ? v : z; };
  const AKTYWNE = "button, a[href], input, select, textarea, label, [role=button], [role=menuitem], [role=switch], [tabindex]";
  const wPolu = (el) => Boolean(el && el.closest && el.closest("input, textarea, select, [contenteditable=true]"));
  // Skala strony (zoom na <html>, część „Skala okna” niżej): getBoundingClientRect, clientX i innerWidth są w pikselach ekranu,
  // a left i top rzeczy z position: fixed w pikselach strony, więc przed ustawieniem dzielimy je przez skalę.
  // Zapas dla WebKit bez currentCSSZoom: skala z samego stylu <html>, który ustawia J.skalaStrony.
  const zs = () => document.documentElement.currentCSSZoom || parseFloat(document.documentElement.style.zoom) || 1;

  // Dymek (D-075, D-077): rzecz z data-dymek pokazuje go po 250 ms pod kursorem, a z klawiatury od razu przy fokusie. Escape chowa dymek spod
  // kursora i na tym koniec; dymek z fokusu chowa i puszcza Escape dalej, do programu (17.12.2026). Stoi na środku
  // pod rzeczą, a bez miejsca na środku nad nią. Kursor może na niego wjechać, Escape go chowa (WCAG 1.4.13), czytnik ekranu dostaje tekst.
  let dymek = null, nad = null, zegar = 0, chowanie = 0, zFokusu = false;
  const schowaj = () => { clearTimeout(zegar); clearTimeout(chowanie); if (dymek) dymek.remove(); if (nad) nad.removeAttribute("aria-describedby"); dymek = null; nad = null; };
  const pokaz = (el, fokus = false) => {
    schowaj(); nad = el; zFokusu = fokus;
    dymek = document.createElement("div"); dymek.className = "wz-dymek"; dymek.id = "wz-dymek"; dymek.setAttribute("role", "tooltip");
    dymek.textContent = el.getAttribute("data-dymek");
    Object.assign(dymek.style, { position: "fixed", left: "0px", top: "0px", pointerEvents: "auto" });
    (el.closest(".wz-jasny, .wz-ciemny") || document.body).appendChild(dymek);
    el.setAttribute("aria-describedby", "wz-dymek");
    const r = el.getBoundingClientRect(), d = dymek.getBoundingClientRect(), m = 8 * zs();
    let y = r.bottom + m; if (y + d.height > innerHeight - m) y = r.top - m - d.height;
    const x = Math.max(m, Math.min(innerWidth - m - d.width, r.left + r.width / 2 - d.width / 2));
    dymek.style.left = Math.round(x / zs()) + "px"; dymek.style.top = Math.round(y / zs()) + "px";
    dymek.addEventListener("pointerenter", () => clearTimeout(chowanie));
    dymek.addEventListener("pointerleave", () => { chowanie = setTimeout(schowaj, 150); });
  };
  const zDymkiem = (e) => (e.target.closest ? e.target.closest("[data-dymek]") : null);
  document.addEventListener("pointerover", (e) => { const el = zDymkiem(e); if (!el || el === nad || e.pointerType === "touch") return; clearTimeout(zegar); clearTimeout(chowanie); zegar = setTimeout(() => pokaz(el), czas("dymek", 250)); });
  document.addEventListener("pointerout", (e) => { const el = zDymkiem(e); if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return; clearTimeout(zegar); if (nad === el) chowanie = setTimeout(schowaj, 150); });
  document.addEventListener("focusin", (e) => { const el = zDymkiem(e); if (el && el.matches(":focus-visible")) pokaz(el, true); });
  document.addEventListener("focusout", () => { if (nad) schowaj(); });
  document.addEventListener("pointerdown", (e) => { if (nad && !(dymek && dymek.contains(e.target))) schowaj(); }, true);
  J.schowajDymek = schowaj;
  // Palcem (reguła ikonki-z-dymkami, D-210): przytrzymanie 0,5 s pokazuje dymek, a puszczenie po nim nie klika (jak w Androidzie). Rzecz, którą
  // przestawia się po 0,5 s, dymka palcem nie dostaje, bo to przytrzymanie należy do przestawiania. Przycisk akcji (data-przestaw-ukryte)
  // dostaje dymek po 0,5 s, a po 2 s dymek znika i przycisk się unosi: dymek nie zabiera przytrzymania 2 s.
  let poDymku = 0;
  addEventListener("click", (e) => { if (Date.now() < poDymku) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || e.button !== 0) return;
    const el = zDymkiem(e); if (!el) return;
    const c = el.closest("[data-przestaw] > *");
    if (c && !(c.hasAttribute("data-przestaw-ukryte") || c.parentElement.hasAttribute("data-przestaw-ukryte"))) return;
    const x0 = e.clientX, y0 = e.clientY;
    let pokazany = false;
    const t = setTimeout(() => { pokaz(el); pokazany = true; }, czas("przytrzymanie", 500));
    const ruch = (ev) => { if (ev.pointerId === e.pointerId && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) koniec(ev); };
    const koniec = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      clearTimeout(t); removeEventListener("pointermove", ruch, true); removeEventListener("pointerup", koniec, true); removeEventListener("pointercancel", koniec, true);
      if (!pokazany) return;
      if (ev.type === "pointerup") { poDymku = Date.now() + 400; clearTimeout(chowanie); chowanie = setTimeout(schowaj, 1500); } else schowaj();
    };
    addEventListener("pointermove", ruch, true); addEventListener("pointerup", koniec, true); addEventListener("pointercancel", koniec, true);
  });

  // Menu (D-085, D-086): J.menu(menu, x, y, wroc) stawia ukryte .wz-menu przy miejscu kliku, a gdy brakuje miejsca, przesuwa je tylko
  // o tyle, ile trzeba. Fokus idzie na pierwszą pozycję, strzałki chodzą po pozycjach, Escape, Tab i klik obok zamykają, a fokus wraca.
  // Rzecz z data-menu="<id menu>" otwiera je prawym klikiem, klawiszem menu i Shift+F10 (z klawiatury pod sobą).
  let otwarte = null;
  const zamknijMenu = () => { if (!otwarte) return; const o = otwarte; otwarte = null; o.m.hidden = true; o.m.style.position = ""; if (o.wroc && o.wroc.focus) o.wroc.focus(); };
  J.zamknijMenu = zamknijMenu;
  J.menu = (m, x, y, wroc) => {
    zamknijMenu();
    Object.assign(m.style, { position: "fixed", zIndex: "1000", left: "0px", top: "0px" }); m.hidden = false;
    const d = m.getBoundingClientRect(), g = 8 * zs();
    m.style.left = Math.round(Math.max(g, Math.min(innerWidth - g - d.width, x)) / zs()) + "px";
    m.style.top = Math.round(Math.max(g, Math.min(innerHeight - g - d.height, y)) / zs()) + "px";
    otwarte = { m, wroc: wroc || document.activeElement };
    const p = m.querySelector("[role=menuitem]:not([aria-disabled=true])"); if (p) p.focus();
    return zamknijMenu;
  };
  // Na oknie w fazie przechwytywania, przed menu programu (app.js) i przed klawiszami ekranu: menu i dymek biorą swój Escape.
  addEventListener("contextmenu", (e) => {
    if (J.czekaUkryte) return;
    const el = e.target.closest ? e.target.closest("[data-menu]") : null, m = el && document.getElementById(el.getAttribute("data-menu"));
    if (!m) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const r = el.getBoundingClientRect(), zKlawiatury = e.button !== 2 || (e.clientX === 0 && e.clientY === 0);
    J.menu(m, zKlawiatury ? r.left + 8 : e.clientX, zKlawiatury ? r.bottom + 4 : e.clientY, el);
  }, true);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && dymek && !otwarte && zFokusu) schowaj();
    else if (e.key === "Escape" && (otwarte || dymek)) { e.preventDefault(); e.stopImmediatePropagation(); if (otwarte) zamknijMenu(); else schowaj(); return; }
    const okno = e.key === "Escape" && e.target.closest ? e.target.closest("[data-zamykany]:not([hidden])") : null;
    if (okno) { e.preventDefault(); e.stopImmediatePropagation(); zamknijOkno(okno); return; }
    if (!otwarte) return;
    const poz = [...otwarte.m.querySelectorAll("[role=menuitem]:not([aria-disabled=true])")], i = poz.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopImmediatePropagation(); const n = i < 0 ? poz[0] : poz[(i + (e.key === "ArrowDown" ? 1 : poz.length - 1)) % poz.length]; if (n) n.focus(); }
    else if (e.key === "Tab") zamknijMenu();
  }, true);
  addEventListener("pointerdown", (e) => { if (otwarte && !otwarte.m.contains(e.target)) zamknijMenu(); }, true);
  document.addEventListener("click", (e) => { const p = otwarte && e.target.closest && e.target.closest("[role=menuitem]"); if (p && otwarte.m.contains(p) && p.getAttribute("aria-disabled") !== "true") setTimeout(zamknijMenu, 0); });

  // Arkusz (D-073, D-087, D-093): .wz-arkusz z data-ruchomy przesuwa się chwytem w wolnym miejscu (myszą i za górę od razu, palcem
  // gdzie indziej po 0,5 s), a uchwyt .wz-uchwyt i Ctrl+kółko skalują całość od 75 do 160%. Rusza się co piksel i sam nie wraca.
  // Escape w arkuszu daje zdarzenie wz-zamknij: zamyka go program, tak jak kółko X.
  const skala = (a, s) => { s = Math.max(0.75, Math.min(1.6, s)); a.dataset.skala = String(s); a.style.zoom = String(Math.round(s * 100) / 100); };
  addEventListener("pointerdown", (e) => {
    const a = e.target.closest ? e.target.closest(".wz-arkusz[data-ruchomy]") : null;
    if (!a || e.button !== 0) return;
    const uchwyt = e.target.closest(".wz-uchwyt");
    if (!uchwyt && e.target.closest(AKTYWNE)) return;
    const x0 = e.clientX, y0 = e.clientY, s0 = +(a.dataset.skala || 1), dx0 = +(a.dataset.dx || 0), dy0 = +(a.dataset.dy || 0);
    let jedzie = e.pointerType === "mouse" || Boolean(uchwyt) || Boolean(e.target.closest(".wz-arkusz > .gora"));
    const czekaj = jedzie ? 0 : setTimeout(() => { jedzie = true; a.classList.add("wz-przestawiany"); }, czas("przytrzymanie", 500));
    function ruch(ev) {
      if (ev.pointerId !== e.pointerId) return;
      // Ruch kursora jest w pikselach ekranu, a translate w pikselach strony: przy skali strony dzielimy przez nią.
      const dx = (ev.clientX - x0) / zs(), dy = (ev.clientY - y0) / zs();
      if (!jedzie) { if (Math.hypot(dx, dy) * zs() > 10) koniec(); return; }
      ev.preventDefault();
      if (uchwyt) skala(a, s0 + (dx + dy) / 600);
      else { a.dataset.dx = String(dx0 + dx / s0); a.dataset.dy = String(dy0 + dy / s0); a.style.translate = Math.round(dx0 + dx / s0) + "px " + Math.round(dy0 + dy / s0) + "px"; }
    }
    function koniec() { clearTimeout(czekaj); a.classList.remove("wz-przestawiany"); removeEventListener("pointermove", ruch, true); removeEventListener("pointerup", koniec, true); removeEventListener("pointercancel", koniec, true); }
    addEventListener("pointermove", ruch, true); addEventListener("pointerup", koniec, true); addEventListener("pointercancel", koniec, true);
  }, true);
  // Skala okna (Jacek, 16.12.2026: „A RESIZING CTRL + MOUSE - IN MOST PLACES OTHER TOO”): Ctrl + kółko w każdym miejscu strony oraz
  // Ctrl + plus, minus i 0 powiększają całą stronę od 75 do 160% (zoom na <html>, więc treść układa się na nowo, a przeglądarka sama
  // przelicza kursor i położenie rzeczy). Nad arkuszem z data-ruchomy i z fokusem w nim skaluje się sam arkusz. Skala zostaje
  // zapamiętana w pamięci strony (localStorage, klucz wz-skala:<data-program na <html> albo adres strony>). <html data-skala="nie">
  // wyłącza skalę strony, gdy program skaluje okno sam (na przykład WebView2 przez ZoomFactor). Z kodu: J.skalaStrony(s).
  const skalaStr = { s: 1 };
  const kluczSkali = () => "wz-skala:" + (document.documentElement.getAttribute("data-program") || location.pathname);
  const wlaczonaSkala = () => document.documentElement.getAttribute("data-skala") !== "nie";
  J.skalaStrony = (s) => {
    s = Math.max(0.75, Math.min(1.6, s)); if (Math.abs(s - 1) < 0.02) s = 1;
    skalaStr.s = s; document.documentElement.style.zoom = s === 1 ? "" : String(Math.round(s * 1000) / 1000);
    try { if (s === 1) localStorage.removeItem(kluczSkali()); else localStorage.setItem(kluczSkali(), String(s)); } catch (_) { /* pamięć strony wyłączona */ }
    return s;
  };
  try { const z = +localStorage.getItem(kluczSkali()); if (z > 0 && wlaczonaSkala()) J.skalaStrony(z); } catch (_) { /* pamięć strony wyłączona */ }
  const arkuszZFokusem = () => { const el = document.activeElement; const a = el && el.closest ? el.closest(".wz-arkusz[data-ruchomy]") : null; return a && !a.hidden ? a : null; };
  const skaluj = (razy, a) => {
    if (a) skala(a, razy === 0 ? 1 : +(a.dataset.skala || 1) * razy);
    else if (wlaczonaSkala()) J.skalaStrony(razy === 0 ? 1 : skalaStr.s * razy);
    else return false;
    return true;
  };
  // Na oknie w fazie przechwytywania i nie pasywnie: inaczej przeglądarka powiększyłaby stronę sama, poza granicami i bez pamięci.
  addEventListener("wheel", (e) => {
    if (!e.ctrlKey || !e.deltaY) return;
    const a = e.target.closest ? e.target.closest(".wz-arkusz[data-ruchomy]") : null;
    if (skaluj(e.deltaY < 0 ? 1.1 : 1 / 1.1, a)) e.preventDefault();
  }, { passive: false, capture: true });
  addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key, razy = k === "+" || k === "=" ? 1.1 : k === "-" || k === "_" ? 1 / 1.1 : k === "0" ? 0 : -1;
    if (razy < 0) return;
    if (skaluj(razy, arkuszZFokusem())) e.preventDefault();
  }, true);
  document.addEventListener("keydown", (e) => { const a = e.key === "Escape" && e.target.closest ? e.target.closest(".wz-arkusz") : null; if (a) a.dispatchEvent(new CustomEvent("wz-zamknij", { bubbles: true })); });

  // Okna na żądanie (D-087, D-103, D-120): przycisk z data-otworz="<id>" pokazuje ukryty element (ściągę, notę, arkusz) i daje fokus
  // pierwszej rzeczy w środku. Element z data-zamykany zamyka kółko X z data-zamknij, Escape w środku i, przy nocie, przesunięcie
  // palcem w bok o ponad 80 px. Po zamknięciu dostaje zdarzenie wz-zamknij, a fokus wraca tam, skąd przyszedł. Ctrl+0 w arkuszu to 100% arkusza (część „Skala okna”).
  function zamknijOkno(el) {
    const wFokusie = el.contains(document.activeElement), w = el._wroc;
    el.hidden = true; el.style.translate = ""; el.style.opacity = ""; el._wroc = null;
    el.dispatchEvent(new CustomEvent("wz-zamknij", { bubbles: true }));
    if (wFokusie && w && w.isConnected) w.focus();
  }
  J.zamknijOkno = zamknijOkno;
  document.addEventListener("click", (e) => {
    const b = e.target.closest ? e.target.closest("[data-otworz], [data-zamknij]") : null; if (!b) return;
    if (b.hasAttribute("data-zamknij")) { const z = b.closest("[data-zamykany]"); if (z) zamknijOkno(z); return; }
    const el = document.getElementById(b.getAttribute("data-otworz")); if (!el) return;
    el.hidden = false; el._wroc = b;
    const f = el.querySelector(AKTYWNE); if (f) f.focus(); else { el.tabIndex = -1; el.focus(); }
  });
  addEventListener("pointerdown", (e) => {
    const n = e.target.closest ? e.target.closest(".wz-nota[data-zamykany]") : null;
    if (!n || e.button !== 0 || e.target.closest(AKTYWNE)) return;
    const x0 = e.clientX; let dx = 0;
    function ruch(ev) { if (ev.pointerId !== e.pointerId) return; dx = ev.clientX - x0; n.style.translate = Math.round(dx / zs()) + "px 0"; n.style.opacity = String(Math.max(0.3, 1 - Math.abs(dx) / 240)); }
    function koniec(ev) {
      if (ev.pointerId !== e.pointerId) return;
      removeEventListener("pointermove", ruch, true); removeEventListener("pointerup", koniec, true); removeEventListener("pointercancel", koniec, true);
      if (ev.type === "pointerup" && Math.abs(dx) > 80) zamknijOkno(n); else { n.style.translate = ""; n.style.opacity = ""; }
    }
    addEventListener("pointermove", ruch, true); addEventListener("pointerup", koniec, true); addEventListener("pointercancel", koniec, true);
  }, true);

  // Cofnij po operacji (D-205): J.cofnij(fn) stawia „Cofnij” na dole na środku ekranu na 6 s; klik cofa. Klawiatura go nie dostaje,
  // bo z klawiatury cofa Ctrl+Z programu. Na komputerze pod napisem stoi skrót.
  let cof = null;
  J.cofnij = (fn, napis) => {
    if (cof) cof.remove();
    const b = document.createElement("button"); b.type = "button"; b.className = "wz-przycisk wz-cofnij paruje"; b.tabIndex = -1;
    const t = document.createElement("span"); t.className = "t"; t.textContent = napis || "Cofnij"; b.appendChild(t);
    if (!matchMedia("(pointer: coarse)").matches) { const s = document.createElement("span"); s.className = "t skrot"; s.textContent = "Ctrl+Z"; b.appendChild(s); }
    Object.assign(b.style, { position: "fixed", left: "50%", bottom: "24px", translate: "-50% 0", zIndex: "1000" });
    b.addEventListener("click", () => { b.remove(); if (cof === b) cof = null; fn(); });
    b.addEventListener("animationend", () => { b.remove(); if (cof === b) cof = null; });
    document.body.appendChild(b); cof = b; return b;
  };

  // Przestawianie (D-090, D-091, D-092, D-210): dzieci pojemnika z data-przestaw przestawia się po przytrzymaniu 0,5 s, a przyciski akcji
  // z data-przestaw-ukryte po 2 s (rosną o 10%, ramka
  // w akcencie), potem rzecz jedzie za kursorem albo palcem; krótsze wciśnięcie to zwykły klik. Z klawiatury Alt+strzałka.
  // Po zmianie pojemnik dostaje zdarzenie wz-przestaw z kolejnością (data-id albo napis), a data-przestaw z nazwą zapisuje ją
  // w pamięci strony; J.przywrocKolejnosc(pojemnik) stawia zapisaną.
  // Ruch (zasada 10 rdzenia, Jacek 11.11.2026: „reszta rozsuwa się płynnie (150–250 ms)”): przed każdą zmianą kolejności zapisujemy
  // środki rzeczy, a po niej każda jedzie 200 ms ze starego miejsca na nowe; przeciągana po puszczeniu ląduje tym samym ruchem.
  // Środki, a nie rogi, bo przeciągana jest powiększona. Ruch zostaje przy prefers-reduced-motion: Jacek ma wyłączone animacje
  // Windows (przeglądarka zgłasza wtedy reduce), a ten ruch pokazuje, dokąd poszła rzecz (wzór: Sesje Kiro 0.69.144, debata.js).
  const srodek = (x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const jedz = (x, s0) => {
    if (!x.animate) return;
    for (const a of x.getAnimations()) if (a.id === "wz-ruch") a.cancel();
    const s1 = srodek(x), dx = s0[0] - s1[0], dy = s0[1] - s1[1];
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    const a = x.animate([{ transform: "translate(" + dx + "px, " + dy + "px)" }, { transform: "none" }], { duration: czas("zwykly", 200), easing: "cubic-bezier(0.2, 0, 0, 1)" });
    a.id = "wz-ruch";
  };
  const plynnie = (p, zmiana, bez) => { const stare = new Map([...p.children].map((x) => [x, srodek(x)])); zmiana(); for (const [x, s0] of stare) if (x !== bez && x.parentElement === p) jedz(x, s0); };
  const klucz = (c) => c.dataset.id || c.textContent.trim();
  const kolejnosc = (p) => [...p.children].map(klucz);
  const zapamietaj = (p) => { const n = p.getAttribute("data-przestaw"), o = kolejnosc(p); if (n) try { localStorage.setItem("wz-przestaw:" + n, JSON.stringify(o)); } catch (_) { /* pamięć strony wyłączona */ } p.dispatchEvent(new CustomEvent("wz-przestaw", { bubbles: true, detail: o })); };
  J.przywrocKolejnosc = (p) => { let o = null; try { o = JSON.parse(localStorage.getItem("wz-przestaw:" + p.getAttribute("data-przestaw"))); } catch (_) { o = null; } if (!Array.isArray(o)) return; const mapa = new Map([...p.children].map((c) => [klucz(c), c])); for (const k of o) if (mapa.has(k)) p.appendChild(mapa.get(k)); };
  document.addEventListener("keydown", (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || !/^Arrow/.test(e.key) || wPolu(e.target)) return;
    const c = e.target.closest ? e.target.closest("[data-przestaw] > *") : null; if (!c) return;
    const p = c.parentElement, wstecz = e.key === "ArrowUp" || e.key === "ArrowLeft", s = wstecz ? c.previousElementSibling : c.nextElementSibling;
    e.preventDefault(); e.stopPropagation(); if (!s) return;
    plynnie(p, () => { if (wstecz) p.insertBefore(c, s); else p.insertBefore(s, c); });
    if (e.target.focus) e.target.focus(); zapamietaj(p);
  });
  let poPrzestawieniu = 0, trwa = false;
  addEventListener("click", (e) => { if (Date.now() < poPrzestawieniu) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  addEventListener("contextmenu", (e) => { if (trwa || J.czekaUkryte || Date.now() < poPrzestawieniu) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener("pointerdown", (e) => {
    const c = e.target.closest ? e.target.closest("[data-przestaw] > *") : null;
    if (!c || e.button !== 0 || wPolu(e.target)) return;
    const p = c.parentElement, x0 = e.clientX, y0 = e.clientY, ox = c.offsetLeft, oy = c.offsetTop, przed = kolejnosc(p).join("\u0001");
    // Dwa stopnie (D-210): rzecz, którą oczywiście się układa, rusza po 0,5 s, a przycisk akcji z data-przestaw-ukryte (na nim albo na
    // pojemniku) dopiero po 2 s, bez żadnej podpowiedzi. Po podniesieniu dymek znika, a palec dostaje krótkie drgnięcie.
    const ukryte = c.hasAttribute("data-przestaw-ukryte") || p.hasAttribute("data-przestaw-ukryte");
    if (ukryte && e.pointerType !== "mouse") J.czekaUkryte = true;
    let jedzie = false;
    const start = setTimeout(() => {
      jedzie = trwa = true; J.czekaUkryte = false; if (J.schowajDymek) J.schowajDymek();
      c.classList.add("wz-przestawiany"); p.classList.add("wz-przestawianie");
      if (e.pointerType !== "mouse" && navigator.vibrate) try { navigator.vibrate(12); } catch (_) { /* bez wibracji */ }
    }, ukryte ? czas("przytrzymanie-ukryte", 2000) : czas("przytrzymanie", 500));
    function dotyk(ev) { if (jedzie && ev.cancelable) ev.preventDefault(); }
    function ruch(ev) {
      if (ev.pointerId !== e.pointerId) return;
      if (!jedzie) { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > (e.pointerType === "mouse" ? 5 : 10)) koniec(); return; }
      ev.preventDefault();
      const cel = [...p.children].find((x) => { if (x === c) return false; const r = x.getBoundingClientRect(); return ev.clientY < r.top || (ev.clientY <= r.bottom && ev.clientX < r.left + r.width / 2); });
      if (cel !== c.nextElementSibling) plynnie(p, () => { if (cel) p.insertBefore(c, cel); else p.appendChild(c); }, c);
      c.style.translate = Math.round(ox + (ev.clientX - x0) / zs() - c.offsetLeft) + "px " + Math.round(oy + (ev.clientY - y0) / zs() - c.offsetTop) + "px";
    }
    function puszcz(ev) { if (ev.pointerId === e.pointerId) koniec(); }
    function koniec() {
      clearTimeout(start); J.czekaUkryte = false; removeEventListener("pointermove", ruch, true); removeEventListener("pointerup", puszcz, true); removeEventListener("pointercancel", puszcz, true); removeEventListener("touchmove", dotyk, true);
      if (!jedzie) return;
      const s0 = srodek(c);
      trwa = false; c.classList.remove("wz-przestawiany"); p.classList.remove("wz-przestawianie"); c.style.translate = ""; poPrzestawieniu = Date.now() + 400;
      jedz(c, s0);
      if (kolejnosc(p).join("\u0001") !== przed) zapamietaj(p);
    }
    addEventListener("pointermove", ruch, true); addEventListener("pointerup", puszcz, true); addEventListener("pointercancel", puszcz, true); addEventListener("touchmove", dotyk, { capture: true, passive: false });
  });
})();
(function () {
  "use strict";
  const J = window.JezykWygladu = window.JezykWygladu || {};
  if (J.odslaniaj) return;
  // Odsłanianie tekstu z dyktowania (Jacek, 14.12.2026, przez Kierownika: „cokolwiek z dyktowania … fade in … jak w Claude”). Pole albo
  // blok z atrybutem data-odslon (textarea, input, contenteditable albo zwykły tekst; z kodu J.odslaniaj(el)): nowy tekst dopisany na
  // końcu odsłania się od lewej do prawej miękką krawędzią 28 px, linia po linii, w równym tempie 220 px/s (na dotyku 180), liniowo,
  // najwyżej 0,7 s za tekstem (gdy mowa wyprzedza, tempo rośnie). Słowa nie zmieniają koloru ani położenia: nad nowym tekstem jedzie pas
  // w barwie tła pola. Odsłania się tekst, który wstawia program (value, textContent) albo narzędzie wstawiające całe słowa naraz; od razu
  // stoją poprawka wcześniejszych słów, pisanie z klawiatury, wklejony i upuszczony tekst oraz porcja dłuższa niż 160 znaków (wznowiona
  // sesja). Te same liczby: dymek Dyktowania (odslona.rs), Dyktafon klawiatury (OdslanianyTekst.kt), pole czatu Kiro (Sesje Kiro).
  // Pole cudzego programu (rysuje je kto inny) tego nie dostanie. Ruch zostaje przy prefers-reduced-motion (Jacek ma wyłączone animacje).
  const ODS = J.odslona = { krawedz: 28, tempo: 220, tempoDotyk: 180, zaTekstem: 700, kolejka: 160 };
  // Stan leży przy polu (el.__wzOdslona), a w aktywneOds stoją tylko pola, w których coś się akurat odsłania: usunięte pole nie zostaje w pamięci.
  const aktywneOds = new Set();
  let warstwaOds = null, lustroOds = null, zegarOds = 0, klatkaOds = 0;
  const poleOds = (el) => el.tagName === "TEXTAREA" || el.tagName === "INPUT";
  const tekstOds = (el) => (poleOds(el) ? el.value : el.textContent || "");
  const tloOds = (el) => {
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor, m = /rgba?\(([^)]*)\)/.exec(c);
      if (!m) { if (c && c !== "transparent") return c; continue; }
      const cz = m[1].split(/[\s,\/]+/).filter(Boolean);
      if (cz.length < 4 || parseFloat(cz[3]) >= 0.99) return c;
    }
    return getComputedStyle(document.documentElement).getPropertyValue("--wz-tlo").trim() || "#ffffff";
  };
  const LUSTRO = ["fontStyle", "fontVariant", "fontWeight", "fontStretch", "fontSize", "lineHeight", "fontFamily", "fontFeatureSettings", "fontVariationSettings", "letterSpacing", "wordSpacing", "textTransform", "textIndent", "textAlign", "tabSize", "direction", "wordBreak", "overflowWrap", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth"];
  // Prostokąty linii tekstu od znaku od do ko. Pole (textarea, input) nie daje prostokątów znaków, więc liczy je lustro: blok z tym samym
  // krojem, odstępami i przewinięciem, postawiony w miejscu pola i niewidoczny.
  const prostokatyOds = (el, od, ko) => {
    let korzen = el;
    if (poleOds(el)) {
      if (!lustroOds) { lustroOds = document.createElement("div"); lustroOds.setAttribute("aria-hidden", "true"); }
      const cs = getComputedStyle(el), m = lustroOds.style, b = el.getBoundingClientRect();
      for (const k of LUSTRO) m[k] = cs[k];
      const pasek = el.offsetWidth - el.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth);
      if (pasek > 0) m.paddingRight = parseFloat(cs.paddingRight) + pasek + "px";
      // Przy skali strony (zoom na <html>) lustro rośnie razem z polem, więc kroje i odstępy z getComputedStyle pasują, a położenie
      // i rozmiar z getBoundingClientRect (piksele ekranu) dzielimy przez skalę.
      const zs = document.documentElement.currentCSSZoom || parseFloat(document.documentElement.style.zoom) || 1;
      m.position = "fixed"; m.left = b.left / zs + "px"; m.top = b.top / zs + "px"; m.width = b.width / zs + "px"; m.height = b.height / zs + "px"; m.margin = "0";
      m.boxSizing = "border-box"; m.borderStyle = "solid"; m.borderColor = "transparent"; m.visibility = "hidden"; m.overflow = "hidden"; m.pointerEvents = "none";
      if (el.tagName === "INPUT") { m.whiteSpace = "pre"; m.lineHeight = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) + "px"; }
      else { m.whiteSpace = "pre-wrap"; if (cs.overflowWrap === "normal" && cs.wordBreak === "normal") m.overflowWrap = "break-word"; }
      lustroOds.textContent = el.value + "\u200b";
      if (lustroOds.parentElement !== document.body) document.body.append(lustroOds);
      lustroOds.scrollTop = el.scrollTop; lustroOds.scrollLeft = el.scrollLeft;
      korzen = lustroOds;
    }
    const w = document.createTreeWalker(korzen, NodeFilter.SHOW_TEXT), r = document.createRange();
    let n, poz = 0, jest = false;
    while ((n = w.nextNode())) {
      const L = n.data.length;
      if (!jest && od <= poz + L) { r.setStart(n, od - poz); jest = true; }
      if (jest && ko <= poz + L) { r.setEnd(n, ko - poz); return [...r.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5); }
      poz += L;
    }
    return [];
  };
  const rysujOds = () => {
    klatkaOds = 0; clearTimeout(zegarOds);
    const teraz = performance.now();
    if (warstwaOds) warstwaOds.replaceChildren();
    let koniec = teraz;
    for (const el of aktywneOds) {
      const s = el.__wzOdslona;
      s.porcje = el.isConnected ? s.porcje.filter((z) => teraz < z.t0 + z.dur) : [];
      if (!s.porcje.length) { aktywneOds.delete(el); continue; }
      if (!warstwaOds) { warstwaOds = document.createElement("div"); warstwaOds.className = "wz-odslon-warstwa"; warstwaOds.setAttribute("aria-hidden", "true"); }
      if (warstwaOds.parentElement !== document.body) document.body.append(warstwaOds);
      // Warstwa w pikselach ekranu, jak prostokąty znaków: przy skali strony zdejmuje ją z siebie, więc paski stoją na literach.
      { const zs = document.documentElement.currentCSSZoom || parseFloat(document.documentElement.style.zoom) || 1; warstwaOds.style.zoom = zs === 1 ? "" : String(1 / zs); }
      const tlo = tloOds(el), b = el.getBoundingClientRect(), cs = getComputedStyle(el);
      const kl = b.left + parseFloat(cs.borderLeftWidth), kg = b.top + parseFloat(cs.borderTopWidth), kp = kl + (el.clientWidth || b.width), kd = kg + (el.clientHeight || b.height);
      for (const z of s.porcje) {
        const pr = prostokatyOds(el, z.od, z.ko), W = pr.reduce((a, q) => a + q.width, 0);
        if (!(W > 0)) continue;
        let x = 0;
        for (const q of pr) {
          const a = z.t0 + (x / W) * z.dur; x += q.width; const e = z.t0 + (x / W) * z.dur;
          if (e <= teraz) continue;
          const l = Math.max(q.left, kl), p = Math.min(q.right, kp), g = Math.max(q.top, kg), d = Math.min(q.bottom, kd);
          if (p - l < 0.5 || d - g < 0.5) continue;
          const k = document.createElement("div"), m = document.createElement("div");
          k.className = "wz-odslon";
          k.style.left = l + "px"; k.style.top = g + "px"; k.style.width = p - l + "px"; k.style.height = d - g + "px";
          m.style.left = q.left - l - ODS.krawedz + "px"; m.style.top = q.top - g + "px"; m.style.height = q.height + "px"; m.style.width = q.width + ODS.krawedz + "px";
          m.style.background = "linear-gradient(90deg, transparent, " + tlo + " " + ODS.krawedz + "px)";
          k.append(m); warstwaOds.append(k);
          if (m.animate) m.animate([{ transform: "translateX(0px)" }, { transform: "translateX(" + (q.width + ODS.krawedz) + "px)" }], { duration: Math.max(1, e - a), delay: a - teraz, easing: "linear", fill: "both" });
          if (e > koniec) koniec = e;
        }
      }
    }
    if (lustroOds) lustroOds.remove();
    if (koniec > teraz) zegarOds = setTimeout(rysujOds, koniec - teraz + 40);
  };
  const zmianaOds = (el) => {
    const s = el.__wzOdslona; if (!s) return;
    const t = tekstOds(el), p = s.tekst; s.tekst = t;
    if (t === p) return;
    let c = 0; const n = Math.min(p.length, t.length);
    while (c < n && p.charCodeAt(c) === t.charCodeAt(c)) c++;
    s.porcje = s.porcje.map((z) => (z.ko > c ? { od: z.od, ko: c, t0: z.t0, dur: z.dur } : z)).filter((z) => z.ko > z.od);
    const od = Math.max(c, p.length), odRazu = s.odRazu; s.odRazu = false;
    if (!odRazu && t.length > od && t.length - od <= ODS.kolejka) {
      const W = prostokatyOds(el, od, t.length).reduce((a, q) => a + q.width, 0);
      if (lustroOds) lustroOds.remove();
      if (W > 0) {
        const teraz = performance.now(), t0 = Math.max(teraz, s.koniec), v = matchMedia("(pointer: coarse)").matches ? ODS.tempoDotyk : ODS.tempo;
        const kon = Math.max(t0 + 60, Math.min(t0 + (W / v) * 1000, teraz + ODS.zaTekstem));
        s.porcje.push({ od: od, ko: t.length, t0: t0, dur: kon - t0 }); s.koniec = kon; aktywneOds.add(el);
        if (s.porcje.length > 40) s.porcje = s.porcje.slice(-40);
      }
    }
    rysujOds();
  };
  J.odslaniaj = (el) => {
    if (!el || el.__wzOdslona) return;
    const s = { tekst: tekstOds(el), porcje: [], koniec: 0, odRazu: false };
    el.__wzOdslona = s;
    // Pole, które rośnie z tekstem (wysokość, szerokość), przestawia linie po wpisie: pasy liczą się od nowa przed narysowaniem klatki.
    if (typeof ResizeObserver === "function") new ResizeObserver(() => { if (aktywneOds.has(el)) rysujOds(); }).observe(el);
    // Pisanie, wklejanie i upuszczanie przez człowieka stoi od razu; całe słowa naraz (narzędzie do dyktowania) wchodzą płynnie.
    el.addEventListener("beforeinput", (e) => { if (e.isTrusted && !(e.inputType === "insertText" && e.data && e.data.length > 1)) { s.odRazu = true; setTimeout(() => { s.odRazu = false; }, 0); } });
    if (poleOds(el)) {
      const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value");
      if (d && d.get && d.set) Object.defineProperty(el, "value", { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); zmianaOds(el); } });
      el.addEventListener("input", () => zmianaOds(el));
      el.addEventListener("scroll", () => { if (!klatkaOds) klatkaOds = requestAnimationFrame(rysujOds); });
    } else if (typeof MutationObserver === "function") new MutationObserver(() => zmianaOds(el)).observe(el, { childList: true, subtree: true, characterData: true });
  };
  const zbierzOds = (k) => { if (k.matches && k.matches("[data-odslon]")) J.odslaniaj(k); if (k.querySelectorAll) for (const e of k.querySelectorAll("[data-odslon]")) J.odslaniaj(e); };
  const startOds = () => {
    zbierzOds(document);
    if (typeof MutationObserver === "function") new MutationObserver((zm) => { for (const z of zm) for (const n of z.addedNodes) if (n.nodeType === 1 && n !== warstwaOds && n !== lustroOds && n.parentElement !== warstwaOds) zbierzOds(n); }).observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startOds); else startOds();
  document.addEventListener("scroll", () => { if (aktywneOds.size && !klatkaOds) klatkaOds = requestAnimationFrame(rysujOds); }, true);
  addEventListener("resize", () => { if (aktywneOds.size && !klatkaOds) klatkaOds = requestAnimationFrame(rysujOds); });
  // Tekst, który ma stać od razu (szkic, „Wstaw do pola”, wybrane nagranie): bez odsłaniania, także tego, co jeszcze się odsłaniało.
  J.wpiszOdRazu = (el, tekst) => {
    const s = el && el.__wzOdslona, t = tekst == null ? "" : String(tekst);
    if (s) { s.porcje = []; s.odRazu = true; aktywneOds.delete(el); }
    if (poleOds(el)) el.value = t; else el.textContent = t;
    if (s) { s.odRazu = false; s.tekst = tekstOds(el); rysujOds(); }
  };
})();
