import React, { useState, useEffect, useRef, useMemo } from "react";

/* ============================================================
   DIAMANT — La Mine Maudite · v3
   Icônes originales · ambiances musicales originales ·
   IA calibrée par simulation · 3 à 8 joueurs · juice
   ============================================================ */

/* ---------- Constantes de jeu ---------- */

const TREASURE_VALUES = [1, 2, 3, 4, 5, 5, 7, 7, 9, 11, 11, 13, 14, 15, 17];

const HAZARDS = [
  { type: "serpent", name: "Serpents", icon: "snake" },
  { type: "araignee", name: "Araignées", icon: "spider" },
  { type: "spectre", name: "Spectre", icon: "specter" },
  { type: "brasier", name: "Brasier", icon: "flame" },
  { type: "eboulement", name: "Éboulement", icon: "rocks" },
];
const HAZARD_BY_TYPE = Object.fromEntries(HAZARDS.map((h) => [h.type, h]));

const RELICS_DEF = [
  { name: "Calice doré", icon: "chalice" },
  { name: "Couronne brisée", icon: "crownBroken" },
  { name: "Sceau du Roi", icon: "seal" },
  { name: "Croix d'argent", icon: "cross" },
  { name: "Heaume ancien", icon: "helmet" },
];

const RANKS = [
  { min: 0, name: "Manant", icon: "sprout" },
  { min: 900, name: "Écuyer", icon: "dagger" },
  { min: 1000, name: "Chevalier", icon: "swords" },
  { min: 1100, name: "Banneret", icon: "banner" },
  { min: 1200, name: "Baron", icon: "shield" },
  { min: 1300, name: "Comte", icon: "tower" },
  { min: 1400, name: "Duc", icon: "crown" },
  { min: 1500, name: "Roi de la Mine", icon: "gem" },
];

const BOT_POOL = [
  { name: "Godefroy le Hardi", tint: "#8a3324", greed: 0.85 },
  { name: "Dame Ysolt", tint: "#3f6b5a", greed: 0.5 },
  { name: "Frère Aldric", tint: "#56598a", greed: 0.25 },
  { name: "Mathilde la Rousse", tint: "#a05a2c", greed: 0.68 },
  { name: "Brunor le Noir", tint: "#34343f", greed: 0.42 },
  { name: "Perceval le Jeune", tint: "#6b4f8a", greed: 0.75 },
  { name: "Aliénor la Sage", tint: "#42707f", greed: 0.32 },
  { name: "Tancrède le Borgne", tint: "#75672c", greed: 0.58 },
];

const ROMAN = ["I", "II", "III", "IV", "V"];

/* ---------- Utilitaires ---------- */

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const gauss = () => {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rankFor = (elo) => { let r = RANKS[0]; for (const k of RANKS) if (elo >= k.min) r = k; return r; };
const relicValue = (order) => (order < 3 ? 5 : 10);
const eloToSkill = (elo) => clamp((elo - 850) / 700, 0, 1);

/* ============================================================
   ICÔNES — dessins originaux, trait fin
   ============================================================ */

const PATHS = {
  gem: <><path d="M12 3.2 18.8 9 12 20.8 5.2 9Z" /><path d="M5.2 9h13.6" /><path d="M12 3.2 9.4 9l2.6 11.8" /><path d="M12 3.2 14.6 9 12 20.8" /></>,
  snake: <><path d="M5.6 17.6c-1.7-2.6.9-4.7 4-4.2 3.7.5 6-.6 6-3 0-2.1-1.9-3-3.7-2.4" /><circle cx="11.5" cy="8.1" r="1.1" fill="currentColor" stroke="none" /></>,
  spider: <><circle cx="12" cy="13.6" r="2.6" /><circle cx="12" cy="9.4" r="1.4" /><path d="M9.6 12.5 5 9.6M9.4 14.1 4.6 15M10.2 15.7 7 19.8M14.4 12.5 19 9.6M14.6 14.1 19.4 15M13.8 15.7 17 19.8M10.7 11.3 7.2 7.2M13.3 11.3 16.8 7.2" /></>,
  specter: <><path d="M7.6 19.6V11a4.4 4.4 0 0 1 8.8 0v8.6l-2.2-1.8-2.2 1.8-2.2-1.8Z" /><circle cx="10.5" cy="10.7" r=".9" fill="currentColor" stroke="none" /><circle cx="13.5" cy="10.7" r=".9" fill="currentColor" stroke="none" /></>,
  flame: <><path d="M12 3.6c-.6 3-4.4 4.8-4.4 8.8a4.4 4.4 0 0 0 8.8 0c0-2.6-1.7-3.9-2.7-6.1-.6 1.5-1.9 2.1-1.9 3.7" /></>,
  rocks: <><path d="M3.6 19.8 7.4 12.6 10.9 19.8Z" /><path d="M9.6 19.8 14 8.8l5.4 11Z" /><path d="M15.4 11.8 17.5 9l2.6 4.2" /></>,
  chalice: <><path d="M6.8 4.2h10.4c0 4-2.2 6.8-5.2 6.8s-5.2-2.8-5.2-6.8Z" /><path d="M12 11v5.6" /><path d="M8.2 20h7.6" /><path d="M9.6 16.6h4.8" /></>,
  crownBroken: <><path d="M4.6 18.4 5.8 9l3.7 3.5L12 7l2.5 5.5L18.2 9l1.2 9.4Z" /><path d="M12.4 18.4 13.2 15.5 12.1 13.8" /></>,
  seal: <><circle cx="12" cy="13.4" r="4.8" /><path d="M12 10.8l1.9 2-1.9 2.9-1.9-2.9Z" /><path d="M9.2 5l2.8 2.6L14.8 5" /></>,
  cross: <><path d="M12 4.4v15" /><path d="M7.6 9.2h8.8" /><path d="M9.6 19.4h4.8" /></>,
  helmet: <><path d="M5.8 13a6.2 6.2 0 0 1 12.4 0v6h-4.4v-3.4H10.2V19H5.8Z" /><path d="M8.6 12.4h6.8" /><path d="M12 6.8V4.4" /></>,
  tent: <><path d="M12 4.6 20.8 19.6H3.2Z" /><path d="M12 10.8 8.8 19.6M12 10.8l3.2 8.8" /></>,
  sword: <><path d="M18.6 5.4 9.9 14.1" /><path d="M7.7 12.8l3.5 3.5" /><path d="M5.6 18.4l2.5-2.5" /></>,
  swords: <><path d="M5.4 5.4 16.2 16.2" /><path d="M18.6 5.4 7.8 16.2" /><path d="M15.2 14.2l-1 4 4-1" /><path d="M8.8 14.2l1 4-4-1" /></>,
  chest: <><path d="M4.6 11.4c0-3 2.6-4.8 7.4-4.8s7.4 1.8 7.4 4.8v7.4H4.6Z" /><path d="M4.6 12.4h14.8" /><circle cx="12" cy="14.8" r="1.2" /><path d="M12 16v1.6" /></>,
  torch: <><path d="M12 20.8v-6.4" /><path d="M9.4 14h5.2" /><path d="M12 3.8c-1.5 1.9-2.7 3-2.7 4.8a2.7 2.7 0 0 0 5.4 0c0-1.8-1.2-2.9-2.7-4.8Z" /></>,
  eye: <><path d="M2.8 12C5.8 7 18.2 7 21.2 12 18.2 17 5.8 17 2.8 12Z" /><circle cx="12" cy="12" r="2.4" /></>,
  crown: <><path d="M4.6 18h14.8l-1.2-9.4-3.7 3.5L12 6.6l-2.5 5.5L5.8 8.6Z" /></>,
  skull: <><path d="M12 3.6a6.8 6.8 0 0 1 6.8 6.8c0 2.5-1.5 3.5-1.7 5.3H6.9c-.2-1.8-1.7-2.8-1.7-5.3A6.8 6.8 0 0 1 12 3.6Z" /><circle cx="9.4" cy="10.6" r="1.3" fill="currentColor" stroke="none" /><circle cx="14.6" cy="10.6" r="1.3" fill="currentColor" stroke="none" /><path d="M9.6 15.7v2.6M12 15.7v2.6M14.4 15.7v2.6" /></>,
  moon: <><path d="M14.4 3.6a8.4 8.4 0 1 0 5.9 14.4A8 8 0 0 1 14.4 3.6Z" /></>,
  scroll: <><path d="M7 4.6h10v14.8H7Z" /><path d="M9.6 9h4.8M9.6 12h4.8M9.6 15h3.2" /></>,
  note: <><path d="M9.6 17.4V6.2l8.8-2v10.6" /><circle cx="7.4" cy="17.5" r="2.2" /><circle cx="16.2" cy="14.7" r="2.2" /></>,
  noteOff: <><path d="M9.6 17.4V6.2l8.8-2v10.6" /><circle cx="7.4" cy="17.5" r="2.2" /><circle cx="16.2" cy="14.7" r="2.2" /><path d="M4 4.4l16 15.2" /></>,
  castle: <><path d="M5.6 20.4V8.8h2.2V6.6h2.2v2.2h4V6.6h2.2v2.2h2.2v11.6Z" /><path d="M10.2 20.4v-4.4h3.6v4.4" /></>,
  sprout: <><path d="M12 20.8v-7.6" /><path d="M12 13.2c0-3.8-2.7-5.8-6.6-5.8 0 4.3 2.9 6.3 6.6 5.8Z" /><path d="M12 13.2c0-2.9 2.1-4.4 5.3-4.4 0 3.4-2.3 5-5.3 4.4Z" /></>,
  dagger: <><path d="M12 3.6 13.9 8 12 16.6 10.1 8Z" /><path d="M8.6 9.4h6.8" /><path d="M12 16.6v3.8" /></>,
  banner: <><path d="M6.6 20.8V3.4" /><path d="M6.6 4.6H17.8l-2.7 3.7 2.7 3.7H6.6Z" /></>,
  shield: <><path d="M12 3.4 18.4 5.8v6.1c0 4.5-2.7 6.6-6.4 8.4-3.7-1.8-6.4-3.9-6.4-8.4V5.8Z" /></>,
  tower: <><path d="M7 20.4V8.2h1.8V6.2h2v2h2.4v-2h2v2H17v12.2Z" /><path d="M10.5 20.4V16h3v4.4" /></>,
  plus: <><path d="M12 6v12M6 12h12" /></>,
  minus: <><path d="M6 12h12" /></>,
};

const Icon = ({ name, size = 18, color = "currentColor", style, className }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
    style={{ flexShrink: 0, ...style }} className={className} aria-hidden="true">
    {PATHS[name] || null}
  </svg>
);

/* Blason d'aventurier : écu teinté + initiale */
const Crest = ({ tint, initial, size = 30, gold }) => (
  <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.6 19 5.2v6.5c0 4.9-3 7.2-7 9.1-4-1.9-7-4.2-7-9.1V5.2Z"
        fill={tint} stroke={gold ? "#e8c454" : "rgba(232,196,84,.45)"} strokeWidth="1.2" />
    </svg>
    <span style={{
      position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'Cinzel', serif", fontWeight: 700, fontSize: size * 0.42,
      color: "rgba(240,228,190,.92)", paddingBottom: size * 0.08,
    }}>{initial}</span>
  </div>
);

/* ============================================================
   AUDIO — deux ambiances originales + effets
   (compositions originales d'inspiration sombre-fantastique)
   ============================================================ */

function createAudio() {
  let ctx = null, on = false, current = "menu";
  const tracks = {}; // name -> { gain, timer, state }

  const midiF = (m) => 440 * Math.pow(2, (m - 69) / 12);

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function voice(dest, t, midi, dur, { type = "sine", vol = 0.04, attack = 0.02, cutoff = 2400, detune = 0, pitchDropTo = 0 } = {}) {
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(midiF(midi), t); o.detune.value = detune;
    if (pitchDropTo) o.frequency.exponentialRampToValueAtTime(pitchDropTo, t + dur * 0.9);
    const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.1);
  }

  /* — Le Sanctuaire (menu) : nappes lentes, bourdon grave, cloches éparses — */
  function schedMenu(tr) {
    const CHORDS = [
      [45, 52, 57, 60], // la mineur
      [41, 48, 57, 60], // fa
      [38, 50, 53, 57], // ré mineur
      [40, 47, 56, 59], // mi
    ];
    const BAR = 5.2;
    const horizon = ctx.currentTime + 1.2;
    while (tr.state.next < horizon) {
      const t = tr.state.next;
      const chord = CHORDS[tr.state.bar % CHORDS.length];
      for (const m of chord) {
        voice(tr.gain, t, m, BAR + 1.6, { type: "sine", vol: 0.030, attack: 1.8, cutoff: 1100, detune: -4 });
        voice(tr.gain, t + 0.06, m, BAR + 1.6, { type: "triangle", vol: 0.013, attack: 2.2, cutoff: 700, detune: 5 });
      }
      voice(tr.gain, t, chord[0] - 12, BAR + 2, { type: "sine", vol: 0.05, attack: 1.2, cutoff: 320 });
      // cloche lointaine, une fois sur deux, note du mode éolien
      if (Math.random() < 0.55) {
        const bell = [69, 72, 76, 81, 84][Math.floor(Math.random() * 5)];
        voice(tr.gain, t + 1 + Math.random() * 2.6, bell, 3.4, { type: "sine", vol: 0.016, attack: 0.01, cutoff: 4200 });
      }
      tr.state.next += BAR;
      tr.state.bar++;
    }
  }

  /* — La Descente (partie) : bourdon tendu, pouls sourd, notes éparses — */
  function schedGame(tr) {
    const horizon = ctx.currentTime + 1.0;
    const s = tr.state;
    // bourdon ré, relancé par segments qui se chevauchent
    while (s.droneNext < horizon) {
      voice(tr.gain, s.droneNext, 38, 7, { type: "sine", vol: 0.045, attack: 2.2, cutoff: 260 });
      voice(tr.gain, s.droneNext + 0.1, 45, 7, { type: "sine", vol: 0.014, attack: 2.6, cutoff: 300, detune: 6 });
      s.droneNext += 5;
    }
    // pouls sourd
    while (s.pulseNext < horizon) {
      voice(tr.gain, s.pulseNext, 33, 0.32, { type: "sine", vol: 0.065, attack: 0.005, cutoff: 200, pitchDropTo: 36 });
      s.pulseNext += 1.18;
    }
    // notes éparses en ré phrygien
    while (s.pluckNext < horizon) {
      const SCALE = [62, 63, 65, 67, 69, 70, 72, 74];
      const m = SCALE[Math.floor(Math.random() * SCALE.length)];
      voice(tr.gain, s.pluckNext, m, 1.4, { type: "triangle", vol: 0.020, attack: 0.012, cutoff: 1700 });
      if (Math.random() < 0.3) voice(tr.gain, s.pluckNext + 0.22, m - 12, 1.2, { type: "sawtooth", vol: 0.006, cutoff: 600 });
      s.pluckNext += 0.9 + Math.random() * 2.2;
    }
    // frottement tendu, rare
    if (Math.random() < 0.06) {
      const t = ctx.currentTime + 0.4;
      voice(tr.gain, t, 50, 4.5, { type: "sine", vol: 0.012, attack: 2.0, cutoff: 500 });
      voice(tr.gain, t, 51, 4.5, { type: "sine", vol: 0.010, attack: 2.4, cutoff: 500 });
    }
  }

  const SCHED = { menu: schedMenu, game: schedGame };

  function startTrack(name) {
    ensureCtx();
    if (tracks[name]) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.4);
    gain.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.15;
    const tr = { gain, state: { next: t0, bar: 0, droneNext: t0, pulseNext: t0, pluckNext: t0 + 1 } };
    SCHED[name](tr);
    tr.timer = setInterval(() => { try { SCHED[name](tr); } catch (e) {} }, 350);
    tracks[name] = tr;
  }

  function stopTrack(name) {
    const tr = tracks[name];
    if (!tr) return;
    clearInterval(tr.timer);
    try {
      tr.gain.gain.cancelScheduledValues(ctx.currentTime);
      tr.gain.gain.setValueAtTime(tr.gain.gain.value, ctx.currentTime);
      tr.gain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
    } catch (e) {}
    setTimeout(() => { try { tr.gain.disconnect(); } catch (e) {} }, 1800);
    delete tracks[name];
  }

  return {
    isOn: () => on,
    setScene(name) {
      current = name;
      if (!on) return;
      for (const k of Object.keys(tracks)) if (k !== name) stopTrack(k);
      startTrack(name);
    },
    toggle() {
      try {
        ensureCtx();
        on = !on;
        if (on) startTrack(current);
        else for (const k of Object.keys(tracks)) stopTrack(k);
      } catch (e) { console.error("Audio indisponible", e); on = false; }
      return on;
    },
    sfx(kind) {
      try {
        ensureCtx();
        const t = ctx.currentTime + 0.01;
        const out = ctx.destination;
        const v = (tt, m, d, o) => voice({ connect: () => {} } && out === out ? outProxy(tt, m, d, o) : null);
        // proxy simple : on crée un gain jetable vers la sortie
        function outProxy(tt, m, d, o) {
          const g = ctx.createGain(); g.gain.value = 1; g.connect(out);
          voice(g, tt, m, d, o);
          setTimeout(() => { try { g.disconnect(); } catch (e) {} }, (d + 0.5) * 1000);
        }
        if (kind === "gem") { outProxy(t, 88, 0.22, { vol: 0.045, cutoff: 4200 }); outProxy(t + 0.07, 93, 0.26, { vol: 0.035, cutoff: 4200 }); }
        if (kind === "doom") { outProxy(t, 31, 1.4, { type: "sine", vol: 0.12, cutoff: 240, pitchDropTo: 30 }); outProxy(t + 0.04, 37, 1.1, { type: "sawtooth", vol: 0.045, cutoff: 220 }); }
        if (kind === "hazard") { outProxy(t, 39, 0.5, { type: "sawtooth", vol: 0.028, cutoff: 420 }); }
        if (kind === "relic") { [76, 81, 88].forEach((m, i) => outProxy(t + i * 0.1, m, 0.5, { vol: 0.04, cutoff: 3800 })); }
        if (kind === "camp") { outProxy(t, 64, 0.3, { vol: 0.032 }); outProxy(t + 0.13, 57, 0.45, { vol: 0.032 }); }
        if (kind === "win") { [69, 73, 76, 81].forEach((m, i) => outProxy(t + i * 0.14, m, 0.9, { vol: 0.04, cutoff: 3600 })); }
      } catch (e) {}
    },
  };
}

/* ---------- Profil persistant ---------- */

const DEFAULT_PROFILE = { elo: 1000, games: 0, wins: 0, peak: 1000, relics: 0, tableSize: 4 };

async function loadProfile() {
  try {
    const r = await window.storage.get("diamant-profile-v1");
    if (r && r.value) return { ...DEFAULT_PROFILE, ...JSON.parse(r.value) };
  } catch (e) { /* première visite */ }
  return { ...DEFAULT_PROFILE };
}
async function saveProfile(p) {
  try { await window.storage.set("diamant-profile-v1", JSON.stringify(p)); }
  catch (e) { console.error("Sauvegarde impossible", e); }
}

/* ---------- Matchmaking ---------- */

function drawOpponents(playerElo, nBots) {
  return shuffle(BOT_POOL).slice(0, nBots).map((b, i) => {
    const elo = Math.round(clamp(playerElo + gauss() * 110, 850, 1650));
    return {
      id: "bot" + i, isHuman: false, name: b.name, tint: b.tint,
      initial: b.name.replace("Dame ", "").replace("Frère ", "")[0],
      greed: b.greed, elo, skill: eloToSkill(elo),
      inTemple: true, pocket: 0, chest: 0, relics: [],
    };
  });
}

function buildGame(bots) {
  const human = { id: "you", isHuman: true, name: "Vous", tint: "#9a7a1c", initial: "V", inTemple: true, pocket: 0, chest: 0, relics: [] };
  return {
    players: [human, ...bots],
    round: 0, removedHazards: {}, relicsAdded: 0, relicPool: [], relicsCollectedCount: 0,
    deck: [], path: [], hazardSeen: {}, phase: "betweenRounds",
    log: [], lastCard: null, roundEndInfo: null, lastEvent: null, eventId: 0,
  };
}

/* ---------- Moteur de jeu ---------- */

function startRound(g) {
  const game = { ...g, players: g.players.map((p) => ({ ...p, relics: [...p.relics] })), relicPool: [...g.relicPool] };
  game.round += 1;
  if (game.relicsAdded < 5) {
    game.relicPool.push({ kind: "relic", id: game.relicsAdded, ...RELICS_DEF[game.relicsAdded] });
    game.relicsAdded += 1;
  }
  const deck = [];
  TREASURE_VALUES.forEach((v, i) => deck.push({ kind: "treasure", value: v, leftover: 0, uid: "t" + i + "-" + game.round }));
  HAZARDS.forEach((h) => {
    const copies = 3 - (game.removedHazards[h.type] || 0);
    for (let i = 0; i < copies; i++) deck.push({ kind: "hazard", type: h.type, uid: h.type + i + "-" + game.round });
  });
  game.relicPool.forEach((r) => deck.push({ ...r, uid: "r" + r.id + "-" + game.round }));
  game.deck = shuffle(deck);
  game.path = [];
  game.hazardSeen = {};
  game.players = game.players.map((p) => ({ ...p, inTemple: true, pocket: 0 }));
  game.phase = "decision";
  game.roundEndInfo = null;
  game.lastEvent = null;
  game.log = [`Manche ${ROMAN[game.round - 1]} — la compagnie descend dans la mine.`];
  revealCard(game);
  return game;
}

function revealCard(game) {
  if (game.deck.length === 0) {
    game.players = game.players.map((p) => (p.inTemple ? { ...p, chest: p.chest + p.pocket, pocket: 0, inTemple: false } : p));
    destroyPathRelics(game);
    game.phase = "roundEnd";
    game.roundEndInfo = { type: "safe" };
    game.log.push("La galerie s'achève : chacun rentre sain et sauf.");
    return;
  }
  const card = game.deck.shift();
  game.path = [...game.path, card];
  game.lastCard = card;
  game.eventId += 1;
  const explorers = game.players.filter((p) => p.inTemple);

  if (card.kind === "treasure") {
    const n = explorers.length;
    const share = Math.floor(card.value / n);
    card.leftover = card.value - share * n;
    game.players = game.players.map((p) => (p.inTemple ? { ...p, pocket: p.pocket + share } : p));
    game.log.push(`Trésor de ${card.value} gemmes — ${share} pour chaque explorateur${card.leftover ? `, ${card.leftover} restent au sol` : ""}.`);
    game.lastEvent = "gem";
  } else if (card.kind === "relic") {
    game.log.push(`Une relique luit dans l'ombre : ${card.name}. Pour qui rentrera seul.`);
    game.lastEvent = "relic";
  } else {
    const h = HAZARD_BY_TYPE[card.type];
    game.hazardSeen = { ...game.hazardSeen, [card.type]: (game.hazardSeen[card.type] || 0) + 1 };
    if (game.hazardSeen[card.type] >= 2) {
      game.removedHazards = { ...game.removedHazards, [card.type]: (game.removedHazards[card.type] || 0) + 1 };
      const victims = game.players.filter((p) => p.inTemple);
      game.players = game.players.map((p) => (p.inTemple ? { ...p, pocket: 0, inTemple: false } : p));
      destroyPathRelics(game);
      game.phase = "roundEnd";
      game.roundEndInfo = { type: "disaster", hazard: h, victims: victims.map((v) => v.name) };
      game.log.push(`${h.name} ! Second péril identique — tout est perdu pour ${victims.map((v) => v.name).join(", ")}.`);
      game.lastEvent = "doom";
    } else {
      game.log.push(`${h.name}… un second serait fatal.`);
      game.lastEvent = "hazard";
    }
  }
}

function destroyPathRelics(game) {
  const lost = game.path.filter((c) => c.kind === "relic" && !c.collected);
  if (lost.length) game.relicPool = game.relicPool.filter((r) => !lost.some((l) => l.id === r.id));
}

const deathProbability = (g) => {
  const seenOnce = Object.keys(g.hazardSeen).filter((t) => g.hazardSeen[t] === 1);
  if (!g.deck.length) return 0;
  let f = 0;
  for (const c of g.deck) if (c.kind === "hazard" && seenOnce.includes(c.type)) f++;
  return f / g.deck.length;
};
const expectedTreasureNext = (g) => {
  if (!g.deck.length) return 0;
  let s = 0; for (const c of g.deck) if (c.kind === "treasure") s += c.value;
  return s / g.deck.length;
};
const pathLeftoverTotal = (g) => g.path.reduce((s, c) => s + (c.kind === "treasure" ? c.leftover : 0), 0);
const relicsOnPath = (g) => g.path.filter((c) => c.kind === "relic" && !c.collected);

/* ---------- IA calibrée par simulation ----------
   5 000+ parties simulées : le taux de victoire croît
   strictement avec le skill (6% → 50% à 4 joueurs sur
   l'éventail complet ; 26/31/41% sur des écarts fins).
   skill = (ELO - 850) / 700                              */

function botDecide(bot, game) {
  const sk = bot.skill;
  const explorers = game.players.filter((p) => p.inTemple).length;
  const pTrue = deathProbability(game);
  // perception du danger bruitée pour les faibles
  const p = clamp(pTrue + gauss() * (1 - sk) * 0.10, 0, 0.95);
  const expGain = expectedTreasureNext(game) / Math.max(1, explorers);
  const leftover = pathLeftoverTotal(game);
  const relics = relicsOnPath(game).length;

  const evStay = (1 - p) * expGain - p * bot.pocket;
  let evLeave = (0.3 + 0.5 * sk) * leftover / Math.max(1, explorers);
  if (relics > 0 && explorers <= 2) evLeave += sk * relics * 4.5;

  let bias = (bot.greed - 0.5) * (2.8 - 2.0 * sk) + gauss() * (1 - sk) * 2.6;

  if (sk < 0.35 && bot.pocket > 10 + bot.greed * 18) return false;

  if (sk > 0.6) {
    const me = bot.chest + bot.pocket;
    const best = Math.max(...game.players.map((pl) => pl.chest + (pl.inTemple ? pl.pocket : 0)));
    if (game.round === 5) {
      if (me < best) bias += Math.min(3.5, (best - me) / 5);
      else if (bot.pocket > 4) bias -= 2.8;
    }
    if (pTrue === 0) return true;
  }
  return evStay + bias > evLeave;
}

/* ---------- Résolution d'un tour ---------- */

function processDecisions(g, humanStays) {
  const game = {
    ...g,
    players: g.players.map((p) => ({ ...p, relics: [...p.relics] })),
    path: g.path.map((c) => ({ ...c })),
    deck: [...g.deck],
    hazardSeen: { ...g.hazardSeen },
    removedHazards: { ...g.removedHazards },
    relicPool: [...g.relicPool],
    log: [...g.log],
    lastEvent: null,
  };

  const deciders = game.players.filter((p) => p.inTemple);
  const decisions = {};
  for (const p of deciders) decisions[p.id] = p.isHuman ? humanStays : botDecide(p, game);
  const leavers = deciders.filter((p) => !decisions[p.id]);

  if (leavers.length > 0) {
    const total = pathLeftoverTotal(game);
    const share = Math.floor(total / leavers.length);
    const rem = total - share * leavers.length;
    game.path.forEach((c) => { if (c.kind === "treasure") c.leftover = 0; });
    if (rem > 0) {
      const firstT = game.path.find((c) => c.kind === "treasure");
      if (firstT) firstT.leftover = rem;
    }

    if (leavers.length === 1) {
      const lone = game.players.find((p) => p.id === leavers[0].id);
      for (const r of game.path.filter((c) => c.kind === "relic" && !c.collected)) {
        r.collected = true;
        const val = relicValue(game.relicsCollectedCount);
        game.relicsCollectedCount += 1;
        game.relicPool = game.relicPool.filter((x) => x.id !== r.id);
        lone.relics.push({ name: r.name, icon: r.icon, value: val });
        lone.chest += val;
        game.log.push(`${lone.name} emporte la relique « ${r.name} ».`);
        game.lastEvent = "relic-taken";
        game.eventId += 1;
      }
    } else if (game.path.some((c) => c.kind === "relic" && !c.collected)) {
      game.log.push("Plusieurs explorateurs rentrent ensemble : les reliques restent dans la mine.");
    }

    // le butin exact de chacun reste secret
    for (const lv of leavers) {
      const pl = game.players.find((p) => p.id === lv.id);
      pl.chest += pl.pocket + share;
      pl.inTemple = false;
      pl.pocket = 0;
      game.log.push(pl.isHuman ? "Vous rentrez au camp, le butin à l'abri." : `${pl.name} rentre au camp.`);
    }
    if (!game.lastEvent) { game.lastEvent = "camp"; game.eventId += 1; }
  }

  const stillIn = game.players.filter((p) => p.inTemple);
  if (stillIn.length === 0) {
    destroyPathRelics(game);
    game.phase = "roundEnd";
    game.roundEndInfo = { type: "allOut" };
    game.log.push("La mine retombe dans le silence.");
    return game;
  }
  revealCard(game);
  if (game.phase !== "roundEnd") game.phase = "decision";
  return game;
}

/* ---------- ELO ---------- */

function computeElo(profile, game) {
  const human = game.players.find((p) => p.isHuman);
  const bots = game.players.filter((p) => !p.isHuman);
  const K = 42 / bots.length;
  let delta = 0;
  for (const bot of bots) {
    const expected = 1 / (1 + Math.pow(10, (bot.elo - profile.elo) / 400));
    let s;
    if (human.chest > bot.chest || (human.chest === bot.chest && human.relics.length > bot.relics.length)) s = 1;
    else if (human.chest === bot.chest && human.relics.length === bot.relics.length) s = 0.5;
    else s = 0;
    delta += K * (s - expected);
  }
  return Math.round(delta);
}

/* ============================================================
   COMPOSANT PRINCIPAL
   ============================================================ */

export default function DiamantGame() {
  const [profile, setProfile] = useState(null);
  const [screen, setScreen] = useState("home");
  const [g, setG] = useState(null);
  const [showRules, setShowRules] = useState(false);
  const [eloResult, setEloResult] = useState(null);
  const [mmBots, setMmBots] = useState([]);
  const [mmShown, setMmShown] = useState(0);
  const [musicOn, setMusicOn] = useState(false);
  const audio = useRef(null);
  const mmTimers = useRef([]);

  useEffect(() => {
    audio.current = createAudio();
    loadProfile().then(setProfile);
    return () => mmTimers.current.forEach(clearTimeout);
  }, []);

  // scène musicale selon l'écran
  useEffect(() => {
    if (!audio.current) return;
    audio.current.setScene(screen === "game" ? "game" : "menu");
  }, [screen]);

  // effets sonores liés aux événements
  useEffect(() => {
    if (!g || !g.lastEvent || !audio.current) return;
    const map = { gem: "gem", doom: "doom", hazard: "hazard", relic: "relic", "relic-taken": "relic", camp: "camp" };
    if (map[g.lastEvent]) audio.current.sfx(map[g.lastEvent]);
  }, [g?.eventId, g?.lastEvent]);

  const toggleMusic = () => setMusicOn(audio.current.toggle());

  const findMatch = () => {
    if (!musicOn) { try { setMusicOn(audio.current.toggle()); } catch (e) {} }
    const n = clamp((profile.tableSize || 4) - 1, 2, 7);
    const bots = drawOpponents(profile.elo, n);
    setMmBots(bots);
    setMmShown(0);
    setEloResult(null);
    setScreen("matchmaking");
    mmTimers.current.forEach(clearTimeout);
    mmTimers.current = bots.map((_, i) => setTimeout(() => setMmShown(i + 1), 550 + i * 480));
    mmTimers.current.push(setTimeout(() => {
      setG(startRound(buildGame(bots)));
      setScreen("game");
    }, 550 + bots.length * 480 + 900));
  };

  const setTableSize = (n) => {
    const np = { ...profile, tableSize: clamp(n, 3, 8) };
    setProfile(np);
    saveProfile(np);
  };

  const decide = (stays) => setG((cur) => processDecisions(cur, stays));
  const stepBots = () => setG((cur) => processDecisions(cur, false));
  const nextRound = () => setG((cur) => (cur.round >= 5 ? cur : startRound(cur)));

  const finishGame = async () => {
    const delta = computeElo(profile, g);
    const human = g.players.find((p) => p.isHuman);
    const best = Math.max(...g.players.map((p) => p.chest));
    const won = human.chest === best &&
      g.players.filter((p) => p.chest === best).every((p) => p.isHuman || human.relics.length >= p.relics.length);
    const np = {
      ...profile,
      elo: Math.max(100, profile.elo + delta),
      games: profile.games + 1,
      wins: profile.wins + (won ? 1 : 0),
      relics: profile.relics + human.relics.length,
    };
    np.peak = Math.max(np.peak, np.elo);
    setProfile(np);
    setEloResult({ delta, won, before: profile.elo, after: np.elo });
    await saveProfile(np);
    if (won && audio.current) audio.current.sfx("win");
    setScreen("end");
  };

  if (!profile) {
    return (
      <div style={S.app}><GlobalStyle />
        <div style={{ ...S.centerCol, minHeight: "100vh", justifyContent: "center" }}>
          <Icon name="torch" size={30} color={T.gold} className="pulse" />
          <div style={{ ...S.fell, color: T.dim, marginTop: 12, fontStyle: "italic" }}>on allume les torches…</div>
        </div>
      </div>
    );
  }

  return (
    <div style={S.app}>
      <GlobalStyle />
      <div style={S.vignette} />
      <div style={S.ember} className="flicker" />
      <div style={S.shell}>
        <TopBar musicOn={musicOn} onMusic={toggleMusic} onRules={() => setShowRules(true)}
          showNav={screen !== "home"} onHome={() => setScreen("home")} />
        {screen === "home" && (
          <HomeScreen profile={profile} onFind={findMatch} onTableSize={setTableSize} />
        )}
        {screen === "matchmaking" && <MatchmakingScreen profile={profile} bots={mmBots} shown={mmShown} />}
        {screen === "game" && g && (
          <GameScreen g={g} onDecide={decide} onStepBots={stepBots} onNextRound={nextRound} onFinish={finishGame} />
        )}
        {screen === "end" && g && eloResult && (
          <EndScreen g={g} elo={eloResult} profile={profile} onHome={() => setScreen("home")} onReplay={findMatch} />
        )}
      </div>
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
    </div>
  );
}

/* ============================================================
   ÉCRANS
   ============================================================ */

function TopBar({ musicOn, onMusic, onRules, showNav, onHome }) {
  return (
    <div style={S.topbar}>
      <button style={S.iconBtn} className="hoverable" onClick={showNav ? onHome : onRules}
        title={showNav ? "Retour au donjon" : "Règles"} aria-label={showNav ? "Retour au donjon" : "Règles"}>
        <Icon name={showNav ? "castle" : "scroll"} size={16} />
      </button>
      <div style={{ ...S.cinzel, fontSize: 12, letterSpacing: 5, color: T.goldDim }}>DIAMANT</div>
      <div style={{ display: "flex", gap: 8 }}>
        {showNav && (
          <button style={S.iconBtn} className="hoverable" onClick={onRules} title="Règles" aria-label="Règles">
            <Icon name="scroll" size={16} />
          </button>
        )}
        <button style={{ ...S.iconBtn, color: musicOn ? T.gold : T.dim }} className="hoverable"
          onClick={onMusic} title="Musique" aria-label="Musique">
          <Icon name={musicOn ? "note" : "noteOff"} size={16} />
        </button>
      </div>
    </div>
  );
}

function HomeScreen({ profile, onFind, onTableSize }) {
  const rank = rankFor(profile.elo);
  const nextRank = RANKS.find((r) => r.min > profile.elo);
  const prog = nextRank ? clamp((profile.elo - rank.min) / (nextRank.min - rank.min), 0, 1) : 1;
  const size = clamp(profile.tableSize || 4, 3, 8);

  return (
    <div style={S.centerCol} className="fadeUp">
      <div style={{ marginTop: 30, textAlign: "center" }}>
        <div style={{ ...S.fell, fontStyle: "italic", fontSize: 14, color: T.dim, letterSpacing: 2 }}>stop ou encore</div>
        <h1 style={S.title}>LA MINE<br />MAUDITE</h1>
        <div className="titleGem" style={{ marginTop: 10, display: "flex", justifyContent: "center" }}>
          <Icon name="gem" size={26} color={T.goldBright} />
        </div>
      </div>

      <div style={{ ...S.panel, marginTop: 26, maxWidth: 420, width: "100%", padding: "24px 24px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={S.seal}><Icon name={rank.icon} size={32} color={T.goldBright} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ ...S.cinzel, fontSize: 19, color: T.goldBright }}>{rank.name}</div>
            <div style={{ ...S.fell, fontSize: 14, color: T.dim, marginTop: 2 }}>{profile.elo} ELO</div>
            <div style={S.progTrack}><div style={{ ...S.progFill, width: `${prog * 100}%` }} /></div>
            {nextRank && <div style={{ ...S.fell, fontSize: 12, color: T.dim, marginTop: 4 }}>{nextRank.name} à {nextRank.min}</div>}
          </div>
        </div>
        <div style={S.hairline} />
        <div style={{ display: "flex" }}>
          <Stat label="parties" value={profile.games} />
          <Stat label="victoires" value={profile.wins} />
          <Stat label="sommet" value={profile.peak} />
          <Stat label="reliques" value={profile.relics} />
        </div>
      </div>

      {/* Taille de table */}
      <div style={{ ...S.panel, marginTop: 12, maxWidth: 420, width: "100%", padding: "14px 20px", display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ flex: 1 }}>
          <div style={{ ...S.cinzel, fontSize: 13, letterSpacing: 1.5, color: T.parch }}>{size} À LA TABLE</div>
          <div style={{ ...S.fell, fontSize: 12.5, color: T.dim, fontStyle: "italic" }}>vous et {size - 1} adversaires</div>
        </div>
        <button style={S.stepBtn} className="hoverable" onClick={() => onTableSize(size - 1)} disabled={size <= 3}
          aria-label="Moins de joueurs"><Icon name="minus" size={14} /></button>
        <div style={{ display: "flex", gap: 4 }}>
          {Array.from({ length: 8 }, (_, i) => (
            <span key={i} style={{
              width: 7, height: 7, borderRadius: "50%",
              background: i < size ? T.goldBright : "rgba(255,255,255,.1)",
              transition: "background .3s",
            }} />
          ))}
        </div>
        <button style={S.stepBtn} className="hoverable" onClick={() => onTableSize(size + 1)} disabled={size >= 8}
          aria-label="Plus de joueurs"><Icon name="plus" size={14} /></button>
      </div>

      <button style={S.primaryBtn} className="hoverable goldSheen" onClick={onFind}>
        <span style={{ ...S.cinzel, fontSize: 16, letterSpacing: 3, display: "flex", alignItems: "center", gap: 10, justifyContent: "center" }}>
          <Icon name="swords" size={17} color="#241a06" /> CHERCHER UNE PARTIE
        </span>
        <span style={{ ...S.fell, fontSize: 12.5, color: "#3a2a10", display: "block", marginTop: 3 }}>
          adversaires tirés au sort autour de ton ELO
        </span>
      </button>
    </div>
  );
}

function MatchmakingScreen({ profile, bots, shown }) {
  return (
    <div style={{ ...S.centerCol, paddingTop: 46 }} className="fadeUp">
      <div className="pulse" style={S.seal}><Icon name="swords" size={30} color={T.goldBright} /></div>
      <div style={{ ...S.cinzel, fontSize: 16, letterSpacing: 3, color: T.parch, marginTop: 18 }}>ON BAT LE RAPPEL…</div>
      <div style={{ ...S.fell, fontSize: 14, color: T.dim, marginTop: 4, fontStyle: "italic" }}>
        la rumeur court les tavernes ({profile.elo} ELO)
      </div>

      <div style={{ width: "100%", maxWidth: 420, marginTop: 24 }}>
        <div style={{ ...S.panel, padding: "4px 8px" }}>
          <Row player={{ tint: "#9a7a1c", initial: "V", name: "Vous" }} right={<EloTag elo={profile.elo} />} highlight />
          {bots.map((b, i) => (
            <div key={b.id}>
              {i < shown && <div className="slideIn"><Row player={b} right={<EloTag elo={b.elo} />} /></div>}
            </div>
          ))}
          {shown < bots.length && (
            <div style={{ ...S.fell, fontSize: 13, color: T.dim, padding: "10px 12px", fontStyle: "italic" }}>
              on cherche encore<Dots />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function GameScreen({ g, onDecide, onStepBots, onNextRound, onFinish }) {
  const human = g.players.find((p) => p.isHuman);
  const explorers = g.players.filter((p) => p.inTemple);
  const p = deathProbability(g);
  const leftover = pathLeftoverTotal(g);
  const relics = relicsOnPath(g);
  const corridorRef = useRef(null);
  const [introKey, setIntroKey] = useState(0);
  const prevPocket = useRef(human.pocket);
  const [gain, setGain] = useState(null);

  useEffect(() => {
    if (corridorRef.current) corridorRef.current.scrollLeft = corridorRef.current.scrollWidth;
  }, [g.path.length]);

  // carton d'intro à chaque manche
  useEffect(() => { setIntroKey(g.round); }, [g.round]);

  // texte flottant +N sur le sac
  useEffect(() => {
    const diff = human.pocket - prevPocket.current;
    prevPocket.current = human.pocket;
    if (diff > 0) setGain({ amount: diff, id: g.eventId });
  }, [human.pocket, g.eventId]);

  const isDisaster = g.roundEndInfo?.type === "disaster";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingBottom: 28, position: "relative" }} className="fadeUp">
      {/* carton de manche */}
      {introKey > 0 && (
        <div key={"intro" + introKey} style={S.roundIntro} className="roundIntro" aria-hidden="true">
          <div style={{ ...S.cinzel, fontSize: 13, letterSpacing: 6, color: T.goldDim }}>MANCHE</div>
          <div style={{ ...S.cinzel, fontWeight: 900, fontSize: 64, color: T.goldBright, lineHeight: 1 }}>{ROMAN[g.round - 1]}</div>
        </div>
      )}
      {/* flash rouge catastrophe */}
      {isDisaster && <div key={"flash" + g.eventId} style={S.redFlash} className="redFlash" aria-hidden="true" />}

      {/* bandeau manche + périls + danger */}
      <div style={{ ...S.panel, display: "flex", alignItems: "center", padding: "10px 14px", gap: 12 }}>
        <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
          {ROMAN.map((r, i) => (
            <Icon key={r} name="torch" size={14}
              color={i + 1 < g.round ? "rgba(148,131,95,.5)" : i + 1 === g.round ? T.goldBright : "rgba(255,255,255,.14)"}
              className={i + 1 === g.round ? "flickerIcon" : ""} />
          ))}
        </div>
        <div style={{ width: 1, alignSelf: "stretch", background: T.line }} />
        <div style={{ display: "flex", gap: 10, flex: 1 }}>
          {HAZARDS.map((h) => {
            const seen = g.hazardSeen[h.type] || 0;
            return (
              <span key={h.type} title={h.name} className={seen ? "hazardLit" : ""}
                style={{ display: "flex", opacity: seen ? 1 : 0.2, transition: "opacity .4s" }}>
                <Icon name={h.icon} size={17} color={seen ? "#d96a4a" : T.parch} />
              </span>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Icon name="skull" size={14} color={p > 0.25 ? "#d96a4a" : T.dim} />
          <div style={S.dangerTrack}>
            <div style={{ ...S.dangerFill, width: `${p * 100}%`, background: p > 0.25 ? "#c5503a" : T.goldDim }} />
          </div>
          <span style={{ ...S.cinzel, fontSize: 12, color: p > 0.25 ? "#d96a4a" : T.dim, minWidth: 30, textAlign: "right", transition: "color .4s" }}>
            {Math.round(p * 100)}%
          </span>
        </div>
      </div>

      {/* le chemin */}
      <div style={S.corridor} className={isDisaster ? "shake" : ""}>
        <Sparks eventId={g.eventId} type={g.lastEvent} />
        <div ref={corridorRef} style={S.corridorInner}>
          {g.path.map((c, i) => (
            <PathCard key={c.uid || i} card={c} isLast={i === g.path.length - 1} />
          ))}
        </div>
        {(leftover > 0 || relics.length > 0) && (
          <div style={{ ...S.fell, fontSize: 12.5, color: T.goldDim, padding: "0 14px 8px", fontStyle: "italic", display: "flex", gap: 6, alignItems: "center" }}>
            au sol :
            {leftover > 0 && <span style={{ display: "flex", alignItems: "center", gap: 3 }}><Icon name="gem" size={11} color={T.goldDim} />{leftover}</span>}
            {relics.length > 0 && <span style={{ display: "flex", alignItems: "center", gap: 3 }}><Icon name="chalice" size={11} color="#9d87c4" />{relics.length} — pour qui rentre seul</span>}
          </div>
        )}
      </div>

      {/* compagnie — butins adverses secrets */}
      <div style={{ ...S.panel, padding: "4px 8px" }}>
        {g.players.map((pl) => (
          <Row key={pl.id} player={pl} dim={!pl.inTemple} highlight={pl.isHuman}
            right={
              <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
                <span style={{ ...S.fell, fontSize: 12, color: pl.inTemple ? "#8fbf7d" : T.dim, fontStyle: "italic", display: "flex", alignItems: "center", gap: 4 }}>
                  <Icon name={pl.inTemple ? "torch" : "tent"} size={11} color={pl.inTemple ? "#8fbf7d" : T.dim} />
                  {pl.inTemple ? "dans la mine" : "au camp"}
                </span>
                {pl.isHuman ? (
                  <>
                    <span style={{ position: "relative", display: "flex", alignItems: "center", gap: 4 }} title="votre sac">
                      <Icon name="gem" size={12} color={T.parch} />
                      <span key={"pk" + pl.pocket} className="pop" style={{ ...S.cinzel, fontSize: 13, color: T.parch }}>{pl.pocket}</span>
                      {gain && <span key={gain.id} className="floatUp" style={S.floatGain}>+{gain.amount}</span>}
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: 4 }} title="votre coffre">
                      <Icon name="chest" size={13} color={T.goldBright} />
                      <span key={"ch" + pl.chest} className="pop" style={{ ...S.cinzel, fontSize: 13, color: T.goldBright }}>{pl.chest}</span>
                    </span>
                  </>
                ) : (
                  <span style={{ display: "flex", alignItems: "center", gap: 4 }} title="butin secret">
                    <Icon name="chest" size={13} color={T.dim} />
                    <span style={{ ...S.cinzel, fontSize: 13, color: T.dim }}>?</span>
                  </span>
                )}
              </div>
            }
          />
        ))}
      </div>

      {/* journal */}
      <div style={S.logBox}>
        {g.log.slice(-3).map((l, i, arr) => (
          <div key={g.log.length - arr.length + i} className={i === arr.length - 1 ? "logIn" : ""}
            style={{ ...S.fell, fontSize: 13.5, lineHeight: 1.5, color: i === arr.length - 1 ? T.parch : T.dim }}>
            {l}
          </div>
        ))}
      </div>

      {/* actions */}
      {g.phase === "decision" && human.inTemple && (
        <div style={{ display: "flex", gap: 10 }} className="fadeUp">
          <button style={{ ...S.choiceBtn, borderColor: "#7d5a26" }} className="hoverable" onClick={() => onDecide(true)}>
            <Icon name="sword" size={19} color={T.goldBright} />
            <div style={{ ...S.cinzel, fontSize: 14, letterSpacing: 1 }}>Continuer</div>
            <div style={{ ...S.fell, fontSize: 12, color: T.dim }}>{human.pocket} gemme{human.pocket > 1 ? "s" : ""} en jeu</div>
          </button>
          <button style={{ ...S.choiceBtn, borderColor: "#46603f" }} className="hoverable" onClick={() => onDecide(false)}>
            <Icon name="tent" size={19} color="#8fbf7d" />
            <div style={{ ...S.cinzel, fontSize: 14, letterSpacing: 1 }}>Rentrer</div>
            <div style={{ ...S.fell, fontSize: 12, color: T.dim }}>
              sécuriser{leftover > 0 ? " + butin au sol" : ""}{relics.length > 0 ? " + relique si seul" : ""}
            </div>
          </button>
        </div>
      )}

      {g.phase === "decision" && !human.inTemple && (
        <button style={{ ...S.choiceBtn, width: "100%", borderColor: T.line }} className="hoverable" onClick={onStepBots}>
          <Icon name="eye" size={18} color={T.dim} />
          <div style={{ ...S.cinzel, fontSize: 14, letterSpacing: 1 }}>Observer la suite</div>
          <div style={{ ...S.fell, fontSize: 12, color: T.dim }}>{explorers.length} encore dans la mine</div>
        </button>
      )}

      {g.phase === "roundEnd" && (
        <div style={{ ...S.panel, padding: 20, textAlign: "center" }} className="fadeUp">
          {isDisaster ? (
            <>
              <div style={{ display: "flex", justifyContent: "center" }} className="pulse">
                <Icon name={g.roundEndInfo.hazard.icon} size={34} color="#d96a4a" />
              </div>
              <div style={{ ...S.cinzel, fontSize: 17, color: "#d96a4a", marginTop: 8, letterSpacing: 1 }}>
                {g.roundEndInfo.hazard.name} !
              </div>
              <div style={{ ...S.fell, fontSize: 13.5, color: T.dim, marginTop: 4 }}>
                {g.roundEndInfo.victims.join(", ")} {g.roundEndInfo.victims.length > 1 ? "perdent" : "perd"} le contenu du sac.
                Cette carte de péril quitte le jeu.
              </div>
            </>
          ) : (
            <>
              <div style={{ display: "flex", justifyContent: "center" }}>
                <Icon name="moon" size={28} color={T.goldBright} />
              </div>
              <div style={{ ...S.cinzel, fontSize: 16, color: T.goldBright, marginTop: 8, letterSpacing: 1 }}>
                Fin de la manche {ROMAN[g.round - 1]}
              </div>
            </>
          )}
          <button style={{ ...S.primaryBtn, marginTop: 16, width: "100%" }} className="hoverable goldSheen"
            onClick={g.round < 5 ? onNextRound : onFinish}>
            <span style={{ ...S.cinzel, fontSize: 14, letterSpacing: 2, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              <Icon name={g.round < 5 ? "torch" : "crown"} size={15} color="#241a06" />
              {g.round < 5 ? "MANCHE SUIVANTE" : "LE VERDICT"}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

/* particules sur événement */
function Sparks({ eventId, type }) {
  const config = {
    gem: { color: "#e8c454", n: 12 },
    "relic-taken": { color: "#b89ae0", n: 14 },
    relic: { color: "#b89ae0", n: 8 },
    doom: { color: "#d96a4a", n: 18 },
  }[type];
  if (!config) return null;
  return (
    <div key={eventId} style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 2 }} aria-hidden="true">
      {Array.from({ length: config.n }, (_, i) => {
        const ang = Math.random() * Math.PI * 2;
        const dist = 26 + Math.random() * 54;
        return (
          <span key={i} className="spark" style={{
            position: "absolute", left: "82%", top: "46%",
            width: 4 + Math.random() * 3, height: 4 + Math.random() * 3,
            borderRadius: Math.random() < 0.5 ? "50%" : 1,
            background: config.color,
            "--dx": `${Math.cos(ang) * dist}px`,
            "--dy": `${Math.sin(ang) * dist - 14}px`,
            animationDelay: `${Math.random() * 0.12}s`,
          }} />
        );
      })}
    </div>
  );
}

function PathCard({ card, isLast }) {
  let style, content;
  if (card.kind === "treasure") {
    style = { background: "linear-gradient(170deg,#e9dab0,#cbb178)", border: "1px solid #9e7e3c" };
    content = (
      <>
        <div style={{ ...S.cinzel, fontSize: 23, fontWeight: 700, color: "#4a3208" }}>{card.value}</div>
        <Icon name="gem" size={14} color="#7a5c1e" />
        {card.leftover > 0 && <div style={{ ...S.fell, fontSize: 10, color: "#6e4f18" }}>+{card.leftover} au sol</div>}
      </>
    );
  } else if (card.kind === "relic") {
    style = card.collected
      ? { background: "#181420", border: "1px solid #2c2438", opacity: 0.5 }
      : { background: "linear-gradient(170deg,#352846,#1f1730)", border: "1px solid #6f56a0" };
    content = (
      <>
        <Icon name={card.icon} size={22} color="#bcaad8" />
        <div style={{ ...S.fell, fontSize: 9.5, color: "#bcaad8", textAlign: "center", lineHeight: 1.2, padding: "0 4px" }}>{card.name}</div>
        {card.collected && <div style={{ ...S.fell, fontSize: 9, color: "#776a8c" }}>emportée</div>}
      </>
    );
  } else {
    const h = HAZARD_BY_TYPE[card.type];
    style = { background: "linear-gradient(170deg,#3c1a14,#22100b)", border: "1px solid #7d2c1e" };
    content = (
      <>
        <Icon name={h.icon} size={22} color="#d08a78" />
        <div style={{ ...S.fell, fontSize: 10, color: "#d09080" }}>{h.name}</div>
      </>
    );
  }
  return (
    <div className={isLast ? "cardIn" : ""} style={{
      ...style,
      minWidth: 70, height: 94, borderRadius: 7, flexShrink: 0,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4,
      boxShadow: isLast ? "0 0 18px rgba(232,196,84,.28), 0 6px 10px rgba(0,0,0,.55)" : "0 5px 10px rgba(0,0,0,.5)",
    }}>
      {content}
    </div>
  );
}

function EndScreen({ g, elo, profile, onHome, onReplay }) {
  const sorted = useMemo(
    () => [...g.players].sort((a, b) => b.chest - a.chest || b.relics.length - a.relics.length),
    [g]
  );
  const rank = rankFor(profile.elo);
  const prevRank = rankFor(elo.before);

  return (
    <div style={{ ...S.centerCol, position: "relative" }} className="fadeUp">
      {elo.won && <Motes />}
      <div style={{ marginTop: 24, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }} className="pulse">
          <Icon name={elo.won ? "crown" : "skull"} size={44} color={elo.won ? T.goldBright : T.dim} />
        </div>
        <h2 style={{ ...S.cinzel, fontSize: 25, color: elo.won ? T.goldBright : T.parch, margin: "10px 0 2px", letterSpacing: 2 }}>
          {elo.won ? "VICTOIRE" : "DÉFAITE"}
        </h2>
        <div style={{ ...S.fell, fontSize: 14.5, color: T.dim, fontStyle: "italic" }}>
          {elo.won ? "les ménestrels chanteront ton nom" : "la mine garde ses secrets, pour cette fois"}
        </div>
      </div>

      <div style={{ ...S.panel, width: "100%", maxWidth: 420, marginTop: 20, padding: "4px 8px" }}>
        <div style={{ ...S.fell, fontSize: 12, color: T.dim, fontStyle: "italic", padding: "8px 12px 2px" }}>
          les coffres s'ouvrent enfin…
        </div>
        {sorted.map((pl, i) => (
          <div key={pl.id} className="slideIn" style={{ animationDelay: `${i * 0.16}s`, opacity: 0, animationFillMode: "forwards" }}>
            <Row player={pl} highlight={pl.isHuman}
              left={<span style={{ ...S.cinzel, width: 22, color: i === 0 ? T.goldBright : T.dim, fontSize: 14 }}>{i + 1}.</span>}
              right={
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  {pl.relics.map((r, j) => (
                    <span key={j} title={`${r.name} (+${r.value})`} style={{ display: "flex" }}>
                      <Icon name={r.icon} size={13} color="#9d87c4" />
                    </span>
                  ))}
                  <span style={{ ...S.cinzel, fontSize: 15, color: i === 0 ? T.goldBright : T.parch }}>{pl.chest}</span>
                  {!pl.isHuman && <EloTag elo={pl.elo} />}
                </div>
              }
            />
          </div>
        ))}
      </div>

      <div style={{ ...S.panel, marginTop: 14, maxWidth: 420, width: "100%", padding: 18, textAlign: "center" }}>
        <span style={{ ...S.cinzel, fontSize: 21, color: elo.delta >= 0 ? "#8fbf7d" : "#d96a4a" }}>
          {elo.delta >= 0 ? "+" : ""}{elo.delta}
        </span>
        <span style={{ ...S.fell, fontSize: 14, color: T.dim, marginLeft: 10 }}>{elo.before} → {elo.after} ELO</span>
        <div style={{ marginTop: 10, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Icon name={rank.icon} size={20} color={T.goldBright} />
          <span style={{ ...S.cinzel, fontSize: 16, color: T.goldBright, letterSpacing: 1 }}>{rank.name}</span>
        </div>
        {rank.min > prevRank.min && <div style={{ ...S.fell, color: "#8fbf7d", marginTop: 6, fontStyle: "italic" }}>élevé au rang de {rank.name} !</div>}
        {rank.min < prevRank.min && <div style={{ ...S.fell, color: "#d96a4a", marginTop: 6, fontStyle: "italic" }}>déchu au rang de {rank.name}…</div>}
      </div>

      <div style={{ display: "flex", gap: 10, width: "100%", maxWidth: 420, marginTop: 16 }}>
        <button style={{ ...S.primaryBtn, flex: 1, margin: 0 }} className="hoverable goldSheen" onClick={onReplay}>
          <span style={{ ...S.cinzel, fontSize: 13, letterSpacing: 2, display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}>
            <Icon name="swords" size={14} color="#241a06" /> REJOUER
          </span>
        </button>
        <button style={{ ...S.choiceBtn, flex: 1, borderColor: T.line }} className="hoverable" onClick={onHome}>
          <span style={{ ...S.cinzel, fontSize: 13, letterSpacing: 2, color: T.parch, display: "flex", alignItems: "center", gap: 7 }}>
            <Icon name="castle" size={14} color={T.parch} /> DONJON
          </span>
        </button>
      </div>
    </div>
  );
}

/* poussières dorées flottantes (victoire) */
const Motes = () => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }} aria-hidden="true">
    {Array.from({ length: 9 }, (_, i) => (
      <span key={i} className="mote" style={{
        position: "absolute",
        left: `${8 + Math.random() * 84}%`,
        bottom: -10,
        width: 3 + Math.random() * 3, height: 3 + Math.random() * 3,
        borderRadius: "50%", background: "#e8c454", opacity: 0,
        animationDelay: `${Math.random() * 5}s`,
        animationDuration: `${6 + Math.random() * 5}s`,
      }} />
    ))}
  </div>
);

function RulesModal({ onClose }) {
  return (
    <div style={S.modalBack} onClick={onClose} className="fadeUp">
      <div style={S.modal} onClick={(e) => e.stopPropagation()}>
        <div style={{ ...S.cinzel, fontSize: 17, letterSpacing: 2, color: T.goldBright, textAlign: "center", marginBottom: 12 }}>
          PARCHEMIN DES RÈGLES
        </div>
        <div style={{ ...S.fell, fontSize: 14.5, color: T.parch, lineHeight: 1.6 }}>
          <p><b style={{ color: T.goldBright }}>5 manches.</b> À chaque carte révélée, tous les explorateurs choisissent en même temps : continuer ou rentrer au camp.</p>
          <p><b style={{ color: T.goldBright }}>Trésors</b> — partagés également entre les présents ; le reste demeure au sol et revient à ceux qui rentrent.</p>
          <p><b style={{ color: "#d96a4a" }}>Périls</b> — au second péril identique dans une manche, tous ceux encore dans la mine perdent leur sac, et cette carte quitte le jeu.</p>
          <p><b style={{ color: "#bcaad8" }}>Reliques</b> — une nouvelle entre dans la pioche à chaque manche. Seul un explorateur rentrant <b>seul</b> les emporte : 5 points les trois premières, 10 les deux dernières. Abandonnée en fin de manche, une relique est perdue à jamais.</p>
          <p><b style={{ color: T.goldBright }}>Secret</b> — sacs et coffres adverses restent cachés jusqu'au verdict. Observe qui rentre, devine qui s'enrichit.</p>
          <p>Le plus riche l'emporte (égalité : le plus de reliques). Ton ELO évolue face à celui de chaque adversaire, et leur intelligence suit fidèlement leur ELO.</p>
        </div>
        <button style={{ ...S.primaryBtn, width: "100%", marginTop: 6 }} className="hoverable goldSheen" onClick={onClose}>
          <span style={{ ...S.cinzel, fontSize: 13, letterSpacing: 2 }}>REFERMER</span>
        </button>
      </div>
    </div>
  );
}

/* ---------- Petits composants ---------- */

const Row = ({ player, right, left, highlight, dim }) => (
  <div style={{
    display: "flex", alignItems: "center", padding: "8px 10px", borderRadius: 6,
    background: highlight ? "rgba(201,162,39,.06)" : "transparent",
    opacity: dim ? 0.5 : 1, transition: "opacity .5s",
  }}>
    {left}
    <Crest tint={player.tint} initial={player.initial} size={26} gold={highlight} />
    <span style={{ ...S.fell, fontSize: 14.5, color: T.parch, flex: 1, marginLeft: 10 }}>{player.name}</span>
    {right}
  </div>
);

const EloTag = ({ elo }) => (
  <span style={{
    ...S.cinzel, fontSize: 11, color: T.dim, border: `1px solid ${T.line}`,
    borderRadius: 4, padding: "2px 7px", letterSpacing: 1, display: "flex", alignItems: "center", gap: 5,
  }}>
    <Icon name={rankFor(elo).icon} size={11} color={T.dim} /> {elo}
  </span>
);

const Stat = ({ label, value }) => (
  <div style={{ textAlign: "center", flex: 1 }}>
    <div style={{ ...S.cinzel, fontSize: 17, color: T.parch }}>{value}</div>
    <div style={{ ...S.fell, fontSize: 11.5, color: T.dim, letterSpacing: 1.5, fontStyle: "italic" }}>{label}</div>
  </div>
);

const Dots = () => <span className="dots"><span>.</span><span>.</span><span>.</span></span>;

const GlobalStyle = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700;900&family=IM+Fell+English:ital@0;1&display=swap');
    body { margin: 0; background: #0e0b07; }
    button { font-family: inherit; background: transparent; }
    button:disabled { opacity: .35; cursor: default; }
    button:focus-visible { outline: 2px solid #e8c454; outline-offset: 2px; }

    @keyframes flicker { 0%,100%{opacity:.5} 30%{opacity:.72} 55%{opacity:.45} 80%{opacity:.65} }
    .flicker { animation: flicker 3.8s ease-in-out infinite; }
    @keyframes flickerIconK { 0%,100%{opacity:1} 40%{opacity:.6} 70%{opacity:.85} }
    .flickerIcon { animation: flickerIconK 1.6s ease-in-out infinite; }

    @keyframes fadeUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    .fadeUp { animation: fadeUp .5s cubic-bezier(.2,.7,.3,1); }

    @keyframes cardIn { from { opacity: 0; transform: translateY(-18px) scale(.88) rotate(-2.5deg); } to { opacity: 1; transform: none; } }
    .cardIn { animation: cardIn .45s cubic-bezier(.2,.8,.3,1.25); }

    @keyframes slideIn { from { opacity: 0; transform: translateX(-14px); } to { opacity: 1; transform: none; } }
    .slideIn { animation: slideIn .45s cubic-bezier(.2,.7,.3,1); }

    @keyframes logIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
    .logIn { animation: logIn .35s ease; }

    @keyframes shakeK { 0%,100%{transform:none} 18%{transform:translate(-6px,1px)} 38%{transform:translate(5px,-1px)} 58%{transform:translate(-3px,1px)} 78%{transform:translate(2px,0)} }
    .shake { animation: shakeK .55s ease; }

    @keyframes pulseK { 0%,100%{transform:scale(1)} 50%{transform:scale(1.07)} }
    .pulse { animation: pulseK 1.7s ease-in-out infinite; }

    @keyframes hazardGlow { 0%,100%{filter:drop-shadow(0 0 2px rgba(217,106,74,.5))} 50%{filter:drop-shadow(0 0 7px rgba(217,106,74,.9))} }
    .hazardLit { animation: hazardGlow 1.8s ease-in-out infinite; }

    @keyframes sparkK { from { opacity: 1; transform: translate(0,0) scale(1); } to { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(.3); } }
    .spark { animation: sparkK .8s cubic-bezier(.2,.6,.5,1) forwards; }

    @keyframes redFlashK { 0% { opacity: .5; } 100% { opacity: 0; } }
    .redFlash { animation: redFlashK .9s ease-out forwards; }

    @keyframes roundIntroK { 0% { opacity: 0; transform: scale(.92); } 18% { opacity: 1; transform: scale(1); } 78% { opacity: 1; } 100% { opacity: 0; } }
    .roundIntro { animation: roundIntroK 1.6s ease forwards; }

    @keyframes popK { 0% { transform: scale(1.5); } 100% { transform: scale(1); } }
    .pop { display: inline-block; animation: popK .3s cubic-bezier(.2,.8,.3,1.3); }

    @keyframes floatUpK { 0% { opacity: 1; transform: translateY(0); } 100% { opacity: 0; transform: translateY(-18px); } }
    .floatUp { animation: floatUpK 1s ease-out forwards; }

    @keyframes moteK { 0% { opacity: 0; transform: translateY(0); } 15% { opacity: .8; } 85% { opacity: .5; } 100% { opacity: 0; transform: translateY(-70vh); } }
    .mote { animation-name: moteK; animation-timing-function: linear; animation-iteration-count: infinite; }

    @keyframes titleGemK { 0%,100% { filter: drop-shadow(0 0 4px rgba(232,196,84,.3)); transform: translateY(0); } 50% { filter: drop-shadow(0 0 12px rgba(232,196,84,.7)); transform: translateY(-2px); } }
    .titleGem { animation: titleGemK 3.2s ease-in-out infinite; }

    .goldSheen { position: relative; overflow: hidden; }
    .goldSheen::after {
      content: ""; position: absolute; top: 0; bottom: 0; width: 40%;
      left: -60%; transform: skewX(-20deg);
      background: linear-gradient(90deg, transparent, rgba(255,250,230,.35), transparent);
      animation: sheenK 4.5s ease-in-out infinite;
    }
    @keyframes sheenK { 0%, 60% { left: -60%; } 100% { left: 140%; } }

    .hoverable { transition: transform .15s ease, filter .15s ease; cursor: pointer; }
    .hoverable:hover:not(:disabled) { transform: translateY(-2px); filter: brightness(1.08); }
    .hoverable:active:not(:disabled) { transform: translateY(0) scale(.98); }

    @keyframes dotK { 0%,60%,100%{opacity:.2} 30%{opacity:1} }
    .dots span { animation: dotK 1.3s infinite; }
    .dots span:nth-child(2) { animation-delay: .25s; }
    .dots span:nth-child(3) { animation-delay: .5s; }

    @media (prefers-reduced-motion: reduce) {
      * { animation: none !important; transition: none !important; }
      .slideIn, .fadeUp, .roundIntro { opacity: 1 !important; }
      .spark, .mote, .redFlash { display: none !important; }
    }
  `}</style>
);

/* ---------- Tokens & styles ---------- */

const T = {
  bg: "#0e0b07",
  parch: "#e2d2a6",
  dim: "#94835f",
  gold: "#c9a227",
  goldBright: "#e8c454",
  goldDim: "#8f7526",
  line: "rgba(201,162,39,.16)",
};

const S = {
  app: { minHeight: "100vh", background: T.bg, color: T.parch, fontFamily: "'IM Fell English', Georgia, serif" },
  vignette: {
    position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
    background: "radial-gradient(ellipse 120% 90% at 50% 0%, transparent 50%, rgba(0,0,0,.55) 100%)",
  },
  ember: {
    position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
    background: "radial-gradient(ellipse 65% 40% at 50% 12%, rgba(228,160,52,.1), transparent 70%)",
  },
  shell: { position: "relative", zIndex: 1, maxWidth: 540, margin: "0 auto", padding: "10px 14px 30px" },
  centerCol: { display: "flex", flexDirection: "column", alignItems: "center" },
  cinzel: { fontFamily: "'Cinzel', Georgia, serif" },
  fell: { fontFamily: "'IM Fell English', Georgia, serif" },
  topbar: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 2px 4px" },
  iconBtn: {
    border: `1px solid ${T.line}`, borderRadius: 6,
    color: T.dim, width: 34, height: 30, display: "flex", alignItems: "center", justifyContent: "center",
  },
  title: {
    fontFamily: "'Cinzel', serif", fontWeight: 900, fontSize: 40, lineHeight: 1.12, margin: "6px 0 0",
    color: T.goldBright, letterSpacing: 7,
    textShadow: "0 0 28px rgba(232,196,84,.28)",
  },
  panel: { background: "rgba(236,216,160,.035)", border: `1px solid ${T.line}`, borderRadius: 10 },
  hairline: { height: 1, background: T.line, margin: "18px 0 14px" },
  seal: {
    width: 70, height: 70, borderRadius: "50%", flexShrink: 0,
    display: "flex", alignItems: "center", justifyContent: "center",
    border: `1px solid ${T.gold}`,
    background: "radial-gradient(circle at 35% 30%, rgba(232,196,84,.14), rgba(0,0,0,.3))",
    boxShadow: "0 0 22px rgba(201,162,39,.18)",
  },
  progTrack: { height: 3, background: "rgba(255,255,255,.07)", borderRadius: 2, marginTop: 8, overflow: "hidden" },
  progFill: { height: "100%", background: `linear-gradient(90deg, ${T.goldDim}, ${T.goldBright})`, borderRadius: 2, transition: "width .6s ease" },
  stepBtn: {
    border: `1px solid ${T.line}`, borderRadius: 6, color: T.parch,
    width: 30, height: 30, display: "flex", alignItems: "center", justifyContent: "center",
  },
  primaryBtn: {
    marginTop: 22, padding: "15px 26px", borderRadius: 8, border: "none",
    background: `linear-gradient(180deg, ${T.goldBright}, #a8841c)`,
    color: "#241a06",
    boxShadow: "0 5px 18px rgba(201,162,39,.22)",
  },
  choiceBtn: {
    flex: 1, padding: "13px 10px", borderRadius: 8,
    border: "1px solid", color: T.parch,
    background: "rgba(236,216,160,.04)",
    display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
  },
  corridor: {
    background: "linear-gradient(180deg, rgba(0,0,0,.35), rgba(0,0,0,.55))",
    border: `1px solid ${T.line}`, borderRadius: 10, position: "relative",
  },
  corridorInner: { display: "flex", gap: 8, overflowX: "auto", padding: "12px 14px", minHeight: 106, alignItems: "center", scrollBehavior: "smooth" },
  dangerTrack: { width: 44, height: 3, background: "rgba(255,255,255,.08)", borderRadius: 2, overflow: "hidden" },
  dangerFill: { height: "100%", borderRadius: 2, transition: "width .5s ease, background .5s ease" },
  logBox: { padding: "2px 6px", minHeight: 58 },
  floatGain: {
    position: "absolute", left: "100%", top: -4, marginLeft: 4,
    fontFamily: "'Cinzel', serif", fontSize: 12, color: "#e8c454", whiteSpace: "nowrap",
    pointerEvents: "none",
  },
  roundIntro: {
    position: "fixed", inset: 0, zIndex: 30, pointerEvents: "none",
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    background: "radial-gradient(ellipse 60% 40% at 50% 50%, rgba(10,7,4,.88), rgba(10,7,4,.55) 70%, transparent)",
  },
  redFlash: {
    position: "fixed", inset: 0, zIndex: 29, pointerEvents: "none",
    background: "radial-gradient(ellipse at 50% 50%, rgba(160,40,25,.4), rgba(80,15,8,.55))",
  },
  modalBack: {
    position: "fixed", inset: 0, background: "rgba(5,3,1,.8)", zIndex: 50,
    display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
    backdropFilter: "blur(2px)",
  },
  modal: {
    background: "#171209", border: `1px solid ${T.gold}`, borderRadius: 12, padding: 20,
    maxWidth: 440, width: "100%", maxHeight: "85vh", overflowY: "auto",
  },
};
