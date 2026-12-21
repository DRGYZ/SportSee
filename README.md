# SportSee

Tableau de bord sportif réalisé pour OpenClassrooms. Le frontend React et Recharts présente l’activité quotidienne, la durée des sessions, les performances, le score et les apports nutritionnels. Le dépôt est un fork du [projet de départ OpenClassrooms](https://github.com/OpenClassrooms-Student-Center/SportSee), qui fournit l’API Express et les données de démonstration.

[Démo publiée](https://drgyz.github.io/SportSee/)

Si le démarrage prend plus de trois secondes, un message propose de recharger la page. Vous pouvez aussi attendre. Le lien initial reste intact dans les deux cas.

Sous « Consulter les chiffres des graphiques », choisissez les dates du premier et du dernier relevé à imprimer ou à télécharger. Le bilan indique le nombre de relevés, les jours couverts et l’écart de poids entre les deux dates. Les jours absents ne sont pas comptés comme des zéros. Les autres tableaux restent indépendants de cette période. Si vous quittez le site avec ce tableau ouvert, Précédent retrouve la période tant que ses deux dates existent encore. Seuls le numéro du profil et les deux dates sont ajoutés à cette entrée d’historique, sans les mesures.

## Démarrer la démo

Avec Node.js 24 et npm :

```sh
cd frontend
npm ci
npm run dev
```

Ouvrez `http://127.0.0.1:5173/`. Les profils Karl et Cecilia sont disponibles dans Accueil. Le frontend utilise les données locales par défaut, comme sur GitHub Pages.

## Lire une journée

Les moyennes sont arrondies au dixième à l’affichage. La comparaison des performances calcule la différence des moyennes avant de l’arrondir. Les axes ex æquo figurent ensemble sous le radar.

Ouvrez le profil de Karl et sélectionnez le 1er juillet. Ce mercredi-là, Karl pesait 80 kg et a brûlé 240 kcal. Les 45 minutes correspondent à sa durée moyenne de séance le mercredi.

![Activité de Karl du 1er au 7 juillet 2020, premier jour sélectionné](docs/screenshots/activite.png)

Le total de la comparaison ne retient que les jours renseignés pour les deux profils. Une journée à zéro compte. Les chiffres des fiches individuelles couvrent toutes les données du profil.

Au-delà de sept relevés, choisissez la période au-dessus du graphique d’activité. Les flèches passent d’une période à l’autre, Début et Fin rejoignent les deux extrémités de l’historique. Les échelles restent fixes et le tableau conserve toutes les dates.

Sur les petits écrans, « Détail du bilan » ouvre les cartes de poids, de durée et d’objectif au-dessus des graphiques.

Le **mode léger** de Réglages ouvre directement les quatre tableaux sans télécharger le module des graphiques. Vous pouvez passer d’un profil à l’autre dans ce mode. Le bilan reste imprimable et l’activité exportable. « Afficher les graphiques » les charge pour cette visite. Un raccourci vers un graphique ou un relevé précis ouvre directement la vue graphique, sans changer le réglage.

Après avoir ouvert une mesure depuis Communauté, le bouton Retour du navigateur vous ramène à la cellule consultée.

Dans Communauté, « Performance » compare les axes du radar à échelle commune. Les axes sont rapprochés par nom, indépendamment de la casse, des espaces doublés ou de la représentation Unicode des accents, même si les réponses de l’API sont ordonnées différemment. Un tiret indique un score absent, distinct du zéro. Les points des différentes aptitudes ne sont pas cumulés. Le lien `community/?mesure=performance` ouvre aussi ce tableau imprimable et exportable en CSV.

Depuis Communauté, ouvrez une valeur pour placer le curseur du graphique sur le relevé choisi. Le lien fonctionne aussi dans un nouvel onglet. Par exemple, `#activity:2020-07-01` cible le 1er juillet et `#sessions:3` la moyenne du mercredi. Le retour navigateur retrouve la mesure comparée.

« Imprimer le comparatif » reprend la mesure choisie, les prénoms et les totaux des jours communs. Les deux colonnes se distinguent même en noir et blanc.

Sous le comparatif, téléchargez la mesure affichée en CSV. Les colonnes indiquent les numéros de profil. Pour retrouver les totaux affichés, filtrez « Jour commun » sur « Oui ». Une cellule vide indique une valeur absente, 0 une mesure enregistrée.

Si plusieurs dates tombent un mercredi, revenir au mercredi sur la courbe des séances retrouve le dernier mercredi consulté dans le profil.

Les sélecteurs sous les titres des graphiques permettent de parcourir les jours avec les flèches gauche et droite, Début et Fin. La touche Tab passe au contrôle suivant.

Le tableau de bord s’adapte aux écrans d’ordinateur et de mobile. Sur mobile, la navigation est compacte et les graphiques restent interactifs. Communauté compare les durées moyennes et les calories brûlées des deux profils sur une échelle commune. Les durées suivent les jours de la semaine. Pour les calories, chaque date a sa propre ligne, même si plusieurs relevés tombent un mercredi. Réglages mémorise le profil à ouvrir à la racine du site, celui des raccourcis et l’ouverture des tableaux accessibles sous les graphiques. Pour vérifier, choisissez Cecilia, activez les tableaux, rechargez et ouvrez Profil. Les chiffres doivent correspondre à Cecilia. Ouvrir un lien direct vers Karl conserve ce choix pour la prochaine visite à la racine.

Les mesures décimales de l’API gardent leur précision à l’affichage (jusqu’à dix décimales, avec une virgule). Les sommes sont calculées avant tout arrondi. La dépense quotidienne moyenne reste arrondie à la kilocalorie et la durée moyenne par jour actif au dixième de minute.

Le score affiche 100 % uniquement si l’objectif est atteint. Si les performances ne permettent pas de tracer un radar lisible, des barres indiquent chaque valeur sur une échelle commune.

Un relevé de poids isolé indique la mesure sans calculer d’évolution. Les journées absentes ne sont pas comptées comme du repos. Lors d’un changement de profil, seuls les écarts portant sur les mêmes dates, jours de semaine ou axes de performance sont affichés.

Le total calorique affiché vient du profil. Les pourcentages du panneau Nutrition représentent la répartition des trois macronutriments après conversion des grammes en énergie (4, 4 et 9). L’API ne fournit pas de cible calorique. Un lien comme `/user/12/#sessions` attend le chargement du tableau de bord, même après un nouvel essai.

Les durées moyennes décrivent une semaine type. Par exemple, pour Karl, les cinq jours actifs cumulent 208 minutes de moyennes, soit 41,6 minutes par jour actif. Le détail des séances effectuées aux dates des pesées reste inconnu.

Dans le tableau ouvert, « Imprimer le bilan » regroupe l’objectif, les relevés, les moyennes, les performances et la nutrition. Le contenu imprimé omet le nom et l’âge. Désactivez les en-têtes et pieds de page du navigateur si vous souhaitez aussi masquer le titre de la page et son adresse.

Les identifiants de profil doivent être des entiers positifs en écriture décimale. Le tableau de bord refuse les performances dont les axes sont absents, vides ou en double.

La page charge en parallèle les données et le module des graphiques. Si les données arrivent en premier, « Lire les chiffres sans attendre » ouvre les tableaux. Ils restent en place à l’arrivée des graphiques. « Afficher les graphiques » rejoint ensuite la section du lien initial. Si le module est indisponible, les quatre tableaux s’ouvrent directement. Vous pouvez passer d’un profil à l’autre dans ce mode. Le bilan reste imprimable et l’activité peut être téléchargée.

Sous les graphiques, ouvrez le tableau des chiffres pour télécharger l’activité en CSV. Le fichier contient les dates, le poids, les calories brûlées et la durée moyenne associée au jour de semaine. Une moyenne absente laisse une case vide. Le nom de l’athlète et son âge sont exclus.

## Utiliser l’API Express

Les quatre requêtes partent ensemble. Seule une réponse 404 du profil indique un athlète introuvable. Si une série de mesures manque, le tableau propose de réessayer et annule les requêtes encore en cours.

Dans un premier terminal, à la racine du dépôt :

```sh
npm ci
npm start
```

Dans `frontend/`, copiez `.env.example` vers `.env`, puis démarrez ou redémarrez Vite. Cet exemple active `VITE_DATA_SOURCE=api` et utilise `http://localhost:3000`. Supprimez `.env` ou passez à `VITE_DATA_SOURCE=mock` pour revenir à la démo locale. `VITE_DEBUG=true` affiche les données normalisées et les détails des erreurs.

Les deux modes partagent les mêmes données de départ. Le fournisseur de données appelle en parallèle les quatre sources du profil, puis les adaptateurs convertissent les champs utilisés par les graphiques, dont `todayScore` et `score`.

Le chargement vérifie que les quatre réponses appartiennent au profil demandé et que les mesures sont numériques. Une réponse incohérente affiche une possibilité de réessai. Les graphiques associent dates et durées moyennes par jour de semaine en UTC.

## Structure du projet

- `app/` contient les routes Express du projet de départ.
- `frontend/src/services/` contient les fournisseurs de données et les fixtures.
- `frontend/src/models/` contient les adaptateurs pour les graphiques.
- `frontend/src/components/charts/` contient les visualisations Recharts.

## Vérifier

```sh
npm ci
npm --prefix frontend ci
npm run verify
```

La vérification lance `npm test` pour tester les routes Express sur un port local temporaire. Elle compare les deux profils avec la démo et vérifie les réponses 404. Puis `npm --prefix frontend run verify` teste les adaptateurs et produit le build Vite. Le workflow GitHub Pages exécute cette seconde vérification, compile en mode démo sous `/SportSee/` et génère un fichier index.html pour chaque route de démonstration, avec une page de secours pour les autres chemins.

## Parcours navigateur facultatif

Avec Node.js 24, depuis la racine du dépôt, Playwright vérifie le parcours à 320 et 1366 px sans serveur ni requêtes externes. Le moteur de test reste séparé de l’application. Utilisez les données de démonstration pour ce parcours.

```sh
npm install --prefix qa --no-save --package-lock=false playwright-core@1.66.1
node qa/node_modules/playwright-core/cli.js install chromium --only-shell
npm --prefix frontend run build
node qa/browser.cjs
```

Pour contrôler aussi l’accessibilité de quatre écrans à chaque largeur de bureau, ajoutez `axe-core@4.13.0` à la commande d’installation de Playwright et lancez `node qa/browser.cjs chromium --axe`. Un échec indique la règle et les éléments concernés. Ces contrôles automatiques ne remplacent pas un essai au clavier et au lecteur d’écran.

Si Chromium est déjà installé, définissez `CHROMIUM_PATH` avec le chemin de son exécutable et ignorez la commande d’installation du navigateur.

Pour exécuter le même parcours dans Firefox ou WebKit, installez les moteurs souhaités après Playwright.

```sh
node qa/node_modules/playwright-core/cli.js install firefox webkit
node qa/browser.cjs firefox
node qa/browser.cjs webkit
```

Chromium génère en mémoire des PDF A4 et Letter pour le bilan et le comparatif. Le test vérifie la pagination des exemples avec des marges de 12 mm. Les résultats peuvent varier selon les réglages de l’imprimante.

Le test utilise les fichiers locaux. Chromium vérifie aussi un parcours tactile émulé à 360 pixels de largeur. Les vérifications sur les moteurs de bureau ne couvrent pas les appareils mobiles réels.

### Tester le mode API sans serveur

Avec la configuration de `frontend/.env.example` active, lancez `npm --prefix frontend run build` puis `node qa/browser.cjs chromium --api`. Playwright intercepte les appels vers `http://localhost:3000` et fournit des variantes des données locales. Le test vérifie un mélange de profils, un nouvel essai, deux mercredis distincts, des valeurs décimales, un historique vide et une réponse 404. Pour retrouver les parcours de démonstration, repassez en mode démo et reconstruisez le frontend.
