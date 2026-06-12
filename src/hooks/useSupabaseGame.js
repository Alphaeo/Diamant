// src/hooks/useSupabaseGame.js
// Synchronisation temps réel via Supabase
// Chaque partie est une ligne dans la table "games" :
//   id TEXT PRIMARY KEY,
//   state JSONB NOT NULL,
//   updated_at TIMESTAMPTZ DEFAULT now()

import { useState, useEffect, useRef, useCallback } from "react";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON = import.meta.env.VITE_SUPABASE_ANON_KEY;

let _client = null;
function getClient() {
  if(!_client) _client = createClient(SUPABASE_URL, SUPABASE_ANON);
  return _client;
}

// Génère un code de partie à 4 lettres lisibles
export function randomCode() {
  return Array.from({length:4}, () =>
    "ABCDEFGHJKLMNPQRSTUVWXYZ"[Math.floor(Math.random()*23)]
  ).join("");
}

export function useSupabaseGame() {
  const [gameState, setGameState] = useState(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const gameCodeRef = useRef(null);
  const channelRef = useRef(null);
  const myIdRef = useRef(null);

  // Nettoyer le canal à l'unmount
  useEffect(() => () => {
    if(channelRef.current) {
      getClient().removeChannel(channelRef.current);
    }
  }, []);

  // S'abonner aux mises à jour d'une partie
  const subscribe = useCallback((code) => {
    const sb = getClient();
    if(channelRef.current) sb.removeChannel(channelRef.current);

    const channel = sb
      .channel(`game-${code}`)
      .on(
        "postgres_changes",
        { event:"UPDATE", schema:"public", table:"games", filter:`id=eq.${code}` },
        (payload) => {
          setGameState(payload.new.state);
        }
      )
      .subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
      });

    channelRef.current = channel;
  }, []);

  // Lire l'état actuel
  const fetchState = useCallback(async (code) => {
    const { data, error: err } = await getClient()
      .from("games")
      .select("state")
      .eq("id", code)
      .single();
    if(err) { setError(err.message); return null; }
    setGameState(data.state);
    return data.state;
  }, []);

  // Écrire un nouvel état (optimiste : on update local immédiatement)
  const pushState = useCallback(async (code, newState) => {
    setGameState(newState); // optimiste
    const { error: err } = await getClient()
      .from("games")
      .update({ state: newState, updated_at: new Date().toISOString() })
      .eq("id", code);
    if(err) { setError(err.message); return false; }
    return true;
  }, []);

  // Créer une partie
  const createGame = useCallback(async (initialState) => {
    const code = randomCode();
    const { error: err } = await getClient()
      .from("games")
      .insert({ id: code, state: initialState });
    if(err) { setError(err.message); return null; }
    gameCodeRef.current = code;
    setGameState(initialState);
    subscribe(code);
    return code;
  }, [subscribe]);

  // Rejoindre une partie existante
  const joinGame = useCallback(async (code) => {
    const state = await fetchState(code);
    if(!state) return { error: "Partie introuvable." };
    if(state.phase !== "lobby") return { error: "Partie déjà commencée." };
    if(state.players.filter(p=>!p.isBot).length >= 2)
      return { error: "Partie complète." };
    gameCodeRef.current = code;
    subscribe(code);
    return { state };
  }, [fetchState, subscribe]);

  return {
    gameState,
    setGameState,
    connected,
    error,
    gameCode: gameCodeRef.current,
    myId: myIdRef.current,
    setMyId: (id) => { myIdRef.current = id; },
    createGame,
    joinGame,
    pushState: (state) => pushState(gameCodeRef.current, state),
    fetchState: () => fetchState(gameCodeRef.current),
    subscribe: (code) => { gameCodeRef.current = code; subscribe(code); },
  };
}
