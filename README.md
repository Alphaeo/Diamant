# Diamant — La Mine Maudite

Jeu de *stop ou encore* médiéval. Solo contre bots ou multijoueur 2 humains + bots optionnels.

---

## Déploiement en 15 minutes

### 1. Supabase (base de données temps réel)

1. Va sur **https://supabase.com** → New project
2. Donne un nom, choisis une région proche (ex: `eu-west-1`)
3. Une fois créé, va dans **SQL Editor** et colle ceci :

```sql
-- Table des parties en cours
CREATE TABLE games (
  id      TEXT PRIMARY KEY,
  state   JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Nettoyage automatique des parties de plus de 2h
CREATE OR REPLACE FUNCTION delete_old_games() RETURNS void AS $$
  DELETE FROM games WHERE updated_at < now() - interval '2 hours';
$$ LANGUAGE sql;

-- Activer le Realtime sur cette table
ALTER TABLE games REPLICA IDENTITY FULL;
```

4. Va dans **Database → Replication** → active `games` dans la liste "Source"
5. Va dans **Project Settings → API** → copie :
   - `Project URL`  → c'est ton `VITE_SUPABASE_URL`
   - `anon public`  → c'est ton `VITE_SUPABASE_ANON_KEY`

---

### 2. Vercel (hébergement)

1. Va sur **https://vercel.com** → New Project
2. Importe ton repo GitHub (ou glisse le dossier `/diamant`)
3. Dans **Environment Variables**, ajoute :
   ```
   VITE_SUPABASE_URL       = https://xxxxxxxxxxxx.supabase.co
   VITE_SUPABASE_ANON_KEY  = eyJhbGci...
   ```
4. **Deploy** → Vercel détecte Vite automatiquement

C'est tout. L'URL générée (ex: `diamant-xxx.vercel.app`) est partageable.

---

### 3. Développement local

```bash
# Cloner / copier le dossier
cd diamant

# Copier le fichier d'env
cp .env.example .env.local
# Remplis VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.local

# Installer les dépendances
npm install

# Lancer en dev
npm run dev
# → http://localhost:5173
```

---

## Comment jouer en multijoueur

1. **Toi** → choisis "Multijoueur" → "Créer" → un code à 4 lettres apparaît (ex: `KRVX`)
2. **Ta copine** → ouvre la même URL → "Multijoueur" → "Rejoindre" → entre le code
3. **Toi** → clique "Lancer la partie"
4. Les décisions sont **simultanées** : chacun choisit de son côté, la partie avance quand les deux ont décidé

Tu peux aussi ajouter 1 à 6 bots en plus des 2 humains — utile pour jouer à 3, 4, etc.

---

## Modes de jeu

| Mode | Joueurs | Bots | Connexion |
|------|---------|------|-----------|
| Solo | 1 | 1–7 | aucune |
| Multijoueur | 2 | 0–6 | Supabase Realtime |

---

## Structure du projet

```
diamant/
├── src/
│   ├── engine/
│   │   └── gameEngine.js     ← moteur pur (pas de React)
│   ├── hooks/
│   │   └── useSupabaseGame.js ← synchro Realtime
│   ├── App.jsx               ← tout l'UI
│   └── main.jsx
├── index.html
├── vite.config.js
├── package.json
└── .env.example
```

---

## Pouvoirs des explorateurs

| Explorateur | Type | Effet |
|------------|------|-------|
| 🔍 Sofia | Passif | Récupère une relique seule → +2 gemmes bonus |
| 👁️ Miguel | **Actif** | Bouton en jeu pour voir la prochaine carte (1×/manche) |
| 🛡️ Kira | Passif | Catastrophe → conserve 3 gemmes |
| 💰 Diego | Passif | +1 gemme/trésor partagé · catastrophe : perd 50% de plus |
| 🗺️ Yuna | Passif | Immunisée à "Tempête de Sable" (voit toujours les gemmes adverses) |

---

## Variables d'environnement

| Variable | Description |
|----------|-------------|
| `VITE_SUPABASE_URL` | URL du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | Clé publique anon Supabase |

⚠️ Ne commite **jamais** le fichier `.env.local` sur Git.
Ajoute-le dans `.gitignore` :
```
.env.local
```
