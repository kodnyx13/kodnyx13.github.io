/*
 * story-en.js – englische Texte. Nur Texte: alles andere (Koordinaten, Werte, Bilder) kommt aus story.js.
 * Gleiche Schlüssel wie dort. Listen (labels, buildings, actions, buttons, lines) gehen Eintrag für Eintrag,
 * in derselben Reihenfolge wie in story.js. Fehlt hier ein Text, bleibt der deutsche stehen.
 * Schreibweise: britisch, Dezimalpunkt ("1.4 MW"), Prozent ohne Leerzeichen ("5%").
 */
window.STORY_EN = {
  lang: "en",
  locale: "en-GB",

  mission: "Mission: Build an energy park",
  startButton: "START",
  bar: { label: "Solar power used" },
  euro: { label: "Revenue per year" },

  labels: [
    { text: "PV 8 MWp" },
    { text: "Grid connection 1.4 MW" }
  ],

  dialogs: {
    "netz": {
      title: "Grid connection",
      text: "Your grid connection: 1.4 MW. Your solar park: 8 MWp.",
      buttons: [{ label: "Increase grid connection" }, { label: "Cancel" }]
    },
    "netz-antrag": {
      title: "Grid connection",
      text: "Sending the request to the grid operator …"
    },
    "netz-ergebnis": {
      title: "Reply from the grid operator",
      text: "Grid connection upgrade possible in 5 years.",
      buttons: [{ label: "OK" }]
    },
    "pv": {
      title: "Solar park",
      text: "Here are your 8 MWp.",
      buttons: [{ label: "Reduce area" }, { label: "Add area" }, { label: "Cancel" }]
    },
    "pv-mehr": {
      title: "Error",
      text: "More area, same grid connection: even more solar power goes to waste.",
      buttons: [{ label: "OK" }]
    },
    "pv-fehler": {
      title: "Error",
      text: "Investor unhappy.",
      buttons: [{ label: "OK" }]
    },
    "ladepark": {
      title: "E-truck charging hub",
      text: "Your fleet: {trucks} e-trucks.",
      buttons: [{ label: "Grow fleet: +5 trucks" }, { label: "Close" }]
    },
    "ladepark-voll": {
      title: "E-truck charging hub",
      text: "Your fleet: {trucks} e-trucks. {evSolar} % of their power comes from your park, the rest from the grid at night.",
      buttons: [{ label: "OK" }]
    },
    "dc-angebot": {
      title: "New: DC grid",
      text: "Connect PV, storage and charging hub directly on DC, bypassing the substation.",
      buttons: [{ label: "Connect directly" }, { label: "Later" }]
    },
    "dc-braucht-speicher": {
      title: "New: DC grid",
      text: "You need a battery storage system first.",
      buttons: [{ label: "OK" }]
    },
    "dc-fertig": {
      title: "DC grid connected",
      text: "Fewer conversion losses: {lossBefore} → {loss} MWh per year. Solar, storage and trucks now share DC without a detour.",
      buttons: [{ label: "Next" }]
    },
    "dc-fertig-mehr": {
      title: "DC grid connected",
      text: "Conversion losses: {lossBefore} → {loss} MWh per year. A lot of power still crosses between the DC and the AC side, so there is now one more converter in the way. The more storage, the sooner DC pays off.",
      buttons: [{ label: "Next" }]
    },
    "ende": {
      title: "All built",
      text: "Your energy park is complete. Finish the mission?",
      buttons: [{ label: "Finish mission" }, { label: "Keep building" }]
    }
  },

  buildings: [
    { name: "Battery storage",
      comment: "Storage takes in midday power and releases it later.",
      actions: [
        { label: "Extend storage", done: "Storage extended. More midday power fits in." }
      ] },
    { name: "Industrial building",
      comment: "The industrial building uses solar power on site.",
      actions: [
        { label: "Move production to midday", done: "Production processes now run at midday, when the sun shines." },
        { label: "Motors on DC", done: "Pumps, fans and compressors now run directly on DC. Conversion losses: {loss} MWh per year." }
      ] },
    { name: "E-truck charging hub",
      comment: "DC charging activated." }
  ],
  buildingAsk: "What should happen here?",
  buildingDone: "Everything is done here.",

  ui: {
    next: "Next",
    close: "Close",
    closeMenu: "Close menu",
    buildBanner: "Build: {name}. Click a tile (Esc = cancel)",
    noTiles: "No free tiles left (Esc)",
    percent: "{n}%",
    buildButton: "Build",
    buildTitle: "Build",
    buildHint: "Choose a building.",
    qrAlt: "QR code to the game online"
  },

  menu: {
    button: "Menu",
    title: "Menu",
    resume: "Continue",
    finish: "Finish mission",
    credits: "Credits",
    language: "Deutsch / English",
    restart: "Restart"
  },

  fleet: { label: "E-trucks" },

  finale: {
    title: "Mission complete",
    lines: [
      "Solar power used: {usedStart}% → {used}%",
      "Revenue: {euroStart} → {euro} per year",
      "Grid connection: still 1.4 MW"
    ],
    finishButton: "Finish mission",
    replay: "Play again",
    resume: "Continue",
    credits: "Credits",
    back: "Back"
  },

  credits: {
    title: "Credits",
    note: "Based on the white paper {link} (German, November 2026).",
    linkText: "‘Einspeisen oder verkaufen’",
    qrCaption: "Play again on your phone"
  }
};
