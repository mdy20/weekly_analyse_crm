# 📊 Weekly Executive Brief — Looker Studio Community Visualization

> Slide exécutive hebdomadaire CRM : KPIs, Insights, Focus & Recommandation  
> Hébergée via **GitHub Pages** · Compatible **Looker Studio Community Visualization**

---

## 🗂️ Structure du projet

```
looker-viz/
├── manifest.json    ← Configuration Looker Studio (champs, styles, URL JS)
├── index.js         ← Bundle principal de la visualisation
└── README.md        ← Ce fichier
```

---

## 🚀 Déploiement sur GitHub Pages

### Étape 1 — Créer le dépôt GitHub

1. Créer un nouveau repo public sur GitHub (ex: `weekly-executive-brief`)
2. Uploader les 3 fichiers : `manifest.json`, `index.js`, `README.md`

### Étape 2 — Activer GitHub Pages

1. Aller dans **Settings** → **Pages**
2. Source : **Deploy from a branch**
3. Branche : `main` · Dossier : `/ (root)`
4. Cliquer **Save**

> ⏱️ Attendre ~2 minutes, GitHub Pages sera disponible sur :  
> `https://VOTRE-USERNAME.github.io/VOTRE-REPO/`

### Étape 3 — Mettre à jour les URLs dans manifest.json

Remplacer dans `manifest.json` :

```
USERNAME    → votre nom d'utilisateur GitHub
REPO-NAME   → nom de votre dépôt
```

Exemple :
```json
"packageUrl": "https://johndoe.github.io/weekly-executive-brief/",
"js": "https://johndoe.github.io/weekly-executive-brief/index.js"
```

### Étape 4 — Vérifier le déploiement

Tester l'accès direct au fichier JS dans votre navigateur :
```
https://USERNAME.github.io/REPO-NAME/index.js
```
Vous devez voir le code JavaScript brut. ✅

---

## 🔌 Connexion à Looker Studio

### Méthode 1 — Via Community Visualizations

1. Ouvrir un rapport Looker Studio
2. Cliquer **Insérer** → **Visualisation de la communauté**
3. Coller l'URL du manifeste :
   ```
   https://USERNAME.github.io/REPO-NAME/manifest.json
   ```
4. Cliquer **Envoyer**

### Méthode 2 — Via l'explorateur de visualisations

1. Dans Looker Studio, cliquer **+** → **Plus** → **Visualisations de la communauté**
2. Cliquer **Explorer la galerie** → **Créer la mienne**
3. Coller l'URL du manifeste

---

## 📐 Configuration des champs

### Dimensions requises

| Champ Looker Studio | Type | Description |
|---|---|---|
| `week` | Dimension | Identifiant semaine (ex: "S12", "10") |
| `headline` | Dimension | Insight principal (1 phrase) |
| `insight_performance` | Dimension | Texte performance de la semaine |
| `insight_risk` | Dimension | Texte risques identifiés |
| `insight_watch` | Dimension | Texte points à surveiller |
| `top_focus` | Dimension | Meilleur élément de la semaine |
| `flop_focus` | Dimension | Point faible de la semaine |
| `recommendation` | Dimension | Recommandation business (1-2 phrases) |

### Métriques requises

| Champ Looker Studio | Type | Description |
|---|---|---|
| `kpi_ca` | Métrique | Valeur du CA |
| `delta_ca` | Métrique | Delta CA en % (ex: 8.2 pour +8.2%) |
| `kpi_cvr` | Métrique | Taux de conversion |
| `delta_cvr` | Métrique | Delta CVR en % |
| `kpi_volume` | Métrique | Volume (leads, transactions...) |
| `delta_volume` | Métrique | Delta Volume en % |

### Exemple de source de données (Google Sheets)

```
| week | headline | insight_performance | insight_risk | insight_watch | top_focus | flop_focus | recommendation | kpi_ca | delta_ca | kpi_cvr | delta_cvr | kpi_volume | delta_volume |
|------|----------|--------------------|-----------|--------------------|-----------|------------|---------------|--------|----------|---------|-----------|------------|-------------|
| S10  | Forte progression leads | Email relancées +8% | Churn Pro | SLA réponse 4h | PME +18% | GC reporté | Prioriser relances GC | 245000 | 8.2 | 3.7 | 0.4 | 1842 | -2.1 |
| S11  | Semaine stable | Volume appels +12% | CVR Mid-Market | Nurturing 18% | Upsell x14 | Leads inbound | Retravailler scoring | 231000 | 1.1 | 3.3 | -0.9 | 1967 | 6.8 |
| S12  | Reprise CA | 2 deals signés | Pipeline S13 | Départ AM | Acme 45K€ | SMB x8 perdus | Campagne prospection S13 | 268000 | 15.9 | 3.9 | 1.8 | 1754 | -10.8 |
```

---

## 🎨 Options de style disponibles

| Option | Type | Description |
|---|---|---|
| Couleur accent | Couleur | Couleur du header + onglet actif + bordure reco |
| Afficher recommandation | Checkbox | Affiche/masque le bloc recommandation |
| Afficher Focus TOP/FLOP | Checkbox | Affiche/masque le bloc focus |
| Mode compact | Checkbox | (Pour usage futur — compact spacing) |

---

## 🧩 Architecture technique

```
index.js
│
├── loadDscc()           → Charge dscc depuis CDN unpkg
├── transformData()      → Données Looker → weekMap JS
├── computeGlobalStatus()→ 🟢⚠️🔴 basé sur delta CA + CVR
├── injectStyles()       → CSS dynamique avec accentColor
├── renderTabs()         → Onglets semaines cliquables
├── renderContent()      → Slide exécutive complète
│   ├── Header           → Titre + headline + statut
│   ├── KPI Cards        → CA, CVR, Volume + delta coloré
│   ├── Insights         → Performance / Risques / À surveiller
│   ├── Focus            → TOP / FLOP
│   └── Recommandation   → Bloc business
├── draw()               → Callback dscc.subscribeToData
└── runDemoMode()        → Données fictives si dscc absent
```

---

## 🐛 Dépannage

### La visualisation n'apparaît pas dans Looker Studio
- Vérifier que GitHub Pages est bien activé (vert dans Settings → Pages)
- Tester l'URL du JS directement dans le navigateur
- Vérifier que les URLs dans `manifest.json` sont correctes (HTTPS, pas HTTP)

### "Erreur de chargement de la visualisation"
- Ouvrir la console navigateur (F12) et chercher les erreurs
- Vérifier la correspondance des noms de champs entre votre source de données et le manifest

### Les données ne s'affichent pas
- En mode démo (hors Looker Studio), les données fictives s'affichent automatiquement
- Vérifier que le champ `week` est bien rempli (requis)
- Consulter les logs `[WeeklyBrief]` dans la console navigateur

### CORS / Mixed Content
- GitHub Pages sert en HTTPS : aucun problème de CORS normalement
- Si vous testez en local, utiliser un serveur HTTP (ex: `npx serve .`)

---

## 🔄 Mise à jour

Pour mettre à jour la visualisation :
1. Modifier `index.js`
2. Committer et pousser sur GitHub
3. Attendre ~1-2 minutes que GitHub Pages se mette à jour
4. Forcer le rechargement dans Looker Studio (Ctrl+Maj+R)

---

## 📄 Licence

MIT — Libre d'utilisation et de modification.
