/*
 * story.js – alles, was die Story ausmacht: Texte, Klickflächen, Bauplätze, Gebäude, Effekte.
 * Koordinaten sind Pixel im Hintergrundbild (1672 × 941). Mit Taste D im Spiel siehst du
 * die Klickflächen und bekommst die Koordinaten eines Klicks angezeigt.
 *
 * Neuer Story-Schritt: einen Eintrag unter "dialogs" anlegen und von einem Button
 * ("next") oder einer Klickfläche ("open") darauf zeigen.
 */
window.STORY = {
  // Sprache dieser Datei. Englisch steht in story-en.js (nur Texte, gleiche Schlüssel) und überschreibt diese hier.
  lang: "de",
  locale: "de-DE", // Zahlen- und Euro-Format
  background: "assets/start.png",
  width: 1672,
  height: 941,

  mission: "Mission: Baue einen Energiepark",
  startButton: "START",

  // Balken oben links: Anteil genutzter Solarstrom in Prozent (0–100). Er wächst mit jedem Schritt.
  bar: { label: "Genutzter Solarstrom", start: 5 },

  // Euro-Leiste: Erlös pro Jahr, aus dem Balken abgeleitet (Story-Werte, keine Wirtschaftlichkeitsrechnung).
  // Startanteil wird eingespeist (feedInCt), alles darüber vor Ort verkauft (localCt). Werte aus dem
  // White Paper „Einspeisen oder verkaufen“: Einspeisung 2025 im Mittel 4,5 ct/kWh, vor Ort 15–25 ct/kWh.
  euro: { label: "Erlös pro Jahr", energyKWh: 8000000, feedInCt: 4.5, localCt: 20 },

  // Schilder auf der Karte (x, y = linke obere Ecke). Sie stehen nur auf dem Startbild und verschwinden mit START;
  // danach führt der Klick auf PV-Feld und Umspannwerk zu denselben Pop-ups.
  labels: [
    { id: "pv", icon: "sun", text: "PV 8 MWp", x: 262, y: 385 },
    { id: "netz", icon: "bolt", text: "Netzanschluss 1,4 MW", x: 1040, y: 285 }
  ],

  // Klickflächen auf dem Bild (Polygon-Punkte als [x, y])
  hotspots: [
    { id: "pv-feld", open: "pv",
      points: [[0, 350], [405, 182], [1012, 322], [830, 455], [215, 822], [0, 640]] },
    { id: "umspannwerk", open: "netz",
      points: [[1468, 345], [1672, 345], [1672, 525], [1468, 525]] }
  ],

  // Pop-ups. type: "info" (Standard) oder "error".
  // buttons: { label, next: "<dialog-id>" } oder { label, close: true }
  //          oder { label, action: "fleet" | "dc" | "finish" } (Flotte +5, Gleichstrom verbinden, Mission abschließen)
  // {trucks}, {used}, {usedStart}, {euro}, {euroStart} im Text werden durch die aktuellen Werte ersetzt
  // loading: Millisekunden Ladebalken, danach automatisch weiter zu "next"
  // effect: { used: +Prozentpunkte, flash: true } wird beim Öffnen ausgeführt
  dialogs: {
    "netz": {
      title: "Netzanschluss",
      text: "Dein Netzanschluss: 1,4 MW. Dein PV-Park: 8 MWp.",
      buttons: [{ label: "Netzanschluss erhöhen", next: "netz-antrag" }, { label: "Abbrechen", close: true }]
    },
    "netz-antrag": {
      title: "Netzanschluss",
      text: "Antrag wird an den Netzbetreiber gestellt …",
      loading: 2500,
      next: "netz-ergebnis"
    },
    "netz-ergebnis": {
      type: "error",
      title: "Antwort vom Netzbetreiber",
      text: "Netzanschlusserhöhung möglich in 5 Jahren.",
      effect: { flash: true },
      buttons: [{ label: "OK", close: true }]
    },
    "pv": {
      title: "PV-Park",
      text: "Hier sind deine 8 MWp.",
      buttons: [{ label: "Fläche reduzieren", next: "pv-fehler" }, { label: "Fläche erhöhen", next: "pv-mehr" },
                { label: "Abbrechen", close: true }]
    },
    "pv-mehr": {
      type: "error",
      title: "Fehler",
      text: "Mehr Fläche, gleicher Netzanschluss: noch mehr Solarstrom landet im Müll.",
      effect: { flash: true },
      buttons: [{ label: "OK", close: true }]
    },
    "pv-fehler": {
      type: "error",
      title: "Fehler",
      text: "Investor unglücklich.",
      effect: { flash: true },
      buttons: [{ label: "OK", close: true }]
    },
    "ladepark": {
      title: "E-Lkw-Ladepark",
      text: "Deine Flotte: {trucks} E-Lkw.",
      buttons: [{ label: "Flotte vergrößern: +5 Lkw", action: "fleet" }, { label: "Schließen", close: true }]
    },
    "ladepark-voll": {
      title: "E-Lkw-Ladepark",
      text: "Deine Flotte: {trucks} E-Lkw. Alle laden mit deinem Solarstrom.",
      buttons: [{ label: "OK", close: true }]
    },
    "dc-angebot": {
      title: "Neu verfügbar: Gleichstromnetz",
      text: "PV, Speicher und Ladepark direkt mit Gleichstrom verbinden: am Umspannwerk vorbei.",
      buttons: [{ label: "Direkt verbinden", action: "dc" }, { label: "Später", close: true }]
    },
    "dc-braucht-speicher": {
      title: "Neu verfügbar: Gleichstromnetz",
      text: "Dafür brauchst du noch einen Batteriespeicher.",
      buttons: [{ label: "OK", close: true }]
    },
    "dc-fertig": {
      title: "Gleichstromnetz verbunden",
      text: "Weniger Umwandlungsverluste.",
      buttons: [{ label: "Weiter", close: true }]
    },
    // Kommt einmal von selbst, wenn nichts mehr zu tun ist (alles gebaut, alle Aktionen erledigt, Gleichstromnetz steht)
    "ende": {
      title: "Alles gebaut",
      text: "Dein Energiepark ist fertig. Mission abschließen?",
      buttons: [{ label: "Mission abschließen", action: "finish" }, { label: "Weiterbauen", close: true }]
    }
  },

  // Bauplätze: Mittelpunkte der gestrichelten Rauten
  tile: { halfWidth: 145, halfHeight: 70 },
  tiles: [
    [865, 600], [1195, 600], [1530, 600],
    [695, 695], [1025, 695], [1362, 695],
    [522, 790], [855, 790], [1195, 790], [1525, 790],
    [350, 885], [687, 885], [1025, 885], [1362, 885]
  ],

  // Baumenü. image: PNG aus tools/prepare_buildings.py; fehlt die Datei, erscheint ein Platzhalter in "color".
  // width: Anzeigebreite in Bildpixeln (290 = eine Raute). dx/dy: Feinjustierung.
  // max: wie oft baubar. effects: Prozentpunkte für den Balken, je Exemplar (1., 2., 3.), damit er nicht zu früh voll ist.
  // actions: Knöpfe beim Klick auf das gebaute Gebäude, je Exemplar einmal. effect: Prozentpunkte.
  //   needsDc: geht erst mit Gleichstromnetz (bis dahin halb durchsichtig); dcArm: hängt das Gebäude ans Gleichstromnetz.
  buildings: [
    { id: "batteriespeicher", name: "Batteriespeicher", image: "assets/buildings/batteriespeicher.png", color: "#8fa3b8",
      width: 290, max: 3, effects: [15, 6, 3],
      comment: "Speicher nimmt Mittagsstrom auf und gibt ihn später ab.",
      actions: [
        { id: "extend", label: "Speicher erweitern", effect: 2, done: "Speicher erweitert. Mehr Mittagsstrom passt rein." }
      ] },
    { id: "gewerbehalle", name: "Gewerbehalle", image: "assets/buildings/gewerbehalle.png", color: "#c0573a",
      width: 290, max: 3, effects: [10, 4, 2],
      comment: "Gewerbehalle verbraucht Solarstrom vor Ort.",
      actions: [
        { id: "shift", label: "Produktion in die Mittagszeit", effect: 2, done: "Produktionsprozesse laufen jetzt mittags, wenn die Sonne scheint." },
        { id: "dcload", label: "Antriebe auf Gleichstrom", effect: 1, needsDc: true, dcArm: true,
          done: "Pumpen, Lüfter und Kompressoren laufen jetzt direkt mit Gleichstrom." }
      ] },
    { id: "ladepark", name: "E-Lkw-Ladepark", image: "assets/buildings/ladepark.png", color: "#3fb0a0",
      width: 380, max: 1, effects: [10], open: "ladepark",
      comment: "DC-Laden aktiviert." }
  ],
  buildingAsk: "Was soll hier passieren?",
  buildingDone: "Hier ist alles erledigt.",

  // Texte der Oberfläche. {name} und {n} werden ersetzt.
  ui: {
    next: "Weiter",
    close: "Schließen",
    closeMenu: "Menü schließen",
    buildBanner: "Baue: {name}. Klicke ein Feld (Esc = abbrechen)",
    noTiles: "Keine freien Felder mehr (Esc)",
    percent: "{n} %",
    buildButton: "Bauen",
    buildTitle: "Bauen",
    buildHint: "Wähle ein Gebäude.",
    qrAlt: "QR-Code zum Spiel online"
  },

  // Spielmenü (Knopf unten rechts oder Esc): wie in alten Spielen
  menu: {
    button: "Menü",
    title: "Menü",
    resume: "Weiterspielen",
    finish: "Mission abschließen",
    credits: "Credits",
    language: "Deutsch / English", // ein Klick wechselt die Sprache
    restart: "Neu starten"
  },

  // Kabel: jedes gebaute Gebäude bekommt ein graues Kabel zum Umspannwerk (Punkt am Boden davor)
  cables: { substation: [1500, 488], pv: [835, 470] },

  // Flotte im Ladepark: Start beim Bau, +step pro Klick bis max. Jede Stufe wirkt mit "effect" auf den Balken.
  fleet: { building: "ladepark", start: 5, step: 5, max: 20, effect: { used: 2 }, label: "E-Lkw" },

  // Gleichstromnetz: kommt bei voller Flotte, braucht einen Speicher. Verbindet PV, alle Speicher und den Ladepark
  // als Stern über einen DC-Knoten. Speicher, die danach gebaut werden, hängen gleich am Gleichstrom.
  dc: { requires: "batteriespeicher", connects: ["batteriespeicher", "ladepark"], effect: { used: 6 },
        color: "#ffb300" },

  // Abschluss: Spielmenü, Taste M oder Knopf „Mission abschließen“ (erscheint nach dem Gleichstromnetz).
  // {usedStart}, {used}, {euroStart}, {euro}, {trucks} werden ersetzt.
  finale: {
    title: "Mission erfüllt",
    lines: [
      "Genutzter Solarstrom: {usedStart} % → {used} %",
      "Erlös: {euroStart} → {euro} pro Jahr",
      "Netzanschluss: immer noch 1,4 MW"
    ],
    finishButton: "Mission abschließen",
    replay: "Nochmal spielen",
    resume: "Weiterspielen",
    credits: "Credits",
    back: "Zurück"
  },

  credits: {
    title: "Credits",
    people: [
      { name: "Dr. Michael Schmitz", org: "HyperSys GmbH", logo: "assets/logos/hypersys.png" },
      { name: "Dr. Kristoffer Möller", org: "Kodnyx UG", logo: "assets/logos/kodnyx.png" }
    ],
    // Zeile mit Link: {link} wird durch den verlinkten Titel ersetzt. Die UTM-Tags zeigen in der Web-Statistik,
    // wer aus dem Spiel kam (Klick) und wer über den QR-Code (Handy).
    note: "Nach dem White Paper {link} (November 2026).",
    linkText: "„Einspeisen oder verkaufen“",
    url: "https://kodnyx.com/whitepaper?utm_source=energiepark-spiel&utm_medium=spiel-link&utm_campaign=eworld-science-slam",
    // QR-Code aufs Spiel online, erzeugt von tools/make_qr.py aus qrUrl nach qr; fehlt die Datei, bleibt der Platz leer
    qr: "assets/qr-spiel.png",
    qrUrl: "https://kodnyx.com/energiepark/?utm_source=energiepark-spiel&utm_medium=qr&utm_campaign=eworld-science-slam",
    qrCaption: "Nachspielen auf dem Handy"
  },

  // Strompakete aus dem PV-Feld: genutzte fliegen als Münzen in die Euro-Leiste, der Rest in die Müll-Ecke.
  // Der Anteil Münzen folgt dem Balken. Taste P schaltet sie an und aus.
  // from: Strecke im PV-Feld, auf der Pakete starten. bin: Müll-Ecke (Mitte der Unterkante des Bildes). coin: Ziel in der Euro-Leiste.
  packets: { enabled: true, from: [[300, 560], [760, 330]], bin: [115, 905], coin: [978, 128],
             binImage: "assets/buildings/muell.png" }
};
