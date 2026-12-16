/* game.js – Spiellogik. Inhalte stehen in story.js. */
(function () {
  "use strict";

  // Deutsch steht in story.js, Englisch (nur Texte) in story-en.js. S ist immer die aktive Fassung.
  var DE = window.STORY;
  var S = DE;
  var LANG_KEY = "energiepark-lang";
  var NS = "http://www.w3.org/2000/svg";
  var $ = function (id) { return document.getElementById(id); };

  var stage = $("stage");
  var scale = 1;
  var state;
  var loadingTimer = null;
  var timers = []; // verzögerte Schritte (Gleichstrom, Zähler), werden bei R abgebrochen
  var euroTimers = []; // laufender Euro-Zähler; ein neuer Wert bricht den alten Lauf ab

  /* ---------- Bühne skalieren ---------- */
  function fit() {
    scale = Math.min(window.innerWidth / S.width, window.innerHeight / S.height);
    var ox = (window.innerWidth - S.width * scale) / 2;
    var oy = (window.innerHeight - S.height * scale) / 2;
    stage.style.transform = "translate(" + ox + "px," + oy + "px) scale(" + scale + ")";
  }

  function toStage(ev) {
    var r = stage.getBoundingClientRect();
    return [Math.round((ev.clientX - r.left) / scale), Math.round((ev.clientY - r.top) / scale)];
  }

  /* ---------- Sprache ---------- */
  // Übersetzung über das Original legen: Objekte Schlüssel für Schlüssel, Listen Eintrag für Eintrag
  function merge(base, over) {
    if (over === undefined || over === null) return base;
    if (Array.isArray(base) && Array.isArray(over)) {
      return base.map(function (x, i) { return merge(x, over[i]); });
    }
    if (base && typeof base === "object" && typeof over === "object" && !Array.isArray(over)) {
      var o = {}, k;
      for (k in base) o[k] = base[k];
      for (k in over) o[k] = merge(base[k], over[k]);
      return o;
    }
    return over;
  }

  // Reihenfolge: ?lang= im Link, dann die gemerkte Wahl, sonst die Browsersprache (Deutsch oder Englisch)
  function pickLang() {
    var m = /[?&]lang=(de|en)\b/i.exec(location.search);
    if (m) return m[1].toLowerCase();
    try { var saved = localStorage.getItem(LANG_KEY); if (saved === "de" || saved === "en") return saved; } catch (e) {}
    return /^de\b/i.test(navigator.language || "de") ? "de" : "en";
  }

  function setLang(lang) {
    S = lang === "en" && window.STORY_EN ? merge(DE, window.STORY_EN) : DE;
    document.documentElement.lang = S.lang;
  }

  // Im Menü umschalten: Spielstand bleibt, offene Pop-ups und Bauauswahl gehen zu, alle Texte neu
  function switchLang() {
    closeDialog();
    closeMenu();
    setLang(S.lang === "en" ? "de" : "en");
    // nur die Wahl im Menü merken, nicht ?lang= oder die Browsersprache
    try { localStorage.setItem(LANG_KEY, S.lang); } catch (e) {}
    applyTexts();
  }

  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function restartAnim(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* ---------- Grafiken ---------- */
  var ICONS = {
    sun: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><g fill="#f59d00"><rect x="7" y="0" width="2" height="3"/><rect x="7" y="13" width="2" height="3"/><rect x="0" y="7" width="3" height="2"/><rect x="13" y="7" width="3" height="2"/><rect x="2" y="2" width="2" height="2"/><rect x="12" y="2" width="2" height="2"/><rect x="2" y="12" width="2" height="2"/><rect x="12" y="12" width="2" height="2"/></g><rect x="4" y="4" width="8" height="8" fill="#ffd23a"/><rect x="5" y="3" width="6" height="1" fill="#ffd23a"/><rect x="5" y="12" width="6" height="1" fill="#ffd23a"/><rect x="3" y="5" width="1" height="6" fill="#ffd23a"/><rect x="12" y="5" width="1" height="6" fill="#ffd23a"/></svg>',
    bolt: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><path d="M9 0h5l-4 6h4L4 16l3-7H3z" fill="#ffd23a" stroke="#15193a" stroke-width="1"/></svg>',
    truck: '<svg viewBox="0 0 16 10" shape-rendering="crispEdges"><rect x="0" y="1" width="10" height="6" fill="#e9edf2" stroke="#15193a" stroke-width="1"/><rect x="10" y="3" width="5" height="4" fill="#2f9be0" stroke="#15193a" stroke-width="1"/><rect x="12" y="4" width="2" height="1" fill="#bfe6ff"/><rect x="2" y="7" width="2" height="2" fill="#15193a"/><rect x="11" y="7" width="2" height="2" fill="#15193a"/></svg>',
    coin: '<svg viewBox="0 0 12 12" shape-rendering="crispEdges"><path d="M4 0h4v1h2v1h1v2h1v4h-1v2h-1v1H8v1H4v-1H2v-1H1V8H0V4h1V2h1V1h2z" fill="#15193a"/><path d="M4 1h4v1h2v2h1v4h-1v2H8v1H4v-1H2V8H1V4h1V2h2z" fill="#ffd23a"/><path d="M4 2h3v1H5v2h2v1H5v1h2v1H5v1h2v1H4V7H3V6h1V5H3V4h1z" fill="#c79a00"/></svg>',
    star: '<svg viewBox="0 0 9 9" shape-rendering="crispEdges"><path d="M4 0h1v3h1v1h3v1H6v1H5v3H4V6H3V5H0V4h3V3h1z" fill="#fff6a0" stroke="#ffb300" stroke-width="0.4"/></svg>'
  };

  // Platzhalter-Gebäude: isometrischer Block in der Größe einer Raute
  function placeholderSvg(color, w) {
    var hw = S.tile.halfWidth * 0.8, hh = S.tile.halfHeight * 0.8, h = 110;
    var W = hw * 2, H = hh * 2 + h;
    var top = [[hw, 0], [W, hh], [hw, hh * 2], [0, hh]];
    var left = [[0, hh], [hw, hh * 2], [hw, hh * 2 + h], [0, hh + h]];
    var right = [[hw, hh * 2], [W, hh], [W, hh + h], [hw, hh * 2 + h]];
    var pts = function (p) { return p.map(function (q) { return q.join(","); }).join(" "); };
    return '<svg width="' + (w || W) + '" viewBox="0 0 ' + W + " " + H + '">' +
      '<polygon points="' + pts(left) + '" fill="' + color + '" stroke="#15193a" stroke-width="4"/>' +
      '<polygon points="' + pts(right) + '" fill="' + color + '" style="filter:brightness(0.7)" stroke="#15193a" stroke-width="4"/>' +
      '<polygon points="' + pts(top) + '" fill="' + color + '" style="filter:brightness(1.3)" stroke="#15193a" stroke-width="4"/>' +
      '<text x="' + hw + '" y="' + (hh + 10) + '" text-anchor="middle" font-size="30" fill="#15193a">?</text>' +
      "</svg>";
  }

  // Bild laden; fehlt die Datei, Platzhalter zeigen
  function buildingGraphic(b, width) {
    var wrap = document.createElement("div");
    var img = new Image();
    img.alt = b.name;
    if (width) img.style.width = width + "px";
    img.onerror = function () { wrap.innerHTML = placeholderSvg(b.color, width); };
    img.src = b.image;
    wrap.appendChild(img);
    return wrap;
  }

  /* ---------- Aufbau ---------- */
  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function polygon(points, cls) {
    return svgEl("polygon", { points: points.map(function (q) { return q.join(","); }).join(" "), "class": cls });
  }

  function tilePoints(t) {
    var hw = S.tile.halfWidth, hh = S.tile.halfHeight;
    return [[t[0], t[1] - hh], [t[0] + hw, t[1]], [t[0], t[1] + hh], [t[0] - hw, t[1]]];
  }

  // Alle sichtbaren Texte aus der aktiven Sprache setzen (beim Start und beim Umschalten)
  function applyTexts() {
    document.title = S.mission.replace(/^Mission:\s*/, "");
    $("mission").textContent = S.mission;
    $("solar-label").textContent = S.bar.label;
    $("start-btn").textContent = S.startButton;
    $("finish-btn").textContent = S.finale.finishButton;
    $("finale-replay").textContent = S.finale.replay;
    $("finale-resume").textContent = S.finale.resume;
    $("euro-label").textContent = S.euro.label;
    $("build-btn").textContent = S.ui.buildButton;
    $("build-title").textContent = S.ui.buildTitle;
    $("build-hint").textContent = S.ui.buildHint;
    document.querySelector(".menu-close").title = S.ui.closeMenu;
    S.labels.forEach(function (l) {
      document.querySelector('.map-label[data-id="' + l.id + '"] span').textContent = l.text;
    });
    S.buildings.forEach(function (b) {
      document.querySelector('.build-item[data-id="' + b.id + '"] .name').textContent = b.name;
    });
    $("menu-btn").textContent = S.menu.button;
    $("game-menu-title").textContent = S.menu.title;
    $("gm-resume").textContent = S.menu.resume;
    $("gm-finish").textContent = S.menu.finish;
    $("gm-credits").textContent = S.menu.credits;
    $("gm-language").textContent = S.menu.language;
    $("gm-restart").textContent = S.menu.restart;
    buildCredits();
    showCredits($("finale").classList.contains("credits"));
    if (state) { renderBar(); renderEuro(true); renderTrucks(); }
  }

  function setup() {
    setLang(pickLang());
    $("bg").src = S.background;
    stage.style.width = S.width + "px";
    stage.style.height = S.height + "px";
    $("cables").style.setProperty("--dc", S.dc.color);
    $("euro-coin").innerHTML = ICONS.coin;

    var svg = $("hotspots");
    svg.setAttribute("viewBox", "0 0 " + S.width + " " + S.height);
    $("cables").setAttribute("viewBox", "0 0 " + S.width + " " + S.height);

    S.tiles.forEach(function (t, i) {
      var p = polygon(tilePoints(t), "tile free");
      p.dataset.tile = i;
      p.addEventListener("click", function () { placeBuilding(i); });
      svg.appendChild(p);
    });

    S.hotspots.forEach(function (h) {
      var p = polygon(h.points, "click");
      p.dataset.id = h.id;
      p.addEventListener("click", function () { if (canInteract()) openDialog(h.open); });
      svg.appendChild(p);
    });

    S.labels.forEach(function (l) {
      var el = document.createElement("div");
      el.className = "panel map-label";
      el.dataset.id = l.id;
      el.style.left = l.x + "px";
      el.style.top = l.y + "px";
      el.innerHTML = (ICONS[l.icon] || "") + "<span></span>";
      $("labels-layer").appendChild(el);
    });

    S.buildings.forEach(function (b) {
      var btn = document.createElement("button");
      btn.className = "build-item";
      btn.dataset.id = b.id;
      var thumb = document.createElement("span");
      thumb.className = "thumb";
      thumb.appendChild(buildingGraphic(b));
      var name = document.createElement("span");
      name.className = "name";
      var count = document.createElement("span");
      count.className = "count";
      btn.appendChild(thumb);
      btn.appendChild(name);
      btn.appendChild(count);
      btn.addEventListener("click", function () { selectBuilding(b.id); });
      $("build-list").appendChild(btn);
    });

    var close = document.createElement("button");
    close.className = "menu-close";
    close.textContent = "×";
    close.addEventListener("click", closeMenu);
    document.querySelector(".menu-title").appendChild(close);

    // Müll-Ecke: Bild mit der Mitte der Unterkante auf "bin"; fehlt es, bleibt der gezeichnete Kasten
    var bin = $("bin");
    var binImg = new Image();
    binImg.alt = "";
    binImg.onload = function () { bin.classList.add("has-image"); };
    binImg.onerror = function () { binImg.remove(); };
    binImg.src = S.packets.binImage;
    bin.appendChild(binImg);
    bin.style.left = S.packets.bin[0] + "px";
    bin.style.top = S.packets.bin[1] + "px";

    $("start-btn").addEventListener("click", start);
    $("build-btn").addEventListener("click", openMenu);
    $("build-banner").addEventListener("click", closeMenu);
    $("finish-btn").addEventListener("click", function () { if (canInteract()) showFinale(); });
    $("finale-replay").addEventListener("click", reset);
    $("finale-resume").addEventListener("click", closeFinale);
    $("finale-credits").addEventListener("click", function () {
      if ($("finale").classList.contains("credits")) creditsBack(); else showCredits(true);
    });
    $("menu-btn").addEventListener("click", openGameMenu);
    $("gm-resume").addEventListener("click", closeGameMenu);
    $("gm-finish").addEventListener("click", function () { closeGameMenu(); showFinale(); });
    $("gm-credits").addEventListener("click", function () { closeGameMenu(); showFinale(); showCredits(true); state.creditsFromMenu = true; });
    $("gm-language").addEventListener("click", switchLang);
    $("gm-restart").addEventListener("click", reset);
    $("game-menu").addEventListener("click", function (e) { if (e.target === this) closeGameMenu(); });
    $("dialog-backdrop").addEventListener("click", function (e) {
      if (e.target === this && !loadingTimer) dismissDialog();
    });
    stage.addEventListener("click", debugClick, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", fit);
    setInterval(packetTick, 150);
    fit();
    applyTexts();
    reset();
  }

  function buildCredits() {
    var box = $("credits");
    box.innerHTML = "";
    S.credits.people.forEach(function (p) {
      var row = document.createElement("div");
      row.className = "credit";
      var logo = new Image();
      logo.alt = p.org;
      logo.src = p.logo;
      var text = document.createElement("div");
      var name = document.createElement("div");
      name.className = "credit-name";
      name.textContent = p.name;
      var org = document.createElement("div");
      org.className = "credit-org";
      org.textContent = p.org;
      text.appendChild(name);
      text.appendChild(org);
      row.appendChild(logo);
      row.appendChild(text);
      box.appendChild(row);
    });
    var foot = document.createElement("div");
    foot.className = "credit-foot";
    var note = document.createElement("div");
    note.className = "credit-note";
    var parts = S.credits.note.split("{link}");
    note.appendChild(document.createTextNode(parts[0]));
    var a = document.createElement("a");
    a.href = S.credits.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = S.credits.linkText;
    note.appendChild(a);
    note.appendChild(document.createTextNode(parts[1] || ""));
    foot.appendChild(note);
    // QR-Code: fehlt das Bild, verschwindet der Block
    var qr = document.createElement("figure");
    qr.className = "credit-qr";
    var qimg = new Image();
    qimg.alt = S.ui.qrAlt;
    qimg.onerror = function () { qr.remove(); };
    qimg.src = S.credits.qr;
    var cap = document.createElement("figcaption");
    cap.textContent = S.credits.qrCaption;
    qr.appendChild(qimg);
    qr.appendChild(cap);
    foot.appendChild(qr);
    box.appendChild(foot);
  }

  /* ---------- Zustand ---------- */
  function reset() {
    clearTimeout(loadingTimer);
    loadingTimer = null;
    timers.forEach(clearTimeout);
    timers = [];
    euroTimers.forEach(clearTimeout);
    euroTimers = [];
    state = {
      started: false, used: 0, shownEuro: 0, result: null, lossBeforeDc: null,
      placed: {},   // Feld-Nr. -> Gebäude-Exemplar (oder "dc-hub")
      inst: [],     // gebaute Exemplare { key, type, tile, nr, done }
      count: {},    // Typ -> Anzahl gebaut
      selected: null, trucks: 0, dc: false, hub: null, busy: false,
      packets: S.packets.enabled, dismissTo: null, endOffered: false, creditsFromMenu: false
    };
    document.body.classList.remove("started", "building");
    $("build-btn").hidden = true;
    $("finish-btn").hidden = true;
    $("menu-btn").hidden = true;
    closeGameMenu();
    closeMenu();
    closeDialog();
    $("finale").hidden = true;
    showCredits(false);
    $("buildings-layer").innerHTML = "";
    $("cables-grid").innerHTML = "";
    $("cables-dc").innerHTML = "";
    document.querySelectorAll("#fx-layer .sparkle, #fx-layer .packet, #fx-layer .coin, #fx-layer .dc-hub")
      .forEach(function (e) { e.remove(); });
    document.querySelectorAll("#hotspots .building-hit").forEach(function (e) { e.remove(); });
    document.querySelectorAll("#hotspots .tile").forEach(function (p) { p.classList.add("free"); });
    renderMenu();
    recalc(true);
    renderTrucks();
    renderBin();
  }

  function start() {
    state.started = true;
    document.body.classList.add("started");
    $("build-btn").hidden = false;
    $("menu-btn").hidden = false;
    renderBin();
  }

  function canInteract() {
    return state.started && !state.busy && $("dialog-backdrop").hidden && $("finale").hidden &&
      $("game-menu").hidden && !$("build-menu").classList.contains("open");
  }

  /* ---------- Balken und Euro ---------- */
  function renderBar() {
    var u = Math.round(state.used);
    $("solar-fill").style.width = u + "%";
    $("solar-value").textContent = S.ui.percent.replace("{n}", u);
    var L = S.bar.levels;
    var lvl = u < L.low ? "low" : u < L.mid ? "mid" : "high";
    $("solar").dataset.level = lvl;
  }

  /* ---------- Rechenmodell (engine.js) ---------- */
  // Spielstand → Eingaben des White-Paper-Modells. Werte unter S.model in story.js.
  function modelInput() {
    var M = S.model, bessKWh = 0, bessKw = 0;
    instancesOf("batteriespeicher").forEach(function (x) {
      bessKWh += M.battery.kWh + (x.done.extend ? M.battery.extendKWh : 0);
      bessKw += M.battery.kW;
    });
    var halls = instancesOf("gewerbehalle").map(function (x) {
      var noon = !!x.done.shift;
      return { kWh: M.hall.kWh, from: noon ? M.hall.noonFrom : M.hall.from, to: noon ? M.hall.noonTo : M.hall.to,
               dcShare: state.dc && x.done.dcload ? M.hall.dcShare : 0 };
    });
    return { gti: window.PV_GTI, kwp: M.kwp, derate: M.derate, gridKw: M.gridKw, chargerKw: M.chargerKw,
             dow0: M.dow0, bessKWh: bessKWh, bessKw: bessKw, evKWh: state.trucks * M.truckKWh,
             dc: !!state.dc, halls: halls, prices: M.prices };
  }

  // Ein Jahr rechnen (rund 0,1 s); gleiche Zustände kommen aus dem Speicher
  var modelCache = {};
  function compute(input) {
    var key = JSON.stringify(Object.assign({}, input, { gti: null }));
    if (!modelCache[key]) modelCache[key] = window.PARK.run(input);
    return modelCache[key];
  }
  function startResult() {
    var saved = { inst: state.inst, trucks: state.trucks, dc: state.dc };
    state.inst = []; state.trucks = 0; state.dc = false;
    var r = compute(modelInput());
    state.inst = saved.inst; state.trucks = saved.trucks; state.dc = saved.dc;
    return r;
  }

  // Neu rechnen und Balken und Erlös setzen
  function recalc(instant) {
    state.result = compute(modelInput());
    state.used = state.result.usedPct;
    renderBar();
    renderEuro(instant);
  }

  function euroFor(r) { return Math.round(r.euro / 1000) * 1000; }

  function euroText(v) {
    return v.toLocaleString(S.locale, { style: "currency", currency: "EUR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  // Zähler läuft in Stufen auf den neuen Wert
  function renderEuro(instant) {
    var target = euroFor(state.result), from = state.shownEuro;
    var el = $("euro-text");
    var show = function (v) { el.textContent = euroText(v); };
    if (instant || target === from) { state.shownEuro = target; show(target); return; }
    euroTimers.forEach(clearTimeout);
    euroTimers = [];
    var steps = 12;
    for (var i = 1; i <= steps; i++) {
      (function (i) {
        euroTimers.push(setTimeout(function () {
          var v = i === steps ? target : Math.round((from + (target - from) * i / steps) / 1000) * 1000;
          state.shownEuro = v;
          show(v);
        }, i * 90));
      })(i);
    }
    restartAnim($("euro"), "bump");
  }

  function renderTrucks(bump) {
    var el = $("trucks");
    el.hidden = !state.trucks;
    el.innerHTML = ICONS.truck + "<span></span>";
    el.querySelector("span").textContent = S.fleet.label + ": " + state.trucks;
    if (bump) restartAnim(el, "bump");
  }

  function applyEffect(e) {
    if (e && e.flash) restartAnim($("solar"), "flash");
  }

  function mwhText(kwh) { return Math.round(kwh / 1000).toLocaleString(S.locale); }

  // {trucks}, {used}, {usedStart}, {euro}, {euroStart}, {loss}, {lossBefore}, {evSolar} in Texten ersetzen
  function fill(text) {
    var r = state.result, r0 = startResult();
    var v = {
      trucks: state.trucks, used: Math.round(r.usedPct), usedStart: Math.round(r0.usedPct),
      euro: euroText(euroFor(r)), euroStart: euroText(euroFor(r0)),
      loss: mwhText(r.lossKWh), lossBefore: state.lossBeforeDc == null ? "–" : mwhText(state.lossBeforeDc),
      evSolar: r.evKWh > 0 ? Math.round(100 * r.solarToEv / r.evKWh) : 0
    };
    return (text || "").replace(/\{(\w+)\}/g, function (m, k) { return k in v ? v[k] : m; });
  }

  /* ---------- Pop-ups ---------- */
  function openDialog(id) {
    var d = S.dialogs[id];
    if (!d) { console.warn("Dialog fehlt in story.js:", id); return; }
    clearTimeout(loadingTimer);
    loadingTimer = null;
    showBox(d.type, d.title, d.text, d.buttons);
    applyEffect(d.effect);

    var bar = $("dialog-loading");
    bar.hidden = !d.loading;
    bar.classList.remove("run");
    if (d.loading) {
      bar.style.setProperty("--load-ms", d.loading + "ms");
      void bar.offsetWidth;
      bar.classList.add("run");
      loadingTimer = setTimeout(function () {
        loadingTimer = null;
        if (d.next) openDialog(d.next); else closeDialog();
      }, d.loading);
    }
  }

  // Knopf: { label, next | close | action | run (Funktion) | disabled }
  // stacked: Knöpfe ohne "close" untereinander links, Schließen-Knöpfe unten rechts (Gebäude-Pop-ups)
  function showBox(type, title, text, buttons, stacked) {
    var box = $("dialog");
    box.className = "panel dialog" + (type === "error" ? " error" : "");
    // Pop-Animation bei jedem neuen Kasten neu starten
    box.style.animation = "none";
    void box.offsetWidth;
    box.style.animation = "";
    $("dialog-title").textContent = fill(title);
    $("dialog-text").textContent = fill(text);
    $("dialog-loading").hidden = true;
    state.dismissTo = null;
    var wrap = $("dialog-buttons");
    wrap.innerHTML = "";
    wrap.classList.toggle("stacked", !!stacked);
    var actions = document.createElement("div");
    actions.className = "actions";
    if (stacked) wrap.appendChild(actions);
    (buttons || []).forEach(function (b) {
      var btn = document.createElement("button");
      btn.className = "pixel-btn" + (b.close ? " secondary" : "");
      btn.textContent = b.label;
      btn.disabled = !!b.disabled;
      btn.addEventListener("click", function () {
        if (b.run) b.run();
        else if (b.action) runAction(b.action);
        else if (b.next) openDialog(b.next);
        else dismissDialog();
      });
      (stacked && !b.close ? actions : wrap).appendChild(btn);
    });
    $("dialog-backdrop").hidden = false;
  }

  function closeDialog() {
    clearTimeout(loadingTimer);
    loadingTimer = null;
    state.dismissTo = null;
    $("dialog-backdrop").hidden = true;
  }

  // Vom Publikum weggeklickt (Esc, Hintergrund, Schließen-Knopf). Ist ein Folge-Pop-up gesetzt
  // (Speicher nach voller Flotte gebaut → Gleichstrom-Angebot), kommt es trotzdem.
  function dismissDialog() {
    var to = state.dismissTo;
    closeDialog();
    if (to) openDialog(to);
    else if (!state.endOffered && allDone()) {
      state.endOffered = true;
      openDialog("ende");
    }
  }

  // Nichts mehr zu tun: alles auf Maximum gebaut, alle Aktionen erledigt, volle Flotte, Gleichstromnetz steht
  function allDone() {
    if (!state.dc || state.trucks < S.fleet.max) return false;
    var built = S.buildings.every(function (b) { return (state.count[b.id] || 0) >= (b.max || 1); });
    return built && state.inst.every(function (x) {
      return (findBuilding(x.type).actions || []).every(function (a) { return x.done[a.id]; });
    });
  }

  /* ---------- Aktionen aus Pop-up-Knöpfen ---------- */
  function runAction(name) {
    if (name === "fleet") growFleet();
    else if (name === "dc") connectDc();
    else if (name === "finish") showFinale();
    else console.warn("Unbekannte Aktion:", name);
  }

  function growFleet() {
    state.trucks = Math.min(S.fleet.max, state.trucks + S.fleet.step);
    renderTrucks(true);
    recalc();
    var lp = instancesOf(S.fleet.building)[0];
    if (lp) glow(lp);
    if (state.trucks < S.fleet.max) openDialog("ladepark");
    else offerDc();
  }

  // Volle Flotte: Gleichstromnetz anbieten, oder sagen, dass der Speicher fehlt
  function offerDc() {
    if (state.dc) { closeDialog(); return; }
    openDialog(state.count[S.dc.requires] ? "dc-angebot" : "dc-braucht-speicher");
  }

  function dcReady() {
    return !state.dc && state.trucks >= S.fleet.max && !!state.count[S.dc.requires];
  }

  function instancesOf(type) {
    return state.inst.filter(function (x) { return x.type === type; });
  }

  function tileOf(inst) { return S.tiles[inst.tile]; }

  // Gebäude ans Gleichstromnetz: Arm vom Knoten, graues Kabel weg
  function attachDc(inst) {
    var g = document.querySelector('#cables-grid g[data-id="' + inst.key + '"]');
    if (g) g.classList.add("gone");
    var arm = cable(state.hub, tileOf(inst), null, true);
    $("cables-dc").appendChild(arm);
    drawIn(arm);
  }

  function connectDc() {
    if (!dcReady()) { closeDialog(); return; }
    closeDialog();
    state.lossBeforeDc = state.result.lossKWh;
    state.dc = true;
    state.busy = true;

    var members = state.inst.filter(function (x) { return S.dc.connects.indexOf(x.type) >= 0; });
    var ends = [S.cables.pv].concat(members.map(tileOf));
    state.hub = hubPoint(ends);
    var pvArm = cable(state.hub, S.cables.pv, null, true);
    $("cables-dc").appendChild(pvArm);
    drawIn(pvArm);
    members.forEach(attachDc);

    // Knoten über den Gebäuden, damit ihn kein Gebäude davor verdeckt
    var node = document.createElement("div");
    node.className = "dc-hub";
    node.textContent = "DC";
    node.style.left = state.hub[0] + "px";
    node.style.top = state.hub[1] + "px";
    $("fx-layer").appendChild(node);

    later(function () {
      sparkle(S.cables.pv);
      members.forEach(function (m) { glow(m); });
      recalc();
      restartAnim($("solar"), "flash");
    }, 900);
    later(function () {
      state.busy = false;
      $("finish-btn").hidden = false;
      // verglichen wird, was im Text steht (ganze MWh), damit nie „594 → 594 weniger“ erscheint
      var fewer = Math.round(state.result.lossKWh / 1000) < Math.round(state.lossBeforeDc / 1000);
      openDialog(fewer ? "dc-fertig" : "dc-fertig-mehr");
    }, 3300);
  }

  // Mitte des Sterns: freies Feld, das dem Schwerpunkt der Enden am nächsten liegt (sichtbar, nicht
  // unter einem Gebäude). Das Feld gilt danach als belegt. Ist keins frei, der Schwerpunkt selbst.
  function hubPoint(ends) {
    var c = [0, 0];
    ends.forEach(function (p) { c[0] += p[0] / ends.length; c[1] += p[1] / ends.length; });
    var best = -1, bestD = Infinity;
    S.tiles.forEach(function (t, i) {
      if (state.placed[i]) return;
      var d = Math.pow(t[0] - c[0], 2) + Math.pow(t[1] - c[1], 2);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best < 0) return [Math.round(c[0]), Math.round(c[1])];
    state.placed[best] = "dc-hub";
    document.querySelector('#hotspots .tile[data-tile="' + best + '"]').classList.remove("free");
    return S.tiles[best];
  }

  /* ---------- Abschluss ---------- */
  // „Weiterspielen“ oder Esc im Abschluss: zurück ins Spiel, der Spielstand bleibt
  // Zurück aus den Credits: kamen sie aus dem Spielmenü, zurück ins Spiel, sonst zum Abschluss
  function creditsBack() {
    if (state.creditsFromMenu) closeFinale(); else showCredits(false);
  }

  function closeFinale() {
    state.creditsFromMenu = false;
    $("finale").hidden = true;
    showCredits(false);
    $("build-btn").hidden = false;
    $("menu-btn").hidden = false;
    $("finish-btn").hidden = !state.dc;
  }

  function renderFinaleLines() {
    var box = $("finale-lines");
    box.innerHTML = "";
    S.finale.lines.forEach(function (l) {
      var div = document.createElement("div");
      div.textContent = fill(l);
      box.appendChild(div);
    });
  }

  function showFinale() {
    closeDialog();
    closeMenu();
    closeGameMenu();
    renderFinaleLines();
    showCredits(false);
    state.creditsFromMenu = false;
    $("build-btn").hidden = true;
    $("finish-btn").hidden = true;
    $("menu-btn").hidden = true;
    $("finale").hidden = false;
  }

  /* ---------- Spielmenü ---------- */
  // Nicht während Ladebalken, Gleichstrom-Animation oder Abschluss
  function openGameMenu() {
    if (!state.started || state.busy || loadingTimer || !$("finale").hidden) return;
    closeDialog();
    closeMenu();
    $("game-menu").hidden = false;
  }

  function closeGameMenu() { $("game-menu").hidden = true; }

  function showCredits(on) {
    $("finale").classList.toggle("credits", on);
    $("finale-title").textContent = on ? S.credits.title : S.finale.title;
    $("finale-credits").textContent = on ? S.finale.back : S.finale.credits;
  }

  /* ---------- Kabel ---------- */
  // Weg von a nach b entlang der beiden Iso-Achsen, damit Kabel zum Raster passen: erst entlang
  // (2:1), dann entlang (2:-1). Für die grauen Kabel heißt das: ins Umspannwerk geht es zuletzt
  // nach rechts oben, ohne darüber hinauszuschießen.
  function isoPath(a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var u = (dx / 2 + dy) / 2;
    var c = [Math.round(a[0] + 2 * u), Math.round(a[1] + u)];
    return "M" + a.join(",") + " L" + c.join(",") + " L" + b.join(",");
  }

  function cable(a, b, id, dc) {
    var g = svgEl("g", { "class": "cable" });
    if (id) g.dataset.id = id;
    var d = isoPath(a, b);
    ["outline", "core"].forEach(function (cls) { g.appendChild(svgEl("path", { d: d, "class": cls })); });
    if (dc) later(function () { g.appendChild(svgEl("path", { d: d, "class": "flow" })); }, 900);
    return g;
  }

  // Kabel einblenden, als würde es verlegt: Strichlänge = Weglänge, Versatz läuft auf 0
  function drawIn(g) {
    g.querySelectorAll("path").forEach(function (p) {
      var len = Math.ceil(p.getTotalLength());
      p.style.strokeDasharray = len;
      p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 900, easing: "steps(12)", fill: "forwards" });
    });
  }

  function sparkle(p) {
    var el = document.createElement("div");
    el.className = "sparkle";
    el.style.left = p[0] + "px";
    el.style.top = p[1] + "px";
    el.innerHTML = ICONS.star;
    el.addEventListener("animationend", function () { el.remove(); });
    $("fx-layer").appendChild(el);
  }

  // Gebäude leuchtet kurz auf, dazu ein Stern darüber
  function glow(inst) {
    restartAnim(inst.el, "glow");
    var t = tileOf(inst);
    sparkle([t[0], t[1] - 70]);
  }

  /* ---------- Strompakete und Münzen ---------- */
  function renderBin() {
    var on = state.started && state.packets;
    $("bin").hidden = !on;
  }

  // Alle 150 ms vielleicht ein Paket. Genutzt (Anteil = Balken) → Münze in die Euro-Leiste, sonst Müll-Ecke.
  function packetTick() {
    if (!state.started || !state.packets || document.hidden) return;
    if (document.querySelectorAll("#fx-layer .packet, #fx-layer .coin").length > 40) return;
    if (Math.random() < 0.3) spawnPacket(Math.random() < state.used / 100);
  }

  function spawnPacket(used) {
    var f = S.packets.from, t = Math.random();
    var x0 = f[0][0] + (f[1][0] - f[0][0]) * t, y0 = f[0][1] + (f[1][1] - f[0][1]) * t;
    var target = used ? S.packets.coin : [S.packets.bin[0] + (Math.random() - 0.5) * 40, S.packets.bin[1] - 96];
    var el = document.createElement("div");
    el.className = used ? "coin" : "packet";
    if (used) el.innerHTML = ICONS.coin;
    el.style.left = x0 + "px";
    el.style.top = y0 + "px";
    $("fx-layer").appendChild(el);
    var dx = target[0] - x0, dy = target[1] - y0;
    var lift = used ? -40 : -70;
    var anim = el.animate([
      { transform: "translate(0,0) rotate(0deg)" },
      { transform: "translate(" + dx * 0.45 + "px," + (dy * 0.2 + lift) + "px) rotate(" + (used ? 0 : 180) + "deg)", offset: 0.45 },
      { transform: "translate(" + dx + "px," + dy + "px) rotate(" + (used ? 0 : 360) + "deg)", opacity: 0.7 }
    ], { duration: 1300 + Math.random() * 500, easing: used ? "ease-out" : "ease-in" });
    anim.onfinish = function () {
      el.remove();
      restartAnim(used ? $("euro") : $("bin"), used ? "ping" : "gulp");
    };
  }

  /* ---------- Bauen ---------- */
  function findBuilding(id) {
    return S.buildings.filter(function (x) { return x.id === id; })[0];
  }

  function setMenuOpen(open) {
    var m = $("build-menu");
    m.classList.toggle("open", open);
    m.setAttribute("aria-hidden", String(!open));
    m.inert = !open;
  }

  // Menü: Anzahl gebaut / möglich, voll = ausgegraut
  function renderMenu() {
    S.buildings.forEach(function (b) {
      var btn = document.querySelector('.build-item[data-id="' + b.id + '"]');
      var n = state.count[b.id] || 0, max = b.max || 1;
      btn.disabled = n >= max;
      btn.querySelector(".count").textContent = max > 1 ? n + "/" + max : "";
    });
  }

  function openMenu() {
    if (!canInteract()) return;
    selectBuilding(null);
    setMenuOpen(true);
    $("build-btn").hidden = true;
  }

  // Menü zu, Bauauswahl aufheben, "Bauen" wieder zeigen
  function closeMenu() {
    setMenuOpen(false);
    selectBuilding(null);
    $("build-btn").hidden = !state.started || !$("finale").hidden;
  }

  // Gebäude gewählt: Menü klappt ein, damit alle Felder frei sind; das Banner sagt, was gebaut wird
  function selectBuilding(id) {
    if (id && (state.count[id] || 0) >= (findBuilding(id).max || 1)) return;
    state.selected = id;
    document.body.classList.toggle("building", !!id);
    var banner = $("build-banner");
    banner.hidden = !id;
    if (!id) return;
    setMenuOpen(false);
    var free = S.tiles.length - Object.keys(state.placed).length;
    banner.textContent = free
      ? S.ui.buildBanner.replace("{name}", findBuilding(id).name)
      : S.ui.noTiles;
  }

  function placeBuilding(i) {
    if (!state.selected || state.placed[i] || !$("dialog-backdrop").hidden) return;
    var b = findBuilding(state.selected);
    var t = S.tiles[i];
    var nr = (state.count[b.id] || 0) + 1;
    var inst = { key: "b" + state.inst.length, type: b.id, tile: i, nr: nr, done: {} };
    state.inst.push(inst);
    state.count[b.id] = nr;
    state.placed[i] = inst;
    document.querySelector('#hotspots .tile[data-tile="' + i + '"]').classList.remove("free");
    renderMenu();

    // Unterkante des Bildes auf der unteren Spitze der Raute, Mitte auf der Mitte; dx/dy zum Feinjustieren
    var el = buildingGraphic(b, b.width || S.tile.halfWidth * 2);
    el.className = "placed";
    el.style.left = (t[0] + (b.dx || 0)) + "px";
    el.style.top = (t[1] + S.tile.halfHeight + (b.dy || 0)) + "px";
    el.style.zIndex = t[1];
    $("buildings-layer").appendChild(el);
    inst.el = el;

    // Klickfläche: die Raute, 60 px nach oben verlängert. Liegt unter den festen Hotspots,
    // damit Umspannwerk und PV-Feld bei Überlappung gewinnen.
    var hw = S.tile.halfWidth, hh = S.tile.halfHeight, up = 60;
    var hit = polygon([[t[0] - hw, t[1]], [t[0] - hw, t[1] - up], [t[0], t[1] - hh - up],
      [t[0] + hw, t[1] - up], [t[0] + hw, t[1]], [t[0], t[1] + hh]], "click building-hit");
    hit.dataset.type = b.id;
    hit.addEventListener("click", function () { if (canInteract()) openBuilding(inst); });
    // Reihenfolge nach Bildtiefe: Gebäude weiter vorn (größeres y) liegen oben und gewinnen bei Überlappung
    hit.dataset.y = t[1];
    var svg = $("hotspots");
    var before = [].filter.call(svg.querySelectorAll("polygon.click"), function (p) {
      return !p.classList.contains("building-hit") || +p.dataset.y > t[1];
    })[0];
    svg.insertBefore(hit, before || null);

    // graues Kabel zum Umspannwerk; steht das Gleichstromnetz schon, hängen Speicher gleich dort
    if (state.dc && S.dc.connects.indexOf(b.id) >= 0) attachDc(inst);
    else {
      var g = cable(t, S.cables.substation, inst.key, false);
      $("cables-grid").appendChild(g);
      drawIn(g);
    }

    if (b.id === S.fleet.building) {
      state.trucks = S.fleet.start;
      renderTrucks(true);
    }

    closeMenu();
    recalc();
    // Speicher kommt nach voller Flotte: direkt danach das Gleichstromnetz anbieten
    var ready = b.id === S.dc.requires && dcReady();
    var name = b.name + ((b.max || 1) > 1 ? " " + nr : "");
    showBox("info", name, b.comment, [ready ? { label: S.ui.next, next: "dc-angebot" } : { label: S.ui.next, close: true }]);
    if (ready) state.dismissTo = "dc-angebot"; // auch Esc/Hintergrund führen zum Angebot
  }

  function openBuilding(inst) {
    glow(inst);
    if (inst.type === S.fleet.building) {
      if (state.trucks < S.fleet.max) openDialog("ladepark");
      else if (!state.dc) offerDc();
      else openDialog("ladepark-voll");
      return;
    }
    showBuildingDialog(inst);
  }

  // Pop-up eines Gebäudes mit seinen noch offenen Aktionen
  function showBuildingDialog(inst, text) {
    var b = findBuilding(inst.type);
    var open = (b.actions || []).filter(function (a) { return !inst.done[a.id]; });
    var buttons = open.map(function (a) {
      var locked = a.needsDc && !state.dc;
      return { label: a.label, disabled: locked, run: function () { doAction(inst, a); } };
    });
    buttons.push({ label: S.ui.close, close: true });
    var name = b.name + ((b.max || 1) > 1 ? " " + inst.nr : "");
    showBox("info", name, text || (open.length ? S.buildingAsk : S.buildingDone), buttons, true);
  }

  function doAction(inst, a) {
    if (inst.done[a.id] || (a.needsDc && !state.dc)) return;
    inst.done[a.id] = true;
    if (a.dcArm) attachDc(inst);
    glow(inst);
    recalc();
    showBuildingDialog(inst, a.done);
  }

  /* ---------- Tastatur und Editiermodus ---------- */
  function onKey(e) {
    var k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === "escape") {
      if (!$("dialog-backdrop").hidden) { if (!loadingTimer) dismissDialog(); }
      else if (!$("finale").hidden && $("finale").classList.contains("credits")) creditsBack();
      else if (!$("finale").hidden) closeFinale();
      else if (!$("game-menu").hidden) closeGameMenu();
      else if ($("build-menu").classList.contains("open") || state.selected) closeMenu();
      else openGameMenu();
    } else if (k === "r") {
      reset();
    } else if (k === "m") {
      if (state.started && !state.busy && !loadingTimer && $("finale").hidden) showFinale();
    } else if (k === "p" && state.started) {
      state.packets = !state.packets;
      renderBin();
    } else if (k === "d") {
      var on = document.body.classList.toggle("debug");
      $("debug-panel").hidden = !on;
      $("debug-panel").textContent = "Editiermodus: Klick zeigt Koordinaten [x, y]";
    } else if ((k === "enter" || k === " ") && !state.started) {
      e.preventDefault();
      start();
    }
  }

  function debugClick(ev) {
    if (!document.body.classList.contains("debug")) return;
    var p = toStage(ev);
    var txt = "[" + p[0] + ", " + p[1] + "]";
    var panel = $("debug-panel");
    panel.textContent = "Klick bei " + txt;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(function () { panel.textContent = "Klick bei " + txt + "  (kopiert)"; }, function () {});
    }
  }

  setup();
})();
