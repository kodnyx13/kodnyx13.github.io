/*
 * engine.js – das Rechenmodell des White Papers „Einspeisen oder verkaufen“ im Spiel.
 *
 * Übernommen aus dem Runner des White Papers (Ordner Hypersys_Fachartikel-run, siehe README):
 *   - Energieflussgraph, Wirkungsgrade und gamma() aus graph-model.mjs (DC Explorer),
 *   - Stunden-Fahrweise „feste Reihenfolge“ und Lastprofile aus park.mjs.
 * Rechenweg und Reihenfolge der Rechnungen sind dieselben, damit tools/check_engine.mjs
 * Spiel und Runner Zahl für Zahl vergleichen kann. Weggelassen ist nur, was im Spiel nie
 * vorkommt: Netzladung, preisgeführte Fahrweise, Rückhalt, Netzentgelte.
 * Eine Erweiterung gegenüber dem White Paper: eine Halle kann ihre Produktion in die
 * Mittagszeit legen (anderes Zeitfenster, gleiche Jahresenergie).
 *
 * Klassisches Skript ohne Module, damit das Spiel per Doppelklick läuft. Stellt window.PARK bereit.
 */
(function (root) {
  "use strict";

  /* ---------- Graph (graph-model.mjs) ---------- */
  function makeGraph(name, buses, edgeList) {
    var edges = edgeList.map(function (x, i) {
      return { id: i, from: x[0], to: x[1], label: x[2], eta: x[3], cap: x[4], capRef: x[5] || "input" };
    });
    var out = {};
    edges.forEach(function (e) { (out[e.from] = out[e.from] || []).push(e); });
    var cache = {};
    // Einziger einfacher Pfad von s nach k (Baumeigenschaft). Ergebnis wird gemerkt.
    function pathOf(s, k) {
      var key = s + ">" + k;
      if (cache[key]) return cache[key];
      var found = [];
      (function walk(node, acc, seen) {
        if (node === k) { found.push(acc.slice()); return; }
        (out[node] || []).forEach(function (e) {
          if (!seen[e.to]) {
            var s2 = Object.assign({}, seen); s2[e.to] = true;
            walk(e.to, acc.concat([e]), s2);
          }
        });
      })(s, [], (function () { var o = {}; o[s] = true; return o; })());
      if (found.length !== 1) throw new Error(name + ": expected exactly 1 path " + s + "->" + k + ", got " + found.length);
      return (cache[key] = found[0]);
    }
    return { name: name, buses: buses, edges: edges, pathOf: pathOf };
  }

  // gamma(G, routes): Fluss je Kante, Verluste, Einspeisung je Quelle, Lieferung je Senke (dt = 1 h)
  function gamma(G, routes) {
    var f = new Array(G.edges.length).fill(0);
    var inj = {}, del = {};
    routes.forEach(function (r) {
      var path = G.pathOf(r.s, r.k);
      var etaP = path.reduce(function (p, e) { return p * e.eta; }, 1);
      var flow = r.ref === "snk" ? r.q / etaP : r.q;
      inj[r.s] = (inj[r.s] || 0) + flow;
      path.forEach(function (e) { f[e.id] += flow; flow *= e.eta; });
      del[r.k] = (del[r.k] || 0) + flow;
      r.delivered = flow; // für die Erlösrechnung: was von dieser Route ankommt
    });
    var loss = G.edges.map(function (e) { return f[e.id] * (1 - e.eta); });
    return { f: f, loss: loss, inj: inj, del: del };
  }

  function etaPath(G, s, k) { return G.pathOf(s, k).reduce(function (p, e) { return p * e.eta; }, 1); }

  var AC_DEFAULTS = { gridInterface: 1.00, pvStage: 0.98, bessStage: 0.97, chargerStage: 0.93 };
  var DC_DEFAULTS = { gridInterface: 0.97, pvStage: 0.99, bessStage: 0.975, chargerStage: 0.975 };
  var GRID_TRAFO_ETA = 0.99;
  var DC_LOAD_RECTIFIER = 0.97;
  var INF = Infinity;

  function gridEdges(gridKw) { // Mittelspannung: Trafo in beiden Richtungen
    return [["grid", "pcc", "MV/LV trafo", GRID_TRAFO_ETA, gridKw, "input"],
            ["pcc", "acboard", "MV feed", 1.00, INF, "input"],
            ["acboard", "pcc", "MV feed (export)", 1.00, INF, "input"],
            ["pcc", "gridout", "MV/LV trafo (export)", GRID_TRAFO_ETA, gridKw, "output"]];
  }
  function boardBusEdges(bus, iface, ifaceEta, bldgDcEta) {
    return [["acboard", bus, iface, ifaceEta, INF, "input"],
            [bus, "acboard", iface + " (reverse)", ifaceEta, INF, "input"],
            ["acboard", "bldgac", "AC distribution", 1.00, INF, "input"],
            [bus, "bldgdc", bldgDcEta === 1 ? "DC distribution" : "AC/DC rectifier", bldgDcEta, INF, "input"]];
  }
  function buildAC(site) {
    var p = AC_DEFAULTS;
    return makeGraph("AC-based system", ["acbus", "acboard", "pcc"], gridEdges(site.gridKw).concat(
      boardBusEdges("acbus", "LV switchgear", p.gridInterface, DC_LOAD_RECTIFIER), [
      ["pv", "acbus", "DC/AC inv", p.pvStage, site.pvKwp, "input"],
      ["bess", "acbus", "DC/AC", p.bessStage, site.bessKw, "input"],
      ["acbus", "bess", "AC/DC", p.bessStage, site.bessKw, "output"],
      ["acbus", "ev1", "AC/DC charger", p.chargerStage, site.chargerKw, "output"],
      ["acbus", "ev2", "AC/DC charger", p.chargerStage, site.chargerKw, "output"],
      ["pv", "curtail", "curtailment", 1.00, INF, "input"]]));
  }
  function buildDC(site) {
    var p = DC_DEFAULTS;
    return makeGraph("DC backbone system", ["dcbus", "acboard", "pcc"], gridEdges(site.gridKw).concat(
      boardBusEdges("dcbus", "AC/DC (AFE)", p.gridInterface, 1.00), [
      ["pv", "dcbus", "DC/DC mppt", p.pvStage, site.pvKwp, "input"],
      ["bess", "dcbus", "DC/DC", p.bessStage, site.bessKw, "input"],
      ["dcbus", "bess", "DC/DC", p.bessStage, site.bessKw, "output"],
      ["dcbus", "ev1", "DC/DC dispenser", p.chargerStage, site.chargerKw, "output"],
      ["dcbus", "ev2", "DC/DC dispenser", p.chargerStage, site.chargerKw, "output"],
      ["pv", "curtail", "curtailment", 1.00, INF, "input"]]));
  }

  /* ---------- Lastprofile (park.mjs) ---------- */
  // Gewerbe: Werktagsblock (Standard 7 bis 16 Uhr einschließlich, also 7–17 Uhr), sonst Grundlast.
  // from/to ändern nur das Zeitfenster; die Jahresenergie bleibt gleich.
  function offtakeProfile(annualKwh, dow0, from, to) {
    var p = new Array(8760).fill(0), d, h, t, s = 0;
    for (d = 0; d < 365; d++) {
      var dow = (d + dow0) % 7;
      for (h = 0; h < 24; h++) p[d * 24 + h] = (dow < 5 && h >= from && h <= to) ? 70 : 2;
    }
    for (t = 0; t < 8760; t++) s += p[t];
    for (t = 0; t < 8760; t++) p[t] *= annualKwh / s;
    return p;
  }
  // Laden: Nachtblock 20 bis 5 Uhr, Mittagsfenster 11 bis 14 Uhr, samstags 40, sonntags 20 Prozent
  function evProfile(annualKwh, dow0) {
    var p = new Array(8760).fill(0), d, h, t, s = 0;
    for (d = 0; d < 365; d++) {
      var dow = (d + dow0) % 7, f = dow === 5 ? 0.4 : dow === 6 ? 0.2 : 1.0;
      for (h = 0; h < 24; h++) {
        var kw = 0;
        if (h >= 20 || h <= 4) kw = 80; else if (h === 5) kw = 40; else if (h >= 11 && h <= 13) kw = 45;
        p[d * 24 + h] = kw * f;
      }
    }
    for (t = 0; t < 8760; t++) s += p[t];
    for (t = 0; t < 8760; t++) p[t] *= annualKwh / s;
    return p;
  }

  /* ---------- Fahrweise je Stunde (park.mjs, feste Reihenfolge) ---------- */
  // Reihenfolge: PV → Laden, PV → Gewerbe, Speicher → Laden, Speicher → Gewerbe, Netz → Gewerbe,
  // Netz → Laden, PV → Speicher, PV → Einspeisung, Speicher → Einspeisung, Rest abgeregelt.
  function dispatchHour(G, pvAvail, evDem, acDem, dcDem, soc, cfg) {
    var routes = [], evs = ["ev1", "ev2"], need = { ev1: evDem / 2, ev2: evDem / 2 };
    var gridCap = G.gridCap, exCap = G.exCap;
    var bessFlow = 0, gridUsed = 0, exDel = 0, unserved = 0;
    var sinks = [["bldgac", acDem], ["bldgdc", dcDem]].filter(function (x) { return x[1] > 1e-12; });
    var bneed = {};
    sinks.forEach(function (x) { bneed[x[0]] = x[1]; });
    var i, k, eta, src;

    for (i = 0; i < 2; i++) { k = evs[i]; if (need[k] < 1e-12) continue;
      eta = etaPath(G, "pv", k); src = Math.min(pvAvail, need[k] / eta);
      if (src > 1e-12) { routes.push({ s: "pv", k: k, q: src, ref: "src" }); pvAvail -= src; need[k] -= src * eta; } }
    for (i = 0; i < sinks.length; i++) { k = sinks[i][0]; if (bneed[k] < 1e-12) continue;
      eta = etaPath(G, "pv", k); src = Math.min(pvAvail, bneed[k] / eta);
      if (src > 1e-12) { routes.push({ s: "pv", k: k, q: src, ref: "src" }); pvAvail -= src; bneed[k] -= src * eta; } }
    var avail = function () { return Math.max(0, soc - 0); };
    for (i = 0; i < 2; i++) { k = evs[i]; if (need[k] < 1e-12) continue;
      eta = etaPath(G, "bess", k);
      src = Math.min(need[k] / eta, avail(), cfg.bessKw - bessFlow);
      if (src > 1e-12) { routes.push({ s: "bess", k: k, q: src, ref: "src" }); soc -= src; bessFlow += src; need[k] -= src * eta; } }
    for (i = 0; i < sinks.length; i++) { k = sinks[i][0]; if (bneed[k] < 1e-12) continue;
      eta = etaPath(G, "bess", k);
      src = Math.min(bneed[k] / eta, avail(), cfg.bessKw - bessFlow);
      if (src > 1e-12) { routes.push({ s: "bess", k: k, q: src, ref: "src" }); soc -= src; bessFlow += src; bneed[k] -= src * eta; } }
    for (i = 0; i < sinks.length; i++) { k = sinks[i][0]; if (bneed[k] < 1e-12) continue;
      eta = etaPath(G, "grid", k);
      src = Math.min(bneed[k] / eta, gridCap - gridUsed);
      if (src > 1e-12) { routes.push({ s: "grid", k: k, q: src, ref: "src" }); gridUsed += src; bneed[k] -= src * eta; } }
    for (i = 0; i < 2; i++) { k = evs[i]; if (need[k] < 1e-12) { unserved += Math.max(0, need[k]); continue; }
      eta = etaPath(G, "grid", k);
      src = Math.min(need[k] / eta, gridCap - gridUsed);
      if (src > 1e-12) { routes.push({ s: "grid", k: k, q: src, ref: "src" }); gridUsed += src; need[k] -= src * eta; }
      unserved += Math.max(0, need[k]); }
    if (pvAvail > 1e-12) {
      var etaPvBus = G.pathOf("pv", "bess")[0].eta, etaPvBess = etaPath(G, "pv", "bess");
      src = Math.min(pvAvail, (cfg.eCap - soc) / etaPvBess, (cfg.bessKw - bessFlow) / etaPvBus);
      if (src > 1e-12) { routes.push({ s: "pv", k: "bess", q: src, ref: "src" }); pvAvail -= src; soc += src * etaPvBess; bessFlow += src * etaPvBus; } }
    if (pvAvail > 1e-12 && gridUsed < 1e-12) {
      eta = etaPath(G, "pv", "gridout");
      src = Math.min(pvAvail, (exCap - exDel) / eta);
      if (src > 1e-12) { routes.push({ s: "pv", k: "gridout", q: src, ref: "src" }); pvAvail -= src; exDel += src * eta; } }
    if (cfg.bessExport && gridUsed < 1e-12 && exDel < exCap - 1e-9) {
      eta = etaPath(G, "bess", "gridout");
      src = Math.min((exCap - exDel) / eta, Math.max(0, soc - Math.max(cfg.socFloor, 0)), cfg.bessKw - bessFlow);
      if (src > 1e-12) { routes.push({ s: "bess", k: "gridout", q: src, ref: "src" }); soc -= src; bessFlow += src; exDel += src * eta; } }
    if (pvAvail > 1e-12) routes.push({ s: "pv", k: "curtail", q: pvAvail, ref: "src" });
    var bU = sinks.reduce(function (a, x) { return a + Math.max(0, bneed[x[0]]); }, 0);
    return { routes: routes, unserved: unserved, bldgUnserved: bU };
  }

  /* ---------- Ein Jahr rechnen ---------- */
  // c: { gti[8760], kwp, derate, gridKw, chargerKw, dow0, bessKWh, bessKw, evKWh, dc,
  //      halls: [{ kWh, from, to, dcShare }], prices: { feedInCt, hallCt, chargeCt } }
  function run(c) {
    var site = { gridKw: c.gridKw, pvKwp: c.kwp, bessKw: c.bessKw, chargerKw: c.chargerKw };
    var G = c.dc ? buildDC(site) : buildAC(site);
    G.gridCap = G.edges.filter(function (e) { return e.from === "grid"; })[0].cap;
    G.exCap = G.edges.filter(function (e) { return e.to === "gridout"; })[0].cap;
    var cfg = { eCap: c.bessKWh, bessKw: c.bessKw, bessExport: true, socFloor: 100 };

    var t, h, pv = new Array(8760), ev = evProfile(c.evKWh, c.dow0);
    var acL = new Array(8760).fill(0), dcL = new Array(8760).fill(0);
    for (t = 0; t < 8760; t++) pv[t] = Math.min((c.gti[t] / 1000) * c.kwp * c.derate, c.kwp);
    (c.halls || []).forEach(function (hl) {
      var ac = offtakeProfile(hl.kWh * (1 - hl.dcShare), c.dow0, hl.from, hl.to);
      var dc = offtakeProfile(hl.kWh * hl.dcShare, c.dow0, hl.from, hl.to);
      for (h = 0; h < 8760; h++) { acL[h] += ac[h]; dcL[h] += dc[h]; }
    });

    var soc = c.bessKWh / 2;
    var r = { genKWh: 0, curtailedKWh: 0, exportKWh: 0, importKWh: 0, lossKWh: 0, unservedKWh: 0,
              evKWh: 0, hallKWh: 0, solarToEv: 0, solarToHall: 0, peakImportKw: 0 };
    for (t = 0; t < 8760; t++) {
      var d = dispatchHour(G, pv[t], ev[t], acL[t], dcL[t], soc, cfg);
      var res = gamma(G, d.routes);
      soc += (res.del.bess || 0) - (res.inj.bess || 0);
      var imp = res.inj.grid || 0;
      r.genKWh += pv[t];
      r.evKWh += (res.del.ev1 || 0) + (res.del.ev2 || 0);
      r.hallKWh += (res.del.bldgac || 0) + (res.del.bldgdc || 0);
      r.unservedKWh += d.unserved + d.bldgUnserved;
      r.importKWh += imp; if (imp > r.peakImportKw) r.peakImportKw = imp;
      r.exportKWh += res.del.gridout || 0;
      r.curtailedKWh += res.del.curtail || 0;
      r.lossKWh += res.loss.reduce(function (a, b) { return a + b; }, 0);
      // Solarstrom vor Ort: alles, was aus PV oder Speicher kommt (der Speicher lädt nur aus PV)
      d.routes.forEach(function (rt) {
        if (rt.s === "grid") return;
        if (rt.k === "ev1" || rt.k === "ev2") r.solarToEv += rt.delivered;
        else if (rt.k === "bldgac" || rt.k === "bldgdc") r.solarToHall += rt.delivered;
      });
    }
    var P = c.prices;
    r.usedPct = 100 * (1 - r.curtailedKWh / r.genKWh);
    r.euro = (r.exportKWh * P.feedInCt + r.solarToHall * P.hallCt + r.solarToEv * P.chargeCt) / 100;
    return r;
  }

  root.PARK = { run: run, offtakeProfile: offtakeProfile, evProfile: evProfile };
})(typeof window !== "undefined" ? window : globalThis);
