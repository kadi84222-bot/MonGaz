# MonGaz — Application de suivi de consommation de gaz

Application web installable (PWA) : formulaire de connexion, tableau de
bord avec bouteille animée, recharge, historique, alertes personnalisables,
profil et paramètres. Aucun système de paiement intégré.

## Structure du projet
```
MonGaz/
├── index.html        → structure de l'application (toutes les pages)
├── style.css          → design system complet (couleurs, typographie, responsive, animations)
├── script.js          → logique applicative (état, navigation, calculs, validation, notifications)
├── manifest.json       → configuration PWA (nom, icônes, couleurs)
├── sw.js               → service worker (fonctionnement hors-ligne)
├── icons/               → icônes de l'application (192, 512, maskable)
├── images/               → logo vectoriel (SVG)
└── assets/                → réservé pour ressources additionnelles
```

## Fonctionnement général
1. **Splash screen** : animation du logo + barre de chargement (~1,5s),
   puis vérification automatique d'une session existante (`localStorage`).
2. **Connexion** (si aucune session) : formulaire Nom / Prénom / Téléphone,
   avec validation avant accès à l'application.
3. **Tableau de bord** : bouteille de gaz animée (remplissage + vague),
   couleur selon le niveau (vert / orange / rouge), statistiques fiables
   uniquement (aucune date estimée de fin de gaz).
4. **Recharge** : saisie du montant → calcul automatique de la quantité
   de gaz (tarif fixe : **850 FCFA/kg**, soit 10 000 FCFA ≈ 11,76 kg) →
   enregistrement.
5. **Historique** : liste des recharges avec barre de recherche.
6. **Alertes** : seuils faible/critique réglables, activation des
   notifications, sauvegarde automatique.
7. **Profil** : nom, prénom, téléphone, photo facultative, modification,
   déconnexion.
8. **Paramètres** : mode sombre, notifications, langue (FR/EN),
   capacité de la bouteille, réinitialisation complète, à propos.

## Modèle de consommation
Comme aucun capteur physique n'est connecté, l'application simule une
consommation moyenne quotidienne (réglable dans le code :
`consommationKgParJour`, 0,35 kg/jour par défaut) qui diminue le niveau
réel entre deux visites, en fonction du temps réellement écoulé. Le
tarif et la capacité de bouteille (12,5 kg par défaut) sont ajustables.

## Installation sur téléphone (PWA)
Un navigateur ne propose l'installation que si les fichiers sont servis
en **HTTPS**. Ouvrir `index.html` directement depuis le stockage du
téléphone ne suffit pas.

### Déploiement gratuit avec GitHub Pages
1. Crée un dépôt GitHub (ex. `mongaz`).
2. Ajoute tous les fichiers de ce dossier (en conservant les sous-dossiers
   `icons/`, `images/`, `assets/`).
3. Paramètres du dépôt → **Pages** → branche `main`, dossier `/ (root)`.
4. Ouvre `https://<utilisateur>.github.io/mongaz/` sur ton téléphone.
5. Le bouton **« Installer l'application »** apparaît dans
   Paramètres, ou le menu du navigateur propose « Ajouter à l'écran
   d'accueil ».

### Test en local
```bash
cd MonGaz
python3 -m http.server 8000
```
Puis ouvrir `http://localhost:8000` (Chrome autorise l'installation en
localhost, une exception à la règle HTTPS).

## Stockage des données
Toutes les données (profil, recharges, alertes, réglages) sont stockées
localement sur l'appareil via `localStorage` — aucune donnée n'est
envoyée à un serveur externe.
