// ============================================================
//  DIAMANT — Moteur de jeu pur (sans React, sans UI)
//  Utilisé côté client ET importé dans les actions Vercel
// ============================================================

export const TREASURE_VALUES = [1,2,3,4,5,5,7,7,9,11,11,13,14,15,17];

export const HAZARDS = [
  { type:"serpent",   name:"Serpents",   emoji:"🐍",
    firstEffect:"warning",      firstValue:0,
    firstDesc:"Les serpents sifflent… mais ne frappent pas encore." },
  { type:"araignee",  name:"Araignées",  emoji:"🕷️",
    firstEffect:"losePocket",   firstValue:1,
    firstDesc:"Chaque explorateur dans la mine perd 1 gemme." },
  { type:"spectre",   name:"Spectre",    emoji:"👻",
    firstEffect:"richestLoses", firstValue:2,
    firstDesc:"Le plus riche dans la mine perd 2 gemmes." },
  { type:"brasier",   name:"Brasier",    emoji:"🔥",
    firstEffect:"burnItem",     firstValue:0,
    firstDesc:"50 % de chance de détruire un objet non utilisé." },
  { type:"eboulement",name:"Éboulement", emoji:"🪨",
    firstEffect:"destroyRelic", firstValue:0,
    firstDesc:"Une relique présente sur le chemin est détruite." },
];
export const HAZARD_BY_TYPE = Object.fromEntries(HAZARDS.map(h=>[h.type,h]));

// ── Explorateurs ────────────────────────────────────────────
// Chaque pouvoir est clairement défini et implémenté dans le moteur.
//
//  sofia  : relique récupérée seule → +2 gemmes bonus (prestige)
//  kira   : catastrophe → conserve 3 gemmes (automatique)
//  diego  : chaque trésor partagé → +1 gemme bonus ;
//           catastrophe → perd 50 % de plus (automatique)
//  miguel : une fois par manche, peut regarder la prochaine carte
//           AVANT de prendre sa décision (bouton actif en jeu)
//  yuna   : immunisée à "hidePockets" (événement Tempête de Sable) ;
//           voit toujours les gemmes exactes au sol
export const EXPLORERS = [
  {
    id:"sofia",  emoji:"🔍", color:"#6b8a5e",
    name:"Sofia l'Archéologue",
    desc:"Spécialiste des civilisations perdues.",
    ability:"Récupère une relique seule → +2 gemmes bonus.",
    abilityType:"passive",   // automatique
  },
  {
    id:"miguel", emoji:"👁️", color:"#5a7a9a",
    name:"Miguel l'Éclaireur",
    desc:"Œil acéré, jamais surpris.",
    ability:"1×/manche : regarder la prochaine carte avant de décider.",
    abilityType:"active",    // bouton en jeu
  },
  {
    id:"kira",   emoji:"🛡️", color:"#8a5a5a",
    name:"Kira la Survivante",
    desc:"A vu pire. Beaucoup pire.",
    ability:"Catastrophe → conserve 3 gemmes au lieu de tout perdre.",
    abilityType:"passive",
  },
  {
    id:"diego",  emoji:"💰", color:"#9a7a2c",
    name:"Diego le Cupide",
    desc:"L'appât du gain avant tout.",
    ability:"+1 gemme sur chaque trésor partagé. Catastrophe : perd 50 % de plus.",
    abilityType:"passive",
  },
  {
    id:"yuna",   emoji:"🗺️", color:"#7a5a8a",
    name:"Yuna la Cartographe",
    desc:"Connaît les mines comme sa poche.",
    ability:"Voit toujours les gemmes au sol (immunisée à Tempête de Sable).",
    abilityType:"passive",
  },
];

export const RELICS_DEF = [
  { id:"mask",   emoji:"🎭", rarity:"épique",     points:8,
    name:"Masque du Soleil",
    desc:"Regarde les 3 prochaines cartes au moment de la récupération." },
  { id:"crown",  emoji:"👑", rarity:"légendaire", points:15,
    name:"Couronne d'Atahualpa",
    desc:"+15 gemmes au coffre (valeur directe)." },
  { id:"totem",  emoji:"🗿", rarity:"légendaire", points:5,
    name:"Totem des Ancêtres",
    desc:"Ignore automatiquement la prochaine catastrophe." },
  { id:"scroll", emoji:"📜", rarity:"épique",     points:6,
    name:"Carte Perdue",
    desc:"Retire définitivement un type de danger du deck restant." },
  { id:"cryst",  emoji:"💎", rarity:"rare",       points:4,
    name:"Cristal de Mémoire",
    desc:"Copie le pouvoir actif d'un autre explorateur ce tour." },
];

export const GLOBAL_EVENTS = [
  { id:"fullmoon",  emoji:"🌕", effect:"relicX2",
    name:"Pleine Lune",          desc:"Toutes les reliques valent ×2 cette manche." },
  { id:"goldfever", emoji:"🏅", effect:"extraTreasure",
    name:"Fièvre de l'Or",       desc:"3 cartes trésor supplémentaires dans la pioche." },
  { id:"rain",      emoji:"🌧️", effect:"extraRock",
    name:"Saison des Pluies",    desc:"1 éboulement supplémentaire dans la pioche." },
  { id:"curse",     emoji:"💀", effect:"extraSpecter",
    name:"Malédiction du Temple",desc:"2 spectres supplémentaires dans la pioche." },
  { id:"fog",       emoji:"🌫️", effect:"noVision",
    name:"Brouillard Épais",     desc:"Les objets de vision (Torche, Boussole) sont désactivés." },
  { id:"sandstorm", emoji:"🌪️", effect:"hidePockets",
    name:"Tempête de Sable",     desc:"Les gemmes des adversaires sont masquées (sauf Yuna)." },
  { id:"none",      emoji:"☀️", effect:"none",
    name:"Ciel Serein",          desc:"Aucun événement particulier." },
];

export const ITEMS_CATALOG = [
  { id:"torch",    emoji:"🕯️", cost:3,  rarity:"commun",
    name:"Torche",
    desc:"Voir la prochaine carte avant de décider (annulée par Brouillard)." },
  { id:"rope",     emoji:"🪢", cost:5,  rarity:"rare",
    name:"Corde d'Urgence",
    desc:"Sortir de la mine après avoir vu la carte révélée." },
  { id:"talisman", emoji:"⭐", cost:6,  rarity:"rare",
    name:"Talisman Protecteur",
    desc:"Ignore le prochain danger, même une catastrophe." },
  { id:"bag",      emoji:"🎒", cost:8,  rarity:"épique",
    name:"Sac Renforcé",
    desc:"Conserve 2 gemmes supplémentaires en cas de catastrophe." },
  { id:"compass",  emoji:"🧭", cost:10, rarity:"légendaire",
    name:"Boussole Ancienne",
    desc:"Révèle les 2 prochaines cartes (annulée par Brouillard)." },
];

export const ROMAN = ["I","II","III","IV","V"];
export const RARITY_COLOR = {
  commun:"#94835f", rare:"#5a8ab0", épique:"#9a6ab0", légendaire:"#c9a227"
};

// ── Utilitaires ─────────────────────────────────────────────

export const shuffle = a => {
  const b = [...a];
  for(let i=b.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    [b[i],b[j]] = [b[j],b[i]];
  }
  return b;
};

export const clamp = (x,a,b) => Math.max(a, Math.min(b, x));
export const gauss = () => {
  let u=0,v=0;
  while(!u) u=Math.random();
  while(!v) v=Math.random();
  return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
};

// ── Construction de partie ───────────────────────────────────

export function makePlayer(id, name, explorer, isHuman=true) {
  return {
    id, name, isHuman,
    explorer,          // objet EXPLORERS complet
    inTemple: true,
    pocket: 0,
    chest: 0,
    relics: [],        // [{...RELICS_DEF, value, used}]
    items: [],         // [{...ITEMS_CATALOG, used}]
    prestige: 0,
    usedAbilityThisRound: false,
    // miguel : si une carte "peek" est en attente de décision
    peekResult: null,  // null | card object
    peekUsed: false,
  };
}

export function buildDeck(removedHazards, relicPool, event, round) {
  const deck = [];

  // Trésors
  TREASURE_VALUES.forEach((v,i) =>
    deck.push({ kind:"treasure", value:v, leftover:0, uid:`t${i}r${round}` })
  );
  if(event?.effect === "extraTreasure")
    [3,5,7].forEach((v,i) =>
      deck.push({ kind:"treasure", value:v, leftover:0, uid:`tex${i}r${round}` })
    );

  // Dangers
  HAZARDS.forEach(h => {
    let n = 3 - (removedHazards[h.type]||0);
    if(event?.effect === "extraRock"    && h.type === "eboulement") n++;
    if(event?.effect === "extraSpecter" && h.type === "spectre")    n += 2;
    for(let i=0; i<Math.max(0,n); i++)
      deck.push({ kind:"hazard", type:h.type, uid:`${h.type}${i}r${round}` });
  });

  // Reliques actives (50 % de chance chacune)
  relicPool.forEach(r => {
    if(Math.random() < 0.5)
      deck.push({ ...r, uid:`relic-${r.id}-r${round}`, collected:false, destroyed:false });
  });

  return shuffle(deck);
}

export function initRound(g) {
  let game = deepClone(g);
  game.round += 1;

  // Événement mondial
  const event = GLOBAL_EVENTS[Math.floor(Math.random()*GLOBAL_EVENTS.length)];
  game.currentEvent = event;

  // Nouvelle relique au pool
  const usedIds = game.relicPool.map(r=>r.id);
  const avail = RELICS_DEF.filter(r => !usedIds.includes(r.id));
  if(avail.length > 0)
    game.relicPool.push({ ...avail[0], collected:false, destroyed:false });

  game.deck = buildDeck(game.removedHazards, game.relicPool, event, game.round);
  game.path = [];
  game.hazardSeen = {};
  game.decisions = {};          // pid → true|false
  game.shopDecisions = {};      // pid → true
  game.roundEndInfo = null;
  game.pendingMiguelPeek = {};  // pid → bool (a demandé peek ce tour)

  game.players = game.players.map(p => ({
    ...p,
    inTemple: true,
    pocket: 0,
    usedAbilityThisRound: false,
    peekResult: null,
    peekUsed: false,
  }));

  game.log = [
    `── Manche ${ROMAN[game.round-1]} ── ${event.emoji} ${event.name} : ${event.desc}`
  ];
  game.phase = "playing";
  game = revealCard(game);
  return game;
}

// ── Révéler la prochaine carte ───────────────────────────────

export function revealCard(game) {
  game = deepClone(game);

  if(!game.deck.length) {
    // Pioche vide → tout le monde rentre
    game.players = game.players.map(p =>
      p.inTemple
        ? { ...p, chest: p.chest+p.pocket, pocket:0, inTemple:false }
        : p
    );
    destroyLooseRelics(game);
    game.phase = "roundEnd";
    game.roundEndInfo = { type:"deckEmpty" };
    game.log.push("La galerie s'achève — chacun rentre sain et sauf.");
    return game;
  }

  const card = game.deck.shift();
  game.path.push(card);
  game.eventId = (game.eventId||0) + 1;
  const inTemple = game.players.filter(p => p.inTemple);

  // ── TRÉSOR ──────────────────────────────────────────────
  if(card.kind === "treasure") {
    const n = inTemple.length;
    const share = Math.floor(card.value / n);
    card.leftover = card.value - share * n;

    game.players = game.players.map(p => {
      if(!p.inTemple) return p;
      // Diego : +1 sur chaque trésor partagé
      const bonus = p.explorer.id === "diego" ? 1 : 0;
      return { ...p, pocket: p.pocket + share + bonus };
    });

    const bonusPlayers = inTemple.filter(p=>p.explorer.id==="diego");
    const bonusNote = bonusPlayers.length
      ? ` (${bonusPlayers.map(p=>p.name).join(",")} +1 Diego)`
      : "";
    game.log.push(
      `💎 Trésor de ${card.value} — ${share}/explorateur${card.leftover?`, ${card.leftover} au sol`:""}${bonusNote}.`
    );
    game.lastEvent = "gem";

  // ── RELIQUE ─────────────────────────────────────────────
  } else if(card.kind === "relic") {
    game.log.push(`✨ Relique apparaît : ${card.emoji} ${card.name} — ${card.desc}`);
    game.lastEvent = "relic";

  // ── DANGER ──────────────────────────────────────────────
  } else {
    const h = HAZARD_BY_TYPE[card.type];
    game.hazardSeen[card.type] = (game.hazardSeen[card.type]||0) + 1;

    if(game.hazardSeen[card.type] === 1) {
      // ── Première apparition ────────────────────────────
      game = applyFirstHazardEffect(game, h);
      game.log.push(`${h.emoji} ${h.name} — 1ʳᵉ apparition. ${h.firstDesc}`);
      game.lastEvent = "hazard";

    } else {
      // ── CATASTROPHE ────────────────────────────────────
      // 1. Totem des Ancêtres (relique) ?
      const totemHolder = game.players.find(p =>
        p.inTemple && p.relics.some(r => r.id==="totem" && !r.used)
      );
      if(totemHolder) {
        const rel = totemHolder.relics.find(r => r.id==="totem" && !r.used);
        rel.used = true;
        game.log.push(`🗿 ${totemHolder.name} : le Totem des Ancêtres absorbe la catastrophe !`);
        game.lastEvent = "hazard";
        return setDecisionPhase(game);
      }

      // 2. Talisman Protecteur (objet) ?
      const talisHolder = game.players.find(p =>
        p.inTemple && p.items.some(i => i.id==="talisman" && !i.used)
      );
      if(talisHolder) {
        const it = talisHolder.items.find(i => i.id==="talisman" && !i.used);
        it.used = true;
        game.log.push(`⭐ ${talisHolder.name} : le Talisman Protecteur repousse ${h.name} !`);
        game.lastEvent = "hazard";
        return setDecisionPhase(game);
      }

      // 3. Catastrophe effective
      game.removedHazards[card.type] = (game.removedHazards[card.type]||0) + 1;
      const victims = inTemple.map(p => p.name);

      game.players = game.players.map(p => {
        if(!p.inTemple) return p;

        // Base : on perd tout
        let saved = 0;

        // Kira : conserve 3 gemmes
        if(p.explorer.id === "kira") {
          saved = 3;
          game.log.push(`🛡️ ${p.name} (Kira) conserve 3 gemmes !`);
        }

        // Sac Renforcé : +2 gemmes sauvées
        const bag = p.items.find(i => i.id==="bag" && !i.used);
        if(bag) {
          bag.used = true;
          saved += 2;
          game.log.push(`🎒 ${p.name} : Sac Renforcé (+2 gemmes sauvées).`);
        }

        // Diego : perd 50 % de plus → réduit les gemmes sauvées
        if(p.explorer.id === "diego") {
          const penalty = Math.floor(p.pocket * 0.5);
          saved = Math.max(0, saved - penalty);
          game.log.push(`💰 ${p.name} (Diego) subit la pénalité cupide −${penalty} gemmes sauvées.`);
        }

        const kept = Math.min(saved, p.pocket);
        return { ...p, pocket: kept, inTemple: false };
      });

      destroyLooseRelics(game);
      game.phase = "roundEnd";
      game.roundEndInfo = { type:"disaster", hazard:h, victims };
      game.log.push(`${h.emoji} ${h.name} ! CATASTROPHE — ${victims.join(", ")} ${victims.length>1?"perdent":"perd"} leur sac.`);
      game.lastEvent = "doom";
      return game;
    }
  }

  return setDecisionPhase(game);
}

function setDecisionPhase(game) {
  const stillIn = game.players.filter(p => p.inTemple);
  if(!stillIn.length) {
    destroyLooseRelics(game);
    game.phase = "roundEnd";
    game.roundEndInfo = { type:"allOut" };
    game.log.push("La mine retombe dans le silence.");
    return game;
  }
  game.phase = "decision";
  game.decisions = {};
  return game;
}

// ── Effets de première apparition ───────────────────────────

function applyFirstHazardEffect(game, h) {
  const inT = game.players.filter(p => p.inTemple);

  if(h.firstEffect === "losePocket") {
    // Araignées : -1 gemme à chaque explorateur
    game.players = game.players.map(p =>
      p.inTemple ? { ...p, pocket: Math.max(0, p.pocket - h.firstValue) } : p
    );

  } else if(h.firstEffect === "richestLoses") {
    // Spectre : le plus riche perd 2 gemmes
    const maxP = Math.max(...inT.map(p => p.pocket), 0);
    let done = false;
    game.players = game.players.map(p => {
      if(!p.inTemple || done || p.pocket < maxP) return p;
      done = true;
      return { ...p, pocket: Math.max(0, p.pocket - h.firstValue) };
    });

  } else if(h.firstEffect === "burnItem") {
    // Brasier : 50 % → détruit 1 objet non utilisé
    if(Math.random() < 0.5) {
      let burned = false;
      game.players = game.players.map(p => {
        if(!p.inTemple || burned) return p;
        const unused = p.items.filter(i => !i.used);
        if(!unused.length) return p;
        burned = true;
        const target = unused[Math.floor(Math.random()*unused.length)];
        game.log.push(`🔥 Le brasier détruit « ${target.name} » de ${p.name} !`);
        return { ...p, items: p.items.filter(i => !(i.id===target.id && !i.used)) };
      });
    }

  } else if(h.firstEffect === "destroyRelic") {
    // Éboulement : détruit la première relique non collectée sur le chemin
    const pr = game.path.filter(c => c.kind==="relic" && !c.collected && !c.destroyed);
    if(pr.length) {
      pr[0].destroyed = true;
      game.relicPool = game.relicPool.filter(r => r.id !== pr[0].id);
      game.log.push(`🪨 L'éboulement détruit la relique « ${pr[0].name } » !`);
    }
  }
  return game;
}

// ── Résolution des décisions ─────────────────────────────────
// decisions : { pid: true (continuer) | false (rentrer) }

export function applyDecisions(game, decisions) {
  game = deepClone(game);
  game.decisions = decisions;

  const leavers = game.players.filter(p => p.inTemple && decisions[p.id] === false);
  const stayers = game.players.filter(p => p.inTemple && decisions[p.id] === true);

  if(leavers.length > 0) {
    // Partage du butin au sol
    const total = pathLeftover(game.path);
    const share = Math.floor(total / leavers.length);
    const rem = total - share * leavers.length;
    game.path.forEach(c => { if(c.kind==="treasure") c.leftover = 0; });
    if(rem > 0) {
      const ft = game.path.find(c => c.kind==="treasure");
      if(ft) ft.leftover = rem;
    }

    // Reliques : seulement si UN SEUL explorateur rentre
    if(leavers.length === 1) {
      const lone = game.players.find(p => p.id === leavers[0].id);
      const onPath = game.path.filter(c =>
        c.kind==="relic" && !c.collected && !c.destroyed
      );
      onPath.forEach(r => {
        r.collected = true;
        const mult = game.currentEvent?.effect === "relicX2" ? 2 : 1;
        const val = (r.points||10) * mult;
        game.relicsCollectedCount = (game.relicsCollectedCount||0) + 1;
        game.relicPool = game.relicPool.filter(x => x.id !== r.id);

        const relicEntry = { ...r, value: val, used: false };
        lone.relics.push(relicEntry);
        lone.chest += val;

        // Sofia : +2 gemmes bonus par relique récupérée seule
        if(lone.explorer.id === "sofia") {
          lone.chest += 2;
          lone.prestige = (lone.prestige||0) + 1;
          game.log.push(
            `✨ ${lone.name} emporte « ${r.name} » (+${val}💎) [Sofia +2 bonus = ${val+2}💎 total] !`
          );
        } else {
          game.log.push(`✨ ${lone.name} emporte « ${r.name} » (+${val}💎) !`);
        }
      });
    } else if(game.path.some(c => c.kind==="relic" && !c.collected && !c.destroyed)) {
      game.log.push("Plusieurs explorateurs rentrent ensemble — les reliques restent dans la mine.");
    }

    // Sécuriser le butin
    leavers.forEach(lv => {
      const pl = game.players.find(p => p.id === lv.id);
      pl.chest += pl.pocket + share;
      pl.pocket = 0;
      pl.inTemple = false;
      game.log.push(`🏕️ ${pl.name} rentre au camp avec son butin.`);
    });
  }

  const stillIn = game.players.filter(p => p.inTemple);
  if(!stillIn.length) {
    destroyLooseRelics(game);
    game.phase = "roundEnd";
    game.roundEndInfo = { type:"allOut" };
    game.log.push("La mine retombe dans le silence.");
    return game;
  }

  return revealCard(game);
}

// ── Pouvoir actif de Miguel : regarder la prochaine carte ────

export function useMiguelPeek(game, playerId) {
  game = deepClone(game);
  const player = game.players.find(p => p.id === playerId);

  if(!player || player.explorer.id !== "miguel") return game;
  if(player.usedAbilityThisRound) return game;
  if(!game.deck.length) return game;
  if(game.currentEvent?.effect === "noVision") {
    game.log.push(`🌫️ Brouillard Épais — pouvoir de Miguel bloqué !`);
    return game;
  }

  const nextCard = game.deck[0];
  player.peekResult = nextCard;
  player.usedAbilityThisRound = true;
  player.peekUsed = true;
  // Le peek est visible seulement par ce joueur (géré côté UI)
  game.log.push(`👁️ ${player.name} (Miguel) jette un coup d'œil dans l'obscurité…`);
  return game;
}

// ── Boutique ─────────────────────────────────────────────────

export function buyItem(game, playerId, itemId) {
  game = deepClone(game);
  const item = ITEMS_CATALOG.find(i => i.id === itemId);
  if(!item) return { game, error:"Objet introuvable." };

  const player = game.players.find(p => p.id === playerId);
  if(!player) return { game, error:"Joueur introuvable." };
  if(player.chest < item.cost) return { game, error:"Gemmes insuffisantes." };
  if(player.items.filter(i=>!i.used).length >= 2)
    return { game, error:"Sac plein (max 2 objets)." };
  if(player.items.some(i => i.id===itemId && !i.used))
    return { game, error:"Objet déjà possédé." };

  player.chest -= item.cost;
  player.items.push({ ...item, used:false });
  return { game, error:null };
}

// ── Fin de partie ────────────────────────────────────────────

export function finishGame(game) {
  game = deepClone(game);
  game.phase = "finished";

  // Classement : par chest desc, puis reliques desc
  const ranked = [...game.players].sort((a,b) =>
    b.chest !== a.chest ? b.chest - a.chest : b.relics.length - a.relics.length
  );

  game.ranking = ranked.map((p,i) => ({ id:p.id, rank:i+1, chest:p.chest, relics:p.relics.length }));
  game.winner = ranked[0].id;
  game.log.push(`🏆 Fin de partie — victoire de ${ranked[0].name} avec ${ranked[0].chest} gemmes !`);
  return game;
}

// ── IA des bots ──────────────────────────────────────────────

export function botDecide(bot, game) {
  const sk = bot.skill || 0.5;
  const inTemple = game.players.filter(p => p.inTemple).length;

  const pTrue = deathProbability(game);
  const p = clamp(pTrue + gauss()*(1-sk)*0.10, 0, 0.95);
  const expGain = expectedTreasure(game) / Math.max(1, inTemple);
  const leftover = pathLeftover(game.path);
  const relicsAvail = relicsOnPath(game.path).length;

  const evStay = (1-p)*expGain - p*bot.pocket;
  let evLeave = (0.3 + 0.5*sk) * leftover / Math.max(1, inTemple);
  if(relicsAvail > 0 && inTemple <= 2) evLeave += sk * relicsAvail * 4.5;

  let bias = (bot.greed - 0.5)*(2.8 - 2.0*sk) + gauss()*(1-sk)*2.6;

  if(sk < 0.35 && bot.pocket > 10 + bot.greed*18) return false;

  if(sk > 0.6) {
    const me = bot.chest + bot.pocket;
    const best = Math.max(...game.players.map(pl => pl.chest + (pl.inTemple ? pl.pocket : 0)));
    if(game.round === 5) {
      if(me < best)            bias += Math.min(3.5, (best-me)/5);
      else if(bot.pocket > 4)  bias -= 2.8;
    }
    if(pTrue === 0) return true;
  }
  return evStay + bias > evLeave;
}

// ── Helpers internes ─────────────────────────────────────────

function destroyLooseRelics(game) {
  const loose = game.path.filter(c => c.kind==="relic" && !c.collected && !c.destroyed);
  loose.forEach(r => {
    game.relicPool = game.relicPool.filter(x => x.id !== r.id);
  });
}

export function pathLeftover(path=[]) {
  return path.reduce((s,c) => s + (c.kind==="treasure" ? c.leftover : 0), 0);
}

export function relicsOnPath(path=[]) {
  return path.filter(c => c.kind==="relic" && !c.collected && !c.destroyed);
}

export function deathProbability(game) {
  const seenOnce = Object.keys(game.hazardSeen||{}).filter(t => game.hazardSeen[t] === 1);
  if(!game.deck?.length) return 0;
  const fatal = game.deck.filter(c => c.kind==="hazard" && seenOnce.includes(c.type)).length;
  return fatal / game.deck.length;
}

export function expectedTreasure(game) {
  if(!game.deck?.length) return 0;
  const sum = game.deck.filter(c=>c.kind==="treasure").reduce((s,c)=>s+c.value,0);
  return sum / game.deck.length;
}

export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function makeInitialGameState() {
  return {
    phase: "lobby",       // lobby | playing | decision | roundEnd | shop | finished
    round: 0,
    players: [],          // array of makePlayer(...)
    deck: [],
    path: [],
    hazardSeen: {},
    removedHazards: {},
    relicPool: [],
    relicsCollectedCount: 0,
    currentEvent: null,
    log: [],
    decisions: {},
    shopDecisions: {},
    roundEndInfo: null,
    winner: null,
    ranking: null,
    eventId: 0,
    pendingMiguelPeek: {},
  };
}
