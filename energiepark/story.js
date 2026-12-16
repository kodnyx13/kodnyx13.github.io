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

  // Balken oben links: Anteil genutzter Solarstrom in Prozent, also alles, was nicht abgeregelt wird
  // (vor Ort verbraucht, gespeichert oder eingespeist). Gerechnet von engine.js, siehe "model".
  // levels: unter low rot, unter mid gelb, sonst grün.
  bar: { label: "Genutzter Solarstrom", levels: { low: 55, mid: 80 } },

  // Euro-Leiste: Erlös aus Solarstrom pro Jahr, gerechnet von engine.js (Preise unter model.prices).
  euro: { label: "Erlös pro Jahr" },

  // Rechenmodell: das des White Papers „Einspeisen oder verkaufen“ (engine.js, Sonne pv-2025.js).
  // Jeder Bauschritt rechnet das Jahr 2025 stündlich neu; Balken und Erlös kommen aus dieser Rechnung.
  model: {
    kwp: 8000, derate: 0.86,          // PV 8 MWp, Systemverluste wie im White Paper
    gridKw: 1400, chargerKw: 4000,    // Netzanschluss 1,4 MW (Mittelspannung), Ladeleistung 4 MW
    dow0: 2,                          // 1.1.2025 war ein Mittwoch (0 = Montag)
    // Speicher: 3 Stück mit je einer Erweiterung = 16 MWh und 4,5 MW wie im White Paper
    battery: { kWh: 4000, kW: 1500, extendKWh: 4000 / 3 },
    // Gewerbehalle: 1 GWh im Jahr (3 Hallen = 3 GWh wie im White Paper), Werktagsblock 7 bis 17 Uhr.
    // noonFrom/noonTo: „Produktion in die Mittagszeit“ legt den Block auf 9 bis 16 Uhr, gleiche Energie
    // (nicht im White Paper, Erweiterung fürs Spiel). dcShare: Anteil der Halle, der mit
    // „Antriebe auf Gleichstrom“ direkt am Gleichstromnetz hängt (Annahme fürs Spiel).
    hall: { kWh: 1000000, from: 7, to: 16, noonFrom: 9, noonTo: 15, dcShare: 0.5 },
    // E-Lkw: 1,2 kWh/km × 100.000 km im Jahr (White Paper), 20 Lkw = 2,4 GWh
    truckKWh: 120000,
    // ct/kWh netto: Einspeisung = Marktwert Solar 2025, vor Ort Gewerbe 15 und Ladestrom 25 (White Paper)
    prices: { feedInCt: 4.5, hallCt: 15, chargeCt: 25 }
  },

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
  // {trucks}, {used}, {usedStart}, {euro}, {euroStart}, {loss}, {lossBefore}, {evSolar} im Text werden durch die
  // aktuellen Werte aus engine.js ersetzt (README, „Story ändern“)
  // loading: Millisekunden Ladebalken, danach automatisch weiter zu "next"
  // effect: { flash: true } lässt beim Öffnen den Balken blinken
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
      text: "Deine Flotte: {trucks} E-Lkw. {evSolar} % ihres Stroms kommen aus deinem Park, der Rest nachts aus dem Netz.",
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
      // Zahlen aus engine.js. Das Spiel zeigt "dc-fertig", wenn die Verluste sinken, sonst "dc-fertig-mehr".
      text: "Weniger Umwandlungsverluste: {lossBefore} → {loss} MWh pro Jahr. Solarstrom, Speicher und Lkw tauschen jetzt Gleichstrom ohne Umweg.",
      buttons: [{ label: "Weiter", close: true }]
    },
    "dc-fertig-mehr": {
      title: "Gleichstromnetz verbunden",
      text: "Umwandlungsverluste: {lossBefore} → {loss} MWh pro Jahr. Noch fließt viel Strom zwischen Gleichstrom- und Wechselstromseite, dafür ist jetzt ein Umrichter mehr im Weg. Je mehr Speicher, desto eher lohnt sich Gleichstrom.",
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
  // max: wie oft baubar. actions: Knöpfe beim Klick auf das gebaute Gebäude, je Exemplar einmal.
  //   Die ids "extend", "shift" und "dcload" übersetzt modelInput() in game.js ins Rechenmodell (Speicher größer,
  //   Produktion mittags, Antriebe am Gleichstromnetz). Balken und Erlös rechnet engine.js.
  //   needsDc: geht erst mit Gleichstromnetz (bis dahin halb durchsichtig); dcArm: hängt das Gebäude ans Gleichstromnetz.
  buildings: [
    { id: "batteriespeicher", name: "Batteriespeicher", image: "assets/buildings/batteriespeicher.png", color: "#8fa3b8",
      width: 290, max: 3,
      comment: "Speicher nimmt Mittagsstrom auf und gibt ihn später ab.",
      actions: [
        { id: "extend", label: "Speicher erweitern", done: "Speicher erweitert. Mehr Mittagsstrom passt rein." }
      ] },
    { id: "gewerbehalle", name: "Gewerbehalle", image: "assets/buildings/gewerbehalle.png", color: "#c0573a",
      width: 290, max: 3,
      comment: "Gewerbehalle verbraucht Solarstrom vor Ort.",
      actions: [
        { id: "shift", label: "Produktion in die Mittagszeit", done: "Produktionsprozesse laufen jetzt mittags, wenn die Sonne scheint." },
        { id: "dcload", label: "Antriebe auf Gleichstrom", needsDc: true, dcArm: true,
          done: "Pumpen, Lüfter und Kompressoren laufen jetzt direkt mit Gleichstrom. Umwandlungsverluste: {loss} MWh pro Jahr." }
      ] },
    { id: "ladepark", name: "E-Lkw-Ladepark", image: "assets/buildings/ladepark.png", color: "#3fb0a0",
      width: 380, max: 1, open: "ladepark",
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

  // Flotte im Ladepark: Start beim Bau, +step pro Klick bis max. Ladeenergie je Lkw unter model.truckKWh.
  fleet: { building: "ladepark", start: 5, step: 5, max: 20, label: "E-Lkw" },

  // Gleichstromnetz: kommt bei voller Flotte, braucht einen Speicher. Verbindet PV, alle Speicher und den Ladepark
  // als Stern über einen DC-Knoten. Speicher, die danach gebaut werden, hängen gleich am Gleichstrom.
  // Ab dem Verbinden rechnet engine.js die Gleichstromvariante des White Papers.
  dc: { requires: "batteriespeicher", connects: ["batteriespeicher", "ladepark"], color: "#ffb300" },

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
