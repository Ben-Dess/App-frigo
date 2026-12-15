# Mon Frigo

[Application](https://ben-dess.github.io/App-frigo/) · [Démonstration interactive](https://ben-dess.github.io/App-frigo/?demo)

Le tableau de bord additionne les unités et permet de filtrer par emplacement ou par date. Ouvrir la vue 3D pour parcourir les lots du frigo par groupes de douze, du plus urgent au moins urgent. Les anneaux orange signalent les dates à surveiller. Toucher un produit ou son nom pour le modifier. Les formes sont illustratives. Sur un appareil sans WebGL 2, la liste reste disponible. Le rendu utilise Three.js sur l’appareil.

## Apparence

Dans **Thèmes**, choisir Cuisine de famille (par défaut), Atelier du chef, Tokyo Kitchen, Diner rétro ou Pixel cuisine. Le choix du compte reste sur cet appareil. Sur un autre téléphone ou après effacement des données du site, il faut sélectionner le thème à nouveau. L’écran de connexion et la démonstration ont chacun leur préférence. Le stock partagé reste identique pour les membres du foyer.

La vue 3D se charge à la demande. Les transitions, les effets du changement de décor et les animations des quantités et des courses suivent le réglage de réduction des animations de l’appareil. Les polices sont hébergées avec le site ([licences](fonts-LICENSE.txt)).

## Modes de stockage

- **Sur cet appareil** conserve le stock et les courses dans ce navigateur, sans synchronisation. Choisir une phrase secrète unique de 12 caractères minimum. **Aucune récupération en cas d’oubli.** La conserver dans un gestionnaire de mots de passe. Le cadenas verrouille immédiatement la session. Le verrouillage intervient aussi après cinq minutes sans interaction.
- **Stock partagé** utilise Firebase Authentication et Cloud Firestore Standard pour les accès, les transactions et les mises à jour en temps réel. Seuls les UID autorisés du foyer peuvent accéder aux données. Une première réponse du serveur est requise à chaque ouverture. Une erreur Firebase garde le stock partagé fermé.
- **Exemple** utilise uniquement des données fictives en mémoire. Les modifications disparaissent au rechargement. Ce mode reste indépendant de l’inventaire réel.

## Confidentialité et sauvegarde

La première configuration lit les données historiques sur le même navigateur et chiffre leur version normalisée. L’application relit et déchiffre la copie pour vérifier son intégrité avant de supprimer les anciennes clés en clair. Fermer les onglets de l’ancienne version avant la transition. Les données existantes restent en clair tant que la première configuration n’est pas validée.

Le navigateur dérive une clé AES-256-GCM non exportable via PBKDF2-SHA-256 (600 000 itérations, sel aléatoire de 16 octets). Chaque écriture utilise un nouveau vecteur de 12 octets. La clé reste en mémoire pendant la session. Une phrase faible reste exposée aux tentatives hors ligne sur une copie de la sauvegarde. Ce mécanisme protège les données au repos. Il ne protège pas un appareil compromis, une session déverrouillée ni une version malveillante publiée sous la même origine. Le navigateur et son gestionnaire de mots de passe restent sous la responsabilité de l’utilisateur.

Dans Stock, toucher **Sauvegarde chiffrée** et conserver le fichier JSON séparément de la phrase. La restauration se fait depuis l’écran initial d’un navigateur vierge, avant toute création de stock. Elle utilise la phrase d’origine. Un fichier altéré est refusé. Ne jamais vider le stockage du navigateur sans copie vérifiée. L’installation sur l’écran d’accueil peut créer un stockage distinct.

Une politique de sécurité du contenu limite les scripts, les connexions et les images de production. Le service worker ne conserve que les ressources statiques reconnues. Le partage Firebase reste un mode distinct avec ses propres contrôles. Les données importées dans Firestore sont lisibles par les deux membres et les administrateurs autorisés, indépendamment de la phrase locale.

## Cuisiner et faire les courses

Dans **Recettes**, explore 41 recettes pour deux, dont 25 véganes, même sans stock. Recherche un plat ou un ingrédient, ou combine les filtres de régime et de dates proches. Le classement compare les noms des ingrédients principaux. Vérifie les quantités, les condiments et les étiquettes, notamment pour les pâtes et les bouillons.

Le calendrier compte les unités arrivant à échéance, aujourd’hui inclus. Sélectionner un jour pour afficher les lots correspondants. **Cuisiner** propose des recettes utilisant les aliments qui arrivent à échéance dans trois jours ou moins. Les dates dépassées sont exclues des suggestions. Les boutons d’ingrédients manquants remplissent la liste de courses. Cocher un achat puis choisir **Ranger** pour préciser la quantité, la date et l’emplacement. L’enregistrement ajoute au stock et retire la ligne des courses en une seule écriture locale ou transaction Firestore.

## Première connexion

Sur la [version GitHub Pages](https://ben-dess.github.io/App-frigo/), touche **Continuer avec Google** et utilise une adresse approuvée par l’administrateur de Mon Frigo. Au premier accès, choisis **Créer mon frigo** ou saisis le code d’un autre foyer. La session est conservée dans ce navigateur ou dans la PWA. Après un changement de téléphone ou un effacement du navigateur, reconnecte-toi avec le même compte Google pour retrouver ton frigo.

Pour partager le stock et les courses, la personne qui a créé le frigo ouvre **Partager mon frigo** et transmet le code à son invité. Le code est valable 23 heures, pour une seule utilisation. L’invité se connecte avec son propre compte Google puis choisit **Rejoindre un frigo**. Chaque compte appartient à un seul frigo, et chaque frigo accueille deux comptes au maximum. Le propriétaire peut retirer l’accès de l’invité depuis la même section.

## Configuration et administration Firebase

La production cible `mon-frigo-595a2` et la base gratuite `(default)` en mode natif, édition Standard, à Paris (`europe-west9`). L’hébergement reste sur GitHub Pages.

1. Dans la [console Firebase](https://console.firebase.google.com/), choisir un projet Spark dédié à l’application. Enregistrer une application Web et relever les champs publics de la configuration.
2. Dans Authentication, activer Google comme seul fournisseur et ajouter le domaine `ben-dess.github.io` aux domaines autorisés. Firebase peut enregistrer un compte lors de la première connexion Google. L’accès à l’application dépend de la liste d’adresses approuvées. L’application utilise `mon-frigo-595a2.firebaseapp.com` comme domaine d’authentification.
3. Créer Cloud Firestore Standard, base `(default)`, en mode natif. Chaque foyer est stocké dans `households/{uidDuPropriétaire}`, avec les sous-collections `stock`, `courses` et `imports`. Les documents `memberships/{uid}` permettent aux invités de retrouver leur foyer. Les invitations sont à durée limitée et ne sont consultables qu’à partir de leur code.
4. Relire le prototype de règles dans [firestore.rules](firestore.rules), effectuer les tests ci-dessous puis publier son contenu dans Firestore → Règles. Autre possibilité après installation locale, exécuter `npx firebase login` puis `npx firebase deploy --only firestore:rules --project ID_DU_PROJET`. Cette commande remplace les règles de la base. Vérifier le projet cible et sauvegarder d’éventuelles règles existantes. La connexion à la console Web et celle de la CLI sont indépendantes.
5. Pour travailler localement, copier `.env.example` dans `.env.local` et remplacer les valeurs par la configuration Web au format JSON sur une seule ligne. Conserver les guillemets doubles autour de chaque clé et valeur JSON. Toutes les valeurs préfixées par `VITE_` sont publiques après compilation. Ne jamais utiliser un compte de service, un secret reCAPTCHA, un jeton ou une clé privée.
6. Dans Google Cloud → API et services → Identifiants, limiter la clé Web à GitHub Pages et au domaine Firebase qui héberge la fenêtre de connexion. Limiter les API à Identity Toolkit, Token Service, Cloud Firestore, Firebase App Check et Firebase Installations. Pour les tests de développement, utiliser les émulateurs ou une clé distincte.
7. App Check utilise une clé de site reCAPTCHA Enterprise limitée à `ben-dess.github.io`. Pour compiler avec App Check, renseigner la clé publique du site dans `VITE_APP_CHECK_SITE_KEY`. Vérifier les attestations sur les téléphones en mode observation avant d’appliquer le contrôle à Firestore. Garder la facturation désactivée.

Les règles exigent un compte Google vérifié, une adresse autorisée et l’appartenance au foyer pour chaque lecture et écriture des données du stock. Les changements de membre et l’utilisation d’une invitation sont atomiques. Chaque membre autorisé peut modifier et supprimer les produits et les courses de son foyer. Les reçus d’import sont immuables côté client.

Pour autoriser une personne, ouvrir Firestore → Données et créer dans `allowedEmails` un document dont l’ID est son adresse Google exacte, en minuscules, avec le champ booléen `enabled` à `true`. La présence du document détermine l’accès. Pour révoquer l’accès, supprimer ce document. Cette liste se gère depuis l’administration Firebase. Une invitation à un frigo donne accès à celui-ci uniquement quand l’adresse a déjà été approuvée. Le code et le dépôt public ne contiennent pas la liste.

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

Sans configuration Firebase locale, compiler avec `npm run build -- --mode localonly` puis lancer `npm run test:vault` pour vérifier la migration, le verrouillage, la sauvegarde et le rejet des fichiers altérés. Le test du tableau de bord vérifie la démo compilée avec et sans WebGL. Les tests de navigateur utilisent Chromium dans `/usr/bin/chromium` ou l’exécutable indiqué par `CHROMIUM_PATH`. Le projet d’émulation `demo-frigo` couvre les refus d’accès, les données invalides, deux sessions, la reconnexion avec un navigateur vierge, la migration, le réimport chiffré sans doublons, les modifications concurrentes, la perte de connexion, le retrait par code saisi et les courses. Les ports 18765, 9099 et 5176 doivent être disponibles. Sur les appareils réels, vérifier la caméra, l’identification, les photos, le retour en ligne et l’installation.

## GitHub Pages

GitHub Pages publie automatiquement la racine de `main`. Les sources se trouvent dans `web/`. Les fichiers à la racine, dont `index.html`, `assets/`, le manifeste, les icônes et le service worker, sont produits par `npm run pages`. Ne pas les modifier à la main.

1. Après avoir configuré la connexion Google et publié les règles du projet Spark, mettre le JSON Web public dans `.env.local` comme indiqué plus haut.
2. Exécuter `npm run pages` puis `npm run test:dashboard`. Tester la connexion via `npx vite preview` avec une origine autorisée. La publication sans Firebase demande explicitement `npm run pages -- --local` et doit être réservée à la période précédant la synchronisation.
3. Vérifier les fichiers modifiés et publier les sources et la sortie générée ensemble sur `main`. GitHub Pages déploie les fichiers sans compilation supplémentaire. La commande de compilation ne modifie aucun réglage Firebase.

Pour passer ultérieurement à une compilation GitHub Actions, copier `scripts/pages.yml.example` dans `.github/workflows/pages.yml`, sélectionner GitHub Actions comme source Pages et ajouter les variables publiques du dépôt `VITE_FIREBASE_CONFIG` (JSON brut) et éventuellement `VITE_APP_CHECK_SITE_KEY`. Aucune clé privée n’est nécessaire.

`npm run build` produit les fichiers minifiés. La minification ne protège aucun secret. Sur iOS, utiliser Safari → Partager → Sur l’écran d’accueil. Sur Android, utiliser Installer dans le menu du navigateur.

## Import et usage

- Ouvrir la nouvelle version à la même adresse dans le navigateur qui contenait les données, **avant d’installer la PWA**. Se connecter puis choisir Importer sur chaque téléphone. Le navigateur installé peut avoir un stockage séparé. Ne pas effacer les données du site avant vérification.
- L’import Firebase demande la phrase locale si le stock est chiffré. Sinon, il lit les anciennes clés frigo-v1 et frigo-courses-v1. La copie locale est conservée et garde son niveau de protection initial. Les lignes de même code (ou nom normalisé sans code), emplacement et date sont additionnées sur chaque appareil. Si un lot existe déjà en ligne, la plus grande quantité est conservée. Un reçu empêche de rejouer le même lot avec la même quantité. En cas de coupure, relancer l’import. Comparer les quantités après les deux imports, surtout pour les stocks complémentaires et les produits saisis avec et sans code. Les anciens codes non valides sont ignorés, les produits conservés.
- Pour importer depuis un autre navigateur, ouvrir **Importer une sauvegarde chiffrée** dans le stock partagé, sélectionner le fichier JSON et saisir sa phrase secrète. Le navigateur déchiffre le fichier en mémoire et ajoute les lots et les courses dans Firestore. Le fichier et les données de l’appareil restent en place. Les reçus évitent de réintroduire le même lot ou article de courses lors d’un nouvel import.
- Pour conserver une copie indépendante du cloud, ouvrir **Télécharger une sauvegarde chiffrée** dans le stock partagé et choisir une phrase secrète d’au moins 12 caractères. Le fichier contient le dernier stock et les dernières courses affichés. Conserver la phrase séparément.
- Les nouveaux ajouts identiques cumulent leurs quantités par transaction. Le retrait par code propose le lot dont la date est la plus proche, dates dépassées incluses. Une modification concurrente du formulaire impose de rouvrir le lot. Hors connexion, la vue ouverte peut rester lisible, les écritures sont à réessayer. Le service worker ne met en cache que les fichiers publics de l’application.
- Les suggestions rapprochent les noms des ingrédients et excluent les dates dépassées. Le filtre végétarien se base sur les recettes, sans vérification de la composition des produits.
- L’identification transmet le code à [Open Food Facts](https://world.openfoodfacts.org/). Les photos disponibles sont chargées depuis son serveur. Données © contributeurs Open Food Facts (ODbL), images sous CC BY-SA. Aucun stockage photo payant nécessaire.
- Les quotas Spark s’appliquent à l’ensemble des foyers. Les écouteurs temps réel, les reconnexions et les vérifications d’appartenance consomment des lectures. Un dépassement de quota peut suspendre le service.
