---
sidebar_position: 11
id: "fr/omnitron/console"
slug: "/fr/docs/omnitron/console"
title: "Console web"
description: "Identifiez la bonne application, croisez disponibilité et métriques, et comparez une vue Console avec une vérification CLI en lecture seule."
locale: "fr"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Console web {#web-console}

Console vous aide à répondre à deux questions distinctes. **Le processus est-il en ligne ?**
Vérifiez son instance et sa génération. **Peut-il servir du trafic ?** Inspectez les
contrôles de disponibilité de l'application ainsi que leur observation la plus récente.

Sur une installation que vous exploitez, exécutez d'abord `omnitron webapp status`. Lorsque
Console est en cours d'exécution, ouvrez l'URL indiquée dans ce rapport et connectez-vous. Le raccourci
`omnitron webapp open` peut également démarrer une instance temporaire de Console si elle est arrêtée.
Utilisez la commande status pour effectuer une vérification en lecture seule.

Ce guide s'appuie sur [Console 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp).
Elle utilise les mêmes services RPC Netron que la CLI. L'espace de travail sélectionné
et vos permissions déterminent les données et les actions disponibles.

## Lire un avertissement {#read-a-warning}

Les captures d'écran utilisent des données d'exemple issues d'une version préliminaire de Console.
Comparez la stack, la disponibilité et les métriques. Sélectionnez une image pour l'ouvrir en taille réelle.

<ConsoleGuide hydrate="visible" locale="fr" />

1. Dans **Sample → staging → Overview**, comparez **Process** et **Health**
   pour `search`. Les sept applications sont en ligne. L'une d'elles signale un avertissement.
2. Ouvrez **search → Overview**. Quatre contrôles sur cinq réussissent. La file d'indexation
   signale 42 documents en attente, dont le plus ancien a été mis en file il y a 35 secondes.
3. Ouvrez **Metrics**. Trois requêtes ont renvoyé un code 5xx depuis le démarrage du processus.
   La tuile de latence couvre 60 secondes et les graphiques affichent cinq
   minutes. Ce total seul ne permet pas de dater les erreurs.
4. Utilisez **View logs** dans la vue d'ensemble de l'application pour inspecter l'intervalle
   autour de l'avertissement. Vérifiez si la file
   se vide avant d'envisager un redémarrage. Le compteur seul ne permet pas de savoir
   si l'indexation est bloquée.

Pour obtenir une seconde vue de la même stack, utilisez le
[générateur de commandes en lecture seule](./cli.md#inspect-one-stack) avec le projet
`sample` et la stack `staging`. Si l'un des deux noms diffère de votre cible actuelle,
changez d'abord d'espace de travail.

### Quel lancement suis-je en train de consulter ? {#which-launch}

Dans la carte de l'application locale, consultez **Runtime → Generation** en parallèle de
la référence du contrôleur et de l'identifiant de processus. Une application peut conserver son nom
d'un redémarrage à l'autre. Vérifiez ces trois panneaux avant de tirer une conclusion.

| Panneau | Ce que couvre la mesure | Action suivante |
| --- | --- | --- |
| **Overview** | L'état du processus et la disponibilité sont distincts. Un rapport issu d'une autre génération ne peut pas vérifier ce lancement. | Lisez d'abord les avertissements et les échecs. Si le rapport a expiré ou si l'actualisation a échoué, vérifiez l'horodatage avant de vous fier aux résultats précédents. |
| **Logs** | Le flux suit la référence locale de l'application. Il peut s'étendre sur plusieurs lancements. | Comparez les horodatages avec le lancement. Utilisez **Pause** pour lire une fenêtre stable et **Refresh logs** pour effectuer une récupération ponctuelle. |
| **Metrics** | L'agrégat correspond à la référence locale. L'historique CPU et mémoire nécessite une permission distincte. | Choisissez **History**, puis **Data** pour obtenir la dernière valeur, la moyenne et le pic. Un tiret indique l'absence d'échantillon actuel. Un zéro indique une valeur mesurée égale à zéro. |

**View logs** déplace le focus vers l'onglet Logs. Ajoutez l'URL de l'application en favori
avec `?tab=logs` ou `?tab=metrics`. Le texte de recherche n'est pas inclus dans l'URL.
Changer de panneau arrête les lectures en arrière-plan du panneau précédent.

## Portée de l'espace de travail et de la stack {#workspace-and-stack-scope}

**Omnitron** affiche le contrôleur et ses processus locaux. **Projects** ouvre le registre. Choisissez un projet pour travailler avec ses stacks, ses applications et ses déploiements. Des pages comme **Logs** et **Topology** sont disponibles dans les deux espaces de travail et affichent l'inventaire correspondant.

Par exemple, supposons que les projets `reports` et `billing` exécutent tous deux une application nommée `api` dans une stack `dev`. Depuis la vue **Overview** du système, ouvrez la ligne `reports/dev/api`. La destination est `/projects/reports/apps/dev/api`. L'en-tête identifie le projet et **Applications** est actif dans la barre latérale. Si vous disposez d'un accès à l'inventaire, le fil d'Ariane parent ouvre la liste des applications. Un lien partagé, un nouvel onglet et un rechargement identifient tous la même application. Le bouton Précédent du navigateur renvoie à l'espace de travail d'origine.

Choisissez **All stacks** pour afficher l'inventaire complet d'un projet. Choisissez une stack pour filtrer les listes, par exemple `/projects/reports/apps?stack=dev`. Les détails d'une stack ont leur propre adresse, telle que `/projects/reports/stacks/dev`. Une release appartient à son projet de build et peut comporter des observations provenant de plusieurs stacks. Sélectionner une stack restreint ces observations et définit la cible de déploiement initiale.

Le badge de l'espace de travail indique le nombre de stacks du projet. Le pied de page résume la portée actuelle. Sur les écrans étroits, l'en-tête n'affiche que le nom de la stack. Ouvrez le sélecteur pour lire un nom long en entier.

## Emplacement cohérent des actions {#consistent-action-placement}

Les contrôles horizontaux des cartes et des lignes placent la suppression à l'extrémité initiale, avec un espacement
supplémentaire avant les commandes courantes. Les pieds de carte regroupent ces commandes courantes
à l'extrémité finale, et les groupes passent à la ligne sur les écrans étroits. Les contrôles constitués uniquement d'une icône
indiquent leur action et leur ressource pour les technologies d'assistance.

Les menus de débordement utilisent le composant partagé `RowActions` : les commandes courantes en premier,
les commandes destructrices en dernier derrière un séparateur. La navigation au clavier suit cet
ordre et la touche Échap ramène à l'élément déclencheur. Les boîtes de dialogue de confirmation placent Annuler
avant la confirmation explicite de l'action destructrice. La réorganisation des contrôles ne supprime jamais
les vérifications de rôle, les restrictions de propriété, les états désactivés ni les étapes de confirmation.

## Un modèle clavier unique {#one-keyboard-model}

Console utilise trois niveaux de focus : **Console → zone de l'espace de travail → contrôle**.
L'anneau de focus visible marque le contrôle actif ; la sélection de fichiers est indépendante du
curseur. La palette de commandes utilise la même navigation autorisée que la barre latérale.
Les commandes clavier déclenchent les actions existantes et préservent les vérifications de permissions,
les boîtes de dialogue de confirmation et les états désactivés.

| Portée | Touches | Action |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Rechercher une page ou une commande disponible |
| Console | Ctrl/Cmd+/ | Ouvrir le guide des raccourcis clavier |
| Zones | F6 / Maj+F6 | Avancer / reculer entre la navigation, les outils, les tableaux et les espaces de travail |
| Vue actuelle | `/`, R | Donner le focus à la recherche disponible ; actualiser la vue actuelle |
| Contrôles | Tab / Maj+Tab | Se déplacer entre les contrôles ; les flèches pilotent les onglets et les menus |
| Tableaux | Haut/Bas, Début/Fin, Page préc./suiv. | Parcourir les lignes ; Entrée ouvre, Espace sélectionne, Échap revient à la zone d'affichage |
| Liste de fichiers | Tab / Maj+Tab | Entrer dans un panneau au niveau de sa liste de fichiers ; basculer entre A et B, y compris sur les écrans étroits |
| Fichiers | Échap | Basculer entre la liste de fichiers et ses contrôles |
| Liste de fichiers | Maj+Haut/Bas, Espace, Ctrl/Cmd+A | Étendre la sélection, basculer un fichier, sélectionner les entrées chargées |
| Fichiers | Entrée, Gauche/Droite, Alt+Gauche/Droite | Ouvrir, répertoire parent/sélectionné, historique des répertoires |
| Fichiers | Ctrl/Cmd+L | Modifier le chemin actuel |
| Fichiers | F2, F4, F5, Suppr | Renommer, ouvrir/modifier, copier vers l'autre panneau, placer dans la corbeille |
| Journaux | Début | Aller aux derniers journaux affichés |
| Topologie | 0, 1 | Ajuster le graphe à l'écran, rétablir une échelle lisible |

Entrer dans un panneau de fichiers via Tab depuis la barre latérale, F6 ou un focus programmatique place le focus sur
sa liste de fichiers, tout comme la sélection d'une ligne au pointeur. Tab permet ensuite de basculer entre A et B.
Échap donne accès aux outils du panneau, où la navigation Tab habituelle est disponible ; Échap
revient à la liste. Cliquer dans un champ de saisie ou un sélecteur conserve volontairement son
comportement natif. F6 permet de passer d'une zone de l'espace de travail à une autre, à l'exclusion des fils d'Ariane imbriqués.
Cette touche permet également de quitter la saisie SSH ; dans une boîte de dialogue d'éditeur, elle parcourt les onglets, les outils
et le document de cette boîte de dialogue, jamais les contrôles d'arrière-plan. Leurs autres raccourcis et la saisie de texte restent propres à cette surface ;
Console n'intercepte ni les commandes saisies, ni la composition de texte, ni les événements clavier déjà traités.
Les boîtes de dialogue suspendent les commandes d'arrière-plan. Un espace de travail Fichiers ou SSH conservé en mémoire mais masqué
ne peut pas exécuter les raccourcis d'une autre page.

La palette de commandes utilise `CommandPalette` de Prism ; le comportement partagé des tableaux et de la recherche
provient de `TableViewport` et `SearchInput` de Prism. Les nouvelles sections de Console doivent utiliser
ces primitives ainsi que `data-keyboard-region` pour les zones significatives. Les boutons de recherche
et d'actualisation existants peuvent exposer `data-console-command` ; les espaces de travail spécialisés
enregistrent leurs actions contextuelles avec `useConsoleActions`, activées uniquement lorsqu'ils sont visibles.
Évitez d'installer un autre écouteur keydown global. Partagez la fonction de rappel de chaque commande
avec son contrôle au pointeur, et revérifiez les permissions à la frontière RPC.

## Preuves de dépendance dans la topologie {#dependency-evidence-in-topology}

La topologie combine l'état mesuré des processus et des conteneurs avec les relations configurées.
`OmnitronProject.getTopology` utilise les mêmes définitions d'applications, le même résolveur
d'infrastructure, la même précédence d'environnement et les mêmes références au coffre de stack que le générateur de lancement.
Les diagnostics en lecture seule exploitent les métadonnées d'amorçage capturées et les fichiers de configuration ;
ils n'importent jamais les amorçages d'application ni ne compilent le code source des applications. Les métadonnées
sont préservées lors des transferts entre backends. Lorsqu'aucune déclaration capturée n'est disponible,
les dépendances issues des fichiers et de l'environnement restent affichées et la couverture est marquée comme incomplète.
La méthode extrait les points de terminaison de base de données, Redis, S3 et des services déclarés ainsi que `dependsOn`.
Aucune configuration de graphe distincte n'est requise. Les services partagés reçoivent des liens de
chaque consommateur ; les points de terminaison externes constituent des nœuds distincts avec le statut **configured / unknown**
jusqu'à ce qu'une preuve d'exécution indépendante existe.
Un point de terminaison de bouclage local peut correspondre à un conteneur partagé d'un autre projet sur le
même démon lorsque son service et son port publié identifient exactement un fournisseur.
Les adresses de bouclage distantes restent sur leur nœud physique ; les correspondances ambiguës demeurent
des points de terminaison configurés. La vue système limite les avertissements de couverture propres aux applications
à celles qu'elle affiche, tandis que les vues projet conservent la couverture de leur stack.

Sélectionnez un nœud et ouvrez **Connections** pour inspecter les fournisseurs, les consommateurs et les
clés de configuration qui établissent chaque relation. Les flèches pointent du consommateur vers le
fournisseur ; les liens de propriété affichent **Provisioned for**. Les liens de dépendance en pointillés décrivent la
configuration, et non un trafic mesuré. Les informations utilisateur, chemins d'URL, paramètres de requête, ancres
et identifiants n'entrent jamais dans cette réponse de topologie. Des définitions manquantes ou une
prise en charge backend indisponible produisent un message de données incomplètes plutôt qu'un
graphe vide d'apparence complète.

L'espace de travail système combine les applications et les conteneurs de ce démon avec les observations
de stacks distantes à travers les projets ; un espace de travail de projet restreint cet inventaire. Il ne s'agit pas d'une trace réseau : les connexions
arbitraires créées uniquement dans le code de l'application ne sont pas déduites, et la
configuration actuelle peut différer d'un processus qui n'a pas encore été redémarré. Un conteneur
vert confirme sa santé déclarée, et non la connexion de chaque consommateur à celui-ci.

La CLI renvoie les mêmes preuves :

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Les couloirs consommateur/fournisseur laissent de l'espace pour les liens et se réorganisent sur une seule colonne sur les écrans
étroits. Sélectionner un nœud met en évidence ses connexions ; l'inspecteur fournit également
une représentation textuelle. Le plan de contrôle apparaît une seule fois en tant qu'espace de travail système,
et non comme un projet d'application vide. L'identité du paquet le distingue d'une application
utilisateur qui porterait par hasard le nom `omnitron`.

## Stack technique {#tech-stack}

| Couche | Choix |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 avec `@vitejs/plugin-react-swc` |
| Routage | `react-router-dom` 7 |
| Composants UI | `@mui/material` (Emotion), avec une sélection de composants de `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sur HTTP + WebSocket |
| Graphiques | Prism `Chart` / `useChart` (ApexCharts chargé à la demande) |
| Graphes | `@xyflow/react` v13 (topologie, graphes de dépendances) |
| État | Stores `zustand` dans `src/stores/` |
| Découpage de code | `React.lazy()` par page ; xterm est chargé avec SSH ; les composants Prism utilisent des sous-chemins explicites |

## Structure des fichiers {#filesystem-layout}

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
  - `components/` — briques d'interface utilisateur partagées
  - `hooks/` — hooks React personnalisés
  - `netron/` — client Netron et liaisons typées des services du démon
  - `auth/` — session, permissions effectives et accès aux pages
  - `stores/` — stores d'état zustand
  - `assets/` — icônes
  - `utils/`
  - `stubs/` — bouchons fs/path pour les modules natifs Node importés par Prism
:::

## Carte des routes {#route-map}

La barre latérale et la palette de commandes utilisent les mêmes destinations, permissions et cinq groupes de tâches (**Espace de travail**, **Livraison**, **Observabilité**, **Infrastructure** et **Administration**). L'en-tête fournit un déclencheur libellé **Commandes** (`Ctrl/Cmd+K`) et un menu **Compte** affichant votre nom d'utilisateur et votre rôle, les choix explicites de thème (**Clair**, **Sombre**, **Utiliser le thème du système**), **Raccourcis clavier** et **Se déconnecter**. Le démon vérifie chaque lecture ou action lorsque Console l'appelle. Après la connexion, ouvrez une ressource par son espace de travail et son nom public. Les adresses invalides ou non autorisées affichent un avis d'indisponibilité avec un lien direct vers la première page d'accueil accessible sans rejouer les requêtes refusées ; les favoris enregistrés valident les permissions et les stacks existantes avant la navigation.

| Emplacement | Sections | Exemples d'URL |
| --- | --- | --- |
| Système | Projets, Nœuds, Sauvegardes, Espace de travail SSH, Fichiers, Traces, Alertes, Accès, Audit, Système, Paramètres et Récupération du propriétaire | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projet | Applications et Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Les deux | Vue d'ensemble, Agent Studio, Flux, Releases, Déploiements, Pipelines, Journaux, Métriques, Topologie, Conteneurs et Générateur de tableaux de bord | `/` et `/projects/reports`, `/flows` et `/projects/reports/flows`, `/metrics` et `/projects/reports/metrics?stack=dev` |

Une application de projet locale s'ouvre dans la section **Applications** de son projet. Un déploiement distant ouvre la stack qui le signale. Un processus autonome appartient au contrôleur et peut être inspecté depuis la **Vue d'ensemble** système. La permission d'un compte pour inspecter un processus et sa permission pour le démarrer ou l'arrêter sont vérifiées séparément.

## Page par page {#page-by-page}

### Vue d'ensemble {#dashboard}

Choisissez un projet et une stack pour voir ses applications, y compris celles observées sur un nœud distant. Dans l'espace de travail système, l'inventaire couvre les processus de ce démon, regroupés par projet enregistré dans des lignes repliables **Par projet** (affichant le nombre de problèmes et le total en ligne par projet, avec un groupe distinct **Processus non assignés**) et un sélecteur **Liste** pour comparer chaque application côte à côte selon l'utilisation des ressources. Le retour depuis une page de détail d'application restaure l'espace de travail, la ligne, la recherche/les filtres, le mode d'affichage et les groupes repliés.
Le résumé compte les applications en ligne ainsi que les stacks en cours d'exécution, et totalise le CPU et la mémoire résidente signalés pour la sélection.

Lisez **Processus** et **Santé** ensemble. Une application peut être en ligne alors que sa sonde de santé échoue. **Santé inconnue** signifie que le contrôleur ne dispose d'aucune observation. Les échecs confirmés et les applications dégradées apparaissent en premier. Utilisez le champ de recherche d'applications (**Filtrer les applications**, Échap efface le champ tout en conservant le focus) conjointement avec **Nécessite une attention** pour affiner le tableau. Les applications arrêtées masquent les valeurs fictives à zéro pour le CPU, la mémoire, le temps de fonctionnement et les redémarrages ; **Répartition des ressources** ne couvre que les applications en ligne. Si l'URL sélectionne une stack qui n'existe plus dans le projet, la Vue d'ensemble affiche un avertissement avec **Voir toutes les stacks**. **Métriques** est également accessible directement par lien depuis l'espace de travail système. Avec les accès appropriés, un nom local ouvre cette application et un nom distant ouvre la stack qui l'a signalé.

Développez **Répartition des ressources** pour comparer les six plus grandes mesures de CPU ou de mémoire dans la sélection. À partir de Console 0.4.13, le titre et le chevron partagent un même bouton de bascule. Les utilisateurs au clavier peuvent y placer le focus avec Tab et basculer l'affichage avec Entrée ou Espace. L'échelle suit la mesure la plus élevée. Le CPU peut dépasser 100 % lorsque plusieurs cœurs sont utilisés. Un échec d'actualisation identifie la source et conserve les dernières mesures disponibles. Avant la première lecture réussie de l'inventaire, Console affiche l'erreur et propose **Réessayer**. L'interrogation périodique se met en pause lorsque l'onglet est masqué.

### Liste et détail des applications {#apps-list--detail}

Ouvrez **Applications** dans un projet. Chaque ligne identifie un déploiement ainsi que sa stack, l'état du processus, la santé observée, les instances, le PID, le temps de fonctionnement, le CPU et la mémoire. Recherchez par nom d'application ou de stack, ou filtrez par état de processus. La suppression de ces filtres restaure l'inventaire au sein de la stack sélectionnée.

Pour une application locale, **Vue d'ensemble** affiche les mesures de son processus, les pools de processus déclarés, l'état de compilation en mode veille (**Watch désactivé**, **Watch non confirmé**, tentative de compilation par rapport à la génération acceptée, et **Dernière mise à jour échouée observée ici** après récupération) ainsi que les contrôles de santé. **Journaux** affiche ses entrées de journaux et ses filtres de niveau, en s'ouvrant directement pour l'environnement d'exécution sélectionné et en conservant vos filtres de liste précédents à votre retour. **Métriques** charge son historique à l'ouverture. Les opérateurs disposant des permissions correspondantes peuvent démarrer une application arrêtée, redémarrer ou arrêter une application en cours d'exécution, ou actualiser les observations. Un verrou de commande en attente partagé au sein de l'onglet couvre **Applications**, le détail d'application et **Topologie** (maintenant un verrou en cours par handle afin que des clics concurrents sur un processus ne puissent pas dupliquer les commandes, et exigeant une nouvelle génération de lancement — et pas uniquement un changement de PID — pour confirmer **Redémarrer**) ; les erreurs restent cantonnées à ce projet, cette stack et ce handle. Si une commande expire ou perd son acquittement RPC, Console recommande de vérifier le processus avant de réessayer et actualise l'inventaire plutôt que de signaler un échec comme certain. Les actions de cycle de vie à distance appartiennent à la stack cible.

### Stacks {#stacks}

**Stacks** affiche des cartes pour la portée actuelle, incluant l'état d'exécution, les applications en ligne et configurées, ainsi que le nombre de nœuds.

Ouvrez une stack pour inspecter son exécution. Le résumé indique l'état de disponibilité, la couverture (y compris `X/Y nodes observed` lorsque l'inventaire des applications est partiel), la santé de la réplication (signalant `Check replication on N node(s)` lorsqu'un nœud rapporte une sévérité ou une dernière erreur même avec une file d'attente active) et tout problème d'échec ou de préservation observé (`Not ready`). **Exécution** répertorie les applications et l'infrastructure avec un sélecteur **Détails des processus** qui maintient les colonnes PID, temps de fonctionnement et instance unique repliées jusqu'à ce qu'elles soient demandées. **Releases et historique** charge à la demande les preuves de lancement et les résultats enregistrés à l'ouverture et n'interroge l'état de la release que lorsqu'elle est active. **Configuration** affiche la déclaration et la politique d'infrastructure. Pour un opérateur autorisé à effectuer une modification, cet onglet se nomme **Configuration et actions**. Le démarrage, le déploiement et l'arrêt empruntent les chemins habituels d'examen et d'autorisation.

Une stack disposant d'un arrêt signé confirmé propose **Reprendre les applications installées** aux opérateurs. La page de détail affiche le reçu de chaque cible, les applications confirmées et le motif d'échec. Après une récupération partielle ou un reçu hérité, **Examiner un nouvel arrêt…** ouvre l'inventaire pour un nouvel examen. Voir [Reprendre les applications installées](./projects.md#resume-installed-applications).

**Diagnostiquer**, sur une carte de stack ou sa page de détail, ouvre un rapport de préparation à la demande. Il est distinct du démarrage : il ne provisionne jamais de services, ne démarre pas d'applications, n'exécute pas de commandes de santé de conteneur et n'applique pas de migrations. L'indicateur de progression apparaît immédiatement ; les résultats comportent un horodatage d'observation, des motifs individuels et des actions suivantes. **Nécessite une attention** masque les vérifications réussies. Un échec d'actualisation conserve le rapport précédent et le marque comme obsolète.

Le rapport distingue **Vérifié**, **Changement prévu**, **Bloqué** et **Non vérifié**. Un conteneur PostgreSQL absent peut constituer une création prévue ; un nom détenu par une autre stack ou un port occupé est un élément bloquant. Les images manquantes nécessitent un téléchargement ; les volumes nommés manquants démarreront vides. Les montages liés (bind mounts) manquants bloquent le démarrage au lieu d'être traités comme un répertoire de configuration vide utilisable.

Le diagnostic en lecture seule utilise les déclarations d'amorçage enregistrées et la configuration statique actuelle de l'application. Les déclarations manquantes ou modifiées restent non vérifiées. Les administrateurs peuvent utiliser **Actualiser les déclarations…**, qui importe explicitement du code de projet approuvé dans des processus isolés, puis répéter le diagnostic. Il s'agit d'une permission indépendante de celle permettant de consulter le rapport.

La première implémentation vérifie les prérequis Docker locaux. Pour les stacks distantes, elle valide la configuration et le placement mais laisse explicitement non vérifiés les prérequis de l'hôte cible ; elle n'utilise jamais le Docker de ce poste de travail comme preuve pour un nœud distant. Utilisez les diagnostics des nœuds et `omnitron infra inspect project/stack` pour obtenir les preuves complémentaires RPC et des services hôtes. Les identifiants de base de données, le schéma, les migrations et la réussite du démarrage de l'application restent en dehors de ce contrôle.

Les ratios de stacks et d'applications signifient respectivement **en cours d'exécution / configurées** et **déploiements en ligne / configurés**. Un projet comportant une stack distante en cours d'exécution et une stack locale arrêtée affiche `1/2 stacks`, et six applications déclarées dans les deux stacks affichent `6/12 apps`. La sélection de la seule stack locale donne `0/1` et `0/6`. Le pied de page et le tableau de bord lisent les stacks et les applications à partir de la même réponse d'inventaire ; des réponses tardives ne peuvent pas remplacer les compteurs d'un autre espace de travail. Les observations en échec conservent leurs compteurs avec un marqueur d'obsolescence. Le menu d'espace de travail affiche les totaux de stacks configurées pour les projets inactifs plutôt que de présenter un état non observé comme actif.

La carte de release d'une stack locale désigne son choix durable sous le libellé **Release pour le prochain démarrage**. Ouvrez **Déployer une release…** pour vérifier une release. **Préparer la release** vérifie ses fichiers avant une fenêtre de maintenance. Si les déclarations du candidat sont manquantes ou obsolètes, un administrateur peut choisir **Mettre à jour les déclarations…** pour cette release et cette stack. La boîte de dialogue vérifie de nouveau l'admission après la capture. **Inspecter la stack** ouvre la cible lorsque ses processus actuels doivent s'arrêter.
Après un arrêt confirmé, **Déployer** démarre le code sélectionné. Pour éviter les démarrages en double ou les nouvelles tentatives accidentelles pendant qu'un démarrage est en cours, la boîte de dialogue de déploiement de release combine une référence d'envoi synchrone avec un marqueur `sessionStorage` par onglet et par opérateur (`omnitron.submitted.*`) et affiche un chronomètre en direct (`role="timer"` avec `aria-live="off"`, annonçant les étapes incertaines via `aria-valuetext`). Lorsqu'un démarrage renvoie `outcome.state === 'unconfirmed'`, la boîte de dialogue enregistre un `DeploymentObservation` lié au `review.digest` sur 64 caractères hexadécimaux, à `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` et `manifestSha256`, interroge l'état de la stack toutes les 5 secondes et propose **Vérifier l'état du lancement** pour vérifier la stack en cours d'exécution sans renvoyer le démarrage. Les commits de sonde de récupération post-écriture acceptent des OID Git complets en minuscules (SHA-1 de 40 caractères ou SHA-256 de 64 caractères), et le **Filtre de stack** de l'en-tête ainsi que les champs de récupération utilisent des hauteurs et des espacements dimensionnés en `rem` afin que les libellés restent non tronqués à une taille de texte du navigateur de 200 %. **Utiliser l'arborescence de travail…** apparaît sur les stacks locales arrêtées qui autorisent les lancements depuis les sources. Cela démarre la stack depuis son répertoire enregistré et modifie le choix pour les redémarrages futurs.

Dans **Examiner l'arrêt…**, activez **Conserver l'infrastructure** pour n'arrêter que les applications. La confirmation devient **Arrêter les applications**, et l'inventaire marque les ressources conservées comme **Conteneurs conservés**. Lorsque l'option est désactivée, **Arrêter la stack** supprime les **Conteneurs à supprimer** répertoriés après l'arrêt des applications. Le changement de mode annule l'examen précédent et obtient un nouveau digest ; la confirmation reste désactivée tant que l'examen de remplacement est en cours de chargement, incomplet ou non pris en charge par le contrôleur. Un lecteur peut inspecter le même inventaire mais ne peut exécuter aucun des deux arrêts. Les conteneurs conservés restent visibles dans les diagnostics d'exécution même lorsque l'état de l'application est **Arrêté**. Aucun des deux modes n'efface la release sélectionnée, et tous deux désactivent la reprise automatique des applications jusqu'à un démarrage explicite.

L'ID sélectionné correspond à l'intention de lancement. La santé actuelle de l'application et toute preuve de release fournie par le propriétaire décrivent l'exécution réelle. Un enregistrement de transfert ou un ID sélectionné ne peut à lui seul établir que chaque processus en cours d'exécution a chargé cette release. Voir [Épingler une stack locale](./releases.md#pin-a-local-stack) pour la CLI et les limites de récupération des données.

### Journaux {#logs}

La visionneuse globale regroupe les journaux d'application locaux et répliqués. Sélectionnez un identifiant d'application exact et, éventuellement, un nœud distant enregistré. Par défaut, le journal du démon reste affiché ; choisir **Toutes les applications** supprime ce filtre d'application.

**Nœuds → Diagnostics → En cours d'exécution sur ce nœud → Journaux** transfère à la fois l'application et le nœud du registre dans `/logs?app=…&node=…`. Cela fonctionne même pour les applications dont le projet de production n'est pas enregistré sur la machine locale. Les mêmes diagnostics affichent le verdict de santé de chaque application ainsi que ses vérifications individuelles, indépendamment de l'état de son processus : un processus en ligne peut tout de même présenter une file de courrier défaillante.

Les diagnostics signalent le transport RPC, l'authentification, la fraîcheur des battements de cœur et le délai de nouvelle tentative séparément du retard de réplication et des accusés de réception. Les échecs de lecture conservent leur cause au lieu d'apparaître comme une file vide ou un nœud non examiné. Les réparations d'historique affichent séparément les compteurs vérifiés et restaurés ; un journal de réconciliation illisible reste un avertissement. La même interprétation est disponible via `omnitron node check <id>` ; voir [diagnostics opérationnels](./diagnostics.md#rpc-connection-and-replication).

Les diagnostics séparent le canal de réplication du relais de télémétrie optionnel. Chaque nœud mis à jour expose son observation de relais : un contrôleur peut signaler un agrégateur de base de données local ; un worker signale explicitement **non applicable** et renvoie vers la réplication durable. Un point de terminaison manquant sur un backend plus ancien reste **indisponible**, tout comme les erreurs d'authentification et de connectivité. La CLI et la Console interprètent le même contrat ; une absence ne devient jamais une mesure saine ou sans perte inventée.

Le mode en direct interroge `OmnitronLogs.streamLogs` ; les plages temporelles et les pages plus anciennes utilisent `queryLogs`. Les deux appliquent les mêmes filtres de nœud, d'application, de niveau et d'étiquette. La pagination de l'historique fige les bornes `from` et `to` et relit la ligne limite sur chaque page ; si l'historique se décale sous le curseur, la Console vous invite à actualiser plutôt que de sauter ou de dupliquer des entrées. L'effacement des filtres conserve les paramètres d'URL du projet et de la pile sélectionnés. La recherche par application, nœud et message reste visible. **Filtres** déploie les étiquettes, les niveaux, les plages temporelles et la commande CLI copiable ; son compteur indique les groupes de filtres avancés actifs même lorsque le panneau est replié. Replier ce panneau ne réinitialise pas la requête. Les messages occupent une ligne distincte sur les écrans étroits et se déploient avec Entrée, Espace ou un pointeur, y compris pour les entrées sans métadonnées structurées. Les couleurs du texte et de la gravité suivent le thème clair ou sombre actif.
La recherche correspond au texte littéral des messages dans les enregistrements stockés. Le filtre de niveau correspond exactement à chaque niveau sélectionné dans les vues en direct et d'historique. Choisissez `unknown` pour trouver les messages dont la source n'a fourni aucune gravité reconnaissable. Pour obtenir la même sélection sur un nœud distant, utilisez `omnitron logs <app> --node <node> --level unknown`. Un filtre CLI hiérarchique tel que `--level warn` inclut également les gravités supérieures. Déployez une ligne pour inspecter son nœud source, ses métadonnées structurées et — lorsqu'un `traceId` est présent — accéder directement à cette trace distribuée dans **Traces** sans perdre vos filtres de journaux.

Le bouton de copie fournit `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` pour la portée application/nœud sélectionnée. Les filtres de recherche, de niveau et de temps ne sont pas inclus dans cette commande de base ; l'option `--grep` de la CLI est une expression régulière. Utilisez **Effacer les filtres** pour supprimer les filtres de journaux actifs sans perdre l'espace de travail sélectionné.

Les administrateurs dont le rôle inclut `OmnitronTelemetry.previewReset` et `OmnitronTelemetry.resetHistory` voient également **Réinitialiser l'historique** dans **Journaux**. La confirmation utilise le composant `ReviewDialog` de Prism avec une phrase de confirmation à saisir (`RESET LOGS` ou `RESET BOTH`) et propose **Vérifier l'enregistrement d'audit** si la réponse de confirmation est perdue, conformément à [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Métriques {#metrics}

**Métriques** utilise les graphiques Prism pour le CPU et la mémoire résidente, avec des fenêtres de 5 minutes, 15 minutes et 1 heure. Les intervalles représentent respectivement des moyennes de 10 secondes, 30 secondes et 1 minute. Les étiquettes temporelles utilisent le fuseau horaire local du navigateur ; les valeurs en octets utilisent les unités binaires (KiB, MiB, GiB). Le CPU n'est pas plafonné à 100 %.

Dans l'espace de travail système, les cartes résument les processus du contrôleur. Dans un projet, elles comptabilisent les applications de ses piles sélectionnées, en s'appuyant sur le même inventaire que **Applications**. Les historiques conservent l'identité de la métrique, de l'application et du nœud émetteur. Les alias de piles distantes sont résolus à partir des déploiements de piles et du registre de nœuds ; un nom d'application identique sur une autre machine n'est pas inclus. Les totaux par application sont affichés par défaut ; les courbes des processus enfants sont activables à la demande et ne doivent pas être ajoutées aux totaux parents.

- Sélectionnez une pastille de série avec le pointeur ou le clavier pour la masquer ou l'afficher, et comparez directement les sources CPU et mémoire étiquetées (y compris des lectures compactes accessibles sur les écrans mobiles).
- **Données** ouvre un tableau navigable au clavier affichant la dernière valeur, la moyenne, le pic, le nombre d'échantillons et l'heure du dernier échantillon. La moyenne et le pic décrivent les intervalles renvoyés, et non les extrema bruts au niveau des événements.
- Les intervalles manquants interrompent la courbe. Une fenêtre vide et une requête en échec ont des états distincts ; les actualisations échouées conservent le graphique précédent avec un avertissement visible. Les diagnostics de stockage séparent également la limitation intentionnelle d'archivage sous pression disque (`sampledOut`, affichée dans les détails d'état sans avertissement) des pertes par débordement de tampon (`droppedSamples`).
- **En direct** contrôle l'interrogation toutes les 10 secondes. L'actualisation manuelle reste disponible. Changer la portée ou la fenêtre charge cette sélection une fois, même lorsque le mode En direct est en pause.
- L'ingestion des journaux porte explicitement sur l'ensemble du démon. Le panneau optionnel **Stockage des journaux** affiche les compteurs cumulés pour tous les projets, indépendamment de la fenêtre temporelle sélectionnée. L'analyse du magasin s'exécute uniquement lorsque le panneau est déployé, au maximum une fois par minute automatiquement.
- Les administrateurs disposant de `OmnitronTelemetry.previewReset` et `OmnitronTelemetry.resetHistory` peuvent ouvrir **Réinitialiser l'historique** depuis **Métriques** pour prévisualiser et tronquer l'historique des métriques du contrôleur (`RESET METRICS` ou `RESET BOTH` dans `ReviewDialog`), avec **Vérifier l'enregistrement d'audit** disponible si la réponse est inconnue.

Utilisez le [Générateur de tableaux de bord](#dashboard-builder) dans l'un ou l'autre espace de travail pour composer des panneaux. **Métriques** et le **Générateur de tableaux de bord** partagent un lecteur d'historique unique : modifier la plage temporelle ne recharge donc pas l'inventaire des processus, les compteurs de journaux ni l'état du stockage.

### Topologie {#topology}

L'action **Espace de travail** ouvre l'[éditeur de cibles](./topology.md) : brouillons versionnés, validation de placement, panneau **Capacité de réplicas** (avec **Ajouter des réplicas au brouillon** lorsque le champ `capacity` de la pile est déclaré), preuves de connexion et validation après examen. Les cibles acceptées sont distinctes de la configuration de déploiement et de redémarrage ; l'éditeur n'exécute pas de migrations à l'exécution.

`/topology` est un diagramme de déploiement construit à partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` et `OmnitronInfra.listContainers`. Il montre les machines, les applications, les services provisionnés et la passerelle de la pile sélectionnée. Les liaisons représentent l'appartenance ou les dépendances déclarées entre services, et non le trafic réseau observé. Une lecture incomplète est explicitement signalée.

Le graphe s'ouvre à une échelle lisible (100 % lorsqu'une carte tient dans la vue), plutôt que de réduire tout le déploiement pour le faire entrer dans la fenêtre. Les cartes Prism compactes affichent un nom, un état et des mesures clés ; les listes de processus, les identifiants d'images et la configuration complète restent dans l'inspecteur. Les graphes de dépendances utilisent des couloirs consommateur/fournisseur avec une gouttière de routage bien dégagée ; sur les écrans étroits, ils passent sur une seule colonne. Les graphes sans preuve de dépendance utilisent une grille compacte. L'inspecteur Connexions explique la preuve associée à chaque liaison.

La barre d'outils propose la recherche de nœuds, les vues graphe et liste, le zoom, le verrouillage de placement, le plein écran et l'actualisation. **Ajuster le graphe** affiche tous les nœuds. Cliquez sur le pourcentage pour revenir à une échelle lisible. Faites glisser le canevas pour effectuer un panoramique, pincez pour zoomer ou maintenez Ctrl/Commande en faisant défiler pour zoomer. Lorsque le canevas a le focus, les touches fléchées déplacent la vue, `+` et `-` zooment, `0` ajuste le graphe et `1` restaure une vue lisible. La mini-carte dispose d'une marge intérieure autour de sa zone d'affichage et apparaît lorsque le canevas dispose de suffisamment d'espace, y compris lorsqu'un inspecteur est ouvert.

Faites glisser une carte pour la repositionner. Une carte ayant le focus se déplace avec les touches fléchées. Maintenez Maj pour la déplacer plus loin. **Verrouiller la position des nœuds** empêche tout déplacement accidentel. Les placements persistent entre les actualisations périodiques et les rechargements dans ce navigateur pour le projet et la pile sélectionnés. **Réorganiser les nœuds** efface ces placements et restaure la disposition réactive. Rechercher ou sélectionner un nœud le place dans la vue à une échelle lisible. Déplacer une carte ne modifie que sa position sur la carte.

Les liaisons déclarées utilisent des ports distincts et contournent les cartes intermédiaires. Les dépendances partagées empruntent des tracés séparés. Les connexions entre des cartes d'une même colonne utilisent l'espace libre à côté d'elles. Les canevas larges placent les groupes de déploiement côte à côte. Les écrans étroits présentent une seule colonne. Sélectionnez un nœud pour mettre en évidence ses liaisons directes ou choisissez **Cibler les liaisons** pour les isoler. Ouvrez **Connexions** pour consulter les preuves enregistrées. Si une carte obstrue un tracé, sa relation reste accessible dans cette liste.

La sélection d'un nœud ouvre un inspecteur à côté du graphe sur les fenêtres larges et une feuille modale sur les fenêtres étroites. Les onglets Prism donnent accès aux vues disponibles : aperçu, connexions, configuration, métriques et journaux. L'historique CPU/mémoire des applications locales provient du service de métriques, et non d'échantillons inventés à l'ouverture du panneau. Les mesures sont mises à jour lors des interrogations périodiques ; un changement de portée efface l'ancienne sélection. Une capacité d'hôte inconnue n'est pas affichée sous forme de jauge. Les contrôles de cycle de vie locaux respectent les autorisations de la Console ; les applications distantes restent gérées via leur pile propriétaire.

### Conteneurs {#containers}

`/containers` dans l'espace de travail Omnitron affiche l'inventaire Docker de ce contrôleur, y compris les conteneurs du plan de contrôle et ceux non assignés. Dans un projet, **Toutes les piles** affiche les conteneurs locaux appartenant à ce projet et des liens vers ses piles distantes. La sélection d'une pile locale restreint le tableau à ses étiquettes de propriété enregistrées. **Total local** compte les lignes dans cette portée.

La sélection d'une pile distante ou de cluster affiche une infrastructure en lecture seule regroupée par nœud, avec les mêmes observations que la page de détail de la pile. Chaque ligne disponible indique le service et le conteneur, avec ses ports signalés, son cycle de vie, sa santé et sa configuration. Un nœud peut signaler un inventaire vide. Un inventaire indisponible affiche sa couverture ainsi que toute raison signalée. Déployez **Services configurés** pour inspecter les déclarations dont l'état d'exécution n'a pas encore été observé.

Un accès direct charge les emplacements de piles manquants via le magasin de projets partagé. Les emplacements inconnus affichent un état de chargement ; les échecs de lecture expliquent l'erreur et proposent de réessayer. La page ne considère jamais des métadonnées de pile indisponibles comme la preuve qu'aucune pile distante n'existe. La barre d'état gère l'actualisation continue, et les lecteurs concurrents partagent une seule requête.

L'inventaire affiche l'état observé, l'image, la santé, les ports publiés et la portée. **Non signalé** n'établit pas l'état de santé, et **Non prêt** inspecte la dernière sonde native du conteneur (`probeIssue`) indépendamment de la santé agrégée Docker. Ouvrez **Vérifier l'espace** pour inspecter les marges des volumes de l'hôte, les limites d'écriture MinIO (avec des garde-fous d'instantané expiré afin que des estimations périmées ne puissent pas être réutilisées) ainsi que les réservations par lots de stockage actives ou en pause. Inspectez les journaux depuis une ligne. Le démarrage, l'arrêt, la suppression et le chargement des journaux lient chaque mutation à l'identifiant Docker exact du conteneur examiné (`expectedContainerId`), affichent la progression sur le conteneur concerné, réconcilient les réponses non confirmées au fil des actualisations et empêchent les actions concurrentes en double afin qu'un clic obsolète ne puisse pas agir sur un conteneur recréé. Après une requête de cycle de vie, la Console actualise l'inventaire observé avant d'autoriser une autre action. Un délai d'attente dépassé ou une déconnexion RPC signifie que l'accusé de réception est indisponible : l'opération a peut-être déjà abouti. La Console affiche cette incertitude et ne rejoue jamais la mutation automatiquement. Si l'actualisation échoue également, le tableau conserve le dernier inventaire avec une erreur de lecture distincte ; inspectez l'état actuel avant de réessayer. Les autres échecs conservent leur raison signalée. Les actions de cycle de vie continuent de respecter les rôles et la propriété. Un indicateur **Lecture seule** explique les restrictions de cluster ou de plateforme ; placez le focus dessus pour en consulter la raison.

### Déploiements {#deployments}

Ouvrez **Déploiements** dans l'espace de travail système pour voir les transferts et les démarrages enregistrés dans l'ensemble des projets. Choisissez un projet ou une pile pour filtrer le tableau. Une pile enregistrée avec un propriétaire connu renvoie vers la pile de ce projet. Ouvrez **Piles** pour inspecter son état actuel, **Versions** pour sélectionner un build, ou **Audit** pour consulter l'historique complet des événements.

Le tableau par défaut affiche le dernier démarrage enregistré par pile, y compris sa source, son acteur et sa version lorsqu'ils sont enregistrés. Cela ne prouve pas ce qui est actuellement en cours d'exécution. Le tableau séparé des applications historiques conserve les enregistrements plus anciens, dont les étiquettes de version demandées et les statuts de réussite n'établissaient pas un déploiement d'artefact. Son ancien chemin de mutation est désactivé aussi bien en RPC que dans la Console ; utilisez le flux de travail version/pile pour déployer ou revenir à une version précédente.

Les observations de transfert suivent le projet et la pile sélectionnés, y compris les configurations importées. Chaque ligne indique le nœud, l'application, la dernière phase et le message de diagnostic. **Détails du transfert** expose l'identifiant de l'opération, l'heure d'observation et tout identifiant de version. Une observation obsolète ou interrompue indique que l'achèvement est inconnu. Les contrôleurs plus anciens peuvent renvoyer des observations non attribuées, qui disposent d'une liste dépliable distincte. La page ne demande que les vues autorisées pour l'utilisateur actuel. L'interface en ligne de commande expose les mêmes observations via `omnitron stack progress`.

### Alertes {#alerts}

Ouvrez **Alertes** dans la navigation globale pour consulter les alertes de tous les espaces de travail. Lorsque la barre d'état affiche un compteur d'alertes actives, sélectionnez-le pour accéder directement à **Alertes actives** sur `/alerts#firing`. Cela fonctionne également depuis un espace de travail de projet. Le lien de la barre d'état nécessite la permission de lire le résumé des alertes, les alertes actives et les règles.

Les notifications de bureau et sonores utilisent la permission de lecture des alertes actives. La première lecture réussie enregistre ce qui est déjà déclenché. Les alertes ultérieures d'un niveau de gravité supérieur ou égal à celui sélectionné dans **Paramètres** peuvent vous avertir depuis n'importe quelle page, y compris un onglet en arrière-plan. La révocation de l'accès ou la déconnexion annule les lectures en attente. Une session nouvellement autorisée démarre avec sa propre liste d'alertes actives.

La liste des alertes actives affiche jusqu'aux 100 alertes déclenchées les plus récentes, avec leur gravité, leur message et leur heure de déclenchement. Une alerte acquittée reste dans la liste jusqu'à sa résolution. Si les alertes se résolvent avant que vous n'ouvriez le lien, la section indique qu'il n'y a aucune alerte active. L'acquittement d'une alerte et la modification de sa règle nécessitent chacun la permission correspondante ; les mises à jour et suppressions de règles transmettent un paramètre optimiste `expectedRevision` afin que les modifications concurrentes échouent proprement au lieu de s'écraser silencieusement les unes les autres.

Un tiroir unifié **Notifications** (conçu avec `NotificationCenter` de Prism) combine les notifications d'alertes et de flux dans un seul fil et synchronise les accusés de lecture privés par compte entre les onglets via `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` et l'événement push `daemon.inbox_changed`. Les boîtes de dialogue de révision utilisent `ReviewDialog` de Prism afin que les en-têtes et les actions de confirmation restent visibles lors du défilement de longs inventaires.

### Pipelines {#pipelines}

Ouvrez **Pipelines** pour modifier les définitions et **Exécutions** pour inspecter les étapes d'une exécution enregistrée. L'espace de travail sélectionné filtre les définitions selon leurs cibles actuelles et les exécutions selon les cibles enregistrées lors de l'admission ; vous pouvez rechercher des exécutions directement et inspecter le nom d'automatisation d'origine de chaque exécution ainsi que la portée de sa cible. Une définition ayant des cibles dans plusieurs piles apparaît dans chaque espace de travail correspondant. Un reçu historique ne comportant qu'un projet apparaît sous **Toutes les piles** pour ce projet. Les lectures échouées sur les pages suivantes conservent la `page` actuelle dans `AdminDataTable` afin que **Page précédente** reste accessible.

**Annuler l'exécution** affiche un avertissement préalable rappelant aux opérateurs qu'un processus distant peut se poursuivre après l'annulation et que l'annulation n'annule pas les modifications distantes. Si la réponse RPC d'annulation est perdue ou échoue, la Console actualise l'identifiant d'exécution et le pipeline d'origine (sans jamais réessayer automatiquement l'annulation) et affiche l'état observé ou l'indisponibilité accompagné d'un avertissement invitant à vérifier le travail distant sur le nœud. Les lignes de l'historique des exécutions (même sans accès aux détails) ainsi que les détails d'exécution affichent un avertissement de vérification du travail distant pour les exécutions `cancelling`, `cancelled` et `interrupted`. Les exécutions dont une étape signale `remoteOutcome === 'unconfirmed'` passent à l'état d'avertissement, retiennent les reçus de confirmation de build et de déploiement (affichant **Non confirmé** dans l'activité de déploiement), excluent les étapes de build non confirmées de la dernière étape de build terminée et étiquettent les résultats des étapes (`· Script exited`, `· Remote command exited` ou `· Remote command unconfirmed`). À partir d'une exécution interrompue, utilisez **Inspecter les reçus distants** pour vérifier la cible ou **Poursuivre les étapes restantes** pour reprendre le travail examiné. La fermeture du tiroir des détails d'exécution restaure le focus clavier sur la zone d'affichage du tableau d'historique des exécutions (ou le champ de recherche) lorsque l'interrogation en arrière-plan retire l'exécution d'un filtre actif, et ignore l'animation de glissement sous `prefers-reduced-motion: reduce`.

### Traces {#traces}

`/traces` est la visionneuse de traces distribuées à l'échelle du système, alimentée par `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` et `OmnitronTraces.getServiceMap`. La navigation depuis le `traceId` d'une entrée de journal ouvre et charge directement les traces correspondantes en une seule requête tout en conservant le contexte de navigation. La liste des traces interroge `queryTraces` toutes les 15 secondes (en se mettant en pause lorsque la boîte de dialogue de détail de trace est ouverte, avec une actualisation manuelle via le bouton de la barre d'outils ou la touche `R`).

Filtrez la liste des traces récentes (jusqu'à 50 traces correspondantes, paginées à 10 lignes par page via `AdminDataTable`) par **Service**, **Opération** et **Durée min. (ms)**, ou réinitialisez tous les filtres en un clic. La sélection d'une ligne de trace ouvre une boîte de dialogue modale **Détails de la trace** affichant **`TraceTimeline`**, qui montre pour chaque span son service, son opération, sa barre chronologique relative, sa durée et une puce d'état `ok` / `error`. Au-dessus de la liste, **Carte des services** est repliée par défaut derrière son bouton à bascule ; lorsqu'elle est dépliée, elle exécute sa propre interrogation `getServiceMap` toutes les 15 secondes et présente sous forme de tableau le nombre d'appels source-cible, la latence moyenne et le pourcentage d'erreurs (mis en surbrillance dès que `row.errorRate > 0`).

### Nœuds {#nodes}

`/nodes` — inventaire des nœuds de la flotte. Par nœud :
- Statut, nom d'hôte, horodatage de dernière observation.
- Barre de disponibilité (90 jours de segments verts/jaunes/rouges — alimentée par `getUptimeBar`).
- L'heure du dernier contrôle de santé enregistré est actualisée avec le statut du nœud, indépendamment de l'agrégation historique plus lente. Une lecture d'historique indisponible conserve la dernière preuve et affiche un avertissement.
- Test de connectivité SSH.
- Actions par nœud : drainer, supprimer, modifier.
- La modification de l'hôte, du port SSH, de l'utilisateur ou de la méthode d'authentification d'un nœud efface tout brouillon d'identifiant SSH saisi et bloque **Enregistrer** jusqu'à ce qu'une clé répertoriée ou un mot de passe soit explicitement sélectionné pour la nouvelle destination ; les clés découvertes ne sont jamais sélectionnées automatiquement. Renommer un nœud conserve ses identifiants enregistrés. Le remplacement d'une clé chiffrée nécessite soit une nouvelle phrase secrète, soit de cocher explicitement l'option permettant de supprimer la phrase secrète enregistrée. La perte de l'accès à la découverte des clés efface uniquement les champs de clé et de phrase secrète.
- **Diagnostiquer** signale la participation au cluster, les applications de nœud défaillantes (en faisant expirer les contrôles de disponibilité obsolètes plutôt que de présenter d'anciennes réussites comme actuelles) et les opérations destinataires annoncées par ce backend ; les filtres de nœuds défaillants conservent le focus lors de l'investigation des diagnostics ciblés. Les preuves de participation manquantes provenant d'un démon plus ancien sont affichées comme inconnues.

Dans **Nœuds → Mises à jour des backends gérés**, un administrateur choisit le build et l'ordre des serveurs. **Préparer depuis le catalogue du contrôleur** distribue un runtime scellé correspondant à chaque serveur. La préparation renvoie immédiatement un lien et affiche la progression de la qualification, un minuteur en direct du temps écoulé, les puces **Actuel au pré-contrôle** et `preflightSelectionRevision` sous **Détails du propriétaire et du retour arrière**. Passez en revue le candidat, le propriétaire et la cible de retour arrière de chaque serveur avant de choisir **Appliquer le plan examiné**. Les paramètres d'URL `?rollout=` répétés ou vides sont rejetés avec une réinitialisation vers **Dernier déploiement** ; une protection par onglet via `sessionStorage` + en cours d'exécution bloque les clics en double sur la planification ou l'application pendant la réconciliation, écarte les reçus obsolètes ou régressifs (`discardSuperseded`), propose les contrôles **Vérifier le statut** et **Suivre la requête**, et actualise automatiquement le tableau des nœuds dès qu'un déploiement atteint un état terminal. Les lecteurs peuvent rouvrir le reçu pour voir ce qui s'est terminé et où l'exécution s'est arrêtée. Consultez [transfert de flotte](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) pour la préparation des artefacts, les commandes CLI et la récupération.

### Sauvegardes {#backups}

Ouvrez **Infrastructure → Sauvegardes** (`/backups`, portée système) pour inspecter la couverture des sauvegardes, les enregistrements d'archives et les reçus d'opérations sans exécuter de mutations. La page nécessite au moins l'une des autorisations `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. **Sauvegardes** (`/backups?tab=archives|operations`) comme **Paramètres** (`/settings?tab=sessions|security|notifications`) prennent tous deux en charge les URL `?tab=` pouvant être mises en favoris, l'historique Précédent/Suivant du navigateur et le repli tenant compte des permissions ; **Paramètres** charge les sessions actives à la demande. Chaque onglet se charge indépendamment à l'ouverture avec un bouton manuel **Actualiser** et masque les lignes précédentes en cas d'échec de lecture :

- **Couverture** (`getBackupStatus`) : avertissements de pause d'admission ou d'opération non confirmée, planifications configurées (prochaine exécution, résultat du dernier passage, échecs, compteurs d'éléments ignorés et exclus), exclusions planifiées et couverture par pile.
- **Archives** (`listBackups`) : tableau consultable par origine, base de données, bucket ou identifiant d'archive avec date UTC et taille, mentionnant explicitement les origines historiques non enregistrées et la portée du corps des objets.
- **Opérations** (`listOperations`) : reçus de sauvegarde/restauration en attente et examinés, y compris les identifiants d'opération et les états `Reviewed · outcome still unknown`.

Les enregistrements d'archives et les noms de planification affichés proviennent de l'index du contrôleur ; ils ne vérifient pas l'accessibilité de la destination ni ne prouvent que la restauration est prête. Utilisez [`omnitron backup`](./cli.md#backups) pour les mutations et la récupération opérationnelle.

### Projets {#projects}

`/projects` est le registre des projets à l'échelle du système, actualisé toutes les 15 secondes
lorsque l'onglet est visible et reflété par le sélecteur d'espace de travail dans l'en-tête. Recherchez
les projets enregistrés par nom ou par chemin ; chaque carte affiche le nom d'affichage
du projet et son identifiant de registre, le nombre de stacks actives par rapport au total des stacks enregistrées
(en séparant les sources de configuration principales et importées), le chemin absolu du répertoire,
les stacks activées et l'ancienneté de l'enregistrement ; la sélection d'une carte ouvre l'espace
de travail de ce projet. Les modifications d'enregistrement protègent contre les révisions obsolètes lorsque les métadonnées du projet
changent de manière concurrente.

Les actions disponibles dépendent des permissions `OmnitronProject` :

- **Créer un projet** (`reviewProjectCreation` et `createProject`) — génère l'ossature d'un
  projet de démarrage vérifié.
- **Ajouter un projet existant** (`addProject`) — enregistre un répertoire de dépôt
  existant contenant une configuration Omnitron (après prévisualisation avec
  `omnitron init --existing --check`).
- **Importer des stacks** (`importConfiguration`) — rattache des configurations de stacks
  issues de sous-répertoires au projet sélectionné.
- **Paramètres du projet** (`updateProject`) — met à jour le chemin du dépôt
  enregistré et liste les configurations de stacks rattachées.
- **Supprimer l'enregistrement** (`removeProject`) — désenregistre le projet sans
  supprimer aucun fichier ni aucune ressource conservée sur disque, en affichant les motifs de blocage
  (y compris `runningStacks > 0`) lorsque la suppression est bloquée.

### Système {#system}

Ouvrez `/system` pour inspecter l'hôte qui exécute un démon. **Host** sélectionne le démon connecté ou un nœud de maillage enregistré lorsque votre rôle autorise les lectures à distance. Le nœud sélectionné et l'onglet de détail figurent dans l'URL. Chaque relevé identifie l'hôte émetteur, l'heure de collecte et la durée. **Live** interroge toutes les cinq secondes tant que l'onglet est visible. Mettez-le en pause pour comparer les valeurs ou utilisez **Refresh system snapshot** pour une observation ponctuelle.

Dans Omnitron 0.4.15, **Inspect storage** ouvre les relevés matériels lorsque l'hôte sélectionné signale un défaut. Dans l'onglet **Storage**, l'état matériel et la capacité du système de fichiers restent visibles indépendamment. Vous pouvez voir combien de membres d'un miroir sont synchronisés même lorsqu'un système de fichiers dispose d'un large espace libre. Consultez [Diagnostiquer un miroir dégradé](diagnostics.md#host-storage-health).

Le contrôleur demande au nœud sélectionné son propre instantané via le maillage authentifié. Les deux extrémités doivent prendre en charge cette lecture. Si un nœud plus ancien refuse le justificatif du maillage, la page indique le nom du nœud et la permission à vérifier. Un lecteur peut sélectionner un nœud. Le justificatif du nœud ne peut répondre que pour son propre hôte.

La charge CPU, la mémoire engagée, le point de montage le plus rempli et le débit réseau partagent un résumé compact. **Overview** inclut la durée de disponibilité de l'hôte et du démon, la mémoire du processus, le build signalé et la charge par cœur dépliable. **Storage** liste tous les points de montage signalés par taux d'utilisation avec leurs octets disponibles. **Network** liste les interfaces externes signalées avec les deux familles IP et la vitesse de liaison. Sur les pairs mis à jour, le débit agrège les interfaces externes actives dès que des échantillons sont disponibles. Les pairs plus anciens signalent leur périmètre d'échantillonnage réseau d'origine.

Un instantané partiel nomme chaque collecteur manquant et sa raison. Un pair indisponible conserve sa propre dernière observation accompagnée d'un avertissement. Le changement d'hôte efface le relevé précédent. Un instantané vieux de plus de 15 secondes est marqué comme obsolète. Une horloge distante en avance de plus de 15 secondes est signalée séparément. La CLI et les agents peuvent obtenir le même instantané avec `omnitron --json system --node <id>`.

### Concepteur de tableaux de bord {#dashboard-builder}

Ouvrez `/dashboard-builder`, sélectionnez un tableau de bord, puis choisissez **Edit layout**. **Add panel** vous permet de choisir les compteurs d'applications et les totaux de ressources, l'historique conservé du CPU ou de la mémoire, les échecs et redémarrages, le runtime du contrôleur ou les alertes actives. Définissez le titre, la largeur et le nom exact facultatif de l'application. Un panneau d'application suit le projet et la stack sélectionnés. Les panneaux du contrôleur identifient explicitement leur périmètre.

Utilisez les options d'un panneau pour le modifier, le déplacer plus tôt ou plus tard (y compris via des
déplacements directs au clavier avec protection contre les conflits lors de modifications concurrentes de la disposition), ou
le supprimer. Ces actions fonctionnent au clavier. Les cartes se réorganisent sur une seule colonne sur les écrans étroits. L'action **Data** d'un graphique ouvre les observations exactes qui le sous-tendent. Les graphiques historiques utilisent les échantillons conservés avec leurs horodatages d'origine. Les échantillons manquants laissent des vides. Une source indisponible ou une permission manquante apparaît sur le panneau concerné. Une requête d'alerte en échec ne peut pas se transformer en un compteur à zéro.

Lorsque **Live** est en pause, la sélection d'une autre source de données ou fenêtre d'historique la lit une seule fois. **Refresh** demande une autre observation.

**Dashboard options → Settings** modifie le nom, l'intervalle d'actualisation et la fenêtre d'historique. **New dashboard** crée un tableau vide. **Duplicate** crée une disposition indépendante. **Export layout** et **Import layout** transfèrent du JSON versionné entre navigateurs. Les importations valident la disposition et créent un tableau de bord distinct. Les modifications de disposition sont enregistrées dans ce navigateur. Si le stockage refuse une écriture, exportez la disposition de la session avant de fermer. Le document contient les définitions des panneaux et les filtres. Les mesures et les permissions proviennent de la Console réceptrice.

### Paramètres {#settings}

`/settings` utilise quatre onglets Prism pour le compte connecté et les préférences
d'alerte locales au navigateur :

- **General** — affiche le profil du compte actuel (nom d'utilisateur, nom d'affichage,
  rôle, identifiant utilisateur) à côté de la carte **Backend runtime** (`BackendRuntimeCard`).
- **Security** — changement de mot de passe en libre-service validé côté client avec
  `consolePasswordError` avant l'appel à `OmnitronAuth.changePassword`.
- **Sessions** — liste les sessions actives depuis `OmnitronAuth.getActiveSessions`,
  marque la session `current`, révoque individuellement les sessions autres que la session courante via
  `OmnitronAuth.signOut` et propose **Revoke All Others** lorsque plus d'une
  autre session est active.
- **Notifications** — bascules locales au navigateur (`localStorage`) pour les notifications de bureau
  (demandant la permission `Notification` du navigateur lors de l'activation), les alertes sonores
  et le seuil de sévérité minimal (`ALERT_SEVERITIES` : `info`,
  `warning`, `critical`).

La sélection du thème (**Light**, **Dark**, **Use system theme**) se trouve dans le menu
**Account** de l'en-tête plutôt que dans un onglet dédié de Paramètres.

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
`signIn`, `validateToken`, `validateSession`, `refreshSession` et `signOut` déclarent un accès de transport anonyme. Les identifiants de session restent des justificatifs au porteur ; la déconnexion authentifiée vérifie en plus la propriété.

## RBAC dans l'interface {#rbac-in-the-ui}

L'application web utilise les trois rôles humains du démon (`viewer`, `operator`, `admin`) via `OmnitronAccess.describe()`. La réponse est construite à partir des décorateurs RPC actifs et des règles d'autorisation. Il n'existe aucune matrice de rôles maintenue indépendamment dans le navigateur.

| Surface | Comportement |
| --- | --- |
| Navigation et pages protégées | Affichées uniquement lorsque la méthode de lecture sous-jacente est accordée (`/audit` nécessite à la fois `OmnitronAudit.available` et `OmnitronAudit.list` ; `/pipelines` du projet nécessite `OmnitronPipelines.listWorkspace` ; `/backups` nécessite n'importe quel droit de lecture `OmnitronBackups`) |
| Contrôles et boîtes de dialogue de mutation | Masqués lorsque la capacité RPC correspondante est absente |
| Accès | Affiche les droits de méthode du compte actuel ; les contrôles de compte administrateur nécessitent leurs propres droits |
| Espace de travail SSH | Réservé à l'administrateur, avec vérifications de session active et de propriété sur chaque opération |
| Paramètres | Préférences du compte/de la session en cours et changements de mot de passe |

`useAccess()` et `Can` consomment des capacités typées `service.method` ; `AccessBoundary` utilise l'entrée d'authentification par garde uniquement de Prism. Une vérification manquante ou échouée n'accorde rien. Le démon applique indépendamment chaque requête. Consultez [Accès à la console](./access.md) pour les limites et points d'extension.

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

Les canaux sont validés par rapport à `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, etc. — les noms inconnus renvoient `400 Bad Request`), et `unsubscribe()` ne prend aucun argument car elle libère l'abonnement du pair appelant. La Console utilise deux transports pour une seule API Netron. Les appels typés tels que `OmnitronLogs.queryLogs` et `OmnitronNodes.getKernelRollout` utilisent le transport HTTP sous `/netron/` (en distinguant les pertes de transport ambiguës des échecs confirmés avec `isLostRpcAcknowledgement` depuis `@omnitron-dev/omnitron/dto/services`). Les événements push utilisent le transport WebSocket sur `/ws`. Le navigateur authentifie son pair Netron et s'abonne via `OmnitronEvents`.

L'application web s'abonne via un unique `DaemonWsClient`
(`src/netron/ws-client.ts`) qui alimente le store temps réel partagé.
La barre d'état maintient un abonnement dans toute la Console authentifiée,
y compris lors d'un accès direct à Access, Files ou Terminal. Les abonnements des pages partagent
la même connexion ; quitter une page ne déconnecte pas la barre d'état.

**Live** signifie que l'authentification et l'abonnement aux événements ont tous deux réussi.
**Polling** signifie que le push est indisponible et qu'une interrogation bornée fournit les mises à jour.
La libération du dernier consommateur réinitialise immédiatement l'état de connexion ; une page précédemment
connectée ne peut pas laisser un indicateur Live obsolète derrière elle. La déconnexion et les sessions
révoquées ferment leurs abonnements. Ces règles s'appliquent à chaque rôle autorisé.

## Modes de build et d'exécution {#build--run-modes}

### Mode développement {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Le client RPC utilise une `baseUrl` relative ; le serveur de développement Vite
sert donc de proxy vers le démon (voir `vite.config.ts`) : `/netron/*` →
`http://localhost:9801` (HTTP du démon) et `/ws` → le transport WebSocket Netron
du démon sur `:9802`. Le démon doit déjà être en cours d'exécution (`omnitron up`).

Le serveur de développement écoute délibérément sur `9810`, en dehors de la plage `9800`–`9803`.
Il demandait auparavant le port `9802` — le port WebSocket du démon — et ne
pouvait donc pas démarrer lorsque le démon auquel il doit s'adresser était actif,
tandis que son propre proxy `/ws` pointait sur lui-même. Connectez-vous avec le même compte que celui utilisé pour le
build de production — la migration `001_initial_schema` initialise un unique
utilisateur `admin` avec le mot de passe `admin` au premier démarrage du démon, et ce
mot de passe doit être modifié dans Settings → Security avant toute exposition externe. Le démarrage de la Console se replie sur l'interface de bouclage (loopback) tant que ces identifiants initiaux restent utilisés. Un nœud maître refuse l'enregistrement public TCP/HTTP/WebSocket tant que la vérification des identifiants ne confirme pas que ce mot de passe initial n'est plus accepté ; une vérification indisponible refuse également la publication.

### Build de production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Le bundle compilé est généré dans `webapp/dist/`. Il n'est **pas** servi
directement par le démon — `omnitron webapp start` lance un conteneur
`omnitron-nginx` qui monte `dist/`, le sert sur `:9800` et agit en
reverse-proxy pour `/netron/*` vers l'écouteur HTTP du démon (`:9801`)
et `/ws` vers son transport WebSocket (`:9802`).

Un conteneur nginx en cours d'exécution peut lire ce répertoire directement. Pour effectuer une validation
pendant que Console sert du trafic, utilisez le [build isolé](#publishing-console-updates)
depuis la racine du dépôt Omni. Le répertoire de sortie doit être nouveau.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activez ensemble le backend et le frontend lorsqu'une modification ajoute des services RPC.
`OmnitronAccess` et `OmnitronTerminal` sont enregistrés lors du démarrage du nœud maître ;
copier simplement les ressources navigateur ne suffit pas à les activer. Planifiez le redémarrage du démon en fonction
des charges de travail supervisées, vérifiez les nouveaux services via la CLI, puis basculez les
ressources servies. Conservez le frontend précédent à disposition pour pouvoir revenir en arrière.

Avant le redémarrage, relevez le statut de chaque application et l'état de ses processus enfants,
et pas uniquement le nombre total de services en ligne. Vérifiez que les exécutables natifs existent toujours,
que le graphe de dépendances installé résout bien l'instance Titan prévue et
que les vérifications d'exécution immuables réussissent. Des processus de longue durée peuvent rester sains
même après que leurs dépendances sur disque sont devenues incompatibles avec un nouveau démarrage.

Conservez le backend précédent, le frontend, la configuration, un instantané cohérent de la base
de données, les fichiers de verrouillage (lockfiles) et les artefacts réels des dépendances. Une révision source ou un
manifeste de hachage ne suffisent pas à reconstruire un environnement d'exécution lié au développement non archivé.
Ne remplacez pas l'ancien hachage d'intégrité d'une expérience pour accepter de nouvelles dépendances ;
enregistrez une continuation distincte et conservez ses résultats précédents.

Après l'activation, vérifiez les permissions effectives avec `omnitron access show`,
comparez chaque processus qui tournait auparavant avec l'état de référence et vérifiez l'état de santé des applications
en plus du statut des processus. Testez les vues administrateur, opérateur et lecteur,
la révocation de session ainsi qu'une connexion SSH vérifiée indépendamment. Vérifiez que
les changements de confiance et les événements du cycle de vie des terminaux apparaissent dans Audit. Supprimez les comptes
de test temporaires et fermez les shells de test après vérification.

### Ouvrir l'application web {#open-the-webapp}

| Commande | Effet |
| ------- | ------ |
| `omnitron webapp build` | Compiler le bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Démarrer le conteneur `omnitron-nginx` servant les fichiers statiques + la passerelle (`-f`/`--force` le recrée) |
| `omnitron webapp stop` | Arrêter et supprimer le conteneur nginx |
| `omnitron webapp status` | Indiquer si le conteneur de la console est en cours d'exécution / sain |
| `omnitron webapp open` | Ouvrir l'application web en cours d'exécution dans le navigateur système (la démarre d'abord si elle est arrêtée) |

Toutes les commandes de cycle de vie de Console prennent en charge `--json` avec un unique résultat structuré et
aucun texte de progression. Une action ultérieure qui échoue après un démarrage réussi est signalée par
`outcome: "applied"`, plutôt que de laisser entendre que Console a été arrêtée de nouveau.
Utilisez `omnitron --json webapp status` pour inspecter l'état observé du conteneur ;
voir [Sortie CLI et résultats du cycle de vie](./cli.md#webapp-console-ui).


## Sélecteur de projet {#project-switcher}

L'en-tête affiche l'espace de travail désigné par l'URL actuelle. Utilisez le menu de l'espace de travail pour revenir à un projet. L'ouverture d'un lien vers un autre projet vous redirige vers le propriétaire de la ressource, même dans un nouvel onglet. Le bouton Précédent du navigateur ramène à l'adresse précédente et à son filtre de pile.

## Données vides et indisponibles {#empty--error-states}

Un inventaire terminé ne contenant aucune entrée affiche un état vide. Un échec de lecture
initial affiche son erreur ainsi qu'une action pour réessayer. Lorsqu'un rafraîchissement échoue après un
succès antérieur, les pages qui conservent la dernière observation l'indiquent comme obsolète (stale).
Un refus d'accès efface les mesures protégées dans la vue concernée. Une réponse tardive
provenant de la vue précédente ne peut pas la repeupler. Vérifiez l'espace de travail actuel
et les permissions avant de réessayer.

## Caractéristiques de performance {#performance-characteristics}

- **Découpage du code (code-splitting)** — chaque page est chargée avec `React.lazy`.
- **HMR** — Vite + SWC ; instantané en développement.
- **Polling + push** — les pages interrogent le démon à intervalle régulier et
  le store temps réel partagé `zustand` applique les événements poussés ; sans
  couche de cache TanStack/React Query. `usePolledResource` et
  `usePollingEffect` lient le polling dans `useLayoutEffect` (en ne mettant à jour les références de callback
  qu'après les rendus validés) afin que React `<Suspense>` déconnecte les minuteurs et
  mette en pause les lectures en arrière-plan lorsqu'une vue est suspendue ou masquée, et que les lecteurs
  d'inventaire montés restent disponibles pendant les interrogations en phase de layout.
- **WebSocket** pour les abonnés à `OmnitronEvents` — une
  socket `DaemonWsClient` par onglet.

## Ajouter une nouvelle page {#adding-a-new-page}

1. Placez la page sous `src/pages/` et enregistrez sa route paresseuse dans `src/routes/index.tsx`.
2. Déclarez la portée système ou projet de la page, les permissions RPC requises et la prise en charge du filtre de pile dans `src/routes/navigation.tsx`. La barre latérale, la palette de commandes et la garde de route lisent la même définition. Utilisez le constructeur d'URL d'espace de travail partagé pour les liens vers des ressources.
3. Effectuez les lectures via le service Netron typé dans `src/netron/client.ts`. Réutilisez l'inventaire partagé pour les données de projet et `usePolledResource` pour les relevés rafraîchis indépendamment.
4. Testez l'accès direct par URL, les changements d'espace de travail et le rôle le moins privilégié pouvant utiliser la page.

## Anti-patrons {#anti-patterns}

- **Stocker des secrets dans `localStorage`.** N'y stockez que le jeton d'authentification ;
  pour de véritables secrets, le service `OmnitronSecrets` du démon est l'endroit
  approprié.
- **Interroger en polling au lieu de s'abonner.** Lorsque `OmnitronEvents`
  émet déjà le changement, utilisez-le — cela évite au démon de nombreux
  allers-retours RPC.
- **Contourner `AuthGuard`.** Chaque route protégée doit se trouver
  sous le wrapper `<AuthGuard>` ; les vérifications d'authentification ad hoc par page
  finissent par dériver.
- **Appeler le démon directement avec `fetch`.** Utilisez les proxies de service
  typés depuis `src/netron/client.ts` — ils transportent le
  jeton porteur (bearer token) et vous fournissent un typage de bout en bout issu des DTO du démon.

## Administration SSH et des rôles {#ssh-and-role-administration}

[L'espace de travail SSH](./terminal.md) propose des onglets de terminal indépendants, une vue scindée, une recherche, un examen du collage et un cycle de vie CLI/backend partagé via Xec. Il est chargé paresseusement et reste monté lors de la navigation après sa première utilisation.

[Accès](./access.md) affiche la politique du démon en cours d'exécution à chaque rôle humain. Les administrateurs peuvent créer des comptes, modifier des rôles et révoquer des sessions. Les modifications de compte et leurs lignes d'audit sont validées ensemble ; les requêtes sur l'annuaire des comptes ne renvoient jamais de hachages de mot de passe ni de secrets de second facteur.

## Navigation compacte et défilement {#compact-navigation-and-scrolling}

Les pages de la Console utilisent un fil d'Ariane unique pour situer l'utilisateur et assurer la navigation. Un titre masqué de niveau 1 et le titre de l'onglet du navigateur conservent le nom de la page pour l'accessibilité. Les éléments parents du fil d'Ariane reposent sur le routage côté client, de sorte que la navigation entre sections préserve les espaces de travail montés et leurs sessions SSH. Les actions de page restent à côté du fil d'Ariane ; les titres de contenu continuent d'identifier les cartes et les sous-sections.

L'élément actif de la barre latérale indique la section à laquelle appartient la ressource ouverte. Les niveaux parents du fil d'Ariane pointent vers les inventaires que l'opérateur peut consulter. Le bouton Précédent du navigateur restaure la page d'origine avec son espace de travail et son filtre initiaux.

Le shell applicatif occupe toute la fenêtre d'affichage disponible. Son en-tête, sa navigation et sa barre d'état restent fixes dans la fenêtre, tandis que les pages ordinaires défilent dans la zone principale. Les panneaux SSH et le canevas de topologie gèrent leur propre défilement interne. La barre d'état masque progressivement les détails secondaires sur les écrans étroits tout en conservant l'état de la connexion et la santé de l'application. Les jetons de thème Prism fournissent les couleurs d'arrière-plan, de texte, de curseur et de sélection du terminal.


### Retour d'information des opérations {#feedback-for-operations}

Les actions déclenchées par l'utilisateur répondent immédiatement au point d'interaction. Le composant partagé
`OperationStatus` de la Console affiche le nom de l'opération, le contexte pertinent et le temps d'attente
écoulé ; les boutons de chargement MUI empêchent les soumissions répétées. Au bout de dix secondes, le
statut indique explicitement qu'il attend toujours une confirmation. Il s'agit d'indicateurs d'attente,
et non d'estimations de progression. Les lecteurs d'écran reçoivent l'état de l'opération sans annonce
vocale chaque seconde ; les préférences de réduction des animations sont respectées.

La connexion et la fermeture SSH, l'ouverture et l'enregistrement de fichiers, les contrôles de transfert,
les modifications de comptes et de rôles, les importations de stacks, les lectures, planifications et
modifications de topologie, l'enregistrement de définitions d'automatisation, le nettoyage des releases et
l'actualisation manuelle des nœuds utilisent ce retour d'information. Les erreurs restent dans la boîte de
dialogue ou l'espace de travail où l'opération a été demandée. Les mutations ne sont pas relancées
automatiquement. L'expiration d'un délai de requête ne doit pas être présentée comme la preuve que
l'opération distante a échoué ou a été annulée.

Lors d'une actualisation en arrière-plan, la vue autorisée actuelle peut conserver la dernière lecture
réussie. Une actualisation explicite affiche son propre état d'attente. Les transferts conservent la
progression en octets et en fichiers fournie par le démon ; un téléversement en attente de publication
n'implique pas que l'opération est terminée du seul fait que tous les octets ont été transmis.

Le contrat de conception pour chaque nouvelle action est identique : un accusé de réception immédiat,
un état d'attente fidèle à la réalité, un résultat confirmé ou un échec exploitable, et des détails à la
demande. Conservez le retour principal à côté du contrôle déclencheur ; évitez les bannières et boîtes
de dialogue redondantes. Un état d'achèvement inconnu constitue un état distinct, jamais un succès ni un
pourcentage inventé. Le focus clavier et les annonces d'état accessibles font partie intégrante de
l'action, et non d'un mode d'interaction supplémentaire.

La CLI et les agents doivent recevoir les mêmes catégories de résultats et les mêmes identifiants de
diagnostic que la Console. En HTTP RPC, des codes d'erreur numériques stables distinguent l'accès refusé
(403), la perte d'identité (401), les conflits (409) et l'indisponibilité de l'autorité (503). Ni un
indicateur de chargement ni une chaîne d'erreur en anglais ne constituent un contrat d'automatisation.

### Lire un événement de journal développé {#reading-an-expanded-log-event}

Un événement développé prolonge la ligne sélectionnée sur une surface unique, avec un fin repère de niveau
et un contexte aligné séparé par de minces filets. Les messages multilignes conservent leurs sauts de ligne
et les jetons longs passent à la ligne dans la fenêtre d'affichage. Sur les fenêtres étroites, le message
se place sous son horodatage, son application et son niveau, et les champs de métadonnées s'empilent.

**Entrée** ou **Espace** sur la ligne permet de la développer. **Échap** replie l'événement et replace le
focus sur le bouton de déploiement. Les champs applicatifs, les heures d'événement et de capture, le flux
source, la trace et les libellés restent lisibles sans ouvrir une carte JSON. **Événement brut** affiche
l'enregistrement d'origine complet, y compris la séquence de capture et les métadonnées de réception.
**Copier le JSON** copie cet enregistrement et signale toute défaillance du presse-papiers avec une
solution de repli en texte sélectionnable.

### Tableaux, filtres et superpositions {#tables-filters-and-overlays}

Les composants partagés Prism `Table` et `AdminDataTable` confinent le défilement horizontal à l'intérieur
de `TableViewport`. Placez le focus sur une région de tableau nommée pour faire défiler au clavier ; les
lignes dotées de `onRowClick` acceptent également Entrée et Espace sans intercepter les liens ou boutons
imbriqués. La pagination reste en dehors des lignes défilantes et se réagence lorsque son conteneur est
étroit. `maxHeight` contraint les lignes, pas la pagination. La Console attribue aux grands tableaux
opérationnels une largeur minimale lisible au lieu de compresser leurs colonnes dans la fenêtre.

L'audit est un historique réservé aux administrateurs recensant les actions du plan de contrôle à travers
les projets ; le sélecteur d'espace de travail ne le restreint pas. Les filtres de ressource, d'action et
d'acteur sont explicites. Chaque ligne affiche un horodatage compact, une action, un résultat et un acteur.
Développez-la d'un clic, avec Entrée ou Espace pour consulter l'heure exacte, la ressource, l'origine et
les détails structurés via le même moteur de rendu de champs que les journaux applicatifs. Échap replie
les détails. Les identifiants longs passent à la ligne au sein de la rangée.

Les badges d'acteur conservent la distinction entre **Client local** (`omnitron-local`, CLI ou MCP admis
via le socket Unix privé), **Système** (action propre du démon), **Service** (autre principal du plan de
contrôle) et **Utilisateur** (compte de la Console). L'identité complète enregistrée reste disponible dans
les détails ; un badge n'invente pas de nom d'utilisateur et ne fusionne pas des principaux distincts.

**Charger les plus anciens** fige la page visible et suit l'ID de la dernière entrée. Le serveur départage
les horodatages identiques par ID et compare les horodatages dans PostgreSQL, afin que la précision moindre
des horodatages en JavaScript ne puisse pas sauter d'enregistrements. **Reprendre** ou **Actualiser**
ramène à la page la plus récente. Un curseur supprimé nécessite une actualisation ; un historique
indisponible n'est pas représenté comme un journal vide et sain. Les détails structurés sont bornés et
les données d'identification sont masquées tant à l'écriture qu'à la lecture, y compris dans les tableaux
imbriqués d'anciens enregistrements. Les anciens marqueurs `[object]` ne peuvent pas restituer des
informations qui n'ont jamais été enregistrées.

La section Accès utilise un menu compact d'actions sur les comptes, une référence des rôles repliable et
une recherche de permissions effaçable dotée d'un état explicite d'absence de correspondance. Les
permissions continuent de provenir du démon ; le réagencement visuel ne modifie pas la politique.

Les formulaires et menus héritent des surcharges MUI de Prism. Les boîtes de dialogue remplissent les
petites fenêtres d'affichage grâce à `100dvh` ; leur contenu défile tandis que les boutons d'action restent
accessibles. Les libellés de menu longs passent à la ligne, les paires de champs de formulaire s'empilent
sur les petites fenêtres, et les actions secondaires de compte rendent le focus clavier à leur déclencheur
lorsqu'elles sont fermées. Ouvrez une boîte de dialogue de confirmation pour passer en revue une opération ;
le simple fait d'ouvrir un menu ou un formulaire ne l'exécute pas.

La sélection d'espace de travail utilise le même menu MUI et les mêmes espacements Prism que les actions
de ligne, les contrôles Select et les menus contextuels. Les groupes de menus ont un espacement symétrique
autour des séparateurs, et le menu défile dans la fenêtre d'affichage comme une seule région clavier. Les
touches fléchées permettent de passer d'un élément à l'autre ; Début/Fin atteignent ses extrémités.
**Ajouter un projet** ouvre le formulaire d'enregistrement existant et n'est proposé qu'avec
`OmnitronProject.addProject` ; ouvrir le formulaire n'enregistre rien.

Exécutez tous les tests de la Console avec `pnpm --dir apps/omnitron/webapp test`. Cette commande inclut
à la fois les tests de `test/webapp` et ceux colocalisés dans `webapp/src` en utilisant les mêmes alias
que la suite du paquet, y compris les points de connexion réels des nœuds de topologie.

La Console transmet le thème partagé `omnitronTheme` de Prism à `PrismProvider`. Ce thème fournit les surfaces claires et sombres, la géométrie des composants et les états d'interaction.

## Espace de travail d'automatisation {#automation-workspace}

Les administrateurs utilisent **Pipelines** pour modifier les dépendances entre tâches, sélectionner les cibles d'exécution et passer en revue une définition exacte avant de lancer une exécution. Ouvrez une exécution enregistrée pour inspecter ses étapes et sa sortie. [Exécution et reprise de pipelines](./automation.md)

**Flows** relie des sources, des décisions et des sorties. Un administrateur peut tester un événement d'exemple et inspecter l'effet proposé avant d'activer le graphe dans l'espace de travail sélectionné. [Créer un flux d'événements](./flows.md)

**Agent Studio** relie un opérateur à une équipe via des connecteurs d'abonnement locaux. Dans l'espace de travail système, un entretien peut recommander un modèle de démarrage de projet. Dans un espace de travail de projet, la conversation appartient à ce projet et peut être limitée à une seule stack. Les brouillons, les pièces jointes et les envois en attente restent isolés dans leur conversation d'origine, et les identifiants cibles de requête en double sont rejetés. L'opérateur examine la proposition. La création de fichiers et le déploiement utilisent les permissions et le processus de révision de leurs services respectifs. [Essayer Agent Studio](./studio.md#try-agent-studio)

## Configuration de la surveillance {#watch-configuration}

La réactivation de la surveillance utilise la dernière configuration de démarrage ou de rechargement acceptée par le démon, y compris une configuration sélectionnée depuis un projet enregistré. Elle ne redécouvre pas une configuration sans rapport depuis le répertoire de travail de l'appelant. Les observateurs de build des applications enregistrées apparaissent dans le même état de surveillance que les observateurs de fichiers classiques.

Les lectures de définition, les builds initiaux et les reconstructions déclenchées par la surveillance
résolvent les libellés source et les diagnostics du compilateur par rapport au point d'entrée source.
Ils ne dépendent pas du répertoire de travail du processus contrôleur. Les sources des paquets de
l'espace de travail sont compilées selon la même politique de résolution ; les paquets installés conservent
leur identité de dépendance à l'exécution.


## Espace de travail des fichiers {#file-workspace}

[Fichiers](./files.md) propose deux emplacements de nœuds indépendants à onglets, une édition de texte avec contrôle de version et des copies durables entre nœuds. Les onglets Prism et les zones d'affichage de tableaux partagent le shell de la Console ; CodeMirror ne se charge qu'à l'ouverture d'un document. Les fenêtres étroites conservent les deux panneaux derrière un sélecteur A/B. L'exportation par défaut est `/`, limitée par l'autorisation de l'administrateur et le compte système du démon ; la configuration du nœud peut restreindre les racines, les passer en lecture seule ou en désactiver l'accès. La sélection d'un répertoire expose des modes explicites de fichier d'archive et de compression-restauration, avec détection des formats pris en charge sur les nœuds choisis. La progression du transfert distingue les instantanés, l'encodage, les octets réseau, la restauration et la publication incomplète ; les échecs de nettoyage conservent une action de nouvelle tentative dédiée.


## Contrats d'API partagés {#shared-api-contracts}

La Console et la CLI partagent les contrats réseau exportés par `@omnitron-dev/omnitron/dto/services`, aux côtés des contrats isolés de lancement de services internes (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` dans `shared/dto/internal-service.ts`). La couverture de sauvegarde, les requêtes d'audit, la santé des nœuds, la progression des déploiements et la progression des builds de release sont déclarées dans la couche DTO commune ; les implémentations du démon consomment les mêmes définitions. Les exports de types de services existants restent disponibles à des fins de compatibilité. La vérification de types de la Console ne charge pas de modules de démon, de base de données, de commande, de service ou d'implémentation d'exécution, et un test de régression du graphe de compilation vérifie l'ensemble du graphe de fichiers résolus de la Console à l'aide du même compilateur `@typescript/native` que celui invoqué par `build-console`.

## Publication des mises à jour de Console {#publishing-console-updates}

Depuis un dépôt source, `pnpm --filter @omnitron/console build` effectue la
vérification de types et compile dans un répertoire temporaire avant la
publication. `omnitron webapp build` suit le même chemin. Il ne laisse jamais
Vite vider le répertoire servi par nginx.

Les ressources hachées sont intégrées avant que le nouveau HTML ne soit remplacé
de manière atomique, tandis que le répertoire monté reste en place. Les URL
existantes ne peuvent pas voir leurs octets modifiés. L'outil de publication
conserve au moins trois générations et une période de grâce de sept jours ; le
nettoyage ne supprime que les fichiers enregistrés dans son registre de
publication dont les octets sont inchangés. Il ne purge jamais de fichiers non
liés. Le registre et un verrou d'écriture exclusif se trouvent à côté de `dist`,
en dehors de la racine web. Un processus de publication interrompu brutalement
laisse un verrou contenant son PID à des fins d'inspection ; vérifiez que le
processus est bien arrêté avant de le supprimer.

L'outil de gel du runtime refuse un paquet qui contient un répertoire `webapp`
sans `webapp/dist/index.html`. Incluez la Console précompilée complète avant le
gel ; un paquet volontairement sans interface graphique omet totalement `webapp`.
Ne modifiez jamais un runtime scellé pour ajouter des ressources manquantes :
préparez un artefact complet, vérifiez-le, puis activez-le via le workflow de
[passation du backend](./backend-handoff.md) et réconciliez le conteneur Console
avec `omnitron webapp start`.

Seules les réponses réussies pour les ressources sont mises en cache : les URL
avec hachage de contenu sont immuables ; les ressources sans hachage nécessitent
une revalidation au bout d'une heure. Les réponses en échec, y compris les
fragments manquants (404), utilisent `Cache-Control: no-store`. Cela évite qu'un
fichier temporairement manquant ne maintienne un navigateur sur une route en
échec après rétablissement. Les navigateurs ayant mis en cache de tels échecs
sur d'anciennes versions peuvent nécessiter un rechargement forcé.

Un onglet ouvert conserve le build qu'il a chargé. Console compare son
identifiant de build avec la version figurant dans `/console-version.json` à
l'aide du [moniteur de mise à jour Prism](../frontend/prism/components.md#update-notices).
Deux notifications proposent **Recharger** pour des raisons distinctes :

- **Mise à jour de Console disponible.** Le serveur a signalé un identifiant de
  build différent.
- **Cette page n'a pas pu être chargée.** Une ressource n'a pas pu être
  chargée. Vérifiez la connexion avant de supposer qu'un nouveau build est
  disponible.

Une route en échec laisse montés les éditeurs et les terminaux ouverts.
Enregistrez votre brouillon et vérifiez toute opération en cours avant de
choisir **Recharger**. La protection contre les modifications non enregistrées
de l'éditeur de fichiers s'applique également à un rechargement explicite.
Console n'actualise pas automatiquement la page et ne répète aucune commande.

Depuis la racine des sources Omni, utilisez `pnpm exec xec build-console --out-dir`
avec une nouvelle destination pour vérifier, empaqueter et horodater un
candidat. Pour publier depuis un dépôt vérifié, exécutez la commande suivante.
Elle relance la compilation et met à jour le répertoire `webapp/dist` de ce
dépôt.

```bash
pnpm exec xec build-console
```

Conservez le dépôt vérifié précédent, le verrou et les ressources pour permettre
une restauration. Une mise à jour limitée à Console ne redémarre pas le daemon,
les applications ni les workers d'expérimentation. La mise à jour du code backend
reste une [opération de maintenance du daemon](./daemon.md#updating-a-source-runtime)
distincte.

Console configure le moteur de graphiques utilisé par Prism avec les moteurs de
rendu en courbes/aires et en barres, les légendes, l'interaction au clavier, la
barre d'outils, les exports et les annotations. Les autres consommateurs de Prism
conservent leur moteur par défaut. Ajoutez des imports de graphiques
supplémentaires dans le fichier `src/charts.ts` de Console lorsque vous
introduisez un autre type de graphique. Les fragments MUI/Emotion conservent
l'ordre d'initialisation des sources ; testez l'application compilée dans un
navigateur après avoir modifié les règles de découpage en fragments, et ne vous
fiez pas uniquement à un code de sortie positif du bundler.

La suite de tests de non-régression de l'outil de publication couvre le
remplacement HTML interrompu, les ressources des onglets déjà ouverts, les
conflits d'URL immuables et la rétention bornée. Exécutez-la avec
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Couverture historique dans les diagnostics de nœud {#historical-coverage-in-node-diagnostics}

La lecture de la réplication distingue une file d'attente actuelle saine de la
couverture antérieure à l'existence des accusés de réception durables. Développez
**Historique avant les accusés de réception · couverture et lacunes** pour
consulter chaque plage source auditée, les lignes vérifiées/attendues, les
enregistrements existants et restaurés, l'heure de vérification, la précision
conservée et l'historique antérieur indisponible. Cela s'appuie sur les mêmes
preuves que `omnitron node check` ; consultez la
[procédure de récupération](./cluster.md#history-before-delivery-receipts).

Lorsqu'une récupération vérifiée comble une lacune connue, la section dépliable
affiche son explication, son heure de vérification et sa source de preuve
distincte. L'audit d'origine reste disponible ; aucun avertissement non résolu
n'est effacé par une lecture satisfaisante de la file d'attente actuelle.


### Suivi des journaux en direct et historique complet {#live-log-tail-and-complete-history}

La carte de l'application démarre avec jusqu'à 200 entrées de journal. Avec un
curseur, le suivi en direct interroge le serveur toutes les deux secondes avec
une fenêtre bornée allant jusqu'à 50 événements correspondants par requête et
conserve jusqu'à 2 000 lignes dans le navigateur. Une fenêtre saturée est
explicitement signalée : un pic d'activité peut dépasser ce que le suivi en
direct affiche. Utilisez une plage temporelle historique et la pagination pour
consulter l'intégralité des enregistrements conservés en base de données, y
compris les événements arrivés tardivement avec des horodatages source
antérieurs. Les indicateurs d'acquittement de capture/journalisation et de base
de données décrivent le stockage durable indépendamment de cet affichage borné.
Un indicateur d'ingestion sain ne garantit pas que toutes les lignes stockées
sont actuellement affichées à l'écran.


### Releases et déploiements actuels {#releases-and-current-deployments}

La vue **État du déploiement** dans Releases et les détails des piles combine
l'inventaire existant du projet avec l'historique des déploiements. Elle
indique pour chaque pile le nombre réel d'applications en cours d'exécution par
rapport au nombre configuré ainsi que l'accessibilité des nœuds. Le dernier
déploiement enregistré est daté et lié séparément. Le nombre d'artefacts stockés
par le contrôleur utilise le filtre de projet sélectionné. La compilation d'un
artefact ne démarre pas une pile. Les administrateurs peuvent ouvrir
**Releases → Purger** pour prévisualiser une purge limitée au projet ou étendue
au système (en protégeant les sélections actives de piles) et confirmer la
suppression à l'aide de l'empreinte SHA-256 `review` vérifiée de l'aperçu.
**Releases → Build** (`Project commit` et `Compare with`) ainsi que la
préparation de release de l'émetteur valident les OID Git complets en minuscules
(SHA-1 à 40 caractères ou SHA-256 à 64 caractères), exigent des formats d'objets
Git identiques entre le commit du projet et la base de comparaison, et
retiennent les accusés de compilation ou de déploiement dont les étapes signalent
`remoteOutcome === 'unconfirmed'`.

**Historique : test** est une étiquette historique neutre. **Git : aucune branche
distante** décrit une observation de gestion de sources effectuée lors de la
compilation, et non un déploiement local. Les processus qui n'attestent pas leur
release actuelle affichent **Version actuelle non signalée**. Les lectures en
échec et les nœuds injoignables restent à l'état inconnu. Les actualisations
d'inventaire réutilisent le store partagé de l'espace de travail ; un changement
de projet écarte les réponses tardives provenant de l'ancien espace de travail.

Les accusés de lancement vérifiés apparaissent séparément de l'historique des
déploiements, avec une couverture par nœud et les raisons concrètes des preuves
manquantes ou conflictuelles. **Inspecter les fichiers installés** lance une
comparaison explicite en lecture seule avec les archives conservées. L'action
affiche sa progression et conserve son résultat horodaté séparément de
l'identité de lancement : des fichiers installés modifiés, des versions de base
ambiguës et des backends de nœuds non pris en charge ne deviennent pas une
version exécutée vérifiée. Les points d'entrée concordants sont qualifiés de
vérifications partielles, et non d'intégrité complète de l'installation.

`omnitron release status <project>` utilise le même modèle de lecture ; ajoutez
`--inspect-installed` pour effectuer la même comparaison disque à la demande.
Consultez [Releases et vérification](./releases.md#understand-what-is-built-and-what-is-running)
pour connaître les limites des preuves, le format JSON et les codes de sortie.

## Voir aussi {#see-also}

- [CLI](./cli.md) — la même interface opérateur depuis le terminal
- [Référence des services](./services-reference.md) — chaque RPC consommé par
  l'application web
- [Architecture](./architecture.md) — la place de l'application web dans
  l'architecture
- [Prism](../frontend/prism/index.md) — fournit le client RPC
  `@omnitron-dev/prism/netron` utilisé par l'application web, ainsi qu'une
  sélection de composants d'interface (la majeure partie de l'interface repose
  sur MUI)
- [netron-browser](../frontend/netron/browser.md) — le transport RPC navigateur
  sous-jacent sur lequel s'appuie le client netron de Prism
