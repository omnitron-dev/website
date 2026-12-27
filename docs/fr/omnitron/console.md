---
sidebar_position: 11
id: "fr/omnitron/console"
slug: "/fr/docs/omnitron/console"
title: "Console web"
description: "Trouvez la bonne application, lisez ensemble l'état de préparation et les métriques, et comparez une vue de la Console avec une vérification en CLI en lecture seule."
locale: "fr"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Console web {#web-console}

La Console vous aide à répondre à deux questions distinctes. **Le processus est-il en ligne ?**
Vérifiez son instance et sa génération. **Peut-il servir du trafic ?** Inspectez les
contrôles de préparation de l'application ainsi que leur observation la plus récente.

Sur une installation que vous exploitez, exécutez d'abord `omnitron webapp status`. Lorsque
Console est en cours d'exécution, ouvrez l'URL indiquée dans ce rapport et connectez-vous. Le raccourci
`omnitron webapp open` peut également démarrer une instance temporaire de Console si elle est arrêtée.
Utilisez la commande status pour effectuer une vérification en lecture seule.

Ce guide suit la [Console 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp).
Celle-ci utilise les mêmes services RPC Netron que la CLI. L'espace de travail sélectionné
et vos autorisations déterminent les données et les actions disponibles.

## Lire un avertissement {#read-a-warning}

Les captures d'écran utilisent des données d'exemple issues d'une version préliminaire de Console.
Comparez la pile, l'état de préparation et les métriques. Sélectionnez une image pour l'ouvrir en taille réelle.

<ConsoleGuide hydrate="visible" locale="fr" />

1. Dans **Sample → staging → Vue d'ensemble**, comparez **Processus** et **Santé**
   pour `search`. Les sept applications sont en ligne. L'une d'elles signale un avertissement.
2. Ouvrez **search → Vue d'ensemble**. Quatre contrôles sur cinq réussissent. La file
   d'indexation signale 42 documents en attente, le plus ancien ayant été mis en file d'attente il y a 35 secondes.
3. Ouvrez **Métriques**. Trois requêtes ont renvoyé un code 5xx depuis le démarrage
   du processus. La tuile de latence couvre 60 secondes et les graphiques affichent cinq
   minutes. Ce total seul ne permet pas de dater les erreurs.
4. Utilisez **Afficher les journaux** dans la vue d'ensemble de l'application pour inspecter l'intervalle
   autour de l'avertissement. Vérifiez si la file se vide avant d'envisager un redémarrage.
   Le décompte seul ne permet pas de savoir si l'indexation est bloquée.

Pour obtenir une seconde vue de la même pile, utilisez le
[générateur de commandes en lecture seule](./cli.md#inspect-one-stack) avec le projet
`sample` et la pile `staging`. Si l'un des deux noms diffère de votre cible actuelle,
changez d'abord d'espace de travail.

### Quel lancement suis-je en train de consulter ? {#which-launch}

Dans la carte d'application locale, lisez **Exécution → Génération** parallèlement au
descripteur du contrôleur et à l'ID du processus. Une application peut conserver son nom d'un
redémarrage à l'autre. Vérifiez ces trois panneaux avant de tirer une conclusion.

| Panneau | Ce que couvre la lecture | Que faire ensuite |
| --- | --- | --- |
| **Vue d'ensemble** | L'état du processus et l'état de préparation sont distincts. Un rapport issu d'une autre génération ne peut pas vérifier ce lancement. | Lisez d'abord les avertissements et les échecs. Si le rapport a expiré ou si l'actualisation a échoué, vérifiez l'horodatage avant de vous fier aux résultats précédents. |
| **Journaux** | La lecture en continu suit le descripteur local de l'application. Elle peut couvrir plusieurs lancements. | Comparez les heures avec le lancement. Utilisez **Pause** pour lire une fenêtre stable et **Actualiser les journaux** pour effectuer une récupération ponctuelle. |
| **Métriques** | L'agrégat concerne le descripteur local. L'historique CPU et mémoire nécessite une autorisation distincte. | Choisissez **Historique**, puis **Données** pour obtenir les valeurs les plus récentes, moyennes et maximales. Un tiret signifie qu'il n'y a pas d'échantillon actuel. Un zéro signifie un zéro mesuré. |

**Afficher les journaux** déplace le focus vers l'onglet Journaux. Ajoutez l'URL de l'application aux favoris
avec `?tab=logs` ou `?tab=metrics`. Le texte de recherche n'est pas conservé dans l'URL.
Le changement de panneau arrête les lectures en arrière-plan du panneau précédent.

## Portée de l'espace de travail et de la pile {#workspace-and-stack-scope}

**Omnitron** affiche le contrôleur et ses processus locaux. **Projets** ouvre le registre. Choisissez un projet pour travailler avec ses piles, ses applications et ses déploiements. Les pages telles que **Journaux** et **Topologie** sont disponibles dans les deux espaces de travail et affichent l'inventaire correspondant.

Par exemple, supposons que les projets `reports` et `billing` exécutent tous deux une application nommée `api` dans une pile `dev`. Depuis la **Vue d'ensemble** du système, ouvrez la ligne `reports/dev/api`. La destination est `/projects/reports/apps/dev/api`. L'en-tête identifie le projet et **Applications** est actif dans la barre latérale. Avec un accès à l'inventaire, le fil d'Ariane parent ouvre la liste des applications. Un lien partagé, un nouvel onglet et un rechargement identifient tous la même application. Le bouton Précédent du navigateur renvoie vers l'espace de travail d'origine.

Choisissez **Toutes les piles** pour obtenir l'inventaire complet d'un projet. Choisissez une pile pour affiner les listes, par exemple `/projects/reports/apps?stack=dev`. Les détails d'une pile possèdent leur propre adresse, telle que `/projects/reports/stacks/dev`. Une version appartient à son projet de compilation et peut contenir des observations provenant de plusieurs piles. La sélection d'une pile restreint ces observations et définit la cible de déploiement initiale.

Le badge de l'espace de travail comptabilise les piles du projet. Le pied de page résume la portée actuelle. Sur les écrans étroits, l'en-tête affiche uniquement le nom de la pile. Ouvrez le sélecteur pour lire un nom long en entier.

## Placement cohérent des actions {#consistent-action-placement}

Les contrôles horizontaux des cartes et des lignes placent la suppression au début, avec un
espacement supplémentaire avant les commandes courantes. Les pieds de carte regroupent ces commandes
courantes à la fin, et les groupes passent à la ligne sur les écrans étroits. Les contrôles constitués uniquement d'icônes
identifient leur action et leur ressource pour les technologies d'assistance.

Les menus de débordement utilisent le composant partagé `RowActions` : les commandes courantes en premier,
les commandes destructives en dernier derrière un séparateur. La navigation au clavier suit cet
ordre et la touche Échap renvoie à son déclencheur. Les boîtes de dialogue de confirmation conservent Annuler
avant la confirmation destructive explicite. La réorganisation des contrôles ne supprime jamais les
vérifications de rôle, les restrictions de propriété, les états désactivés ni les étapes de confirmation.

## Un modèle clavier unique {#one-keyboard-model}

Console utilise trois niveaux de focus : **Console → région de l'espace de travail → contrôle**.
L'anneau de focus visible marque le contrôle actif ; la sélection de fichiers est indépendante du
curseur. La palette de commandes utilise la même navigation autorisée que la barre latérale.
Les commandes clavier invoquent les actions existantes et préservent les vérifications d'autorisation,
les boîtes de dialogue de confirmation et les états désactivés.

| Portée | Touches | Action |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Rechercher une page ou une commande disponible |
| Console | Ctrl/Cmd+/ | Ouvrir le guide des raccourcis clavier |
| Régions | F6 / Maj+F6 | Avancer / reculer entre la navigation, les outils, les tableaux et les espaces de travail |
| Vue actuelle | `/`, R | Donner le focus à la recherche disponible ; actualiser la vue actuelle |
| Contrôles | Tab / Maj+Tab | Se déplacer entre les contrôles ; les flèches actionnent les onglets et les menus |
| Tableaux | Haut/Bas, Début/Fin, Page préc./Page suiv. | Parcourir les lignes ; Entrée ouvre, Espace sélectionne, Échap renvoie à la fenêtre d'affichage |
| Liste des fichiers | Tab / Maj+Tab | Entrer dans un panneau sur sa liste de fichiers ; basculer entre A/B, y compris sur les écrans étroits |
| Fichiers | Échap | Basculer entre la liste des fichiers et ses contrôles |
| Liste des fichiers | Maj+Haut/Bas, Espace, Ctrl/Cmd+A | Étendre la sélection, basculer un fichier, sélectionner les entrées chargées |
| Fichiers | Entrée, Gauche/Droite, Alt+Gauche/Droite | Ouvrir, répertoire parent/sélectionné, historique des répertoires |
| Fichiers | Ctrl/Cmd+L | Modifier le chemin actuel |
| Fichiers | F2, F4, F5, Suppr | Renommer, ouvrir/modifier, copier vers l'autre panneau, déplacer vers la corbeille |
| Journaux | Début | Aller aux derniers journaux affichés |
| Topologie | 0, 1 | Ajuster le graphe à la vue, restaurer une échelle lisible |

En entrant dans un panneau de fichiers via Tab depuis la barre latérale, F6 ou un focus programmatique, le curseur atterrit sur
sa liste de fichiers, exactement comme lors de la sélection d'une ligne au pointeur. Tab bascule ensuite entre A et B.
Échap permet d'entrer dans les outils du panneau, où la navigation classique avec Tab est disponible ; Échap
renvoie à la liste. Cliquer sur un champ de saisie ou un sélecteur préserve intentionnellement son
comportement natif. F6 se déplace entre les régions de l'espace de travail, à l'exclusion des fils d'Ariane imbriqués.
Cette touche quitte également la saisie SSH ; dans une boîte de dialogue d'éditeur, elle fait défiler les onglets, les outils
et le document de cette boîte de dialogue, jamais les contrôles en arrière-plan. Leurs autres raccourcis et la saisie de texte restent propres à cette surface ;
Console n'intercepte pas les commandes saisies, le texte en cours de composition ni les événements clavier déjà traités.
Les boîtes de dialogue suspendent les commandes d'arrière-plan. Un espace de travail Fichiers ou SSH conservé et masqué
ne peut pas exécuter de raccourcis pour une autre page.

La palette de commandes utilise `CommandPalette` de Prism ; le comportement partagé des tableaux et de la recherche
provient de `TableViewport` et `SearchInput` de Prism. Les nouvelles sections de Console doivent utiliser
ces primitives et `data-keyboard-region` pour les régions significatives. Les boutons de recherche/actualisation existants
peuvent exposer `data-console-command` ; les espaces de travail spécialisés
enregistrent des actions contextuelles avec `useConsoleActions`, activées uniquement lorsqu'elles sont visibles.
Évitez d'installer un autre écouteur keydown global. Gardez le rappel de chaque commande
partagé avec son contrôle au pointeur, et revérifiez les autorisations à la frontière RPC.

## Preuves de dépendance dans la topologie {#dependency-evidence-in-topology}

La topologie combine l'état mesuré des processus et des conteneurs avec les relations configurées.
`OmnitronProject.getTopology` utilise les mêmes définitions d'applications, le même résolveur d'infrastructure,
la même priorité d'environnement et les mêmes références de coffre de pile que le générateur de lancement.
Les diagnostics en lecture seule utilisent les métadonnées d'amorçage et les fichiers de configuration capturés ;
ils n'importent jamais les amorçages d'application et ne compilent jamais les sources de l'application. Les métadonnées
sont préservées lors des transferts entre backends. Lorsqu'aucune déclaration capturée n'est disponible,
les dépendances de fichiers et d'environnement sont tout de même affichées et la couverture est marquée comme incomplète.
Il extrait les points de terminaison de base de données, Redis, S3 et des services déclarés ainsi que `dependsOn`.
Aucune configuration de graphe distincte n'est requise. Les services partagés reçoivent des liens de
chaque consommateur ; les points de terminaison externes sont des nœuds distincts avec un statut **configuré / inconnu**
tant qu'il n'existe pas de preuve d'exécution indépendante.
Un point de terminaison de bouclage local peut correspondre à un conteneur partagé dans un autre projet sur le
même démon lorsque son service et son port publié identifient exactement un fournisseur.
Les adresses de bouclage distantes restent sur leur nœud physique ; les correspondances ambiguës demeurent des
points de terminaison configurés. La vue système limite les avertissements de couverture propres aux applications aux
applications qu'elle affiche, tandis que les vues de projet conservent la couverture de leur pile.

Sélectionnez un nœud et ouvrez **Connexions** pour inspecter les fournisseurs, les consommateurs et les
clés de configuration établissant chaque relation. Les flèches pointent du consommateur vers le
fournisseur ; les liens de propriété indiquent **Provisionné pour**. Les liens de dépendance en pointillés décrivent
la configuration, et non le trafic mesuré. Les informations utilisateur, chemins d'URL, paramètres de requête, hachages
et identifiants n'apparaissent jamais dans cette réponse de topologie. Des définitions manquantes ou
une prise en charge backend indisponible produisent un message de données incomplètes plutôt qu'un
graphe vide d'apparence complète.

L'espace de travail système combine les applications et les conteneurs de ce démon avec les observations
de piles distantes entre projets ; un espace de travail de projet restreint cet inventaire. Il ne s'agit pas d'une trace de paquets : les
connexions arbitraires créées uniquement dans le code de l'application ne sont pas déduites, et la configuration
actuelle peut différer d'un processus qui n'a pas encore été redémarré. Un conteneur vert
confirme l'état de santé qu'il signale, et non la connexion de chaque consommateur vers celui-ci.

La CLI renvoie les mêmes preuves :

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Les couloirs consommateur/fournisseur laissent de la place aux liens et se réorganisent sur une seule colonne sur les écrans
étroits. La sélection d'un nœud met en valeur ses connexions ; l'inspecteur fournit également
une représentation textuelle. Le plan de contrôle apparaît une seule fois en tant qu'espace de travail système,
et non comme un projet d'application vide. L'identité du paquet le distingue d'une application utilisateur
qui se trouverait nommée `omnitron`.

## Pile technique {#tech-stack}

| Couche | Choix |
| ----- | ------ |
| Framework | React 19 |
| Compilation | Vite 8 avec `@vitejs/plugin-react-swc` |
| Routage | `react-router-dom` 7 |
| Composants d'interface | `@mui/material` (Emotion), avec des composants sélectionnés depuis `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sur HTTP + WebSocket |
| Graphiques | Prism `Chart` / `useChart` (ApexCharts à chargement différé) |
| Graphes | `@xyflow/react` (topologie, graphes de dépendances) |
| État | Stores `zustand` dans `src/stores/` |
| Découpage de code | `React.lazy()` par page ; xterm se charge avec SSH ; les composants Prism utilisent des sous-chemins explicites |

## Arborescence du système de fichiers {#filesystem-layout}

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
  - `pages/` — sections de Console à chargement différé
  - `components/` — briques d'interface partagées
  - `hooks/` — hooks React personnalisés
  - `netron/` — client Netron et liaisons typées des services du démon
  - `auth/` — session, autorisations effectives et accès aux pages
  - `stores/` — stores d'état zustand
  - `assets/` — icônes
  - `utils/`
  - `stubs/` — bouchons fs/path pour les modules natifs Node importés par Prism
:::

## Carte des routes {#route-map}

La barre latérale et la palette de commandes utilisent les mêmes destinations et autorisations. Le démon vérifie chaque lecture ou action lorsque la Console l'appelle. Après connexion, ouvrez une ressource par son espace de travail et son nom public.

| Emplacement | Sections | Exemples d'URL |
| --- | --- | --- |
| Système | Projets, Nœuds, Espace de travail SSH, Fichiers, Traces, Alertes, Accès, Audit, Système et Paramètres | `/projects`, `/nodes`, `/audit` |
| Projet | Applications et Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Les deux | Vue d'ensemble, Agent Studio, Releases, Déploiements, Pipelines, Journaux, Métriques, Topologie, Conteneurs et Constructeur de tableaux de bord | `/` et `/projects/reports`, `/metrics` et `/projects/reports/metrics?stack=dev` |

Une application de projet locale s'ouvre dans la section **Applications** de son projet. Un déploiement distant ouvre la stack qui le signale. Un processus autonome appartient au contrôleur et peut être inspecté depuis la **Vue d'ensemble** système. L'autorisation d'un compte à inspecter un processus et son autorisation à le démarrer ou l'arrêter sont vérifiées séparément.

## Page par page {#page-by-page}

### Vue d'ensemble {#dashboard}

Choisissez un projet et une stack pour voir ses applications, y compris celles observées sur un nœud distant. Dans l'espace de travail système, l'inventaire couvre les processus de ce démon. Le résumé comptabilise les applications en ligne et les stacks en cours d'exécution, et totalise le CPU ainsi que la mémoire résidente signalés pour la sélection.

Lisez conjointement **Processus** et **Santé**. Une application peut être en ligne alors que sa sonde de santé échoue. **Santé inconnue** signifie que le contrôleur ne dispose d'aucune observation. Les défaillances confirmées et les applications dégradées apparaissent en premier. **Attention requise** filtre ces lignes. Le tableau complet inclut également la durée de fonctionnement et les redémarrages. Avec les droits d'accès appropriés, un nom local ouvre cette application et un nom distant ouvre la stack qui l'a signalée.

Développez **Répartition des ressources** pour comparer les six plus grandes mesures CPU ou mémoire de la sélection. Depuis Console 0.4.13, le titre et le chevron partagent un seul bouton bascule. Les utilisateurs au clavier peuvent le cibler avec Tab et l'actionner avec Entrée ou Espace. L'échelle suit la mesure la plus élevée. Le CPU peut dépasser 100 % lorsque plusieurs cœurs sont utilisés. Un échec d'actualisation identifie la source et conserve les dernières mesures disponibles. Avant la première lecture réussie de l'inventaire, la Console affiche l'erreur et propose **Réessayer**. L'interrogation périodique se met en pause dans un onglet masqué.

### Liste et détail des applications {#apps-list--detail}

Ouvrez **Applications** dans un projet. Chaque ligne identifie un déploiement ainsi que sa stack, l'état du processus, la santé observée, les instances, le PID, la durée de fonctionnement, le CPU et la mémoire. Recherchez par nom d'application ou de stack, ou filtrez par état de processus. Effacer ces filtres restaure l'inventaire au sein de la stack sélectionnée.

Pour une application locale, **Vue d'ensemble** affiche les mesures de son processus et ses contrôles de santé. **Journaux** affiche ses entrées de journal et les filtres par niveau. **Métriques** charge son historique à l'ouverture. Les opérateurs disposant des autorisations correspondantes peuvent démarrer une application arrêtée, redémarrer ou arrêter une application en cours d'exécution, ou actualiser les observations. Les actions de cycle de vie à distance appartiennent à la stack cible.

### Stacks {#stacks}

**Stacks** affiche des cartes pour la portée actuelle, incluant le statut d'exécution, les applications en ligne et configurées, ainsi que le nombre de nœuds.

Ouvrez une stack pour inspecter son environnement d'exécution. Le résumé indique l'état de préparation, la couverture et tout motif d'échec observé. **Exécution** liste conjointement les applications et l'infrastructure. **Releases et historique** charge les preuves de lancement et les résultats enregistrés à l'ouverture. **Configuration** affiche la déclaration et la politique d'infrastructure. Pour un opérateur autorisé à effectuer une modification, cet onglet s'intitule **Configuration et actions**. Le démarrage, le déploiement et l'arrêt empruntent les circuits habituels de révision et d'autorisation.

Une stack disposant d'un arrêt signé confirmé propose **Reprendre les applications installées** aux opérateurs. La page de détail affiche le reçu de chaque cible, les applications confirmées et le motif d'échec. Après une reprise partielle ou un ancien reçu, **Examiner un nouvel arrêt…** ouvre l'inventaire pour une nouvelle révision. Consultez [Reprendre les applications installées](./projects.md#resume-installed-applications).

**Diagnostiquer**, sur une carte de stack ou sa page de détail, ouvre un rapport de préparation à la demande. Il est distinct du démarrage : il ne provisionne jamais de services, ne démarre pas d'applications, n'exécute pas de commandes de santé de conteneur et n'applique pas de migrations. L'indicateur de progression apparaît immédiatement ; les résultats comportent une heure d'observation, les motifs individuels et les actions suivantes. **Attention requise** masque les vérifications validées. Un échec d'actualisation conserve le rapport précédent et le marque comme obsolète.

Le rapport distingue **Vérifié**, **Modification planifiée**, **Bloqué** et **Non vérifié**. Un conteneur PostgreSQL absent peut constituer une création planifiée ; un nom détenu par une autre stack ou un port occupé est bloquant. Les images manquantes nécessitent une récupération (pull) ; les volumes nommés manquants démarreront vides. Les montages bind manquants bloquent le démarrage au lieu d'être traités comme un répertoire de configuration vide utilisable.

Le diagnostic en lecture seule utilise les déclarations d'amorçage enregistrées et la configuration statique actuelle des applications. Les déclarations manquantes ou modifiées restent non vérifiées. Les administrateurs peuvent utiliser **Actualiser les déclarations…**, qui importe explicitement du code de projet de confiance dans des processus isolés, puis répéter le diagnostic. Il s'agit d'une autorisation indépendante de celle permettant de consulter le rapport.

La première implémentation vérifie les prérequis Docker locaux. Pour les stacks distantes, elle valide la configuration et le placement, mais laisse explicitement non vérifiés les prérequis de l'hôte cible ; elle n'utilise jamais le Docker de ce poste de travail comme preuve pour un nœud distant. Utilisez les diagnostics des Nœuds et `omnitron infra inspect project/stack` pour obtenir les preuves complémentaires relatives au RPC et aux services hôtes. Les identifiants de base de données, le schéma, les migrations et la réussite du démarrage de l'application restent en dehors de cette vérification.

Les ratios de stacks et d'applications signifient respectivement **en cours d'exécution / configurées** et **en ligne / déploiements configurés**. Un projet comportant une stack distante en cours d'exécution et une stack locale arrêtée affiche `1/2 stacks`, et six applications déclarées dans les deux stacks affichent `6/12 apps`. Sélectionner uniquement la stack locale donne `0/1` et `0/6`. Le pied de page et le tableau de bord lisent les stacks et les applications à partir de la même réponse d'inventaire ; des réponses tardives ne peuvent pas remplacer les compteurs d'un autre espace de travail. Les observations en échec conservent leurs décomptes avec un marqueur d'obsolescence. Le menu de l'espace de travail affiche les totaux de stacks configurées pour les projets inactifs plutôt que de présenter un statut non observé comme actif.

La carte de release d'une stack locale indique son choix durable sous le libellé **Sélectionnée**. Ouvrez **Déployer la release…** pour vérifier une release. **Préparer la release** vérifie ses fichiers avant une fenêtre de maintenance. Si les déclarations de la candidate sont manquantes ou obsolètes, un administrateur peut choisir **Mettre à jour les déclarations…** pour cette release et cette stack. La boîte de dialogue vérifie de nouveau l'admission après la capture. **Inspecter la stack** ouvre la cible lorsque ses processus actuels doivent s'arrêter. Après un arrêt confirmé, **Déployer** démarre le code sélectionné. **Utiliser l'arborescence de travail…** apparaît sur les stacks locales arrêtées qui autorisent les lancements depuis les sources. Cela démarre la stack depuis son répertoire enregistré et modifie le choix pour les futurs redémarrages.

Dans **Examiner l'arrêt…**, activez **Conserver l'infrastructure** pour n'arrêter que les applications. La confirmation devient **Arrêter les applications**, et l'inventaire indique **Conteneurs conservés** pour les ressources retenues. Lorsque l'option est désactivée, **Arrêter la stack** supprime les **Conteneurs à supprimer** listés après l'arrêt des applications. Changer de mode annule la révision précédente et obtient un nouveau condensat ; la confirmation reste désactivée tant que la révision de remplacement est en cours de chargement, incomplète ou non prise en charge par le contrôleur. Un lecteur peut inspecter le même inventaire mais ne peut exécuter aucun des deux arrêts. Les conteneurs conservés restent visibles dans les diagnostics d'exécution même lorsque le statut de l'application est **Arrêtée**. Aucun des deux modes n'efface la release sélectionnée, et tous deux désactivent la reprise automatique des applications jusqu'à un démarrage explicite.

L'identifiant sélectionné correspond à l'intention de lancement. La santé actuelle des applications et toute preuve de release fournie par le propriétaire décrivent l'exécution réelle. Un enregistrement de transfert ou un identifiant sélectionné seuls ne permettent pas d'établir que chaque processus en cours d'exécution a chargé cette release. Consultez [Épingler une stack locale](./releases.md#pin-a-local-stack) pour les limites de la CLI et de la récupération de données.

### Journaux {#logs}

La visionneuse globale inclut les journaux d'applications locaux et répliqués. Sélectionnez un identifiant d'application exact et, éventuellement, un nœud distant enregistré. Le choix par défaut reste le journal du démon ; choisir **Toutes les applications** supprime ce filtre d'application.

**Nœuds → Diagnostics → En cours sur ce nœud → Journaux** transmet à la fois l'application et le nœud de registre dans `/logs?app=…&node=…`. Cela fonctionne pour les applications dont le projet de production n'est pas enregistré sur la machine locale. Les mêmes diagnostics affichent le verdict de santé de chaque application et ses vérifications individuelles, séparément du statut de son processus : un processus en ligne peut tout de même avoir une file de messagerie défaillante.

Les diagnostics signalent le transport RPC, l'authentification, la fraîcheur des battements de cœur et le délai de nouvelle tentative séparément du retard de réplication et des accusés de réception. Les échecs de lecture conservent leur cause au lieu d'apparaître comme une file vide ou un nœud non examiné. Les réparations historiques affichent des compteurs distincts vérifiés/restaurés ; un journal de réconciliation illisible reste un avertissement. La même interprétation est disponible via `omnitron node check <id>` ; consultez [les diagnostics opérationnels](./diagnostics.md#rpc-connection-and-replication).

Les diagnostics séparent le canal de réplication du relais de télémétrie optionnel. Chaque nœud mis à jour expose son observation de relais : un contrôleur peut signaler un agrégateur de base de données local ; un nœud de travail signale explicitement **non applicable** et renvoie vers la réplication durable. Un point de terminaison manquant sur un backend plus ancien reste **indisponible**, tout comme les erreurs d'authentification et de connectivité. La CLI et la Console interprètent le même contrat ; une absence ne se transforme jamais en une mesure saine ou sans perte inventée.

Le mode temps réel interroge `OmnitronLogs.streamLogs` ; les plages horaires et les pages plus anciennes utilisent `queryLogs`. Tous deux appliquent les mêmes filtres de nœud, d'application, de niveau et d'étiquette. La recherche par application, nœud et message reste visible. **Filtres** développe les étiquettes, les niveaux, les plages horaires et la commande CLI copiable ; son compteur indique les groupes de filtres avancés actifs même lorsqu'il est replié. Replier ce panneau ne réinitialise pas la requête. Les messages occupent une ligne distincte sur les écrans étroits et se déploient avec Entrée, Espace ou un pointeur, y compris les entrées sans métadonnées structurées. Les couleurs du texte et de la gravité suivent le thème clair ou sombre actif.
La recherche correspond au texte littéral du message dans les enregistrements stockés. Le filtre de niveau correspond exactement à chaque niveau sélectionné dans les vues en direct et historiques. Choisissez `unknown` pour trouver les messages dont la source n'a fourni aucune gravité reconnaissable. Pour la même sélection sur un nœud distant, utilisez `omnitron logs <app> --node <node> --level unknown`. Un filtre CLI hiérarchique tel que `--level warn` inclut également les gravités supérieures. Dépliez une ligne pour inspecter son nœud source et ses métadonnées structurées.

Le bouton de copie fournit `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` pour la portée application/nœud sélectionnée. Les filtres de recherche, de niveau et de temps ne sont pas inclus dans cette commande de base ; l'option `--grep` de la CLI est une expression régulière.

### Métriques {#metrics}

**Métriques** utilise des graphiques Prism pour le CPU et la mémoire résidente, avec des fenêtres de 5 minutes, 15 minutes et 1 heure. Les intervalles d'agrégation correspondent respectivement à des moyennes sur 10 secondes, 30 secondes et 1 minute. Les étiquettes horaires utilisent le fuseau horaire local du navigateur ; les valeurs en octets utilisent les unités binaires (KiB, MiB, GiB). Le CPU n'est pas plafonné à 100 %.

Dans l'espace de travail système, les cartes résument les processus du contrôleur. Dans un projet, elles comptabilisent les applications de ses stacks sélectionnées, en s'appuyant sur le même inventaire que **Applications**. Les historiques conservent l'identité de la métrique, de l'application et du nœud émetteur. Les alias de stacks distantes sont résolus à partir des déploiements de stacks et du registre des nœuds ; une application portant le même nom sur une autre machine n'est pas incluse. Les totaux par application sont affichés par défaut ; les courbes des processus enfants sont optionnelles et ne doivent pas être additionnées aux totaux parents.

- Sélectionnez une puce de série au pointeur ou au clavier pour la masquer ou l'afficher.
- **Données** ouvre un tableau navigable au clavier affichant la dernière valeur, la moyenne, le pic, le nombre d'échantillons et l'horodatage du dernier échantillon. La moyenne et le pic décrivent les intervalles retournés, et non les extrema bruts au niveau des événements.
- Les intervalles manquants interrompent la courbe. Une fenêtre vide et une requête en échec ont des états distincts ; les actualisations en échec conservent le graphique précédent avec un avertissement visible.
- **En direct** contrôle l'interrogation toutes les 10 secondes. L'actualisation manuelle reste disponible. Changer la portée ou la fenêtre charge cette sélection une fois, même lorsque le mode En direct est en pause.
- L'ingestion des journaux s'applique explicitement à l'ensemble du démon. Le panneau optionnel **Stockage des journaux** affiche les comptes cumulés pour tous les projets, indépendamment de la fenêtre temporelle sélectionnée. L'analyse de son stockage ne s'exécute que lorsqu'il est déplié, au maximum une fois par minute automatiquement.

Utilisez le [Générateur de tableaux de bord](#dashboard-builder) dans l'un ou l'autre espace de travail pour composer des panneaux. Ses graphiques CPU et mémoire utilisent les mêmes observations conservées que la page **Métriques** du projet.

### Topologie {#topology}

L'action **Espace de travail** ouvre l'[éditeur de cibles](./topology.md) : brouillons versionnés, validation du placement, preuves de connexion et acceptation après revue. Les cibles acceptées sont distinctes de la configuration de déploiement et de redémarrage ; les migrations d'exécution ne sont pas exécutées par l'éditeur.

`/topology` est un diagramme de déploiement construit à partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` et `OmnitronInfra.listContainers`. Il présente les machines, les applications, les services provisionnés et la passerelle de la stack sélectionnée. Les arêtes représentent la propriété ou les dépendances déclarées des services, et non le trafic réseau observé. Une lecture incomplète est explicitement signalée.

Le graphe s'ouvre à une échelle lisible (100 % lorsqu'une carte tient à l'écran), plutôt que de réduire chaque déploiement pour tout faire tenir dans la fenêtre. Des cartes Prism compactes affichent un nom, un état et des mesures clés ; les listes de processus, les identifiants d'images et la configuration complète restent dans l'inspecteur. Les graphes de dépendances utilisent des couloirs consommateur/fournisseur avec une gouttière de routage claire ; sur les écrans étroits, ils passent sur une seule colonne. Les graphes sans preuve de dépendance utilisent une grille compacte. L'inspecteur Connexions explique la preuve associée à chaque lien.

La barre d'outils propose la recherche de nœuds, les vues graphe et liste, le zoom, le verrouillage du placement, le plein écran et l'actualisation. **Ajuster le graphe** affiche tous les nœuds. Cliquez sur le pourcentage pour revenir à une échelle lisible. Faites glisser le canevas pour vous déplacer, pincez pour zoomer, ou maintenez Ctrl/Commande tout en faisant défiler pour zoomer. Lorsque le canevas a le focus, les touches fléchées déplacent la vue, `+` et `-` zooment, `0` ajuste le graphe et `1` rétablit une vue lisible. La minicarte comporte une marge intérieure autour de sa fenêtre d'affichage et apparaît lorsque le canevas dispose de suffisamment d'espace, y compris lorsqu'un inspecteur est ouvert.

Faites glisser une carte pour la repositionner. Une carte ayant le focus se déplace avec les touches fléchées. Maintenez Maj pour la déplacer plus loin. **Verrouiller la position des nœuds** empêche tout déplacement accidentel. Les placements persistent entre les actualisations périodiques et les rechargements dans ce navigateur pour le projet et la stack sélectionnés. **Réorganiser les nœuds** efface ces placements et rétablit la disposition adaptative. Rechercher ou sélectionner un nœud l'amène dans la vue à une échelle lisible. Déplacer une carte modifie uniquement sa position sur la carte.

Les liens déclarés utilisent des ports distincts et contournent les cartes intermédiaires. Les dépendances partagées utilisent des pistes séparées. Les connexions entre cartes d'une même colonne exploitent l'espace libre à côté d'elles. Les canevas larges placent les groupes de déploiement côte à côte. Les écrans étroits n'affichent qu'une seule colonne. Sélectionnez un nœud pour mettre en évidence ses liens directs ou choisissez **Cibler les liens** pour les isoler. Ouvrez **Connexions** pour consulter les preuves enregistrées. Si une carte bloque un tracé, sa relation reste consultable dans cette liste.

La sélection d'un nœud ouvre un inspecteur à côté du graphe sur les fenêtres larges et une feuille modale sur les fenêtres étroites. Les onglets Prism donnent accès à la vue d'ensemble, aux connexions, à la configuration, aux métriques et aux journaux disponibles. L'historique CPU/mémoire des applications locales provient du service de métriques, et non d'échantillons inventés à l'ouverture du panneau. Les mesures se mettent à jour au fil des interrogations ; changer la portée efface la sélection précédente. Une capacité d'hôte inconnue n'est pas affichée sous forme de jauge. Les contrôles locaux de cycle de vie suivent les permissions de la Console ; les applications distantes restent gérées via leur stack propriétaire.

### Conteneurs {#containers}

`/containers` dans l'espace de travail Omnitron affiche l'inventaire Docker de ce contrôleur, y compris les conteneurs du plan de contrôle et les conteneurs non attribués. Dans un projet, **Toutes les stacks** affiche les conteneurs locaux appartenant à ce projet et des liens vers ses stacks distantes. La sélection d'une stack locale restreint le tableau à ses étiquettes de propriété enregistrées. **Total local** compte les lignes dans cette portée.

La sélection d'une stack distante ou de cluster affiche l'infrastructure en lecture seule groupée par nœud, avec les mêmes observations que la page de détail de la stack. Chaque ligne disponible indique le service et le conteneur, avec ses ports signalés, son cycle de vie, son état de santé et sa configuration. Un nœud peut signaler un inventaire vide. Un inventaire indisponible indique sa couverture et toute raison signalée. Dépliez **Services configurés** pour inspecter les déclarations dont l'état d'exécution n'a pas encore été observé.

L'accès direct charge les emplacements de stack manquants via le store de projet partagé. Les emplacements inconnus affichent un état de chargement ; les lectures en échec expliquent l'erreur et proposent de réessayer. La page ne considère jamais des métadonnées de stack indisponibles comme la preuve qu'aucune stack distante n'existe. La barre d'état gère l'actualisation continue, et les lecteurs concurrents partagent une même requête.

L'inventaire affiche l'état observé, l'image, la santé, les ports publiés et la portée. **Non signalé** n'établit pas que l'état de santé est bon. Inspectez les journaux depuis une ligne. Le démarrage, l'arrêt, la suppression et le chargement des journaux affichent la progression sur le conteneur concerné et empêchent les actions concurrentes en double. Après une requête de cycle de vie, la Console actualise l'inventaire observé avant d'autoriser une autre action. Un délai dépassé ou un RPC déconnecté signifie que l'acquittement est indisponible : l'opération a peut-être déjà abouti. La Console affiche cette incertitude et ne rejoue jamais la mutation automatiquement. Si l'actualisation échoue également, le tableau conserve le dernier inventaire avec une erreur de lecture distincte ; inspectez l'état courant avant de réessayer. Les autres échecs conservent la raison signalée. Les actions de cycle de vie continuent d'obéir aux rôles et à la propriété. Un indicateur **Lecture seule** explique les restrictions de cluster ou de plateforme ; donnez-lui le focus pour inspecter la raison.

### Déploiements {#deployments}

Ouvrez **Déploiements** dans l'espace de travail système pour voir les transferts et les démarrages enregistrés entre projets. Choisissez un projet ou une stack pour affiner le tableau. Une stack enregistrée avec un propriétaire connu renvoie vers la stack de ce projet. Ouvrez **Stacks** pour inspecter son état actuel, **Versions** pour sélectionner un build, ou **Audit** pour consulter l'historique complet des événements.

Le tableau par défaut affiche le dernier démarrage enregistré par stack, incluant sa source, son acteur et sa version lorsqu'ils sont enregistrés. Cela ne prouve pas ce qui est actuellement en cours d'exécution. Le tableau séparé des applications héritées conserve les enregistrements plus anciens, dont les étiquettes de version demandées et les statuts de succès n'établissaient pas le déploiement d'un artefact. Son ancien chemin de mutation est désactivé dans RPC ainsi que dans la Console ; utilisez le flux version/stack pour déployer ou revenir à une version précédente.

Les observations de transfert suivent le projet et la stack sélectionnés, y compris les configurations importées. Chaque ligne affiche le nœud, l'application, la dernière phase et le message de diagnostic. **Détails du transfert** expose l'identifiant d'opération, l'heure d'observation et tout identifiant de version. Une observation obsolète ou interrompue indique que l'achèvement est inconnu. Les contrôleurs plus anciens peuvent renvoyer des observations non attribuées, qui disposent d'une liste dépliable distincte. La page ne demande que les vues autorisées pour l'utilisateur courant. La CLI expose les mêmes observations via `omnitron stack progress`.

### Alertes {#alerts}

Ouvrez **Alertes** dans la navigation globale pour consulter les alertes de tous les espaces de travail. Lorsque la barre d'état affiche un nombre d'alertes actives, sélectionnez-le pour accéder directement aux **Alertes actives** sur `/alerts#firing`. Cela fonctionne également depuis un espace de travail de projet. Le lien de la barre d'état nécessite la permission de lire le résumé des alertes, les alertes actives et les règles.

Les notifications de bureau et sonores utilisent la permission de lecture des alertes actives. La première lecture réussie enregistre ce qui est déjà déclenché. Les alertes suivantes d'une sévérité supérieure ou égale à celle sélectionnée dans **Paramètres** peuvent vous notifier depuis n'importe quelle page, y compris un onglet en arrière-plan. Révoquer l'accès ou vous déconnecter supprime les lectures en attente. Une session nouvellement autorisée démarre avec sa propre liste d'alertes actives.

La liste des alertes actives affiche jusqu'aux 100 alertes déclenchées les plus récentes, avec leur sévérité, leur message et leur heure de déclenchement. Une alerte acquittée reste dans la liste jusqu'à sa résolution. Si les alertes disparaissent avant que vous n'ouvriez le lien, la section indique qu'il n'y a aucune alerte active. Acquitter une alerte et modifier sa règle nécessitent chacun la permission correspondante.

### Pipelines {#pipelines}

Ouvrez **Pipelines** pour modifier les définitions et **Exécutions** pour inspecter les étapes d'une exécution enregistrée. Depuis la version 0.4.13, l'espace de travail sélectionné filtre les définitions selon leurs cibles actuelles et les exécutions selon les cibles sauvegardées lors de l'admission. Une définition ayant des cibles dans plusieurs stacks apparaît dans chaque espace de travail correspondant. Un reçu hérité ne comportant qu'un projet apparaît sous **Toutes les stacks** pour ce projet. Depuis une exécution interrompue, utilisez **Inspecter les reçus distants** pour vérifier la cible ou **Poursuivre les étapes restantes** pour reprendre le travail validé.

### Traces {#traces}

`/traces` — visionneuse de traces distribuées. Liste des traces avec filtres, diagramme en cascade d'une trace unique, vue cartographique des services. Alimentée par `OmnitronTraces`.

### Nœuds {#nodes}

`/nodes` — inventaire des nœuds de la flotte. Par nœud :
- Statut, nom d'hôte, horodatage de dernière apparition.
- Barre de disponibilité (90 jours de segments vert/jaune/rouge — alimentée par `getUptimeBar`).
- L'heure du dernier contrôle de santé enregistré s'actualise avec le statut du nœud, indépendamment de l'agrégation historique plus lente. Une lecture d'historique indisponible conserve la dernière preuve et affiche un avertissement.
- Test de connectivité SSH.
- Actions par nœud : drainer, supprimer, modifier.
- **Diagnostiquer** signale la participation au cluster et les opérations destinataires annoncées par ce backend. Une preuve de participation manquante provenant d'un démon plus ancien est affichée comme inconnue.

Dans **Nœuds → Mises à jour du backend géré**, un administrateur choisit le build et l'ordre des serveurs. **Préparer depuis le catalogue du contrôleur** distribue un runtime scellé correspondant sur chaque serveur. La préparation retourne immédiatement un lien et affiche la progression de la qualification. Vérifiez le candidat, le propriétaire et la cible de retour arrière de chaque serveur avant de choisir **Appliquer le plan validé**. Les observateurs peuvent rouvrir le reçu pour voir ce qui s'est terminé et où l'exécution s'est arrêtée. Consultez le [transfert de flotte](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) pour la préparation des artefacts, les commandes CLI et la récupération.

### Projets {#projects}

`/projects` — liste des projets enregistrés. Ajoutez, analysez ou supprimez des
projets. Le sélecteur de l'en-tête répertorie ces projets.

### Système {#system}

Ouvrez `/system` pour inspecter l'hôte qui exécute un daemon. **Host** sélectionne le daemon connecté ou un nœud du maillage enregistré lorsque votre rôle autorise les lectures à distance. Le nœud sélectionné et l'onglet de détail figurent dans l'URL. Chaque relevé identifie l'hôte émetteur, l'heure de collecte et la durée. **Live** interroge toutes les cinq secondes tant que l'onglet est visible. Mettez-le en pause pour comparer les chiffres ou utilisez **Refresh system snapshot** pour effectuer une observation ponctuelle.

Dans Omnitron 0.4.15, **Inspect storage** ouvre les relevés matériels lorsque l'hôte sélectionné signale une défaillance. Dans l'onglet **Storage**, l'état matériel et la capacité du système de fichiers restent visibles indépendamment. Vous pouvez voir combien de membres du miroir sont synchronisés même lorsqu'un système de fichiers dispose d'un espace libre important. Consultez [Diagnostiquer un miroir dégradé](diagnostics.md#host-storage-health).

Le contrôleur demande au nœud sélectionné son propre instantané via le maillage authentifié. Les deux extrémités doivent prendre en charge cette lecture. Si un nœud plus ancien refuse l'identifiant du maillage, la page indique le nom du nœud et la permission à vérifier. Un utilisateur viewer peut sélectionner un nœud. L'identifiant du nœud ne peut répondre que pour son propre hôte.

La charge CPU, la mémoire engagée, le point de montage le plus rempli et le débit réseau partagent un résumé compact. **Overview** inclut la disponibilité de l'hôte et du daemon, la mémoire du processus, le build signalé et la charge par cœur extensible. **Storage** répertorie tous les points de montage signalés par taux d'utilisation avec leurs octets disponibles. **Network** répertorie les interfaces externes signalées avec les deux familles IP et la vitesse de liaison. Sur les pairs mis à jour, le débit agrège les interfaces externes actives dès que des échantillons sont disponibles. Les pairs plus anciens signalent leur périmètre d'échantillonnage réseau d'origine.

Un instantané partiel indique le nom de chaque collecteur manquant et sa raison. Un pair indisponible conserve sa propre dernière observation avec un avertissement. Changer d'hôte efface le relevé précédent. Un instantané datant de plus de 15 secondes est marqué comme obsolète. Une horloge distante ayant plus de 15 secondes d'avance est signalée séparément. La CLI et les agents peuvent obtenir le même instantané avec `omnitron --json system --node <id>`.

### Générateur de tableaux de bord {#dashboard-builder}

Ouvrez `/dashboard-builder`, sélectionnez un tableau de bord, puis choisissez **Edit layout**. **Add panel** vous permet de choisir les compteurs d'applications et totaux de ressources, l'historique conservé du CPU ou de la mémoire, les échecs et redémarrages, l'environnement d'exécution du contrôleur ou les alertes actives. Définissez le titre, la largeur et, facultativement, le nom exact de l'application. Un panneau d'application suit le projet et la pile sélectionnés. Les panneaux du contrôleur identifient explicitement leur périmètre.

Utilisez les options d'un panneau pour le modifier, le déplacer vers l'avant ou vers l'arrière, ou le supprimer. Ces actions fonctionnent au clavier. Les cartes se réorganisent sur une seule colonne sur les écrans étroits. L'action **Data** d'un graphique ouvre les observations exactes sur lesquelles il repose. Les graphiques historiques utilisent les échantillons conservés avec leurs horodatages d'origine. Les échantillons manquants laissent des vides. Une source indisponible ou une permission manquante s'affiche sur le panneau concerné. Une requête d'alerte en échec ne peut pas se transformer en un compteur nul.

Lorsque **Live** est en pause, la sélection d'une autre source de données ou fenêtre d'historique effectue une lecture unique. **Refresh** demande une autre observation.

**Dashboard options → Settings** modifie le nom, l'intervalle d'actualisation et la fenêtre d'historique. **New dashboard** démarre un tableau vierge. **Duplicate** crée une disposition indépendante. **Export layout** et **Import layout** transfèrent du JSON versionné entre navigateurs. Les importations valident la disposition et créent un tableau de bord distinct. Les modifications de disposition sont enregistrées dans ce navigateur. Si le stockage refuse une écriture, exportez la disposition de session avant de fermer. Le document contient les définitions de panneaux et les filtres. Les mesures et les permissions proviennent de la Console réceptrice.

### Paramètres {#settings}

`/settings` — compte actuel, changement de mot de passe, préférences
système.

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
méthodes `signIn`, `validateToken`, `validateSession`, `refreshSession` et `signOut` déclarent un accès de transport anonyme. Les identifiants de session restent des justificatifs au porteur ; la déconnexion authentifiée vérifie en outre la propriété.

## RBAC dans l'interface utilisateur {#rbac-in-the-ui}

L'application web utilise les trois rôles humains du daemon (`viewer`, `operator`, `admin`) via `OmnitronAccess.describe()`. La réponse est construite à partir des décorateurs RPC actifs et des règles d'autorisation. Il n'existe aucune matrice de rôles maintenue indépendamment dans le navigateur.

| Surface | Comportement |
| --- | --- |
| Navigation et pages protégées | Ne s'affichent que lorsque la méthode de lecture sous-jacente est accordée |
| Contrôles de mutation et boîtes de dialogue | Sont masqués lorsque la capacité RPC correspondante est absente |
| Accès | Affiche les autorisations de méthodes du compte actuel ; les contrôles de compte administrateur nécessitent leurs propres autorisations |
| Espace de travail SSH | Réservé aux administrateurs, avec des vérifications de session active et de propriété à chaque opération |
| Paramètres | Préférences du compte/de la session actuels et changements de mot de passe |

`useAccess()` et `Can` consomment des capacités typées `service.method` ; `AccessBoundary` utilise le point d'entrée d'authentification uniquement par garde de Prism. Une vérification manquante ou échouée n'accorde rien. Le daemon applique indépendamment chaque requête. Consultez [Accès à la Console](./access.md) pour les limites et points d'extension.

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

La Console utilise deux transports pour une même API Netron. Les appels typés tels que `OmnitronLogs.queryLogs` et `OmnitronNodes.getKernelRollout` utilisent le transport HTTP sous `/netron/`. Les événements poussés utilisent le transport WebSocket sur `/ws`. Le navigateur authentifie son pair Netron et s'abonne via `OmnitronEvents`.

L'application web s'abonne via un unique `DaemonWsClient`
(`src/netron/ws-client.ts`) qui alimente le store temps réel partagé.
La barre d'état maintient un abonnement tout au long de la Console authentifiée,
y compris lors d'un accès direct à Access, Files ou Terminal. Les abonnements des pages partagent
la même connexion ; quitter une page ne déconnecte pas la barre d'état.

**Live** signifie que l'authentification et l'abonnement aux événements ont tous deux réussi.
**Polling** signifie que le push est indisponible et qu'une interrogation bornée fournit les mises à jour.
La libération du dernier consommateur réinitialise immédiatement l'état de connexion ; une page précédemment
connectée ne peut pas laisser un indicateur Live obsolète. La déconnexion et les sessions
révoquées ferment leurs abonnements. Ces règles s'appliquent à chaque rôle autorisé.

## Modes de build / d'exécution {#build--run-modes}

### Mode développement {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Le client RPC utilise une `baseUrl` relative, de sorte que le serveur de développement Vite
relaie le daemon pour lui (voir `vite.config.ts`) : `/netron/*` →
`http://localhost:9801` (HTTP du daemon) et `/ws` → le transport
WebSocket Netron du daemon sur `:9802`. Le daemon doit déjà être
en cours d'exécution (`omnitron up`).

Le serveur de développement est délibérément placé sur `9810`, en dehors de `9800`–`9803`.
Auparavant, il demandait `9802` — le port WebSocket du daemon — si bien qu'il
ne pouvait pas démarrer tant que le daemon avec lequel il devait communiquer fonctionnait,
et son propre proxy `/ws` pointait sur lui-même. Connectez-vous avec le même compte que celui utilisé pour le
build de production : la migration `001_initial_schema` crée un unique
utilisateur `admin` avec le mot de passe `admin` au premier démarrage du daemon, et ce
mot de passe doit être modifié via Settings → Security avant toute exposition externe. Le démarrage de la Console se replie sur la boucle locale tant que ce compte initial reste utilisé. Un nœud maître refuse l'enregistrement public TCP/HTTP/WebSocket tant que la vérification des identifiants ne confirme pas que ce mot de passe initial n'est plus accepté ; une vérification indisponible refuse également la publication.

### Build de production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Le bundle compilé est généré dans `webapp/dist/`. Il n'est **pas** servi
directement par le daemon — `omnitron webapp start` lance un
conteneur `omnitron-nginx` qui monte `dist/`, le sert sur
`:9800`, et agit comme proxy inverse de `/netron/*` vers l'écouteur HTTP
du daemon (`:9801`) et de `/ws` vers son transport WebSocket (`:9802`).

Un conteneur nginx en cours d'exécution peut lire ce répertoire directement. Pour effectuer une validation
pendant que la Console dessert du trafic, utilisez le [build isolé](#publishing-console-updates)
depuis la racine du dépôt Omni. Le répertoire de sortie doit être nouveau.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activez le backend et le frontend ensemble lorsqu'une modification ajoute des services RPC.
`OmnitronAccess` et `OmnitronTerminal` sont enregistrés lors du démarrage du maître ;
la simple copie des ressources navigateur ne peut pas les activer. Planifiez le redémarrage du daemon autour
des charges de travail supervisées, vérifiez les nouveaux services via la CLI, puis basculez les
ressources servies. Conservez le frontend précédent disponible pour un retour arrière.

Avant le redémarrage, consignez le statut de chaque application et l'état de ses processus enfants,
et pas seulement le nombre total d'applications en ligne. Vérifiez que les exécutables natifs existent toujours,
que le graphe de dépendances installé résout l'instance Titan prévue, et
que les vérifications immuables du runtime réussissent. Les processus de longue durée peuvent rester sains
après que leurs dépendances sur disque sont devenues incompatibles avec un nouveau démarrage.

Préservez le backend précédent, le frontend, la configuration, un instantané cohérent de la base
de données, les fichiers de verrouillage (lockfiles) et les artefacts de dépendances réels. Une révision source ou un
manifeste de hachage seul ne peut pas reconstruire un runtime lié au développement non archivé.
Ne remplacez pas l'ancien hachage d'intégrité d'une expérience pour admettre de nouvelles dépendances ;
enregistrez une continuation distincte et conservez ses résultats précédents.

Après l'activation, vérifiez les permissions effectives avec `omnitron access show`,
comparez chaque processus précédemment en cours d'exécution avec la référence de base, et vérifiez l'état de santé des applications
en plus du statut des processus. Testez les vues admin, operator et viewer,
la révocation de session et une connexion SSH vérifiée de manière indépendante. Vérifiez que
les changements de confiance et les événements de cycle de vie du terminal apparaissent dans Audit. Supprimez les comptes
de test temporaires et fermez les shells de test après vérification.

### Ouvrir l'application web {#open-the-webapp}

| Commande | Effet |
| ------- | ------ |
| `omnitron webapp build` | Compile le bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Démarre le conteneur `omnitron-nginx` servant les fichiers statiques + la passerelle (`-f`/`--force` le recrée) |
| `omnitron webapp stop` | Arrête et supprime le conteneur nginx |
| `omnitron webapp status` | Indique si le conteneur de la console est en cours d'exécution / sain |
| `omnitron webapp open` | Ouvre l'application web en cours d'exécution dans le navigateur système (la démarre d'abord si elle est arrêtée) |

Toutes les commandes de cycle de vie de la Console prennent en charge `--json` avec un résultat structuré unique et
sans texte de progression. Un suivi échoué après un démarrage réussi est signalé comme
`outcome: "applied"`, plutôt que de laisser entendre que la Console a été arrêtée de nouveau.
Utilisez `omnitron --json webapp status` pour inspecter l'état observé du conteneur ;
consultez [Sortie CLI et résultats de cycle de vie](./cli.md#webapp-console-ui).


## Sélecteur de projet {#project-switcher}

L'en-tête affiche l'espace de travail nommé par l'URL actuelle. Utilisez le menu de l'espace de travail pour revenir à un projet. Ouvrir un lien vers un autre projet vous dirige vers le propriétaire de la ressource, même dans un nouvel onglet. Le bouton Précédent du navigateur revient à l'adresse précédente et à son filtre de pile.

## Données vides et indisponibles {#empty--error-states}

Un inventaire terminé comportant zéro entrée affiche un état vide. Un échec de lecture initial
affiche son erreur et une action pour réessayer. Lorsqu'une actualisation échoue après un
succès antérieur, les pages qui conservent la dernière observation l'indiquent comme obsolète.
Un refus d'accès efface les relevés protégés dans la vue concernée. Une réponse tardive
provenant de la vue précédente ne peut pas la repeupler. Vérifiez l'espace de travail actuel
et les permissions avant de réessayer.

## Caractéristiques de performances {#performance-characteristics}

- **Découpage du code** — chaque page est chargée via `React.lazy`.
- **HMR** — Vite + SWC ; instantané en développement.
- **Interrogation + push** — les pages interrogent le daemon à intervalle régulier et
  le store temps réel partagé `zustand` applique les événements poussés ; aucune
  couche de cache TanStack/React Query.
- **WebSocket** pour les abonnés `OmnitronEvents` — un
  socket `DaemonWsClient` par onglet.

## Ajouter une nouvelle page {#adding-a-new-page}

1. Placez la page dans `src/pages/` et enregistrez sa route en chargement paresseux dans `src/routes/index.tsx`.
2. Déclarez la portée système ou projet de la page, les permissions RPC requises et la prise en charge du filtre de pile dans `src/routes/navigation.tsx`. La barre latérale, la palette de commandes et la garde de route lisent la même définition. Utilisez le générateur d'URL d'espace de travail partagé pour les liens vers les ressources.
3. Effectuez les lectures via le service Netron typé dans `src/netron/client.ts`. Réutilisez l'inventaire partagé pour les données de projet et `usePolledResource` pour les relevés rafraîchis indépendamment.
4. Testez l'accès direct, les changements d'espace de travail et le rôle le moins privilégié autorisé à utiliser la page.

## Anti-patrons {#anti-patterns}

- **Stocker des secrets dans `localStorage`.** Utilisez uniquement le jeton d'authentification ;
  pour les véritables secrets, `OmnitronSecrets` du démon est l'emplacement
  approprié.
- **Interroger périodiquement au lieu de s'abonner.** Lorsque `OmnitronEvents`
  émet déjà le changement, utilisez-le : cela évite au démon de nombreux
  allers-retours RPC.
- **Contourner `AuthGuard`.** Chaque route protégée doit être placée
  sous l'enveloppe `<AuthGuard>` ; les vérifications d'authentification ponctuelles par page
  finissent par diverger.
- **Appeler le démon directement avec `fetch`.** Utilisez les proxies de
  service typés de `src/netron/client.ts` : ils transportent le
  jeton porteur et vous fournissent un typage de bout en bout issu des DTO du démon.

## Administration SSH et des rôles {#ssh-and-role-administration}

L'[espace de travail SSH](./terminal.md) offre des onglets de terminal indépendants, une vue scindée, une recherche, une vérification du collage et un cycle de vie CLI/backend partagé via Xec. Il est chargé paresseusement et reste monté tout au long de la navigation après la première utilisation.

[Accès](./access.md) présente la politique du démon en cours d'exécution à chaque rôle humain. Les administrateurs peuvent créer des comptes, modifier les rôles et révoquer des sessions. Les modifications de compte et leurs lignes d'audit sont validées ensemble ; les requêtes sur l'annuaire des comptes ne renvoient jamais de condensats de mots de passe ni de secrets de second facteur.

## Navigation compacte et défilement {#compact-navigation-and-scrolling}

Les pages de la Console utilisent un unique fil d'Ariane pour la localisation et la navigation. Un titre de niveau un masqué et le titre de l'onglet du navigateur conservent le nom de la page pour l'accessibilité. Les éléments parents du fil d'Ariane utilisent le routage côté client, de sorte que la navigation entre les sections préserve les espaces de travail montés et leurs sessions SSH. Les actions de la page restent à côté du fil d'Ariane ; les titres de contenu continuent d'identifier les cartes et les sous-sections.

L'élément actif de la barre latérale identifie la section propriétaire de la ressource ouverte. Les éléments parents du fil d'Ariane pointent vers les inventaires que l'opérateur peut lire. Le bouton Précédent du navigateur restaure la page d'origine avec son espace de travail et son filtre initiaux.

L'enveloppe applicative occupe la fenêtre d'affichage disponible. Son en-tête, sa navigation et sa barre d'état restent dans la fenêtre, tandis que les pages ordinaires défilent dans la zone principale. Les volets SSH et le canevas de topologie gèrent leur propre défilement interne. La barre d'état masque progressivement les détails secondaires sur les écrans étroits tout en conservant l'état de la connexion et la santé des applications. Les jetons de thème Prism fournissent les couleurs d'arrière-plan, de texte, de curseur et de sélection du terminal.


### Retours sur les opérations {#feedback-for-operations}

Les tâches déclenchées par l'utilisateur répondent immédiatement au point d'action. Le composant partagé
`OperationStatus` de la Console affiche le nom de l'opération, le contexte pertinent et le temps d'attente
écoulé ; les boutons de chargement MUI empêchent les soumissions répétées. Après dix secondes, le statut
indique explicitement qu'il attend toujours une confirmation. Il s'agit d'indicateurs d'attente et non d'estimations de progression. Les lecteurs d'écran reçoivent l'état de l'opération
sans mise à jour vocale à chaque seconde ; les préférences de réduction des animations sont respectées.

La connexion et la fermeture SSH, l'ouverture et l'enregistrement de fichiers, les contrôles de transfert, les modifications de comptes et
de rôles, les imports de piles, les lectures/plans/modifications de topologie, l'enregistrement des définitions
d'automatisation, le nettoyage des versions et l'actualisation manuelle des nœuds utilisent ce retour d'état. Les erreurs restent
dans la boîte de dialogue ou l'espace de travail où l'opération a été demandée. Les mutations ne sont pas
relancées automatiquement. L'expiration du délai d'une requête ne doit pas être présentée comme la preuve que
l'opération distante a échoué ou a été annulée.

Lors d'un rafraîchissement en arrière-plan, la vue autorisée actuelle peut conserver le dernier
relevé réussi. Un rafraîchissement explicite affiche son propre état d'attente. Les transferts
conservent la progression en octets et en fichiers fournie par le démon ; un téléversement en attente de publication
n'implique pas qu'il soit terminé simplement parce que tous les octets ont été transmis.

Le contrat de conception est identique pour toute nouvelle action : prise en compte immédiate,
état d'attente fidèle à la réalité, résultat confirmé ou échec exploitable, et détails
à la demande. Conservez le retour principal à côté du contrôle déclencheur ; évitez les
bannières et boîtes de dialogue en double. Une issue inconnue constitue un état distinct, jamais un succès ni un
pourcentage inventé. Le focus clavier et les annonces d'état accessibles font
partie intégrante de l'action, et non d'un mode d'interaction supplémentaire.

La CLI et les agents doivent recevoir les mêmes catégories de résultats et identifiants de diagnostic que la
Console. En HTTP RPC, des erreurs numériques stables distinguent l'accès refusé (403), la perte
d'identité (401), les conflits (409) et l'autorité indisponible (503). Ni un indicateur de chargement
ni un message d'erreur en anglais ne constituent un contrat d'automatisation.

### Lire un événement de journal développé {#reading-an-expanded-log-event}

Un événement développé prolonge la ligne sélectionnée sur une même surface, avec un mince liseré de couleur correspondant au niveau
et un contexte aligné séparé par de fins filets. Les messages multilignes conservent
les sauts de ligne et les jetons longs passent à la ligne dans la fenêtre d'affichage. Sur les fenêtres étroites, le
message se place sous son horodatage, son application et son niveau, et les champs de métadonnées s'empilent.

Les touches **Entrée** ou **Espace** sur la ligne permettent de la développer. **Échap** replie l'événement et
replace le focus sur le bouton de dépliement. Les champs applicatifs, les heures d'événement et de capture,
le flux source, la trace et les libellés restent lisibles sans ouvrir de carte JSON.
**Événement brut** expose l'enregistrement d'origine complet, y compris la séquence de capture
et les métadonnées de réception. **Copier le JSON** copie cet enregistrement et signale les échecs
du presse-papiers en proposant une zone de texte sélectionnable en solution de repli.

### Tableaux, filtres et fenêtres superposées {#tables-filters-and-overlays}

Les composants partagés `Table` et `AdminDataTable` de Prism confinent le défilement horizontal à l'intérieur de
`TableViewport`. Placez le focus sur une zone de tableau nommée pour faire défiler au clavier ; les lignes dotées de
`onRowClick` acceptent également Entrée et Espace sans intercepter les liens ou
boutons imbriqués. La pagination reste à l'extérieur des lignes défilantes et se réorganise lorsque son
conteneur est étroit. `maxHeight` contraint les lignes, pas la pagination. La Console attribue
aux grands tableaux opérationnels une largeur minimale lisible au lieu de comprimer leurs
colonnes dans la fenêtre.

L'audit est un historique réservé aux administrateurs regroupant les actions du plan de contrôle sur l'ensemble des projets ;
le sélecteur d'espace de travail ne le restreint pas. Les filtres de ressource, d'action et d'acteur
sont explicites. Chaque ligne affiche un horodatage compact, l'action, le résultat et l'acteur.
Développez-la d'un clic ou avec Entrée ou Espace pour consulter l'heure exacte, la ressource, l'origine et les
détails structurés via le même moteur de rendu de champs que les journaux applicatifs. Échap
replie les détails. Les identifiants longs passent à la ligne au sein de la rangée.

Les badges d'acteur maintiennent la distinction entre **Client local** (`omnitron-local`,
CLI ou MCP admis via le socket Unix privé), **Système** (action propre du
démon), **Service** (un autre principal du plan de contrôle) et **Utilisateur** (un compte de la
Console). L'identité complète enregistrée reste disponible dans les détails ; un badge n'invente
pas de nom d'utilisateur et ne fusionne pas des principaux distincts.

**Charger les plus anciens** fige la page visible et suit l'identifiant de la dernière entrée. Le
serveur ordonne les horodatages ex æquo par identifiant et compare les horodatages dans PostgreSQL,
afin que la moindre précision temporelle de JavaScript ne puisse pas sauter d'enregistrements. **Reprendre** ou
**Actualiser** revient à la page la plus récente. Un curseur supprimé nécessite une actualisation ;
un historique indisponible n'est pas représenté comme un journal vide en bonne santé. Les détails structurés
sont bornés et les identifiants sensibles sont caviardés tant à l'écriture qu'à la lecture,
y compris dans les tableaux imbriqués d'enregistrements plus anciens. Les espaces réservés historiques `[object]`
ne peuvent pas restituer des informations qui n'ont jamais été enregistrées.

La page Accès utilise un menu compact d'actions sur les comptes, une référence des rôles repliable et une
recherche de permissions effaçable dotée d'un état explicite en l'absence de correspondance. Les permissions continuent
de provenir du démon ; la réorganisation visuelle ne modifie pas la politique.

Les formulaires et les menus héritent des surcharges MUI de Prism. Les boîtes de dialogue occupent les petites fenêtres d'affichage via
`100dvh` ; leur contenu défile tandis que les boutons d'action restent accessibles. Les libellés de
menu longs passent à la ligne, les paires de champs de formulaire s'empilent sur les petites fenêtres et les actions secondaires
sur les comptes renvoient le focus clavier à leur déclencheur lorsqu'elles sont fermées. Ouvrez une boîte de dialogue de confirmation pour
examiner une opération ; le simple fait d'ouvrir un menu ou un formulaire ne l'exécute pas.

La sélection d'espace de travail utilise le même menu MUI et les mêmes espacements Prism que les actions de ligne,
les contrôles Select et les menus contextuels. Les groupes de menus disposent d'un espacement symétrique autour des séparateurs,
et le menu défile dans la fenêtre d'affichage comme une zone clavier unique. Les touches fléchées
naviguent entre les éléments ; Début/Fin atteignent ses extrémités. **Ajouter un projet** ouvre le
formulaire d'enregistrement existant et n'est proposé qu'avec `OmnitronProject.addProject` ; ouvrir
le formulaire n'enregistre rien.

Exécutez tous les tests de la Console avec `pnpm --dir apps/omnitron/webapp test`. Cette commande
inclut à la fois les tests de `test/webapp` et ceux colocalisés dans `webapp/src` en utilisant les mêmes alias
que la suite du paquet, y compris les véritables points de connexion des nœuds de topologie.

La Console transmet le thème partagé `omnitronTheme` de Prism à `PrismProvider`. Ce thème fournit les surfaces claires et sombres, la géométrie des composants et les états d'interaction.

## Espace de travail d'automatisation {#automation-workspace}

Les administrateurs utilisent **Pipelines** pour modifier les dépendances entre tâches, sélectionner les cibles d'exécution et vérifier une définition exacte avant de lancer une exécution. Ouvrez une exécution enregistrée pour inspecter ses étapes et sa sortie. [Exécution et reprise des pipelines](./automation.md)

**Flows** relie les sources, les décisions et les sorties. Un administrateur peut tester un événement d'exemple et inspecter l'effet proposé avant d'activer le graphe dans l'espace de travail sélectionné. [Construire un flux d'événements](./flows.md)

**Agent Studio** connecte un opérateur à une équipe via des connecteurs d'abonnement locaux. Dans l'espace de travail système, un entretien peut recommander un modèle de démarrage de projet. Dans un espace de travail projet, la conversation appartient à ce projet et peut être limitée à une seule pile. L'opérateur examine la proposition. La création de fichiers et le déploiement utilisent les permissions et le processus de validation de leurs services respectifs. [Essayer Agent Studio](./studio.md#try-agent-studio)

## Configuration de la surveillance {#watch-configuration}

La réactivation de la surveillance utilise la dernière configuration acceptée par le démon au démarrage ou au rechargement, y compris une configuration sélectionnée depuis un projet enregistré. Elle ne redécouvre pas une configuration sans rapport depuis le répertoire de travail de l'appelant. Les observateurs de compilation des applications enregistrées apparaissent dans le même état de surveillance que les observateurs de fichiers classiques.

Les lectures de définition, les compilations initiales et les recompilations en mode surveillance résolvent les libellés source du compilateur
et les diagnostics par rapport à l'entrée source. Ils ne dépendent pas du
répertoire de travail du processus contrôleur. Les sources des paquets de l'espace de travail sont compilées
selon la même politique de résolution ; les paquets installés conservent leur
identité de dépendance à l'exécution.


## Espace de travail des fichiers {#file-workspace}

[Fichiers](./files.md) propose deux emplacements de nœuds indépendants à onglets, une édition de texte avec vérification de version et des copies durables entre nœuds. Les onglets Prism et les zones d'affichage de tableaux partagent l'enveloppe de la Console ; CodeMirror n'est chargé que lorsqu'un document est ouvert. Les fenêtres étroites conservent les deux panneaux derrière un commutateur A/B. L'export par défaut est `/`, limité par l'autorisation de l'administrateur et le compte système du démon ; la configuration du nœud peut restreindre les racines, les passer en lecture seule ou désactiver l'accès. La sélection d'un répertoire expose des modes explicites d'archivage en fichier et d'empaquetage-restauration, avec détection des formats pris en charge sur les nœuds choisis. La progression des transferts distingue les instantanés, l'encodage, les octets réseau, la restauration et la publication incomplète ; les échecs de nettoyage conservent une action de nouvelle tentative dédiée.


## Contrats d'API partagés {#shared-api-contracts}

La Console et la CLI partagent les contrats d'échange exportés par `@omnitron-dev/omnitron/dto/services`. La couverture des sauvegardes, les requêtes d'audit, la santé des nœuds, la progression des déploiements et celle des compilations de version sont déclarées dans la couche DTO commune ; les implémentations du démon consomment ces mêmes définitions. Les exports de types de service existants restent disponibles par compatibilité. La vérification des types de la Console ne charge ni le démon, ni la base de données, ni les implémentations de services, et un test de régression sur le graphe de compilation garantit cette frontière.

## Publication des mises à jour de Console {#publishing-console-updates}

Depuis une copie de travail des sources, `pnpm --filter @omnitron/console build` vérifie les types et
compile dans un répertoire temporaire avant la publication. `omnitron webapp build`
suit le même cheminement. Il ne laisse jamais Vite vider le répertoire servi par nginx.

Les ressources hachées sont admises avant que le nouveau fichier HTML ne soit remplacé de manière atomique, tandis que le
répertoire monté reste en place. Les URL existantes ne peuvent pas voir leurs octets modifiés.
L'outil de publication conserve au moins trois générations ainsi qu'un délai de grâce de sept jours ;
le nettoyage supprime uniquement les fichiers enregistrés dans son registre de publication dont les octets sont
inchangés. Il ne purge jamais de fichiers non liés. Le registre et un verrou d'écriture exclusif
se trouvent à côté de `dist`, en dehors de la racine web. Un processus de publication tué laisse un verrou
contenant son PID pour inspection ; vérifiez que le processus est arrêté avant de le supprimer.

L'outil de figeage du runtime refuse un paquet qui contient un répertoire `webapp` sans
`webapp/dist/index.html`. Incluez la Console précompilée complète avant le figeage ;
un paquet intentionnellement sans interface graphique omet entièrement `webapp`. Ne modifiez jamais un
runtime scellé pour ajouter des ressources manquantes : préparez un artefact complet, vérifiez-le, puis
activez-le via le workflow de [passation du backend](./backend-handoff.md) et
réconciliez le conteneur Console avec `omnitron webapp start`.

Seules les réponses réussies pour les ressources sont mises en cache : les URL avec hachage de contenu sont immuables ;
les ressources non hachées nécessitent une revalidation après une heure. Les réponses en échec, y compris
les chunks manquants (404), utilisent `Cache-Control: no-store`. Cela évite qu'un fichier
temporairement manquant ne bloque un navigateur sur une route en échec après le rétablissement. Les navigateurs
qui ont mis en cache de tels échecs depuis d'anciennes versions peuvent nécessiter un rechargement forcé.

Un onglet ouvert conserve son build chargé. Console compare son identifiant de build avec la
version dans `/console-version.json` à l'aide du
[moniteur de mise à jour Prism](../frontend/prism/components.md#update-notices).
Deux notifications proposent **Recharger** pour des raisons différentes.

- **Mise à jour de Console disponible.** Le serveur a signalé un identifiant de build différent.
- **Impossible de charger cette page.** Une ressource n'a pas pu être chargée. Vérifiez la
  connexion avant de supposer qu'un nouveau build est disponible.

Une route en échec laisse les éditeurs et les terminaux ouverts montés. Enregistrez votre brouillon
et vérifiez toute opération en attente avant de choisir **Recharger**. La protection
contre les modifications non enregistrées de l'éditeur de fichiers s'applique également à un rechargement explicite. Console
n'actualise pas automatiquement la page et ne répète pas une commande.

Depuis la racine des sources d'Omni, utilisez `pnpm exec xec build-console --out-dir`
avec une nouvelle destination pour vérifier, empaqueter et estampiller un candidat. Pour publier
à partir d'une copie de travail examinée, exécutez la commande suivante. Elle relance le build
et met à jour le répertoire `webapp/dist` de cette copie de travail.

```bash
pnpm exec xec build-console
```

Conservez la copie de travail examinée précédente, le verrou et les ressources pour la récupération. Une mise à jour limitée à Console ne redémarre pas le
démon, les applications ni les workers d'expérimentation. La mise à jour du code backend reste une
[opération de maintenance du démon](./daemon.md#updating-a-source-runtime) distincte.

Console configure le moteur de graphiques utilisé par Prism avec les moteurs de rendu ligne/aire et barres,
les légendes, l'interaction au clavier, la barre d'outils, les exports et les annotations.
Les autres consommateurs de Prism conservent leur moteur par défaut. Ajoutez d'autres imports de graphiques dans
le fichier `src/charts.ts` de Console lors de l'introduction d'un autre type de graphique. Les chunks MUI/Emotion
préservent l'ordre d'initialisation des sources ; testez l'application compilée dans un navigateur après avoir
modifié les règles de découpage en chunks, et ne vous fiez pas uniquement à un code de sortie réussi du bundler.

La suite de tests de non-régression de l'outil de publication couvre le remplacement HTML interrompu, les ressources
des onglets déjà ouverts, les conflits d'URL immuables et la rétention bornée. Exécutez-la avec
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Couverture historique dans les diagnostics de nœud {#historical-coverage-in-node-diagnostics}

La lecture de réplication distingue une file d'attente actuelle saine de la couverture antérieure à
l'existence des accusés de réception durables. Dépliez **Historique avant accusés de réception · couverture et lacunes**
pour consulter chaque plage source auditée, les lignes vérifiées/attendues, les enregistrements existants et restaurés,
l'heure de vérification, la précision conservée et l'historique antérieur indisponible.
Cela utilise les mêmes preuves que `omnitron node check` ; consultez la
[procédure de récupération](./cluster.md#history-before-delivery-receipts).

Lorsqu'une récupération examinée comble une lacune connue, le panneau dépliable affiche son explication,
l'heure de vérification et la source de preuve distincte. L'audit d'origine reste disponible ;
aucun avertissement non résolu n'est effacé par une lecture réussie de la file d'attente actuelle.


### Suivi des journaux en direct et historique complet {#live-log-tail-and-complete-history}

La carte d'application démarre avec un maximum de 200 entrées de journal. Avec un curseur, le
suivi en direct interroge le serveur toutes les deux secondes avec une fenêtre bornée allant jusqu'à 50
événements correspondants par interrogation et conserve jusqu'à 2 000 lignes dans le navigateur. Une fenêtre
saturée est marquée explicitement : un pic d'activité peut dépasser ce que le suivi en direct affiche. Utilisez une
plage temporelle historique et la pagination pour consulter l'ensemble complet des enregistrements conservés en base de données,
y compris les événements arrivés tardivement avec des horodatages source antérieurs. Les indicateurs de capture/journalisation
et d'acquittement en base de données décrivent le stockage durable indépendamment de
cet affichage borné. Un indicateur d'ingestion sain ne signifie pas que toutes les
lignes stockées sont actuellement affichées à l'écran.


### Versions et déploiements actuels {#releases-and-current-deployments}

La vue **État du déploiement** dans Versions et les détails de stack combine l'inventaire
existant du projet avec l'historique des déploiements. Elle indique pour chaque stack le nombre réel
d'applications en cours d'exécution/configurées ainsi que l'accessibilité des nœuds. Le dernier déploiement
enregistré est daté et lié séparément. Le nombre d'artefacts stockés du contrôleur
utilise le filtre de projet sélectionné. La construction d'un artefact ne démarre pas une stack.

**Historique : test** est une étiquette historique neutre. **Git : aucune branche distante** décrit
une observation du gestionnaire de sources au moment du build, et non un déploiement local. Les processus qui
n'attestent pas leur version actuelle affichent **Version actuelle non signalée**. Les lectures
en échec et les nœuds injoignables restent inconnus. Les actualisations d'inventaire réutilisent le store partagé
de l'espace de travail ; le changement de projet ignore les réponses tardives de l'ancien espace de travail.

Les reçus de lancement vérifiés apparaissent séparément de l'historique des déploiements, avec une couverture
par nœud et les raisons concrètes des preuves manquantes ou contradictoires. **Inspecter les
fichiers installés** lance une comparaison explicite en lecture seule avec les archives conservées.
L'action affiche sa progression et conserve son résultat horodaté séparément de l'identité de
lancement : des fichiers installés modifiés, des versions de base ambiguës et des backends de nœud non pris en charge
ne deviennent pas une version en cours d'exécution vérifiée. Des points d'entrée concordants sont
étiquetés comme des vérifications partielles, et non comme une intégrité complète de l'installation.

`omnitron release status <project>` utilise le même modèle de lecture ; ajoutez
`--inspect-installed` pour effectuer la même comparaison disque à la demande. Consultez
[Versions et vérification](./releases.md#understand-what-is-built-and-what-is-running)
pour les limites de preuve, le format JSON et les codes de sortie.

## Voir aussi {#see-also}

- [CLI](./cli.md) — la même interface opérateur depuis le terminal
- [Référence des services](./services-reference.md) — chaque RPC que
  l'application web consomme
- [Architecture](./architecture.md) — où se situe l'application web
- [Prism](../frontend/prism/index.md) — fournit le client RPC
  `@omnitron-dev/prism/netron` utilisé par l'application web, ainsi que
  certains composants d'interface utilisateur (la majeure partie de l'interface repose sur MUI)
- [netron-browser](../frontend/netron/browser.md) — le transport RPC navigateur
  sous-jacent sur lequel s'appuie le client netron de Prism
