# FIMO Check

Préparez une journée de conduite, repérez les pauses et les périodes de repos, puis exportez une synthèse en PDF. FIMO Check est un outil pédagogique pour les conducteurs et les formateurs.

**v7.27.0** · [Essayer en ligne](https://rse-rsn-calculator.onrender.com/) · [Télécharger la version locale](https://github.com/Duperopope/rse-rsn-calculator/releases/tag/v7.27.0) · [Voir les contrôles](https://github.com/Duperopope/rse-rsn-calculator/actions/workflows/ci.yml)

## Essayer en une minute

Ouvrez l’[essai guidé](https://rse-rsn-calculator.onrender.com/#demo), également accessible depuis **Essai guidé** au-dessus de la feuille.

1. Observez la journée fictive : 4 h 30 de conduite, une pause, puis 3 h de conduite.
2. Cliquez sur **Calculer cet exemple** avec une pause de 30 minutes. Le vrai moteur renvoie son bilan.
3. Choisissez **Essayer avec 45 minutes**, puis relancez le calcul et comparez les résultats. Le bilan détaillé reste accessible.
4. **Reprendre ma feuille** retrouve votre travail tel que vous l’avez laissé. **Recommencer l’essai** permet de refaire le parcours.

L’essai est facultatif : aucun tutoriel ne s’ouvre automatiquement à la première visite. Il n’importe aucune donnée personnelle, ne remplace aucune saisie, ne modifie ni l’historique ni le dernier résultat enregistré. Le calcul transmet uniquement cet exemple fictif au serveur après votre clic ; il nécessite une connexion. Le hash `#demo` fonctionne aussi dans l’installation locale : [essai local](http://127.0.0.1:3001/#demo). Il n’embarque aucune donnée dans le lien.

## Faire une première analyse

1. Ouvrez **Modifier** dans la feuille de route pour choisir le service, le pays et le mode solo ou duo.
2. Chargez le modèle **Journée type** ou saisissez les activités de chaque jour. Vérifiez les heures de début et de fin.
3. Lancez **Analyser la conformité**. Consultez le détail des alertes, même lorsque le score est élevé.
4. Revenez à la saisie pour essayer une autre organisation ou téléchargez le rapport PDF.

La feuille de route s’ouvre en thème clair. Le bouton de thème mémorise votre choix sur l’appareil. Le **Guide** reste disponible dans la barre du haut. En duo, sélectionnez un conducteur pour consulter ses durées et télécharger son propre bilan.

Au clavier, utilisez Tab pour passer d’un contrôle à l’autre, les flèches pour changer d’onglet et Échap pour fermer l’historique. La première visite en ligne prépare la réouverture de l’interface et la saisie hors connexion. L’analyse et la génération du PDF nécessitent un serveur accessible.

**Données personnelles.** La saisie et l’historique peuvent rester sur l’appareil. L’analyse envoie les horaires au serveur choisi et le PDF lui transmet le résultat. Utilisez des exemples fictifs sur la démonstration publique. Pour des horaires réels, privilégiez l’installation locale et un profil de navigateur personnel. Sur un appareil partagé, supprimez les données du site et vos téléchargements après usage.

## Comprendre les limites

Le repos affiché est une estimation. Le calcul part de la première activité et recherche le plus long intervalle continu disponible dans la fenêtre étudiée. La reprise du lendemain borne cet intervalle lorsqu’elle est renseignée. Les périodes sans activité saisie restent des hypothèses. Les pauses séparées par une activité ne sont pas cumulées en un repos continu.

Les résultats dépendent du service, du pays, des données manquantes et des éventuelles dérogations. Vérifiez les services de nuit, les changements d’heure, les trajets en ferry, les repos fractionnés et les régimes particuliers avec les horaires réels. Le score et les montants indicatifs ne constituent ni une certification ni une décision officielle.

Consultez les [articles 4 et 8 du règlement européen](https://eur-lex.europa.eu/eli/reg/2006/561/2024-05-22/fra) et la [présentation du ministère des Transports](https://www.ecologie.gouv.fr/politiques-publiques/temps-travail-conducteurs-routiers-transport-personnes) pour le cadre applicable.

## Exécuter la version locale

Installez Node.js 22 avec npm. Extrayez **FIMO-Check-7.27.0.zip** dans un dossier dédié et ouvrez un terminal à côté de `package.json`.

```sh
npm ci --omit=dev
npm start
```

Ouvrez [127.0.0.1:3001](http://127.0.0.1:3001). La première commande nécessite Internet pour installer les dépendances. Les démarrages suivants demandent uniquement `npm start`. Arrêtez le serveur avec Ctrl+C. Le paquet inclut l’interface compilée. Les archives de code source de GitHub nécessitent la compilation ci-dessous.

## Développer et vérifier depuis les sources

```sh
npm ci
npm run build
npm start
```

Le serveur Express sert l’interface React compilée dans `client/dist`. Le port par défaut est 3001. En mode local, le serveur écoute sur 127.0.0.1. Render utilise 0.0.0.0. Pour un autre hébergement, configurez les variables `FIMO_HOST`, `PORT` et `CORS_ORIGINS` et vérifiez le proxy.

```sh
npm run ci
npm audit --audit-level=low
npm --prefix client audit --audit-level=low
```

La suite vérifie les versions, une régression sur douze semaines, les six diagnostics internes, les erreurs de saisie, le clavier, les contrastes, le guide et le fonctionnement hors connexion. Chrome ou Chromium est requis pour les tests navigateur. Utilisez `PUPPETEER_EXECUTABLE_PATH` si nécessaire.

### Rapports et distribution

Avec Python 3.12 dans un environnement virtuel et après compilation du client, lancez les contrôles de mise en page et créez un nouveau paquet.

```sh
python -m pip install PyMuPDF==1.26.4
node tests/pdf-layout.js ../rapports-test
python tests/pdf-layout-check.py ../rapports-test
python tools/package-runtime.py ../distribution
```

### API

| Méthode | Route | Usage |
| --- | --- | --- |
| GET | `/api/health` | Version et révision servies |
| GET | `/api/example-csv` | Exemple de saisie |
| GET | `/api/regles` | Paramètres du service choisi |
| POST | `/api/analyze` | Corps JSON avec `csv`, `typeService`, `pays`, `equipage` et éventuellement `csv2` |
| POST | `/api/rapport/pdf` | Corps JSON avec le champ `resultat` obtenu par l’analyse |

Pour le champ `csv`, séparez les valeurs par des points-virgules. Les codes courants sont C pour la conduite, P pour la pause, T pour une autre tâche, D pour la disponibilité et R pour le repos.

```csv
date;debut;fin;type
2026-02-16;06:00;10:30;C
2026-02-16;10:30;11:15;P
2026-02-16;11:15;14:30;C
```

[Licence MIT](LICENSE) · [Historique des versions](https://github.com/Duperopope/rse-rsn-calculator/releases) · [Samir Medjaher](https://duperopope.github.io/SamirMedjaher/)
