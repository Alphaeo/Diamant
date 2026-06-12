// src/App.jsx
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  EXPLORERS, ITEMS_CATALOG, HAZARD_BY_TYPE, HAZARDS,
  GLOBAL_EVENTS, ROMAN, RARITY_COLOR,
  shuffle, clamp, gauss, deepClone,
  makePlayer, makeInitialGameState, initRound,
  revealCard, applyDecisions, buyItem, finishGame, botDecide,
  useMiguelPeek, pathLeftover, relicsOnPath, deathProbability,
} from "./engine/gameEngine";
import { useSupabaseGame } from "./hooks/useSupabaseGame";

/* ================================================================
   DIAMANT — App principale
   Modes :
     "solo"   → 1 humain + 1–7 bots
     "multi"  → 2 humains + 0–6 bots (via Supabase Realtime)
   ================================================================ */

/* ─── Audio ──────────────────────────────────────────────────── */
function createAudio() {
  let ctx = null, on = false, cur = "menu";
  const tracks = {};
  const mf = m => 440 * Math.pow(2, (m - 69) / 12);

  function ensure() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC(); }
    if (ctx.state === "suspended") ctx.resume();
  }

  function vox(dest, t, midi, dur, { type="sine", vol=0.04, att=0.02, cut=2400, det=0, drop=0 } = {}) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(mf(midi), t); o.detune.value = det;
    if (drop) o.frequency.exponentialRampToValueAtTime(drop, t + dur * 0.9);
    const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = cut;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(dest);
    o.start(t); o.stop(t + dur + 0.1);
  }

  function schedMenu(tr) {
    const C = [[45,52,57,60],[41,48,57,60],[38,50,53,57],[40,47,56,59]], B = 5.2;
    const h = ctx.currentTime + 1.2;
    while (tr.s.n < h) {
      const t = tr.s.n, c = C[tr.s.b % C.length];
      c.forEach(m => {
        vox(tr.g, t, m, B+1.6, { vol:.025, att:1.8, cut:1100, det:-4 });
        vox(tr.g, t+.06, m, B+1.6, { type:"triangle", vol:.010, att:2.2, cut:700, det:5 });
      });
      vox(tr.g, t, c[0]-12, B+2, { vol:.044, att:1.2, cut:320 });
      if (Math.random() < 0.45) {
        const b = [69,72,76,81,84][Math.floor(Math.random()*5)];
        vox(tr.g, t+1+Math.random()*2.6, b, 3.4, { vol:.013, att:.01, cut:4200 });
      }
      tr.s.n += B; tr.s.b++;
    }
  }

  function schedGame(tr) {
    const h = ctx.currentTime + 1, s = tr.s;
    while (s.dn < h) { vox(tr.g, s.dn, 38, 7, { vol:.038, att:2.2, cut:260 }); vox(tr.g, s.dn+.1, 45, 7, { vol:.011, att:2.6, cut:300, det:6 }); s.dn += 5; }
    while (s.pn < h) { vox(tr.g, s.pn, 33, .32, { vol:.056, att:.005, cut:200, drop:36 }); s.pn += 1.18; }
    while (s.pl < h) {
      const SC = [62,63,65,67,69,70,72,74];
      vox(tr.g, s.pl, SC[Math.floor(Math.random()*SC.length)], 1.4, { type:"triangle", vol:.015, att:.012, cut:1700 });
      s.pl += .9 + Math.random() * 2.2;
    }
  }

  const SCHED = { menu: schedMenu, game: schedGame };

  function startTrack(name) {
    ensure(); if (tracks[name]) return;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.4);
    g.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.15;
    const tr = { g, s: { n:t0, b:0, dn:t0, pn:t0, pl:t0+1 } };
    SCHED[name](tr);
    tr.timer = setInterval(() => { try { SCHED[name](tr); } catch(e){} }, 350);
    tracks[name] = tr;
  }

  function stopTrack(name) {
    const tr = tracks[name]; if (!tr) return; clearInterval(tr.timer);
    try {
      tr.g.gain.cancelScheduledValues(ctx.currentTime);
      tr.g.gain.setValueAtTime(tr.g.gain.value, ctx.currentTime);
      tr.g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
    } catch(e) {}
    setTimeout(() => { try { tr.g.disconnect(); } catch(e) {} }, 1800);
    delete tracks[name];
  }

  return {
    isOn: () => on,
    setScene(name) { cur = name; if (!on) return; Object.keys(tracks).forEach(k => { if (k !== name) stopTrack(k); }); startTrack(name); },
    toggle() { try { ensure(); on = !on; if (on) startTrack(cur); else Object.keys(tracks).forEach(k => stopTrack(k)); } catch(e) { on = false; } return on; },
    sfx(kind) {
      try {
        ensure(); const t = ctx.currentTime + 0.01;
        const op = (tt, m, d, o) => { const g = ctx.createGain(); g.gain.value = 1; g.connect(ctx.destination); vox(g, tt, m, d, o); setTimeout(() => { try { g.disconnect(); } catch(e) {} }, (d+.5)*1000); };
        if (kind === "gem")   { op(t, 88, .22, {vol:.042,cut:4200}); op(t+.07, 93, .26, {vol:.032,cut:4200}); }
        if (kind === "doom")  { op(t, 31, 1.4, {vol:.11,cut:240,drop:30}); op(t+.04, 37, 1.1, {type:"sawtooth",vol:.04,cut:220}); }
        if (kind === "hazard") op(t, 39, .5, {type:"sawtooth",vol:.026,cut:420});
        if (kind === "relic") [76,81,88].forEach((m,i) => op(t+i*.1, m, .5, {vol:.036,cut:3800}));
        if (kind === "buy")   { op(t, 69, .3, {vol:.036}); op(t+.1, 76, .35, {vol:.036}); }
        if (kind === "win")   [69,73,76,81].forEach((m,i) => op(t+i*.14, m, .9, {vol:.036,cut:3600}));
        if (kind === "peek")  op(t, 76, .25, {vol:.03,cut:3200});
      } catch(e) {}
    },
  };
}

/* ─── Bots pool ──────────────────────────────────────────────── */
const BOT_POOL = [
  { name:"Godefroy le Hardi",  greed:.85, explorerId:"diego"  },
  { name:"Dame Ysolt",          greed:.50, explorerId:"sofia"  },
  { name:"Frère Aldric",        greed:.25, explorerId:"miguel" },
  { name:"Mathilde la Rousse",  greed:.68, explorerId:"kira"   },
  { name:"Brunor le Noir",      greed:.42, explorerId:"yuna"   },
  { name:"Perceval le Jeune",   greed:.75, explorerId:"diego"  },
  { name:"Aliénor la Sage",     greed:.32, explorerId:"sofia"  },
  { name:"Tancrède le Borgne",  greed:.58, explorerId:"miguel" },
];

function eloToSkill(elo) { return clamp((elo - 850) / 700, 0, 1); }

function makeBots(n, playerElo) {
  return shuffle(BOT_POOL).slice(0, n).map((b, i) => {
    const elo = Math.round(clamp(playerElo + gauss() * 110, 850, 1650));
    const exp = EXPLORERS.find(e => e.id === b.explorerId) || EXPLORERS[0];
    const p = makePlayer("bot" + i, b.name, exp, false);
    p.greed = b.greed; p.elo = elo; p.skill = eloToSkill(elo);
    return p;
  });
}

/* ─── ELO ────────────────────────────────────────────────────── */
function computeEloChange(profile, game, myId) {
  const bots = game.players.filter(p => !p.isHuman);
  if (!bots.length) return 0;
  const me = game.players.find(p => p.id === myId);
  const K = 42 / bots.length;
  let delta = 0;
  bots.forEach(bot => {
    const exp = 1 / (1 + Math.pow(10, (bot.elo - profile.elo) / 400));
    const s = me.chest > bot.chest ? 1 : me.chest === bot.chest ? 0.5 : 0;
    delta += K * (s - exp);
  });
  return Math.round(delta);
}

/* ================================================================
   ROOT
   ================================================================ */
export default function App() {
  const [mode, setMode] = useState(null);
  const audio = useRef(createAudio());
  useEffect(() => () => {}, []);

  if (!mode) return (
    <Shell audio={audio.current}>
      <ModeSelect onSelect={setMode} />
    </Shell>
  );
  if (mode === "solo")  return <SoloGame  audio={audio.current} onBack={() => setMode(null)} />;
  if (mode === "multi") return <MultiGame audio={audio.current} onBack={() => setMode(null)} />;
  return null;
}

/* ================================================================
   MODE SOLO  (1 humain + 1–7 bots)
   ================================================================ */
function SoloGame({ audio, onBack }) {
  const [screen, setScreen]         = useState("home");
  const [selExp, setSelExp]         = useState(EXPLORERS[0]);
  const [tableSize, setTableSize]   = useState(4);
  const [g, setG]                   = useState(null);
  const [showShop, setShowShop]     = useState(false);
  const [musicOn, setMusicOn]       = useState(false);
  const [eloResult, setEloResult]   = useState(null);
  const [profile, setProfile]       = useState({ elo:1000, games:0, wins:0, peak:1000 });
  const [localDec, setLocalDec]     = useState(null);
  const [flash, setFlash]           = useState("");
  const flashRef = useRef(null);

  const showFlash = msg => { setFlash(msg); clearTimeout(flashRef.current); flashRef.current = setTimeout(() => setFlash(""), 2800); };

  useEffect(() => { audio.setScene(screen === "game" ? "game" : "menu"); }, [screen]);
  useEffect(() => {
    if (!g?.lastEvent) return;
    const map = { gem:"gem", doom:"doom", hazard:"hazard", relic:"relic", "relic-taken":"relic" };
    if (map[g.lastEvent]) audio.sfx(map[g.lastEvent]);
  }, [g?.eventId, g?.lastEvent]);

  const startMatch = () => {
    const n = clamp(tableSize - 1, 1, 7);
    const bots = makeBots(n, profile.elo);
    const human = makePlayer("you", "Vous", selExp, true);
    let gs = makeInitialGameState();
    gs.players = [human, ...bots];
    gs = initRound(gs);
    setG(gs); setLocalDec(null); setScreen("game");
  };

  const decide = stays => {
    if (!g) return;
    setLocalDec(stays);
    const decisions = {};
    g.players.forEach(p => {
      if (!p.inTemple) return;
      decisions[p.id] = p.isHuman ? stays : botDecide(p, g);
    });
    const ng = applyDecisions(g, decisions);
    setG(ng); setLocalDec(null);
  };

  const stepBots = () => {
    if (!g) return;
    const decisions = {};
    g.players.filter(p => p.inTemple).forEach(p => { decisions[p.id] = botDecide(p, g); });
    setG(applyDecisions(g, decisions));
  };

  const usePeek = () => {
    if (!g) return;
    const ng = useMiguelPeek(g, "you");
    setG(ng); audio.sfx("peek");
    const card = ng.players.find(p => p.id === "you")?.peekResult;
    if (card) showFlash(peekLabel(card));
  };

  const handleRoundEnd = () => {
    if (!g) return;
    if (g.round >= 5) {
      const ng = finishGame(g);
      const delta = computeEloChange(profile, ng, "you");
      const won = ng.winner === "you";
      const np = { ...profile, elo: Math.max(100, profile.elo + delta), games: profile.games+1, wins: profile.wins+(won?1:0) };
      np.peak = Math.max(np.peak || 0, np.elo);
      setProfile(np); setEloResult({ delta, won, before:profile.elo, after:np.elo }); setG(ng);
      if (won) audio.sfx("win");
      setScreen("end");
    } else {
      setShowShop(true);
    }
  };

  const closeShop = () => { setShowShop(false); setG(cur => initRound(cur)); setLocalDec(null); };

  const handleBuy = itemId => {
    if (!g) return;
    const { game:ng, error } = buyItem(g, "you", itemId);
    if (error) { showFlash(error); return; }
    setG(ng); audio.sfx("buy");
  };

  if (screen === "home") return (
    <Shell audio={audio} onBack={onBack} musicOn={musicOn} onMusic={() => setMusicOn(audio.toggle())}>
      <SoloHome profile={profile} selExp={selExp} onSelExp={setSelExp}
        tableSize={tableSize} onTableSize={setTableSize} onStart={startMatch} />
    </Shell>
  );
  if (screen === "end" && g && eloResult) return (
    <Shell audio={audio} onBack={() => setScreen("home")} musicOn={musicOn} onMusic={() => setMusicOn(audio.toggle())}>
      <EndScreen g={g} myId="you" elo={eloResult} onHome={() => setScreen("home")} onReplay={startMatch} />
    </Shell>
  );
  if (screen === "game" && g) return (
    <Shell audio={audio} onBack={() => setScreen("home")} musicOn={musicOn} onMusic={() => setMusicOn(audio.toggle())}>
      {showShop && <ShopOverlay g={g} myId="you" onBuy={handleBuy} onClose={closeShop} />}
      <GameView g={g} myId="you" localDec={localDec} flash={flash}
        onDecide={decide} onStep={stepBots} onPeek={usePeek} onRoundEnd={handleRoundEnd} />
    </Shell>
  );
  return null;
}

/* ================================================================
   MODE MULTI  (2 humains + 0–6 bots via Supabase)
   ================================================================ */
function MultiGame({ audio, onBack }) {
  const sb                          = useSupabaseGame();
  const [screen, setScreen]         = useState("entry");
  const [myId, setMyId]             = useState(null);       // "p1" | "p2"
  const [myName, setMyName]         = useState("");
  const [selExp, setSelExp]         = useState(EXPLORERS[0]);
  const [botCount, setBotCount]     = useState(0);          // 0–6 bots partagés
  const [joinCode, setJoinCode]     = useState("");
  const [joinErr, setJoinErr]       = useState("");
  const [musicOn, setMusicOn]       = useState(false);
  const [localDec, setLocalDec]     = useState(null);
  const [shopDone, setShopDone]     = useState(false);
  const [flash, setFlash]           = useState("");
  const flashRef = useRef(null);
  const gs = sb.gameState;

  const showFlash = msg => { setFlash(msg); clearTimeout(flashRef.current); flashRef.current = setTimeout(() => setFlash(""), 2800); };

  useEffect(() => { audio.setScene(screen === "game" ? "game" : "menu"); }, [screen]);

  // Transitions d'état reçues via Realtime
  useEffect(() => {
    if (!gs) return;
    // p2 rejoint → lobby
    if (screen === "entry" && gs.phase === "lobby" && myId === "p2") setScreen("lobby");
    // partie lancée → game
    if (screen === "lobby" && gs.phase !== "lobby" && gs.phase !== "ready") setScreen("game");
    // shop
    if (gs.phase === "shop") setShopDone(!!gs.shopDecisions?.[myId]);
    // fin
    if (gs.phase === "finished" && screen !== "end") setScreen("end");
  }, [gs?.phase, gs?.players?.length]);

  // Sons
  useEffect(() => {
    if (!gs?.lastEvent) return;
    const map = { gem:"gem", doom:"doom", hazard:"hazard", relic:"relic", "relic-taken":"relic" };
    if (map[gs.lastEvent]) audio.sfx(map[gs.lastEvent]);
  }, [gs?.eventId, gs?.lastEvent]);

  /* ── Créer ── */
  const createGame = async () => {
    const me = makePlayer("p1", myName || "Joueur 1", selExp, true);
    let gs0 = makeInitialGameState();
    gs0.players = [me];
    gs0.phase = "lobby";
    gs0.hostBotCount = botCount;   // l'hôte décide du nombre de bots
    const code = await sb.createGame(gs0);
    if (!code) { showFlash("Impossible de créer la partie (Supabase non configuré ?)"); return; }
    setMyId("p1"); sb.setMyId("p1"); setScreen("lobby");
  };

  /* ── Rejoindre ── */
  const joinGame = async () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 4) { setJoinErr("Code à 4 lettres."); return; }
    const res = await sb.joinGame(code);
    if (res.error) { setJoinErr(res.error); return; }
    const me = makePlayer("p2", myName || "Joueur 2", selExp, true);
    const ng = deepClone(res.state);
    ng.players.push(me);
    ng.phase = "ready";
    await sb.pushState(ng);
    setMyId("p2"); sb.setMyId("p2"); setScreen("lobby");
  };

  /* ── Lancer (hôte) ── */
  const startGame = async () => {
    const data = deepClone(gs);
    // Ajouter les bots
    const n = data.hostBotCount || 0;
    if (n > 0) {
      const avgElo = 1000;
      const bots = makeBots(n, avgElo);
      data.players = [...data.players, ...bots];
    }
    const ng = initRound(data);
    await sb.pushState(ng); setScreen("game");
  };

  /* ── Décision ── */
  const decide = async stays => {
    if (!gs || localDec !== null) return;
    setLocalDec(stays);
    const ng = deepClone(gs);
    ng.decisions = ng.decisions || {};
    ng.decisions[myId] = stays;
    const me = ng.players.find(p => p.id === myId);
    ng.log.push(`${me?.name} ${stays ? "continue dans la mine." : "rentre au camp."}`);

    // Décisions des bots (calculées par l'hôte seulement pour éviter les doublons)
    const inTemple = ng.players.filter(p => p.inTemple);
    if (myId === "p1") {
      inTemple.filter(p => !p.isHuman).forEach(p => { ng.decisions[p.id] = botDecide(p, ng); });
    }

    // Tous les humains ont décidé ?
    const humanInTemple = inTemple.filter(p => p.isHuman);
    const allHumansDecided = humanInTemple.every(p => ng.decisions[p.id] !== undefined);
    const botsDecided = inTemple.filter(p => !p.isHuman).every(p => ng.decisions[p.id] !== undefined);

    if (allHumansDecided && (botsDecided || myId === "p1")) {
      const resolved = applyDecisions(ng, ng.decisions);
      await sb.pushState(resolved);
    } else {
      await sb.pushState(ng);
    }
    setLocalDec(null);
  };

  /* ── Miguel peek ── */
  const usePeek = async () => {
    if (!gs) return;
    const ng = useMiguelPeek(deepClone(gs), myId);
    await sb.pushState(ng); audio.sfx("peek");
    const card = ng.players.find(p => p.id === myId)?.peekResult;
    if (card) showFlash(peekLabel(card));
  };

  /* ── Fin de manche ── */
  const handleRoundEnd = async () => {
    if (!gs) return;
    if (gs.round >= 5) {
      await sb.pushState(finishGame(deepClone(gs)));
    } else {
      const ng = deepClone(gs);
      ng.phase = "shop"; ng.shopDecisions = {};
      await sb.pushState(ng);
    }
  };

  /* ── Boutique ── */
  const handleBuy = async itemId => {
    if (!gs) return;
    const { game:ng, error } = buyItem(deepClone(gs), myId, itemId);
    if (error) { showFlash(error); return; }
    await sb.pushState(ng); audio.sfx("buy");
  };

  const confirmShop = async () => {
    if (!gs) return;
    const ng = deepClone(gs);
    ng.shopDecisions = ng.shopDecisions || {};
    ng.shopDecisions[myId] = true;
    const humanIds = ng.players.filter(p => p.isHuman).map(p => p.id);
    const allReady = humanIds.every(id => ng.shopDecisions[id]);
    await sb.pushState(allReady ? initRound(ng) : ng);
    setShopDone(true); setLocalDec(null);
  };

  const reset = () => { setScreen("entry"); setMyId(null); setJoinErr(""); setJoinCode(""); };

  /* ── Render ── */
  if (screen === "entry") return (
    <Shell audio={audio} onBack={onBack} musicOn={musicOn} onMusic={() => setMusicOn(audio.toggle())}>
      <MultiEntry myName={myName} setMyName={setMyName} selExp={selExp} setSelExp={setSelExp}
        botCount={botCount} setBotCount={setBotCount}
        joinCode={joinCode} setJoinCode={setJoinCode} joinErr={joinErr}
        onCreate={createGame} onJoin={joinGame} />
    </Shell>
  );
  if (screen === "lobby") return (
    <Shell audio={audio} onBack={reset} musicOn={musicOn} onMusic={() => setMusicOn(audio.toggle())}>
      <MultiLobby gs={gs} myId={myId} gameCode={sb.gameCode} onStart={startGame} onLeave={reset} />
    </Shell>
  );
  if (screen === "end" && gs) return (
    <Shell audio={audio} onBack={reset} musicOn={musicOn} onMusic={() => setMusicOn(audio.toggle())}>
      <EndScreen g={gs} myId={myId} elo={null} onHome={reset} onReplay={reset} />
    </Shell>
  );
  if (screen === "game" && gs) return (
    <Shell audio={audio} onBack={reset} musicOn={musicOn} onMusic={() => setMusicOn(audio.toggle())}>
      {gs.phase === "shop" && (
        <ShopOverlay g={gs} myId={myId} onBuy={handleBuy} onClose={confirmShop}
          shopDone={shopDone}
          waitOther={!gs.shopDecisions?.[myId === "p1" ? "p2" : "p1"]} />
      )}
      <GameView g={gs} myId={myId} localDec={localDec} flash={flash}
        onDecide={decide}
        onStep={null}     /* pas de "observer" : bots gérés par l'hôte */
        onPeek={usePeek}
        onRoundEnd={handleRoundEnd}
        opponentDecided={!!gs.decisions?.[myId === "p1" ? "p2" : "p1"]} />
    </Shell>
  );
  return null;
}

/* ================================================================
   ÉCRANS
   ================================================================ */

function ModeSelect({ onSelect }) {
  return (
    <div style={S.col} className="fadeUp">
      <div style={{ marginTop:32, textAlign:"center" }}>
        <div style={{ ...S.fell, fontStyle:"italic", fontSize:13, color:T.dim, letterSpacing:2 }}>stop ou encore</div>
        <h1 style={S.title}>LA MINE<br/>MAUDITE</h1>
        <div className="titleGem" style={{ marginTop:8, display:"flex", justifyContent:"center", fontSize:26 }}>💎</div>
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:10, marginTop:28, width:"100%", maxWidth:380 }}>
        <button style={{ ...S.btn, background:"linear-gradient(180deg,#e8c454,#a8841c)", color:"#241a06" }}
          className="hoverable goldSheen" onClick={() => onSelect("solo")}>
          <span style={{ ...S.cinzel, fontSize:15, letterSpacing:2 }}>🤺 SOLO</span>
          <span style={{ ...S.fell, fontSize:12, color:"#3a2a10", display:"block", marginTop:2 }}>
            Vous contre 1–7 bots · système ELO
          </span>
        </button>
        <button style={{ ...S.btn, background:"linear-gradient(180deg,#5a9a6a,#2e6a3a)", color:"#0e2414" }}
          className="hoverable" onClick={() => onSelect("multi")}>
          <span style={{ ...S.cinzel, fontSize:15, letterSpacing:2 }}>⚔️ MULTIJOUEUR</span>
          <span style={{ ...S.fell, fontSize:12, color:"#1a3a1a", display:"block", marginTop:2 }}>
            2 humains + 0–6 bots · temps réel
          </span>
        </button>
      </div>
    </div>
  );
}

/* ── Solo Home ─────────────────────────────────────────────── */
function SoloHome({ profile, selExp, onSelExp, tableSize, onTableSize, onStart }) {
  const size = clamp(tableSize, 2, 8);
  return (
    <div style={S.col} className="fadeUp">
      <div style={{ ...S.panel, marginTop:20, maxWidth:440, width:"100%", padding:"18px 20px" }}>
        <SectionLabel>EXPLORATEUR</SectionLabel>
        <ExplorerPicker selected={selExp} onSelect={onSelExp} />
        {selExp && <ExplorerCard exp={selExp} />}
        <div style={S.hr} />
        <TableSizePicker label="Joueurs à la table" min={2} max={8} value={size} onChange={onTableSize}
          sublabel={`vous + ${size-1} bot${size>2?"s":""}`} />
        <div style={S.hr} />
        <div style={{ display:"flex" }}>
          {[["ELO",profile.elo],["Parties",profile.games],["Victoires",profile.wins],["Sommet",profile.peak||profile.elo]].map(([l,v]) => (
            <Stat key={l} label={l} value={v} />
          ))}
        </div>
      </div>
      <Btn onClick={onStart} style={{ maxWidth:440, width:"100%" }}>⛏ DESCENDRE DANS LA MINE</Btn>
    </div>
  );
}

/* ── Multi Entry ───────────────────────────────────────────── */
function MultiEntry({ myName, setMyName, selExp, setSelExp, botCount, setBotCount, joinCode, setJoinCode, joinErr, onCreate, onJoin }) {
  const [tab, setTab] = useState("create");
  return (
    <div style={S.col} className="fadeUp">
      <div style={{ ...S.cinzel, fontSize:20, color:T.goldBright, letterSpacing:4, marginTop:22 }}>MULTIJOUEUR</div>
      <div style={{ ...S.fell, fontSize:13, color:T.dim, fontStyle:"italic", marginTop:3 }}>2 humains + bots optionnels</div>

      <div style={{ ...S.panel, marginTop:16, maxWidth:420, width:"100%", padding:"18px 20px" }}>
        <input style={S.input} placeholder="Votre nom…" value={myName} onChange={e => setMyName(e.target.value)} maxLength={14} />
        <SectionLabel style={{ marginTop:14 }}>EXPLORATEUR</SectionLabel>
        <ExplorerPicker selected={selExp} onSelect={setSelExp} />
        {selExp && <ExplorerCard exp={selExp} compact />}
      </div>

      {/* Onglets Créer / Rejoindre */}
      <div style={{ display:"flex", gap:0, marginTop:10, width:"100%", maxWidth:420, borderRadius:8, overflow:"hidden", border:`1px solid ${T.line}` }}>
        {[["create","⚔ CRÉER"],["join","🚪 REJOINDRE"]].map(([t,l]) => (
          <button key={t} onClick={() => setTab(t)} style={{
            flex:1, padding:"11px 0", border:"none", cursor:"pointer",
            background: tab===t ? "rgba(201,162,39,.15)" : "rgba(0,0,0,.3)",
            ...S.cinzel, fontSize:12, color: tab===t ? T.goldBright : T.dim, letterSpacing:2,
          }}>{l}</button>
        ))}
      </div>

      {tab === "create" && (
        <div style={{ width:"100%", maxWidth:420 }}>
          <div style={{ ...S.panel, marginTop:10, padding:"12px 16px" }}>
            <TableSizePicker label="Bots dans la partie" min={0} max={6} value={botCount} onChange={setBotCount}
              sublabel={botCount===0?"Aucun bot — humains seulement":`${botCount} bot${botCount>1?"s":""} partagé${botCount>1?"s":""}`} />
          </div>
          <Btn onClick={onCreate} style={{ width:"100%", marginTop:8 }}>CRÉER LA PARTIE</Btn>
        </div>
      )}

      {tab === "join" && (
        <div style={{ width:"100%", maxWidth:420, marginTop:10 }}>
          <input style={{ ...S.input, fontSize:28, textAlign:"center", letterSpacing:10, ...S.cinzel, textTransform:"uppercase" }}
            placeholder="XXXX" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} maxLength={4} />
          {joinErr && <div style={{ ...S.fell, color:"#d96a4a", fontSize:13, marginTop:6, fontStyle:"italic" }}>{joinErr}</div>}
          <Btn onClick={onJoin} style={{ width:"100%", marginTop:8 }}>REJOINDRE</Btn>
        </div>
      )}
    </div>
  );
}

/* ── Multi Lobby ───────────────────────────────────────────── */
function MultiLobby({ gs, myId, gameCode, onStart, onLeave }) {
  const p1 = gs?.players?.find(p => p.id === "p1");
  const p2 = gs?.players?.find(p => p.id === "p2");
  const bots = gs?.players?.filter(p => !p.isHuman) || [];
  const ready = !!(p1 && p2);
  const n = gs?.hostBotCount || 0;
  return (
    <div style={S.col} className="fadeUp">
      <div style={{ ...S.cinzel, fontSize:20, color:T.goldBright, letterSpacing:4, marginTop:22 }}>SALON D'ATTENTE</div>
      <div style={{ ...S.panel, marginTop:16, maxWidth:380, width:"100%", padding:22, textAlign:"center" }}>
        <SectionLabel>CODE DE LA PARTIE</SectionLabel>
        <div style={{ ...S.cinzel, fontSize:52, color:T.goldBright, letterSpacing:14, textShadow:"0 0 22px rgba(232,196,84,.4)", marginTop:6 }}>{gameCode}</div>
        <div style={{ ...S.fell, fontSize:12, color:T.dim, marginTop:6, fontStyle:"italic" }}>Partage ce code à ton adversaire</div>
      </div>
      <div style={{ ...S.panel, marginTop:10, maxWidth:380, width:"100%", padding:"6px 12px" }}>
        {[{id:"p1",pl:p1,label:"Hôte"},{id:"p2",pl:p2,label:"Invité"}].map(({id,pl,label}) => (
          <div key={id} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 8px", borderRadius:6, background:id===myId?"rgba(201,162,39,.07)":"transparent" }}>
            <span style={{ fontSize:22 }}>{pl?.explorer?.emoji||"—"}</span>
            <div style={{ flex:1 }}>
              <span style={{ ...S.cinzel, fontSize:13, color:T.parch }}>{pl?.name||"—"}</span>
              {id===myId && <span style={{ ...S.fell, fontSize:11, color:T.dim }}> (vous)</span>}
              <div style={{ ...S.fell, fontSize:11, color:T.dim }}>{label} · {pl?.explorer?.name||"en attente…"}</div>
            </div>
            <span style={{ ...S.fell, fontSize:12, color:pl?"#8fbf7d":T.dim, fontStyle:"italic" }}>
              {pl ? "✓ connecté" : "en attente…"}
            </span>
          </div>
        ))}
        {n > 0 && (
          <div style={{ padding:"7px 8px", borderTop:`1px solid ${T.line}`, marginTop:4 }}>
            <div style={{ ...S.fell, fontSize:12, color:T.dim, fontStyle:"italic" }}>+ {n} bot{n>1?"s":""} rejoindront au lancement</div>
          </div>
        )}
      </div>
      {myId === "p1" && ready && (
        <Btn onClick={onStart} style={{ maxWidth:380, width:"100%", marginTop:12 }}>⛏ LANCER LA PARTIE</Btn>
      )}
      {myId === "p1" && !ready && (
        <div style={{ ...S.fell, color:T.dim, marginTop:14, fontStyle:"italic" }}>En attente de l'adversaire<Dots /></div>
      )}
      {myId === "p2" && (
        <div style={{ ...S.fell, color:ready?"#8fbf7d":T.dim, marginTop:14, fontStyle:"italic" }}>
          {ready ? "✓ Connecté — en attente de l'hôte" : "Connexion en cours…"}
        </div>
      )}
      <button style={{ ...S.fell, background:"none", border:"none", cursor:"pointer", color:T.dim, textDecoration:"underline", marginTop:12, fontSize:14 }} onClick={onLeave}>← Quitter</button>
    </div>
  );
}

/* ================================================================
   VUE DE JEU (solo + multi)
   ================================================================ */
function GameView({ g, myId, localDec, flash, onDecide, onStep, onPeek, onRoundEnd, opponentDecided }) {
  const me       = g?.players?.find(p => p.id === myId);
  const others   = g?.players?.filter(p => p.id !== myId) || [];
  const inTemple = g?.players?.filter(p => p.inTemple) || [];
  const p        = deathProbability(g || {});
  const leftover = pathLeftover(g?.path);
  const relics   = relicsOnPath(g?.path);
  const isDisaster  = g?.roundEndInfo?.type === "disaster";
  const corridorRef = useRef(null);
  const [introRound, setIntroRound] = useState(0);
  const [gainAnim, setGainAnim]     = useState(null);
  const prevPocket = useRef(me?.pocket || 0);

  useEffect(() => { if (corridorRef.current) corridorRef.current.scrollLeft = corridorRef.current.scrollWidth; }, [g?.path?.length]);
  useEffect(() => { setIntroRound(g?.round || 0); }, [g?.round]);
  useEffect(() => {
    const diff = (me?.pocket || 0) - prevPocket.current;
    prevPocket.current = me?.pocket || 0;
    if (diff > 0) setGainAnim({ n:diff, id:g?.eventId });
  }, [me?.pocket, g?.eventId]);

  const meInTemple     = me?.inTemple;
  const myDecSent      = localDec !== null || g?.decisions?.[myId] !== undefined;
  const canPeek        = me?.explorer?.id === "miguel"
    && !me?.usedAbilityThisRound
    && meInTemple
    && g?.phase === "decision"
    && !!onPeek
    && g?.currentEvent?.effect !== "noVision";
  const showStep       = g?.phase === "decision" && !meInTemple && !!onStep;
  const showWaiting    = g?.phase === "decision" && !meInTemple && !onStep;

  if (!g || !me) return <Loading />;

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:10, paddingBottom:28, position:"relative" }}>

      {/* Intro manche */}
      {introRound > 0 && (
        <div key={"intro"+introRound} style={S.roundIntro} className="roundIntro" aria-hidden="true">
          <div style={{ ...S.cinzel, fontSize:11, letterSpacing:6, color:T.goldDim }}>MANCHE</div>
          <div style={{ ...S.cinzel, fontWeight:900, fontSize:56, color:T.goldBright, lineHeight:1 }}>{ROMAN[(g.round||1)-1]}</div>
          {g.currentEvent?.effect !== "none" && (
            <div style={{ ...S.fell, fontSize:13, color:T.parch, marginTop:6, fontStyle:"italic" }}>{g.currentEvent?.emoji} {g.currentEvent?.name}</div>
          )}
        </div>
      )}
      {isDisaster && <div key={"fl"+g.eventId} style={S.redFlash} className="redFlash" aria-hidden="true" />}
      {flash && <div style={S.toast} className="fadeUp">{flash}</div>}

      {/* Événement mondial */}
      {g.currentEvent?.effect !== "none" && (
        <div style={{ ...S.panel, padding:"7px 13px", display:"flex", alignItems:"center", gap:8, borderColor:"rgba(201,162,39,.28)" }}>
          <span style={{ fontSize:15 }}>{g.currentEvent.emoji}</span>
          <span style={{ ...S.cinzel, fontSize:11, letterSpacing:1, color:T.goldBright }}>{g.currentEvent.name}</span>
          <span style={{ ...S.fell, fontSize:11.5, color:T.dim, fontStyle:"italic" }}>{g.currentEvent.desc}</span>
        </div>
      )}

      {/* Bandeau manche + périls */}
      <div style={{ ...S.panel, display:"flex", alignItems:"center", padding:"9px 13px", gap:11 }}>
        <div style={{ display:"flex", gap:5 }}>
          {ROMAN.map((r,i) => (
            <span key={r} style={{ fontSize:12, opacity:i+1<g.round?.4:i+1===g.round?1:.14,
              filter:i+1===g.round?"drop-shadow(0 0 4px #e8c454)":"none" }}>
              {i+1 === g.round ? "🔥" : "🕯️"}
            </span>
          ))}
        </div>
        <div style={{ width:1, alignSelf:"stretch", background:T.line }} />
        <div style={{ display:"flex", gap:9, flex:1 }}>
          {HAZARDS.map(h => {
            const seen = g.hazardSeen?.[h.type] || 0;
            return (
              <span key={h.type} title={`${h.name}${seen ? ` (vu ${seen}×)` : ""}`}
                className={seen ? "hazardLit" : ""}
                style={{ fontSize:15, opacity:seen?1:.2, transition:"opacity .4s" }}>
                {h.emoji}
              </span>
            );
          })}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:5 }}>
          <span style={{ fontSize:12 }}>☠️</span>
          <div style={{ width:40, height:3, background:"rgba(255,255,255,.08)", borderRadius:2, overflow:"hidden" }}>
            <div style={{ height:"100%", borderRadius:2, width:`${p*100}%`, background:p>.25?"#c5503a":T.goldDim, transition:"width .5s" }} />
          </div>
          <span style={{ ...S.cinzel, fontSize:11, color:p>.25?"#d96a4a":T.dim, minWidth:28, textAlign:"right" }}>{Math.round(p*100)}%</span>
        </div>
      </div>

      {/* Chemin */}
      <div style={{ ...S.corridor, position:"relative" }} className={isDisaster?"shake":""}>
        <Sparks eventId={g.eventId} type={g.lastEvent} />
        <div ref={corridorRef} style={S.corridorInner}>
          {(g.path||[]).map((c,i) => <PathCard key={c.uid||i} card={c} isLast={i===g.path.length-1} />)}
          {!(g.path||[]).length && <span style={{ ...S.fell, color:T.dim, fontStyle:"italic", fontSize:12 }}>La mine vous attend…</span>}
        </div>
        {(leftover>0 || relics.length>0) && (
          <div style={{ ...S.fell, fontSize:12, color:T.goldDim, padding:"0 13px 7px", fontStyle:"italic", display:"flex", gap:8, flexWrap:"wrap" }}>
            {leftover>0 && <span>💎 {leftover} au sol</span>}
            {relics.length>0 && <span>✨ {relics.length} relique{relics.length>1?"s":""} (seul !)</span>}
          </div>
        )}
      </div>

      {/* Autres joueurs (adversaires + bots) */}
      {others.map(opp => {
        const hideP = g.currentEvent?.effect === "hidePockets" && opp.explorer?.id !== "yuna";
        const isHumanOpp = opp.isHuman;
        return (
          <div key={opp.id} style={{ ...S.panel, padding:"9px 12px", display:"flex", gap:10, alignItems:"center", opacity:opp.inTemple?1:.5, transition:"opacity .4s" }}>
            <span style={{ fontSize:20 }}>{opp.explorer?.emoji||"⚔️"}</span>
            <div style={{ flex:1 }}>
              <div style={{ ...S.cinzel, fontSize:12, color:T.parch }}>
                {opp.name}
                {!opp.isHuman && <span style={{ ...S.fell, fontSize:10, color:T.dim }}> (bot)</span>}
                <span style={{ ...S.fell, fontSize:10, color:opp.inTemple?"#8fbf7d":T.dim, marginLeft:6, fontStyle:"italic" }}>
                  {opp.inTemple?"⛏ mine":"🏕 camp"}
                </span>
                {isHumanOpp && opponentDecided && opp.inTemple && g.phase==="decision" && (
                  <span style={{ ...S.fell, fontSize:10, color:"#8fbf7d", marginLeft:6 }}>✓ décidé</span>
                )}
              </div>
              <div style={{ ...S.fell, fontSize:10, color:T.dim }}>{opp.explorer?.name} — {opp.explorer?.desc}</div>
            </div>
            <div style={{ textAlign:"right" }}>
              <div style={{ ...S.cinzel, fontSize:11, color:T.dim }}>sac : {hideP&&opp.isHuman?"?":opp.pocket}</div>
              <div style={{ ...S.cinzel, fontSize:12, color:T.goldBright }}>🧰 {hideP&&opp.isHuman&&opp.inTemple?"?":opp.chest}</div>
            </div>
          </div>
        );
      })}

      {/* Moi */}
      <div style={{ ...S.panel, padding:"10px 12px", background:"rgba(201,162,39,.06)", display:"flex", gap:10, alignItems:"center" }}>
        <span style={{ fontSize:24 }}>{me.explorer?.emoji||"🤺"}</span>
        <div style={{ flex:1 }}>
          <div style={{ ...S.cinzel, fontSize:13, color:T.goldBright }}>
            {me.name} <span style={{ ...S.fell, fontSize:10, color:T.dim }}>(vous)</span>
            <span style={{ ...S.fell, fontSize:10, color:meInTemple?"#8fbf7d":T.dim, marginLeft:6, fontStyle:"italic" }}>
              {meInTemple?"⛏ mine":"🏕 camp"}
            </span>
          </div>
          <div style={{ ...S.fell, fontSize:10, color:T.dim, marginTop:1 }}>{me.explorer?.ability}</div>
          <div style={{ display:"flex", gap:5, marginTop:3, flexWrap:"wrap" }}>
            {me.items?.filter(i=>!i.used).map((it,j) => (
              <span key={j} title={`${it.name} — ${it.desc}`} style={{ fontSize:15 }}>{it.emoji}</span>
            ))}
            {me.relics?.map((r,j) => (
              <span key={j} title={`${r.name} (+${r.value}💎)${r.used?" [utilisée]":""}`} style={{ fontSize:13, opacity:r.used?.4:1 }}>{r.emoji}</span>
            ))}
          </div>
        </div>
        <div style={{ textAlign:"right" }}>
          <div style={{ position:"relative", display:"inline-block" }}>
            <span style={{ ...S.cinzel, fontSize:13, color:T.parch }}>
              sac : <span key={"pk"+me.pocket} className="pop">{me.pocket}</span> 💎
            </span>
            {gainAnim && <span key={gainAnim.id} className="floatUp" style={S.floatGain}>+{gainAnim.n}</span>}
          </div>
          <div style={{ ...S.cinzel, fontSize:14, color:T.goldBright }}>🧰 {me.chest}</div>
        </div>
      </div>

      {/* Journal */}
      <div style={S.log}>
        {(g.log||[]).slice(-3).map((l,i,arr) => (
          <div key={i} className={i===arr.length-1?"logIn":""}
            style={{ ...S.fell, fontSize:13, lineHeight:1.5, color:i===arr.length-1?T.parch:T.dim }}>{l}</div>
        ))}
      </div>

      {/* ── ACTIONS ── */}

      {/* Peek Miguel */}
      {canPeek && (
        <button style={{ ...S.panel, padding:"8px 13px", cursor:"pointer", display:"flex", alignItems:"center", gap:8, border:`1px solid ${T.goldDim}` }}
          className="hoverable" onClick={onPeek}>
          <span style={{ fontSize:15 }}>👁️</span>
          <div>
            <div style={{ ...S.cinzel, fontSize:12, color:T.goldBright, letterSpacing:1 }}>Pouvoir Miguel — Voir la prochaine carte</div>
            <div style={{ ...S.fell, fontSize:11, color:T.dim, fontStyle:"italic" }}>1×/manche · utilise avant de décider</div>
          </div>
        </button>
      )}

      {/* Résultat du peek */}
      {me?.peekResult && meInTemple && (
        <div style={{ ...S.panel, padding:"8px 13px", borderColor:T.goldDim, display:"flex", gap:8, alignItems:"center" }}>
          <span style={{ fontSize:14 }}>👁️</span>
          <span style={{ ...S.fell, fontSize:12, color:T.goldBright }}>{peekLabel(me.peekResult)}</span>
        </div>
      )}

      {/* Décision */}
      {g.phase === "decision" && meInTemple && !myDecSent && (
        <div style={{ display:"flex", gap:10 }} className="fadeUp">
          <button style={{ ...S.choiceBtn, borderColor:"#7d5a26" }} className="hoverable" onClick={() => onDecide(true)}>
            <span style={{ fontSize:20 }}>⚔️</span>
            <div style={{ ...S.cinzel, fontSize:13, letterSpacing:1 }}>Continuer</div>
            <div style={{ ...S.fell, fontSize:11.5, color:T.dim }}>{me.pocket} gemme{me.pocket!==1?"s":""} en jeu</div>
          </button>
          <button style={{ ...S.choiceBtn, borderColor:"#46603f" }} className="hoverable" onClick={() => onDecide(false)}>
            <span style={{ fontSize:20 }}>🏕️</span>
            <div style={{ ...S.cinzel, fontSize:13, letterSpacing:1 }}>Rentrer</div>
            <div style={{ ...S.fell, fontSize:11.5, color:T.dim }}>
              sécuriser{leftover>0?" + butin au sol":""}{relics.length>0?" + relique si seul":""}
            </div>
          </button>
        </div>
      )}

      {g.phase === "decision" && meInTemple && myDecSent && (
        <div style={{ ...S.panel, padding:12, textAlign:"center" }}>
          <div style={{ ...S.cinzel, fontSize:12, color:T.goldBright }}>Décision envoyée ✓</div>
          <div style={{ ...S.fell, fontSize:11.5, color:T.dim, fontStyle:"italic", marginTop:3 }}>
            {localDec ? "Vous continuez…" : "Vous rentrez…"} en attente<Dots />
          </div>
        </div>
      )}

      {showStep && (
        <button style={{ ...S.choiceBtn, width:"100%", borderColor:T.line }} className="hoverable" onClick={onStep}>
          <span style={{ fontSize:15 }}>👁️</span>
          <div style={{ ...S.cinzel, fontSize:12 }}>Observer la suite</div>
          <div style={{ ...S.fell, fontSize:11.5, color:T.dim }}>{inTemple.length} encore dans la mine</div>
        </button>
      )}

      {showWaiting && (
        <div style={{ ...S.panel, padding:10, textAlign:"center" }}>
          <div style={{ ...S.fell, fontSize:12, color:T.dim, fontStyle:"italic" }}>
            Vous êtes au camp — en attente de la résolution<Dots />
          </div>
        </div>
      )}

      {/* Fin de manche */}
      {g.phase === "roundEnd" && (
        <div style={{ ...S.panel, padding:18, textAlign:"center" }} className="fadeUp">
          {isDisaster ? (
            <>
              <div style={{ fontSize:30 }} className="pulse">{g.roundEndInfo?.hazard?.emoji}</div>
              <div style={{ ...S.cinzel, fontSize:15, color:"#d96a4a", marginTop:7, letterSpacing:1 }}>
                {g.roundEndInfo?.hazard?.name} !
              </div>
              <div style={{ ...S.fell, fontSize:13, color:T.dim, marginTop:3 }}>
                {g.roundEndInfo?.victims?.join(", ")} {g.roundEndInfo?.victims?.length>1?"perdent":"perd"} leur sac.
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize:24 }}>🌙</div>
              <div style={{ ...S.cinzel, fontSize:15, color:T.goldBright, marginTop:7 }}>
                Fin de la manche {ROMAN[(g.round||1)-1]}
              </div>
              <div style={{ display:"flex", justifyContent:"center", gap:22, marginTop:10 }}>
                {g.players?.map(p => (
                  <div key={p.id} style={{ textAlign:"center" }}>
                    <div style={{ ...S.fell, fontSize:11, color:T.dim }}>{p.name}</div>
                    <div style={{ ...S.cinzel, fontSize:14, color:p.id===myId?T.goldBright:T.parch }}>{p.chest}💎</div>
                  </div>
                ))}
              </div>
            </>
          )}
          <Btn onClick={onRoundEnd} style={{ marginTop:13, width:"100%" }}>
            {g.round>=5?"👑 VERDICT":"🛒 BOUTIQUE & SUITE"}
          </Btn>
        </div>
      )}
    </div>
  );
}

/* ── Boutique overlay ──────────────────────────────────────── */
function ShopOverlay({ g, myId, onBuy, onClose, shopDone, waitOther }) {
  const me = g?.players?.find(p => p.id === myId);
  if (!me) return null;
  const itemCount = me.items?.filter(i => !i.used).length || 0;
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(5,3,1,.82)", zIndex:50, display:"flex", alignItems:"center", justifyContent:"center", padding:16, backdropFilter:"blur(2px)" }}>
      <div style={{ background:"#171209", border:`1px solid ${T.gold}`, borderRadius:12, padding:18, maxWidth:440, width:"100%", maxHeight:"88vh", overflowY:"auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
          <div style={{ ...S.cinzel, fontSize:15, letterSpacing:2, color:T.goldBright }}>🛒 BOUTIQUE</div>
          <div style={{ ...S.fell, fontSize:12, color:T.dim }}>{me.chest}💎 · objets {itemCount}/2</div>
        </div>
        {!shopDone ? (
          <>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {ITEMS_CATALOG.map(item => {
                const owned  = me.items?.some(i => i.id===item.id && !i.used);
                const canBuy = me.chest>=item.cost && itemCount<2 && !owned;
                return (
                  <div key={item.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 11px", borderRadius:8,
                    border:`1px solid ${canBuy?T.line:"rgba(255,255,255,.05)"}`,
                    background:owned?"rgba(201,162,39,.05)":"rgba(0,0,0,.2)", opacity:canBuy||owned?1:.5 }}>
                    <span style={{ fontSize:22 }}>{item.emoji}</span>
                    <div style={{ flex:1 }}>
                      <div style={{ display:"flex", gap:7, alignItems:"center" }}>
                        <span style={{ ...S.cinzel, fontSize:12.5, color:T.parch }}>{item.name}</span>
                        <span style={{ fontSize:10.5, color:RARITY_COLOR[item.rarity] }}>{item.rarity}</span>
                      </div>
                      <div style={{ ...S.fell, fontSize:11.5, color:T.dim, fontStyle:"italic" }}>{item.desc}</div>
                    </div>
                    {owned
                      ? <span style={{ ...S.fell, fontSize:11, color:T.goldDim }}>✓</span>
                      : <button style={{ padding:"5px 10px", borderRadius:6, border:"none", background:`linear-gradient(180deg,${T.goldBright},#a8841c)`, color:"#241a06", cursor:"pointer", ...S.cinzel, fontSize:12 }}
                          disabled={!canBuy} onClick={() => onBuy(item.id)}>
                          {item.cost}💎
                        </button>
                    }
                  </div>
                );
              })}
            </div>
            <Btn onClick={onClose} style={{ width:"100%", marginTop:12 }}>⛏ PRÊT POUR LA SUITE</Btn>
          </>
        ) : (
          <div style={{ textAlign:"center", padding:"14px 0" }}>
            <div style={{ ...S.cinzel, fontSize:13, color:"#8fbf7d" }}>✓ Prêt !</div>
            {waitOther && <div style={{ ...S.fell, fontSize:12, color:T.dim, marginTop:5, fontStyle:"italic" }}>En attente de l'adversaire<Dots /></div>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Écran de fin ──────────────────────────────────────────── */
function EndScreen({ g, myId, elo, onHome, onReplay }) {
  const sorted = useMemo(() => [...(g?.players||[])].sort((a,b) => b.chest-a.chest||b.relics.length-a.relics.length), [g]);
  const iWon = sorted[0]?.id === myId;
  return (
    <div style={{ ...S.col, position:"relative" }} className="fadeUp">
      {iWon && <Motes />}
      <div style={{ marginTop:22, textAlign:"center" }}>
        <div style={{ fontSize:44 }} className="pulse">{iWon?"👑":"🪦"}</div>
        <h2 style={{ ...S.cinzel, fontSize:24, color:iWon?T.goldBright:T.parch, margin:"9px 0 2px", letterSpacing:2 }}>
          {iWon?"VICTOIRE":"DÉFAITE"}
        </h2>
        <div style={{ ...S.fell, fontSize:13.5, color:T.dim, fontStyle:"italic" }}>
          {iWon?"les ménestrels chanteront ton nom":"la mine garde ses secrets"}
        </div>
      </div>
      <div style={{ ...S.panel, width:"100%", maxWidth:420, marginTop:18, padding:"4px 8px" }}>
        <div style={{ ...S.fell, fontSize:11.5, color:T.dim, fontStyle:"italic", padding:"7px 11px 2px" }}>les coffres s'ouvrent…</div>
        {sorted.map((pl,i) => (
          <div key={pl.id} className="slideIn"
            style={{ animationDelay:`${i*.15}s`, opacity:0, animationFillMode:"forwards",
              display:"flex", alignItems:"center", gap:10, padding:"8px 10px", borderRadius:6,
              background:pl.id===myId?"rgba(201,162,39,.07)":"transparent" }}>
            <span style={{ ...S.cinzel, width:20, color:i===0?T.goldBright:T.dim, fontSize:13 }}>{i+1}.</span>
            <span style={{ fontSize:22 }}>{pl.explorer?.emoji||"⚔️"}</span>
            <div style={{ flex:1 }}>
              <div style={{ ...S.cinzel, fontSize:13, color:pl.id===myId?T.goldBright:T.parch }}>
                {pl.name}{pl.id===myId&&" (vous)"}{!pl.isHuman&&<span style={{...S.fell,fontSize:10,color:T.dim}}> (bot)</span>}
              </div>
              <div style={{ ...S.fell, fontSize:11, color:T.dim }}>{pl.relics?.length||0} relique{pl.relics?.length!==1?"s":""}</div>
            </div>
            <span style={{ ...S.cinzel, fontSize:15, color:i===0?T.goldBright:T.parch }}>{pl.chest}💎</span>
          </div>
        ))}
      </div>
      {elo && (
        <div style={{ ...S.panel, marginTop:10, maxWidth:420, width:"100%", padding:14, textAlign:"center" }}>
          <span style={{ ...S.cinzel, fontSize:19, color:elo.delta>=0?"#8fbf7d":"#d96a4a" }}>{elo.delta>=0?"+":""}{elo.delta}</span>
          <span style={{ ...S.fell, fontSize:13, color:T.dim, marginLeft:8 }}>{elo.before} → {elo.after} ELO</span>
        </div>
      )}
      <div style={{ display:"flex", gap:9, width:"100%", maxWidth:420, marginTop:14 }}>
        <Btn onClick={onReplay} style={{ flex:1, margin:0 }}>⚔ REJOUER</Btn>
        <button style={{ ...S.choiceBtn, flex:1, borderColor:T.line }} className="hoverable" onClick={onHome}>
          <span style={{ ...S.cinzel, fontSize:12.5, color:T.parch, letterSpacing:2 }}>🏰 ACCUEIL</span>
        </button>
      </div>
    </div>
  );
}

/* ================================================================
   PETITS COMPOSANTS
   ================================================================ */

function ExplorerPicker({ selected, onSelect }) {
  return (
    <div style={{ display:"flex", gap:7, overflowX:"auto", paddingBottom:3 }}>
      {EXPLORERS.map(exp => (
        <button key={exp.id} className="hoverable" onClick={() => onSelect(exp)} style={{
          minWidth:66, padding:"9px 5px", borderRadius:8, cursor:"pointer",
          border:`1px solid ${selected?.id===exp.id?T.goldBright:T.line}`,
          background:selected?.id===exp.id?"rgba(232,196,84,.09)":"rgba(0,0,0,.2)",
          display:"flex", flexDirection:"column", alignItems:"center", gap:3,
          boxShadow:selected?.id===exp.id?"0 0 10px rgba(232,196,84,.2)":"none",
        }}>
          <div style={{ width:32, height:32, borderRadius:"50%", background:exp.color,
            display:"flex", alignItems:"center", justifyContent:"center", fontSize:16,
            border:"1px solid rgba(232,196,84,.3)" }}>{exp.emoji}</div>
          <div style={{ ...S.cinzel, fontSize:9, color:T.parch, textAlign:"center" }}>{exp.name.split(" ")[0]}</div>
          {selected?.id===exp.id && <span style={{ fontSize:9, color:T.goldBright }}>✓</span>}
        </button>
      ))}
    </div>
  );
}

function ExplorerCard({ exp, compact }) {
  return (
    <div style={{ marginTop:8, padding:"8px 11px", background:"rgba(0,0,0,.22)", borderRadius:7, border:`1px solid ${T.line}` }}>
      {!compact && <div style={{ ...S.cinzel, fontSize:12, color:T.goldBright }}>{exp.emoji} {exp.name}</div>}
      {!compact && <div style={{ ...S.fell, fontSize:12, color:T.dim, fontStyle:"italic", marginTop:2 }}>{exp.desc}</div>}
      <div style={{ ...S.fell, fontSize:12, color:T.parch, marginTop:compact?0:4, display:"flex", gap:5, alignItems:"flex-start" }}>
        <span style={{ flexShrink:0, marginTop:2 }}>⭐</span>{exp.ability}
      </div>
      <div style={{ display:"inline-flex", alignItems:"center", gap:4, marginTop:5, padding:"2px 8px", borderRadius:12,
        background:exp.abilityType==="active"?"rgba(90,122,154,.2)":"rgba(107,138,94,.2)",
        border:`1px solid ${exp.abilityType==="active"?"#5a7a9a":"#6b8a5e"}` }}>
        <span style={{ fontSize:9 }}>{exp.abilityType==="active"?"⚡":"🔄"}</span>
        <span style={{ ...S.cinzel, fontSize:9, letterSpacing:1, color:exp.abilityType==="active"?"#8ab0d0":"#8aba8e" }}>
          {exp.abilityType==="active"?"POUVOIR ACTIF":"PASSIF AUTO"}
        </span>
      </div>
    </div>
  );
}

function TableSizePicker({ label, sublabel, min, max, value, onChange }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:12 }}>
      <div style={{ flex:1 }}>
        <div style={{ ...S.cinzel, fontSize:13, color:T.parch }}>{label} : {value}</div>
        <div style={{ ...S.fell, fontSize:11.5, color:T.dim, fontStyle:"italic" }}>{sublabel}</div>
      </div>
      <button style={S.stepBtn} className="hoverable" onClick={() => onChange(value-1)} disabled={value<=min}>−</button>
      <div style={{ display:"flex", gap:4 }}>
        {Array.from({length:max-min+1},(_,i)=>(
          <span key={i} style={{ width:7, height:7, borderRadius:"50%", transition:"background .3s",
            background:i<(value-min)?T.goldBright:"rgba(255,255,255,.1)" }}/>
        ))}
      </div>
      <button style={S.stepBtn} className="hoverable" onClick={() => onChange(value+1)} disabled={value>=max}>+</button>
    </div>
  );
}

function PathCard({ card, isLast }) {
  let bg, border, content;
  if (card.kind === "treasure") {
    bg="linear-gradient(170deg,#e9dab0,#cbb178)"; border="1px solid #9e7e3c";
    content = <><div style={{...S.cinzel,fontSize:21,fontWeight:700,color:"#4a3208"}}>{card.value}</div><div style={{fontSize:13}}>💎</div>{card.leftover>0&&<div style={{...S.fell,fontSize:9,color:"#6e4f18"}}>+{card.leftover}</div>}</>;
  } else if (card.kind === "relic") {
    const rc = RARITY_COLOR[card.rarity]||"#9d87c4";
    bg = card.collected?"#181420":card.destroyed?"#1a1010":"linear-gradient(170deg,#352846,#1f1730)";
    border = card.collected?"1px solid #2c2438":card.destroyed?"1px solid #4a2020":`1px solid ${rc}`;
    content = <><div style={{fontSize:18,opacity:card.collected||card.destroyed?.5:1}}>{card.emoji||"✨"}</div><div style={{...S.fell,fontSize:8.5,color:"#bcaad8",textAlign:"center"}}>{card.name}</div>{card.collected&&<div style={{fontSize:9,color:"#776a8c"}}>emportée</div>}{card.destroyed&&<div style={{fontSize:9,color:"#8c4040"}}>détruite</div>}</>;
  } else {
    const h = HAZARD_BY_TYPE[card.type]||{};
    bg="linear-gradient(170deg,#3c1a14,#22100b)"; border="1px solid #7d2c1e";
    content = <><div style={{fontSize:20}}>{h.emoji}</div><div style={{...S.fell,fontSize:9.5,color:"#d09080"}}>{h.name}</div></>;
  }
  return (
    <div className={isLast?"cardIn":""} style={{ background:bg, border, minWidth:66, height:88, borderRadius:7, flexShrink:0,
      display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2,
      boxShadow:isLast?"0 0 16px rgba(232,196,84,.24),0 5px 9px rgba(0,0,0,.55)":"0 4px 8px rgba(0,0,0,.5)" }}>
      {content}
    </div>
  );
}

function Sparks({ eventId, type }) {
  const cfg = { gem:{c:"#e8c454",n:10}, "relic-taken":{c:"#b89ae0",n:12}, relic:{c:"#b89ae0",n:7}, doom:{c:"#d96a4a",n:15} }[type];
  if (!cfg) return null;
  return (
    <div key={eventId} style={{ position:"absolute", inset:0, pointerEvents:"none", overflow:"hidden", zIndex:2 }} aria-hidden="true">
      {Array.from({length:cfg.n},(_,i) => {
        const a=Math.random()*Math.PI*2, d=22+Math.random()*50;
        return <span key={i} className="spark" style={{ position:"absolute", left:"80%", top:"44%",
          width:3+Math.random()*3, height:3+Math.random()*3, borderRadius:Math.random()<.5?"50%":1,
          background:cfg.c, "--dx":`${Math.cos(a)*d}px`, "--dy":`${Math.sin(a)*d-12}px`,
          animationDelay:`${Math.random()*.1}s` }}/>;
      })}
    </div>
  );
}

const Motes = () => (
  <div style={{ position:"absolute", inset:0, pointerEvents:"none", overflow:"hidden" }} aria-hidden="true">
    {Array.from({length:8},(_,i) => (
      <span key={i} className="mote" style={{ position:"absolute", left:`${8+Math.random()*84}%`, bottom:-10,
        width:3+Math.random()*3, height:3+Math.random()*3, borderRadius:"50%", background:"#e8c454", opacity:0,
        animationDelay:`${Math.random()*5}s`, animationDuration:`${6+Math.random()*5}s` }}/>
    ))}
  </div>
);

const Stat   = ({label,value}) => (
  <div style={{ textAlign:"center", flex:1 }}>
    <div style={{ ...S.cinzel, fontSize:15, color:T.parch }}>{value}</div>
    <div style={{ ...S.fell, fontSize:11, color:T.dim, fontStyle:"italic" }}>{label}</div>
  </div>
);

const SectionLabel = ({children,style}) => (
  <div style={{ ...S.cinzel, fontSize:11, letterSpacing:2, color:T.goldDim, marginBottom:8, ...style }}>{children}</div>
);

const Dots  = () => <span className="dots"><span>.</span><span>.</span><span>.</span></span>;
const Loading = () => <div style={{ ...S.fell, color:T.dim, padding:40, textAlign:"center" }}>Chargement<Dots /></div>;

const Btn = ({ children, onClick, style }) => (
  <button style={{ ...S.btn, background:`linear-gradient(180deg,${T.goldBright},#a8841c)`, color:"#241a06", ...style }}
    className="hoverable goldSheen" onClick={onClick}>
    <span style={{ ...S.cinzel, fontSize:13, letterSpacing:2 }}>{children}</span>
  </button>
);

function Shell({ audio, children, onBack, musicOn, onMusic }) {
  return (
    <div style={S.app}>
      <GlobalStyle />
      <div style={S.vignette} />
      <div style={S.ember} className="flicker" />
      <div style={S.shell}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"6px 2px 4px" }}>
          <button style={{ ...S.iconBtn, fontSize:16 }} className="hoverable" onClick={onBack} disabled={!onBack}>←</button>
          <div style={{ ...S.cinzel, fontSize:12, letterSpacing:5, color:T.goldDim }}>DIAMANT</div>
          <button style={{ ...S.iconBtn, color:musicOn?T.gold:T.dim }} className="hoverable" onClick={onMusic} disabled={!onMusic}>♪</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ── Helper peek label ────────────────────────────────────── */
function peekLabel(card) {
  if (!card) return "";
  if (card.kind === "treasure") return `👁️ Prochaine carte : Trésor de ${card.value} 💎`;
  if (card.kind === "relic")    return `👁️ Prochaine carte : ${card.emoji} ${card.name}`;
  const h = HAZARD_BY_TYPE[card.type];
  return `👁️ Prochaine carte : ${h?.emoji} ${h?.name}`;
}

/* ================================================================
   CSS GLOBAL + TOKENS
   ================================================================ */
const GlobalStyle = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700;900&family=IM+Fell+English:ital@0;1&display=swap');
    *{box-sizing:border-box;}
    body{margin:0;background:#0e0b07;}
    button{font-family:inherit;background:transparent;border:none;padding:0;}
    button:disabled{opacity:.35;cursor:default;}
    button:focus-visible{outline:2px solid #e8c454;outline-offset:2px;}
    input{font-family:inherit;}

    @keyframes flicker{0%,100%{opacity:.5}30%{opacity:.72}55%{opacity:.45}80%{opacity:.65}}
    .flicker{animation:flicker 3.8s ease-in-out infinite;}
    @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
    .fadeUp{animation:fadeUp .5s cubic-bezier(.2,.7,.3,1);}
    @keyframes cardIn{from{opacity:0;transform:translateY(-16px) scale(.9) rotate(-2deg)}to{opacity:1;transform:none}}
    .cardIn{animation:cardIn .42s cubic-bezier(.2,.8,.3,1.2);}
    @keyframes slideIn{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:none}}
    .slideIn{animation:slideIn .4s ease;}
    @keyframes logIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
    .logIn{animation:logIn .3s ease;}
    @keyframes shakeK{0%,100%{transform:none}18%{transform:translate(-5px,1px)}38%{transform:translate(5px,-1px)}58%{transform:translate(-3px,1px)}78%{transform:translate(2px,0)}}
    .shake{animation:shakeK .5s ease;}
    @keyframes pulseK{0%,100%{transform:scale(1)}50%{transform:scale(1.07)}}
    .pulse{animation:pulseK 1.7s ease-in-out infinite;}
    @keyframes hazardGlow{0%,100%{filter:drop-shadow(0 0 2px rgba(217,106,74,.5))}50%{filter:drop-shadow(0 0 7px rgba(217,106,74,.9))}}
    .hazardLit{animation:hazardGlow 1.8s ease-in-out infinite;}
    @keyframes sparkK{from{opacity:1;transform:translate(0,0) scale(1)}to{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.3)}}
    .spark{animation:sparkK .75s cubic-bezier(.2,.6,.5,1) forwards;}
    @keyframes redFlashK{0%{opacity:.45}100%{opacity:0}}
    .redFlash{animation:redFlashK .85s ease-out forwards;}
    @keyframes roundIntroK{0%{opacity:0;transform:scale(.93)}18%{opacity:1;transform:scale(1)}78%{opacity:1}100%{opacity:0}}
    .roundIntro{animation:roundIntroK 1.8s ease forwards;}
    @keyframes popK{0%{transform:scale(1.4)}100%{transform:scale(1)}}
    .pop{display:inline-block;animation:popK .28s cubic-bezier(.2,.8,.3,1.3);}
    @keyframes floatUpK{0%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-16px)}}
    .floatUp{animation:floatUpK .95s ease-out forwards;}
    @keyframes moteK{0%{opacity:0}15%{opacity:.8}85%{opacity:.5}100%{opacity:0;transform:translateY(-70vh)}}
    .mote{animation-name:moteK;animation-timing-function:linear;animation-iteration-count:infinite;}
    @keyframes titleGemK{0%,100%{filter:drop-shadow(0 0 4px rgba(232,196,84,.3));transform:translateY(0)}50%{filter:drop-shadow(0 0 11px rgba(232,196,84,.7));transform:translateY(-2px)}}
    .titleGem{animation:titleGemK 3.2s ease-in-out infinite;}
    .goldSheen{position:relative;overflow:hidden;}
    .goldSheen::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-60%;transform:skewX(-20deg);background:linear-gradient(90deg,transparent,rgba(255,250,230,.3),transparent);animation:sheenK 4.5s ease-in-out infinite;}
    @keyframes sheenK{0%,60%{left:-60%}100%{left:140%}}
    .hoverable{transition:transform .14s ease,filter .14s ease;cursor:pointer;}
    .hoverable:hover:not(:disabled){transform:translateY(-2px);filter:brightness(1.08);}
    .hoverable:active:not(:disabled){transform:translateY(0) scale(.98);}
    @keyframes dotK{0%,60%,100%{opacity:.2}30%{opacity:1}}
    .dots span{animation:dotK 1.3s infinite;}
    .dots span:nth-child(2){animation-delay:.25s;}
    .dots span:nth-child(3){animation-delay:.5s;}
    @media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;}.slideIn,.fadeUp,.roundIntro{opacity:1!important;}.spark,.mote,.redFlash{display:none!important;}}
  `}</style>
);

const T = { bg:"#0e0b07", parch:"#e2d2a6", dim:"#94835f", gold:"#c9a227", goldBright:"#e8c454", goldDim:"#8f7526", line:"rgba(201,162,39,.16)" };

const S = {
  app:      { minHeight:"100vh", background:T.bg, color:T.parch, fontFamily:"'IM Fell English',Georgia,serif" },
  vignette: { position:"fixed", inset:0, pointerEvents:"none", zIndex:0, background:"radial-gradient(ellipse 120% 90% at 50% 0%,transparent 50%,rgba(0,0,0,.55) 100%)" },
  ember:    { position:"fixed", inset:0, pointerEvents:"none", zIndex:0, background:"radial-gradient(ellipse 65% 40% at 50% 12%,rgba(228,160,52,.1),transparent 70%)" },
  shell:    { position:"relative", zIndex:1, maxWidth:540, margin:"0 auto", padding:"10px 14px 30px" },
  col:      { display:"flex", flexDirection:"column", alignItems:"center" },
  cinzel:   { fontFamily:"'Cinzel',Georgia,serif" },
  fell:     { fontFamily:"'IM Fell English',Georgia,serif" },
  title:    { fontFamily:"'Cinzel',serif", fontWeight:900, fontSize:38, lineHeight:1.12, margin:"6px 0 0", color:T.goldBright, letterSpacing:7, textShadow:"0 0 28px rgba(232,196,84,.28)", textAlign:"center" },
  panel:    { background:"rgba(236,216,160,.035)", border:`1px solid ${T.line}`, borderRadius:10 },
  hr:       { height:1, background:T.line, margin:"13px 0 11px" },
  btn:      { padding:"13px 22px", borderRadius:8, border:"none", boxShadow:"0 5px 16px rgba(201,162,39,.2)", cursor:"pointer", marginTop:12, textAlign:"center", display:"block" },
  choiceBtn:{ flex:1, padding:"12px 9px", borderRadius:8, border:"1px solid", color:T.parch, background:"rgba(236,216,160,.04)", display:"flex", flexDirection:"column", alignItems:"center", gap:3, cursor:"pointer" },
  iconBtn:  { border:`1px solid ${T.line}`, borderRadius:6, color:T.dim, width:34, height:30, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer" },
  stepBtn:  { border:`1px solid ${T.line}`, borderRadius:6, color:T.parch, width:30, height:30, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", fontFamily:"'Cinzel',serif", fontSize:14 },
  input:    { width:"100%", padding:"10px 14px", borderRadius:8, border:`1px solid ${T.line}`, background:"rgba(0,0,0,.35)", color:T.parch, fontSize:15, outline:"none" },
  corridor: { background:"linear-gradient(180deg,rgba(0,0,0,.35),rgba(0,0,0,.55))", border:`1px solid ${T.line}`, borderRadius:10 },
  corridorInner: { display:"flex", gap:7, overflowX:"auto", padding:"11px 12px", minHeight:98, alignItems:"center", scrollBehavior:"smooth" },
  log:      { padding:"2px 5px", minHeight:52 },
  floatGain:{ position:"absolute", left:"100%", top:-3, marginLeft:4, fontFamily:"'Cinzel',serif", fontSize:12, color:"#e8c454", whiteSpace:"nowrap", pointerEvents:"none" },
  roundIntro:{ position:"fixed", inset:0, zIndex:30, pointerEvents:"none", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", background:"radial-gradient(ellipse 60% 40% at 50% 50%,rgba(10,7,4,.88),rgba(10,7,4,.55) 70%,transparent)" },
  redFlash: { position:"fixed", inset:0, zIndex:29, pointerEvents:"none", background:"radial-gradient(ellipse at 50% 50%,rgba(160,40,25,.4),rgba(80,15,8,.55))" },
  toast:    { position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)", background:"rgba(20,14,8,.92)", border:`1px solid ${T.gold}`, borderRadius:8, padding:"8px 18px", fontFamily:"'IM Fell English',serif", fontSize:13, color:T.parch, zIndex:60, whiteSpace:"nowrap", boxShadow:"0 4px 16px rgba(0,0,0,.5)" },
};
