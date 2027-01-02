---
sidebar_position: 11
id: "fr/omnitron/console"
slug: "/fr/docs/omnitron/console"
title: "Console web"
description: "Trouvez la bonne application, interprétez conjointement la disponibilité et les métriques, et comparez une vue Console avec une vérification CLI en lecture seule."
locale: "fr"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Console web {#web-console}

Console vous aide à répondre à deux questions distinctes. **Le processus est-il en ligne ?**
Vérifiez son instance et sa génération. **Peut-il servir du trafic ?** Examinez les
contrôles de disponibilité de l'application et leur observation la plus récente.

Sur une installation que vous exploitez, exécutez d'abord `omnitron webapp status`. Lorsque
Console est en cours d'exécution, ouvrez l'URL indiquée dans ce rapport et connectez-vous. Le raccourci
`omnitron webapp open` peut également démarrer une instance temporaire de Console si elle est arrêtée.
Utilisez la commande status pour une vérification en lecture seule.

Ce guide s'appuie sur la [Console 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp).
Il utilise les mêmes services RPC Netron que la CLI. L'espace de travail sélectionné
et vos permissions déterminent les données et les actions disponibles.

## Lire un avertissement {#read-a-warning}

Les captures d'écran utilisent des données d'exemple issues d'une version préliminaire de Console.
Comparez la pile, la disponibilité et les métriques. Sélectionnez une image pour l'ouvrir en taille réelle.

<ConsoleGuide hydrate="visible" locale="fr" />

1. Dans **Sample → staging → Overview**, comparez **Process** et **Health**
   pour `search`. Les sept applications sont en ligne. L'une d'elles signale un avertissement.
2. Ouvrez **search → Overview**. Quatre contrôles sur cinq réussissent. La file d'indexation
   indique 42 documents en attente, dont le plus ancien a été mis en file il y a 35 secondes.
3. Ouvrez **Metrics**. Trois requêtes ont renvoyé un code 5xx depuis le démarrage
   du processus. La tuile de latence couvre 60 secondes et les graphiques affichent cinq
   minutes. Ce total seul ne permet pas de dater les erreurs.
4. Utilisez **View logs** dans la vue d'ensemble de l'application pour inspecter l'intervalle
   autour de l'avertissement. Vérifiez si la file se vide
   avant d'envisager un redémarrage. Le compteur seul ne permet pas de savoir
   si l'indexation est bloquée.

Pour obtenir une seconde vue de la même pile, utilisez le
[générateur de commandes en lecture seule](./cli.md#inspect-one-stack) avec le projet
`sample` et la pile `staging`. Si l'un des deux noms diffère de votre cible actuelle,
changez d'abord d'espace de travail.

### Quel lancement suis-je en train de consulter ? {#which-launch}

Dans la carte d'application locale, consultez **Runtime → Generation** parallèlement au
descripteur du contrôleur et à l'ID de processus. Une application peut conserver son nom d'un
redémarrage à l'autre. Vérifiez ces trois panneaux avant de tirer une conclusion.

| Panneau | Ce que couvre la mesure | Marche à suivre |
| --- | --- | --- |
| **Overview** | L'état du processus et la disponibilité sont distincts. Un rapport issu d'une autre génération ne permet pas de vérifier ce lancement. | Lisez d'abord les avertissements et les échecs. Si le rapport a expiré ou si l'actualisation a échoué, vérifiez l'horodatage avant de vous fier aux résultats précédents. |
| **Logs** | Le flux suit le descripteur local de l'application. Il peut s'étendre sur plusieurs lancements. | Comparez les heures avec celle du lancement. Utilisez **Pause** pour lire une fenêtre stable et **Refresh logs** pour récupérer les journaux en une fois. |
| **Metrics** | L'agrégat correspond au descripteur local. L'historique CPU et mémoire nécessite une permission distincte. | Choisissez **History**, puis **Data** pour afficher la dernière valeur, la moyenne et le pic. Un tiret signifie qu'aucun échantillon actuel n'est disponible. Un zéro signifie un zéro mesuré. |

**View logs** déplace le focus vers l'onglet Logs. Ajoutez l'URL de l'application aux favoris
avec `?tab=logs` ou `?tab=metrics`. Le texte de recherche n'est pas conservé dans l'URL.
Changer de panneau interrompt les lectures en arrière-plan du panneau précédent.

## Portée de l'espace de travail et de la pile {#workspace-and-stack-scope}

**Omnitron** affiche le contrôleur et ses processus locaux. **Projects** ouvre le registre. Choisissez un projet pour travailler avec ses piles, ses applications et ses déploiements. Des pages telles que **Logs** et **Topology** sont disponibles dans les deux espaces de travail et affichent l'inventaire correspondant.

Par exemple, supposons que les projets `reports` et `billing` exécutent tous deux une application nommée `api` dans une pile `dev`. Depuis l'**Overview** système, ouvrez la ligne `reports/dev/api`. La destination est `/projects/reports/apps/dev/api`. L'en-tête identifie le projet et **Applications** est actif dans la barre latérale. Avec un accès à l'inventaire, le fil d'Ariane parent ouvre la liste des applications. Un lien partagé, un nouvel onglet et un rechargement identifient tous la même application. Le bouton Précédent du navigateur vous ramène à l'espace de travail d'origine.

Choisissez **All stacks** pour afficher l'inventaire complet d'un projet. Choisissez une pile pour filtrer les listes, par exemple `/projects/reports/apps?stack=dev`. Les détails d'une pile possèdent leur propre adresse, comme `/projects/reports/stacks/dev`. Une version appartient à son projet de compilation et peut recevoir des observations provenant de plusieurs piles. Sélectionner une pile restreint ces observations et définit la cible de déploiement initiale.

Le badge d'espace de travail compte les piles du projet. Le pied de page résume la portée actuelle. Sur les écrans étroits, l'en-tête n'affiche que le nom de la pile. Ouvrez le sélecteur pour lire un nom long en entier.

## Placement cohérent des actions {#consistent-action-placement}

Les contrôles horizontaux de carte et de ligne placent la suppression au bord de début, avec un espacement
supplémentaire avant les commandes courantes. Les pieds de carte regroupent ces commandes courantes
au bord de fin, et les groupes passent à la ligne sur les écrans étroits. Les contrôles composés uniquement d'icônes
identifient leur action et leur ressource pour les technologies d'assistance.

Les menus de débordement utilisent le composant partagé `RowActions` : les commandes courantes d'abord,
les commandes destructrices en dernier derrière un séparateur. La navigation au clavier suit cet
ordre et la touche Échap ramène le focus au déclencheur. Les boîtes de dialogue de confirmation placent Annuler
avant la confirmation destructrice explicite. Réorganiser les contrôles ne supprime jamais
les vérifications de rôle, les restrictions de propriété, les états désactivés ni les étapes de confirmation.

## Un modèle clavier unique {#one-keyboard-model}

Console utilise trois niveaux de focus : **Console → région de l'espace de travail → contrôle**.
L'anneau de focus visible signale le contrôle actif ; la sélection de fichiers est indépendante
du curseur. La palette de commandes utilise la même navigation autorisée que la barre latérale.
Les commandes clavier invoquent les actions existantes et préservent les vérifications de permissions,
les boîtes de dialogue de confirmation et les états désactivés.

| Portée | Touches | Action |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Rechercher une page ou une commande disponible |
| Console | Ctrl/Cmd+/ | Ouvrir le guide clavier |
| Régions | F6 / Shift+F6 | Avancer / reculer entre la navigation, les outils, les tableaux et les espaces de travail |
| Vue actuelle | `/`, R | Mettre le focus sur la recherche disponible ; actualiser la vue actuelle |
| Contrôles | Tab / Shift+Tab | Se déplacer entre les contrôles ; les flèches pilotent les onglets et les menus |
| Tableaux | Haut/Bas, Début/Fin, Page préc./suiv. | Parcourir les lignes ; Entrée ouvre, Espace sélectionne, Échap revient à la fenêtre d'affichage |
| Liste de fichiers | Tab / Shift+Tab | Entrer dans un panneau au niveau de sa liste de fichiers ; basculer entre A et B, y compris sur les écrans étroits |
| Fichiers | Échap | Basculer entre la liste de fichiers et ses contrôles |
| Liste de fichiers | Shift+Haut/Bas, Espace, Ctrl/Cmd+A | Étendre la sélection, basculer un fichier, sélectionner les entrées chargées |
| Fichiers | Entrée, Gauche/Droite, Alt+Gauche/Droite | Ouvrir, répertoire parent/sélectionné, historique des répertoires |
| Fichiers | Ctrl/Cmd+L | Modifier le chemin actuel |
| Fichiers | F2, F4, F5, Suppr | Renommer, ouvrir/modifier, copier vers l'autre panneau, déplacer vers la corbeille |
| Journaux | Début | Aller aux derniers journaux affichés |
| Topologie | 0, 1 | Ajuster le graphe à la vue, rétablir une échelle lisible |

En entrant dans un panneau de fichiers par Tab depuis la barre latérale, F6 ou un focus programmatique,
le curseur arrive sur sa liste de fichiers, exactement comme lorsqu'on sélectionne une ligne au pointeur. Tab bascule ensuite entre A et B.
Échap permet d'entrer dans les outils du panneau, où la navigation ordinaire par Tab est disponible ; Échap
revient à la liste. Cliquer sur un champ de saisie ou un sélecteur préserve intentionnellement son
comportement natif. F6 déplace le focus entre les régions de l'espace de travail, à l'exclusion des fils d'Ariane imbriqués.
Il permet également de quitter la saisie SSH ; dans une boîte de dialogue d'éditeur, il fait défiler les onglets, les outils
et le document de cette boîte de dialogue, jamais les contrôles en arrière-plan. Leurs autres raccourcis et la saisie de texte restent propres à cette surface ;
Console n'intercepte pas les commandes saisies, la composition de texte ni les événements clavier déjà traités.
Les boîtes de dialogue suspendent les commandes en arrière-plan. Un espace de travail Fichiers ou SSH conservé et masqué
ne peut pas exécuter les raccourcis d'une autre page.

La palette de commandes utilise `CommandPalette` de Prism ; le comportement partagé des tableaux et de la recherche
provient de `TableViewport` et `SearchInput` de Prism. Les nouvelles sections de Console doivent utiliser
ces primitives ainsi que `data-keyboard-region` pour les régions significatives. Les boutons de recherche ou d'actualisation existants
peuvent exposer `data-console-command` ; les espaces de travail spécialisés
enregistrent des actions contextuelles avec `useConsoleActions`, activées uniquement lorsqu'elles sont visibles.
Évitez d'installer un autre écouteur keydown global. Gardez le rappel de chaque commande
partagé avec son contrôle au pointeur, et revérifiez les permissions à la frontière RPC.

## Preuves de dépendance dans la topologie {#dependency-evidence-in-topology}

La topologie combine l'état mesuré des processus/conteneurs avec les relations configurées.
`OmnitronProject.getTopology` utilise les mêmes définitions d'applications, le même résolveur d'infrastructure,
la même priorité d'environnement et les mêmes références de coffre de pile que le générateur de lancement.
Les diagnostics en lecture seule exploitent les métadonnées d'amorçage capturées et les fichiers de configuration ;
ils n'importent jamais les amorçages d'application et ne compilent jamais le code source des applications. Les métadonnées
sont préservées lors des transferts entre backends. Lorsqu'aucune déclaration capturée n'est disponible,
les dépendances de fichiers/d'environnement restent affichées et la couverture est marquée comme incomplète.
Elle extrait les points de terminaison de base de données, Redis, S3 et des services déclarés ainsi que `dependsOn`.
Aucune configuration de graphe séparée n'est requise. Les services partagés reçoivent des liens depuis
chaque consommateur ; les points de terminaison externes forment des nœuds distincts avec l'état **configured / unknown**
tant qu'il n'existe aucune preuve d'exécution indépendante.
Un point de terminaison en boucle locale peut correspondre à un conteneur partagé dans un autre projet sur le
même démon lorsque son service et son port publié identifient exactement un fournisseur.
Les adresses de boucle locale distantes restent sur leur nœud physique ; les correspondances ambiguës restent
des points de terminaison configurés. La vue système limite les avertissements de couverture propres aux applications
à celles qu'elle affiche, tandis que les vues de projet conservent la couverture de leur pile.

Sélectionnez un nœud et ouvrez **Connections** pour inspecter les fournisseurs, les consommateurs et les
clés de configuration établissant chaque relation. Les flèches pointent du consommateur vers le
fournisseur ; les liens de propriété indiquent **Provisioned for**. Les liens de dépendance en pointillés décrivent
la configuration, et non le trafic mesuré. Les informations utilisateur, les chemins d'URL, les paramètres de requête, les hachages
et les identifiants n'entrent jamais dans cette réponse de topologie. Des définitions manquantes ou
une prise en charge backend indisponible produisent un message de données incomplètes plutôt qu'un
graphe vide d'apparence complète.

L'espace de travail système combine les applications et les conteneurs de ce démon avec les observations
de piles distantes entre projets ; un espace de travail de projet restreint cet inventaire. Il ne s'agit pas d'une trace de paquets : les
connexions arbitraires créées uniquement dans le code de l'application ne sont pas déduites, et la configuration
actuelle peut différer de celle d'un processus qui n'a pas encore été redémarré. Un conteneur vert
confirme l'état de santé qu'il signale, et non la connexion de chaque consommateur à celui-ci.

La CLI renvoie les mêmes preuves :

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Les couloirs consommateur/fournisseur laissent de la place aux liens et se réorganisent sur une seule colonne sur les écrans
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
| Composants UI | `@mui/material` (Emotion), avec certains composants issus de `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sur HTTP + WebSocket |
| Graphiques | `Chart` / `useChart` de Prism (ApexCharts chargé à la demande) |
| Graphes | `@xyflow/react` v13 (topologie, graphes de dépendances) |
| État | Stores `zustand` dans `src/stores/` |
| Découpage de code | `React.lazy()` par page ; xterm se charge avec SSH ; les composants Prism utilisent des sous-chemins explicites |

## Organisation du système de fichiers {#filesystem-layout}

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
  - `pages/` — sections Console chargées à la demande
  - `components/` — blocs de construction UI partagés
  - `hooks/` — hooks React personnalisés
  - `netron/` — client Netron et liaisons typées aux services du démon
  - `auth/` — session, permissions effectives et accès aux pages
  - `stores/` — stores d'état zustand
  - `assets/` — icônes
  - `utils/`
  - `stubs/` — bouchons fs/path pour les modules natifs Node importés par Prism
:::

## Carte des routes {#route-map}

La barre latérale et la palette de commandes utilisent les mêmes destinations, permissions et cinq groupes de tâches (**Espace de travail**, **Livraison**, **Observabilité**, **Infrastructure** et **Administration**). L'en-tête propose un bouton libellé **Commandes** (`Ctrl/Cmd+K`) ainsi qu'un menu **Compte** affichant votre nom d'utilisateur et votre rôle, des choix explicites de thème (**Clair**, **Sombre**, **Utiliser le thème du système**), **Raccourcis clavier** et **Se déconnecter**. Le démon vérifie chaque lecture ou action lorsque Console l'appelle. Après la connexion, ouvrez une ressource par son espace de travail et son nom public. Les adresses invalides ou non autorisées affichent un avis d'indisponibilité avec un lien direct vers la première page d'accueil accessible sans rejouer les requêtes refusées ; les favoris enregistrés valident les permissions et les stacks existantes avant la navigation.

| Emplacement | Sections | Exemples d'URL |
| --- | --- | --- |
| Système | Projets, Nœuds, Sauvegardes, Espace de travail SSH, Fichiers, Traces, Alertes, Accès, Audit, Système, Paramètres et Récupération du propriétaire | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projet | Applications et Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Les deux | Vue d'ensemble, Agent Studio, Flux, Releases, Déploiements, Pipelines, Journaux, Métriques, Topologie, Conteneurs et Constructeur de tableau de bord | `/` et `/projects/reports`, `/flows` et `/projects/reports/flows`, `/metrics` et `/projects/reports/metrics?stack=dev` |

Une application de projet locale s'ouvre dans la section **Applications** de son projet. Un déploiement distant ouvre la stack qui le signale. Un processus autonome appartient au contrôleur et peut être inspecté depuis la **Vue d'ensemble** système. La permission d'un compte d'inspecter un processus et sa permission de le démarrer ou de l'arrêter sont vérifiées séparément.

## Page par page {#page-by-page}

### Vue d'ensemble {#dashboard}

Choisissez un projet et une stack pour afficher ses applications, y compris celles observées sur un nœud distant. Dans l'espace de travail système, l'inventaire couvre les processus de ce démon, regroupés par projet enregistré dans des lignes repliables **Par projet** (indiquant le nombre d'incidents et le total en ligne par projet, avec un groupe distinct **Processus non assignés**) ainsi qu'un sélecteur **Liste** permettant de comparer chaque application côte à côte selon son utilisation des ressources. Le retour depuis une page de détails d'application restaure l'espace de travail, la ligne, la recherche et les filtres, le mode d'affichage et les groupes repliés.
Le résumé comptabilise les applications en ligne et les stacks en cours d'exécution, et totalise l'utilisation du CPU ainsi que la mémoire résidente signalées pour la sélection.

Lisez **Processus** et **Santé** conjointement. Une application peut être en ligne alors que sa sonde de santé échoue. **Santé inconnue** signifie que le contrôleur ne dispose d'aucune observation. Les pannes confirmées et les applications dégradées apparaissent en premier. Utilisez le champ de recherche d'applications (**Filtrer les applications**, Échap efface le champ tout en conservant le focus) conjointement avec **Attention requise** pour affiner le tableau. Les applications arrêtées masquent les valeurs fictives nulles de CPU, de mémoire, de temps de disponibilité et de redémarrages ; **Répartition des ressources** ne couvre que les applications en ligne. Si l'URL sélectionne une stack qui n'existe plus dans le projet, la Vue d'ensemble affiche un avertissement accompagné de **Voir toutes les stacks**. **Métriques** est également accessible directement depuis l'espace de travail système. Avec les droits appropriés, un nom local ouvre cette application et un nom distant ouvre la stack qui l'a signalée.

Dépliez **Répartition des ressources** pour comparer les six mesures de CPU ou de mémoire les plus élevées de la sélection. Depuis Console 0.4.13, le titre et le chevron partagent un même contrôle. Les utilisateurs au clavier peuvent le cibler avec Tab et l'actionner avec Entrée ou Espace. L'échelle s'adapte à la mesure la plus élevée. L'utilisation du CPU peut dépasser 100 % lorsque plusieurs cœurs sont sollicités. Un échec d'actualisation identifie la source et conserve les dernières mesures disponibles. Avant la première lecture réussie de l'inventaire, Console affiche l'erreur et propose **Réessayer**. L'interrogation périodique se met en pause dans un onglet masqué.

### Liste et détails des applications {#apps-list--detail}

Ouvrez **Applications** dans un projet. Chaque ligne identifie un déploiement ainsi que sa stack, l'état du processus, la santé observée, les instances, le PID, le temps de disponibilité, le CPU et la mémoire. Recherchez par nom d'application ou de stack, ou filtrez par état de processus. La suppression de ces filtres restaure l'inventaire dans la stack sélectionnée.

Pour une application locale, **Vue d'ensemble** affiche ses mesures de processus, les pools de processus déclarés, l'état de compilation en mode watch (**Watch désactivé**, **Watch non confirmé**, tentative de compilation par rapport à la génération acceptée, et **Dernière mise à jour échouée observée ici** après récupération) ainsi que les contrôles de santé. **Journaux** affiche ses entrées de journal et les filtres de niveau, s'ouvrant directement pour l'environnement d'exécution sélectionné et conservant vos filtres de liste précédents à votre retour. **Métriques** charge son historique à l'ouverture. Les opérateurs disposant des permissions correspondantes peuvent démarrer une application arrêtée, redémarrer ou arrêter une application en cours d'exécution, ou actualiser les observations. Une protection partagée contre les commandes en attente au sein de l'onglet couvre **Applications**, les détails de l'application et **Topologie** (maintenant un verrou en cours par handle afin que des clics simultanés sur un même processus ne puissent pas dupliquer les commandes, et exigeant une nouvelle génération de lancement — et non un simple changement de PID — pour confirmer **Redémarrer**) ; les erreurs restent limitées à ce projet, cette stack et ce handle. Si une commande expire ou perd son acquittement RPC, Console recommande de vérifier le processus avant de réessayer et actualise l'inventaire plutôt que de signaler un échec comme une certitude. Les actions de cycle de vie distantes relèvent de la stack cible.

### Stacks {#stacks}

**Stacks** affiche des cartes pour la portée actuelle, indiquant le statut d'exécution, les applications en ligne et configurées, ainsi que le nombre de nœuds.

Ouvrez une stack pour inspecter son exécution. Le résumé indique l'état de préparation, la couverture (y compris `X/Y nodes observed` lorsque l'inventaire des applications est partiel), la santé de la réplication (signalant `Check replication on N node(s)` lorsqu'un nœud rapporte un niveau de gravité ou une dernière erreur même avec une file d'attente à jour) ainsi que toute défaillance observée ou tout problème de préservation (`Not ready`). **Exécution** répertorie les applications et l'infrastructure avec un bouton **Détails des processus** qui maintient les colonnes de PID, de temps de disponibilité et d'instance unique repliées jusqu'à ce qu'elles soient demandées. **Releases et historique** charge paresseusement les preuves de lancement et les résultats enregistrés à l'ouverture, et n'interroge l'état de la release que lorsqu'elle est active. **Configuration** affiche la déclaration et la politique d'infrastructure. Pour un opérateur autorisé à effectuer une modification, cet onglet s'intitule **Configuration et actions**. Le démarrage, le déploiement et l'arrêt suivent les circuits normaux d'examen et d'autorisation.

Une stack disposant d'un arrêt signé confirmé propose **Reprendre les applications installées** aux opérateurs. La page de détails présente le reçu de chaque cible, les applications confirmées et le motif de l'échec. Après une récupération partielle ou avec un reçu hérité, **Examiner un nouvel arrêt…** ouvre l'inventaire pour un nouvel examen. Voir [Reprendre les applications installées](./projects.md#resume-installed-applications).

**Diagnostiquer**, sur une carte de stack ou sa page de détails, ouvre un rapport de préparation à la demande. Cette action est distincte du démarrage : elle ne provisionne jamais de services, ne démarre pas d'applications, n'exécute pas de commandes de santé de conteneur et n'applique pas de migrations. L'indicateur de progression apparaît immédiatement ; les résultats comportent une heure d'observation, des motifs individuels et les prochaines actions. **Attention requise** masque les vérifications validées. Un échec d'actualisation conserve le rapport précédent et le marque comme obsolète.

Le rapport distingue **Vérifié**, **Modification planifiée**, **Bloqué** et **Non vérifié**. Un conteneur PostgreSQL absent peut constituer une création planifiée ; un nom détenu par une autre stack ou un port occupé constitue un blocage. Les images manquantes nécessitent un téléchargement (pull) ; les volumes nommés manquants démarreront vides. Les montages bind manquants bloquent le démarrage au lieu d'être traités comme un répertoire de configuration vide utilisable.

Le diagnostic en lecture seule utilise les déclarations d'amorçage enregistrées et la configuration statique actuelle de l'application. Les déclarations manquantes ou modifiées restent non vérifiées. Les administrateurs peuvent utiliser **Actualiser les déclarations…**, qui importe explicitement du code de projet approuvé dans des processus isolés, puis répéter le diagnostic. Il s'agit d'une permission indépendante de celle permettant de consulter le rapport.

La première implémentation vérifie les prérequis Docker locaux. Pour les stacks distantes, elle valide la configuration et le placement mais laisse explicitement les prérequis de l'hôte cible non vérifiés ; elle n'utilise jamais le Docker de ce poste de travail comme preuve pour un nœud distant. Utilisez les diagnostics des nœuds et `omnitron infra inspect project/stack` pour obtenir les preuves complémentaires RPC et de services hôtes. Les identifiants de base de données, le schéma, les migrations et la réussite du démarrage de l'application restent hors du périmètre de ce contrôle.

Les ratios de stacks et d'applications signifient respectivement **en cours d'exécution / configurées** et **en ligne / déploiements configurés**. Un projet comportant une stack distante en cours d'exécution et une stack locale arrêtée affiche `1/2 stacks`, et six applications déclarées dans les deux stacks affichent `6/12 apps`. La sélection de la seule stack locale donne `0/1` et `0/6`. Le pied de page et le tableau de bord lisent les stacks et les applications à partir de la même réponse d'inventaire ; les réponses tardives ne peuvent pas remplacer les compteurs d'un autre espace de travail. Les observations échouées conservent leurs décomptes avec un marqueur d'obsolescence. Le menu d'espace de travail affiche les totaux de stacks configurées pour les projets inactifs plutôt que de présenter un état non observé comme actif en direct.

La carte de release d'une stack locale libelle son choix durable **Release pour le prochain démarrage**. Ouvrez **Déployer une release…** pour vérifier une release. **Préparer la release** vérifie ses fichiers avant une fenêtre de maintenance. Si les déclarations de la candidate sont manquantes ou obsolètes, un administrateur peut choisir **Mettre à jour les déclarations…** pour cette release et cette stack. La boîte de dialogue vérifie de nouveau l'admission après la capture. **Inspecter la stack** ouvre la cible lorsque ses processus actuels doivent s'arrêter.
Après un arrêt confirmé, **Déployer** démarre le code sélectionné. Pour éviter les démarrages en double ou les nouvelles tentatives accidentelles pendant qu'un démarrage est en cours, la boîte de dialogue de déploiement de release combine une référence d'envoi synchrone avec un marqueur `sessionStorage` par onglet et par opérateur (`omnitron.submitted.*`), et affiche un chronomètre en direct (`role="timer"` avec `aria-live="off"`, annonçant les étapes incertaines via `aria-valuetext`). Lorsqu'un démarrage renvoie `outcome.state === 'unconfirmed'`, la boîte de dialogue enregistre une `DeploymentObservation` liée aux 64 caractères hexadécimaux `review.digest`, à `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` et `manifestSha256`, interroge l'état de la stack toutes les 5 secondes et propose **Vérifier l'état du lancement** pour contrôler la stack en cours d'exécution sans renvoyer de démarrage. Les commits de sonde de récupération post-écriture acceptent les OID Git complets en minuscules (SHA-1 de 40 caractères ou SHA-256 de 64 caractères), et le **Filtre de stack** de l'en-tête ainsi que les champs de récupération utilisent des hauteurs et espacements mis à l'échelle en `rem` afin que les libellés ne soient pas tronqués à 200 % de la taille du texte du navigateur. **Utiliser l'arborescence de travail…** apparaît sur les stacks locales arrêtées qui autorisent les lancements depuis les sources. Cette action démarre la stack depuis son répertoire enregistré et modifie le choix pour les redémarrages futurs.

Dans **Examiner l'arrêt…**, activez **Conserver l'infrastructure** pour n'arrêter que les applications. La confirmation devient **Arrêter les applications**, et l'inventaire libelle les ressources conservées **Conteneurs conservés**. Lorsque l'option est désactivée, **Arrêter la stack** supprime les **Conteneurs à supprimer** répertoriés après l'arrêt des applications. Changer de mode annule l'examen précédent et obtient un nouveau condensat (digest) ; la confirmation reste désactivée tant que l'examen de remplacement est en cours de chargement, incomplet ou non pris en charge par le contrôleur. Un lecteur peut inspecter le même inventaire mais ne peut exécuter aucun des deux arrêts. Les conteneurs conservés restent visibles dans les diagnostics d'exécution même lorsque le statut de l'application est **Arrêté**. Aucun des deux modes n'efface la release sélectionnée, et tous deux désactivent la reprise automatique des applications jusqu'à un démarrage explicite.

L'identifiant sélectionné représente l'intention de lancement. La santé actuelle des applications et toute preuve de release provenant du propriétaire décrivent l'exécution réelle. Un enregistrement de transfert ou un identifiant sélectionné ne peuvent à eux seuls établir que chaque processus en cours d'exécution a chargé cette release. Voir [Épingler une stack locale](./releases.md#pin-a-local-stack) pour les limites de la CLI et de la récupération des données.

### Journaux {#logs}

La visionneuse globale inclut les journaux d'applications locaux et répliqués. Sélectionnez un identifiant d'application exact et, éventuellement, un nœud distant enregistré. Par défaut, ce sont les journaux du démon qui s'affichent ; choisir **Toutes les applications** supprime ce filtre d'application.

**Nœuds → Diagnostics → En cours d'exécution sur ce nœud → Journaux** transmet à la fois l'application et le nœud du registre vers `/logs?app=…&node=…`. Cela fonctionne pour les applications dont le projet de production n'est pas enregistré sur la machine locale. Les mêmes diagnostics affichent le verdict de santé de chaque application ainsi que ses vérifications individuelles, indépendamment de l'état de son processus : un processus en ligne peut tout à fait avoir une file d'attente de courrier défaillante.

Les diagnostics rapportent le transport RPC, l'authentification, la fraîcheur du signal de vie (*heartbeat*) et les délais de nouvelle tentative séparément du retard de réplication et des accusés de réception. Les échecs de lecture conservent leur cause au lieu d'apparaître comme une file vide ou un nœud non examiné. Les réparations historiques affichent des compteurs distincts pour les éléments vérifiés et restaurés ; un journal de réconciliation illisible reste signalé comme un avertissement. La même interprétation est disponible via `omnitron node check <id>` ; voir [diagnostics opérationnels](./diagnostics.md#rpc-connection-and-replication).

Les diagnostics séparent le canal de réplication du relais de télémétrie optionnel. Chaque nœud mis à jour expose son observation de relais : un contrôleur peut signaler un agrégateur de base de données local ; un worker signale explicitement **non applicable** et renvoie vers la réplication durable. Un point de terminaison manquant sur un backend plus ancien reste **indisponible**, tout comme les erreurs d'authentification et de connectivité. La CLI et la Console interprètent le même contrat ; une absence de donnée ne devient jamais une mesure saine ou sans perte inventée.

Le mode en direct interroge périodiquement `OmnitronLogs.streamLogs` ; les plages horaires et les pages plus anciennes utilisent `queryLogs`. Tous deux appliquent les mêmes filtres de nœud, d'application, de niveau et d'étiquette. La pagination de l'historique fige les bornes `from` et `to` et relit la ligne limite à chaque page ; si l'historique se décale sous le curseur, la Console vous invite à actualiser plutôt que d'omettre ou de dupliquer des entrées. L'effacement des filtres conserve les paramètres d'URL du projet et de la pile sélectionnés. La recherche par application, par nœud et dans les messages reste visible. **Filtres** déploie les étiquettes, les niveaux, les plages horaires et la commande CLI copiable ; son compteur indique les groupes de filtres avancés actifs même lorsque le panneau est replié. Replier ce panneau ne réinitialise pas la requête. Les messages occupent une ligne distincte sur les écrans étroits et se déploient avec Entrée, Espace ou un pointeur, y compris pour les entrées sans métadonnées structurées. Les couleurs du texte et de la gravité suivent le thème clair ou sombre actif.
La recherche correspond au texte littéral des messages dans les enregistrements stockés. Le filtre de niveau correspond exactement à chaque niveau sélectionné dans les vues en direct et historiques. Choisissez `unknown` pour trouver les messages dont la source n'a fourni aucune gravité reconnaissable. Pour effectuer la même sélection sur un nœud distant, utilisez `omnitron logs <app> --node <node> --level unknown`. Un filtre CLI hiérarchique tel que `--level warn` inclut également les gravités supérieures. Déployez une ligne pour inspecter son nœud source, ses métadonnées structurées et — lorsqu'un `traceId` est présent — accéder directement à cette trace distribuée dans **Traces** sans perdre vos filtres de journaux.

Le contrôle de copie fournit `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` pour le périmètre application/nœud sélectionné. Les filtres de recherche, de niveau et de plage horaire ne sont pas inclus dans cette commande de base ; l'option CLI `--grep` est une expression régulière. Utilisez **Effacer les filtres** pour supprimer les filtres de journaux actifs sans perdre l'espace de travail sélectionné.

Les administrateurs dont le rôle inclut `OmnitronTelemetry.previewReset` et `OmnitronTelemetry.resetHistory` voient également **Réinitialiser l'historique** dans **Journaux**. La confirmation utilise `ReviewDialog` de Prism avec une phrase de confirmation saisie au clavier (`RESET LOGS` ou `RESET BOTH`) et propose **Vérifier l'enregistrement d'audit** si la réponse de confirmation est perdue, conformément à [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métriques {#metrics}

**Métriques** utilise des graphiques Prism pour le processeur (CPU) et la mémoire résidente, avec des fenêtres de 5 minutes, 15 minutes et 1 heure. Les intervalles correspondent respectivement à des moyennes sur 10 secondes, 30 secondes et 1 minute. Les étiquettes temporelles utilisent le fuseau horaire local du navigateur ; les valeurs en octets utilisent les unités binaires (KiB, MiB, GiB). L'utilisation CPU n'est pas plafonnée à 100 %.

Dans l'espace de travail système, les cartes résument les processus du contrôleur. Dans un projet, elles dénombrent les applications des piles sélectionnées, en utilisant le même inventaire que **Applications**. Les historiques conservent l'identité de la métrique, de l'application et du nœud émetteur. Les alias de piles distantes sont résolus à partir des déploiements de piles et du registre des nœuds ; un nom d'application identique sur une autre machine n'est pas inclus. Les totaux par application sont affichés par défaut ; les lignes de processus enfants sont facultatives et ne doivent pas être ajoutées aux totaux parents.

- Sélectionnez une puce de série avec le pointeur ou le clavier pour la masquer ou l'afficher, et comparez directement les sources CPU et mémoire étiquetées (y compris avec des lectures compactes accessibles sur les écrans mobiles).
- **Données** ouvre un tableau défilable au clavier affichant la dernière valeur, la moyenne, le pic, le nombre d'échantillons et l'heure du dernier échantillon. La moyenne et le pic décrivent les intervalles retournés, et non les extrema bruts au niveau des événements.
- Les intervalles manquants interrompent la courbe. Une fenêtre vide et une requête en échec ont des états distincts ; les actualisations échouées conservent le graphique précédent avec un avertissement visible. Les diagnostics de stockage séparent également la limitation intentionnelle d'archivage sous pression disque (`sampledOut`, affichée dans les détails d'état sans avertissement) des pertes par débordement de tampon (`droppedSamples`).
- **En direct** contrôle l'interrogation toutes les 10 secondes. L'actualisation manuelle reste disponible. Changer de périmètre ou de fenêtre charge cette sélection une fois, même lorsque le mode En direct est en pause.
- L'ingestion des journaux s'applique explicitement à l'ensemble du démon. Le panneau optionnel **Stockage des journaux** affiche les compteurs cumulés pour tous les projets, indépendamment de la fenêtre temporelle sélectionnée. L'analyse du stockage ne s'exécute que lorsque le panneau est déployé, au maximum une fois par minute automatiquement.
- Les administrateurs disposant de `OmnitronTelemetry.previewReset` et `OmnitronTelemetry.resetHistory` peuvent ouvrir **Réinitialiser l'historique** depuis **Métriques** pour prévisualiser et tronquer l'historique des métriques du contrôleur (`RESET METRICS` ou `RESET BOTH` dans `ReviewDialog`), avec **Vérifier l'enregistrement d'audit** disponible si la réponse est inconnue.

Utilisez le [Générateur de tableaux de bord](#dashboard-builder) dans l'un ou l'autre espace de travail pour composer des panneaux. **Métriques** et **Générateur de tableaux de bord** partagent un même lecteur d'historique ; ainsi, modifier la plage horaire ne recharge pas l'inventaire des processus, les compteurs de journaux ni l'état du stockage.

### Topologie {#topology}

L'action **Espace de travail** ouvre l'[éditeur de cibles](./topology.md) : brouillons versionnés, validation du placement, panneau **Capacité de réplicas** (avec **Ajouter des réplicas au brouillon** lorsque le champ `capacity` de la pile est déclaré), preuves de connexion et validation après revue. Les cibles acceptées sont distinctes de la configuration de déploiement et de redémarrage ; les migrations à l'exécution ne sont pas exécutées par l'éditeur.

`/topology` est un diagramme de déploiement construit à partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` et `OmnitronInfra.listContainers`. Il affiche les machines, les applications, les services provisionnés et la passerelle de la pile sélectionnée. Les arêtes représentent la propriété ou les dépendances de services déclarées, et non le trafic réseau observé. Une lecture incomplète est explicitement étiquetée.

Le graphe s'ouvre à une échelle lisible (100 % lorsqu'une carte tient dans l'écran), plutôt que de réduire chaque déploiement pour tout faire tenir dans la fenêtre. Les cartes compactes Prism affichent un nom, un état et des mesures clés ; les listes de processus, identifiants d'images et configurations complètes restent dans l'inspecteur. Les graphes de dépendances utilisent des couloirs consommateur/fournisseur avec une gouttière de routage bien dégagée ; sur les écrans étroits, ils passent sur une seule colonne. Les graphes sans preuve de dépendance utilisent une grille compacte. L'inspecteur Connexions explique la preuve associée à chaque lien.

La barre d'outils propose la recherche de nœuds, les vues graphe et liste, le zoom, le verrouillage du placement, le plein écran et l'actualisation. **Ajuster le graphe** affiche tous les nœuds. Cliquez sur le pourcentage pour revenir à une échelle lisible. Faites glisser le canevas pour effectuer un panoramique, pincez pour zoomer ou maintenez Ctrl/Commande tout en faisant défiler pour zoomer. Lorsque le canevas a le focus, les touches fléchées déplacent la vue, `+` et `-` zooment, `0` ajuste le graphe et `1` rétablit une vue lisible. La minicarte comporte une marge intérieure autour de sa zone d'affichage et apparaît lorsque le canevas dispose de suffisamment d'espace, y compris lorsqu'un inspecteur est ouvert.

Faites glisser une carte pour la repositionner. Une carte ayant le focus se déplace avec les touches fléchées. Maintenez Maj enfoncée pour la déplacer plus loin. **Verrouiller les positions des nœuds** empêche tout déplacement accidentel. Les emplacements persistent entre les actualisations périodiques et les rechargements dans ce navigateur pour le projet et la pile sélectionnés. **Réorganiser les nœuds** efface ces emplacements et rétablit la disposition réactive. Rechercher ou sélectionner un nœud le place dans le champ de vision à une échelle lisible. Déplacer une carte ne modifie que sa position sur la carte.

Les liens déclarés utilisent des ports distincts et contournent les cartes intermédiaires. Les dépendances partagées empruntent des tracés séparés. Les connexions entre cartes d'une même colonne utilisent l'espace libre à côté d'elles. Les canevas larges placent les groupes de déploiement côte à côte. Les écrans étroits présentent une seule colonne. Sélectionnez un nœud pour mettre en évidence ses liens immédiats ou choisissez **Isoler les liens** pour les filtrer. Ouvrez **Connexions** pour consulter les preuves enregistrées. Si une carte bloque un tracé, sa relation reste accessible dans cette liste.

La sélection d'un nœud ouvre un inspecteur à côté du graphe sur les fenêtres larges et un volet modal sur les fenêtres étroites. Les onglets Prism proposent les vues disponibles : vue d'ensemble, connexions, configuration, métriques et journaux. L'historique CPU/mémoire des applications locales provient du service de métriques, et non d'échantillons inventés à l'ouverture du tiroir. Les mesures sont mises à jour lors de l'interrogation périodique ; changer de périmètre efface l'ancienne sélection. Une capacité d'hôte inconnue n'est pas affichée sous forme de jauge. Les contrôles locaux du cycle de vie respectent les autorisations de la Console ; les applications distantes restent gérées via leur pile propriétaire.

### Conteneurs {#containers}

`/containers` dans l'espace de travail Omnitron affiche l'inventaire Docker de ce contrôleur, y compris les conteneurs du plan de contrôle et les conteneurs non affectés. Dans un projet, **Toutes les piles** affiche les conteneurs locaux appartenant à ce projet et renvoie vers ses piles distantes. La sélection d'une pile locale restreint le tableau à ses étiquettes de propriété enregistrées. **Total local** compte les lignes dans ce périmètre.

La sélection d'une pile distante ou en cluster affiche l'infrastructure en lecture seule regroupée par nœud, avec les mêmes observations que la page de détail de la pile. Chaque ligne disponible indique le service et le conteneur, avec ses ports signalés, son cycle de vie, son état de santé et sa configuration initiale. Un nœud peut signaler un inventaire vide. Un inventaire indisponible indique sa couverture et toute raison signalée. Déployez **Services configurés** pour inspecter les déclarations dont l'état d'exécution n'a pas encore été observé.

L'accès direct charge les emplacements de piles manquants via le store de projet partagé. Les emplacements inconnus affichent un état de chargement ; les lectures en échec expliquent l'erreur et proposent de réessayer. La page ne considère jamais des métadonnées de pile indisponibles comme la preuve qu'aucune pile distante n'existe. La barre d'état gère l'actualisation continue, et les lecteurs concurrents partagent une seule requête.

L'inventaire affiche l'état observé, l'image, la santé, les ports publiés et le périmètre. **Non signalé** ne prouve pas la bonne santé, et **Non prêt** inspecte la dernière sonde native du conteneur (`probeIssue`) indépendamment de la santé agrégée de Docker. Ouvrez **Vérifier l'espace** pour inspecter les marges des volumes de l'hôte, les limites d'écriture MinIO (avec des garde-fous contre les instantanés expirés afin que des estimations obsolètes ne puissent pas être réutilisées) et les réservations de lots de stockage actives ou en pause. Inspectez les journaux directement depuis une ligne. Le démarrage, l'arrêt, la suppression et le chargement des journaux lient chaque mutation à l'identifiant Docker exact du conteneur examiné (`expectedContainerId`), affichent la progression sur le conteneur concerné, réconcilient les réponses non confirmées au fil des actualisations et empêchent les actions concurrentes en double afin qu'un clic obsolète ne puisse pas agir sur un conteneur recréé. Après une requête de cycle de vie, la Console actualise l'inventaire observé avant d'autoriser une autre action. Un délai dépassé ou un RPC déconnecté signifie que l'accusé de réception est indisponible : l'opération a peut-être déjà abouti. La Console affiche cette incertitude et ne rejoue jamais la mutation automatiquement. Si l'actualisation échoue également, le tableau conserve le dernier inventaire avec une erreur de lecture distincte ; inspectez l'état actuel avant de réessayer. Les autres échecs conservent leur raison signalée. Les actions de cycle de vie restent soumises aux rôles et à la propriété. Un indicateur **Lecture seule** explique les restrictions de cluster ou de plateforme ; donnez-lui le focus pour consulter le motif.

### Déploiements {#deployments}

Ouvrez **Déploiements** dans l'espace de travail système pour voir les transferts et les démarrages enregistrés entre les projets. Choisissez un projet ou une stack pour affiner le tableau. Une stack enregistrée ayant un propriétaire connu renvoie vers la stack de ce projet. Ouvrez **Stacks** pour inspecter son état actuel, **Versions** pour sélectionner un build ou **Audit** pour consulter l'historique complet des événements.

Le tableau par défaut affiche le dernier démarrage enregistré par stack, y compris sa
source, son acteur et sa version lorsqu'ils sont enregistrés. Il ne prouve pas ce qui est en cours d'exécution actuellement.
Le tableau distinct des anciennes applications conserve les enregistrements antérieurs, dont les étiquettes de version
demandées et les statuts de réussite n'établissaient pas un déploiement d'artefact. Son ancien
chemin de mutation est désactivé dans le RPC comme dans Console ; utilisez le flux
version/stack pour déployer ou revenir à une version précédente.

Les observations de transfert suivent le projet et la stack sélectionnés, y compris les
configurations importées. Chaque ligne affiche le nœud, l'application, la dernière phase et le message de diagnostic.
**Détails du transfert** expose l'identifiant d'opération, l'heure d'observation et tout identifiant de
version. Une observation obsolète ou interrompue indique que la complétion est inconnue.
Les contrôleurs plus anciens peuvent renvoyer des observations non attribuées, qui disposent d'une
liste extensible séparée. La page ne demande que les vues autorisées pour l'utilisateur actuel.
La CLI expose les mêmes observations via `omnitron stack progress`.

### Alertes {#alerts}

Ouvrez **Alertes** dans la navigation globale pour afficher les alertes de tous les espaces de travail.
Lorsque la barre d'état affiche un compteur d'alertes actives, sélectionnez-le pour accéder directement à **Alertes
actives** sur `/alerts#firing`. Cela fonctionne également depuis un espace de travail de projet. Le
lien de la barre d'état nécessite l'autorisation de lire le résumé des alertes, les alertes actives
et les règles.

Les notifications de bureau et sonores utilisent l'autorisation de lecture des alertes actives. La première
lecture réussie enregistre ce qui est déjà déclenché. Les alertes suivantes d'une
gravité supérieure ou égale à celle sélectionnée dans **Paramètres** peuvent vous notifier depuis n'importe quelle page, y compris un
onglet en arrière-plan. La révocation de l'accès ou la déconnexion supprime les lectures en attente. Une session
nouvellement autorisée démarre avec sa propre liste d'alertes actives.

La liste active affiche jusqu'aux 100 alertes déclenchées les plus récentes, avec leur
gravité, leur message et leur heure de déclenchement. Une alerte acquittée reste dans la liste
jusqu'à sa résolution. Si les alertes disparaissent avant que vous n'ouvriez le lien, la section
indique qu'il n'y a aucune alerte active. L'acquittement d'une alerte et la modification de sa
règle nécessitent chacun l'autorisation correspondante ; les mises à jour et suppressions de règles transmettent
un `expectedRevision` optimiste afin que les modifications concurrentes échouent proprement au lieu de
s'écraser silencieusement.

Un panneau unifié **Notifications** (conçu avec `NotificationCenter` de Prism)
regroupe les notifications d'alertes et de flux dans un même fil et synchronise les accusés de lecture privés
par compte entre les onglets via `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` et l'événement push `daemon.inbox_changed`.
Les boîtes de dialogue de révision utilisent `ReviewDialog` de Prism afin que les titres et les actions de confirmation
restent visibles lors du défilement de longs inventaires.

### Pipelines {#pipelines}

Ouvrez **Pipelines** pour modifier les définitions et **Exécutions** pour inspecter les étapes d'une exécution enregistrée. L'espace de travail sélectionné filtre les définitions selon leurs cibles actuelles et les exécutions selon les cibles enregistrées lors de l'admission ; vous pouvez rechercher des exécutions directement et inspecter le nom d'automatisation d'origine de chaque exécution ainsi que sa portée cible. Une définition ayant des cibles dans plusieurs stacks apparaît dans chaque espace de travail correspondant. Un reçu hérité ne contenant qu'un projet apparaît sous **Toutes les stacks** pour ce projet. Les lectures échouées sur les pages suivantes conservent le `page` actuel dans `AdminDataTable` afin que **Page précédente** reste accessible.

**Annuler l'exécution** affiche un avis préalable rappelant aux opérateurs qu'un processus distant peut se poursuivre après l'annulation et que l'annulation n'annule pas les modifications distantes. Si la réponse RPC d'annulation est perdue ou échoue, Console actualise l'identifiant d'exécution et le pipeline d'origine (sans jamais réessayer automatiquement l'annulation) et affiche le statut observé ou l'indisponibilité accompagné d'un avertissement invitant à vérifier le travail distant sur le nœud. Les lignes de l'historique des exécutions (même sans accès aux détails) ainsi que les détails d'exécution affichent un avertissement de vérification du travail distant pour les exécutions `cancelling`, `cancelled` et `interrupted`. Les exécutions comportant au moins une étape signalant `remoteOutcome === 'unconfirmed'` basculent vers un état d'avertissement, retiennent les reçus de confirmation de build et de déploiement (affichant **Non confirmé** dans l'activité de déploiement), excluent les étapes de build non confirmées de la dernière étape de build terminée et étiquettent les résultats d'étape (`· Script exited`, `· Remote command exited` ou `· Remote command unconfirmed`). Depuis une exécution interrompue, utilisez **Inspecter les reçus distants** pour vérifier la cible ou **Poursuivre les étapes restantes** pour reprendre le travail examiné. La fermeture du panneau des détails d'exécution rétablit le focus clavier sur la zone d'affichage du tableau d'historique des exécutions (ou le champ de recherche) lorsque l'actualisation en arrière-plan retire l'exécution d'un filtre actif, et ignore l'animation de glissement sous `prefers-reduced-motion: reduce`.

### Traces {#traces}

`/traces` est la visionneuse de traces distribuées à l'échelle du système, alimentée par
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` et
`OmnitronTraces.getServiceMap`. La navigation depuis le `traceId` d'une entrée de journal ouvre
et charge directement les traces correspondantes en une seule requête tout en conservant le
contexte de navigation. La liste des traces interroge `queryTraces` toutes les 15 secondes (en se mettant en pause lorsque la
boîte de dialogue des détails de trace est ouverte, avec actualisation manuelle via le bouton de la barre d'outils ou `R`).

Filtrez la liste des traces récentes (jusqu'à 50 traces correspondantes, paginées à 10 lignes par
page via `AdminDataTable`) par **Service**, **Opération** et
**Durée min (ms)**, ou réinitialisez tous les filtres en un clic. La sélection d'une ligne de trace
ouvre une boîte de dialogue modale **Détails de la trace** affichant **`TraceTimeline`**, qui montre
le service de chaque span, son opération, sa barre chronologique relative, sa durée et
une pastille d'état `ok` / `error`. Au-dessus de la liste, **Carte des services** est repliée par
défaut derrière son bouton d'ouverture ; lorsqu'elle est dépliée, elle exécute sa propre interrogation `getServiceMap` toutes les 15 secondes
et présente sous forme de tableau le nombre d'appels source-cible, la latence moyenne
et le pourcentage d'erreurs (mis en évidence dès que `row.errorRate > 0`).

### Nœuds {#nodes}

`/nodes` — inventaire des nœuds de la flotte. Par nœud :
- Statut, nom d'hôte, horodatage de dernière observation.
- Barre de disponibilité (90 jours de segments verts/jaunes/rouges — alimentée par
  `getUptimeBar`).
- L'heure du dernier contrôle de santé enregistré est actualisée avec le statut du nœud, indépendamment de l'agrégation historique plus lente. Une lecture d'historique indisponible conserve la dernière preuve et affiche un avertissement.
- Test de connectivité SSH.
- Actions par nœud : drainer, supprimer, modifier.
- La modification de l'hôte, du port SSH, de l'utilisateur ou de la méthode d'authentification d'un nœud efface tout brouillon d'identifiant SSH saisi et bloque **Enregistrer** jusqu'à ce qu'une clé répertoriée ou un mot de passe soit explicitement sélectionné pour la nouvelle destination ; les clés découvertes ne sont jamais sélectionnées automatiquement. Renommer un nœud conserve ses identifiants enregistrés. Le remplacement d'une clé chiffrée nécessite soit une nouvelle phrase secrète, soit de cocher explicitement l'option permettant de supprimer la phrase secrète enregistrée. La perte de l'accès à la découverte de clés n'efface que les champs de clé et de phrase secrète.
- **Diagnostiquer** signale la participation au cluster, les applications de nœud défaillantes (en faisant expirer les vérifications de disponibilité obsolètes plutôt que de présenter d'anciens succès comme actuels) et les opérations destinataires annoncées par ce backend ; les filtres de nœuds défaillants conservent le focus lors de l'examen de diagnostics ciblés. Les preuves de participation manquantes provenant d'un daemon plus ancien sont affichées comme inconnues.

- **Installer Omnitron** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`) : affiché aux utilisateurs `admin` sur les nœuds Linux x86-64 non locaux et déconnectés sans Omnitron actif (basculant vers **Statut de l'installation** pendant qu'une requête est en cours). L'ouverture de la boîte de dialogue lit passivement l'enregistrement `InitialNodeInstall` existant du contrôleur sans rien modifier ; la confirmation d'**Installer** envoie uniquement le `nodeId` enregistré et un identifiant de requête UUIDv4 généré côté client (jamais de chemins, commandes, comptes ou URL) et n'installe aucune application. Le contrôleur sélectionne la distribution Linux x64 `v24.10.0` publiée de son propre commit propre (`xec publish-initial-runtime`), vérifie les paquets, le compte, le disque et systemd, installe et vérifie `Owner PID`, `Guardian PID` et `Backend PID` ainsi que les mises à jour gérées, et active le démarrage au boot. La boîte de dialogue suit la requête active dans le `sessionStorage` par onglet (nécessitant un contexte sécurisé), interroge l'état toutes les 2 secondes à travers les phases (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`), propose **Réessayer** uniquement en cas de refus `retryable: true` avant la préparation, conserve des **Détails de l'installation** repliables (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`), préserve l'installation active en cas de fermeture (la réouverture lit l'enregistrement d'origine du contrôleur), fournit **Vérifier le statut** en cas d'avertissements ou de blocages, et actualise automatiquement le répertoire des nœuds une fois terminé.

Dans **Nœuds → Mises à jour gérées du backend**, un administrateur choisit le build et
l'ordre des serveurs. **Préparer depuis le catalogue du contrôleur** distribue un runtime scellé correspondant
à chaque serveur. La préparation renvoie immédiatement un lien et affiche la progression de la
qualification, un chronomètre en direct, les pastilles **Actuel lors de la pré-vérification**, ainsi que
`preflightSelectionRevision` sous **Détails du propriétaire et du retour arrière**. Examinez le
candidat, le propriétaire et la cible de retour arrière de chaque serveur avant de choisir
**Appliquer le plan examiné**. Les mises en page étroites passent à la ligne les longues pastilles de statut de déploiement et de cible
(`multilineChipSx`), placent **Vérifier le statut** avant **Dernier déploiement**, et placent
le focus clavier sur le titre **Mises à jour gérées du backend** avant que
**Appliquer le plan examiné** ou **Réconcilier le statut du nœud** ne soit désactivé ou ne disparaisse lors de la
soumission (empêchant une touche Entrée maintenue enfoncée d'activer un contrôle adjacent).
Les paramètres d'URL `?rollout=` répétés ou vides sont
rejetés avec une réinitialisation de **Dernier déploiement** ; une garde par onglet combinant `sessionStorage` et
requête en cours bloque les clics en double sur la planification ou l'application pendant la réconciliation, rejette les
reçus obsolètes ou régressifs (`discardSuperseded`), propose les contrôles **Vérifier le statut** et
**Suivre la requête**, et actualise automatiquement le tableau des nœuds dès qu'un
déploiement atteint un état terminal. Les observateurs peuvent rouvrir le reçu pour voir ce qui
s'est terminé et où l'exécution s'est arrêtée. Consultez le
[transfert de flotte](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
pour la préparation des artefacts, les commandes CLI et la récupération.

### Sauvegardes {#backups}

Ouvrez **Infrastructure → Sauvegardes** (`/backups`, portée système) pour inspecter la
couverture de sauvegarde, les enregistrements d'archives et les reçus d'opérations sans exécuter de mutations. La
page nécessite au moins l'une des autorisations `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Les pages **Sauvegardes**
(`/backups?tab=archives|operations`) et **Paramètres**
(`/settings?tab=sessions|security|notifications`) prennent toutes deux en charge les URL `?tab=` pouvant être mises en favoris,
l'historique Précédent/Suivant du navigateur et le repli tenant compte des permissions ; **Paramètres** charge les sessions
actives à la demande. Chaque onglet se charge
indépendamment à l'ouverture avec un bouton manuel **Actualiser** et masque les lignes précédentes
en cas d'échec de lecture :

- **Couverture** (`getBackupStatus`) : avertissements de mise en pause d'admission ou d'opération
  non confirmée, planifications configurées (prochaine exécution, résultat de la dernière passe, échecs, nombres
  d'éléments ignorés et exclus), exclusions planifiées et couverture par pile.
- **Archives** (`listBackups`) : tableau consultable par origine, base de données, bucket ou
  identifiant d'archive avec date UTC et taille, mentionnant explicitement les origines historiques non enregistrées
  et la portée des corps d'objets.
- **Opérations** (`listOperations`) : reçus de sauvegarde et de restauration en attente et examinés,
  incluant les identifiants d'opération et les états `Reviewed · outcome still unknown`.

Les enregistrements d'archives et noms de planifications affichés proviennent de l'index du contrôleur ; ils
ne vérifient pas l'accessibilité de la destination et ne prouvent pas la disponibilité de la restauration. Utilisez
[`omnitron backup`](./cli.md#backups) pour les mutations et la reprise opérationnelle.

### Projets {#projects}

`/projects` est le registre de projets de portée système, actualisé toutes les 15 secondes
tant que l'onglet est visible et reflété par le sélecteur d'espace de travail dans l'en-tête. Recherchez
les projets enregistrés par nom ou par chemin ; chaque carte affiche le nom d'affichage
du projet et son identifiant dans le registre, le nombre de piles actives par rapport au total des piles enregistrées
(en distinguant les sources de configuration principales et importées), le chemin absolu du
répertoire, les piles activées et l'ancienneté de l'enregistrement ; la sélection de la carte ouvre l'espace
de travail de ce projet. Les modifications d'enregistrement protègent contre les examens obsolètes lorsque les métadonnées du projet
changent simultanément.

Les actions disponibles suivent les permissions `OmnitronProject` :

- **Créer un projet** (`reviewProjectCreation` et `createProject`) — génère un
  projet de démarrage vérifié.
- **Ajouter un projet existant** (`addProject`) — enregistre un répertoire de dépôt
  existant contenant une configuration Omnitron (après prévisualisation avec
  `omnitron init --existing --check`).
- **Importer des piles** (`importConfiguration`) — rattache des configurations de piles
  situées dans des sous-répertoires au projet sélectionné.
- **Paramètres du projet** (`updateProject`) — met à jour le chemin du dépôt
  enregistré et liste les configurations de piles rattachées.
- **Supprimer l'enregistrement** (`removeProject`) — désinscrit le projet sans
  supprimer aucun fichier ni aucune ressource conservée sur disque, en affichant les motifs bloquants
  (notamment `runningStacks > 0`) lorsque la suppression est bloquée.

### Système {#system}

Ouvrez `/system` pour inspecter l'hôte qui exécute un démon. **Hôte** sélectionne le démon connecté ou un nœud maillé enregistré lorsque votre rôle autorise les lectures distantes. Le nœud sélectionné et l'onglet de détail figurent dans l'URL. Chaque relevé identifie l'hôte émetteur, l'heure de collecte et la durée. **En direct** interroge toutes les cinq secondes tant que l'onglet est visible. Mettez-le en pause pour comparer les valeurs ou utilisez **Actualiser l'instantané système** pour une observation ponctuelle.

Dans Omnitron 0.4.15, **Inspecter le stockage** ouvre les relevés matériels lorsque l'hôte sélectionné signale une défaillance. Dans l'onglet **Stockage**, l'état matériel et la capacité du système de fichiers restent visibles indépendamment. Vous pouvez voir combien de membres du miroir sont synchronisés même lorsqu'un système de fichiers dispose d'un espace libre abondant. Consultez [Diagnostiquer un miroir dégradé](diagnostics.md#host-storage-health).

Le contrôleur demande au nœud sélectionné son propre instantané sur le maillage authentifié. Les deux extrémités doivent prendre en charge cette lecture. Si un nœud plus ancien refuse les identifiants du maillage, la page indique le nom du nœud et la permission à vérifier. Un lecteur (`viewer`) peut sélectionner un nœud. L'identifiant du nœud ne peut répondre que pour son propre hôte.

La charge CPU, la mémoire engagée, le montage le plus rempli et le débit réseau partagent un résumé compact. **Vue d'ensemble** inclut la durée de fonctionnement de l'hôte et du démon, la mémoire du processus, le build signalé et la charge dépliable par cœur. **Stockage** liste tous les montages signalés par taux d'utilisation avec leurs octets disponibles. **Réseau** liste les interfaces externes signalées avec les deux familles IP et la vitesse de liaison. Sur les pairs mis à jour, le débit agrège les interfaces externes actives dès que des échantillons sont disponibles. Les pairs plus anciens signalent leur portée d'échantillonnage réseau d'origine.

Un instantané partiel nomme chaque collecteur manquant et sa raison. Un pair indisponible conserve sa propre dernière observation avec un avertissement. Changer d'hôte efface le relevé précédent. Un instantané datant de plus de 15 secondes est marqué comme obsolète. Une horloge distante en avance de plus de 15 secondes est signalée séparément. La CLI et les agents peuvent obtenir le même instantané avec `omnitron --json system --node <id>`.

### Générateur de tableaux de bord {#dashboard-builder}

Ouvrez `/dashboard-builder`, sélectionnez un tableau de bord, puis choisissez **Modifier la disposition**. **Ajouter un panneau** vous permet de choisir le nombre d'applications et les totaux de ressources, l'historique conservé du CPU ou de la mémoire, les échecs et redémarrages, l'exécution du contrôleur ou les alertes actives. Définissez le titre, la largeur et, facultativement, le nom exact de l'application. Un panneau d'application suit le projet et la pile sélectionnés. Les panneaux du contrôleur identifient explicitement leur portée.

Utilisez les options d'un panneau pour le modifier, le déplacer avant ou après (y compris par des
déplacements directs au clavier avec protection contre les conflits de modification simultanée de la disposition) ou
le supprimer. Ces actions fonctionnent au clavier. Les cartes se réorganisent sur une seule colonne sur les écrans étroits. L'action **Données** d'un graphique ouvre les observations exactes sur lesquelles il repose. Les graphiques historiques utilisent les échantillons conservés avec leurs horodatages d'origine. Les échantillons manquants laissent des vides. Une source indisponible ou une permission manquante apparaît sur le panneau concerné. Une requête d'alerte en échec ne peut pas se transformer en un compteur nul.

Lorsque **En direct** est en pause, la sélection d'une autre source de données ou d'une autre fenêtre d'historique la lit une seule fois. **Actualiser** demande une nouvelle observation.

**Options du tableau de bord → Paramètres** modifie le nom, l'intervalle d'actualisation et la fenêtre d'historique. **Nouveau tableau de bord** démarre un tableau vide. **Dupliquer** crée une disposition indépendante. **Exporter la disposition** et **Importer la disposition** transfèrent un fichier JSON versionné entre navigateurs. Les importations valident la disposition et créent un tableau de bord distinct. Les modifications de disposition sont enregistrées dans ce navigateur. Si le stockage refuse une écriture, exportez la disposition de la session avant de fermer. Le document contient les définitions des panneaux et les filtres. Les mesures et les permissions proviennent de la Console réceptrice.

### Paramètres {#settings}

`/settings` utilise quatre onglets Prism pour le compte connecté et les préférences
d'alerte locales au navigateur :

- **Général** — affiche le profil du compte actuel (nom d'utilisateur, nom d'affichage,
  rôle, identifiant utilisateur) à côté de la carte **Exécution backend** (`BackendRuntimeCard`).
- **Sécurité** — changement de mot de passe en libre-service validé côté client avec
  `consolePasswordError` avant d'appeler `OmnitronAuth.changePassword`.
- **Sessions** — liste les sessions actives issues de `OmnitronAuth.getActiveSessions`,
  marque la session `current`, révoque individuellement les sessions autres que la session active via
  `OmnitronAuth.signOut` et propose **Révoquer toutes les autres** lorsque plus d'une
  autre session est active.
- **Notifications** — options locales au navigateur (`localStorage`) pour activer les notifications
  de bureau (demandant la permission `Notification` du navigateur à l'activation), les alertes
  sonores et le seuil de sévérité minimal (`ALERT_SEVERITIES` : `info`,
  `warning`, `critical`).

La sélection du thème (**Clair**, **Sombre**, **Utiliser le thème du système**) se trouve dans le menu
**Compte** de l'en-tête plutôt que dans un onglet distinct des Paramètres.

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
l'efface et appelle `OmnitronAuth.signOut({ sessionId })`. Les
méthodes `signIn`, `validateToken`, `validateSession`, `refreshSession` et `signOut` déclarent un accès de transport anonyme. Les identifiants de session restent des jetons porteurs ; la déconnexion authentifiée vérifie en outre la propriété de la session.

## RBAC dans l'interface utilisateur {#rbac-in-the-ui}

L'application web utilise les trois rôles humains du démon (`viewer`, `operator`, `admin`) via `OmnitronAccess.describe()`. La réponse est construite à partir des décorateurs RPC actifs et des règles d'autorisation. Aucune matrice de rôles n'est maintenue indépendamment dans le navigateur.

| Surface | Comportement |
| --- | --- |
| Navigation et pages protégées | Affichées uniquement lorsque la méthode de lecture sous-jacente est accordée (`/audit` nécessite à la fois `OmnitronAudit.available` et `OmnitronAudit.list` ; `/pipelines` du projet nécessite `OmnitronPipelines.listWorkspace` ; `/backups` nécessite n'importe quel droit de lecture `OmnitronBackups`) |
| Contrôles de mutation et boîtes de dialogue | Masqués lorsque la capacité RPC correspondante est absente |
| Accès | Affiche les autorisations de méthodes du compte actuel ; les contrôles de compte administrateur nécessitent leurs propres autorisations |
| Espace de travail SSH | Réservé aux administrateurs, avec vérification de session active et de propriété à chaque opération |
| Paramètres | Préférences du compte/de la session en cours et changements de mot de passe |

`useAccess()` et `Can` consomment des capacités typées `service.method` ; `AccessBoundary` utilise l'entrée d'authentification à garde seule de Prism. Une vérification manquante ou échouée n'accorde rien. Le démon applique indépendamment chaque requête. Consultez [Accès à la console](./access.md) pour les limites et les points d'extension.

## Flux d'événements en temps réel {#real-time-event-flow}

L'application web utilise `OmnitronEvents` pour les mises à jour en direct :

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

Les canaux sont validés par rapport à `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc. — les noms inconnus renvoient `400 Bad Request`), et `unsubscribe()` ne prend aucun argument car il libère l'abonnement du pair appelant. La Console utilise deux transports pour une même API Netron. Les appels typés tels que `OmnitronLogs.queryLogs` et `OmnitronNodes.getKernelRollout` utilisent le transport HTTP sous `/netron/` (en distinguant les coupures de transport ambiguës des échecs confirmés avec `isLostRpcAcknowledgement` de `@omnitron-dev/omnitron/dto/services`). Les événements poussés utilisent le transport WebSocket sur `/ws`. Le navigateur authentifie son pair Netron et s'abonne via `OmnitronEvents`.

L'application web s'abonne via un unique `DaemonWsClient`
(`src/netron/ws-client.ts`) qui alimente le store temps réel partagé.
La barre d'état maintient un abonnement tout au long de la session authentifiée dans la Console,
y compris lors d'un accès direct à Accès, Fichiers ou Terminal. Les abonnements des pages partagent
la même connexion ; quitter une page ne déconnecte pas la barre d'état.

**En direct** signifie que l'authentification et l'abonnement aux événements ont tous deux réussi.
**Interrogation** signifie que le mode push est indisponible et qu'une interrogation bornée fournit les mises à jour.
La libération du dernier consommateur réinitialise immédiatement l'état de la connexion ; une page
précédemment connectée ne peut pas laisser un indicateur En direct obsolète derrière elle. La déconnexion et les sessions
révoquées ferment leurs abonnements. Ces règles s'appliquent à chaque rôle autorisé.

## Modes de build et d'exécution {#build--run-modes}

### Mode développement {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Le client RPC utilise un `baseUrl` relatif, de sorte que le serveur de développement Vite joue le rôle de proxy vers le daemon (voir `vite.config.ts`) : `/netron/*` → `http://localhost:9801` (HTTP du daemon) et `/ws` → le transport WebSocket Netron du daemon sur `:9802`. Le daemon doit déjà être en cours d'exécution (`omnitron up`).

Le serveur de développement écoute délibérément sur `9810`, en dehors de la plage `9800`–`9803`. Il demandait autrefois le port `9802` — le port WebSocket du daemon — ce qui l'empêchait de démarrer lorsque le daemon auquel il doit se connecter était actif, et son propre proxy `/ws` bouclait sur lui-même. Connectez-vous avec le même compte que celui utilisé sur le build de production : la migration `001_initial_schema` initialise un unique utilisateur `admin` avec le mot de passe `admin` au premier démarrage du daemon, et ce mot de passe doit être modifié dans Settings → Security avant toute exposition externe. Le démarrage de la Console se replie sur la boucle locale tant que cet identifiant initial reste utilisé. Un nœud maître refuse l'enregistrement public TCP/HTTP/WebSocket tant que la vérification des identifiants n'a pas confirmé que la valeur initiale n'est plus acceptée ; une vérification indisponible refuse également la publication.

### Build de production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Le bundle compilé est généré dans `webapp/dist/`. Il n'est **pas** servi directement par le daemon : `omnitron webapp start` lance un conteneur `omnitron-nginx` qui monte `dist/`, le sert sur `:9800`, et agit comme reverse proxy pour `/netron/*` vers l'écouteur HTTP du daemon (`:9801`) et pour `/ws` vers son transport WebSocket (`:9802`).

Un conteneur nginx en cours d'exécution peut lire ce répertoire directement. Pour effectuer une validation pendant que la Console sert du trafic, utilisez le [build isolé](#publishing-console-updates) depuis la racine du dépôt Omni. Le répertoire de sortie doit être nouveau.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activez le backend et le frontend ensemble lorsqu'une modification ajoute des services RPC. `OmnitronAccess` et `OmnitronTerminal` sont enregistrés lors du démarrage du maître ; la simple copie des ressources navigateur ne peut pas les activer. Planifiez le redémarrage du daemon autour des charges de travail supervisées, vérifiez les nouveaux services via la CLI, puis basculez les ressources servies. Conservez le frontend précédent à disposition pour un retour arrière.

Avant le redémarrage, relevez le statut de chaque application et l'état de ses processus enfants, et pas uniquement le nombre agrégé de services en ligne. Vérifiez que les exécutables natifs existent toujours, que le graphe de dépendances installé résout bien l'instance Titan prévue et que les vérifications d'exécution immuables réussissent. Des processus de longue durée peuvent rester sains alors que leurs dépendances sur disque sont devenues incompatibles avec un nouveau démarrage.

Conservez le backend précédent, le frontend, la configuration, un instantané cohérent de la base de données, les fichiers de verrouillage et les artefacts de dépendances réels. Une révision source ou un manifeste de hachage ne suffit pas à lui seul à reconstituer un environnement d'exécution lié au développement et non archivé. Ne remplacez pas l'ancien hachage d'intégrité d'une expérience pour admettre de nouvelles dépendances ; enregistrez une continuation distincte et conservez ses résultats précédents.

Après l'activation, vérifiez les permissions effectives avec `omnitron access show`, comparez chaque processus précédemment actif avec la référence initiale et contrôlez la santé des applications en plus du statut des processus. Testez les vues administrateur, opérateur et lecteur, la révocation de session ainsi qu'une connexion SSH vérifiée indépendamment. Vérifiez que les changements de confiance et les événements de cycle de vie du terminal apparaissent dans Audit. Supprimez les comptes de test temporaires et fermez les shells de test après la vérification.

### Ouvrir l'application web {#open-the-webapp}

| Commande | Effet |
| ------- | ------ |
| `omnitron webapp build` | Compiler le bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Démarrer le conteneur `omnitron-nginx` servant les fichiers statiques + la passerelle (`-f`/`--force` le recrée) |
| `omnitron webapp stop` | Arrêter et supprimer le conteneur nginx |
| `omnitron webapp status` | Indiquer si le conteneur de la console est en cours d'exécution / sain |
| `omnitron webapp open` | Ouvrir l'application web en cours d'exécution dans le navigateur système (la démarre d'abord si elle est arrêtée) |

Toutes les commandes de cycle de vie de la Console prennent en charge `--json` avec un unique résultat structuré et sans texte de progression. Un échec survenant lors d'une étape ultérieure après un démarrage réussi est signalé comme `outcome: "applied"`, plutôt que de laisser entendre que la Console a été arrêtée à nouveau. Utilisez `omnitron --json webapp status` pour inspecter l'état observé du conteneur ; voir [Sortie CLI et résultats de cycle de vie](./cli.md#webapp-console-ui).


## Sélecteur de projet {#project-switcher}

L'en-tête affiche l'espace de travail désigné par l'URL courante. Utilisez le menu de l'espace de travail pour revenir à un projet. L'ouverture d'un lien vers un autre projet vous dirige vers le propriétaire de la ressource, même dans un nouvel onglet. Le bouton Précédent du navigateur revient à l'adresse précédente et à son filtre de pile.

## Données vides et indisponibles {#empty--error-states}

Un inventaire terminé avec zéro entrée affiche un état vide. Un échec de lecture initial affiche son erreur ainsi qu'une action de nouvelle tentative. Lorsqu'un rafraîchissement échoue après un succès précédent, les pages qui conservent la dernière observation l'indiquent comme périmée. Un refus d'accès efface les lectures protégées dans la vue concernée. Une réponse tardive provenant de la vue précédente ne peut pas la repeupler. Vérifiez l'espace de travail courant et les permissions avant de réessayer.

## Caractéristiques de performance {#performance-characteristics}

- **Découpage de code** — chaque page est chargée via `React.lazy`.
- **HMR** — Vite + SWC ; instantané en développement.
- **Polling + push** — les pages interrogent le daemon à intervalle régulier et le store temps réel partagé `zustand` applique les événements poussés ; aucune couche de cache TanStack/React Query. `usePolledResource` et `usePollingEffect` lient le polling dans `useLayoutEffect` (en ne mettant à jour les références de callbacks qu'après les rendus validés) afin que React `<Suspense>` déconnecte les minuteurs et mette en pause les lectures en arrière-plan lorsqu'une vue est suspendue ou masquée, tout en maintenant les lecteurs d'inventaire montés disponibles pendant les cycles de polling en phase de layout.
- **WebSocket** pour les abonnés à `OmnitronEvents` — un socket `DaemonWsClient` par onglet.

## Ajouter une nouvelle page {#adding-a-new-page}

1. Placez la page sous `src/pages/` et enregistrez sa route paresseuse dans `src/routes/index.tsx`.
2. Déclarez la portée système ou projet de la page, les permissions RPC requises et la prise en charge du filtre de pile dans `src/routes/navigation.tsx`. La barre latérale, la palette de commandes et le garde de route lisent la même définition. Utilisez le constructeur d'URL d'espace de travail partagé pour les liens vers les ressources.
3. Effectuez les lectures via le service Netron typé dans `src/netron/client.ts`. Réutilisez l'inventaire partagé pour les données de projet et `usePolledResource` pour les lectures rafraîchies indépendamment.
4. Testez l'accès direct, les changements d'espace de travail et le rôle le moins privilégié pouvant utiliser la page.

## Anti-patrons {#anti-patterns}

- **Stocker des secrets dans `localStorage`.** Utilisez uniquement le jeton d'authentification ; pour les véritables secrets, `OmnitronSecrets` côté daemon est l'emplacement approprié.
- **Faire du polling au lieu de s'abonner.** Lorsque `OmnitronEvents` émet déjà le changement, utilisez-le : cela évite au daemon de nombreux allers-retours RPC.
- **Contourner `AuthGuard`.** Chaque route protégée doit être placée sous le wrapper `<AuthGuard>` ; les vérifications d'authentification ad hoc par page finissent par diverger.
- **Appeler le daemon directement avec `fetch`.** Utilisez les proxys de service typés de `src/netron/client.ts` : ils transportent le jeton bearer et vous fournissent des types de bout en bout issus des DTO du daemon.

## Administration SSH et des rôles {#ssh-and-role-administration}

[Espace de travail SSH](./terminal.md) offre des onglets de terminal indépendants, une vue scindée, la recherche, la vérification du collage et un cycle de vie CLI/backend partagé via Xec. Il est chargé à la demande et reste monté lors de la navigation après la première utilisation.

[Accès](./access.md) présente la politique du daemon actif à chaque rôle humain. Les administrateurs peuvent créer des comptes, modifier les rôles et révoquer des sessions. Les modifications de comptes et leurs lignes d'audit sont validées ensemble ; les requêtes sur l'annuaire des comptes ne renvoient jamais de hachages de mots de passe ni de secrets de second facteur.

## Navigation compacte et défilement {#compact-navigation-and-scrolling}

Les pages de la Console utilisent un fil d'Ariane unique pour situer l'emplacement et naviguer. Un titre de niveau 1 masqué ainsi que le titre de l'onglet du navigateur conservent le nom de la page à des fins d'accessibilité. Les éléments parents du fil d'Ariane utilisent le routage côté client, de sorte que la navigation entre les sections préserve les espaces de travail montés et leurs sessions SSH. Les actions de page restent à côté du fil d'Ariane ; les titres de contenu identifient toujours les cartes et les sous-sections.

L'élément actif de la barre latérale identifie la section dont dépend la ressource ouverte. Les éléments parents du fil d'Ariane pointent vers les inventaires que l'opérateur peut consulter. Le bouton Précédent du navigateur restaure la page d'origine avec son espace de travail et son filtre initiaux.

L'enveloppe applicative occupe toute la fenêtre d'affichage disponible. Son en-tête, sa navigation et sa barre d'état restent fixes dans la fenêtre, tandis que les pages ordinaires défilent dans la zone principale. Les volets SSH et le canevas de topologie gèrent leur propre défilement interne. La barre d'état masque progressivement les détails secondaires sur les écrans étroits tout en conservant l'état de la connexion et la santé des applications. Les jetons de thème Prism fournissent les couleurs d'arrière-plan, de texte, de curseur et de sélection du terminal.


### Retour d'information sur les opérations {#feedback-for-operations}

Les actions déclenchées par l'utilisateur répondent immédiatement à leur point de déclenchement. Le composant partagé `OperationStatus` de la Console affiche le nom de l'opération, le contexte pertinent et le temps d'attente écoulé ; les boutons de chargement MUI empêchent les soumissions répétées. Après dix secondes, le statut indique explicitement qu'il attend toujours une confirmation. Il s'agit d'indicateurs d'attente, et non d'estimations de progression. Les lecteurs d'écran reçoivent l'état de l'opération sans annonce vocale chaque seconde ; les préférences de réduction des mouvements sont respectées.

La connexion et la fermeture SSH, l'ouverture et l'enregistrement de fichiers, les contrôles de transfert, les modifications de comptes et de rôles, les importations de piles, les lectures/plans/modifications de topologie, l'enregistrement des définitions d'automatisation, le nettoyage des versions et l'actualisation manuelle des nœuds utilisent ce retour d'information. Les erreurs restent affichées dans la boîte de dialogue ou l'espace de travail où l'opération a été demandée. Les mutations ne sont pas relancées automatiquement. Un délai d'expiration de requête ne doit pas être présenté comme la preuve que l'opération distante a échoué ou a été annulée.

Lors d'une actualisation en arrière-plan, la vue autorisée actuelle peut conserver la dernière lecture réussie. Une actualisation explicite affiche son propre état d'attente. Les transferts conservent la progression en octets et en fichiers fournie par le démon ; un téléversement en attente de publication n'implique pas que l'opération est terminée simplement parce que tous les octets ont été transmis.

Le contrat de conception de toute nouvelle action est identique : un accusé de réception immédiat, un état d'attente fidèle à la réalité, un résultat confirmé ou un échec exploitable, et des détails à la demande. Conservez le retour principal à côté du contrôle déclencheur ; évitez les bannières et boîtes de dialogue redondantes. Un état d'achèvement inconnu constitue un état distinct, jamais un succès ni un pourcentage fabriqué. Le focus clavier et les annonces d'état accessibles font partie intégrante de l'action, et non d'un mode d'interaction supplémentaire.

La CLI et les agents doivent recevoir les mêmes catégories de résultats et identifiants de diagnostic que la Console. En HTTP RPC, des codes d'erreur numériques stables distinguent l'accès refusé (403), la perte d'identité (401), les conflits (409) et l'autorité indisponible (503). Ni un indicateur de chargement ni un message d'erreur en anglais ne constituent un contrat d'automatisation.

### Lecture d'un événement de journal développé {#reading-an-expanded-log-event}

Un événement développé prolonge la ligne sélectionnée sur une même surface, avec un mince filet d'accentuation correspondant au niveau et un contexte aligné séparé par de fins séparateurs. Les messages multilignes conservent les sauts de ligne et les jetons longs passent à la ligne dans la fenêtre d'affichage. Sur les fenêtres étroites, le message se place sous l'horodatage, l'application et le niveau, et les champs de métadonnées s'empilent.

Appuyez sur **Entrée** ou **Espace** sur la ligne pour la développer. **Échap** replie l'événement et replace le focus sur le bouton d'affichage. Les champs d'application, les heures d'événement et de capture, le flux source, la trace et les étiquettes restent lisibles sans ouvrir de carte JSON. **Événement brut** expose l'enregistrement d'origine complet, y compris la séquence de capture et les métadonnées de réception. **Copier le JSON** copie cet enregistrement et signale un éventuel échec du presse-papiers en proposant un texte sélectionnable de repli.

### Tableaux, filtres et fenêtres superposées {#tables-filters-and-overlays}

Les composants partagés `Table` et `AdminDataTable` de Prism confinent le défilement horizontal à l'intérieur de `TableViewport`. Donnez le focus à une zone de tableau nommée pour défiler au clavier ; les lignes dotées de `onRowClick` acceptent également Entrée et Espace sans intercepter les liens ou boutons imbriqués. La pagination reste à l'extérieur des lignes défilantes et se réorganise lorsque son conteneur est étroit. `maxHeight` contraint les lignes, et non la pagination. La Console attribue aux grands tableaux opérationnels une largeur minimale lisible au lieu de comprimer leurs colonnes dans la fenêtre.

L'audit est un historique réservé aux administrateurs regroupant les actions du plan de contrôle à travers les projets ; le sélecteur d'espace de travail ne le restreint pas. Les filtres de ressource, d'action et d'acteur sont explicites. Chaque ligne affiche un horodatage compact, l'action, le résultat et l'acteur. Développez-la d'un clic, avec Entrée ou Espace, pour consulter l'heure exacte, la ressource, l'origine et les détails structurés via le même moteur de rendu de champs que les journaux d'application. Échap replie les détails. Les identifiants longs passent à la ligne à l'intérieur de la rangée.

Les badges d'acteur conservent la distinction entre **Client local** (`omnitron-local`, CLI ou MCP admis via le socket Unix privé), **Système** (action propre du démon), **Service** (autre principal du plan de contrôle) et **Utilisateur** (un compte de la Console). L'identité complète enregistrée reste accessible dans les détails ; un badge n'invente pas de nom d'utilisateur et ne fusionne pas des principaux distincts.

**Charger plus ancien** fige la page visible et suit l'identifiant de la dernière entrée. Le serveur ordonne les horodatages ex æquo par identifiant et compare les horodatages directement dans PostgreSQL, afin que la précision moindre des horodatages en JavaScript ne puisse pas sauter d'enregistrements. **Reprendre** ou **Actualiser** ramène à la page la plus récente. Un curseur supprimé impose une actualisation ; un historique indisponible n'est pas représenté comme un journal vide et sain. Les détails structurés sont bornés et les identifiants secrets sont caviardés aussi bien en écriture qu'en lecture, y compris dans les tableaux imbriqués d'anciens enregistrements. Les espaces réservés historiques `[object]` ne permettent pas de récupérer des informations qui n'ont jamais été enregistrées.

La gestion des accès utilise un menu d'actions de compte compact, un référentiel de rôles repliable et une recherche de permissions effaçable dotée d'un état explicite lorsqu'aucun résultat ne correspond. Les permissions continuent de provenir du démon ; le réagencement visuel ne modifie pas la politique.

Les formulaires et les menus héritent des surcharges MUI de Prism. Les boîtes de dialogue occupent les petites fenêtres d'affichage à l'aide de `100dvh` ; leur contenu défile tandis que les boutons d'action restent accessibles. Les libellés de menu longs passent à la ligne, les paires de champs de formulaire s'empilent sur les petites fenêtres et les actions de compte secondaires rendent le focus clavier à leur déclencheur à la fermeture. Ouvrez une boîte de dialogue de confirmation pour vérifier une opération ; le simple fait d'ouvrir un menu ou un formulaire ne l'exécute pas.

La sélection d'espace de travail utilise le même menu MUI et le même espacement Prism que les actions de ligne, les contrôles Select et les menus contextuels. Les groupes de menus disposent d'un espacement symétrique autour des séparateurs, et le menu défile dans la fenêtre d'affichage comme une zone clavier unique. Les touches fléchées permettent de se déplacer entre les éléments ; Début/Fin atteignent ses extrémités. **Ajouter un projet** ouvre le formulaire d'enregistrement existant et n'est proposé qu'avec `OmnitronProject.addProject` ; l'ouverture du formulaire n'enregistre rien.

Exécutez tous les tests de la Console avec `pnpm --dir apps/omnitron/webapp test`. Cette commande inclut à la fois les tests de `test/webapp` et ceux colocalisés dans `webapp/src` en utilisant les mêmes alias que la suite du paquet, y compris les véritables points de connexion des nœuds de topologie.

La Console transmet le thème partagé `omnitronTheme` de Prism à `PrismProvider`. Ce thème fournit les surfaces claires et sombres, la géométrie des composants et les états d'interaction.

## Espace de travail d'automatisation {#automation-workspace}

Les administrateurs utilisent **Pipelines** pour modifier les dépendances de tâches, sélectionner les cibles d'exécution et vérifier une définition exacte avant de lancer une exécution. Ouvrez une exécution enregistrée pour inspecter ses étapes et sa sortie. [Exécution et reprise de pipelines](./automation.md)

**Flows** relie des sources, des décisions et des sorties. Un administrateur peut tester un exemple d'événement et inspecter un effet proposé avant d'activer le graphe dans l'espace de travail sélectionné. [Créer un flux d'événements](./flows.md)

**Agent Studio** relie un opérateur à une équipe via des connecteurs d'abonnement locaux. Dans l'espace de travail système, un entretien peut recommander un modèle de démarrage de projet. Dans un espace de travail de projet, la conversation appartient à ce projet et peut être limitée à une seule pile. Les brouillons, les pièces jointes et les envois en attente restent isolés dans leur conversation d'origine, et les identifiants de cible de requête en double sont rejetés. L'opérateur examine la proposition. La création de fichiers et le déploiement utilisent les permissions et le processus de révision de leurs services respectifs. [Essayer Agent Studio](./studio.md#try-agent-studio)

## Configuration de la surveillance {#watch-configuration}

La réactivation de la surveillance utilise la dernière configuration de démarrage ou de rechargement acceptée par le démon, y compris une configuration sélectionnée depuis un projet enregistré. Elle ne redécouvre pas une configuration sans rapport à partir du répertoire de travail de l'appelant. Les observateurs de build des applications enregistrées apparaissent dans le même état de surveillance que les observateurs de fichiers classiques.

Les lectures de définitions, les builds initiaux et les reconstructions déclenchées par la surveillance résolvent les libellés source et les diagnostics du compilateur relativement à l'entrée source. Ils ne dépendent pas du répertoire de travail du processus contrôleur. Les sources des paquets de l'espace de travail sont compilées selon la même politique de résolution ; les paquets installés conservent leur identité de dépendance à l'exécution.


## Espace de travail des fichiers {#file-workspace}

[Fichiers](./files.md) propose deux emplacements de nœuds indépendants à onglets, une édition de texte avec contrôle de version et des copies durables entre nœuds. Les onglets Prism et les fenêtres de tableau partagent l'enveloppe de la Console ; CodeMirror n'est chargé que lorsqu'un document est ouvert. Les fenêtres étroites conservent les deux panneaux derrière un commutateur A/B. L'exportation par défaut est `/`, limitée par l'autorisation de l'administrateur et le compte système du démon ; la configuration du nœud peut restreindre les racines, les passer en lecture seule ou désactiver l'accès. La sélection d'un répertoire expose explicitement les modes d'archivage de fichiers et d'empaquetage-restauration, avec détection des formats sur les nœuds choisis. La progression des transferts distingue les instantanés, l'encodage, les octets réseau, la restauration et la publication incomplète ; les échecs de nettoyage conservent une action de nouvelle tentative dédiée.


## Contrats d'API partagés {#shared-api-contracts}

La Console et la CLI partagent les contrats d'échange exportés par `@omnitron-dev/omnitron/dto/services`, ainsi que des contrats internes isolés de lancement de services (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` dans `shared/dto/internal-service.ts`). La couverture des sauvegardes, les requêtes d'audit, la santé des nœuds, l'avancement des déploiements et la progression de la construction des versions sont déclarés dans la couche DTO commune ; les implémentations du démon consomment les mêmes définitions. Les exports de types de services existants restent disponibles par compatibilité. La vérification de types de la Console ne charge pas les modules du démon, de base de données, de commandes, de services ou d'implémentation d'exécution, et un test de régression du graphe de compilation vérifie l'ensemble du graphe de fichiers résolu de la Console à l'aide du même compilateur `@typescript/native` invoqué par `build-console`.

## Publication des mises à jour de Console {#publishing-console-updates}

Depuis une copie locale des sources, `pnpm --filter @omnitron/console build` effectue la vérification des types et compile dans un répertoire temporaire avant la publication. `omnitron webapp build` suit le même cheminement. Il ne laisse jamais Vite vider le répertoire servi par nginx.

Les ressources avec hachage sont admises avant que le nouveau HTML ne soit remplacé de manière atomique, tandis que le répertoire monté reste en place. Les URL existantes ne peuvent pas voir leurs octets modifiés. Le mécanisme de publication conserve au moins trois générations et une période de grâce de sept jours ; le nettoyage ne supprime que les fichiers enregistrés dans son journal de publication dont les octets n'ont pas changé. Il ne supprime jamais de fichiers sans rapport. Le journal et un verrou d'écriture exclusif se trouvent à côté de `dist`, en dehors de la racine web. Un processus de publication interrompu brutalement laisse un verrou contenant son PID pour inspection ; vérifiez que le processus est bien arrêté avant de le supprimer.

L'outil de gel du runtime refuse tout paquet contenant un répertoire `webapp` sans `webapp/dist/index.html`. Incluez la version complète et précompilée de Console avant le gel ; un paquet volontairement headless omet entièrement `webapp`. Ne modifiez jamais un runtime scellé pour ajouter des ressources manquantes : préparez un artefact complet, vérifiez-le, puis activez-le via le workflow de [passation du backend](./backend-handoff.md) et réconciliez le conteneur Console avec `omnitron webapp start`.

Seules les réponses réussies pour les ressources sont mises en cache : les URL contenant un hachage de contenu sont immuables ; les ressources sans hachage nécessitent une revalidation après une heure. Les réponses en échec, y compris les fragments manquants (404), utilisent `Cache-Control: no-store`. Cela évite qu'un fichier temporairement absent ne maintienne un navigateur sur une route en échec après le rétablissement. Les navigateurs ayant mis en cache de tels échecs avec d'anciennes versions peuvent nécessiter un rechargement forcé.

Un onglet ouvert conserve la version chargée. Console compare son identifiant de build avec la version indiquée dans `/console-version.json` à l'aide du [moniteur de mise à jour Prism](../frontend/prism/components.md#update-notices). Deux notifications proposent **Recharger** pour des raisons différentes.

- **Mise à jour de Console disponible.** Le serveur a signalé un identifiant de build différent.
- **Impossible de charger cette page.** Une ressource n'a pas pu être chargée. Vérifiez la connexion avant de supposer qu'un nouveau build est disponible.

Une route en échec laisse les éditeurs et terminaux ouverts montés. Enregistrez votre brouillon et vérifiez toute opération en cours avant de choisir **Recharger**. La protection contre les modifications non enregistrées de l'éditeur de fichiers s'applique également lors d'un rechargement explicite. Console n'actualise pas automatiquement la page et ne relance aucune commande.

Depuis la racine des sources Omni, utilisez `pnpm exec xec build-console --out-dir` avec une nouvelle destination pour vérifier, empaqueter et horodater un candidat. Pour publier depuis une copie locale examinée, exécutez la commande suivante. Elle relance la compilation et met à jour le répertoire `webapp/dist` de cette copie.

```bash
pnpm exec xec build-console
```

Conservez la copie locale examinée précédente, le verrou et les ressources pour permettre une restauration. Une mise à jour concernant uniquement Console ne redémarre ni le démon, ni les applications, ni les workers d'expérience. La mise à jour du code backend reste une [opération de maintenance du démon](./daemon.md#updating-a-source-runtime) distincte.

Console configure le moteur de graphiques utilisé par Prism avec les moteurs de rendu en courbes/aires et en barres, les légendes, l'interaction au clavier, la barre d'outils, les exports et les annotations. Les autres consommateurs de Prism conservent leur moteur par défaut. Ajoutez les imports de graphiques supplémentaires dans le fichier `src/charts.ts` de Console lors de l'introduction d'un autre type de graphique. Les fragments MUI/Emotion conservent l'ordre d'initialisation des sources ; testez l'application compilée dans un navigateur après avoir modifié les règles de découpage en fragments, et ne vous fiez pas uniquement à un code de sortie réussi du bundler.

La suite de tests de non-régression du mécanisme de publication couvre le remplacement interrompu du HTML, les ressources des onglets déjà ouverts, les conflits d'URL immuables et la rétention bornée. Exécutez-la avec `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Couverture historique dans les diagnostics de nœud {#historical-coverage-in-node-diagnostics}

La lecture de la réplication distingue une file d'attente actuelle saine de la couverture antérieure à l'existence des accusés de réception durables. Dépliez **Historique avant accusés · couverture et lacunes** pour consulter chaque plage source auditée, le nombre de lignes vérifiées/attendues, les enregistrements existants et restaurés, l'heure de vérification, la précision conservée et l'historique antérieur indisponible. Cela s'appuie sur les mêmes preuves que `omnitron node check` ; consultez la [procédure de reprise](./cluster.md#history-before-delivery-receipts).

Lorsqu'une reprise validée comble une lacune connue, le panneau dépliable affiche son explication, l'heure de vérification et la source de preuve distincte. L'audit d'origine reste disponible ; aucun avertissement non résolu n'est effacé par une lecture satisfaisante de la file d'attente actuelle.


### Flux de journaux en direct et historique complet {#live-log-tail-and-complete-history}

La carte de l'application démarre avec jusqu'à 200 entrées de journal. Avec un curseur, le suivi en direct interroge le serveur toutes les deux secondes avec une fenêtre bornée pouvant contenir jusqu'à 50 événements correspondants par interrogation et conserve jusqu'à 2 000 lignes dans le navigateur. Une fenêtre pleine est signalée explicitement : un pic d'activité peut dépasser ce que le flux en direct affiche. Utilisez une plage temporelle historique et la pagination pour accéder à l'enregistrement complet conservé en base de données, y compris les événements arrivés tardivement avec des horodatages source antérieurs. Les indicateurs de capture/journalisation et d'acquittement en base de données décrivent le stockage durable indépendamment de cet affichage borné. Un indicateur d'ingestion sain ne garantit pas que chaque ligne stockée soit actuellement visible à l'écran.


### Releases et déploiements actuels {#releases-and-current-deployments}

La vue **État du déploiement** dans Releases et dans les détails de pile combine l'inventaire existant du projet avec l'historique des déploiements. Elle affiche le nombre réel d'applications en cours d'exécution par rapport au nombre configuré pour chaque pile ainsi que l'accessibilité des nœuds. Le dernier déploiement enregistré est daté et lié séparément. Le nombre d'artefacts stockés par le contrôleur utilise le filtre de projet sélectionné. La compilation d'un artefact ne démarre pas une pile. Les administrateurs peuvent ouvrir **Releases → Purger** pour prévisualiser une purge limitée au projet ou étendue à l'ensemble du système (en protégeant les sélections de piles actives) et confirmer la suppression à l'aide de l'empreinte SHA-256 `review` vérifiée de l'aperçu. **Releases → Compiler** (`Project commit` et `Compare with`) ainsi que la préparation des releases côté émetteur valident les OID Git complets en minuscules (SHA-1 sur 40 caractères ou SHA-256 sur 64 caractères), exigent des formats d'objets Git identiques entre le commit du projet et la base de comparaison, et retiennent les accusés de compilation ou de déploiement dont les étapes signalent `remoteOutcome === 'unconfirmed'`.

**Historique : test** est une étiquette historique neutre. **Git : aucune branche distante** décrit une observation du gestionnaire de sources au moment de la compilation, et non un déploiement local. Les processus qui n'attestent pas leur release actuelle affichent **Release actuelle non signalée**. Les lectures en échec et les nœuds injoignables restent à l'état inconnu. Les actualisations d'inventaire réutilisent le magasin partagé de l'espace de travail ; le changement de projet ignore les réponses tardives provenant de l'ancien espace de travail.

Les accusés de lancement vérifiés apparaissent séparément de l'historique des déploiements, avec une couverture par nœud et les raisons concrètes des preuves manquantes ou conflictuelles. **Inspecter les fichiers installés** lance une comparaison explicite en lecture seule avec les archives conservées. L'action affiche sa progression et conserve son résultat horodaté séparément de l'identité de lancement : des fichiers installés modifiés, des releases de base ambiguës et des backends de nœuds non pris en charge ne deviennent pas une release en cours d'exécution vérifiée. Les points d'entrée concordants sont étiquetés comme des vérifications partielles, et non comme une intégrité complète de l'installation.

`omnitron release status <project>` utilise le même modèle de lecture ; ajoutez `--inspect-installed` pour effectuer la même comparaison disque à la demande. Consultez [Releases et vérification](./releases.md#understand-what-is-built-and-what-is-running) pour les limites des preuves, le format JSON et les codes de sortie.

## Voir aussi {#see-also}

- [CLI](./cli.md) — la même interface opérateur depuis le terminal
- [Référence des services](./services-reference.md) — chaque RPC consommé par l'application web
- [Architecture](./architecture.md) — où se situe l'application web
- [Prism](../frontend/prism/index.md) — fournit le client RPC `@omnitron-dev/prism/netron` utilisé par l'application web, ainsi que certains composants d'interface (l'essentiel de l'interface repose sur MUI)
- [netron-browser](../frontend/netron/browser.md) — le transport RPC navigateur sous-jacent sur lequel s'appuie le client netron de Prism
