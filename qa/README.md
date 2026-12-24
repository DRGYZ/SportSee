# SportSee · Tests navigateur

[Retour au projet](../README.md)

Installez les dépendances du projet comme indiqué dans le README principal. Lancez les commandes suivantes à la racine du dépôt avec Node.js 24. Playwright vérifie le parcours à 320 et 1366 px sans serveur ni requêtes externes. Le moteur de test reste séparé de l’application. Utilisez les données de démonstration pour ce parcours.

```sh
npm install --prefix qa --no-save --package-lock=false playwright-core@1.66.1
node qa/node_modules/playwright-core/cli.js install chromium --only-shell
npm --prefix frontend run build
node qa/browser.cjs
```

Le parcours réduit les animations par défaut. Pour tester avec les animations habituelles, lancez `node qa/browser.cjs chromium --motion`. Dans les deux modes, le test change aussi la préférence en cours de navigation et vérifie la transition du lien de navigation.

Pour contrôler aussi l’accessibilité de six écrans à chacune des deux largeurs, ajoutez `axe-core@4.13.0` à la commande d’installation de Playwright et lancez `node qa/browser.cjs chromium --axe`. Un échec indique la règle et les éléments concernés. Ces contrôles automatiques ne remplacent pas un essai au clavier et au lecteur d’écran.

Le parcours vérifie l’alignement des boutons de jour et des barres, y compris les dates sur plusieurs semaines en mode API, ainsi que la visibilité des graduations. En vue combinée, le graphique de 500 px ou plus affiche deux axes avec leurs unités. Sur petit écran, vérifiez aussi chaque mesure séparément.

Si Chromium est déjà installé, définissez `CHROMIUM_PATH` avec le chemin de son exécutable et ignorez la commande d’installation du navigateur.

Pour exécuter le même parcours dans Firefox ou WebKit, installez les moteurs souhaités après Playwright.

```sh
node qa/node_modules/playwright-core/cli.js install firefox webkit
node qa/browser.cjs firefox
node qa/browser.cjs webkit
```

Chromium génère en mémoire des PDF A4 et Letter pour le bilan et le comparatif. Le test vérifie la pagination des exemples avec des marges de 12 mm. Les résultats peuvent varier selon les réglages de l’imprimante.

Le test double aussi la taille de police racine et vérifie que les statistiques de chaque athlète dans la comparaison ne provoquent pas de défilement horizontal.

Chaque moteur vérifie aussi un parcours tactile à 360 px. Pour exécuter ce parcours seul, lancez `node qa/browser.cjs webkit --touch` ou remplacez `webkit` par `chromium` ou `firefox`. Firefox simule les gestes sur une fenêtre de bureau. Chromium et WebKit utilisent la fenêtre mobile émulée. Les vérifications sur les moteurs de bureau ne couvrent pas les appareils mobiles réels.

### Tester le mode API sans serveur

Avec la configuration de `frontend/.env.example` active, lancez `npm --prefix frontend run build` puis `node qa/browser.cjs chromium --api`. Playwright intercepte les appels vers `http://localhost:3000` et fournit des variantes des données locales. Le test vérifie un mélange de profils, un nouvel essai, deux mercredis distincts, des valeurs décimales, un historique vide et une réponse 404. Sur 365 jours, il vérifie aussi le défilement au clavier du bilan individuel, le retour en début de tableau après un changement de mois, la présence de toutes les lignes dans le CSV, le raccourci vers le CSV, les en-têtes pendant le défilement ainsi que l’impression des 31 dates de janvier sur une seule page et l’export des 29 dates de février 2020. Pour retrouver les parcours de démonstration, repassez en mode démo et reconstruisez le frontend.
