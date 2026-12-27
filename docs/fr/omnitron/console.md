---
sidebar_position: 11
id: "fr/omnitron/console"
slug: "/fr/docs/omnitron/console"
title: "Console web"
description: "Trouvez la bonne application, lisez conjointement l'état de disponibilité et les métriques, et comparez une vue de Console avec une vérification en CLI en lecture seule."
locale: "fr"
canonicalId: "omnitron/console"
canonicalSha256: "8266a06527f4155c"
---

# Console web {#web-console}

Console vous aide à répondre à deux questions distinctes. **Le processus est-il en ligne ?**
Vérifiez son instance et sa génération. **Peut-il servir du trafic ?** Inspectez les
contrôles de disponibilité de l'application ainsi que leur observation la plus récente.

Sur une installation que vous exploitez, exécutez d'abord `omnitron webapp status`. Lorsque
Console est en cours d'exécution, ouvrez l'URL indiquée dans ce rapport et connectez-vous. Le raccourci
`omnitron webapp open` peut également démarrer une instance temporaire de Console si elle est arrêtée.
Utilisez la commande status pour effectuer une vérification en lecture seule.

Ce guide suit [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Il utilise les mêmes services RPC Netron que la CLI. L'espace de travail sélectionné
et vos autorisations déterminent les données et actions disponibles.

## Lire un avertissement {#read-a-warning}

Les captures d'écran utilisent des données d'exemple issues d'une version préliminaire de Console.
Comparez la pile, l'état de disponibilité et les métriques. Sélectionnez une image pour l'ouvrir en taille réelle.

<ConsoleGuide hydrate="visible" locale="fr" />

1. Dans **Sample → staging → Overview**, comparez **Process** et **Health**
   pour `search`. Les sept applications sont en ligne. L'une d'elles signale un avertissement.
2. Ouvrez **search → Overview**. Quatre contrôles sur cinq réussissent. La file d'indexation
   signale 42 documents en attente, le plus ancien ayant été mis en file il y a 35 secondes.
3. Ouvrez **Metrics**. Trois requêtes ont renvoyé un code 5xx depuis le démarrage du
   processus. La tuile de latence couvre 60 secondes et les graphiques affichent cinq
   minutes. Ce total seul ne permet pas de dater les erreurs.
4. Utilisez **View logs** dans la vue d'ensemble de l'application pour inspecter l'intervalle
   autour de l'avertissement. Vérifiez si la file se vide avant d'envisager un redémarrage.
   Le compteur seul ne permet pas de savoir si l'indexation est bloquée.

Pour obtenir une seconde vue de la même pile, utilisez le
[générateur de commandes en lecture seule](./cli.md#inspect-one-stack) avec le projet
`sample` et la pile `staging`. Si l'un de ces noms diffère de votre cible
actuelle, changez d'abord d'espace de travail.

### Quel lancement suis-je en train de consulter ? {#which-launch}

Dans la fiche de l'application locale, lisez **Runtime → Generation** en regard du
handle du contrôleur et de l'ID de processus. Une application peut conserver son nom d'un
redémarrage à l'autre. Vérifiez ces trois panneaux avant de tirer une conclusion.

| Panneau | Ce que couvre la lecture | Que faire ensuite |
| --- | --- | --- |
| **Overview** | L'état du processus et l'état de disponibilité sont distincts. Un rapport provenant d'une autre génération ne peut pas vérifier ce lancement. | Lisez d'abord les avertissements et les échecs. Si le rapport a expiré ou si l'actualisation a échoué, vérifiez l'horodatage avant de vous fier aux résultats précédents. |
| **Logs** | Le suivi en continu suit le handle de l'application locale. Il peut couvrir plusieurs lancements. | Comparez les heures avec celles du lancement. Utilisez **Pause** pour lire une fenêtre stable et **Refresh logs** pour effectuer une récupération ponctuelle. |
| **Metrics** | L'agrégat correspond au handle local. L'historique CPU et mémoire nécessite une autorisation distincte. | Choisissez **History**, puis **Data** pour consulter les valeurs les plus récentes, moyennes et maximales. Un tiret indique l'absence d'échantillon actuel. Un zéro indique un zéro mesuré. |

**View logs** déplace le focus vers l'onglet Logs. Ajoutez l'URL de l'application à vos favoris
avec `?tab=logs` ou `?tab=metrics`. Le texte de recherche n'est pas inclus dans l'URL.
Changer de panneau arrête les lectures en arrière-plan du panneau précédent.

## Portée de l'espace de travail et de la pile {#workspace-and-stack-scope}

**Omnitron** affiche le contrôleur et ses processus locaux. **Projects** ouvre le registre. Choisissez un projet pour travailler avec ses piles, ses applications et ses déploiements. Des pages telles que **Logs** et **Topology** sont disponibles dans les deux espaces de travail et affichent l'inventaire correspondant.

Par exemple, supposons que les projets `reports` et `billing` exécutent tous deux une application nommée `api` dans une pile `dev`. Depuis l'écran **Overview** du système, ouvrez la ligne `reports/dev/api`. La destination est `/projects/reports/apps/dev/api`. L'en-tête identifie le projet et **Applications** est actif dans la barre latérale. Si vous disposez de l'accès à l'inventaire, le fil d'Ariane parent ouvre la liste des applications. Un lien partagé, un nouvel onglet et un rechargement identifient tous la même application. Le bouton Précédent du navigateur vous ramène à l'espace de travail d'origine.

Choisissez **All stacks** pour obtenir l'inventaire complet d'un projet. Choisissez une pile pour restreindre les listes, par exemple `/projects/reports/apps?stack=dev`. Les détails d'une pile possèdent leur propre adresse, comme `/projects/reports/stacks/dev`. Une release appartient à son projet de build et peut comporter des observations issues de plusieurs piles. Sélectionner une pile restreint ces observations et définit la cible de déploiement initiale.

Le badge de l'espace de travail indique le nombre de piles du projet. Le pied de page résume la portée actuelle. Sur les écrans étroits, l'en-tête n'affiche que le nom de la pile. Ouvrez le sélecteur pour lire un nom long en entier.

## Placement cohérent des actions {#consistent-action-placement}

Les contrôles horizontaux des cartes et des lignes placent la suppression au bord de début, avec un
espacement supplémentaire avant les commandes ordinaires. Les pieds de carte regroupent ces commandes
ordinaires au bord de fin, et les groupes passent à la ligne sur les écrans étroits. Les contrôles
composés uniquement d'une icône identifient leur action et leur ressource pour les technologies d'assistance.

Les menus de débordement utilisent le composant partagé `RowActions` : les commandes ordinaires en premier,
les commandes destructrices en dernier derrière un séparateur. La navigation au clavier suit cet
ordre et Échap ramène le focus sur le déclencheur. Les boîtes de dialogue de confirmation placent Annuler
avant la confirmation explicite de l'action destructrice. Le réagencement des contrôles ne supprime jamais
les vérifications de rôle, les restrictions de propriété, les états désactivés ni les étapes de confirmation.

## Un modèle clavier unifié {#one-keyboard-model}

Console utilise trois niveaux de focus : **Console → région de l'espace de travail → contrôle**.
L'anneau de focus visible indique le contrôle actif ; la sélection de fichiers est indépendante du
curseur. La palette de commandes utilise la même navigation autorisée que la barre latérale.
Les commandes clavier déclenchent les actions existantes et préservent les vérifications d'autorisations,
les boîtes de dialogue de confirmation et les états désactivés.

| Portée | Touches | Action |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Rechercher une page ou une commande disponible |
| Console | Ctrl/Cmd+/ | Ouvrir le guide des raccourcis clavier |
| Régions | F6 / Maj+F6 | Avancer / reculer entre la navigation, les outils, les tableaux et les espaces de travail |
| Vue actuelle | `/`, R | Placer le focus sur la recherche disponible ; actualiser la vue actuelle |
| Contrôles | Tab / Maj+Tab | Se déplacer entre les contrôles ; les flèches pilotent les onglets et les menus |
| Tableaux | Haut/Bas, Début/Fin, Page préc./suiv. | Parcourir les lignes ; Entrée ouvre, Espace sélectionne, Échap revient à la zone d'affichage |
| Liste de fichiers | Tab / Maj+Tab | Entrer dans un panneau sur sa liste de fichiers ; basculer entre A et B, y compris sur les écrans étroits |
| Fichiers | Échap | Basculer entre la liste de fichiers et ses contrôles |
| Liste de fichiers | Maj+Haut/Bas, Espace, Ctrl/Cmd+A | Étendre la sélection, basculer un fichier, sélectionner les entrées chargées |
| Fichiers | Entrée, Gauche/Droite, Alt+Gauche/Droite | Ouvrir, répertoire parent/sélectionné, historique des répertoires |
| Fichiers | Ctrl/Cmd+L | Modifier le chemin actuel |
| Fichiers | F2, F4, F5, Suppr | Renommer, ouvrir/éditer, copier vers l'autre panneau, déplacer vers la corbeille |
| Journaux | Début | Aller directement aux derniers journaux affichés |
| Topologie | 0, 1 | Ajuster le graphe à la vue, restaurer une échelle lisible |

L'entrée dans un panneau de fichiers par Tab depuis la barre latérale, par F6 ou par focus programmatique place le focus sur
sa liste de fichiers, tout comme la sélection d'une ligne au pointeur. Tab bascule ensuite entre A et B.
Échap entre dans les outils du panneau, où la navigation classique par Tab est disponible ; Échap
ramène à la liste. Cliquer sur un champ de saisie ou un sélecteur conserve intentionnellement son
comportement natif. F6 se déplace entre les régions de l'espace de travail, à l'exclusion des fils d'Ariane imbriqués.
Elle permet également de quitter la saisie SSH ; dans une boîte de dialogue d'éditeur, elle parcourt en boucle les onglets, les outils
et le document de cette boîte de dialogue, jamais les contrôles en arrière-plan. Leurs autres raccourcis et la saisie de texte restent propres à cette surface ;
Console n'intercepte pas les commandes saisies, la composition de texte ni les événements clavier déjà traités.
Les boîtes de dialogue suspendent les commandes d'arrière-plan. Un espace de travail Files ou SSH conservé et masqué
ne peut pas exécuter de raccourcis pour une autre page.

La palette de commandes utilise `CommandPalette` de Prism ; le comportement partagé des tableaux et de la recherche
provient de `TableViewport` et `SearchInput` de Prism. Les nouvelles sections de Console doivent utiliser
ces primitives ainsi que `data-keyboard-region` pour les régions significatives. Les boutons de recherche
et d'actualisation existants peuvent exposer `data-console-command` ; les espaces de travail spécialisés
enregistrent leurs actions contextuelles avec `useConsoleActions`, activées uniquement lorsqu'ils sont visibles.
Évitez d'installer un autre écouteur keydown global. Conservez le même callback pour chaque commande
et son contrôle au pointeur, et revérifiez les autorisations à la frontière RPC.

## Preuves de dépendance dans la topologie {#dependency-evidence-in-topology}

La topologie combine l'état mesuré des processus et conteneurs avec les relations configurées.
`OmnitronProject.getTopology` utilise les mêmes définitions d'application, le même résolveur
d'infrastructure, la même précédence d'environnement et les mêmes références de coffre de pile que le générateur de lancement.
Les diagnostics en lecture seule exploitent les métadonnées d'amorçage capturées et les fichiers de configuration ;
ils n'importent jamais les amorçages d'application et ne compilent jamais le code source des applications. Les métadonnées
sont préservées lors des transferts entre backends. Lorsqu'aucune déclaration capturée n'est disponible,
les dépendances liées aux fichiers et à l'environnement restent affichées et la couverture est marquée comme incomplète.
Le système extrait les points de terminaison de base de données, Redis, S3 et des services déclarés ainsi que `dependsOn`.
Aucune configuration distincte du graphe n'est requise. Les services partagés reçoivent des liens depuis
chaque consommateur ; les points de terminaison externes forment des nœuds distincts avec le statut **configuré / inconnu**
jusqu'à ce qu'il existe une preuve d'exécution indépendante.
Un point de terminaison de bouclage local peut correspondre à un conteneur partagé d'un autre projet sur le
même démon lorsque son service et son port publié identifient exactement un fournisseur.
Les adresses de bouclage distantes restent sur leur nœud physique ; les correspondances ambiguës demeurent
des points de terminaison configurés. La vue système limite les avertissements de couverture spécifiques aux
applications à celles qu'elle affiche, tandis que les vues de projet conservent la couverture de leur pile.

Sélectionnez un nœud et ouvrez **Connections** pour inspecter les fournisseurs, les consommateurs et les
clés de configuration qui établissent chaque relation. Les flèches pointent du consommateur vers le
fournisseur ; les liens de propriété indiquent **Provisioned for**. Les liens de dépendance en pointillés décrivent la
configuration, et non le trafic mesuré. Les informations utilisateur, chemins d'URL, paramètres de requête, fragments
et identifiants n'entrent jamais dans cette réponse de topologie. Des définitions manquantes ou une
prise en charge backend indisponible produisent un message de données incomplètes plutôt qu'un
graphe vide paraissant complet.

L'espace de travail système combine les applications et conteneurs de ce démon avec les observations de
piles distantes à travers les projets ; un espace de travail de projet restreint cet inventaire. Il ne s'agit pas d'une trace de paquets : les
connexions arbitraires créées uniquement dans le code de l'application ne sont pas déduites, et la configuration
actuelle peut différer d'un processus qui n'a pas encore été redémarré. Un conteneur vert
confirme son état de santé signalé, et non la connexion de chaque consommateur vers lui.

La CLI renvoie les mêmes preuves :

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Les voies consommateur/fournisseur laissent de l'espace pour les liens et se réorganisent sur une seule colonne sur les écrans
étroits. La sélection d'un nœud met en évidence ses connexions ; l'inspecteur fournit également
une représentation textuelle. Le plan de contrôle apparaît une seule fois en tant qu'espace de travail système,
et non comme un projet d'application vide. L'identité du paquet le distingue d'une application
utilisateur qui se trouverait nommée `omnitron`.

## Pile technique {#tech-stack}

| Couche | Choix |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 avec `@vitejs/plugin-react-swc` |
| Routage | `react-router-dom` 7 |
| Composants UI | `@mui/material` (Emotion), avec une sélection de composants provenant de `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sur HTTP + WebSocket |
| Graphiques | Prism `Chart` / `useChart` (ApexCharts chargé à la demande) |
| Graphes | `@xyflow/react` (topologie, graphes de dépendances) |
| État | Stores `zustand` dans `src/stores/` |
| Découpage du code | `React.lazy()` par page ; xterm se charge avec SSH ; les composants Prism utilisent des sous-chemins explicites |

## Arborescence des fichiers {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — ressources statiques livrées telles quelles
- `src/`
  - `main.tsx` — point d'entrée
  - `app.tsx` — racine <App/>
  - `routes/` — définition du routeur
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — sections de Console chargées à la demande
  - `components/` — briques d'interface partagées
  - `hooks/` — hooks React personnalisés
  - `netron/` — client Netron et liaisons typées des services du démon
  - `auth/` — session, autorisations effectives et accès aux pages
  - `stores/` — stores d'état zustand
  - `assets/` — icônes
  - `utils/`
  - `stubs/` — bouchons fs/path pour les modules natifs Node intégrés par Prism
:::

## Carte des routes {#route-map}

La barre latérale et la palette de commandes utilisent les mêmes destinations, permissions et cinq groupes de tâches (**Espace de travail**, **Livraison**, **Observabilité**, **Infrastructure** et **Administration**). L’en-tête propose un déclencheur libellé **Commandes** (`Ctrl/Cmd+K`) et un menu **Compte** affichant votre nom d’utilisateur et votre rôle, des choix explicites de thème (**Clair**, **Sombre**, **Utiliser le thème du système**), **Raccourcis clavier** et **Déconnexion**. Le daemon vérifie chaque lecture ou action lorsque la Console l’appelle. Après la connexion, ouvrez une ressource par son espace de travail et son nom public. Les adresses invalides ou non autorisées affichent un avis d’indisponibilité avec un lien direct vers la première page d’accueil accessible sans rejouer les requêtes refusées ; les signets enregistrés valident les permissions et les stacks existantes avant la navigation.

| Emplacement | Sections | Exemples d’URL |
| --- | --- | --- |
| Système | Projets, Nœuds, Sauvegardes, Espace de travail SSH, Fichiers, Traces, Alertes, Accès, Audit, Système et Paramètres | `/projects`, `/nodes`, `/backups`, `/audit` |
| Projet | Applications et Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Les deux | Vue d’ensemble, Agent Studio, Releases, Déploiements, Pipelines, Journaux, Métriques, Topologie, Conteneurs et Générateur de tableaux de bord | `/` et `/projects/reports`, `/metrics` et `/projects/reports/metrics?stack=dev` |

Une application de projet locale s’ouvre dans la section **Applications** de son projet. Un déploiement distant ouvre la stack qui le signale. Un processus autonome appartient au contrôleur et peut être inspecté depuis la **Vue d’ensemble** système. La permission d’un compte d’inspecter un processus et sa permission de le démarrer ou de l’arrêter sont vérifiées séparément.

## Page par page {#page-by-page}

### Vue d’ensemble {#dashboard}

Choisissez un projet et une stack pour afficher ses applications, y compris celles observées sur un nœud distant. Dans l’espace de travail système, l’inventaire couvre les processus de ce daemon. Le résumé décompte les applications en ligne et les stacks en cours d’exécution, et totalise le CPU ainsi que la mémoire résidente signalés pour la sélection.

Lisez **Processus** et **Santé** ensemble. Une application peut être en ligne alors que sa sonde de santé échoue. **Santé inconnue** signifie que le contrôleur ne dispose d’aucune observation. Les pannes confirmées et les applications dégradées apparaissent en premier. Utilisez le champ de recherche d’applications (**Filtrer les applications**, la touche Échap efface la saisie tout en conservant le focus) conjointement avec **Attention requise** pour affiner le tableau. Les applications arrêtées masquent les valeurs fictives à zéro pour le CPU, la mémoire, le temps de fonctionnement et le nombre de redémarrages ; **Répartition des ressources** ne couvre que les applications en ligne. Si l’URL sélectionne une stack qui n’existe plus dans le projet, la Vue d’ensemble affiche un avertissement avec **Voir toutes les stacks**. **Métriques** est également accessible directement par un lien depuis l’espace de travail système. Avec les droits d’accès appropriés, un nom local ouvre cette application et un nom distant ouvre la stack qui l’a signalée.

Dépliez **Répartition des ressources** pour comparer les six plus grandes mesures de CPU ou de mémoire dans la sélection. À partir de Console 0.4.13, le titre et le chevron partagent un même bouton bascule. Les utilisateurs au clavier peuvent y accéder avec Tab et l’activer avec Entrée ou Espace. L’échelle suit la plus grande mesure. Le CPU peut dépasser 100 % lorsque plusieurs cœurs sont utilisés. Un échec d’actualisation identifie la source et conserve les dernières mesures disponibles. Avant la première lecture réussie de l’inventaire, la Console affiche l’erreur et propose **Réessayer**. L’interrogation périodique se met en pause lorsque l’onglet est masqué.

### Liste et détail des applications {#apps-list--detail}

Ouvrez **Applications** dans un projet. Chaque ligne identifie un déploiement et sa stack, l’état du processus, la santé observée, les instances, le PID, le temps de fonctionnement, le CPU et la mémoire. Recherchez par nom d’application ou de stack, ou filtrez par état de processus. La réinitialisation de ces filtres restaure l’inventaire au sein de la stack sélectionnée.

Pour une application locale, **Vue d’ensemble** affiche les mesures de son processus et ses contrôles de santé. **Journaux** présente ses entrées de journaux et ses filtres de niveau. **Métriques** charge son historique à l’ouverture. Les opérateurs disposant des permissions correspondantes peuvent démarrer une application arrêtée, redémarrer ou arrêter une application en cours d’exécution, ou actualiser les observations. Chaque ligne valide son identifiant qualifié d’application et maintient un verrou synchrone par identifiant pour les opérations en cours, afin que des clics concurrents sur un même processus ne puissent pas dupliquer les commandes tandis que les autres lignes restent réactives ; les erreurs restent circonscrites à ce projet, à cette stack et à cet identifiant. Si une commande expire ou perd son accusé de réception RPC, la Console conseille de vérifier le processus avant de réessayer et actualise l’inventaire plutôt que de signaler un échec comme une certitude. Les actions de cycle de vie distantes appartiennent à la stack cible.

### Stacks {#stacks}

**Stacks** affiche des cartes pour le périmètre actuel, incluant l’état d’exécution, les applications en ligne et configurées, ainsi que le nombre de nœuds.

Ouvrez une stack pour inspecter son environnement d’exécution. Le résumé indique l’état de préparation, la couverture (y compris `X/Y nodes observed` lorsque l’inventaire applicatif est partiel), la santé de la réplication (signalant `Check replication on N node(s)` lorsqu’un nœud rapporte une gravité ou une dernière erreur même avec une file d’attente à jour) et tout problème d’échec ou de préservation observé (`Not ready`). **Exécution** liste les applications et l’infrastructure avec un bouton **Détails des processus** qui maintient les colonnes PID, temps de fonctionnement et instance unique repliées jusqu’à ce qu’elles soient demandées. **Releases et historique** charge à la demande les preuves de lancement et les résultats enregistrés lors de l’ouverture et n’interroge l’état de la release que lorsqu’elle est active. **Configuration** affiche la déclaration et la politique d’infrastructure. Pour un opérateur autorisé à effectuer une modification, cet onglet s’intitule **Configuration et actions**. Le démarrage, le déploiement et l’arrêt utilisent les circuits normaux de révision et d’autorisation.

Une stack disposant d’un arrêt signé confirmé propose **Reprendre les applications installées** aux opérateurs. La page de détail affiche le reçu de chaque cible, les applications confirmées et la raison de l’échec. Après une reprise partielle ou un reçu hérité, **Réviser un nouvel arrêt…** ouvre l’inventaire pour une nouvelle vérification. Voir [Reprendre les applications installées](./projects.md#resume-installed-applications).

**Diagnostiquer**, sur une carte de stack ou sur sa page de détail, ouvre un rapport de préparation à la demande. Cette action est distincte du démarrage : elle ne provisionne jamais de services, ne démarre pas d’applications, n’exécute pas de commandes de santé de conteneur et n’applique pas de migrations. L’indicateur de progression apparaît immédiatement ; les résultats comportent une heure d’observation, les raisons individuelles et les actions suivantes. **Attention requise** masque les vérifications validées. Un échec d’actualisation conserve le rapport précédent et le marque comme obsolète.

Le rapport distingue **Vérifié**, **Modification planifiée**, **Bloqué** et **Non vérifié**. Un conteneur PostgreSQL absent peut correspondre à une création planifiée ; un nom détenu par une autre stack ou un port occupé constitue un blocage. Les images manquantes nécessitent un téléchargement ; les volumes nommés manquants démarreront vides. Les montages liés manquants bloquent le démarrage au lieu d’être traités comme un répertoire de configuration vide utilisable.

Le diagnostic en lecture seule utilise les déclarations d’amorçage enregistrées et la configuration applicative statique actuelle. Les déclarations manquantes ou modifiées restent non vérifiées. Les administrateurs peuvent utiliser **Actualiser les déclarations…**, qui importe explicitement le code de projet de confiance dans des processus isolés, puis répéter le diagnostic. Il s’agit d’une permission distincte de celle permettant de consulter le rapport.

La première implémentation vérifie les prérequis Docker locaux. Pour les stacks distantes, elle valide la configuration et le placement mais laisse explicitement les prérequis de l’hôte cible non vérifiés ; elle n’utilise jamais le Docker de ce poste de travail comme preuve pour un nœud distant. Utilisez les diagnostics des nœuds et `omnitron infra inspect project/stack` pour obtenir les preuves complémentaires RPC et de services hôtes. Les identifiants de base de données, le schéma, les migrations et le bon démarrage des applications restent en dehors de cette vérification.

Les ratios de stacks et d’applications signifient respectivement **en cours d’exécution / configurées** et **déploiements en ligne / configurés**. Un projet comportant une stack distante en cours d’exécution et une stack locale arrêtée affiche `1/2 stacks`, et six applications déclarées dans les deux stacks affichent `6/12 apps`. Ne sélectionner que la stack locale donne `0/1` et `0/6`. Le pied de page et le tableau de bord lisent les stacks et les applications à partir de la même réponse d’inventaire ; des réponses tardives ne peuvent pas remplacer les compteurs d’un autre espace de travail. Les observations en échec conservent leurs décomptes avec un marqueur obsolète. Le menu de l’espace de travail affiche les totaux de stacks configurées pour les projets inactifs plutôt que de présenter un état non observé comme actif.

La carte de release d’une stack locale libelle son choix durable **Release pour le prochain démarrage**. Ouvrez **Déployer une release…** pour vérifier une release. **Préparer la release** vérifie ses fichiers avant une fenêtre de maintenance. Si les déclarations de la candidate sont manquantes ou obsolètes, un administrateur peut choisir **Mettre à jour les déclarations…** pour cette release et cette stack. La boîte de dialogue revérifie l’admission après la capture. **Inspecter la stack** ouvre la cible lorsque ses processus actuels doivent s’arrêter.
Après un arrêt confirmé, **Déployer** démarre le code sélectionné. **Utiliser l’arbre de travail…** apparaît sur les stacks locales arrêtées qui autorisent les lancements depuis les sources. Cela démarre la stack depuis son répertoire enregistré et modifie le choix pour les futurs redémarrages.

Dans **Réviser l’arrêt…**, activez **Conserver l’infrastructure** pour n’arrêter que les applications. La confirmation devient **Arrêter les applications**, et l’inventaire libelle les ressources conservées **Conteneurs conservés**. Lorsque l’option est désactivée, **Arrêter la stack** supprime les **Conteneurs à supprimer** listés après l’arrêt des applications. Changer de mode annule la révision précédente et obtient un nouveau condensat ; la confirmation reste désactivée tant que la révision de remplacement est en cours de chargement, incomplète ou non prise en charge par le contrôleur. Un lecteur peut inspecter le même inventaire mais ne peut exécuter aucun des deux arrêts. Les conteneurs conservés restent visibles dans les diagnostics d’exécution même lorsque l’état de l’application est **Arrêté**. Aucun des deux modes n’efface la release sélectionnée, et tous deux désactivent la reprise automatique des applications jusqu’à un démarrage explicite.

L’identifiant sélectionné représente l’intention de lancement. La santé actuelle de l’application et toute preuve de release provenant du propriétaire décrivent l’exécution réelle. Un enregistrement de transfert ou un identifiant sélectionné ne peuvent à eux seuls établir que chaque processus en cours d’exécution a chargé cette release. Voir [Épingler une stack locale](./releases.md#pin-a-local-stack) pour connaître les limites de la CLI et de la récupération de données.

### Journaux {#logs}

La visionneuse globale inclut les journaux d'applications locaux et répliqués. Sélectionnez un identifiant exact d'application et, éventuellement, un nœud distant enregistré. Par défaut, le journal du démon reste affiché ; choisir **Toutes les applications** supprime ce filtre d'application.

**Nœuds → Diagnostics → En cours d'exécution sur ce nœud → Journaux** transmet à la fois l'application et le nœud du registre vers `/logs?app=…&node=…`. Cela fonctionne pour les applications dont le projet de production n'est pas enregistré sur la machine locale. Les mêmes diagnostics affichent le verdict de santé de chaque application ainsi que les vérifications individuelles, séparément de l'état de son processus : un processus en ligne peut tout de même avoir une file de messagerie défaillante.

Les diagnostics signalent le transport RPC, l'authentification, la fraîcheur des battements de cœur et le délai de nouvelle tentative séparément de la file d'attente de réplication et des accusés de réception. Les échecs de lecture conservent leur cause au lieu d'apparaître comme une file vide ou un nœud non examiné. Les réparations historiques affichent des compteurs distincts pour les éléments vérifiés et restaurés ; un journal de réconciliation illisible reste un avertissement. La même interprétation est disponible via `omnitron node check <id>` ; voir [diagnostics opérationnels](./diagnostics.md#rpc-connection-and-replication).

Les diagnostics séparent le canal de réplication du relais de télémétrie optionnel. Chaque nœud mis à jour expose son observation du relais : un contrôleur peut signaler un agrégateur de base de données local ; un worker indique explicitement **non applicable** et renvoie vers la réplication durable. Un point de terminaison manquant sur un backend plus ancien reste **indisponible**, tout comme les erreurs d'authentification et de connectivité. La CLI et la Console interprètent le même contrat ; une absence ne devient jamais une mesure saine ou sans perte inventée.

Le mode en direct interroge `OmnitronLogs.streamLogs` ; les plages horaires et les pages plus anciennes utilisent `queryLogs`. Tous deux appliquent les mêmes filtres de nœud, d'application, de niveau et d'étiquette. La pagination de l'historique fige les bornes `from` et `to` et relit la ligne limite sur chaque page ; si l'historique se décale sous le curseur, la Console vous invite à actualiser plutôt que d'ignorer ou de dupliquer des entrées. Effacer les filtres préserve les paramètres d'URL du projet et de la pile sélectionnés. La recherche par application, nœud et message reste visible. **Filtres** déplie les étiquettes, les niveaux, les plages horaires et la commande CLI copiable ; son compteur affiche le nombre de groupes de filtres avancés actifs même lorsqu'il est replié. Replier ce panneau ne réinitialise pas la requête. Les messages occupent une ligne distincte sur les écrans étroits et se déplient avec Entrée, Espace ou un pointeur, y compris pour les entrées sans métadonnées structurées. Les couleurs du texte et de la gravité suivent le thème clair ou sombre actif.
La recherche correspond au texte littéral du message dans les enregistrements stockés. Le filtre de niveau correspond exactement à chaque niveau sélectionné dans les vues en direct et historiques. Choisissez `unknown` pour trouver les messages dont la source n'a fourni aucune gravité reconnaissable. Pour obtenir la même sélection sur un nœud distant, utilisez `omnitron logs <app> --node <node> --level unknown`. Un filtre CLI hiérarchique tel que `--level warn` inclut également les gravités supérieures. Dépliez une ligne pour inspecter son nœud source et ses métadonnées structurées.

Le bouton de copie fournit `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` pour le périmètre application/nœud sélectionné. Les filtres de recherche, de niveau et de temps ne sont pas inclus dans cette commande de base ; l'option CLI `--grep` est une expression régulière.

### Métriques {#metrics}

**Métriques** utilise les graphiques Prism pour le processeur (CPU) et la mémoire résidente, avec des fenêtres de 5 minutes, 15 minutes et 1 heure. Les intervalles correspondent respectivement à des moyennes sur 10 secondes, 30 secondes et 1 minute. Les étiquettes horaires utilisent le fuseau horaire local du navigateur ; les valeurs en octets utilisent des unités binaires (KiB, MiB, GiB). L'utilisation CPU n'est pas plafonnée à 100 %.

Dans l'espace de travail système, les cartes résument les processus du contrôleur. Dans un projet, elles comptent les applications de ses piles sélectionnées, en utilisant le même inventaire que **Applications**. Les historiques préservent l'identité de la métrique, de l'application et du nœud émetteur. Les alias de piles distantes sont résolus à partir des déploiements de piles et du registre des nœuds ; une application portant le même nom sur une autre machine n'est pas incluse. Les totaux par application sont affichés par défaut ; les courbes des processus enfants sont activables à la demande et ne doivent pas être ajoutées aux totaux parents.

- Sélectionnez une puce de série au pointeur ou au clavier pour la masquer ou l'afficher.
- **Données** ouvre un tableau défilable au clavier indiquant la dernière valeur, la moyenne, le pic, le nombre d'échantillons et l'heure du dernier échantillon. La moyenne et le pic décrivent les intervalles retournés, et non les extrêmes bruts au niveau des événements.
- Les intervalles manquants interrompent la courbe. Une fenêtre vide et une requête en échec ont des états distincts ; les actualisations échouées conservent le graphique précédent avec un avertissement visible.
- **En direct** contrôle l'interrogation toutes les 10 secondes. L'actualisation manuelle reste disponible. Changer le périmètre ou la fenêtre charge cette sélection une fois, même lorsque le mode En direct est en pause.
- L'ingestion des journaux s'applique explicitement à l'ensemble du démon. Le panneau optionnel **Stockage des journaux** affiche les compteurs cumulés pour tous les projets, indépendamment de la fenêtre temporelle sélectionnée. L'analyse du stockage ne s'exécute que lorsqu'il est déplié, au plus une fois par minute automatiquement.

Utilisez le [Générateur de tableaux de bord](#dashboard-builder) dans l'un ou l'autre espace de travail pour composer des panneaux. Ses graphiques CPU et mémoire utilisent les mêmes observations conservées que la page **Métriques** du projet.

### Topologie {#topology}

L'action **Espace de travail** ouvre l'[éditeur de cibles](./topology.md) : brouillons versionnés, validation du placement, preuves de connexion et acceptation après examen. Les cibles acceptées sont distinctes de la configuration de déploiement et de redémarrage ; les migrations à l'exécution ne sont pas effectuées par l'éditeur.

`/topology` est un diagramme de déploiement construit à partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` et `OmnitronInfra.listContainers`. Il présente les machines, les applications, les services provisionnés et la passerelle de la pile sélectionnée. Les arêtes représentent les propriétés ou dépendances de services déclarées, et non le trafic réseau observé. Une lecture incomplète est explicitement signalée.

Le graphique s'ouvre à une échelle lisible (100 % lorsqu'une carte tient à l'écran), plutôt que de réduire chaque déploiement pour le faire entrer dans la fenêtre. Les cartes Prism compactes affichent un nom, un état et des mesures clés ; les listes de processus, les identifiants d'images et la configuration complète restent dans l'inspecteur. Les graphes de dépendances utilisent des couloirs consommateur/fournisseur avec une gouttière de routage dégagée ; sur les écrans étroits, ils passent sur une seule colonne. Les graphes sans preuve de dépendance utilisent une grille compacte. L'inspecteur des connexions explique les preuves associées à chaque lien.

La barre d'outils propose la recherche de nœuds, les vues graphique et liste, le zoom, le verrouillage du placement, le plein écran et l'actualisation. **Adapter le graphique** affiche tous les nœuds. Cliquez sur le pourcentage pour revenir à une échelle lisible. Faites glisser le canevas pour effectuer un panoramique, pincez pour zoomer, ou maintenez Ctrl/Commande tout en faisant défiler pour zoomer. Lorsque le canevas a le focus, les touches fléchées déplacent la vue, `+` et `-` zooment, `0` adapte le graphique à l'écran et `1` restaure une vue lisible. La minicarte comporte une marge intérieure autour de sa zone visible et s'affiche lorsque le canevas dispose de suffisamment d'espace, y compris lorsqu'un inspecteur est ouvert.

Faites glisser une carte pour la repositionner. Une carte ayant le focus se déplace avec les touches fléchées. Maintenez Maj pour la déplacer plus loin. **Verrouiller la position des nœuds** empêche tout déplacement accidentel. Les placements persistent d'une interrogation et d'un rechargement à l'autre dans ce navigateur pour le projet et la pile sélectionnés. **Organiser les nœuds** efface ces placements et restaure la disposition adaptative. Rechercher ou sélectionner un nœud le place dans la zone visible à une échelle lisible. Déplacer une carte modifie uniquement sa position sur la carte.

Les liens déclarés utilisent des ports distincts et contournent les cartes intermédiaires. Les dépendances partagées utilisent des pistes séparées. Les connexions entre cartes d'une même colonne exploitent l'espace libre à côté d'elles. Les canevas larges placent les groupes de déploiement côte à côte. Les écrans étroits affichent une seule colonne. Sélectionnez un nœud pour mettre en évidence ses liens immédiats ou choisissez **Cibler les liens** pour les isoler. Ouvrez **Connexions** pour consulter les preuves enregistrées. Si une carte bloque un tracé, sa relation reste disponible dans cette liste.

La sélection d'un nœud ouvre un inspecteur à côté du graphique sur les fenêtres larges et une feuille modale sur les fenêtres étroites. Les onglets Prism proposent la vue d'ensemble, les connexions, la configuration, les métriques et les journaux disponibles. L'historique CPU/mémoire des applications locales provient du service de métriques, et non d'échantillons inventés à l'ouverture du panneau. Les mesures sont mises à jour au rythme de l'interrogation ; changer de périmètre efface la sélection précédente. Une capacité d'hôte inconnue n'est pas représentée sous forme de jauge. Les contrôles locaux du cycle de vie suivent les permissions de la Console ; les applications distantes restent gérées par le biais de leur pile propriétaire.

### Conteneurs {#containers}

`/containers` dans l'espace de travail Omnitron affiche l'inventaire Docker de ce contrôleur, y compris les conteneurs du plan de contrôle et les conteneurs non attribués. Dans un projet, **Toutes les piles** affiche les conteneurs locaux appartenant à ce projet et fournit des liens vers ses piles distantes. La sélection d'une pile locale restreint le tableau à ses étiquettes de propriété enregistrées. **Total local** compte les lignes dans ce périmètre.

La sélection d'une pile distante ou de cluster affiche l'infrastructure en lecture seule regroupée par nœud, avec les mêmes observations que la page de détail de la pile. Chaque ligne disponible affiche le service et le conteneur, avec ses ports signalés, son cycle de vie, son état de santé et sa configuration. Un nœud peut signaler un inventaire vide. Un inventaire indisponible affiche sa couverture ainsi que toute raison signalée. Dépliez **Services configurés** pour inspecter les déclarations dont l'état d'exécution n'a pas encore été observé.

L'accès direct charge les emplacements de piles manquants via le magasin de projets partagé. Les emplacements inconnus affichent un état de chargement ; les lectures échouées expliquent l'échec et proposent **Réessayer**. La page ne considère jamais des métadonnées de pile indisponibles comme la preuve qu'il n'existe aucune pile distante. La barre d'état gère l'actualisation continue, et les lecteurs concurrents partagent une même requête.

L'inventaire affiche l'état observé, l'image, la santé, les ports publiés et le périmètre. **Non signalé** n'établit pas l'état de santé. Inspectez les journaux depuis une ligne. Le démarrage, l'arrêt, la suppression et le chargement des journaux affichent la progression sur le conteneur concerné et empêchent les actions concurrentes en double. Après une requête de cycle de vie, la Console actualise l'inventaire observé avant d'autoriser une autre action. Un délai d'expiration dépassé ou un RPC déconnecté signifie que l'accusé de réception est indisponible : l'opération a peut-être déjà abouti. La Console affiche cette incertitude et ne rejoue jamais la mutation automatiquement. Si l'actualisation échoue également, le tableau conserve le dernier inventaire avec une erreur de lecture distincte ; inspectez l'état actuel avant de réessayer. Les autres échecs conservent leur raison signalée. Les actions de cycle de vie respectent toujours les rôles et la propriété. Un indicateur **Lecture seule** explique les restrictions de cluster ou de plateforme ; donnez-lui le focus pour en inspecter la raison.

### Déploiements {#deployments}

Ouvrez **Déploiements** dans l'espace de travail système pour voir les transferts et les démarrages enregistrés à travers les projets. Choisissez un projet ou une pile pour restreindre le tableau. Une pile enregistrée ayant un propriétaire connu renvoie vers la pile de ce projet. Ouvrez **Piles** pour inspecter son état actuel, **Versions** pour sélectionner un build, ou **Audit** pour consulter l'historique complet des événements.

Le tableau par défaut affiche le dernier démarrage enregistré par pile, y compris sa source, son acteur et sa version lorsqu'elle est enregistrée. Il ne prouve pas ce qui s'exécute actuellement. Le tableau distinct des applications héritées préserve les enregistrements plus anciens, dont les étiquettes de version demandées et les statuts de succès n'établissaient pas un déploiement d'artefact. Son ancien chemin de mutation est désactivé dans le RPC comme dans la Console ; utilisez le flux de travail version/pile pour déployer ou revenir à une version précédente.

Les observations de transfert suivent le projet et la pile sélectionnés, y compris les configurations importées. Chaque ligne affiche le nœud, l'application, la dernière phase et le message de diagnostic. **Détails du transfert** expose l'identifiant de l'opération, l'heure d'observation et tout identifiant de version. Une observation obsolète ou interrompue indique que l'achèvement est inconnu. Les contrôleurs antérieurs peuvent retourner des observations non attribuées, qui disposent d'une liste dépliable distincte. La page ne demande que les vues autorisées pour l'utilisateur actuel. La CLI expose les mêmes observations via `omnitron stack progress`.

### Alertes {#alerts}

Ouvrez **Alertes** dans la navigation globale pour afficher les alertes sur l'ensemble des espaces de travail.
Lorsque la barre d'état affiche un compteur d'alertes actives, sélectionnez-le pour accéder directement à **Alertes actives** sur `/alerts#firing`. Cela fonctionne également depuis un espace de travail de projet. Le lien de la barre d'état nécessite l'autorisation de lire le résumé des alertes, les alertes actives et les règles.

Les notifications de bureau et sonores utilisent l'autorisation de lecture des alertes actives. La première lecture réussie enregistre ce qui est déjà en cours de déclenchement. Les alertes suivantes de gravité supérieure ou égale à celle sélectionnée dans **Paramètres** peuvent vous notifier depuis n'importe quelle page, y compris depuis un onglet en arrière-plan. La révocation de l'accès ou la déconnexion annule les lectures en attente. Une session nouvellement autorisée démarre avec sa propre liste d'alertes actives.

La liste active affiche jusqu'aux 100 alertes déclenchées les plus récentes, avec leur gravité, leur message et leur heure de déclenchement. Une alerte acquittée reste dans la liste jusqu'à sa résolution. Si les alertes disparaissent avant que vous n'ouvriez le lien, la section indique qu'il n'y a aucune alerte active. L'acquittement d'une alerte et la modification de sa règle nécessitent chacun l'autorisation correspondante.

### Pipelines {#pipelines}

Ouvrez **Pipelines** pour modifier les définitions et **Exécutions** pour inspecter les étapes d'une exécution enregistrée. Depuis la version 0.4.13, l'espace de travail sélectionné filtre les définitions selon leurs cibles actuelles et les exécutions selon les cibles enregistrées lors de l'admission. Une définition ayant des cibles dans plusieurs stacks apparaît dans chaque espace de travail correspondant. Un reçu existant ne comportant qu'un projet apparaît sous **Toutes les stacks** pour ce projet. Depuis une exécution interrompue, utilisez **Inspecter les reçus distants** pour vérifier la cible ou **Poursuivre les étapes restantes** pour reprendre le travail examiné.

### Traces {#traces}

`/traces` est la visionneuse de traces distribuées à portée système, alimentée par
`OmnitronTraces.queryTraces` et `OmnitronTraces.getServiceMap`. Les deux RPC s'exécutent
en parallèle via `Promise.allSettled` selon une interrogation toutes les 15 secondes (avec actualisation manuelle
via le bouton de la barre d'outils ou la touche `R`), de sorte qu'une défaillance sur l'un des points de terminaison affiche un avertissement
sans vider l'autre vue.

Filtrez la liste des traces récentes (jusqu'à 50 traces correspondantes, paginées via
`AdminDataTable`) par **Service**, **Opération** et **Durée min (ms)**, ou
réinitialisez tous les filtres en un clic. Le développement d'une ligne de trace ouvre sa hiérarchie **SpanWaterfall**
affichant pour chaque span le service, l'opération, la barre chronologique relative,
la durée et la pastille d'état `ok` / `error`. À côté de la liste, **Carte des services**
présente sous forme de tableau le nombre d'appels source-vers-cible, la latence moyenne et le pourcentage d'erreurs
(mis en évidence lorsque le taux d'erreur dépasse 5 %).

### Nœuds {#nodes}

`/nodes` — inventaire des nœuds du parc. Par nœud :
- État, nom d'hôte, horodatage de dernière observation.
- Barre de disponibilité (90 jours de segments vert/jaune/rouge — alimentée par
  `getUptimeBar`).
- L'heure de la dernière vérification de santé enregistrée s'actualise avec l'état du nœud, indépendamment de l'agrégation historique plus lente. Une lecture d'historique indisponible conserve la dernière preuve et affiche un avertissement.
- Test de connectivité SSH.
- Actions par nœud : drainer, supprimer, modifier.
- La modification de l'hôte, du port SSH, de l'utilisateur ou de la méthode d'authentification d'un nœud efface tout brouillon d'identifiant SSH saisi et bloque **Enregistrer** jusqu'à ce qu'une clé listée ou un mot de passe soit explicitement sélectionné pour la nouvelle destination ; les clés découvertes ne sont jamais sélectionnées automatiquement. Renommer un nœud conserve ses identifiants stockés. Remplacer une clé chiffrée nécessite soit une nouvelle phrase secrète, soit de cocher explicitement l'option permettant de supprimer la phrase secrète stockée. La perte de l'accès à la découverte de clés n'efface que les champs de clé et de phrase secrète.
- **Diagnostiquer** signale la participation au cluster et les opérations de destinataire annoncées par ce backend. L'absence de preuve de participation provenant d'un démon plus ancien est affichée comme inconnue.

Dans **Nœuds → Mises à jour des backends gérés**, un administrateur choisit la compilation et
l'ordre des serveurs. **Préparer depuis le catalogue du contrôleur** distribue un environnement d'exécution scellé correspondant
à chaque serveur. La préparation renvoie immédiatement un lien et affiche la progression de la qualification.
Examinez le candidat, le propriétaire et la cible de retour arrière de chaque serveur avant de choisir
**Appliquer le plan examiné**. Les observateurs peuvent rouvrir le reçu pour voir ce qui s'est terminé et
où l'exécution s'est arrêtée. Consultez [transfert de parc](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
pour la préparation des artefacts, les commandes CLI et la reprise.

### Sauvegardes {#backups}

Ouvrez **Infrastructure → Sauvegardes** (`/backups`, portée système) pour inspecter la couverture des sauvegardes,
les enregistrements d'archives et les reçus d'opérations sans exécuter de mutations. La
page nécessite au moins l'une des autorisations `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Chaque onglet se charge
indépendamment à l'ouverture avec un bouton d'actualisation manuelle **Actualiser** et masque les lignes précédentes
si une lecture échoue :

- **Couverture** (`getBackupStatus`) : avertissements de pause d'admission ou d'opérations non confirmées,
  planifications configurées (prochaine exécution, résultat du dernier passage, échecs, nombres d'éléments ignorés
  et exclus), exclusions planifiées et couverture par stack.
- **Archives** (`listBackups`) : tableau consultable par origine, base de données, compartiment ou
  identifiant d'archive avec date UTC et taille, mentionnant explicitement les origines existantes non enregistrées
  et la portée du corps d'objet.
- **Opérations** (`listOperations`) : reçus de sauvegarde/restauration en attente et examinés,
  incluant les identifiants d'opération et les états `Reviewed · outcome still unknown`.

Les enregistrements d'archives et les noms de planifications affichés proviennent de l'index du contrôleur ; ils
ne vérifient pas l'accessibilité de la destination et ne prouvent pas la capacité de restauration. Utilisez
[`omnitron backup`](./cli.md#backups) pour les mutations et la reprise opérationnelle.

### Projets {#projects}

`/projects` est le registre des projets à portée système, actualisé toutes les 15 secondes
lorsque l'onglet est visible et reflété par le sélecteur d'espace de travail de l'en-tête. Chaque
carte affiche le nom complet et l'identifiant de registre du projet, le nombre de stacks actives par rapport
au total des stacks enregistrées (en séparant les sources de configuration principales et importées),
le chemin absolu du répertoire, les stacks activées et l'ancienneté d'enregistrement ; la sélection
de la carte ouvre l'espace de travail de ce projet.

Les actions disponibles suivent les autorisations `OmnitronProject` :

- **Créer un projet** (`reviewProjectCreation` et `createProject`) — génère la structure d'un
  projet de démarrage examiné.
- **Ajouter un projet existant** (`addProject`) — enregistre un répertoire de dépôt existant
  contenant une configuration Omnitron (après prévisualisation avec
  `omnitron init --existing --check`).
- **Importer des stacks** (`importConfiguration`) — rattache des configurations de stacks situées dans des sous-répertoires
  au projet sélectionné.
- **Paramètres du projet** (`updateProject`) — met à jour le chemin du dépôt enregistré
  et répertorie les configurations de stacks rattachées.
- **Supprimer le projet** (`removeProject`) — désinscrit le projet sans
  supprimer aucun fichier sur le disque. La suppression reste désactivée tant que
  `runningStacks > 0`, jusqu'à ce que toutes les stacks en cours d'exécution dans ce projet soient arrêtées.

### Système {#system}

Ouvrez `/system` pour inspecter l'hôte qui exécute un démon. **Hôte** permet de sélectionner le démon connecté ou un nœud maillé enregistré lorsque votre rôle autorise les lectures à distance. Le nœud sélectionné et l'onglet de détail figurent dans l'URL. Chaque relevé identifie l'hôte émetteur, l'heure de collecte et sa durée. **En direct** interroge toutes les cinq secondes tant que l'onglet est visible. Mettez-le en pause pour comparer les valeurs ou utilisez **Actualiser l'instantané système** pour une observation ponctuelle.

Dans Omnitron 0.4.15, **Inspecter le stockage** ouvre les relevés matériels lorsque l'hôte sélectionné signale une anomalie. Dans l'onglet **Stockage**, l'état matériel et la capacité du système de fichiers restent visibles indépendamment. Vous pouvez voir combien de membres du miroir sont synchronisés même lorsqu'un système de fichiers dispose d'un large espace libre. Consultez [Diagnostiquer un miroir dégradé](diagnostics.md#host-storage-health).

Le contrôleur demande au nœud sélectionné son propre instantané sur le maillage authentifié. Les deux extrémités doivent prendre en charge cette lecture. Si un nœud plus ancien refuse l'identifiant du maillage, la page indique le nom du nœud et l'autorisation à vérifier. Un observateur peut sélectionner un nœud. L'identifiant du nœud ne peut répondre que pour son propre hôte.

La charge CPU, la mémoire engagée, le montage le plus rempli et le débit réseau partagent un résumé compact. **Vue d'ensemble** inclut la disponibilité de l'hôte et du démon, la mémoire du processus, la compilation signalée et la charge par cœur dépliable. **Stockage** répertorie tous les montages signalés par taux d'utilisation avec leurs octets disponibles. **Réseau** liste les interfaces externes signalées avec les deux familles IP et la vitesse de liaison. Sur les pairs mis à jour, le débit agrège les interfaces externes actives dès que des échantillons sont disponibles. Les pairs plus anciens signalent leur portée d'échantillonnage réseau d'origine.

Un instantané partiel nomme chaque collecteur manquant et sa raison. Un pair indisponible conserve sa propre dernière observation accompagnée d'un avertissement. Le changement d'hôte efface le relevé précédent. Un instantané datant de plus de 15 secondes est marqué comme obsolète. Une horloge distante en avance de plus de 15 secondes est signalée séparément. La CLI et les agents peuvent obtenir le même instantané avec `omnitron --json system --node <id>`.

### Générateur de tableaux de bord {#dashboard-builder}

Ouvrez `/dashboard-builder`, sélectionnez un tableau de bord, puis choisissez **Modifier la disposition**. **Ajouter un panneau** vous permet de choisir les compteurs d'applications et les totaux de ressources, l'historique conservé du CPU ou de la mémoire, les échecs et redémarrages, l'environnement d'exécution du contrôleur ou les alertes déclenchées. Définissez le titre, la largeur et, facultativement, le nom exact de l'application. Un panneau d'application suit le projet et la stack sélectionnés. Les panneaux du contrôleur identifient explicitement leur portée.

Utilisez les options d'un panneau pour le modifier, le déplacer vers l'avant ou vers l'arrière, ou le supprimer. Ces actions fonctionnent au clavier. Les cartes s'adaptent en une seule colonne sur les écrans étroits. L'action **Données** d'un graphique ouvre les observations exactes sur lesquelles il repose. Les graphiques historiques utilisent les échantillons conservés avec leurs horodatages d'origine. Les échantillons manquants laissent des vides. Une source indisponible ou une autorisation manquante s'affiche sur le panneau concerné. Une requête d'alerte en échec ne peut pas être convertie en un compteur nul.

Lorsque **En direct** est en pause, la sélection d'une autre source de données ou fenêtre d'historique effectue une lecture unique. **Actualiser** demande une autre observation.

**Options du tableau de bord → Paramètres** modifie le nom, l'intervalle d'actualisation et la fenêtre d'historique. **Nouveau tableau de bord** crée un tableau vide. **Dupliquer** crée une disposition indépendante. **Exporter la disposition** et **Importer la disposition** transfèrent du JSON versionné entre navigateurs. Les importations valident la disposition et créent un tableau de bord distinct. Les modifications de disposition sont enregistrées dans ce navigateur. Si le stockage refuse une écriture, exportez la disposition de la session avant de fermer. Le document contient les définitions et filtres des panneaux. Les mesures et les autorisations proviennent de la Console réceptrice.

### Paramètres {#settings}

`/settings` utilise quatre onglets Prism pour le compte connecté et les préférences d'alerte
locales au navigateur :

- **Général** — affiche le profil du compte actuel (nom d'utilisateur, nom affiché,
  rôle, identifiant utilisateur) à côté de la carte **Environnement d'exécution du backend** (`BackendRuntimeCard`).
- **Sécurité** — changement de mot de passe en libre-service validé côté client avec
  `consolePasswordError` avant d'appeler `OmnitronAuth.changePassword`.
- **Sessions** — liste les sessions actives depuis `OmnitronAuth.getActiveSessions`,
  marque la session `current`, révoque individuellement les sessions autres que la session en cours via
  `OmnitronAuth.signOut` et propose **Révoquer toutes les autres** lorsqu'au moins deux
  autres sessions sont actives.
- **Notifications** — commutateurs locaux au navigateur (`localStorage`) pour les notifications de bureau
  (demandant l'autorisation `Notification` du navigateur lors de l'activation), les alertes sonores
  et le seuil minimal de gravité (`ALERT_SEVERITIES` : `info`,
  `warning`, `critical`).

La sélection du thème (**Clair**, **Sombre**, **Utiliser le thème du système**) se trouve dans le menu
**Compte** de l'en-tête plutôt que dans un onglet Paramètres distinct.

## Flux d'authentification {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

Le jeton d'accès est conservé dans `sessionStorage` sous la clé
`omnitron_token` (via `SessionTokenStorage` de Prism). La déconnexion
l'efface et appelle `OmnitronAuth.signOut({ sessionId })`. Les méthodes
`signIn`, `validateToken`, `validateSession`, `refreshSession` et `signOut` déclarent un accès de transport anonyme. Les identifiants de session restent des justificatifs au porteur ; la déconnexion authentifiée vérifie en outre la propriété.

## RBAC dans l'interface utilisateur {#rbac-in-the-ui}

L'application web utilise les trois rôles humains du démon (`viewer`, `operator`, `admin`) via `OmnitronAccess.describe()`. La réponse est construite à partir des décorateurs RPC actifs et des règles d'autorisation. Il n'existe aucune matrice de rôles maintenue indépendamment dans le navigateur.

| Surface | Comportement |
| --- | --- |
| Navigation et pages protégées | S'affichent uniquement lorsque la méthode de lecture sous-jacente est accordée (`/audit` exige à la fois `OmnitronAudit.available` et `OmnitronAudit.list` ; `/pipelines` du projet exige `OmnitronPipelines.listWorkspace` ; `/backups` exige n'importe quelle autorisation de lecture `OmnitronBackups`) |
| Contrôles et boîtes de dialogue de mutation | Sont masqués lorsque la capacité RPC correspondante est absente |
| Accès | Affiche les autorisations de méthodes du compte courant ; les contrôles de compte administrateur exigent leurs propres autorisations |
| Espace de travail SSH | Administrateur uniquement, avec vérifications en direct de la session et de la propriété à chaque opération |
| Paramètres | Préférences du compte/de la session en cours et changements de mot de passe |

`useAccess()` et `Can` consomment des capacités typées `service.method` ; `AccessBoundary` utilise le point d'entrée d'authentification uniquement par garde de Prism. Une vérification manquante ou échouée n'accorde rien. Le démon applique chaque requête indépendamment. Consultez [Accès à la Console](./access.md) pour les limites et les points d'extension.

## Flux d'événements en temps réel {#real-time-event-flow}

L'application web utilise `OmnitronEvents` pour les mises à jour en direct :

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

La Console utilise deux transports pour une seule API Netron. Les appels typés tels que `OmnitronLogs.queryLogs` et `OmnitronNodes.getKernelRollout` utilisent le transport HTTP sous `/netron/`. Les événements push utilisent le transport WebSocket sur `/ws`. Le navigateur authentifie son pair Netron et s'abonne via `OmnitronEvents`.

L'application web s'abonne via un unique `DaemonWsClient`
(`src/netron/ws-client.ts`) qui alimente le store temps réel partagé.
La barre d'état maintient un abonnement dans toute la Console authentifiée,
y compris lors de l'ouverture directe d'Accès, de Fichiers ou de Terminal. Les abonnements des pages partagent
la même connexion ; quitter une page ne déconnecte pas la barre d'état.

**Live** signifie que l'authentification et l'abonnement aux événements ont tous deux réussi.
**Polling** signifie que le push est indisponible et qu'une interrogation périodique bornée fournit les mises à jour.
La libération du dernier consommateur réinitialise immédiatement l'état de la connexion ; une page précédemment
connectée ne peut pas laisser un indicateur Live obsolète. La déconnexion et les sessions révoquées
ferment leurs abonnements. Ces règles s'appliquent à chaque rôle autorisé.

## Modes de compilation et d'exécution {#build--run-modes}

### Mode développement {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Le client RPC utilise un `baseUrl` relatif ; le serveur de développement Vite
fait donc office de proxy vers le démon (voir `vite.config.ts`) : `/netron/*` →
`http://localhost:9801` (HTTP du démon) et `/ws` → le transport
WebSocket Netron du démon sur `:9802`. Le démon doit déjà être
en cours d'exécution (`omnitron up`).

Le serveur de développement écoute délibérément sur `9810`, en dehors de la plage `9800`–`9803`.
Il demandait auparavant le port `9802` — le port WebSocket du démon — si bien qu'il ne
pouvait pas démarrer tant que le démon avec lequel il doit communiquer était actif,
et son propre proxy `/ws` pointait vers lui-même. Connectez-vous avec le même compte que celui utilisé sur le
build de production : la migration `001_initial_schema` initialise un unique utilisateur
`admin` avec le mot de passe `admin` au premier démarrage du démon, et ce
mot de passe doit être modifié via Paramètres → Sécurité avant toute exposition externe. Le démarrage de la Console se replie sur l'adresse de bouclage tant que ces identifiants initiaux restent utilisés. Un nœud maître refuse l'enregistrement public TCP/HTTP/WebSocket tant que la vérification des identifiants n'a pas confirmé que la valeur initiale n'est plus acceptée ; une vérification indisponible refuse également la publication.

### Build de production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Le bundle compilé est généré dans `webapp/dist/`. Il n'est **pas** servi
directement par le démon : `omnitron webapp start` lance un
conteneur `omnitron-nginx` qui monte `dist/`, le sert sur
`:9800` et agit en proxy inverse de `/netron/*` vers l'écouteur HTTP
du démon (`:9801`) et de `/ws` vers son transport WebSocket (`:9802`).

Un conteneur nginx en cours d'exécution peut lire ce répertoire directement. Pour effectuer une validation
pendant que la Console sert du trafic, utilisez le [build isolé](#publishing-console-updates)
depuis la racine du dépôt Omni. Le répertoire de sortie doit être nouveau.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activez le backend et le frontend ensemble lorsqu'une modification ajoute des services RPC.
`OmnitronAccess` et `OmnitronTerminal` sont enregistrés lors du démarrage du maître ;
copier les ressources du navigateur ne peut pas les activer. Planifiez le redémarrage du démon en tenant compte
des charges de travail supervisées, vérifiez les nouveaux services via la CLI, puis basculez les
ressources servies. Conservez l'ancien frontend disponible pour un retour arrière.

Avant le redémarrage, relevez le statut de chaque application et l'état de ses processus enfants,
pas uniquement le nombre total de services en ligne. Vérifiez que les exécutables natifs existent toujours,
que le graphe de dépendances installé résout l'instance Titan prévue et
que les vérifications immuables d'exécution réussissent. Des processus de longue durée peuvent rester sains
même après que leurs dépendances sur disque sont devenues incompatibles avec un nouveau démarrage.

Préservez l'ancien backend, l'ancien frontend, la configuration, un instantané cohérent de la base
de données, les fichiers de verrouillage et les artefacts de dépendances réels. Une révision source ou un
manifeste de hachages seuls ne permettent pas de reconstruire un environnement d'exécution lié en développement non archivé.
Ne remplacez pas l'ancien hachage d'intégrité d'une expérience pour admettre de nouvelles dépendances ;
enregistrez une continuation distincte et conservez ses résultats précédents.

Après l'activation, vérifiez les permissions effectives avec `omnitron access show`,
comparez chaque processus qui était en cours d'exécution avec l'état de référence et vérifiez la santé des applications
en plus du statut des processus. Testez les vues admin, operator et viewer,
la révocation de session et une connexion SSH vérifiée indépendamment. Vérifiez que
les changements de confiance et les événements du cycle de vie du terminal apparaissent dans l'Audit. Supprimez les comptes
de test temporaires et fermez les shells de test après vérification.

### Ouvrir l'application web {#open-the-webapp}

| Commande | Effet |
| -------- | ----- |
| `omnitron webapp build` | Compiler le bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Démarrer le conteneur `omnitron-nginx` servant les fichiers statiques et la passerelle (`-f`/`--force` le recrée) |
| `omnitron webapp stop` | Arrêter et supprimer le conteneur nginx |
| `omnitron webapp status` | Indiquer si le conteneur de la console est en cours d'exécution / sain |
| `omnitron webapp open` | Ouvrir l'application web en cours d'exécution dans le navigateur système (la démarre d'abord si elle est arrêtée) |

Toutes les commandes de cycle de vie de la Console prennent en charge `--json` avec un résultat structuré unique et
aucun texte de progression. Un échec survenant après un démarrage réussi est signalé comme
`outcome: "applied"`, plutôt que de laisser entendre que la Console a été arrêtée à nouveau.
Utilisez `omnitron --json webapp status` pour inspecter l'état observé du conteneur ;
consultez [Sortie CLI et résultats du cycle de vie](./cli.md#webapp-console-ui).


## Sélecteur de projet {#project-switcher}

L'en-tête affiche l'espace de travail nommé par l'URL actuelle. Utilisez le menu d'espace de travail pour revenir sur un projet. Ouvrir un lien vers un autre projet vous conduit vers le propriétaire de la ressource, y compris dans un nouvel onglet. Le bouton Précédent du navigateur revient à l'adresse précédente et à son filtre de pile.

## Données vides et indisponibles {#empty--error-states}

Un inventaire terminé avec zéro entrée affiche un état vide. Un échec de lecture
initial affiche son erreur et une action de nouvelle tentative. Lorsqu'un rafraîchissement échoue après un
succès précédent, les pages qui conservent la dernière observation la marquent comme obsolète.
Un refus d'accès efface les relevés protégés dans la vue concernée. Une réponse tardive
provenant de la vue précédente ne peut pas la repeupler. Vérifiez l'espace de travail actuel
et les permissions avant de réessayer.

## Caractéristiques de performance {#performance-characteristics}

- **Découpage de code** — chaque page est chargée avec `React.lazy`.
- **HMR** — Vite + SWC ; instantané en développement.
- **Interrogation + push** — les pages interrogent le démon à intervalle régulier et
  le store temps réel partagé `zustand` applique les événements poussés ; aucune
  couche de cache TanStack/React Query.
- **WebSocket** pour les abonnés à `OmnitronEvents` — un seul
  socket `DaemonWsClient` par onglet.

## Ajouter une nouvelle page {#adding-a-new-page}

1. Placez la page sous `src/pages/` et enregistrez sa route paresseuse dans `src/routes/index.tsx`.
2. Déclarez la portée système ou projet de la page, les permissions RPC requises et la prise en charge du filtre de pile dans `src/routes/navigation.tsx`. La barre latérale, la palette de commandes et le garde de route lisent la même définition. Utilisez le constructeur d'URL d'espace de travail partagé pour les liens vers les ressources.
3. Effectuez les lectures via le service Netron typé dans `src/netron/client.ts`. Réutilisez l'inventaire partagé pour les données de projet et `usePolledResource` pour les relevés rafraîchis indépendamment.
4. Testez l'accès direct, les changements d'espace de travail et le rôle le moins privilégié pouvant utiliser la page.

## Anti-patrons {#anti-patterns}

- **Stocker des secrets dans `localStorage`.** Utilisez uniquement le jeton d'authentification ;
  pour les véritables secrets, `OmnitronSecrets` côté démon est l'endroit
  approprié.
- **Interroger en boucle au lieu de s'abonner.** Lorsque `OmnitronEvents`
  émet déjà le changement, utilisez-le — cela évite au démon de nombreux
  allers-retours RPC.
- **Contourner `AuthGuard`.** Chaque route protégée doit se trouver
  sous le wrapper `<AuthGuard>` ; les vérifications d'authentification ad hoc par page
  finissent par diverger.
- **Appeler le démon directement avec `fetch`.** Utilisez les proxies
  de service typés depuis `src/netron/client.ts` — ils transportent le
  jeton bearer et fournissent un typage de bout en bout à partir des DTO du démon.

## Administration SSH et des rôles {#ssh-and-role-administration}

L'[Espace de travail SSH](./terminal.md) fournit des onglets de terminal indépendants, une vue scindée, une recherche, une vérification du collage et un cycle de vie CLI/backend partagé via Xec. Il est chargé de manière paresseuse et reste monté lors de la navigation après sa première utilisation.

[Accès](./access.md) présente la politique du démon en cours d'exécution à chaque rôle humain. Les administrateurs peuvent créer des comptes, modifier des rôles et révoquer des sessions. Les modifications de compte et leurs lignes d'audit sont validées ensemble ; les requêtes de l'annuaire des comptes ne renvoient jamais de hachages de mot de passe ni de secrets de second facteur.

## Navigation compacte et défilement {#compact-navigation-and-scrolling}

Les pages de la Console utilisent un seul fil d'Ariane pour indiquer l'emplacement et permettre la navigation. Un titre de niveau 1 masqué et le titre de l'onglet du navigateur conservent le nom de la page pour l'accessibilité. Les éléments parents du fil d'Ariane utilisent le routage côté client, de sorte que la navigation entre les sections préserve les espaces de travail montés ainsi que leurs sessions SSH. Les actions de la page restent à côté du fil d'Ariane ; les titres de contenu identifient toujours les cartes et les sous-sections.

L'élément actif de la barre latérale identifie la section à laquelle appartient la ressource ouverte. Les éléments parents du fil d'Ariane renvoient vers les inventaires que l'opérateur peut consulter. Le bouton Précédent du navigateur restaure la page d'origine avec son espace de travail et son filtre initiaux.

L'interface applicative occupe la fenêtre d'affichage disponible. Son en-tête, sa navigation et sa barre d'état restent dans la fenêtre, tandis que les pages ordinaires défilent dans la zone principale. Les volets SSH et le canevas de topologie gèrent leur propre défilement interne. La barre d'état masque progressivement les détails secondaires sur les écrans étroits tout en conservant l'état de la connexion et de l'application. Les jetons de thème Prism fournissent les couleurs d'arrière-plan, de texte, de curseur et de sélection du terminal.


### Retour d'information sur les opérations {#feedback-for-operations}

Les actions déclenchées par l'utilisateur réagissent immédiatement à leur point d'exécution. Le composant partagé `OperationStatus` de la Console affiche le nom de l'opération, le contexte pertinent et le temps d'attente écoulé ; les boutons de chargement MUI empêchent les soumissions répétées. Au bout de dix secondes, le statut indique explicitement qu'il attend toujours confirmation. Il s'agit d'indicateurs d'attente, et non d'estimations de progression. Les lecteurs d'écran reçoivent le statut de l'opération sans annonce vocale chaque seconde ; les préférences de réduction des mouvements sont respectées.

La connexion et la fermeture SSH, l'ouverture et l'enregistrement de fichiers, les contrôles de transfert, les modifications de comptes et de rôles, les importations de piles, les lectures, plans et modifications de topologie, l'enregistrement de définitions d'automatisation, le nettoyage des versions et l'actualisation manuelle des nœuds utilisent ce retour d'information. Les erreurs restent dans la boîte de dialogue ou l'espace de travail où l'opération a été demandée. Les mutations ne sont pas relancées automatiquement. L'expiration d'un délai de requête ne doit pas être présentée comme la preuve que l'opération distante a échoué ou a été annulée.

Lors d'une actualisation en arrière-plan, la vue autorisée actuelle peut conserver la dernière lecture réussie. Une actualisation explicite affiche son propre état d'attente. Les transferts conservent la progression en octets et en fichiers fournie par le démon ; un téléversement en attente de publication n'implique pas que l'opération soit terminée simplement parce que tous les octets ont été transmis.

Le contrat de conception pour chaque nouvelle action est identique : accusé de réception immédiat, état d'attente véridique, résultat confirmé ou échec exploitable, et détails à la demande. Conservez le retour d'information principal à côté du contrôle d'origine ; évitez les bannières et boîtes de dialogue en double. Une issue inconnue constitue un état distinct, jamais un succès ni un pourcentage fabriqué. Le focus clavier et les annonces d'état accessibles font partie de l'action, et non d'un mode d'interaction supplémentaire.

La CLI et les agents doivent recevoir les mêmes catégories de résultats et les mêmes identifiants de diagnostic que la Console. En HTTP RPC, des erreurs numériques stables distinguent l'accès refusé (403), la perte d'identité (401), les conflits (409) et l'indisponibilité de l'autorité (503). Ni un indicateur de chargement ni une chaîne d'erreur en anglais ne constituent un contrat d'automatisation.

### Lecture d'un événement de journal développé {#reading-an-expanded-log-event}

Un événement développé prolonge la ligne sélectionnée sur une même surface, avec un fin repère de niveau et un contexte aligné séparé par de fins filets. Les messages multilignes conservent les sauts de ligne et les longs jetons passent à la ligne dans la fenêtre d'affichage. Sur les fenêtres étroites, le message se place sous l'horodatage, l'application et le niveau, et les champs de métadonnées s'empilent.

Appuyer sur **Entrée** ou **Espace** sur la ligne permet de la développer. **Échap** replie l'événement et replace le focus sur le bouton d'ouverture. Les champs de l'application, les heures d'événement et de capture, le flux source, la trace et les étiquettes restent lisibles sans ouvrir une carte JSON. **Raw event** affiche l'enregistrement d'origine complet, y compris la séquence de capture et les métadonnées de réception. **Copy JSON** copie cet enregistrement et signale les échecs du presse-papiers avec une solution de repli en texte sélectionnable.

### Tableaux, filtres et superpositions {#tables-filters-and-overlays}

Les composants partagés Prism `Table` et `AdminDataTable` contiennent le défilement horizontal à l'intérieur de `TableViewport`. Placez le focus sur une région de tableau nommée pour faire défiler au clavier ; les lignes dotées de `onRowClick` acceptent également Entrée et Espace sans intercepter les liens ou boutons imbriqués. La pagination reste en dehors des lignes défilantes et se réorganise lorsque son conteneur est étroit. `maxHeight` contraint les lignes, et non la pagination. La Console attribue aux grands tableaux opérationnels une largeur minimale lisible au lieu de comprimer leurs colonnes dans la fenêtre.

L'audit est un historique réservé aux administrateurs recensant les actions du plan de contrôle entre les projets ; le sélecteur d'espace de travail ne le restreint pas. Les filtres de ressource, d'action et d'acteur sont explicites. Chaque ligne affiche un horodatage compact, une action, un résultat et un acteur. Développez-la d'un clic, ou avec Entrée ou Espace, pour consulter l'heure exacte, la ressource, l'origine et les détails structurés via le même moteur de rendu de champs que les journaux d'application. Échap replie les détails. Les identifiants longs passent à la ligne dans la rangée.

Les badges d'acteur conservent la distinction entre **Local client** (`omnitron-local`, CLI ou MCP admis via le socket Unix privé), **System** (l'action propre du démon), **Service** (un autre principal du plan de contrôle) et **User** (un compte de la Console). L'identité complète enregistrée reste disponible dans les détails ; un badge n'invente pas de nom d'utilisateur et ne fusionne pas des principaux distincts.

**Load older** fige la page visible et suit l'identifiant de la dernière entrée. Le serveur ordonne les égalités d'horodatage par identifiant et compare les horodatages dans PostgreSQL, de sorte que la précision inférieure des horodatages en JavaScript ne puisse pas sauter d'enregistrements. **Resume** ou **Refresh** revient à la page la plus récente. Un curseur supprimé nécessite une actualisation ; un historique indisponible n'est pas représenté comme une piste saine et vide. Les détails structurés sont bornés et les identifiants d'accès sont caviardés tant à l'écriture qu'à la lecture, y compris dans les tableaux imbriqués d'enregistrements plus anciens. Les espaces réservés historiques `[object]` ne peuvent pas restituer des informations qui n'ont jamais été enregistrées.

La section Accès utilise un menu d'actions de compte compact, une référence des rôles repliable et une recherche d'autorisations effaçable avec un état explicite d'absence de correspondance. Les autorisations continuent de provenir du démon ; le réagencement visuel ne modifie pas la politique.

Les formulaires et les menus héritent des surcharges MUI de Prism. Les boîtes de dialogue occupent les petites fenêtres d'affichage à l'aide de `100dvh` ; leur contenu défile tandis que les boutons d'action restent accessibles. Les longs libellés de menu passent à la ligne, les paires de champs de formulaire s'empilent sur les petites fenêtres et les actions de compte secondaires rendent le focus clavier à leur déclencheur lorsqu'elles sont fermées. Ouvrez une boîte de dialogue de confirmation pour vérifier une opération ; le simple fait d'ouvrir un menu ou un formulaire ne l'exécute pas.

La sélection d'espace de travail utilise le même menu MUI et le même espacement Prism que les actions de ligne, les contrôles Select et les menus contextuels. Les groupes de menus disposent d'un espacement de séparateur symétrique, et le menu défile dans la fenêtre d'affichage comme une seule région clavier. Les touches fléchées permettent de se déplacer entre les éléments ; Début/Fin atteignent ses extrémités. **Add project** ouvre le formulaire d'enregistrement existant et n'est proposé qu'avec `OmnitronProject.addProject` ; l'ouverture du formulaire n'enregistre rien.

Exécutez tous les tests de la Console avec `pnpm --dir apps/omnitron/webapp test`. Cette commande inclut à la fois les tests de `test/webapp` et les tests colocalisés de `webapp/src` en utilisant les mêmes alias que la suite du paquet, y compris les points de connexion réels des nœuds de topologie.

La Console transmet le thème partagé `omnitronTheme` de Prism à `PrismProvider`. Ce thème fournit les surfaces claires et sombres, la géométrie des composants et les états d'interaction.

## Espace de travail d'automatisation {#automation-workspace}

Les administrateurs utilisent **Pipelines** pour modifier les dépendances entre tâches, sélectionner des cibles d'exécution et vérifier une définition exacte avant de lancer une exécution. Ouvrez une exécution enregistrée pour inspecter ses étapes et sa sortie. [Exécution et reprise des pipelines](./automation.md)

**Flows** relie les sources, les décisions et les sorties. Un administrateur peut tester un exemple d'événement et inspecter l'effet proposé avant d'activer le graphe dans l'espace de travail sélectionné. [Créer un flux d'événements](./flows.md)

**Agent Studio** met en relation un opérateur avec une équipe via des connecteurs d'abonnement locaux. Dans l'espace de travail système, un entretien peut recommander un modèle de démarrage de projet. Dans un espace de travail de projet, la conversation appartient à ce projet et peut être limitée à une seule pile. L'opérateur examine la proposition. La création de fichiers et le déploiement utilisent les autorisations et le processus de validation de leurs services respectifs. [Essayer Agent Studio](./studio.md#try-agent-studio)

## Configuration de la surveillance {#watch-configuration}

La réactivation de la surveillance utilise la dernière configuration de démarrage ou de rechargement acceptée par le démon, y compris une configuration sélectionnée depuis un projet enregistré. Elle ne redécouvre pas une configuration sans rapport à partir du répertoire de travail de l'appelant. Les observateurs de compilation pour les applications enregistrées apparaissent dans le même état de surveillance que les observateurs de fichiers classiques.

Les lectures de définitions, les compilations initiales et les recompilations sous surveillance résolvent les étiquettes sources et les diagnostics du compilateur relativement au point d'entrée source. Ils ne dépendent pas du répertoire de travail du processus contrôleur. Les sources des paquets de l'espace de travail sont compilées selon la même politique de résolution ; les paquets installés conservent leur identité de dépendance d'exécution.


## Espace de travail des fichiers {#file-workspace}

[Fichiers](./files.md) fournit deux emplacements de nœud indépendants à onglets, une édition de texte avec vérification de version et des copies durables entre nœuds. Les onglets Prism et les zones d'affichage des tableaux partagent l'interface de la Console ; CodeMirror ne se charge qu'à l'ouverture d'un document. Les fenêtres étroites conservent les deux panneaux derrière un sélecteur A/B. L'export par défaut est `/`, limité par l'autorisation de l'administrateur et le compte système du démon ; la configuration du nœud peut restreindre les racines, les passer en lecture seule ou désactiver l'accès. La sélection d'un répertoire expose des modes explicites d'archivage de fichier et d'empaquetage-restauration, avec détection des formats sur les nœuds choisis. La progression du transfert distingue les instantanés, l'encodage, les octets réseau, la restauration et la publication incomplète ; les échecs de nettoyage conservent une action dédiée de nouvelle tentative.


## Contrats d'API partagés {#shared-api-contracts}

La Console et la CLI partagent les contrats d'échange exportés par `@omnitron-dev/omnitron/dto/services`. La couverture des sauvegardes, les requêtes d'audit, l'état de santé des nœuds, la progression des déploiements et la progression de la compilation des versions sont déclarés dans la couche DTO commune ; les implémentations du démon consomment les mêmes définitions. Les exports de types de services existants restent disponibles pour des raisons de compatibilité. La vérification de types de la Console ne charge pas les implémentations du démon, de la base de données ni des services, et un test de régression du graphe de compilation fait respecter cette frontière.

## Publication des mises à jour de Console {#publishing-console-updates}

Depuis un dépôt source extrait, `pnpm --filter @omnitron/console build` vérifie les types et compile dans un répertoire temporaire avant la publication. `omnitron webapp build` emprunte le même chemin. Il ne laisse jamais Vite vider le répertoire servi par nginx.

Les ressources hachées sont admises avant que le nouveau fichier HTML ne soit remplacé de manière atomique, tandis que le répertoire monté reste en place. Les URL existantes ne peuvent pas voir leurs octets modifiés. Le mécanisme de publication conserve au moins trois générations et une période de grâce de sept jours ; le nettoyage ne supprime que les fichiers enregistrés dans son journal de publication dont les octets sont inchangés. Il ne purge jamais de fichiers non liés. Le journal et un verrou d'écriture exclusif se trouvent à côté de `dist`, en dehors de la racine web. Un processus de publication tué laisse un verrou avec son PID pour inspection ; vérifiez que le processus est bien arrêté avant de le supprimer.

L'outil de figement du runtime refuse tout paquet contenant un répertoire `webapp` sans `webapp/dist/index.html`. Incluez la version précompilée complète de Console avant le figement ; un paquet volontairement sans interface omet entièrement `webapp`. Ne modifiez jamais un runtime scellé pour y ajouter des ressources manquantes : préparez un artefact complet, vérifiez-le, puis activez-le via le flux de travail de [transfert backend](./backend-handoff.md) et réconciliez le conteneur Console avec `omnitron webapp start`.

Seules les réponses réussies pour les ressources sont mises en cache : les URL hachées par contenu sont immuables ; les ressources non hachées nécessitent une revalidation après une heure. Les réponses en échec, y compris les fragments manquants (404), utilisent `Cache-Control: no-store`. Cela évite qu'un fichier temporairement manquant ne maintienne un navigateur sur une route en échec après rétablissement. Les navigateurs ayant mis en cache de tels échecs depuis d'anciennes versions peuvent nécessiter un rechargement forcé.

Un onglet ouvert conserve son build chargé. Console compare son identifiant de build avec la version présente dans `/console-version.json` à l'aide du [moniteur de mise à jour Prism](../frontend/prism/components.md#update-notices). Deux notifications proposent **Recharger** pour des raisons différentes.

- **Mise à jour de Console disponible.** Le serveur a signalé un identifiant de build différent.
- **Impossible de charger cette page.** Une ressource n'a pas pu être chargée. Vérifiez la connexion avant de supposer qu'un nouveau build est disponible.

Une route en échec laisse les éditeurs et terminaux ouverts montés. Enregistrez votre brouillon et vérifiez toute opération en attente avant de choisir **Recharger**. La protection contre les modifications non enregistrées de l'éditeur de fichiers s'applique également lors d'un rechargement explicite. Console n'actualise pas automatiquement la page et ne répète pas une commande.

Depuis la racine des sources Omni, utilisez `pnpm exec xec build-console --out-dir` avec une nouvelle destination pour vérifier, empaqueter et estampiller un candidat. Pour publier depuis un dépôt extrait vérifié, exécutez la commande suivante. Elle recompile et met à jour le répertoire `webapp/dist` de ce dépôt.

```bash
pnpm exec xec build-console
```

Conservez le dépôt extrait vérifié précédent, le verrou et les ressources pour la récupération. Une mise à jour limitée à Console ne redémarre pas le démon, les applications ni les workers d'expérimentation. La mise à jour du code backend reste une [opération de maintenance du démon](./daemon.md#updating-a-source-runtime) distincte.

Console configure le moteur de graphiques utilisé par Prism avec les moteurs de rendu ligne/aire et barres, les légendes, l'interaction au clavier, la barre d'outils, les exports et les annotations. Les autres consommateurs de Prism conservent leur moteur par défaut. Ajoutez les imports de graphiques supplémentaires dans le fichier `src/charts.ts` de Console lors de l'introduction d'un autre type de graphique. Les fragments MUI/Emotion préservent l'ordre d'initialisation des sources ; testez l'application compilée dans un navigateur après toute modification des règles de découpage en fragments, sans vous fier uniquement à un code de sortie réussi du bundler.

La suite de tests de non-régression du mécanisme de publication couvre le remplacement HTML interrompu, les ressources d'onglets déjà ouverts, les conflits d'URL immuables et la rétention bornée. Exécutez-la avec `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Couverture historique dans les diagnostics de nœud {#historical-coverage-in-node-diagnostics}

La lecture de la réplication distingue une file d'attente actuelle saine de la couverture antérieure à l'existence des accusés de réception durables. Développez **Historique avant les accusés · couverture et lacunes** pour consulter chaque plage source auditée, les lignes vérifiées/attendues, les enregistrements existants et restaurés, l'heure de vérification, la précision conservée et l'historique antérieur indisponible. Cette vue s'appuie sur les mêmes preuves que `omnitron node check` ; consultez la [procédure de récupération](./cluster.md#history-before-delivery-receipts).

Lorsqu'une récupération vérifiée comble une lacune connue, le panneau détaillé affiche son explication, son heure de vérification et sa source de preuve distincte. L'audit d'origine reste disponible ; aucun avertissement non résolu n'est effacé par une lecture saine de la file d'attente actuelle.


### Flux de journaux en direct et historique complet {#live-log-tail-and-complete-history}

La carte d'application démarre avec jusqu'à 200 entrées de journal. Avec un curseur, le suivi en direct interroge le serveur toutes les deux secondes avec une fenêtre bornée allant jusqu'à 50 événements correspondants par interrogation et conserve jusqu'à 2 000 lignes dans le navigateur. Une fenêtre saturée est explicitement signalée : un pic d'activité peut dépasser ce que le suivi en direct affiche. Utilisez une plage horaire historique et la pagination pour accéder à l'intégralité des enregistrements conservés en base de données, y compris les événements arrivés tardivement avec des horodatages source antérieurs. Les indicateurs de capture/journalisation et d'acquittement en base de données décrivent le stockage durable indépendamment de cet affichage borné. Un indicateur d'ingestion sain ne signifie pas que toutes les lignes stockées sont actuellement affichées à l'écran.


### Releases et déploiements actuels {#releases-and-current-deployments}

La vue **État du déploiement** sur Releases et les détails des stacks combine l'inventaire existant du projet avec l'historique des déploiements. Elle indique le nombre réel d'applications en cours d'exécution/configurées pour chaque stack ainsi que l'accessibilité des nœuds. Le dernier déploiement enregistré est daté et lié séparément. Le nombre d'artefacts stockés du contrôleur utilise le filtre de projet sélectionné. La compilation d'un artefact ne démarre pas une stack.

**Historique : test** est un libellé historique neutre. **Git : aucune branche distante** décrit une observation du gestionnaire de sources au moment de la compilation, et non un déploiement local. Les processus qui n'attestent pas leur release actuelle affichent **Release actuelle non signalée**. Les lectures en échec et les nœuds inaccessibles restent inconnus. Les actualisations d'inventaire réutilisent le magasin partagé de l'espace de travail ; changer de projet rejette les réponses tardives de l'ancien espace de travail.

Les accusés de lancement vérifiés apparaissent séparément de l'historique des déploiements, avec la couverture par nœud et les raisons concrètes des preuves manquantes ou contradictoires. **Inspecter les fichiers installés** lance une comparaison explicite en lecture seule avec les archives conservées. L'action affiche sa progression et conserve son résultat horodaté séparément de l'identité de lancement : des fichiers installés modifiés, des releases de base ambiguës et des backends de nœuds non pris en charge ne deviennent pas une release en cours d'exécution vérifiée. Les points d'entrée correspondants sont étiquetés comme des vérifications partielles, et non comme une intégrité complète de l'installation.

`omnitron release status <project>` utilise le même modèle de lecture ; ajoutez `--inspect-installed` pour obtenir la même comparaison sur disque à la demande. Consultez [Releases et vérification](./releases.md#understand-what-is-built-and-what-is-running) pour les limites de preuve, le format JSON et les codes de sortie.

## Voir aussi {#see-also}

- [CLI](./cli.md) — la même interface opérateur depuis le terminal
- [Référence des services](./services-reference.md) — chaque RPC consommé par l'application web
- [Architecture](./architecture.md) — la place de l'application web
- [Prism](../frontend/prism/index.md) — fournit le client RPC `@omnitron-dev/prism/netron` utilisé par l'application web, ainsi que certains composants d'interface (la majorité de l'interface repose sur MUI)
- [netron-browser](../frontend/netron/browser.md) — le transport RPC navigateur sous-jacent sur lequel s'appuie le client netron de Prism
