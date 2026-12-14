# Mon Frigo

[Application](https://ben-dess.github.io/App-frigo/) · [Démonstration interactive](https://ben-dess.github.io/App-frigo/?demo)

Le tableau de bord additionne les unités et permet de filtrer par emplacement ou par date. Ouvrir la vue 3D pour parcourir les lots du frigo par groupes de douze, du plus urgent au moins urgent. Les anneaux orange signalent les dates à surveiller. Toucher un produit ou son nom pour le modifier. Les formes sont illustratives. Sur un appareil sans WebGL 2, la liste reste disponible. Le rendu utilise Three.js sur l’appareil.

## Modes de stockage

- **Sur cet appareil** conserve le stock et les courses dans ce navigateur, sans synchronisation. Choisir une phrase secrète unique de 12 caractères minimum. **Aucune récupération en cas d’oubli.** La conserver dans un gestionnaire de mots de passe. Le cadenas verrouille immédiatement la session. Le verrouillage intervient aussi après cinq minutes sans interaction.
- **Stock partagé** nécessite la configuration ci-dessous. Firebase Authentication et Cloud Firestore Standard gèrent les accès, les transactions et les mises à jour en temps réel. Seuls les deux UID du foyer peuvent accéder aux données. Une première réponse du serveur est requise à chaque ouverture. Une erreur Firebase ne bascule pas en stockage local.
- **Exemple** utilise uniquement des données fictives en mémoire. Les modifications disparaissent au rechargement. Ce mode reste indépendant de l’inventaire réel.

## Confidentialité et sauvegarde

La première configuration lit les données historiques sur le même navigateur et chiffre leur version normalisée. L’application relit et déchiffre la copie pour vérifier son intégrité avant de supprimer les anciennes clés en clair. Fermer les onglets de l’ancienne version avant la transition. Les données existantes restent en clair tant que la première configuration n’est pas validée.

Le navigateur dérive une clé AES-256-GCM non exportable via PBKDF2-SHA-256 (600 000 itérations, sel aléatoire de 16 octets). Chaque écriture utilise un nouveau vecteur de 12 octets. La clé reste en mémoire pendant la session. Une phrase faible reste exposée aux tentatives hors ligne sur une copie de la sauvegarde. Ce mécanisme protège les données au repos. Il ne protège pas un appareil compromis, une session déverrouillée ni une version malveillante publiée sous la même origine. Le navigateur et son gestionnaire de mots de passe restent sous la responsabilité de l’utilisateur.

Dans Stock, toucher **Sauvegarde chiffrée** et conserver le fichier JSON séparément de la phrase. La restauration se fait depuis l’écran initial d’un navigateur vierge, avant toute création de stock. Elle utilise la phrase d’origine. Un fichier altéré est refusé. Ne jamais vider le stockage du navigateur sans copie vérifiée. L’installation sur l’écran d’accueil peut créer un stockage distinct.

Une politique de sécurité du contenu limite les scripts, les connexions et les images de production. Le service worker ne conserve que les ressources statiques reconnues. Le partage Firebase reste un mode distinct avec ses propres contrôles. Les données importées dans Firestore sont lisibles par les deux membres et les administrateurs autorisés, indépendamment de la phrase locale.

## Cuisiner et faire les courses

Le calendrier compte les unités arrivant à échéance, aujourd’hui inclus. Sélectionner un jour pour afficher les lots correspondants. **Cuisiner** propose des recettes utilisant les aliments qui arrivent à échéance dans trois jours ou moins. Les dates dépassées sont exclues des suggestions. Les boutons d’ingrédients manquants remplissent la liste de courses. Cocher un achat puis choisir **Ranger** pour préciser la quantité, la date et l’emplacement. L’enregistrement ajoute au stock et retire la ligne des courses en une seule écriture locale ou transaction Firestore.

## Mise en service

1. Dans la [console Firebase](https://console.firebase.google.com/), créer ou choisir un projet dédié au foyer, sur le forfait Spark. Ne pas activer de facturation. Enregistrer une application Web sans Firebase Hosting. Relever les champs publics de la configuration Web.
2. Dans Authentication, activer uniquement E-mail/Mot de passe et ajouter le domaine autorisé `ben-dess.github.io`. Créer les deux comptes dans Utilisateurs, avec des mots de passe uniques, puis copier leurs UID. Dans Paramètres → Actions utilisateur, désactiver la création et la suppression de comptes par les utilisateurs. Si cette option nécessite Identity Platform, vérifier les conditions et le forfait avant toute activation. **Sans ce réglage, l’API Auth peut accepter des inscriptions**, même sans formulaire dans l’application. Les UID extérieurs restent exclus de Firestore. Vérifier le refus de création avant publication.
3. Créer Cloud Firestore Standard, base `(default)`, mode production, dans une région proche du foyer. Choisir la région avec soin, car elle est définitive. Dans Données, créer la collection `private`, document `household`, champ `uids` de type tableau avec exactement deux chaînes distinctes contenant les UID. Ne jamais mettre les mots de passe dans Firestore. Seuls les administrateurs doivent gérer ce document.
4. Relire le prototype de règles dans [firestore.rules](firestore.rules), effectuer les tests ci-dessous puis publier son contenu dans Firestore → Règles. Autre possibilité après installation locale, exécuter `npx firebase login` puis `npx firebase deploy --only firestore:rules --project ID_DU_PROJET`. Cette commande remplace les règles de la base. Vérifier le projet cible et sauvegarder d’éventuelles règles existantes. La connexion à la console Web et celle de la CLI sont indépendantes.
5. Pour travailler localement, copier `.env.example` dans `.env.local` et remplacer les valeurs par la configuration Web au format JSON sur une seule ligne. Conserver les guillemets doubles autour de chaque clé et valeur JSON. Toutes les valeurs préfixées par `VITE_` sont publiques après compilation. Ne jamais utiliser un compte de service, un secret reCAPTCHA, un jeton ou une clé privée.
6. Dans Google Cloud → API et services → Identifiants, restreindre la clé Web aux sites `https://ben-dess.github.io/*` et, si nécessaire, à une origine locale de développement avec une clé séparée. Limiter les API à Identity Toolkit, Token Service (securetoken.googleapis.com), Cloud Firestore et, si utilisé, Firebase App Check et Firebase Installations. Vérifier la connexion, le renouvellement de session et la synchronisation après restriction. Les autres pages sous la même origine GitHub Pages peuvent accéder au stockage du navigateur. N’y publier que des applications de confiance.
7. App Check facultatif. Enregistrer le domaine dans reCAPTCHA v3 puis l’application dans Firebase App Check. Renseigner la clé secrète uniquement dans la console Firebase et la clé publique du site dans `VITE_APP_CHECK_SITE_KEY`. Recompiler, vérifier les métriques sur les deux téléphones puis activer l’application obligatoire pour Firestore. Vérifier les quotas gratuits du fournisseur. Sans clé et sans mise en application côté serveur, cette protection est inactive.

Les règles vérifient le fournisseur de connexion, les UID, les champs autorisés, les quantités et les URL des photos. Les deux membres peuvent modifier et supprimer tout le stock et les courses. Les reçus d’import sont immuables côté client. Les autres chemins sont interdits. Tester aussi le projet réel avec un accès non autorisé dans le simulateur de règles. En cas de téléphone perdu, retirer son UID de la liste et révoquer ses sessions. Un tableau incomplet bloque les deux comptes.

## Développement et tests

Utiliser Node.js 24 et Java 21 ou 25 pour les émulateurs. Le premier lancement télécharge les dépendances Firebase.

```sh
npm ci
npm test
npm run test:rules
npm run test:mobile
npm run build
npm run test:dashboard
npm run dev
```

Après une compilation locale avec `npm run pages -- --local`, lancer `npm run test:vault` pour vérifier la migration, le verrouillage, la sauvegarde et le rejet des fichiers altérés. Pour développer sans Firebase, lancer `npm run dev:local` sans configuration Firebase. Le test du tableau de bord vérifie la démo compilée avec et sans WebGL. Les tests de navigateur utilisent Chromium dans /usr/bin/chromium ou le chemin indiqué par CHROMIUM_PATH. Les tests démarrent un projet local demo-frigo avec des comptes temporaires. Ils couvrent les refus d’accès, les données invalides, les deux sessions, le rechargement, la migration, les modifications concurrentes, la perte de connexion, le retrait par code saisi, les courses et la déconnexion. Les ports 18765, 9099 et 5176 doivent être disponibles. Sur les appareils réels, vérifier la caméra, l’identification, les photos, le retour en ligne et l’installation.

## GitHub Pages

GitHub Pages publie automatiquement la racine de `main`. Les sources se trouvent dans `web/`. Les fichiers à la racine, dont `index.html`, `assets/`, le manifeste, les icônes et le service worker, sont produits par `npm run pages`. Ne pas les modifier à la main.

1. Après avoir configuré les deux comptes et publié les règles du projet Spark, mettre le JSON Web public dans `.env.local` comme indiqué plus haut.
2. Exécuter `npm run pages` puis `npm run test:dashboard`. Tester la connexion via `npx vite preview` avec une origine autorisée. La publication sans Firebase demande explicitement `npm run pages -- --local` et doit être réservée à la période précédant la synchronisation.
3. Vérifier les fichiers modifiés et publier les sources et la sortie générée ensemble sur `main`. GitHub Pages déploie les fichiers sans compilation supplémentaire. La commande de compilation ne modifie aucun réglage Firebase.

Pour passer ultérieurement à une compilation GitHub Actions, copier `scripts/pages.yml.example` dans `.github/workflows/pages.yml`, sélectionner GitHub Actions comme source Pages et ajouter les variables publiques du dépôt `VITE_FIREBASE_CONFIG` (JSON brut) et éventuellement `VITE_APP_CHECK_SITE_KEY`. Aucune clé privée n’est nécessaire.

`npm run build` produit les fichiers minifiés. La minification ne protège aucun secret. Sur iOS, utiliser Safari → Partager → Sur l’écran d’accueil. Sur Android, utiliser Installer dans le menu du navigateur.

## Import et usage

- Ouvrir la nouvelle version à la même adresse dans le navigateur qui contenait les données, **avant d’installer la PWA**. Se connecter puis choisir Importer sur chaque téléphone. Le navigateur installé peut avoir un stockage séparé. Ne pas effacer les données du site avant vérification.
- L’import Firebase demande la phrase locale si le stock est chiffré. Sinon, il lit les anciennes clés frigo-v1 et frigo-courses-v1. La copie locale est conservée et garde son niveau de protection initial. Les lignes de même code (ou nom normalisé sans code), emplacement et date sont additionnées sur chaque appareil. Si un lot existe déjà en ligne, la plus grande quantité est conservée. Un reçu empêche de rejouer le même lot avec la même quantité. En cas de coupure, relancer l’import. Comparer les quantités après les deux imports, surtout pour les stocks complémentaires et les produits saisis avec et sans code. Les anciens codes non valides sont ignorés, les produits conservés.
- Les nouveaux ajouts identiques cumulent leurs quantités par transaction. Le retrait par code propose le lot dont la date est la plus proche, dates dépassées incluses. Une modification concurrente du formulaire impose de rouvrir le lot. Hors connexion, la vue ouverte peut rester lisible, les écritures sont à réessayer. Le service worker ne met en cache que les fichiers publics de l’application.
- Les suggestions rapprochent les noms des ingrédients et excluent les dates dépassées. Le filtre végétarien se base sur les recettes, sans vérification de la composition des produits.
- L’identification transmet le code à [Open Food Facts](https://world.openfoodfacts.org/). Les photos disponibles sont chargées depuis son serveur. Données © contributeurs Open Food Facts (ODbL), images sous CC BY-SA. Aucun stockage photo payant nécessaire.
- Surveiller les quotas Spark dans la console. Les écouteurs temps réel, les reconnexions et la lecture du document des UID par les règles consomment des lectures. Un dépassement de quota peut suspendre le service.
