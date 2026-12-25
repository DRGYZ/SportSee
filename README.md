# SportSee

Tableau de bord sportif réalisé pour OpenClassrooms. Le frontend React et Recharts présente l’activité quotidienne, la durée des sessions, les performances, le score et les apports nutritionnels. Le dépôt est un fork du [projet de départ OpenClassrooms](https://github.com/OpenClassrooms-Student-Center/SportSee), qui fournit l’API Express et les données de démonstration.

[Démo publiée](https://drgyz.github.io/SportSee/) · [Guide détaillé](docs/guide.md) · [Tests navigateur](qa/README.md)

![Synthèse de Karl, activité quotidienne et apports nutritionnels](docs/screenshots/accueil.jpg)

## Démarrer la démo

Depuis la racine du dépôt, utilisez Node.js 24 et npm.

```sh
cd frontend
npm ci
npm run dev
```

Ouvrez `http://127.0.0.1:5173/`. [Accueil](docs/screenshots/profils.png) indique le profil par défaut et propose trois comparaisons entre Karl et Cecilia. Le frontend utilise les données locales par défaut, comme sur GitHub Pages.

## Du relevé à la comparaison

Ouvrez le profil de Karl et sélectionnez le 1er juillet. Ce mercredi-là, Karl pesait 80 kg et a brûlé 240 kcal. Les 45 minutes correspondent à sa durée moyenne de séance le mercredi.

Épinglez ce jour, puis sélectionnez le 7 juillet. Le graphique indique les écarts par rapport au relevé épinglé, y compris si vous changez de semaine.

![Activité de Karl le 7 juillet 2020 par rapport au 1er juillet épinglé, −4 kg et +150 kcal](docs/screenshots/activite.png)

Passez dans **Communauté** et comparez les calories des deux profils. Ouvrez la valeur d’un jour pour retrouver le graphique correspondant. Le mode léger des Réglages permet de consulter les tableaux sans télécharger les graphiques. « Suivre le navigateur » rétablit la détection automatique de l’économie de données sans modifier le profil ni les tableaux. Les réglages suivent les changements signalés en direct. Le profil en cours conserve son affichage jusqu’au prochain changement de profil ou retour depuis une autre page.

Le [guide des mesures](docs/guide.md) explique le calcul des moyennes, les jours manquants, les exports CSV et le branchement sur l’API Express.

## Structure du projet

- `app/` contient les routes Express du projet de départ.
- `frontend/src/services/` contient les fournisseurs de données et les fixtures.
- `frontend/src/models/` contient les adaptateurs pour les graphiques.
- `frontend/src/components/charts/` contient les visualisations Recharts.

## Vérifier

Dans un second terminal à la racine du dépôt, installez les dépendances des deux parties et lancez la vérification.

```sh
npm ci
npm --prefix frontend ci
npm run verify
```

La vérification lance `npm test` pour tester les routes Express sur un port local temporaire. Elle compare les deux profils avec la démo et vérifie les réponses 404. Puis `npm --prefix frontend run verify` teste les adaptateurs et produit le build Vite. Le workflow GitHub Pages exécute cette seconde vérification, compile en mode démo sous `/SportSee/` et génère un fichier index.html pour chaque route de démonstration, avec une page de secours pour les autres chemins.
