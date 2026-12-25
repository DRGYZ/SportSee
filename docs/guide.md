# SportSee · Guide

[Retour au projet](../README.md) · [Tests navigateur](../qa/README.md)

## Retrouver le plus grand écart

Dans Communauté, choisissez « Calories brûlées » puis « Voir les deux valeurs ». Le 4 juillet, Karl et Cecilia ont 210 kcal d’écart. Le focus rejoint 290 kcal et Tab passe à 500 kcal. Le calcul retient uniquement les jours communs de la période affichée. En cas d’égalité, le premier jour et le nombre de jours concernés sont indiqués. Le même raccourci existe pour les durées moyennes par jour de semaine.

## Parcourir une longue comparaison

Sur une valeur du comparatif, ↑ et ↓ suivent le même profil en sautant les données absentes. ← et → passent à l’autre profil si la valeur existe sur cette ligne. Début et Fin rejoignent la première et la dernière valeur de la colonne. Entrée ouvre le profil et Tab conserve le parcours ligne par ligne.

Quand le tableau des calories dépasse sept dates, « Aller au CSV et à l’impression » rejoint les commandes sous le tableau. « Retour au début du tableau » ramène au raccourci de départ. Sur les écrans suffisamment hauts, les prénoms restent visibles pendant le défilement.

## Mesures et calendrier

Ouvrez le profil de Karl et sélectionnez le 1er juillet. Ce mercredi-là, Karl pesait 80 kg et a brûlé 240 kcal. Les 45 minutes correspondent à sa durée moyenne de séance le mercredi.

En vue combinée sur grand écran, lisez les barres noires en kilogrammes à gauche et les rouges en kilocalories à droite. Les deux échelles sont indépendantes. Sur petit écran, sélectionnez « Calories » pour afficher les graduations en kilocalories.

Les boutons sous les barres d’activité et le sélecteur des sessions permettent de parcourir les jours avec les flèches gauche et droite, Début et Fin. Dans la courbe des sessions, les jours sans relevé sont barrés et les flèches les ignorent. Une durée de zéro minute reste sélectionnable. La touche Tab passe au contrôle suivant. Quand les relevés dépassent une semaine ou comportent des jours manquants, chaque bouton affiche la date sous les barres correspondantes.

Pour comparer deux dates, choisissez le 1er juillet et activez « Épingler ce jour pour comparer ». Sélectionnez le 7 juillet. Le tableau de bord indique −4 kg et +150 kcal par rapport au 1er juillet. Choisissez « Poids » ou « Calories » pour tracer en pointillés la valeur du 1er juillet, même si vous consultez une autre semaine. La vue combinée conserve les deux valeurs sous le graphique et masque le trait car les échelles sont différentes. Les durées de séance sont des moyennes par jour de semaine, elles ne participent pas au calcul. « Voir le bilan entre ces dates » ouvre le tableau sur tous les relevés de cette période, même si vous avez épinglé la date la plus récente. Vous pouvez ajuster les bornes, imprimer le bilan ou télécharger le CSV. Les raccourcis vers les autres graphiques conservent la référence et la date consultée, même après une arrivée depuis Communauté. Précédent vers un lien daté réaffiche le relevé de ce lien. « Détacher » efface la référence sans changer le bilan.

Si plusieurs dates tombent un mercredi, revenir au mercredi sur la courbe des séances retrouve le dernier mercredi consulté dans le profil.

Les durées moyennes décrivent une semaine type. Quand vous changez de jour sur la courbe, le graphique d’activité privilégie la période affichée. Si ce jour manque, il rejoint la date correspondante la plus proche du dernier relevé choisi. Par exemple, pour Karl, les cinq jours actifs cumulent 208 minutes de moyennes, soit 41,6 minutes par jour actif. Le détail des séances effectuées aux dates des pesées reste inconnu.

Les moyennes sont arrondies au dixième à l’affichage. La comparaison des performances calcule la différence des moyennes avant de l’arrondir. Le radar indique le score de chaque qualité à côté de son nom. Les axes ex æquo figurent ensemble sous le radar.

L’âge est facultatif. Une valeur négative ou fractionnaire est ignorée. Les mesures sont des nombres ou des chaînes décimales avec un point. Une date dans un tableau ou une mesure écrite en hexadécimal déclenche une erreur avec possibilité de réessayer.

Les mesures décimales de l’API gardent leur précision à l’affichage (jusqu’à dix décimales, avec une virgule). Les sommes sont calculées avant tout arrondi. La dépense quotidienne moyenne reste arrondie à la kilocalorie et la durée moyenne par jour actif au dixième de minute.

Le score affiche 100 % uniquement si l’objectif est atteint. Pour les axes personnalisés de l’API ou les scores trop longs pour le radar, des barres indiquent chaque valeur sur une échelle commune.

Sous « Activité quotidienne », choisissez « Poids (kg) » ou « Calories (kcal) » pour isoler les barres et lire la graduation correspondante. « Les deux » superpose les deux échelles distinctes, avec le poids à gauche en vue combinée sur grand écran et à droite en vue « Poids ». Chaque série conserve son échelle sur toutes les pages du profil. La date sélectionnée, le tableau et les exports restent inchangés.

Un relevé de poids isolé indique la mesure sans calculer d’évolution. Les journées absentes ne sont pas comptées comme du repos. La courbe de poids laisse un espace entre les séries de dates consécutives. Quand les jours de séance renseignés ne se suivent pas, des points séparés indiquent les durées disponibles. Les points isolés restent visibles. Le graphique d’activité affiche alors les dates des mesures. Lors d’un changement de profil, seuls les écarts portant sur les mêmes dates, jours de semaine ou axes de performance sont affichés.

Ouvrez « Calcul des pourcentages » pour voir le détail. Chez Karl, les trois apports représentent 620 + 1 160 + 450 = 2 230 kcal. Ce total sert à calculer les parts de 28 %, 52 % et 20 %. La valeur de 1 930 kcal vient directement du profil. Les pourcentages du panneau Nutrition représentent la répartition des trois macronutriments après conversion des grammes en énergie (4, 4 et 9). L’API ne fournit pas de cible calorique. Un lien comme `/user/12/#sessions` attend le chargement du tableau de bord, même après un nouvel essai.

## Tableaux et exports

Sur les petits écrans, « Détail du bilan » ouvre les cartes de poids, de durée et d’objectif au-dessus des graphiques.

Au-delà de 14 relevés, les dates défilent dans leur propre tableau. Utilisez Tab pour y entrer et en sortir, puis les flèches ou les touches Début et Fin dans le tableau. La date, le poids et les calories restent identifiables pendant le défilement. Changer de période ramène à sa première ligne. L’impression et le fichier CSV incluent toutes les dates sélectionnées.

Le **mode léger** de Réglages ouvre directement les quatre tableaux sans télécharger le module des graphiques. Si le navigateur signale l’économie de données à l’ouverture du site, ce mode est actif par défaut. Votre choix explicite dans Réglages est prioritaire. « Suivre le navigateur » rétablit le choix automatique et conserve votre profil par défaut ainsi que votre préférence pour les tableaux. Changer de profil ou de réseau n’interrompt pas la consultation. Vous pouvez passer d’un profil à l’autre dans ce mode. Le bilan reste imprimable et l’activité exportable. « Afficher les graphiques » les charge pour cette visite. Un raccourci vers un graphique ou un relevé précis ouvre directement la vue graphique, sans changer le réglage.

Le maillot dans Réglages indique le profil utilisé à l’ouverture du site. Si une adresse mène à un profil introuvable, « Profil » et les raccourcis des graphiques pointent vers le profil par défaut ou vers le second athlète si le profil par défaut est indisponible.

Sous les graphiques, ouvrez le tableau des chiffres pour télécharger l’activité en CSV. Au-delà de 31 relevés, les lignes sont créées à la première ouverture du bilan. Ouvrez-le avant de rechercher une date avec Ctrl+F. En mode léger, les tableaux sont disponibles dès le chargement. Le fichier contient les dates, le poids, les calories brûlées et la durée moyenne associée au jour de semaine. Une moyenne absente laisse une case vide. Le nom de l’athlète et son âge sont exclus.

Quand les graphiques sont affichés, choisissez deux dates dans le bilan puis « Épingler le début et voir la fin sur le graphique ». Le premier relevé devient la référence et le dernier reçoit le focus, même dans une autre semaine. Si les deux dates sont identiques, « Voir ce jour sur le graphique » retire la référence et sélectionne ce jour. La période du bilan et l’unité du graphique restent inchangées.

Pour comparer deux périodes chez Karl, choisissez le 5 juillet 2020 comme début et le 7 juillet comme fin, puis « Comparer à la période précédente ». Les trois jours sélectionnés totalisent 712 kcal contre 790 du 2 au 4 juillet. Les barres ont la même échelle. L’écart de poids compare les deux fins de période, ici le 7 et le 4. La commande apparaît seulement quand chaque jour des deux périodes est renseigné. La période précédente reste hors du CSV et du bilan imprimé.

Sous « Consulter les chiffres des graphiques », choisissez les dates du premier et du dernier relevé à imprimer ou à télécharger. Si plusieurs mois sont disponibles, « Par mois » sélectionne les relevés du mois choisi, du premier au dernier jour renseigné. Si les données couvrent plus de sept jours, « 7 jours au… » sélectionne les sept jours calendaires qui se terminent à la date du dernier relevé. Le bilan indique le nombre de relevés, les jours couverts et l’écart de poids entre les deux dates. Les jours absents ne sont pas comptés comme des zéros. Les autres tableaux restent indépendants de cette période. Si le tableau reste ouvert, Précédent et Suivant retrouvent la période de chaque visite, même entre deux graphiques du même profil. Une actualisation la conserve aussi tant que les deux dates existent encore. Un lien ouvert dans un nouvel onglet reprend toute la période. Seuls le numéro du profil et les deux dates sont ajoutés à cette entrée d’historique, sans les mesures.

La commande d’impression du navigateur produit le même bilan que « Imprimer le bilan », même si les tableaux sont repliés. Elle garde la période choisie sans déplier les tableaux à l’écran. Le bilan regroupe l’objectif, les relevés, les moyennes, les performances et la nutrition. À partir de douze relevés, les dates se lisent de haut en bas dans la première colonne, puis dans la seconde. Le contenu imprimé omet le nom et l’âge. Pendant l’impression, le titre devient « Bilan individuel · SportSee ». Les en-têtes et pieds de page du navigateur peuvent inclure l’adresse du profil. Désactivez-les pour la masquer.

## Communauté

Depuis Communauté, ouvrez une valeur pour placer le curseur du graphique sur le relevé choisi. Le lien fonctionne aussi dans un nouvel onglet. Par exemple, `#activity:2020-07-01` cible le 1er juillet et `#sessions:3` la moyenne du mercredi. Le retour navigateur retrouve la mesure comparée.

Après avoir ouvert une mesure depuis Communauté, le bouton Retour du navigateur vous ramène à la cellule consultée.

Si les pesées couvrent plusieurs mois, choisissez « Calories brûlées » puis « Période comparée ». Le tableau, son échelle, le CSV et l’impression se limitent au mois choisi. La dépense de chaque athlète sous le tableau inclut tous ses relevés du mois. Les totaux du tableau ne comptent que les jours communs. Vous pouvez consulter les durées ou les performances puis revenir aux calories pour retrouver le même mois. Le paramètre `mois=2020-02` permet par exemple de retrouver février 2020 si le flux contient ces dates. Un mois inconnu ou répété rétablit la période complète avec un avertissement.

Les deux barres partent du même point. Celle du haut correspond au premier profil, celle du bas au second. Une piste vide indique zéro. En l’absence de mesure, la piste disparaît et un tiret remplace la valeur.

Le total de la comparaison ne retient que les jours renseignés pour les deux profils. Une journée à zéro compte. Les chiffres des fiches individuelles couvrent toutes les données du profil.

Au-delà de sept relevés, choisissez la période au-dessus du graphique d’activité. Les flèches passent d’une période à l’autre, Début et Fin rejoignent les deux extrémités de l’historique. Les échelles restent fixes et le tableau conserve toutes les dates.

Les deux radars de démonstration utilisent la même échelle de 0 à 250 points. Les 200 points de Karl en vitesse occupent donc le même rayon que les 200 points de Cecilia en cardio. Si l’API fournit un score supérieur à 250, le graphique élargit son échelle au multiple de 50 suivant. Le plafond affiché sert de repère graphique et ne correspond pas à un objectif.

Dans Communauté, « Performance » compare les axes du radar à échelle commune. Les axes sont rapprochés par nom, indépendamment de la casse, des espaces doublés ou de la représentation Unicode des accents, même si les réponses de l’API sont ordonnées différemment. Un tiret indique un score absent, distinct du zéro. Ouvrez un score pour retrouver sa valeur soulignée sur le profil. Le lien conserve le nom de la qualité, par exemple `user/12/#performance:Force`. Si cette qualité a disparu, le profil le signale. Les points des différentes aptitudes ne sont pas cumulés. Le lien `community/?mesure=performance` ouvre aussi ce tableau imprimable et exportable en CSV.

Pour faire correspondre les colonnes du tableau et celles du CSV, cochez « Remplacer les prénoms ». Les numéros de profil restent visibles à l’écran et sur papier. Ce choix reste actif dans le comparatif jusqu’au rechargement de la page, même après un détour par un profil. Les fiches individuelles conservent les prénoms. Elle ne modifie ni le lien ni le CSV. Les numéros identifient toujours les profils.

Par défaut, « Imprimer le comparatif » reprend la mesure choisie, les prénoms et les totaux des jours communs. Les deux colonnes se distinguent même en noir et blanc. Sur plusieurs pages, les prénoms figurent en haut de chaque feuille et le total de la période apparaît une seule fois, à la fin du tableau.

Sous le comparatif, téléchargez la mesure affichée en CSV. Les colonnes indiquent les numéros de profil. Pour retrouver les totaux affichés, filtrez « Jour commun » sur « Oui ». Une cellule vide indique une valeur absente, 0 une mesure enregistrée.

## Chargement et navigation

Le tableau de bord s’adapte aux écrans d’ordinateur et de mobile. Sur mobile, la navigation est compacte et les graphiques restent interactifs. Communauté compare les durées moyennes et les calories brûlées des deux profils sur une échelle commune. Les durées suivent les jours de la semaine. Pour les calories, chaque date a sa propre ligne, même si plusieurs relevés tombent un mercredi. Réglages mémorise le profil à ouvrir à la racine du site, celui des raccourcis et l’ouverture des tableaux accessibles sous les graphiques. Pour vérifier, choisissez Cecilia, activez les tableaux, rechargez et ouvrez Profil. Les chiffres doivent correspondre à Cecilia. Ouvrir un lien direct vers Karl conserve ce choix pour la prochaine visite à la racine.

Si le démarrage prend plus de trois secondes, un message propose de recharger la page. Vous pouvez aussi attendre. Le lien initial reste intact dans les deux cas.

Les identifiants de profil doivent être des entiers positifs en écriture décimale. Le tableau de bord refuse les performances dont les axes sont absents, vides ou en double.

La page charge en parallèle les données et le module des graphiques. Un lien vers une date, un jour de séance ou une qualité affiche la valeur demandée même si les graphiques tardent ou ne se chargent pas. Si les données arrivent en premier, « Lire les chiffres sans attendre » ouvre les tableaux. Ils restent en place à l’arrivée des graphiques. « Afficher les graphiques » rejoint ensuite la section du lien initial. Si le module est indisponible, les quatre tableaux s’ouvrent directement. Vous pouvez passer d’un profil à l’autre dans ce mode. Le bilan reste imprimable et l’activité peut être téléchargée.

## Utiliser l’API Express

Les quatre routes reconnaissent les mêmes identifiants décimaux que le tableau de bord. Par exemple, `/user/12` ouvre le profil de Karl. `/user/012` et `/user/0xc` renvoient le code 404.

Les quatre requêtes partent ensemble. Seule une réponse 404 du profil indique un athlète introuvable. Si une série de mesures manque, le tableau propose de réessayer et annule les requêtes encore en cours.

Dans un premier terminal, à la racine du dépôt :

```sh
npm ci
npm start
```

Dans `frontend/`, copiez `.env.example` vers `.env`, puis démarrez ou redémarrez Vite. Cet exemple active `VITE_DATA_SOURCE=api` et utilise `http://localhost:3000`. Supprimez `.env` ou passez à `VITE_DATA_SOURCE=mock` pour revenir à la démo locale. `VITE_DEBUG=true` affiche les données normalisées et les détails des erreurs.

Les deux modes partagent les mêmes données de départ. Le fournisseur de données appelle en parallèle les quatre sources du profil, puis les adaptateurs convertissent les champs utilisés par les graphiques, dont `todayScore` et `score`.

Le chargement vérifie que les quatre réponses appartiennent au profil demandé et que les mesures sont numériques. Une réponse incohérente affiche une possibilité de réessai. Les graphiques associent dates et durées moyennes par jour de semaine en UTC.

La police de titre Barlow Condensed est servie localement au format WOFF2 (@fontsource/barlow-condensed@5.3.1, [licence SIL OFL](../frontend/public/fonts/barlow-OFL.txt)).
