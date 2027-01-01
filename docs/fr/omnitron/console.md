---
sidebar_position: 11
id: "fr/omnitron/console"
slug: "/fr/docs/omnitron/console"
title: "Console Web"
description: "Trouvez la bonne application, consultez conjointement la disponibilité et les métriques, et comparez une vue Console avec une vérification CLI en lecture seule."
locale: "fr"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Console Web {#web-console}

Console vous permet de répondre à deux questions distinctes. **Le processus est-il en ligne ?**
Vérifiez son instance et sa génération. **Peut-il servir du trafic ?** Inspectez les
contrôles de disponibilité de l'application ainsi que leur observation la plus récente.

Sur une installation que vous exploitez, exécutez d'abord `omnitron webapp status`. Lorsque
Console est en cours d'exécution, ouvrez l'URL indiquée dans ce rapport et connectez-vous. Le raccourci
`omnitron webapp open` peut également démarrer une instance temporaire de Console si elle est arrêtée.
Utilisez la commande status pour effectuer une vérification en lecture seule.

Ce guide s'appuie sur la [Console 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp).
Elle utilise les mêmes services RPC Netron que la CLI. L'espace de travail sélectionné
et vos permissions déterminent les données et les actions disponibles.

## Lire un avertissement {#read-a-warning}

Les captures d'écran utilisent des données d'exemple issues d'une version préliminaire de Console.
Comparez la pile, la disponibilité et les métriques. Sélectionnez une image pour l'ouvrir en taille réelle.

<ConsoleGuide hydrate="visible" locale="fr" />

1. Dans **Sample → staging → Overview**, comparez **Process** et **Health**
   pour `search`. Les sept applications sont en ligne. L'une d'elles signale un avertissement.
2. Ouvrez **search → Overview**. Quatre contrôles sur cinq réussissent. La file d'indexation
   signale 42 documents en attente, dont le plus ancien a été mis en file il y a 35 secondes.
3. Ouvrez **Metrics**. Trois requêtes ont renvoyé un code 5xx depuis le démarrage du
   processus. La tuile de latence couvre 60 secondes et les graphiques affichent cinq
   minutes. Ce total seul ne permet pas de dater les erreurs.
4. Utilisez **View logs** dans la vue d'ensemble de l'application pour inspecter l'intervalle
   autour de l'avertissement. Vérifiez si la file se
   vide avant d'envisager un redémarrage. Le compteur seul ne permet pas de savoir
   si l'indexation est bloquée.

Pour obtenir une seconde vue de la même pile, utilisez le
[générateur de commandes en lecture seule](./cli.md#inspect-one-stack) avec le projet
`sample` et la pile `staging`. Si l'un de ces noms diffère de votre cible actuelle,
changez d'abord d'espace de travail.

### Quel lancement suis-je en train de consulter ? {#which-launch}

Dans la carte de l'application locale, consultez **Runtime → Generation** ainsi que le
descripteur du contrôleur et l'identifiant du processus. Une application peut conserver son nom d'un
redémarrage à l'autre. Vérifiez ces trois panneaux avant de tirer une conclusion.

| Panneau | Ce que couvre la mesure | Que faire ensuite |
| --- | --- | --- |
| **Overview** | L'état du processus et sa disponibilité sont distincts. Un rapport issu d'une autre génération ne permet pas de vérifier ce lancement. | Lisez d'abord les avertissements et les échecs. Si le rapport a expiré ou si l'actualisation a échoué, vérifiez l'horodatage avant de vous fier aux résultats précédents. |
| **Logs** | Le flux suit le descripteur local de l'application. Il peut s'étendre sur plusieurs lancements. | Comparez les heures avec celles du lancement. Utilisez **Pause** pour lire une fenêtre stable et **Refresh logs** pour récupérer les journaux une seule fois. |
| **Metrics** | L'agrégat concerne le descripteur local. L'historique CPU et mémoire nécessite une permission distincte. | Choisissez **History**, puis **Data** pour obtenir les valeurs les plus récentes, moyennes et maximales. Un tiret indique l'absence d'échantillon actuel. Un zéro indique un zéro mesuré. |

**View logs** déplace le focus vers l'onglet Logs. Ajoutez l'URL de l'application aux favoris
avec `?tab=logs` ou `?tab=metrics`. Le texte de recherche reste absent de l'URL.
Le changement de panneau arrête les lectures en arrière-plan du panneau précédent.

## Portée de l'espace de travail et de la pile {#workspace-and-stack-scope}

**Omnitron** affiche le contrôleur et ses processus locaux. **Projects** ouvre le registre. Choisissez un projet pour travailler avec ses piles, applications et déploiements. Des pages telles que **Logs** et **Topology** sont disponibles dans les deux espaces de travail et affichent l'inventaire correspondant.

Par exemple, supposons que les projets `reports` et `billing` exécutent tous deux une application nommée `api` dans une pile `dev`. Depuis la vue **Overview** du système, ouvrez la ligne `reports/dev/api`. La destination est `/projects/reports/apps/dev/api`. L'en-tête identifie le projet et **Applications** est actif dans la barre latérale. Si vous disposez d'un accès à l'inventaire, le fil d'Ariane parent ouvre la liste des applications. Un lien partagé, un nouvel onglet et un rechargement identifient tous la même application. Le bouton Précédent du navigateur renvoie vers l'espace de travail d'origine.

Choisissez **All stacks** pour afficher l'inventaire complet d'un projet. Choisissez une pile pour filtrer les listes, par exemple `/projects/reports/apps?stack=dev`. Les détails d'une pile possèdent leur propre adresse, telle que `/projects/reports/stacks/dev`. Une release appartient à son projet de build et peut comporter des observations provenant de plusieurs piles. La sélection d'une pile restreint ces observations et définit la cible de déploiement initiale.

Le badge de l'espace de travail compte les piles du projet. Le pied de page résume la portée actuelle. Sur les écrans étroits, l'en-tête n'affiche que le nom de la pile. Ouvrez le sélecteur pour lire un nom long en entier.

## Placement cohérent des actions {#consistent-action-placement}

Les contrôles horizontaux des cartes et des lignes placent la suppression au bord de départ, avec un
espacement supplémentaire avant les commandes courantes. Les pieds de carte regroupent ces commandes
courantes au bord de fin, et les groupes passent à la ligne sur les écrans étroits. Les contrôles constitués uniquement
d'une icône identifient leur action et leur ressource pour les technologies d'assistance.

Les menus de dépassement utilisent le composant partagé `RowActions` : les commandes courantes en premier,
les commandes destructives en dernier derrière un séparateur. La navigation au clavier suit cet
ordre et Échap renvoie vers le déclencheur. Les boîtes de dialogue de confirmation conservent Annuler
avant la confirmation destructive explicite. La réorganisation des contrôles ne supprime jamais
les vérifications de rôle, les restrictions de propriété, les états désactivés ni les étapes de confirmation.

## Un seul modèle clavier {#one-keyboard-model}

Console utilise trois niveaux de focus : **Console → région de l'espace de travail → contrôle**.
L'anneau de focus visible marque le contrôle actif ; la sélection de fichiers est indépendante du
curseur. La palette de commandes utilise la même navigation autorisée que la barre latérale.
Les commandes clavier invoquent les actions existantes et préservent les vérifications de permission,
les boîtes de dialogue de confirmation et les états désactivés.

| Portée | Touches | Action |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Rechercher une page ou une commande disponible |
| Console | Ctrl/Cmd+/ | Ouvrir le guide clavier |
| Régions | F6 / Maj+F6 | Se déplacer vers l'avant / l'arrière entre la navigation, les outils, les tableaux et les espaces de travail |
| Vue actuelle | `/`, R | Donner le focus à la recherche disponible ; actualiser la vue actuelle |
| Contrôles | Tab / Maj+Tab | Se déplacer entre les contrôles ; les flèches actionnent les onglets et les menus |
| Tableaux | Haut/Bas, Début/Fin, Page préc./suiv. | Parcourir les lignes ; Entrée ouvre, Espace sélectionne, Échap renvoie à la fenêtre d'affichage |
| Liste de fichiers | Tab / Maj+Tab | Entrer dans un panneau au niveau de sa liste de fichiers ; basculer A/B, y compris sur les écrans étroits |
| Fichiers | Échap | Basculer entre la liste de fichiers et ses contrôles |
| Liste de fichiers | Maj+Haut/Bas, Espace, Ctrl/Cmd+A | Étendre la sélection, basculer un fichier, sélectionner les entrées chargées |
| Fichiers | Entrée, Gauche/Droite, Alt+Gauche/Droite | Ouvrir, répertoire parent/sélectionné, historique des répertoires |
| Fichiers | Ctrl/Cmd+L | Modifier le chemin actuel |
| Fichiers | F2, F4, F5, Suppr | Renommer, ouvrir/modifier, copier vers l'autre panneau, placer dans la corbeille |
| Logs | Début | Aller aux journaux affichés les plus récents |
| Topology | 0, 1 | Ajuster le graphe à la vue, restaurer une échelle lisible |

L'entrée dans un panneau de fichiers par Tab depuis la barre latérale, par F6 ou par focus programmatique place le curseur sur
sa liste de fichiers, tout comme la sélection d'une ligne avec le pointeur. Tab permet ensuite de basculer entre A et B.
Échap permet d'accéder aux outils du panneau, où la navigation ordinaire par Tab est disponible ; Échap
renvoie à la liste. Cliquer sur un champ de saisie ou un sélecteur préserve volontairement son
comportement natif. F6 déplace le focus entre les régions de l'espace de travail, à l'exclusion des fils d'Ariane imbriqués.
Il permet également de quitter la saisie SSH ; dans une boîte de dialogue d'éditeur, il parcourt ses onglets, ses outils
et son document, jamais les contrôles en arrière-plan. Leurs autres raccourcis et la saisie de texte restent propres à cette surface ;
Console n'intercepte ni les commandes saisies, ni la composition de texte, ni les événements clavier déjà traités.
Les boîtes de dialogue suspendent les commandes en arrière-plan. Un espace de travail Files ou SSH conservé et masqué
ne peut pas exécuter de raccourcis pour une autre page.

La palette de commandes utilise `CommandPalette` de Prism ; le comportement partagé des tableaux et de la recherche
provient de `TableViewport` et `SearchInput` de Prism. Les nouvelles sections de Console doivent utiliser
ces primitives et `data-keyboard-region` pour les régions pertinentes. Les boutons de recherche et d'actualisation existants
peuvent exposer `data-console-command` ; les espaces de travail spécialisés
enregistrent des actions contextuelles avec `useConsoleActions`, activées uniquement lorsqu'ils sont visibles.
Évitez d'installer un autre écouteur global `keydown`. Gardez le rappel de chaque commande
partagé avec son contrôle au pointeur, et revérifiez les permissions à la frontière RPC.

## Preuves de dépendance dans la topologie {#dependency-evidence-in-topology}

Topology combine l'état mesuré des processus/conteneurs avec les relations configurées.
`OmnitronProject.getTopology` utilise les mêmes définitions d'application, le même résolveur
d'infrastructure, la même précédence d'environnement et les mêmes références de coffre de pile que le générateur de lancement.
Les diagnostics en lecture seule utilisent les métadonnées d'amorçage capturées et les fichiers de configuration ;
ils n'importent jamais les amorçages d'application ni ne compilent le code source des applications. Les métadonnées
sont préservées lors des transferts entre backends. Lorsqu'aucune déclaration capturée n'est disponible,
les dépendances de fichiers et d'environnement restent affichées et la couverture est marquée comme incomplète.
Elle extrait les points de terminaison de base de données, Redis, S3 et des services déclarés, ainsi que `dependsOn`.
Aucune configuration de graphe distincte n'est requise. Les services partagés reçoivent des liens depuis
chaque consommateur ; les points de terminaison externes apparaissent comme des nœuds distincts avec un statut
**configured / unknown** tant qu'il n'existe pas de preuve d'exécution indépendante.
Un point de terminaison de bouclage local peut correspondre à un conteneur partagé dans un autre projet sur le
même démon lorsque son service et son port publié identifient exactement un fournisseur.
Les adresses de bouclage distantes restent sur leur nœud physique ; les correspondances ambiguës demeurent des
points de terminaison configurés. La vue système limite les avertissements de couverture spécifiques aux applications
aux applications qu'elle affiche, tandis que les vues de projet conservent la couverture de leur pile.

Sélectionnez un nœud et ouvrez **Connections** pour inspecter les fournisseurs, les consommateurs et les
clés de configuration qui établissent chaque relation. Les flèches pointent du consommateur vers le
fournisseur ; les liens de propriété indiquent **Provisioned for**. Les liens de dépendance en pointillés décrivent
la configuration, et non le trafic mesuré. Les informations d'utilisateur, chemins d'URL, paramètres de requête, hachages
et identifiants n'entrent jamais dans cette réponse de topologie. Des définitions manquantes ou
un support backend indisponible produisent un message de données incomplètes plutôt qu'un
graphe vide apparemment complet.

L'espace de travail système combine les applications et conteneurs de ce démon avec les observations
de piles distantes entre projets ; un espace de travail de projet restreint cet inventaire. Il ne s'agit pas d'une trace de paquets : les connexions
arbitraires créées uniquement dans le code de l'application ne sont pas déduites, et la configuration
actuelle peut différer d'un processus qui n'a pas encore été redémarré. Un conteneur vert
confirme sa propre santé signalée, et non la connexion de chaque consommateur vers lui.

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
utilisateur qui porterait par hasard le nom `omnitron`.

## Pile technique {#tech-stack}

| Couche | Choix |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 avec `@vitejs/plugin-react-swc` |
| Routage | `react-router-dom` 7 |
| Composants UI | `@mui/material` (Emotion), avec une sélection de composants issus de `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sur HTTP + WebSocket |
| Graphiques | Prism `Chart` / `useChart` (ApexCharts chargé paresseusement) |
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
  - `pages/` — sections de Console chargées paresseusement
  - `components/` — blocs de construction UI partagés
  - `hooks/` — hooks React personnalisés
  - `netron/` — client Netron et liaisons typées des services du démon
  - `auth/` — session, permissions effectives et accès aux pages
  - `stores/` — stores d'état zustand
  - `assets/` — icônes
  - `utils/`
  - `stubs/` — stubs fs/path pour les modules natifs Node importés par Prism
:::

## Carte des routes {#route-map}

La barre latérale et la palette de commandes utilisent les mêmes destinations, permissions et cinq groupes de tâches (**Espace de travail**, **Livraison**, **Observabilité**, **Infrastructure** et **Administration**). L'en-tête propose un déclencheur libellé **Commandes** (`Ctrl/Cmd+K`) ainsi qu'un menu **Compte** affichant votre nom d'utilisateur et votre rôle, des choix explicites de thème (**Clair**, **Sombre**, **Utiliser le thème du système**), **Raccourcis clavier** et **Déconnexion**. Le démon vérifie chaque lecture ou action lorsque la Console l'appelle. Après connexion, ouvrez une ressource par son espace de travail et son nom public. Les adresses invalides ou non autorisées affichent un avis d'indisponibilité avec un lien direct vers la première page d'accueil accessible, sans rejouer les requêtes refusées ; les favoris enregistrés valident les permissions et les stacks existantes avant la navigation.

| Emplacement | Sections | Exemples d'URL |
| --- | --- | --- |
| Système | Projets, Nœuds, Sauvegardes, Espace de travail SSH, Fichiers, Traces, Alertes, Accès, Audit, Système, Paramètres et Récupération du propriétaire | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projet | Applications et Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Les deux | Vue d'ensemble, Agent Studio, Flux, Releases, Déploiements, Pipelines, Journaux, Métriques, Topologie, Conteneurs et Générateur de tableaux de bord | `/` et `/projects/reports`, `/flows` et `/projects/reports/flows`, `/metrics` et `/projects/reports/metrics?stack=dev` |

Une application de projet locale s'ouvre dans la section **Applications** de son projet. Un déploiement distant ouvre la stack qui le signale. Un processus autonome appartient au contrôleur et peut être inspecté depuis la section **Vue d'ensemble** du système. La permission d'un compte pour inspecter un processus et sa permission pour le démarrer ou l'arrêter sont vérifiées séparément.

## Page par page {#page-by-page}

### Vue d'ensemble {#dashboard}

Choisissez un projet et une stack pour voir ses applications, y compris celles observées sur un nœud distant. Dans l'espace de travail système, l'inventaire couvre les processus de ce démon, regroupés par projet enregistré dans des lignes réductibles **Par projet** (affichant le nombre d'incidents et les totaux en ligne par projet, avec un groupe distinct **Processus non assignés**) ainsi qu'un bouton **Liste** permettant de comparer chaque application côte à côte selon son utilisation des ressources. Le retour depuis la page de détail d'une application restaure l'espace de travail, la ligne, la recherche et les filtres, le mode d'affichage et les groupes réduits.
Le résumé dénombre les applications en ligne et les stacks en cours d'exécution, et totalise le CPU ainsi que la mémoire résidente signalés pour la sélection.

Lisez **Processus** et **Santé** conjointement. Une application peut être en ligne alors que sa sonde de santé échoue. **Santé inconnue** signifie que le contrôleur ne dispose d'aucune observation. Les échecs confirmés et les applications dégradées apparaissent en premier. Utilisez le champ de recherche d'applications (**Filtrer les applications**, la touche Échap efface le champ tout en conservant le focus) avec **Attention requise** pour affiner le tableau. Les applications arrêtées masquent les valeurs fictives à zéro pour le CPU, la mémoire, le temps de fonctionnement et le nombre de redémarrages ; **Répartition des ressources** ne couvre que les applications en ligne. Si l'URL sélectionne une stack qui n'existe plus dans le projet, la vue d'ensemble affiche un avertissement accompagné de **Voir toutes les stacks**. **Métriques** est également accessible directement depuis l'espace de travail système. Avec les droits appropriés, un nom local ouvre l'application correspondante et un nom distant ouvre la stack qui l'a signalée.

Développez **Répartition des ressources** pour comparer les six mesures CPU ou mémoire les plus élevées de la sélection. Depuis Console 0.4.13, le titre et le chevron partagent un même bouton bascule. Les utilisateurs au clavier peuvent y accéder avec Tab et l'activer avec Entrée ou Espace. L'échelle suit la mesure la plus élevée. Le CPU peut dépasser 100 % lorsque plusieurs cœurs sont utilisés. Un échec d'actualisation identifie la source et conserve les dernières mesures disponibles. Avant la première lecture réussie de l'inventaire, la Console affiche l'erreur et propose **Réessayer**. L'interrogation périodique se met en pause dans un onglet masqué.

### Liste et détails des applications {#apps-list--detail}

Ouvrez **Applications** dans un projet. Chaque ligne identifie un déploiement ainsi que sa stack, l'état du processus, la santé observée, les instances, le PID, le temps de fonctionnement, le CPU et la mémoire. Recherchez par nom d'application ou de stack, ou filtrez par état de processus. Effacer ces filtres restaure l'inventaire au sein de la stack sélectionnée.

Pour une application locale, **Vue d'ensemble** affiche ses mesures de processus, ses pools de processus déclarés, l'état de compilation en surveillance (**Surveillance désactivée**, **Surveillance non confirmée**, tentative de compilation par rapport à la génération acceptée, et **Dernière mise à jour échouée observée ici** après récupération) ainsi que les contrôles de santé. **Journaux** affiche ses entrées de journal et les filtres par niveau, en s'ouvrant directement sur le runtime sélectionné et en conservant vos filtres de liste précédents lorsque vous revenez. **Métriques** charge son historique à l'ouverture. Les opérateurs disposant des permissions correspondantes peuvent démarrer une application arrêtée, redémarrer ou arrêter une application en cours d'exécution, ou actualiser les observations. Un garde de commande en attente partagé au sein de l'onglet couvre **Applications**, les détails de l'application et **Topologie** (maintenant un verrou en cours par handle afin que des clics concurrents sur un même processus ne puissent pas dupliquer les commandes, et exigeant une nouvelle génération de lancement — et non un simple changement de PID — pour confirmer **Redémarrer**) ; les erreurs restent limitées à ce projet, cette stack et ce handle. Si une commande expire ou perd son accusé de réception RPC, la Console conseille de vérifier le processus avant de réessayer et actualise l'inventaire plutôt que de signaler un échec comme une certitude. Les actions de cycle de vie distantes appartiennent à la stack cible.

### Stacks {#stacks}

**Stacks** affiche des cartes pour la portée actuelle, indiquant le statut d'exécution, les applications en ligne et configurées, ainsi que le nombre de nœuds.

Ouvrez une stack pour inspecter son exécution. Le résumé indique l'état de préparation, la couverture (y compris `X/Y nodes observed` lorsque l'inventaire applicatif est partiel), la santé de la réplication (signalant `Check replication on N node(s)` lorsqu'un nœud rapporte une gravité ou une dernière erreur même avec une file d'attente à jour) et tout problème d'échec ou de préservation observé (`Not ready`). **Exécution** répertorie les applications et l'infrastructure avec un bouton **Détails des processus** qui garde les colonnes PID, temps de fonctionnement et instance unique repliées jusqu'à ce qu'elles soient demandées. **Releases et historique** charge à la demande les preuves de lancement et les résultats enregistrés à l'ouverture, et n'interroge l'état de la release que lorsqu'elle est active. **Configuration** affiche la déclaration et la politique d'infrastructure. Pour un opérateur autorisé à effectuer une modification, cet onglet s'intitule **Configuration et actions**. Le démarrage, le déploiement et l'arrêt empruntent les parcours habituels d'examen et d'autorisation.

Une stack disposant d'un arrêt signé confirmé propose **Reprendre les applications installées** aux opérateurs. La page de détail affiche le reçu de chaque cible, les applications confirmées et le motif d'échec. Après une récupération partielle ou un reçu hérité, **Examiner un nouvel arrêt…** ouvre l'inventaire pour un nouvel examen. Voir [Reprendre les applications installées](./projects.md#resume-installed-applications).

**Diagnostiquer**, sur une carte de stack ou sa page de détail, ouvre un rapport de préparation à la demande. Il est distinct du démarrage : il ne provisionne jamais de services, ne démarre pas d'applications, n'exécute pas de commandes de santé de conteneur et n'applique pas de migrations. L'indicateur de progression apparaît immédiatement ; les résultats comportent une heure d'observation, des motifs individuels et les prochaines actions. **Attention requise** masque les vérifications validées. Un échec d'actualisation conserve le rapport précédent et le marque comme obsolète.

Le rapport distingue **Vérifié**, **Changement planifié**, **Bloqué** et **Non vérifié**. Un conteneur PostgreSQL absent peut correspondre à une création planifiée ; un nom détenu par une autre stack ou un port occupé constitue un blocage. Les images manquantes doivent être téléchargées ; les volumes nommés manquants démarreront vides. Les montages bind manquants bloquent le démarrage au lieu d'être traités comme un répertoire de configuration vide utilisable.

Le diagnostic en lecture seule utilise les déclarations d'amorçage enregistrées et la configuration statique actuelle des applications. Les déclarations manquantes ou modifiées restent non vérifiées. Les administrateurs peuvent utiliser **Actualiser les déclarations…**, qui importe explicitement le code de projet de confiance dans des processus isolés, puis relancer le diagnostic. Il s'agit d'une permission distincte de la consultation du rapport.

La première implémentation vérifie les prérequis Docker locaux. Pour les stacks distantes, elle valide la configuration et le placement mais laisse explicitement les prérequis de l'hôte cible non vérifiés ; elle n'utilise jamais le Docker de ce poste de travail comme preuve pour un nœud distant. Utilisez les diagnostics des nœuds et `omnitron infra inspect project/stack` pour obtenir les preuves complémentaires relatives aux RPC et aux services de l'hôte. Les identifiants de base de données, le schéma, les migrations et le bon démarrage des applications restent en dehors de cette vérification.

Les ratios de stacks et d'applications signifient respectivement **en cours d'exécution / configurées** et **en ligne / déploiements configurés**. Un projet comportant une stack distante en cours d'exécution et une stack locale arrêtée affiche `1/2 stacks`, et six applications déclarées dans les deux stacks affichent `6/12 apps`. Sélectionner uniquement la stack locale donne `0/1` et `0/6`. Le pied de page et le tableau de bord lisent les stacks et les applications depuis la même réponse d'inventaire ; les réponses tardives ne peuvent pas remplacer les compteurs d'un autre espace de travail. Les observations en échec conservent leurs compteurs avec un marqueur d'obsolescence. Le menu d'espace de travail affiche les totaux de stacks configurées pour les projets inactifs plutôt que de présenter un statut non observé comme actif.

La carte de release d'une stack locale intitule son choix durable **Release pour le prochain démarrage**. Ouvrez **Déployer une release…** pour vérifier une release. **Préparer la release** vérifie ses fichiers avant une fenêtre de maintenance. Si les déclarations de la candidate sont manquantes ou obsolètes, un administrateur peut choisir **Mettre à jour les déclarations…** pour cette release et cette stack. La boîte de dialogue vérifie de nouveau l'admission après la capture. **Inspecter la stack** ouvre la cible lorsque ses processus actuels doivent s'arrêter.
Après un arrêt confirmé, **Déployer** démarre le code sélectionné. **Utiliser l'arbre de travail…** apparaît sur les stacks locales arrêtées qui autorisent les lancements depuis les sources. Cette action démarre la stack depuis son répertoire enregistré et modifie le choix pour les prochains redémarrages.

Dans **Examiner l'arrêt…**, activez **Conserver l'infrastructure** pour n'arrêter que les applications. La confirmation devient **Arrêter les applications**, et l'inventaire libelle les ressources conservées **Conteneurs conservés**. Lorsque l'option est désactivée, **Arrêter la stack** supprime les **Conteneurs à supprimer** listés après la sortie des applications. Changer de mode annule l'examen précédent et obtient un nouveau condensat ; la confirmation reste désactivée tant que l'examen de remplacement est en cours de chargement, incomplet ou non pris en charge par le contrôleur. Un lecteur peut inspecter le même inventaire mais ne peut exécuter aucun des deux arrêts. Les conteneurs conservés restent visibles dans les diagnostics d'exécution même lorsque le statut des applications est **Arrêté**. Aucun des deux modes n'efface la release sélectionnée, et tous deux désactivent la reprise automatique des applications jusqu'à un démarrage explicite.

L'identifiant sélectionné exprime une intention de lancement. La santé actuelle des applications et toute preuve de release issue du propriétaire décrivent l'exécution réelle. Un enregistrement de transfert ou un identifiant sélectionné ne suffit pas à établir que chaque processus en cours d'exécution a chargé cette release. Voir [Épingler une stack locale](./releases.md#pin-a-local-stack) pour la CLI et les limites de récupération des données.

### Journaux {#logs}

La visionneuse globale inclut les journaux d'applications locaux et répliqués. Sélectionnez un identifiant d'application exact et, éventuellement, un nœud distant enregistré. Par défaut, le journal du démon reste affiché ; choisir **Toutes les applications** supprime ce filtre d'application.

**Nœuds → Diagnostics → En cours d'exécution sur ce nœud → Journaux** transfère à la fois l'application et le nœud du registre vers `/logs?app=…&node=…`. Cela fonctionne pour les applications dont le projet de production n'est pas enregistré sur la machine locale. Les mêmes diagnostics affichent le verdict de santé et les vérifications individuelles de chaque application, séparément de l'état de son processus : un processus en ligne peut tout de même avoir une file de messagerie défaillante.

Les diagnostics signalent le transport RPC, l'authentification, la fraîcheur des battements de cœur et le délai de nouvelle tentative séparément du retard de réplication et des acquittements. Les échecs de lecture conservent leur cause au lieu d'apparaître comme une file vide ou un nœud non examiné. Les réparations historiques affichent séparément les compteurs vérifiés et restaurés ; un journal de réconciliation illisible reste un avertissement. La même interprétation est disponible via `omnitron node check <id>` ; voir [diagnostics opérationnels](./diagnostics.md#rpc-connection-and-replication).

Les diagnostics séparent le canal de réplication du relais de télémétrie optionnel. Chaque nœud mis à jour expose son observation de relais : un contrôleur peut signaler un agrégateur de base de données local ; un worker signale explicitement **non applicable** et pointe vers la réplication durable. Un point de terminaison manquant sur un backend plus ancien reste **indisponible**, tout comme les erreurs d'authentification et de connectivité. La CLI et la Console interprètent le même contrat ; une absence ne devient jamais une mesure saine ou sans perte inventée.

Le mode en direct interroge `OmnitronLogs.streamLogs` ; les plages horaires et les pages plus anciennes utilisent `queryLogs`. Les deux appliquent les mêmes filtres de nœud, d'application, de niveau et d'étiquette. La pagination de l'historique fige les bornes `from` et `to` et relit la ligne de délimitation sur chaque page ; si l'historique se décale sous le curseur, la Console vous invite à actualiser plutôt que d'ignorer ou de dupliquer des entrées. L'effacement des filtres conserve les paramètres d'URL du projet et de la pile sélectionnés. La recherche par application, nœud et message reste visible. **Filtres** développe les étiquettes, les niveaux, les plages horaires et la commande CLI copiable ; son compteur indique les groupes de filtres avancés actifs même lorsque le panneau est replié. Replier ce panneau ne réinitialise pas la requête. Les messages occupent une ligne distincte sur les écrans étroits et se déploient avec Entrée, Espace ou un pointeur, y compris pour les entrées sans métadonnées structurées. Les couleurs du texte et de la gravité suivent le thème clair ou sombre actif.
La recherche correspond au texte littéral du message dans les enregistrements stockés. Le filtre de niveau correspond exactement à chaque niveau sélectionné dans les vues en direct et historiques. Choisissez `unknown` pour trouver les messages dont la source n'a fourni aucune gravité reconnaissable. Pour obtenir la même sélection sur un nœud distant, utilisez `omnitron logs <app> --node <node> --level unknown`. Un filtre CLI hiérarchique tel que `--level warn` inclut également les gravités supérieures. Déployez une ligne pour inspecter son nœud source, ses métadonnées structurées et — lorsqu'un `traceId` est présent — accéder directement à cette trace distribuée dans **Traces** sans perdre vos filtres de journaux.

Le bouton de copie fournit `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` pour la portée application/nœud sélectionnée. Les filtres de recherche, de niveau et de temps ne sont pas inclus dans cette commande de base ; l'option CLI `--grep` est une expression régulière. Utilisez **Effacer les filtres** pour supprimer les filtres de journaux actifs sans perdre l'espace de travail sélectionné.

Les administrateurs dont le rôle inclut `OmnitronTelemetry.previewReset` et `OmnitronTelemetry.resetHistory` voient également **Réinitialiser l'historique** dans **Journaux**. La confirmation utilise `ReviewDialog` de Prism avec une phrase de confirmation à saisir (`RESET LOGS` ou `RESET BOTH`) et propose **Vérifier le journal d'audit** si la réponse de confirmation est perdue, conformément à [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métriques {#metrics}

**Métriques** utilise des graphiques Prism pour le CPU et la mémoire résidente, avec des fenêtres de 5 minutes, 15 minutes et 1 heure. Les intervalles correspondent respectivement à des moyennes sur 10 secondes, 30 secondes et 1 minute. Les étiquettes temporelles utilisent le fuseau horaire local du navigateur ; les valeurs en octets utilisent les unités binaires (KiB, MiB, GiB). Le CPU n'est pas plafonné à 100 %.

Dans l'espace de travail système, les cartes résument les processus du contrôleur. Dans un projet, elles dénombrent les applications de ses piles sélectionnées, en utilisant le même inventaire que **Applications**. Les historiques conservent l'identité de la métrique, de l'application et du nœud émetteur. Les alias de piles distantes sont résolus à partir des déploiements de piles et du registre des nœuds ; un nom d'application identique sur une autre machine n'est pas inclus. Les totaux par application sont affichés par défaut ; les lignes des processus enfants sont activables à la demande et ne doivent pas être ajoutées aux totaux parents.

- Sélectionnez une puce de série avec le pointeur ou le clavier pour la masquer ou l'afficher, et comparez directement les sources CPU et mémoire étiquetées (y compris avec des lectures compactes accessibles sur les écrans mobiles).
- **Données** ouvre un tableau navigable au clavier présentant la dernière valeur, la moyenne, le pic, le nombre d'échantillons et l'heure du dernier échantillon. La moyenne et le pic décrivent les intervalles retournés, et non les extrema bruts au niveau des événements.
- Les intervalles manquants interrompent la courbe. Une fenêtre vide et une requête en échec ont des états distincts ; les actualisations échouées conservent le graphique précédent avec un avertissement visible.
- **En direct** contrôle l'interrogation toutes les 10 secondes. L'actualisation manuelle reste disponible. Changer de portée ou de fenêtre charge cette sélection une fois, même lorsque le mode En direct est en pause.
- L'ingestion des journaux s'applique explicitement à l'ensemble du démon. Le panneau optionnel **Stockage des journaux** affiche les compteurs cumulés pour tous les projets, indépendamment de la fenêtre temporelle sélectionnée. L'analyse de ce stockage ne s'exécute que lorsqu'il est déployé, au maximum une fois par minute automatiquement.
- Les administrateurs disposant de `OmnitronTelemetry.previewReset` et `OmnitronTelemetry.resetHistory` peuvent ouvrir **Réinitialiser l'historique** depuis **Métriques** pour prévisualiser et tronquer l'historique des métriques du contrôleur (`RESET METRICS` ou `RESET BOTH` dans `ReviewDialog`), avec **Vérifier le journal d'audit** disponible si la réponse est inconnue.

Utilisez le [Générateur de tableaux de bord](#dashboard-builder) dans l'un ou l'autre espace de travail pour composer des panneaux. **Métriques** et **Générateur de tableaux de bord** partagent un même lecteur d'historique, de sorte que modifier la plage horaire ne réinterroge pas l'inventaire des processus, les compteurs de journaux ni l'état du stockage.

### Topologie {#topology}

L'action **Espace de travail** ouvre l'[éditeur de cibles](./topology.md) : brouillons versionnés, validation de placement, panneau **Capacité des réplicas** (avec **Ajouter des réplicas au brouillon** lorsque le champ `capacity` de la pile est déclaré), preuves de connexion et acceptation vérifiée. Les cibles acceptées sont distinctes de la configuration de déploiement et de redémarrage ; les migrations à l'exécution ne sont pas effectuées par l'éditeur.

`/topology` est un diagramme de déploiement construit à partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` et `OmnitronInfra.listContainers`. Il présente les machines, les applications, les services provisionnés et la passerelle de la pile sélectionnée. Les arêtes représentent les relations de propriété et de dépendance déclarées entre services, et non le trafic réseau observé. Une lecture incomplète est explicitement étiquetée.

Le graphe s'ouvre à une échelle lisible (100 % lorsqu'une carte tient à l'écran), plutôt que de réduire chaque déploiement pour le faire entrer dans la fenêtre. Les cartes Prism compactes affichent un nom, un état et les mesures clés ; les listes de processus, les identifiants d'images et la configuration complète restent dans l'inspecteur. Les graphes de dépendances utilisent des couloirs consommateur/fournisseur avec une gouttière de routage dégagée ; sur les écrans étroits, ils passent sur une seule colonne. Les graphes sans preuve de dépendance utilisent une grille compacte. L'inspecteur Connexions explique la preuve associée à chaque lien.

La barre d'outils propose la recherche de nœuds, les vues graphe et liste, le zoom, le verrouillage du placement, le plein écran et l'actualisation. **Ajuster le graphe** affiche tous les nœuds. Cliquez sur le pourcentage pour revenir à une échelle lisible. Faites glisser le canevas pour effectuer un panoramique, pincez pour zoomer ou maintenez Ctrl/Commande tout en faisant défiler pour zoomer. Lorsque le canevas a le focus, les touches fléchées déplacent la vue, `+` et `-` zooment, `0` ajuste le graphe et `1` restaure une vue lisible. La minicarte dispose d'une marge autour de sa zone d'affichage et apparaît lorsque le canevas dispose de suffisamment d'espace, y compris lorsqu'un inspecteur est ouvert.

Faites glisser une carte pour la repositionner. Une carte ayant le focus se déplace avec les touches fléchées. Maintenez Maj enfoncée pour la déplacer davantage. **Verrouiller la position des nœuds** empêche tout déplacement accidentel. Les placements sont conservés entre les interrogations périodiques et les rechargements dans ce navigateur pour le projet et la pile sélectionnés. **Disposer les nœuds** efface ces placements et restaure la disposition adaptative. Rechercher ou sélectionner un nœud le place dans la vue à une échelle lisible. Déplacer une carte ne modifie que sa position sur la carte.

Les liens déclarés utilisent des ports distincts et contournent les cartes intermédiaires. Les dépendances partagées empruntent des tracés séparés. Les connexions entre cartes d'une même colonne utilisent l'espace libre à côté d'elles. Les canevas larges placent les groupes de déploiement côte à côte. Les écrans étroits présentent une seule colonne. Sélectionnez un nœud pour mettre en surbrillance ses liens immédiats ou choisissez **Isoler les liens** pour les isoler. Ouvrez **Connexions** pour consulter les preuves enregistrées. Si une carte bloque un tracé, sa relation reste accessible dans cette liste.

La sélection d'un nœud ouvre un inspecteur à côté du graphe sur les fenêtres larges et un panneau modal sur les fenêtres étroites. Les onglets Prism proposent les vues disponibles : vue d'ensemble, connexions, configuration, métriques et journaux. L'historique CPU/mémoire des applications locales provient du service de métriques, et non d'échantillons générés à l'ouverture du panneau. Les mesures se mettent à jour au fil des interrogations ; changer de portée efface l'ancienne sélection. Une capacité d'hôte inconnue n'est pas affichée sous forme de jauge. Les contrôles locaux du cycle de vie respectent les autorisations de la Console ; les applications distantes restent gérées via la pile qui les possède.

### Conteneurs {#containers}

`/containers` dans l'espace de travail Omnitron affiche l'inventaire Docker de ce contrôleur, y compris les conteneurs du plan de contrôle et les conteneurs non attribués. Dans un projet, **Toutes les piles** affiche les conteneurs locaux appartenant à ce projet et pointe vers ses piles distantes. La sélection d'une pile locale restreint le tableau à ses étiquettes de propriété enregistrées. **Total local** compte les lignes dans cette portée.

La sélection d'une pile distante ou en cluster affiche l'infrastructure en lecture seule regroupée par nœud, avec les mêmes observations que la page de détail de la pile. Chaque ligne disponible indique le service et le conteneur, avec ses ports signalés, son cycle de vie, son état de santé et sa configuration. Un nœud peut signaler un inventaire vide. Un inventaire indisponible indique sa couverture et toute raison signalée. Déployez **Services configurés** pour inspecter les déclarations dont l'état d'exécution n'a pas encore été observé.

L'accès direct charge les emplacements de pile manquants via le store de projet partagé. Les emplacements inconnus affichent un état de chargement ; les lectures échouées expliquent l'échec et proposent Réessayer. La page ne considère jamais des métadonnées de pile indisponibles comme la preuve qu'aucune pile distante n'existe. La barre d'état assure l'actualisation continue, et les lecteurs concurrents partagent une seule requête.

L'inventaire affiche l'état observé, l'image, la santé, les ports publiés et la portée. **Non signalé** n'établit pas l'état de santé, et **Non prêt** inspecte la dernière sonde native du conteneur (`probeIssue`) indépendamment de la santé Docker agrégée. Ouvrez **Vérifier l'espace** pour inspecter les marges des volumes hôtes, les limites d'écriture MinIO (avec des garde-fous contre les instantanés expirés afin qu'aucune estimation obsolète ne puisse être réutilisée) et les réservations de lots de stockage actives ou en pause. Inspectez les journaux depuis une ligne. Le démarrage, l'arrêt, la suppression et le chargement des journaux lient chaque mutation à l'identifiant Docker exact du conteneur examiné (`expectedContainerId`), affichent la progression sur le conteneur concerné, réconcilient les réponses non confirmées entre les actualisations et empêchent les actions concurrentes en double afin qu'un clic obsolète ne puisse pas agir sur un conteneur recréé. Après une requête de cycle de vie, la Console actualise l'inventaire observé avant d'autoriser une autre action. Un délai d'attente dépassé ou un RPC déconnecté signifie que l'acquittement est indisponible : l'opération a peut-être déjà abouti. La Console affiche cette incertitude et ne rejoue jamais la mutation automatiquement. Si l'actualisation échoue également, le tableau conserve le dernier inventaire avec une erreur de lecture distincte ; inspectez l'état actuel avant de réessayer. Les autres échecs conservent leur motif signalé. Les actions de cycle de vie restent soumises aux rôles et à la propriété. Un indicateur **Lecture seule** explique les restrictions de cluster ou de plateforme ; placez le focus dessus pour en inspecter la raison.

### Déploiements {#deployments}

Ouvrez **Déploiements** dans l'espace de travail système pour voir les transferts et les démarrages enregistrés entre les projets. Choisissez un projet ou une pile pour filtrer le tableau. Une pile enregistrée avec un propriétaire connu renvoie vers la pile de ce projet. Ouvrez **Piles** pour inspecter son état actuel, **Versions** pour sélectionner un build ou **Audit** pour consulter l'historique complet des événements.

Le tableau par défaut affiche le dernier démarrage enregistré par pile, y compris sa source, son acteur et sa version lorsqu'ils sont enregistrés. Cela ne prouve pas ce qui est en cours d'exécution actuellement. Le tableau distinct des applications héritées conserve les anciens enregistrements, dont les libellés de version demandés et les statuts de réussite n'établissaient pas un déploiement d'artefact. Son ancien chemin de mutation est désactivé tant en RPC que dans la Console ; utilisez le workflow version/pile pour déployer ou revenir à une version précédente.

Les observations de transfert suivent le projet et la pile sélectionnés, y compris les configurations importées. Chaque ligne indique le nœud, l'application, la dernière phase et le message de diagnostic. **Détails du transfert** expose l'identifiant d'opération, l'horodatage d'observation et tout identifiant de version. Une observation obsolète ou interrompue indique que la complétion est inconnue. Les contrôleurs plus anciens peuvent renvoyer des observations non attribuées, qui disposent d'une liste extensible distincte. La page ne demande que les vues autorisées pour l'utilisateur actuel. La CLI expose les mêmes observations via `omnitron stack progress`.

### Alertes {#alerts}

Ouvrez **Alertes** dans la navigation globale pour afficher les alertes sur l'ensemble des espaces de travail. Lorsque la barre d'état affiche un nombre d'alertes déclenchées, sélectionnez-le pour accéder directement à **Alertes actives** à l'adresse `/alerts#firing`. Cela fonctionne également depuis un espace de travail de projet. Le lien de la barre d'état nécessite l'autorisation de lire le résumé des alertes, les alertes actives et les règles.

Les notifications de bureau et sonores utilisent l'autorisation de lecture des alertes actives. La première lecture réussie enregistre ce qui est déjà déclenché. Les alertes suivantes d'une gravité supérieure ou égale à celle sélectionnée dans **Paramètres** peuvent vous notifier depuis n'importe quelle page, compris un onglet en arrière-plan. La révocation de l'accès ou la déconnexion supprime les lectures en attente. Une session nouvellement autorisée démarre avec sa propre liste d'alertes actives.

La liste active affiche jusqu'aux 100 alertes déclenchées les plus récentes, avec leur gravité, leur message et leur heure de déclenchement. Une alerte acquittée reste dans la liste jusqu'à sa résolution. Si les alertes disparaissent avant que vous n'ouvriez le lien, la section indique qu'il n'y a aucune alerte active. L'acquittement d'une alerte et la modification de sa règle nécessitent chacun l'autorisation correspondante ; les mises à jour et suppressions de règles transmettent un `expectedRevision` optimiste afin que les modifications concurrentes échouent proprement au lieu de s'écraser silencieusement.

Un panneau latéral unifié **Notifications** (construit avec `NotificationCenter` de Prism) regroupe les notifications d'alerte et de flux dans un seul fil et synchronise les accusés de lecture privés par compte entre les onglets via `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` et l'événement push `daemon.inbox_changed`. Les boîtes de dialogue de révision utilisent `ReviewDialog` de Prism afin que les en-têtes et les actions de confirmation restent visibles lors du défilement de longs inventaires.

### Pipelines {#pipelines}

Ouvrez **Pipelines** pour modifier les définitions et **Exécutions** pour inspecter les étapes d'une exécution enregistrée. L'espace de travail sélectionné filtre les définitions selon leurs cibles actuelles et les exécutions selon les cibles enregistrées lors de l'admission ; vous pouvez rechercher directement des exécutions et inspecter le nom d'automatisation d'origine de chaque exécution ainsi que sa portée cible. Une définition ayant des cibles dans plusieurs piles apparaît dans chaque espace de travail correspondant. Un reçu hérité ne comportant qu'un projet apparaît sous **Toutes les piles** pour ce projet. Depuis une exécution interrompue, utilisez **Inspecter les reçus distants** pour vérifier la cible ou **Continuer les étapes restantes** pour reprendre le travail révisé.

### Traces {#traces}

`/traces` est la visionneuse de traces distribuées à portée système, alimentée par `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` et `OmnitronTraces.getServiceMap`. La navigation depuis le `traceId` d'une entrée de journal ouvre et charge directement les traces correspondantes en une seule requête tout en préservant le contexte de navigation. Les appels RPC de liste et de cartographie des services s'exécutent en parallèle via `Promise.allSettled` avec une interrogation toutes les 15 secondes (et une actualisation manuelle via le bouton de la barre d'outils ou `R`), de sorte qu'un échec sur un point de terminaison affiche un avertissement sans vider l'autre vue.

Filtrez la liste des traces récentes (jusqu'à 50 traces correspondantes, paginées via `AdminDataTable`) par **Service**, **Opération** et **Durée min. (ms)**, ou réinitialisez tous les filtres en un clic. Le déploiement d'une ligne de trace ouvre sa hiérarchie **SpanWaterfall** affichant le service de chaque span, son opération, sa barre chronologique relative, sa durée et son badge d'état `ok` / `error`. À côté de la liste, **Carte des services** présente sous forme de tableau le nombre d'appels source vers cible, la latence moyenne et le pourcentage d'erreurs (mis en évidence lorsque le taux d'erreur dépasse 5 %).

### Nœuds {#nodes}

`/nodes` — inventaire des nœuds de la flotte. Par nœud :
- Statut, nom d'hôte, horodatage de dernière activité.
- Barre de disponibilité (90 jours de segments vert/jaune/rouge — alimentée par `getUptimeBar`).
- L'heure du dernier contrôle de santé enregistré s'actualise avec le statut du nœud, indépendamment de l'agrégation historique plus lente. Une lecture d'historique indisponible conserve la dernière preuve et affiche un avertissement.
- Test de connectivité SSH.
- Actions par nœud : drainer, supprimer, modifier.
- La modification de l'hôte, du port SSH, de l'utilisateur ou de la méthode d'authentification d'un nœud efface tout brouillon d'identifiant SSH saisi et bloque **Enregistrer** tant qu'une clé répertoriée ou un mot de passe n'est pas explicitement sélectionné pour la nouvelle destination ; les clés découvertes ne sont jamais sélectionnées automatiquement. Renommer un nœud conserve ses identifiants stockés. Le remplacement d'une clé chiffrée nécessite soit une nouvelle phrase secrète, soit de cocher explicitement l'option permettant de supprimer la phrase secrète stockée. La perte d'accès à la découverte de clés n'efface que les champs de clé et de phrase secrète.
- **Diagnostiquer** signale la participation au cluster, les applications de nœud défaillantes (en faisant expirer les contrôles de préparation obsolètes plutôt qu'en présentant d'anciennes réussites comme actuelles) et les opérations de destinataire annoncées par ce backend ; les filtres de nœuds défaillants conservent le focus lors de l'investigation de diagnostics ciblés. L'absence de preuve de participation provenant d'un démon plus ancien est affichée comme inconnue.

Dans **Nœuds → Mises à jour des backends gérés**, un administrateur choisit le build et l'ordre des serveurs. **Préparer depuis le catalogue du contrôleur** distribue un runtime scellé correspondant à chaque serveur. La préparation renvoie immédiatement un lien et affiche la progression de la qualification. Passez en revue le candidat, le propriétaire et la cible de retour arrière de chaque serveur avant de choisir **Appliquer le plan révisé**. Les observateurs peuvent rouvrir le reçu pour voir ce qui s'est terminé et où l'exécution s'est arrêtée. Consultez [transfert de flotte](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) pour la mise en zone de transit des artefacts, les commandes CLI et la récupération.

### Sauvegardes {#backups}

Ouvrez **Infrastructure → Sauvegardes** (`/backups`, portée système) pour inspecter la couverture de sauvegarde, les enregistrements d'archives et les reçus d'opérations sans exécuter de mutations. La page nécessite au moins l'une des autorisations `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. **Sauvegardes** (`/backups?tab=archives|operations`) et **Paramètres** (`/settings?tab=sessions|security|notifications`) prennent tous deux en charge les URL `?tab=` pouvant être mises en favoris, l'historique Précédent/Suivant du navigateur et un repli tenant compte des autorisations ; **Paramètres** charge les sessions actives à la demande. Chaque onglet se charge indépendamment à l'ouverture avec un bouton manuel **Actualiser** et masque les lignes précédentes si une lecture échoue :

- **Couverture** (`getBackupStatus`) : avertissements de pause d'admission ou d'opération non confirmée, planifications configurées (prochaine exécution, résultat de la dernière passe, échecs, nombres d'éléments ignorés et exclus), exclusions planifiées et couverture par pile.
- **Archives** (`listBackups`) : tableau consultable par origine, base de données, bucket ou identifiant d'archive avec date UTC et taille, mentionnant explicitement les origines héritées non enregistrées et la portée du corps d'objet.
- **Opérations** (`listOperations`) : reçus de sauvegarde/restauration en attente et révisés, y compris les identifiants d'opération et les états `Reviewed · outcome still unknown`.

Les enregistrements d'archives et les noms de planification affichés proviennent de l'index du contrôleur ; ils ne vérifient pas l'accessibilité de la destination et ne prouvent pas la disponibilité de la restauration. Utilisez [`omnitron backup`](./cli.md#backups) pour les mutations et la récupération opérationnelle.

### Projets {#projects}

`/projects` est le registre de projets à portée système, actualisé toutes les 15 secondes tant que l'onglet est visible et reflété par le sélecteur d'espace de travail de l'en-tête. Recherchez les projets enregistrés par nom ou par chemin ; chaque carte affiche le nom complet du projet et son identifiant de registre, le nombre de piles actives par rapport au total des piles enregistrées (en distinguant les sources de configuration principales et importées), le chemin absolu du répertoire, les piles activées et l'ancienneté de l'enregistrement ; la sélection de la carte ouvre l'espace de travail de ce projet. Les modifications d'enregistrement protègent contre les révisions obsolètes lorsque les métadonnées du projet changent de manière concurrente.

Les actions disponibles suivent les autorisations `OmnitronProject` :

- **Créer un projet** (`reviewProjectCreation` et `createProject`) — génère un projet de démarrage révisé.
- **Ajouter un projet existant** (`addProject`) — enregistre un répertoire de dépôt existant contenant une configuration Omnitron (après prévisualisation avec `omnitron init --existing --check`).
- **Importer des piles** (`importConfiguration`) — rattache les configurations de pile des sous-répertoires au projet sélectionné.
- **Paramètres du projet** (`updateProject`) — met à jour le chemin du dépôt enregistré et répertorie les configurations de pile rattachées.
- **Supprimer l'enregistrement** (`removeProject`) — désenregistre le projet sans supprimer aucun fichier ni aucune ressource conservée sur le disque, en affichant les motifs de blocage (y compris `runningStacks > 0`) lorsque la suppression est bloquée.

### Système {#system}

Ouvrez `/system` pour inspecter l'hôte qui exécute un daemon. **Host** sélectionne le daemon connecté ou un nœud de maillage enregistré lorsque votre rôle autorise les lectures à distance. Le nœud sélectionné et l'onglet de détail figurent dans l'URL. Chaque relevé identifie l'hôte émetteur, l'heure de collecte et la durée. **Live** interroge toutes les cinq secondes tant que l'onglet est visible. Mettez-le en pause pour comparer les valeurs ou utilisez **Refresh system snapshot** pour effectuer une observation ponctuelle.

Dans Omnitron 0.4.15, **Inspect storage** ouvre les relevés matériels lorsque l'hôte sélectionné signale une défaillance. Dans l'onglet **Storage**, l'état matériel et la capacité du système de fichiers restent visibles indépendamment. Vous pouvez voir combien de membres du miroir sont synchronisés même lorsqu'un système de fichiers dispose d'un espace libre abondant. Voir [Diagnostiquer un miroir dégradé](diagnostics.md#host-storage-health).

Le contrôleur demande au nœud sélectionné son propre instantané sur le maillage authentifié. Les deux extrémités doivent prendre en charge cette lecture. Si un nœud plus ancien refuse l'identifiant de maillage, la page indique le nom du nœud et la permission à vérifier. Un lecteur peut sélectionner un nœud. L'identifiant du nœud ne peut répondre que pour son propre hôte.

La charge CPU, la mémoire engagée, le point de montage le plus rempli et le débit réseau partagent un résumé compact. **Overview** inclut la durée de fonctionnement de l'hôte et du daemon, la mémoire des processus, la version de compilation signalée et la charge dépliable par cœur. **Storage** répertorie tous les points de montage signalés par taux d'utilisation avec leurs octets disponibles. **Network** répertorie les interfaces externes signalées avec les deux familles IP et la vitesse de liaison. Sur les pairs mis à jour, le débit agrège les interfaces externes actives dès que des échantillons sont disponibles. Les pairs plus anciens signalent leur périmètre d'échantillonnage réseau d'origine.

Un instantané partiel nomme chaque collecteur manquant et sa raison. Un pair indisponible conserve sa dernière observation accompagnée d'un avertissement. Changer d'hôte efface le relevé précédent. Un instantané datant de plus de 15 secondes est marqué comme obsolète. Une horloge distante en avance de plus de 15 secondes est signalée séparément. La CLI et les agents peuvent obtenir le même instantané avec `omnitron --json system --node <id>`.

### Constructeur de tableaux de bord {#dashboard-builder}

Ouvrez `/dashboard-builder`, sélectionnez un tableau de bord, puis choisissez **Edit layout**. **Add panel** vous permet de choisir les compteurs d'applications et les totaux de ressources, l'historique CPU ou mémoire conservé, les échecs et redémarrages, l'environnement d'exécution du contrôleur ou les alertes actives. Définissez le titre, la largeur et, éventuellement, le nom exact de l'application. Un panneau d'application suit le projet et la pile sélectionnés. Les panneaux du contrôleur identifient explicitement leur portée.

Utilisez les options d'un panneau pour le modifier, le déplacer vers l'avant ou vers l'arrière (y compris par déplacement direct au clavier avec protection contre les conflits en cas de modifications concurrentes de la disposition) ou le supprimer. Ces actions fonctionnent au clavier. Les cartes se réorganisent sur une seule colonne sur les écrans étroits. L'action **Data** d'un graphique ouvre les observations exactes sur lesquelles il repose. Les graphiques historiques utilisent les échantillons conservés avec leur horodatage d'origine. Les échantillons manquants laissent des espaces vides. Une source indisponible ou une permission manquante s'affiche sur le panneau concerné. Une requête d'alerte en échec ne peut pas se transformer en un décompte nul.

Lorsque **Live** est en pause, la sélection d'une autre source de données ou fenêtre d'historique effectue une lecture unique. **Refresh** demande une nouvelle observation.

**Dashboard options → Settings** modifie le nom, l'intervalle d'actualisation et la fenêtre d'historique. **New dashboard** crée un tableau vierge. **Duplicate** crée une disposition indépendante. **Export layout** et **Import layout** transfèrent un fichier JSON versionné d'un navigateur à l'autre. Les importations valident la disposition et créent un tableau de bord distinct. Les modifications de disposition sont enregistrées dans ce navigateur. Si le stockage refuse une écriture, exportez la disposition de la session avant de fermer. Le document contient les définitions des panneaux et les filtres. Les mesures et les permissions proviennent de la Console réceptrice.

### Paramètres {#settings}

`/settings` utilise quatre onglets Prism pour le compte connecté et les préférences d'alerte locales au navigateur :

- **General** — affiche le profil du compte actuel (nom d'utilisateur, nom affiché, rôle, identifiant utilisateur) à côté de la carte **Backend runtime** (`BackendRuntimeCard`).
- **Security** — changement de mot de passe en libre-service validé côté client avec `consolePasswordError` avant d'appeler `OmnitronAuth.changePassword`.
- **Sessions** — répertorie les sessions actives depuis `OmnitronAuth.getActiveSessions`, marque la session `current`, révoque individuellement les sessions autres que la session courante via `OmnitronAuth.signOut` et propose **Revoke All Others** lorsque plus d'une autre session est active.
- **Notifications** — interrupteurs locaux au navigateur (`localStorage`) pour les notifications de bureau (demandant la permission `Notification` du navigateur à l'activation), les alertes sonores et le seuil de gravité minimal (`ALERT_SEVERITIES` : `info`, `warning`, `critical`).

La sélection du thème (**Light**, **Dark**, **Use system theme**) se trouve dans le menu **Account** de l'en-tête plutôt que dans un onglet distinct des paramètres.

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

Le jeton d'accès est conservé dans `sessionStorage` sous la clé `omnitron_token` (via `SessionTokenStorage` de Prism). La déconnexion l'efface et appelle `OmnitronAuth.signOut({ sessionId })`. Les méthodes `signIn`, `validateToken`, `validateSession`, `refreshSession` et `signOut` déclarent un accès de transport anonyme. Les identifiants de session restent des justificatifs au porteur ; la déconnexion authentifiée vérifie en plus la propriété de la session.

## RBAC dans l'interface utilisateur {#rbac-in-the-ui}

L'application web utilise les trois rôles humains du daemon (`viewer`, `operator`, `admin`) via `OmnitronAccess.describe()`. La réponse est construite à partir des décorateurs RPC actifs et des règles d'autorisation. Il n'existe aucune matrice de rôles maintenue indépendamment dans le navigateur.

| Surface | Comportement |
| --- | --- |
| Navigation et pages protégées | Ne s'affichent que lorsque la méthode de lecture sous-jacente est accordée (`/audit` requiert à la fois `OmnitronAudit.available` et `OmnitronAudit.list` ; `/pipelines` du projet requiert `OmnitronPipelines.listWorkspace` ; `/backups` requiert n'importe quelle autorisation de lecture `OmnitronBackups`) |
| Contrôles de mutation et boîtes de dialogue | Sont masqués lorsque la capacité RPC correspondante est absente |
| Accès | Affichent les autorisations de méthodes du compte actuel ; les contrôles de compte administrateur requièrent leurs propres autorisations |
| Espace de travail SSH | Réservé aux administrateurs, avec vérifications de session active et de propriété à chaque opération |
| Paramètres | Préférences du compte et de la session actuels, ainsi que changement de mot de passe |

`useAccess()` et `Can` consomment des capacités typées `service.method` ; `AccessBoundary` utilise l'entrée d'authentification par garde uniquement de Prism. Une vérification manquante ou échouée n'accorde aucun droit. Le daemon applique indépendamment chaque requête. Voir [Accès à la Console](./access.md) pour les limites et les points d'extension.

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

Les canaux sont validés par rapport à `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc. — les noms inconnus renvoient `400 Bad Request`), et `unsubscribe()` ne prend aucun argument car il libère l'abonnement du pair appelant. La Console utilise deux transports pour une même API Netron. Les appels typés tels que `OmnitronLogs.queryLogs` et `OmnitronNodes.getKernelRollout` utilisent le transport HTTP sous `/netron/` (en distinguant les coupures de transport ambiguës des échecs confirmés grâce à `isLostRpcAcknowledgement` depuis `@omnitron-dev/omnitron/dto/services`). Les événements poussés utilisent le transport WebSocket sur `/ws`. Le navigateur authentifie son pair Netron et s'abonne via `OmnitronEvents`.

L'application web s'abonne via un unique `DaemonWsClient` (`src/netron/ws-client.ts`) qui alimente le magasin temps réel partagé. La barre d'état maintient un abonnement tout au long de la session authentifiée dans la Console, y compris lors d'un accès direct à Access, Files ou Terminal. Les abonnements des pages partagent la même connexion ; quitter une page ne déconnecte pas la barre d'état.

**Live** signifie que l'authentification et l'abonnement aux événements ont tous deux réussi. **Polling** signifie que le mode push est indisponible et qu'une interrogation bornée fournit les mises à jour. La libération du dernier consommateur réinitialise immédiatement l'état de connexion ; une page précédemment connectée ne peut pas laisser un indicateur Live obsolète derrière elle. La déconnexion et les sessions révoquées ferment leurs abonnements. Ces règles s'appliquent à chaque rôle autorisé.

## Modes de compilation et d'exécution {#build--run-modes}

### Mode développement {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Le client RPC utilise une `baseUrl` relative, de sorte que le serveur de développement Vite relaie les requêtes vers le daemon (voir `vite.config.ts`) : `/netron/*` → `http://localhost:9801` (HTTP du daemon) et `/ws` → le transport WebSocket Netron du daemon sur `:9802`. Le daemon doit déjà être en cours d'exécution (`omnitron up`).

Le serveur de développement écoute délibérément sur `9810`, en dehors de la plage `9800`–`9803`. Il demandait auparavant le port `9802` — le port WebSocket du daemon — et ne pouvait donc pas démarrer tant que le daemon auquel il est censé s'adresser était actif, tandis que son propre proxy `/ws` bouclait sur lui-même. Connectez-vous avec le même compte que celui utilisé pour la version de production — la migration `001_initial_schema` initialise un unique utilisateur `admin` avec le mot de passe `admin` au premier démarrage du daemon, et ce mot de passe doit être modifié dans **Settings → Security** avant toute exposition externe. Le démarrage de la Console bascule sur la boucle locale tant que cet identifiant initial reste actif. Un nœud maître refuse l'enregistrement public TCP/HTTP/WebSocket tant que la vérification des identifiants ne confirme pas que l'identifiant initial n'est plus accepté ; une vérification indisponible refuse également la publication.

### Build de production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Le bundle compilé est généré dans `webapp/dist/`. Il n'est **pas** servi directement par le daemon — `omnitron webapp start` lance un conteneur `omnitron-nginx` qui monte `dist/`, le sert sur `:9800` et agit comme proxy inverse pour `/netron/*` vers l'écouteur HTTP du daemon (`:9801`) et `/ws` vers son transport WebSocket (`:9802`).

Un conteneur nginx en cours d'exécution peut lire ce répertoire directement. Pour valider des modifications pendant que la Console sert du trafic, utilisez la [compilation isolée](#publishing-console-updates) depuis la racine du dépôt Omni. Le répertoire de sortie doit être nouveau.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activez le backend et le frontend ensemble lorsqu'une modification ajoute des services RPC. `OmnitronAccess` et `OmnitronTerminal` sont enregistrés lors du démarrage du maître ; copier les ressources du navigateur ne peut pas les activer. Planifiez le redémarrage du daemon autour des charges de travail supervisées, vérifiez les nouveaux services via la CLI, puis basculez les ressources servies. Conservez le frontend précédent disponible en vue d'un retour arrière.

Avant le redémarrage, consignez le statut de chaque application et l'état des processus enfants, et pas seulement le nombre total de services en ligne. Vérifiez que les exécutables natifs existent toujours, que le graphe de dépendances installé résout l'instance Titan prévue et que les vérifications d'exécution immuables réussissent. Des processus de longue durée peuvent rester sains après que leurs dépendances sur disque sont devenues incompatibles avec un nouveau démarrage.

Préservez le backend, le frontend et la configuration précédents, un instantané cohérent de la base de données, les fichiers de verrouillage et les artefacts de dépendances réels. Une révision source ou un manifeste de hachage ne suffit pas à reconstruire un environnement d'exécution lié en développement et non archivé. Ne remplacez pas l'ancien hachage d'intégrité d'une expérience pour admettre de nouvelles dépendances ; enregistrez une suite distincte et conservez ses résultats précédents.

Après l'activation, vérifiez les permissions effectives avec `omnitron access show`, comparez chaque processus précédemment en cours d'exécution à la ligne de base et contrôlez l'état de santé des applications en plus du statut des processus. Testez les vues `admin`, `operator` et `viewer`, la révocation de session et une connexion SSH vérifiée indépendamment. Vérifiez que les modifications de confiance et les événements du cycle de vie du terminal apparaissent dans l'audit. Supprimez les comptes de test temporaires et fermez les shells de test après la vérification.

### Ouvrir l'application web {#open-the-webapp}

| Commande | Effet |
| ------- | ------ |
| `omnitron webapp build` | Compile le bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Démarre le conteneur `omnitron-nginx` servant les fichiers statiques et la passerelle (`-f`/`--force` le recrée) |
| `omnitron webapp stop` | Arrête et supprime le conteneur nginx |
| `omnitron webapp status` | Indique si le conteneur de la console est en cours d'exécution / sain |
| `omnitron webapp open` | Ouvre l'application web en cours d'exécution dans le navigateur du système (la démarre d'abord si elle est arrêtée) |

Toutes les commandes de cycle de vie de la Console prennent en charge `--json` avec un unique résultat structuré et sans texte de progression. Un échec de l'étape suivante après un démarrage réussi est signalé avec `outcome: "applied"`, plutôt que de laisser entendre que la Console a été arrêtée de nouveau. Utilisez `omnitron --json webapp status` pour inspecter l'état observé du conteneur ; voir [Sortie CLI et résultats de cycle de vie](./cli.md#webapp-console-ui).

## Sélecteur de projet {#project-switcher}

L'en-tête affiche l'espace de travail désigné par l'URL actuelle. Utilisez le menu des espaces de travail pour revenir à un projet. Ouvrir un lien vers un autre projet vous amène vers le propriétaire de la ressource, même dans un nouvel onglet. Le bouton Précédent du navigateur ramène à l'adresse précédente et à son filtre de stack.

## Données vides et indisponibles {#empty--error-states}

Un inventaire terminé ne contenant aucune entrée affiche un état vide. Un échec de lecture initial affiche son erreur ainsi qu'une action pour réessayer. Lorsqu'un rafraîchissement échoue après une réussite précédente, les pages qui conservent la dernière observation la signalent comme obsolète. Un refus d'accès efface les lectures protégées dans la vue concernée. Une réponse tardive provenant de la vue précédente ne peut pas la réalimenter. Vérifiez l'espace de travail actuel et les permissions avant de réessayer.

## Caractéristiques de performance {#performance-characteristics}

- **Découpage de code (code-splitting)** — chaque page est chargée avec `React.lazy`.
- **HMR** — Vite + SWC ; instantané en développement.
- **Polling et push** — les pages interrogent le démon à intervalle régulier et le store temps réel partagé `zustand` applique les événements poussés ; aucune couche de cache TanStack/React Query. `usePolledResource` et `usePollingEffect` lient le polling dans `useLayoutEffect` (en ne mettant à jour les références de rappel qu'après les rendus validés) afin que React `<Suspense>` déconnecte les minuteurs et mette en pause les lectures en arrière-plan lorsqu'une vue est suspendue ou masquée, tout en maintenant disponibles les lecteurs d'inventaire montés pendant les interrogations en phase de mise en page.
- **WebSocket** pour les abonnés à `OmnitronEvents` — un socket `DaemonWsClient` par onglet.

## Ajouter une nouvelle page {#adding-a-new-page}

1. Placez la page sous `src/pages/` et enregistrez sa route paresseuse dans `src/routes/index.tsx`.
2. Déclarez la portée système ou projet de la page, les permissions RPC requises et la prise en charge du filtre de stack dans `src/routes/navigation.tsx`. La barre latérale, la palette de commandes et le garde de route lisent la même définition. Utilisez le constructeur d'URL d'espace de travail partagé pour les liens vers les ressources.
3. Effectuez les lectures via le service Netron typé dans `src/netron/client.ts`. Réutilisez l'inventaire partagé pour les données du projet et `usePolledResource` pour les lectures rafraîchies indépendamment.
4. Testez l'accès direct par URL, les changements d'espace de travail et le rôle le moins privilégié pouvant utiliser la page.

## Anti-modèles {#anti-patterns}

- **Stocker des secrets dans `localStorage`.** N'y stockez que le jeton d'authentification ; pour les véritables secrets, `OmnitronSecrets` côté démon est l'emplacement approprié.
- **Faire du polling au lieu de s'abonner.** Lorsque `OmnitronEvents` émet déjà le changement, utilisez-le — cela épargne au démon de nombreux allers-retours RPC.
- **Contourner `AuthGuard`.** Chaque route protégée doit être placée sous le wrapper `<AuthGuard>` ; des vérifications d'authentification ponctuelles par page finissent par diverger.
- **Appeler directement le démon avec `fetch`.** Utilisez les proxies de service typés de `src/netron/client.ts` — ils transportent le jeton Bearer et vous fournissent des types de bout en bout à partir des DTO du démon.

## Administration SSH et des rôles {#ssh-and-role-administration}

[Espace de travail SSH](./terminal.md) fournit des onglets de terminal indépendants, une vue scindée, la recherche, la vérification du collage et un cycle de vie CLI/backend partagé via Xec. Il est chargé à la demande et reste monté lors de la navigation après sa première utilisation.

[Accès](./access.md) montre la politique du démon en cours d'exécution à chaque rôle humain. Les administrateurs peuvent créer des comptes, modifier des rôles et révoquer des sessions. Les modifications de compte et leurs lignes d'audit sont validées ensemble ; les requêtes sur l'annuaire des comptes ne renvoient jamais de hachages de mots de passe ni de secrets de second facteur.

## Navigation compacte et défilement {#compact-navigation-and-scrolling}

Les pages de la Console utilisent un unique fil d'Ariane pour la localisation et la navigation. Un titre de niveau 1 masqué et le titre de l'onglet du navigateur conservent le nom de la page pour l'accessibilité. Les éléments parents du fil d'Ariane utilisent le routage côté client, de sorte que la navigation entre les sections préserve les espaces de travail montés et leurs sessions SSH. Les actions de la page restent à côté du fil d'Ariane ; les titres de contenu continuent d'identifier les cartes et les sous-sections.

L'élément actif de la barre latérale identifie la section propriétaire de la ressource ouverte. Les niveaux parents du fil d'Ariane renvoient vers les inventaires que l'opérateur peut lire. Le bouton Précédent du navigateur restaure la page d'origine avec son espace de travail et son filtre initiaux.

L'enveloppe applicative occupe la fenêtre d'affichage disponible. Son en-tête, sa navigation et sa barre d'état restent dans la fenêtre, tandis que les pages ordinaires défilent dans la zone principale. Les volets SSH et le canevas de topologie gèrent leur propre défilement interne. La barre d'état masque progressivement les détails secondaires sur les écrans étroits tout en conservant l'état de la connexion et la santé de l'application. Les jetons de thème Prism fournissent les couleurs d'arrière-plan, de texte, de curseur et de sélection du terminal.


### Retour visuel des opérations {#feedback-for-operations}

Les actions déclenchées par l'utilisateur répondent immédiatement à leur point d'interaction. Le composant partagé `OperationStatus` de la Console affiche le nom de l'opération, le contexte pertinent et le temps d'attente écoulé ; les boutons de chargement MUI empêchent les soumissions répétées. Au bout de dix secondes, le statut indique explicitement qu'il attend toujours une confirmation. Ce sont des indicateurs d'attente, pas des estimations de progression. Les lecteurs d'écran reçoivent le statut de l'opération sans annonce vocale chaque seconde ; les préférences de réduction des animations sont respectées.

La connexion/fermeture SSH, l'ouverture et l'enregistrement de fichiers, les contrôles de transfert, les modifications de comptes et de rôles, les imports de stacks, les lectures/plans/modifications de topologie, l'enregistrement des définitions d'automatisation, le nettoyage des versions et le rafraîchissement manuel des nœuds utilisent ce retour visuel. Les erreurs restent dans la boîte de dialogue ou l'espace de travail où l'opération a été demandée. Les mutations ne sont pas réessayées automatiquement. Un délai d'attente dépassé ne doit pas être présenté comme la preuve que l'opération distante a échoué ou a été annulée.

Pendant un rafraîchissement en arrière-plan, la vue autorisée actuelle peut conserver la dernière lecture réussie. Un rafraîchissement explicite affiche son propre état d'attente. Les transferts conservent la progression en octets et en fichiers fournie par le démon ; un téléversement en attente de publication n'implique pas la réussite finale simplement parce que tous les octets ont été transmis.

Le contrat de conception est le même pour chaque nouvelle action : prise en compte immédiate, état d'attente fidèle, résultat confirmé ou échec exploitable, et détails à la demande. Gardez le retour principal à côté du contrôle déclencheur ; évitez les bannières et boîtes de dialogue redondantes. Une issue inconnue est un état distinct, jamais un succès ni un pourcentage fabriqué. Le focus clavier et les annonces d'état accessibles font partie intégrante de l'action, et non d'un mode d'interaction supplémentaire.

La CLI et les agents doivent recevoir les mêmes catégories de résultats et identifiants de diagnostic que la Console. En HTTP RPC, des erreurs numériques stables distinguent l'accès refusé (403), la perte d'identité (401), les conflits (409) et l'autorité indisponible (503). Ni un indicateur de chargement ni une chaîne d'erreur en anglais ne constituent un contrat d'automatisation.

### Lire un événement de journal développé {#reading-an-expanded-log-event}

Un événement développé prolonge la ligne sélectionnée sur une même surface, avec un fin liseré de niveau et un contexte aligné séparé par de fines lignes de division. Les messages multilignes conservent les sauts de ligne et les jetons longs passent à la ligne dans la fenêtre d'affichage. Sur les fenêtres étroites, le message passe sous son horodatage, son application et son niveau, et les champs de métadonnées s'empilent.

**Entrée** ou **Espace** sur la ligne la développe. **Échap** replie l'événement et redonne le focus au bouton de déploiement. Les champs applicatifs, les heures d'événement et de capture, le flux source, la trace et les étiquettes restent lisibles sans ouvrir de carte JSON. **Événement brut** expose l'enregistrement d'origine complet, y compris la séquence de capture et les métadonnées de réception. **Copier le JSON** copie cet enregistrement et signale les échecs du presse-papiers avec une solution de repli en texte sélectionnable.

### Tableaux, filtres et superpositions {#tables-filters-and-overlays}

Les composants partagés Prism `Table` et `AdminDataTable` contiennent le défilement horizontal à l'intérieur de `TableViewport`. Placez le focus sur une région de tableau nommée pour défiler au clavier ; les lignes dotées de `onRowClick` acceptent également Entrée et Espace sans intercepter les liens ou boutons imbriqués. La pagination reste en dehors des lignes défilantes et se réorganise lorsque son conteneur est étroit. `maxHeight` contraint les lignes, pas la pagination. La Console donne aux tableaux opérationnels larges une largeur minimale lisible au lieu de comprimer leurs colonnes dans la fenêtre.

L'audit est un historique réservé aux administrateurs des actions du plan de contrôle à travers les projets ; le sélecteur d'espace de travail ne le restreint pas. Les filtres de ressource, d'action et d'acteur sont explicites. Chaque ligne affiche un horodatage compact, une action, un résultat et un acteur. Développez-la d'un clic, avec Entrée ou Espace pour lire l'heure exacte, la ressource, l'origine et les détails structurés via le même moteur de rendu de champs que les journaux applicatifs. Échap replie les détails. Les identifiants longs passent à la ligne dans la ligne du tableau.

Les badges d'acteur conservent la distinction entre **Client local** (`omnitron-local`, CLI ou MCP admis via le socket Unix privé), **Système** (action propre du démon), **Service** (un autre principal du plan de contrôle) et **Utilisateur** (un compte de la Console). L'identité complète stockée reste disponible dans les détails ; un badge n'invente pas de nom d'utilisateur et ne fusionne pas des principaux distincts.

**Charger plus ancien** fige la page visible et suit l'ID de la dernière entrée. Le serveur ordonne les égalités d'horodatage par ID et compare les horodatages dans PostgreSQL, afin que la précision inférieure des horodatages en JavaScript ne puisse pas sauter d'enregistrements. **Reprendre** ou **Actualiser** revient à la page la plus récente. Un curseur supprimé nécessite un rafraîchissement ; un historique indisponible n'est pas représenté comme un journal vide en bonne santé. Les détails structurés sont bornés et les identifiants sensibles sont caviardés aussi bien en écriture qu'en lecture, y compris dans les tableaux imbriqués d'anciens enregistrements. Les espaces réservés historiques `[object]` ne peuvent pas récupérer une information qui n'a jamais été stockée.

L'écran Accès utilise un menu compact d'actions sur le compte, une référence des rôles repliable et une recherche de permissions effaçable avec un état explicite en l'absence de correspondance. Les permissions continuent de provenir du démon ; le réagencement visuel ne modifie pas la politique.

Les formulaires et menus héritent des surcharges MUI de Prism. Les boîtes de dialogue remplissent les petites fenêtres d'affichage avec `100dvh` ; leur contenu défile tandis que les boutons d'action restent accessibles. Les libellés de menu longs passent à la ligne, les paires de champs de formulaire s'empilent sur les petites fenêtres et les actions secondaires sur les comptes ramènent le focus clavier à leur déclencheur lors de leur fermeture. Ouvrez une boîte de dialogue de confirmation pour examiner une opération ; le simple fait d'ouvrir un menu ou un formulaire ne l'exécute pas.

La sélection d'espace de travail utilise le même menu MUI et le même espacement Prism que les actions de ligne, les contrôles Select et les menus contextuels. Les groupes de menus ont un espacement symétrique autour des séparateurs, et le menu défile dans la fenêtre d'affichage comme une unique région clavier. Les touches fléchées déplacent la sélection entre les éléments ; Début/Fin atteignent ses extrémités. **Ajouter un projet** ouvre le formulaire d'enregistrement existant et n'est proposé qu'avec `OmnitronProject.addProject` ; ouvrir le formulaire n'enregistre rien.

Exécutez tous les tests de la Console avec `pnpm --dir apps/omnitron/webapp test`. Cette commande inclut à la fois les tests de `test/webapp` et les tests colocalisés de `webapp/src` en utilisant les mêmes alias que la suite du paquet, y compris les vrais points de connexion des nœuds de topologie.

La Console transmet le thème partagé `omnitronTheme` de Prism à `PrismProvider`. Le thème fournit les surfaces claires et sombres, la géométrie des composants et les états d'interaction.

## Espace de travail d'automatisation {#automation-workspace}

Les administrateurs utilisent **Pipelines** pour modifier les dépendances entre tâches, sélectionner les cibles d'exécution et vérifier une définition exacte avant de démarrer une exécution. Ouvrez une exécution enregistrée pour inspecter ses étapes et sa sortie. [Exécution et reprise des pipelines](./automation.md)

**Flows** connecte les sources, les décisions et les sorties. Un administrateur peut tester un événement d'exemple et inspecter l'effet proposé avant d'activer le graphe dans l'espace de travail sélectionné. [Créer un flux d'événements](./flows.md)

**Agent Studio** connecte un opérateur à une équipe via des connecteurs d'abonnement locaux. Dans l'espace de travail système, un entretien peut recommander un modèle de démarrage de projet. Dans un espace de travail projet, la conversation appartient à ce projet et peut être limitée à une seule stack. Les brouillons, pièces jointes et envois en attente restent isolés dans leur conversation d'origine, et les ID de cibles de requête en doublon sont rejetés. L'opérateur examine la proposition. La création de fichiers et le déploiement utilisent les permissions et le processus de validation de leurs services respectifs. [Essayer Agent Studio](./studio.md#try-agent-studio)

## Configuration de la surveillance {#watch-configuration}

La réactivation de la surveillance utilise la dernière configuration de démarrage ou de rechargement acceptée par le démon, y compris une configuration sélectionnée depuis un projet enregistré. Elle ne redécouvre pas une configuration sans rapport à partir du répertoire de travail de l'appelant. Les observateurs de build pour les applications enregistrées apparaissent dans le même état de surveillance que les observateurs de fichiers classiques.

Les lectures de définitions, les builds initiaux et les reconstructions déclenchées par la surveillance résolvent les libellés source et les diagnostics du compilateur relativement au point d'entrée source. Ils ne dépendent pas du répertoire de travail du processus contrôleur. Les sources des paquets de l'espace de travail sont compilées selon la même politique de résolution ; les paquets installés conservent leur identité de dépendance à l'exécution.


## Espace de travail des fichiers {#file-workspace}

[Fichiers](./files.md) fournit deux emplacements de nœud indépendants à onglets, une édition de texte avec vérification de version et des copies durables entre nœuds. Les onglets Prism et les vues tabulaires partagent le shell de la Console ; CodeMirror ne se charge qu'à l'ouverture d'un document. Les fenêtres étroites conservent les deux panneaux derrière un sélecteur A/B. L'exportation par défaut est `/`, limitée par l'autorisation administrateur et le compte système du démon ; la configuration du nœud peut restreindre les racines, les passer en lecture seule ou désactiver l'accès. La sélection d'un répertoire expose des modes explicites de fichier d'archive et d'empaquetage-restauration, avec détection des formats sur les nœuds choisis. La progression du transfert distingue les instantanés, l'encodage, les octets réseau, la restauration et la publication incomplète ; les échecs de nettoyage conservent une action dédiée de nouvelle tentative.


## Contrats d'API partagés {#shared-api-contracts}

La Console et la CLI partagent les contrats réseau exportés par `@omnitron-dev/omnitron/dto/services`. La couverture des sauvegardes, les requêtes d'audit, la santé des nœuds, la progression des déploiements et celle des builds de version sont déclarées dans la couche DTO commune ; les implémentations du démon consomment les mêmes définitions. Les exports de types de service existants restent disponibles par compatibilité. La vérification de types de la Console ne charge ni le démon, ni la base de données, ni les implémentations de services, et un test de non-régression du graphe de compilation garantit cette séparation.

## Publication des mises à jour de la Console {#publishing-console-updates}

Depuis une copie de travail source, `pnpm --filter @omnitron/console build` effectue la vérification de types et le build dans un répertoire temporaire avant la publication. `omnitron webapp build` suit le même chemin. Il ne laisse jamais Vite vider le répertoire servi par nginx.

Les ressources hachées sont admises avant le remplacement atomique du nouveau HTML, tandis que le répertoire monté reste en place. Les URL existantes ne peuvent pas changer de contenu binaire. L'outil de publication conserve au moins trois générations et une période de grâce de sept jours ; le nettoyage ne supprime que les fichiers enregistrés dans son registre de publication dont les octets sont inchangés. Il ne purge jamais de fichiers sans rapport. Le registre et un verrou exclusif d'écriture se trouvent à côté de `dist`, en dehors de la racine web. Un processus de publication interrompu laisse un verrou contenant son PID pour inspection ; vérifiez que le processus est arrêté avant de le supprimer.

L'outil de gel du runtime refuse tout paquet contenant un répertoire `webapp` sans `webapp/dist/index.html`. Incluez la Console précompilée complète avant le gel ; un paquet volontairement sans interface omet totalement `webapp`. Ne modifiez jamais un runtime scellé pour ajouter des ressources manquantes : préparez un artefact complet, vérifiez-le, puis activez-le via le workflow de [passation du backend](./backend-handoff.md) et réconciliez le conteneur de la Console avec `omnitron webapp start`.

Seules les réponses de ressources réussies sont mises en cache : les URL hachées par contenu sont immuables ; les ressources non hachées exigent une revalidation au bout d'une heure. Les réponses en échec, y compris les fragments manquants (404), utilisent `Cache-Control: no-store`. Cela évite qu'un fichier temporairement manquant ne maintienne un navigateur sur une route en erreur après rétablissement. Les navigateurs ayant mis en cache de tels échecs avec d'anciennes versions peuvent nécessiter un rechargement complet.

Un onglet ouvert conserve son build chargé. La Console compare son identifiant de build à la version présente dans `/console-version.json` à l'aide du [moniteur de mise à jour Prism](../frontend/prism/components.md#update-notices). Deux notifications proposent **Recharger** pour des raisons différentes.

- **Mise à jour de la Console disponible.** Le serveur a signalé un identifiant de build différent.
- **Impossible de charger cette page.** Une ressource n'a pas pu être chargée. Vérifiez la connexion avant de supposer qu'un nouveau build est disponible.

Une route en échec laisse les éditeurs et terminaux ouverts montés. Enregistrez votre brouillon et vérifiez toute opération en cours avant de choisir **Recharger**. La protection contre les modifications non enregistrées de l'éditeur de fichiers s'applique également à un rechargement explicite. La Console n'actualise pas automatiquement la page et ne réexécute pas une commande.

Depuis la racine source d'Omni, utilisez `pnpm exec xec build-console --out-dir` avec une nouvelle destination pour vérifier, empaqueter et estampiller un candidat. Pour publier depuis une copie de travail vérifiée, exécutez la commande suivante. Elle relance le build et met à jour le répertoire `webapp/dist` de cette copie de travail.

```bash
pnpm exec xec build-console
```

Conservez la copie de travail vérifiée précédente, le verrou et les ressources pour la reprise. Une mise à jour limitée à la Console ne redémarre ni le démon, ni les applications, ni les workers d'expérimentation. La mise à jour du code backend reste une [opération de maintenance du démon](./daemon.md#updating-a-source-runtime) distincte.

La Console configure le moteur de graphiques utilisé par Prism avec les moteurs de rendu courbes/aires et barres, les légendes, l'interaction clavier, la barre d'outils, les exports et les annotations. Les autres consommateurs de Prism conservent leur moteur par défaut. Ajoutez d'autres imports de graphiques dans le fichier `src/charts.ts` de la Console lors de l'introduction d'un nouveau type de graphique. Les fragments MUI/Emotion préservent l'ordre d'initialisation des sources ; testez l'application compilée dans un navigateur après avoir modifié les règles de découpage en fragments, et ne vous contentez pas d'un code de sortie réussi du bundler.

La suite de tests de non-régression de l'outil de publication couvre le remplacement HTML interrompu, les ressources d'onglets déjà ouverts, les conflits d'URL immuables et la rétention bornée. Exécutez-la avec `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Couverture historique dans les diagnostics de nœud {#historical-coverage-in-node-diagnostics}

La lecture de réplication sépare une file d'attente actuelle saine de la couverture antérieure à l'existence des accusés de réception durables. Développez **Historique avant accusés · couverture et lacunes** pour consulter chaque plage source auditée, les lignes vérifiées/attendues, les enregistrements existants et restaurés, l'heure de vérification, la précision conservée et l'historique antérieur indisponible. Cela utilise les mêmes preuves que `omnitron node check` ; consultez la [procédure de récupération](./cluster.md#history-before-delivery-receipts).

Lorsqu'une récupération vérifiée comble une lacune connue, le panneau détaillé affiche son explication, son heure de vérification et sa source de preuve distincte. L'audit d'origine reste disponible ; aucun avertissement non résolu n'est effacé par une lecture saine de la file actuelle.


### Suivi des journaux en direct et historique complet {#live-log-tail-and-complete-history}

La fiche d'application démarre avec jusqu'à 200 entrées de journal. Avec un curseur, le suivi en direct interroge le serveur toutes les deux secondes avec une fenêtre bornée allant jusqu'à 50 événements correspondants par requête et conserve jusqu'à 2 000 lignes dans le navigateur. Une fenêtre saturée est explicitement signalée : un pic d'activité peut dépasser ce que le suivi en direct affiche. Utilisez une plage horaire historique et la pagination pour consulter l'intégralité des enregistrements conservés en base de données, y compris les événements arrivés tardivement avec des horodatages source antérieurs. Les indicateurs de capture/journal et d'acquittement en base de données décrivent le stockage durable indépendamment de cet affichage borné. Un indicateur d'ingestion sain ne garantit pas que toutes les lignes stockées soient actuellement affichées à l'écran.


### Versions et déploiements actuels {#releases-and-current-deployments}

La vue **État du déploiement** dans Versions et dans les détails de stack combine l'inventaire existant du projet avec l'historique des déploiements. Elle indique le nombre réel d'applications en cours d'exécution par rapport aux applications configurées pour chaque stack ainsi que l'accessibilité des nœuds. Le dernier déploiement enregistré est daté et lié séparément. Le nombre d'artefacts stockés par le contrôleur utilise le filtre de projet sélectionné. La compilation d'un artefact ne démarre pas une stack. Les administrateurs peuvent ouvrir **Versions → Purger** pour prévisualiser une purge limitée à un projet ou étendue à l'ensemble du système (en protégeant les sélections de stacks actives) et confirmer la suppression à l'aide du condensat SHA-256 `review` vérifié de l'aperçu.

**Historique : test** est un libellé historique neutre. **Git : aucune branche distante** décrit une observation du gestionnaire de versions au moment du build, et non un déploiement local. Les processus qui n'attestent pas leur version actuelle affichent **Version actuelle non signalée**. Les lectures en échec et les nœuds injoignables restent inconnus. Les actualisations de l'inventaire réutilisent le store partagé de l'espace de travail ; changer de projet ignore les réponses tardives de l'ancien espace de travail.

Les reçus de lancement vérifiés apparaissent séparément de l'historique des déploiements, avec une couverture par nœud et les raisons concrètes des preuves manquantes ou contradictoires. **Inspecter les fichiers installés** lance une comparaison explicite en lecture seule avec les archives conservées. L'action affiche la progression et conserve son résultat horodaté séparément de l'identité de lancement : des fichiers installés modifiés, des versions de base ambiguës et des backends de nœud non pris en charge ne deviennent pas une version en cours d'exécution vérifiée. Les points d'entrée correspondants sont signalés comme des vérifications partielles, et non comme une intégrité complète de l'installation.

`omnitron release status <project>` utilise le même modèle de lecture ; ajoutez `--inspect-installed` pour effectuer la même comparaison disque à la demande. Consultez [Versions et vérification](./releases.md#understand-what-is-built-and-what-is-running) pour les limites des preuves, le format JSON et les codes de sortie.

## Voir aussi {#see-also}

- [CLI](./cli.md) — la même surface opérateur depuis le terminal
- [Référence des services](./services-reference.md) — chaque RPC consommé par l'application web
- [Architecture](./architecture.md) — l'emplacement de l'application web
- [Prism](../frontend/prism/index.md) — fournit le client RPC `@omnitron-dev/prism/netron` utilisé par l'application web, ainsi qu'une sélection de composants d'interface (la majeure partie de l'interface repose sur MUI)
- [netron-browser](../frontend/netron/browser.md) — le transport RPC navigateur sous-jacent sur lequel s'appuie le client netron de Prism
