---
sidebar_position: 11
id: "fr/omnitron/console"
slug: "/fr/docs/omnitron/console"
title: "Console web"
description: "Trouvez la bonne application, consultez conjointement la disponibilité et les métriques, et comparez une vue de Console avec une vérification CLI en lecture seule."
locale: "fr"
canonicalId: "omnitron/console"
canonicalSha256: "1f83bd3986707b61"
---

# Console web {#web-console}

Console vous aide à répondre à deux questions distinctes. **Le processus est-il en ligne ?**
Vérifiez son instance et sa génération. **Peut-il servir du trafic ?** Inspectez
les vérifications de disponibilité de l'application ainsi que leur observation la plus récente.

Sur une installation que vous exploitez, exécutez d'abord `omnitron webapp status`. Lorsque
Console est en cours d'exécution, ouvrez l'URL indiquée dans ce rapport et connectez-vous. Le raccourci
`omnitron webapp open` peut également démarrer une instance temporaire de Console si elle est arrêtée.
Utilisez la commande de statut pour effectuer une vérification en lecture seule.

Ce guide s'appuie sur [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
Il utilise les mêmes services RPC Netron que la CLI. L'espace de travail sélectionné
et vos permissions déterminent les données et les actions disponibles.

## Lire un avertissement {#read-a-warning}

Les captures d'écran utilisent des données d'exemple issues d'une version d'aperçu de Console.
Comparez la stack, la disponibilité et les métriques. Sélectionnez une image pour l'ouvrir en taille réelle.

<ConsoleGuide hydrate="visible" locale="fr" />

1. Dans **Sample → staging → Overview**, comparez **Process** et **Health**
   pour `search`. Les sept applications sont en ligne. L'une d'elles signale un avertissement.
2. Ouvrez **search → Overview**. Quatre vérifications sur cinq réussissent. La file d'indexation
   signale 42 documents en attente, le plus ancien ayant été mis en file il y a 35 secondes.
3. Ouvrez **Metrics**. Trois requêtes ont renvoyé un code 5xx depuis le démarrage du
   processus. La tuile de latence couvre 60 secondes et les graphiques affichent cinq
   minutes. Ce total seul ne permet pas de dater les erreurs.
4. Utilisez **View logs** dans la vue d'ensemble de l'application pour inspecter l'intervalle
   autour de l'avertissement. Vérifiez si la file se
   vide avant d'envisager un redémarrage. Le compteur seul ne permet pas de
   savoir si l'indexation est bloquée.

Pour obtenir une seconde vue de la même stack, utilisez le
[générateur de commandes en lecture seule](./cli.md#inspect-one-stack) avec le projet
`sample` et la stack `staging`. Si l'un de ces noms diffère de votre cible actuelle,
changez d'abord d'espace de travail.

### Quel lancement suis-je en train de consulter ? {#which-launch}

Dans la fiche de l'application locale, lisez **Runtime → Generation** en parallèle du
descripteur du contrôleur et de l'ID de processus. Une application peut conserver son nom d'un
redémarrage à l'autre. Consultez ces trois panneaux avant de tirer une conclusion.

| Panneau | Ce que couvre la lecture | Action suivante |
| --- | --- | --- |
| **Overview** | L'état du processus et la disponibilité sont distincts. Un rapport issu d'une autre génération ne permet pas de vérifier ce lancement. | Lisez d'abord les avertissements et les échecs. Si le rapport a expiré ou si l'actualisation a échoué, vérifiez l'horodatage avant de vous fier aux résultats précédents. |
| **Logs** | Le flux suit le descripteur local de l'application. Il peut couvrir plusieurs lancements. | Comparez les horodatages avec le lancement. Utilisez **Pause** pour lire une fenêtre stable et **Refresh logs** pour récupérer les journaux ponctuellement. |
| **Metrics** | L'agrégat porte sur le descripteur local. L'historique CPU et mémoire nécessite une permission distincte. | Choisissez **History**, puis **Data** pour afficher les valeurs les plus récentes, moyennes et maximales. Un tiret signifie qu'il n'y a aucun échantillon actuel. Un zéro signifie une valeur mesurée nulle. |

**View logs** déplace le focus vers l'onglet Logs. Ajoutez aux favoris l'URL de l'application
avec `?tab=logs` ou `?tab=metrics`. Le texte de recherche n'apparaît pas dans l'URL.
Le changement de panneau interrompt les lectures en arrière-plan du panneau précédent.

## Périmètre de l'espace de travail et de la stack {#workspace-and-stack-scope}

**Omnitron** affiche le contrôleur et ses processus locaux. **Projects** ouvre le registre. Choisissez un projet pour travailler avec ses stacks, ses applications et ses déploiements. Les pages telles que **Logs** et **Topology** sont disponibles dans les deux espaces de travail et affichent l'inventaire correspondant.

Par exemple, supposons que les projets `reports` et `billing` exécutent tous deux une application nommée `api` dans une stack `dev`. Depuis l'écran système **Overview**, ouvrez la ligne `reports/dev/api`. La destination est `/projects/reports/apps/dev/api`. L'en-tête identifie le projet et **Applications** est actif dans la barre latérale. Si vous disposez de l'accès à l'inventaire, le fil d'Ariane parent ouvre la liste des applications. Un lien partagé, un nouvel onglet et un rechargement identifient tous la même application. Le bouton Précédent du navigateur ramène à l'espace de travail d'origine.

Choisissez **All stacks** pour obtenir l'inventaire complet d'un projet. Choisissez une stack pour filtrer les listes, par exemple `/projects/reports/apps?stack=dev`. Les détails d'une stack disposent de leur propre adresse, telle que `/projects/reports/stacks/dev`. Une release appartient à son projet de build et peut comporter des observations provenant de plusieurs stacks. La sélection d'une stack restreint ces observations et définit la cible de déploiement initiale.

Le badge de l'espace de travail indique le nombre de stacks du projet. Le pied de page résume le périmètre actuel. Sur les écrans étroits, l'en-tête affiche uniquement le nom de la stack. Ouvrez le sélecteur pour lire un nom long en entier.

## Placement cohérent des actions {#consistent-action-placement}

Les contrôles horizontaux des cartes et des lignes placent la suppression au bord initial, avec un espacement
supplémentaire avant les commandes courantes. Les pieds de carte regroupent ces commandes courantes
au bord final, et les groupes passent à la ligne sur les écrans étroits. Les contrôles ne comportant qu'une
icône identifient leur action et leur ressource pour les technologies d'assistance.

Les menus de débordement utilisent le composant partagé `RowActions` : les commandes courantes en premier,
puis les commandes destructrices en dernier derrière un séparateur. La navigation au clavier suit cet
ordre et la touche Échap ramène à son déclencheur. Les boîtes de dialogue de confirmation conservent Annuler
avant la confirmation destructrice explicite. La réorganisation des contrôles ne supprime jamais
les vérifications de rôle, les restrictions de propriété, les états désactivés ni les étapes de confirmation.

## Un modèle clavier unique {#one-keyboard-model}

Console utilise trois niveaux de focus : **Console → zone de l'espace de travail → contrôle**.
L'anneau de focus visible signale le contrôle actif ; la sélection de fichiers est indépendante du
curseur. La palette de commandes utilise la même navigation autorisée que la barre latérale.
Les raccourcis clavier déclenchent les actions existantes et préservent les vérifications de permissions,
les boîtes de dialogue de confirmation et les états désactivés.

| Portée | Touches | Action |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Rechercher une page ou une commande disponible |
| Console | Ctrl/Cmd+/ | Ouvrir le guide des raccourcis clavier |
| Zones | F6 / Shift+F6 | Avancer / reculer entre la navigation, les outils, les tableaux et les espaces de travail |
| Vue actuelle | `/`, R | Placer le focus sur la recherche disponible ; actualiser la vue actuelle |
| Contrôles | Tab / Shift+Tab | Se déplacer entre les contrôles ; les flèches actionnent les onglets et les menus |
| Tableaux | Haut/Bas, Début/Fin, Page préc./Page suiv. | Parcourir les lignes ; Entrée ouvre, Espace sélectionne, Échap ramène à la zone d'affichage |
| Liste de fichiers | Tab / Shift+Tab | Entrer dans un panneau au niveau de sa liste de fichiers ; basculer entre A et B, y compris sur les écrans étroits |
| Fichiers | Échap | Basculer entre la liste de fichiers et ses contrôles |
| Liste de fichiers | Shift+Haut/Bas, Espace, Ctrl/Cmd+A | Étendre la sélection, basculer la sélection d'un fichier, sélectionner les entrées chargées |
| Fichiers | Entrée, Gauche/Droite, Alt+Gauche/Droite | Ouvrir, répertoire parent / sélectionné, historique des répertoires |
| Fichiers | Ctrl/Cmd+L | Modifier le chemin actuel |
| Fichiers | F2, F4, F5, Suppr | Renommer, ouvrir/modifier, copier vers l'autre panneau, déplacer vers la corbeille |
| Journaux | Début | Aller aux journaux les plus récents affichés |
| Topologie | 0, 1 | Ajuster le graphe à la vue, restaurer une échelle lisible |

L'entrée dans un panneau de fichiers via Tab depuis la barre latérale, via F6 ou par focus programmatique place le focus
sur sa liste de fichiers, tout comme la sélection d'une ligne au pointeur. Tab bascule ensuite entre A et B.
Échap permet d'accéder aux outils du panneau, où la navigation classique avec Tab est disponible ; Échap
ramène à la liste. Cliquer sur un champ de saisie ou un sélecteur conserve intentionnellement son
comportement natif. F6 permet de passer d'une zone de l'espace de travail à l'autre, à l'exclusion des fils d'Ariane imbriqués.
Cette touche permet également de quitter la saisie SSH ; dans une boîte de dialogue d'éditeur, elle parcourt les onglets, les outils
et le document de cette boîte de dialogue, jamais les contrôles en arrière-plan. Leurs autres raccourcis et la saisie de texte restent propres à cette surface ;
Console n'intercepte ni les commandes saisies, ni le texte en cours de composition, ni les événements clavier déjà gérés.
Les boîtes de dialogue suspendent les commandes d'arrière-plan. Un espace de travail Files ou SSH conservé en arrière-plan et masqué
ne peut pas exécuter les raccourcis d'une autre page.

La palette de commandes utilise `CommandPalette` de Prism ; le comportement partagé des tableaux et de la recherche
provient de `TableViewport` et `SearchInput` de Prism. Les nouvelles sections de Console doivent utiliser
ces primitives ainsi que `data-keyboard-region` pour les zones significatives. Les boutons de recherche
et d'actualisation existants peuvent exposer `data-console-command` ; les espaces de travail spécialisés
enregistrent leurs actions contextuelles via `useConsoleActions`, activées uniquement lorsqu'ils sont visibles.
Évitez d'installer un autre écouteur global keydown. Conservez un callback partagé entre chaque commande
et son contrôle au pointeur, et revérifiez les permissions à la frontière RPC.

## Preuves de dépendance dans la topologie {#dependency-evidence-in-topology}

La topologie combine l'état mesuré des processus et des conteneurs avec les relations configurées.
`OmnitronProject.getTopology` utilise les mêmes définitions d'applications, le même résolveur
d'infrastructure, la même précédence d'environnement et les mêmes références au coffre-fort de stack que le générateur de lancement.
Les diagnostics en lecture seule s'appuient sur les métadonnées de bootstrap capturées et les fichiers de configuration ;
ils n'importent jamais les bootstraps d'application ni ne compilent le code source des applications. Les métadonnées
sont préservées lors des transferts entre backends. Lorsqu'aucune déclaration capturée n'est disponible,
les dépendances issues des fichiers et de l'environnement restent affichées et la couverture est marquée comme incomplète.
L'analyse extrait les points de terminaison de base de données, Redis, S3 et des services déclarés ainsi que `dependsOn`.
Aucune configuration de graphe distincte n'est requise. Les services partagés reçoivent des liens depuis
chaque consommateur ; les points de terminaison externes forment des nœuds distincts avec le statut **configured / unknown**
tant qu'il n'existe pas de preuve d'exécution indépendante.
Un point de terminaison de bouclage local peut correspondre à un conteneur partagé d'un autre projet sur le
même démon lorsque son service et son port publié identifient exactement un fournisseur.
Les adresses de bouclage distantes restent rattachées à leur nœud physique ; les correspondances ambiguës demeurent
des points de terminaison configurés. La vue système limite les avertissements de couverture propres aux applications
à celles qu'elle affiche, tandis que les vues projet conservent la couverture de leur stack.

Sélectionnez un nœud et ouvrez **Connections** pour inspecter les fournisseurs, les consommateurs et les
clés de configuration établissant chaque relation. Les flèches pointent du consommateur vers le
fournisseur ; les liens de propriété portent la mention **Provisioned for**. Les liens de dépendance en pointillés décrivent
la configuration et non le trafic mesuré. Les informations utilisateur, les chemins d'URL, les paramètres de requête, les ancres
et les identifiants n'entrent jamais dans cette réponse de topologie. Des définitions manquantes ou une
prise en charge backend indisponible produisent un message de données incomplètes plutôt qu'un
graphe vide paraissant complet.

L'espace de travail système combine les applications et conteneurs de ce démon avec les observations
de stacks distantes entre projets ; un espace de travail projet restreint cet inventaire. Il ne s'agit pas d'une capture de paquets : les connexions
arbitraires créées uniquement dans le code de l'application ne sont pas déduites, et la configuration actuelle
peut différer d'un processus qui n'a pas encore été redémarré. Un conteneur vert
confirme son état de santé déclaré, et non la connexion de chaque consommateur à celui-ci.

La CLI renvoie les mêmes preuves :

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Les couloirs consommateur/fournisseur laissent de la place pour les liens et passent sur une seule colonne sur les écrans
étroits. La sélection d'un nœud met ses connexions en évidence ; l'inspecteur fournit également
une représentation textuelle. Le plan de contrôle apparaît une seule fois en tant qu'espace de travail système,
et non comme un projet d'application vide. L'identité du paquet permet de le distinguer d'une application
utilisateur qui se trouverait nommée `omnitron`.

## Stack technique {#tech-stack}

| Couche | Choix |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 avec `@vitejs/plugin-react-swc` |
| Routage | `react-router-dom` 7 |
| Composants UI | `@mui/material` (Emotion), avec certains composants issus de `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) sur HTTP + WebSocket |
| Graphiques | Prism `Chart` / `useChart` (ApexCharts chargé à la demande) |
| Graphes | `@xyflow/react` (topologie, graphes de dépendances) |
| État | Stores `zustand` dans `src/stores/` |
| Découpage du code | `React.lazy()` par page ; xterm se charge avec SSH ; les composants Prism utilisent des sous-chemins explicites |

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
  - `pages/` — sections de Console chargées à la demande
  - `components/` — briques d'interface partagées
  - `hooks/` — hooks React personnalisés
  - `netron/` — client Netron et liaisons typées des services du démon
  - `auth/` — session, permissions effectives et accès aux pages
  - `stores/` — stores d'état zustand
  - `assets/` — icônes
  - `utils/`
  - `stubs/` — stubs fs/path pour les modules natifs Node importés par Prism
:::

## Carte des routes {#route-map}

La barre latérale et la palette de commandes utilisent les mêmes destinations, permissions et cinq groupes de tâches (**Espace de travail**, **Livraison**, **Observabilité**, **Infrastructure** et **Administration**). L'en-tête propose un déclencheur libellé **Commandes** (`Ctrl/Cmd+K`) ainsi qu'un menu **Compte** affichant votre nom d'utilisateur et votre rôle, des choix explicites de thème (**Clair**, **Sombre**, **Utiliser le thème système**), **Raccourcis clavier** et **Déconnexion**. Le démon vérifie chaque lecture ou action lorsque la Console l'appelle. Après la connexion, ouvrez une ressource via son espace de travail et son nom public. Les adresses invalides ou non autorisées affichent un avis d'indisponibilité avec un lien direct vers la première page d'accueil accessible, sans rejouer les requêtes refusées ; les favoris enregistrés valident les permissions et les stacks existantes avant la navigation.

| Où | Sections | Exemples d'URL |
| --- | --- | --- |
| Système | Projets, Nœuds, Sauvegardes, Espace de travail SSH, Fichiers, Traces, Alertes, Accès, Audit, Système, Paramètres et Récupération propriétaire | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Projet | Applications et Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Les deux | Vue d'ensemble, Agent Studio, Flows, Releases, Déploiements, Pipelines, Journaux, Métriques, Topologie, Conteneurs et Constructeur de tableaux de bord | `/` et `/projects/reports`, `/flows` et `/projects/reports/flows`, `/metrics` et `/projects/reports/metrics?stack=dev` |

Une application de projet locale s'ouvre dans la section **Applications** de son projet. Un déploiement distant ouvre la stack qui le signale. Un processus autonome appartient au contrôleur et peut être inspecté depuis la **Vue d'ensemble** du système. La permission d'un compte pour inspecter un processus et celle pour le démarrer ou l'arrêter sont vérifiées séparément.

## Page par page {#page-by-page}

### Vue d'ensemble {#dashboard}

Choisissez un projet et une stack pour afficher ses applications, y compris celles observées sur un nœud distant. Dans l'espace de travail système, l'inventaire couvre les processus de ce démon. Le résumé compte les applications en ligne et les stacks en cours d'exécution, et totalise le CPU ainsi que la mémoire résidente signalés pour la sélection.

Consultez **Processus** et **Santé** conjointement. Une application peut être en ligne alors que sa sonde de santé échoue. **Santé inconnue** signifie que le contrôleur ne dispose d'aucune observation. Les pannes confirmées et les applications dégradées apparaissent en premier. Utilisez le champ de recherche d'applications (**Filtrer les applications**, Échap efface le champ tout en conservant le focus) avec **Nécessite une attention** pour affiner le tableau. Les applications arrêtées masquent les valeurs fictives à zéro pour le CPU, la mémoire, la durée de disponibilité et le nombre de redémarrages ; **Répartition des ressources** ne couvre que les applications en ligne. Si l'URL sélectionne une stack qui n'existe plus dans le projet, la Vue d'ensemble affiche un avertissement avec **Voir toutes les stacks**. **Métriques** est également accessible directement depuis l'espace de travail système. Avec les droits d'accès appropriés, un nom local ouvre l'application correspondante et un nom distant ouvre la stack qui l'a signalée.

Dépliez **Répartition des ressources** pour comparer les six mesures de CPU ou de mémoire les plus élevées de la sélection. Depuis Console 0.4.13, le titre et le chevron partagent un seul bouton bascule. Les utilisateurs au clavier peuvent y accéder avec Tab et le basculer avec Entrée ou Espace. L'échelle suit la mesure la plus élevée. Le CPU peut dépasser 100 % lorsque plusieurs cœurs sont utilisés. Une actualisation échouée identifie la source et conserve les dernières mesures disponibles. Avant la première lecture réussie de l'inventaire, Console affiche l'erreur et propose **Réessayer**. L'interrogation périodique se met en pause dans un onglet masqué.

### Liste et détail des applications {#apps-list--detail}

Ouvrez **Applications** dans un projet. Chaque ligne identifie un déploiement ainsi que sa stack, l'état du processus, la santé observée, les instances, le PID, la durée de disponibilité, le CPU et la mémoire. Recherchez par nom d'application ou de stack, ou filtrez par état de processus. Effacer ces filtres restaure l'inventaire dans la stack sélectionnée.

Pour une application locale, **Vue d'ensemble** affiche ses mesures de processus, ses pools de processus déclarés et ses contrôles de santé. **Journaux** présente ses entrées de journal et filtres de niveau, en s'ouvrant directement pour l'exécution sélectionnée et en conservant vos filtres de liste précédents à votre retour. **Métriques** charge son historique à l'ouverture. Les opérateurs disposant des permissions correspondantes peuvent démarrer une application arrêtée, redémarrer ou arrêter une application en cours d'exécution, ou actualiser les observations. Chaque ligne valide son handle d'application qualifié et maintient un verrou synchrone en cours de requête par handle afin que des clics simultanés sur un même processus ne puissent pas dupliquer les commandes tandis que les autres lignes restent réactives ; les erreurs restent cantonnées à ce projet, cette stack et ce handle. Si une commande expire ou perd son accusé de réception RPC, Console conseille de vérifier le processus avant de réessayer et actualise l'inventaire plutôt que de signaler un échec comme une certitude. Les actions de cycle de vie à distance relèvent de la stack cible.

### Stacks {#stacks}

**Stacks** affiche des cartes pour le périmètre actuel, incluant l'état d'exécution, les applications en ligne et configurées, ainsi que le nombre de nœuds.

Ouvrez une stack pour inspecter son exécution. Le résumé indique la disponibilité, la couverture (incluant `X/Y nodes observed` lorsque l'inventaire applicatif est partiel), l'état de la réplication (signalant `Check replication on N node(s)` lorsqu'un nœud rapporte une gravité ou une dernière erreur même avec une file d'attente à jour) et toute panne observée ou tout problème de préservation (`Not ready`). **Exécution** répertorie les applications et l'infrastructure avec un bouton bascule **Détails des processus** qui maintient les colonnes PID, durée de disponibilité et instance unique repliées jusqu'à leur affichage explicite. **Releases et historique** charge paresseusement les preuves de lancement et les résultats enregistrés à l'ouverture, et n'interroge l'état des releases que lorsqu'il est actif. **Configuration** affiche la déclaration et la politique d'infrastructure. Pour un opérateur autorisé à effectuer une modification, cet onglet s'intitule **Configuration et actions**. Le démarrage, le déploiement et l'arrêt empruntent les parcours normaux de révision et d'autorisation.

Une stack disposant d'un arrêt signé confirmé propose **Reprendre les applications installées** aux opérateurs. La page de détail affiche le reçu de chaque cible, les applications confirmées et le motif d'échec. Après une récupération partielle ou un reçu hérité, **Examiner un nouvel arrêt…** ouvre l'inventaire pour une nouvelle révision. Consultez [Reprendre les applications installées](./projects.md#resume-installed-applications).

**Diagnostiquer**, sur une carte de stack ou sa page de détail, ouvre un rapport de disponibilité à la demande. Il est distinct de Démarrer : il ne provisionne jamais de services, ne démarre pas d'applications, n'exécute pas de commandes de santé de conteneur et n'applique pas de migrations. L'indicateur de progression apparaît immédiatement ; les résultats comportent une heure d'observation, des motifs individuels et les actions suivantes. **Nécessite une attention** masque les vérifications validées. Une actualisation échouée conserve le rapport précédent et le marque comme obsolète.

Le rapport distingue **Vérifié**, **Changement planifié**, **Bloqué** et **Non vérifié**. Un conteneur PostgreSQL absent peut correspondre à une création planifiée ; un nom détenu par une autre stack ou un port occupé constitue un blocage. Les images manquantes nécessitent un téléchargement (pull) ; les volumes nommés manquants démarreront vides. Les montages bind manquants bloquent le démarrage au lieu d'être traités comme un répertoire de configuration vide utilisable.

Le diagnostic en lecture seule utilise les déclarations d'amorçage enregistrées et la configuration statique actuelle de l'application. Les déclarations manquantes ou modifiées restent non vérifiées. Les administrateurs peuvent utiliser **Actualiser les déclarations…**, qui importe explicitement du code de projet de confiance dans des processus isolés, puis relancer le diagnostic. Il s'agit d'une permission indépendante de la consultation du rapport.

La première implémentation vérifie les prérequis Docker locaux. Pour les stacks distantes, elle valide la configuration et le placement, mais laisse explicitement non vérifiés les prérequis de l'hôte cible ; elle n'utilise jamais le Docker de ce poste de travail comme preuve pour un nœud distant. Utilisez les diagnostics des nœuds et `omnitron infra inspect project/stack` pour obtenir les preuves complémentaires RPC et des services hôtes. Les identifiants de base de données, le schéma, les migrations et le bon démarrage de l'application restent en dehors de cette vérification.

Les ratios de stacks et d'applications signifient respectivement **en cours d'exécution / configurées** et **déploiements en ligne / configurés**. Un projet comptant une stack distante en cours d'exécution et une stack locale arrêtée affiche `1/2 stacks`, et six applications déclarées dans les deux stacks affichent `6/12 apps`. Sélectionner uniquement la stack locale donne `0/1` et `0/6`. Le pied de page et le tableau de bord lisent les stacks et les applications depuis la même réponse d'inventaire ; les réponses tardives ne peuvent pas remplacer les compteurs d'un autre espace de travail. Les observations échouées conservent leurs décomptes avec un marqueur d'obsolescence. Le menu d'espace de travail affiche les totaux de stacks configurées pour les projets inactifs plutôt que de présenter un statut non observé comme actif.

La carte de release d'une stack locale libelle son choix durable **Release pour le prochain démarrage**. Ouvrez **Déployer une release…** pour vérifier une release. **Préparer la release** vérifie ses fichiers avant une fenêtre de maintenance. Si les déclarations du candidat sont manquantes ou obsolètes, un administrateur peut choisir **Mettre à jour les déclarations…** pour cette release et cette stack. La boîte de dialogue vérifie de nouveau l'admission après la capture. **Inspecter la stack** ouvre la cible lorsque ses processus actuels doivent s'arrêter.
Après un arrêt confirmé, **Déployer** démarre le code sélectionné. **Utiliser l'arbre de travail…** apparaît sur les stacks locales arrêtées qui autorisent les lancements depuis les sources. Cette action démarre la stack depuis son répertoire enregistré et modifie le choix pour les redémarrages futurs.

Dans **Examiner l'arrêt…**, activez **Conserver l'infrastructure** pour n'arrêter que les applications. La confirmation devient **Arrêter les applications**, et l'inventaire libelle les ressources conservées **Conteneurs conservés**. Lorsque l'option est désactivée, **Arrêter la stack** supprime les **Conteneurs à supprimer** répertoriés après l'arrêt des applications. Changer de mode annule la révision précédente et obtient un nouveau condensat ; la confirmation reste désactivée tant que la révision de remplacement est en cours de chargement, incomplète ou non prise en charge par le contrôleur. Un lecteur peut inspecter le même inventaire mais ne peut exécuter aucun des deux arrêts. Les conteneurs conservés restent visibles dans les diagnostics d'exécution même lorsque le statut des applications est **Arrêté**. Aucun des deux modes n'efface la release sélectionnée, et tous deux désactivent la reprise automatique des applications jusqu'à un démarrage explicite.

L'identifiant sélectionné correspond à l'intention de lancement. La santé actuelle des applications ainsi que toute preuve de release issue du propriétaire décrivent l'exécution réelle. Un enregistrement de transfert ou un identifiant sélectionné ne peuvent à eux seuls établir que chaque processus en cours d'exécution a chargé cette release. Consultez [Épingler une stack locale](./releases.md#pin-a-local-stack) pour la CLI et les limites de récupération de données.

### Journaux {#logs}

La visionneuse globale inclut les journaux d'applications locaux et répliqués. Sélectionnez un identifiant d'application exact et, facultativement, un nœud distant enregistré. Par défaut, le journal du démon reste sélectionné ; choisir **Toutes les applications** supprime ce filtre d'application.

**Nœuds → Diagnostics → En cours d'exécution sur ce nœud → Journaux** reporte à la fois l'application et le nœud du registre dans `/logs?app=…&node=…`. Cela fonctionne même pour les applications dont le projet de production n'est pas enregistré sur la machine locale. Les mêmes diagnostics affichent le verdict de santé de chaque application ainsi que ses vérifications individuelles, indépendamment de l'état de son processus : un processus en ligne peut tout à fait avoir une file d'attente de messagerie défaillante.

Les diagnostics signalent le transport RPC, l'authentification, la fraîcheur des battements de cœur et le délai de nouvelle tentative séparément du retard de réplication et des accusés de réception. Les échecs de lecture conservent leur cause au lieu d'apparaître comme une file d'attente vide ou un nœud non examiné. Les réparations historiques affichent des compteurs distincts pour les éléments vérifiés et restaurés ; un journal de réconciliation illisible reste un avertissement. La même interprétation est disponible via `omnitron node check <id>` ; consultez les [diagnostics opérationnels](./diagnostics.md#rpc-connection-and-replication).

Les diagnostics distinguent le canal de réplication du relais de télémétrie facultatif. Chaque nœud mis à jour expose son observation de relais : un contrôleur peut signaler un agrégateur de base de données local ; un nœud de travail signale explicitement **non applicable** et renvoie vers la réplication durable. Un point de terminaison manquant sur un backend plus ancien reste **indisponible**, tout comme les erreurs d'authentification et de connectivité. La CLI et la Console interprètent le même contrat ; une absence de donnée ne devient jamais une mesure saine ou sans perte inventée.

Le mode en direct interroge `OmnitronLogs.streamLogs` ; les plages horaires et les pages plus anciennes utilisent `queryLogs`. Les deux appliquent les mêmes filtres de nœud, d'application, de niveau et d'étiquette. La pagination de l'historique fige les bornes `from` et `to` et relit la ligne limite sur chaque page ; si l'historique se décale sous le curseur, la Console vous invite à actualiser plutôt que d'ignorer ou de dupliquer des entrées. L'effacement des filtres conserve les paramètres d'URL du projet et de la stack sélectionnés. Les champs de recherche par application, nœud et message restent visibles. **Filtres** déploie les étiquettes, les niveaux, les plages horaires et la commande CLI copiable ; son compteur indique le nombre de groupes de filtres avancés actifs même lorsque le panneau est replié. Replier ce panneau ne réinitialise pas la requête. Les messages occupent une ligne distincte sur les écrans étroits et se déploient avec Entrée, Espace ou un clic, y compris pour les entrées sans métadonnées structurées. Les couleurs du texte et de la gravité suivent le thème clair ou sombre actif.
La recherche correspond au texte littéral du message dans les enregistrements stockés. Le filtre de niveau correspond exactement à chaque niveau sélectionné dans les vues en direct et d'historique. Choisissez `unknown` pour trouver les messages dont la source n'a fourni aucune gravité reconnaissable. Pour obtenir la même sélection sur un nœud distant, utilisez `omnitron logs <app> --node <node> --level unknown`. Un filtre CLI hiérarchisé tel que `--level warn` inclut également les gravités supérieures. Dépliez une ligne pour inspecter son nœud source, ses métadonnées structurées et — lorsqu'un `traceId` est présent — accéder directement à cette trace distribuée dans **Traces** sans perdre vos filtres de journaux.

Le bouton de copie fournit `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` pour le périmètre application/nœud sélectionné. Les filtres de recherche, de niveau et de plage horaire ne sont pas inclus dans cette commande de base ; l'option CLI `--grep` accepte une expression régulière.

### Métriques {#metrics}

**Métriques** utilise des graphiques Prism pour le CPU et la mémoire résidente, avec des fenêtres de 5 minutes, 15 minutes et 1 heure. Les intervalles représentent respectivement des moyennes sur 10 secondes, 30 secondes et 1 minute. Les étiquettes temporelles utilisent le fuseau horaire local du navigateur ; les valeurs en octets utilisent des unités binaires (KiB, MiB, GiB). L'utilisation CPU n'est pas plafonnée à 100 %.

Dans l'espace de travail système, les cartes résument les processus du contrôleur. Dans un projet, elles comptabilisent les applications de ses stacks sélectionnées, en utilisant le même inventaire que **Applications**. Les historiques conservent l'identité de la métrique, de l'application et du nœud émetteur. Les alias de stacks distantes sont résolus à partir des déploiements de stacks et du registre des nœuds ; une application portant le même nom sur une autre machine n'est pas incluse. Les totaux par application sont affichés par défaut ; les courbes des processus enfants sont activables à la demande et ne doivent pas être additionnées aux totaux parents.

- Sélectionnez la pastille d'une série au pointeur ou au clavier pour l'afficher ou la masquer, et comparez directement les sources CPU et mémoire étiquetées (y compris avec des lectures compactes accessibles sur les écrans mobiles).
- **Données** ouvre un tableau navigable au clavier affichant la dernière valeur, la moyenne, le pic, le nombre d'échantillons et l'heure du dernier échantillon. La moyenne et le pic décrivent les intervalles renvoyés, et non les extrema bruts au niveau des événements.
- Les intervalles manquants interrompent la courbe. Une fenêtre vide et une requête en échec ont des états distincts ; les actualisations échouées conservent le graphique précédent accompagné d'un avertissement visible.
- **En direct** contrôle l'interrogation toutes les 10 secondes. L'actualisation manuelle reste disponible. Changer de périmètre ou de fenêtre charge cette sélection une fois, même lorsque le mode En direct est en pause.
- L'ingestion des journaux est explicitement globale au démon. Le panneau facultatif **Stockage des journaux** affiche les compteurs cumulés pour tous les projets, indépendamment de la fenêtre temporelle sélectionnée. L'analyse du stockage ne s'exécute que lorsque le panneau est déplié, au maximum une fois par minute automatiquement.

Utilisez le [Générateur de tableaux de bord](#dashboard-builder) dans l'un ou l'autre espace de travail pour composer des panneaux. Ses graphiques CPU et mémoire utilisent les mêmes observations conservées que la page **Métriques** du projet.

### Topologie {#topology}

L'action **Espace de travail** ouvre l'[éditeur de cibles](./topology.md) : brouillons versionnés, validation de placement, preuves de connexion et acceptation après révision. Les cibles acceptées sont distinctes de la configuration de déploiement et de redémarrage ; les migrations à l'exécution ne sont pas effectuées par l'éditeur.

`/topology` est un diagramme de déploiement construit à partir de `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` et `OmnitronInfra.listContainers`. Il présente les machines, les applications, les services provisionnés et la passerelle de la stack sélectionnée. Les arêtes représentent la propriété et les dépendances déclarées des services, et non le trafic réseau observé. Une lecture incomplète est explicitement signalée.

Le graphe s'ouvre à une échelle lisible (100 % lorsqu'une carte tient dans la fenêtre), plutôt que de réduire l'ensemble du déploiement pour tout faire tenir à l'écran. Des cartes Prism compactes affichent un nom, un état et des mesures clés ; les listes de processus, les identifiants d'images et la configuration complète restent dans l'inspecteur. Les graphes de dépendances utilisent des couloirs consommateur/fournisseur séparés par une gouttière de routage bien dégagée ; sur les écrans étroits, ils passent sur une seule colonne. Les graphes sans preuve de dépendance utilisent une grille compacte. L'inspecteur Connexions explique la preuve associée à chaque lien.

La barre d'outils propose la recherche de nœuds, les vues graphe et liste, le zoom, le verrouillage du placement, le plein écran et l'actualisation. **Ajuster le graphe** affiche tous les nœuds. Cliquez sur le pourcentage pour revenir à une échelle lisible. Faites glisser le canevas pour vous déplacer, pincez pour zoomer, ou maintenez Ctrl/Commande tout en faisant défiler pour zoomer. Lorsque le canevas a le focus, les touches fléchées déplacent la vue, `+` et `-` zooment, `0` ajuste le graphe et `1` restaure une vue lisible. La minicarte dispose d'une marge intérieure autour de sa fenêtre d'affichage et apparaît dès que le canevas dispose de suffisamment d'espace, y compris lorsqu'un inspecteur est ouvert.

Faites glisser une carte pour la repositionner. Une carte ayant le focus se déplace à l'aide des touches fléchées. Maintenez Maj enfoncée pour la déplacer plus loin. **Verrouiller la position des nœuds** empêche tout déplacement accidentel. Les placements persistent entre les actualisations périodiques et les rechargements dans ce navigateur pour le projet et la stack sélectionnés. **Réorganiser les nœuds** efface ces placements et restaure la disposition adaptative. Rechercher ou sélectionner un nœud le place dans la vue à une échelle lisible. Déplacer une carte modifie uniquement sa position sur la carte.

Les liens déclarés utilisent des ports distincts et contournent les cartes intermédiaires. Les dépendances partagées empruntent des tracés séparés. Les connexions entre cartes d'une même colonne utilisent l'espace libre à côté d'elles. Les canevas larges placent les groupes de déploiement côte à côte. Les écrans étroits affichent une seule colonne. Sélectionnez un nœud pour mettre en surbrillance ses liens directs ou choisissez **Isoler les liens** pour ne conserver que ceux-ci. Ouvrez **Connexions** pour consulter les preuves enregistrées. Si une carte obstrue un tracé, sa relation reste accessible dans cette liste.

La sélection d'un nœud ouvre un inspecteur à côté du graphe sur les fenêtres larges et un panneau modal sur les fenêtres étroites. Les onglets Prism proposent les vues disponibles : vue d'ensemble, connexions, configuration, métriques et journaux. L'historique CPU/mémoire des applications locales provient du service de métriques, et non d'échantillons inventés à l'ouverture du tiroir. Les mesures se mettent à jour au fil des interrogations ; changer de périmètre efface l'ancienne sélection. Une capacité d'hôte inconnue n'est pas affichée sous forme de jauge. Les contrôles locaux du cycle de vie respectent les permissions de la Console ; les applications distantes restent gérées via la stack à laquelle elles appartiennent.

### Conteneurs {#containers}

`/containers` dans l'espace de travail Omnitron affiche l'inventaire Docker de ce contrôleur, y compris les conteneurs du plan de contrôle et les conteneurs non attribués. Dans un projet, **Toutes les stacks** affiche les conteneurs locaux appartenant à ce projet et des liens vers ses stacks distantes. La sélection d'une stack locale restreint le tableau à ses étiquettes de propriété enregistrées. **Total local** compte les lignes dans ce périmètre.

La sélection d'une stack distante ou de cluster affiche l'infrastructure en lecture seule regroupée par nœud, avec les mêmes observations que la page de détail de la stack. Chaque ligne disponible indique le service et le conteneur, avec ses ports signalés, son cycle de vie, son état de santé et sa configuration. Un nœud peut signaler un inventaire vide. Un inventaire indisponible affiche sa couverture ainsi que tout motif signalé. Dépliez **Services configurés** pour inspecter les déclarations dont l'état d'exécution n'a pas encore été observé.

L'accès direct charge les emplacements de stacks manquants via le store de projet partagé. Les emplacements inconnus affichent un état de chargement ; les échecs de lecture expliquent la cause de l'erreur et proposent de réessayer. La page ne considère jamais des métadonnées de stack indisponibles comme la preuve qu'aucune stack distante n'existe. La barre d'état gère l'actualisation continue, et les lectures simultanées partagent une seule requête.

L'inventaire affiche l'état observé, l'image, la santé, les ports publiés et le périmètre. **Non signalé** ne prouve pas le bon état de santé. Consultez les journaux directement depuis une ligne. Le démarrage, l'arrêt, la suppression et le chargement des journaux lient chaque mutation à l'identifiant Docker exact du conteneur examiné (`expectedContainerId`), affichent la progression sur le conteneur concerné et empêchent les actions en double simultanées afin qu'un clic obsolète ne puisse pas agir sur un conteneur recréé. Après une requête de cycle de vie, la Console actualise l'inventaire observé avant d'autoriser une autre action. Un délai d'attente dépassé ou un RPC déconnecté signifie que l'accusé de réception est indisponible : l'opération s'est peut-être déjà terminée. La Console signale cette incertitude et ne rejoue jamais la mutation automatiquement. Si l'actualisation échoue également, le tableau conserve le dernier inventaire avec une erreur de lecture distincte ; vérifiez l'état actuel avant de réessayer. Les autres échecs conservent le motif signalé. Les actions de cycle de vie restent soumises aux rôles et aux règles de propriété. Un indicateur **Lecture seule** explique les restrictions de cluster ou de plateforme ; placez le focus dessus pour consulter le motif.

### Déploiements {#deployments}

Ouvrez **Déploiements** dans l'espace de travail système pour voir les transferts et les démarrages enregistrés à travers les projets. Choisissez un projet ou une stack pour filtrer le tableau. Une stack enregistrée avec un propriétaire connu renvoie vers la stack de ce projet. Ouvrez **Stacks** pour inspecter son état actuel, **Releases** pour sélectionner un build, ou **Audit** pour consulter l'historique complet des événements.

Le tableau par défaut affiche le dernier démarrage enregistré par stack, y compris sa source, son acteur et sa release lorsqu'elle est enregistrée. Cela ne prouve pas ce qui est en cours d'exécution actuellement. Le tableau distinct des applications héritées conserve les anciens enregistrements, dont les étiquettes de version demandées et les statuts de réussite n'établissaient pas un déploiement d'artefact. Son ancien chemin de mutation est désactivé tant dans le RPC que dans la Console ; utilisez le flux de travail release/stack pour déployer ou revenir à une release précédente.

Les observations de transfert suivent le projet et la stack sélectionnés, y compris les configurations importées. Chaque ligne affiche le nœud, l'application, la dernière phase et le message de diagnostic. **Détails du transfert** expose l'identifiant d'opération, l'heure d'observation et tout identifiant de release éventuel. Une observation obsolète ou interrompue indique que l'achèvement est inconnu. Les contrôleurs plus anciens peuvent renvoyer des observations non attribuées, qui disposent d'une liste dépliable distincte. La page ne demande que les vues autorisées pour l'utilisateur actuel. La CLI expose les mêmes observations via `omnitron stack progress`.

### Alertes {#alerts}

Ouvrez **Alertes** dans la navigation globale pour afficher les alertes de tous les espaces de travail. Lorsque la barre d'état indique un nombre d'alertes déclenchées, sélectionnez-le pour accéder directement aux **Alertes actives** sur `/alerts#firing`. Cela fonctionne également depuis un espace de travail de projet. Le lien de la barre d'état nécessite la permission de lire le résumé des alertes, les alertes actives et les règles.

Les notifications de bureau et sonores utilisent la permission de lecture des alertes actives. La première lecture réussie enregistre les alertes déjà déclenchées. Les alertes suivantes de gravité égale ou supérieure à celle sélectionnée dans **Paramètres** peuvent vous notifier depuis n'importe quelle page, y compris depuis un onglet en arrière-plan. La révocation de l'accès ou la déconnexion annule les lectures en attente. Une session nouvellement autorisée démarre avec sa propre liste d'alertes actives.

La liste active affiche jusqu'aux 100 alertes déclenchées les plus récentes, avec leur gravité, leur message et leur heure de déclenchement. Une alerte acquittée reste dans la liste jusqu'à sa résolution. Si les alertes disparaissent avant que vous n'ouvriez le lien, la section indique qu'il n'y a aucune alerte active. L'acquittement d'une alerte et la modification de sa règle nécessitent chacun la permission correspondante ; les mises à jour et suppressions de règles transmettent un paramètre optimiste `expectedRevision` afin que les modifications concurrentes échouent proprement au lieu de s'écraser silencieusement.

Un panneau **Notifications** unifié (construit avec `NotificationCenter` de Prism) combine les notifications d'alertes et de flux dans un seul fil et synchronise les accusés de lecture privés par compte entre les onglets via `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` et l'événement push `daemon.inbox_changed`. Les boîtes de dialogue de révision utilisent `ReviewDialog` de Prism afin que les en-têtes et les actions de confirmation restent visibles lors du défilement de longs inventaires.

### Pipelines {#pipelines}

Ouvrez **Pipelines** pour modifier les définitions et **Exécutions** pour inspecter les étapes d'une exécution enregistrée. L'espace de travail sélectionné filtre les définitions selon leurs cibles actuelles et les exécutions selon les cibles enregistrées lors de l'admission ; vous pouvez rechercher directement des exécutions et inspecter le nom d'automatisation d'origine de chaque exécution ainsi que sa portée cible. Une définition ayant des cibles dans plusieurs stacks apparaît dans chaque espace de travail correspondant. Un reçu hérité ne comportant qu'un projet apparaît sous **Toutes les stacks** pour ce projet. Depuis une exécution interrompue, utilisez **Inspecter les reçus distants** pour vérifier la cible ou **Poursuivre les étapes restantes** pour reprendre le travail révisé.

### Traces {#traces}

`/traces` est la visionneuse de traces distribuées à l'échelle du système, alimentée par `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` et `OmnitronTraces.getServiceMap`. La navigation depuis le `traceId` d'une entrée de journal ouvre et charge directement les traces correspondantes en une seule requête tout en préservant le contexte de navigation. Les appels RPC de liste et de carte des services s'exécutent en parallèle via `Promise.allSettled` avec une interrogation toutes les 15 secondes (et une actualisation manuelle via le bouton de la barre d'outils ou `R`), de sorte qu'une défaillance sur un point de terminaison affiche un avertissement sans vider l'autre vue.

Filtrez la liste des traces récentes (jusqu'à 50 traces correspondantes, paginées via `AdminDataTable`) par **Service**, **Opération** et **Durée min. (ms)**, ou réinitialisez tous les filtres en un clic. Le déploiement d'une ligne de trace ouvre sa hiérarchie **SpanWaterfall** affichant pour chaque span le service, l'opération, la barre chronologique relative, la durée et la pastille d'état `ok` / `error`. À côté de la liste, **Carte des services** présente sous forme de tableau le nombre d'appels source vers cible, la latence moyenne et le pourcentage d'erreur (mis en évidence lorsque le taux d'erreur dépasse 5 %).

### Nœuds {#nodes}

`/nodes` — inventaire des nœuds de la flotte. Par nœud :
- État, nom d'hôte, horodatage de dernière observation.
- Barre de disponibilité (90 jours de segments vert/jaune/rouge — alimentée par `getUptimeBar`).
- L'heure du dernier contrôle de santé enregistré s'actualise avec l'état du nœud, indépendamment de l'agrégation historique plus lente. Une lecture d'historique indisponible conserve la dernière preuve et affiche un avertissement.
- Test de connectivité SSH.
- Actions par nœud : drainer, supprimer, modifier.
- La modification de l'hôte, du port SSH, de l'utilisateur ou de la méthode d'authentification d'un nœud efface tout brouillon d'identifiant SSH saisi et bloque **Enregistrer** jusqu'à ce qu'une clé listée ou un mot de passe soit explicitement sélectionné pour la nouvelle destination ; les clés découvertes ne sont jamais sélectionnées automatiquement. Renommer un nœud conserve ses identifiants enregistrés. Le remplacement d'une clé chiffrée nécessite soit une nouvelle phrase secrète, soit de cocher explicitement l'option permettant de supprimer la phrase secrète enregistrée. La perte de l'accès à la découverte de clés n'efface que les champs de clé et de phrase secrète.
- **Diagnostiquer** signale la participation au cluster, les applications de nœud défaillantes (en faisant expirer les contrôles de disponibilité obsolètes plutôt que de présenter d'anciens succès comme actuels) et les opérations destinataires annoncées par ce backend ; les filtres sur les nœuds défaillants conservent le focus lors de l'examen des diagnostics ciblés. L'absence de preuve de participation provenant d'un démon plus ancien est affichée comme inconnue.

Dans **Nœuds → Mises à jour gérées du backend**, un administrateur choisit la version et l'ordre des serveurs. **Préparer depuis le catalogue du contrôleur** distribue un runtime scellé correspondant sur chaque serveur. La préparation renvoie immédiatement un lien et affiche la progression de la qualification. Examinez le candidat, le propriétaire et la cible de retour arrière de chaque serveur avant de choisir **Appliquer le plan révisé**. Les observateurs peuvent rouvrir le reçu pour voir ce qui s'est terminé et où l'exécution s'est arrêtée. Consultez [transfert de flotte](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) pour la mise en attente des artefacts, les commandes CLI et la récupération.

### Sauvegardes {#backups}

Ouvrez **Infrastructure → Sauvegardes** (`/backups`, portée système) pour inspecter la couverture des sauvegardes, les enregistrements d'archives et les reçus d'opérations sans exécuter de mutations. La page nécessite au moins une des permissions `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` ou `OmnitronBackups.listOperations`. Chaque onglet se charge indépendamment à l'ouverture avec un bouton manuel **Actualiser** et masque les lignes précédentes si une lecture échoue :

- **Couverture** (`getBackupStatus`) : avertissements de pause d'admission ou d'opération non confirmée, planifications configurées (prochaine exécution, résultat du dernier passage, échecs, nombres ignorés et exclus), exclusions planifiées et couverture par stack.
- **Archives** (`listBackups`) : tableau filtrable par origine, base de données, bucket ou identifiant d'archive avec date UTC et taille, signalant explicitement les origines héritées non enregistrées et la portée du corps d'objet.
- **Opérations** (`listOperations`) : reçus de sauvegarde et de restauration en attente et révisés, incluant les identifiants d'opération et les états `Reviewed · outcome still unknown`.

Les enregistrements d'archives et les noms de planification affichés proviennent de l'index du contrôleur ; ils ne vérifient pas l'accessibilité de la destination ni ne prouvent la capacité de restauration. Utilisez [`omnitron backup`](./cli.md#backups) pour les mutations et la récupération opérationnelle.

### Projets {#projects}

`/projects` est le registre des projets à l'échelle du système, actualisé toutes les 15 secondes tant que l'onglet est visible et reflété par le sélecteur d'espace de travail de l'en-tête. Recherchez les projets enregistrés par nom ou par chemin ; chaque carte affiche le nom d'affichage et l'identifiant du registre du projet, le nombre de stacks actives par rapport au total des stacks enregistrées (en séparant les sources de configuration principales et importées), le chemin absolu du répertoire, les stacks activées et l'ancienneté de l'enregistrement ; sélectionner la carte ouvre l'espace de travail de ce projet. Les modifications d'enregistrement protègent contre les révisions obsolètes lorsque les métadonnées du projet changent de manière concurrente.

Les actions disponibles suivent les permissions `OmnitronProject` :

- **Créer un projet** (`reviewProjectCreation` et `createProject`) — génère l'ossature d'un projet de démarrage révisé.
- **Ajouter un projet existant** (`addProject`) — enregistre un répertoire de dépôt existant contenant une configuration Omnitron (après prévisualisation avec `omnitron init --existing --check`).
- **Importer des stacks** (`importConfiguration`) — rattache les configurations de stacks situées dans des sous-répertoires au projet sélectionné.
- **Paramètres du projet** (`updateProject`) — met à jour le chemin du dépôt enregistré et liste les configurations de stacks rattachées.
- **Supprimer le projet** (`removeProject`) — désenregistre le projet sans supprimer aucun fichier sur le disque. La suppression reste désactivée tant que `runningStacks > 0`, jusqu'à ce que toutes les stacks en cours d'exécution dans ce projet soient arrêtées.

### Système {#system}

Ouvrez `/system` pour inspecter l'hôte qui exécute un démon. **Hôte** sélectionne le démon connecté ou un nœud de maillage enregistré lorsque votre rôle autorise les lectures à distance. Le nœud sélectionné et l'onglet de détail figurent dans l'URL. Chaque relevé identifie l'hôte déclarant, l'heure de collecte et la durée. **En direct** interroge toutes les cinq secondes tant que l'onglet est visible. Mettez-le en pause pour comparer les chiffres ou utilisez **Actualiser l'instantané système** pour une observation ponctuelle.

Dans Omnitron 0.4.15, **Inspecter le stockage** ouvre les relevés matériels lorsque l'hôte sélectionné signale une défaillance. Dans l'onglet **Stockage**, l'état matériel et la capacité du système de fichiers restent visibles indépendamment. Vous pouvez voir combien de membres d'un miroir sont synchronisés même lorsqu'un système de fichiers dispose d'un espace libre suffisant. Consultez [Diagnostiquer un miroir dégradé](diagnostics.md#host-storage-health).

Le contrôleur demande au nœud sélectionné son propre instantané via le maillage authentifié. Les deux extrémités doivent prendre en charge cette lecture. Si un nœud plus ancien refuse l'identifiant du maillage, la page indique le nom du nœud et la permission à vérifier. Un observateur peut sélectionner un nœud. L'identifiant du nœud ne peut répondre que pour son propre hôte.

La charge CPU, la mémoire engagée, le montage le plus plein et le débit réseau partagent un résumé compact. **Vue d'ensemble** inclut la durée de fonctionnement de l'hôte et du démon, la mémoire des processus, la version signalée et la charge dépliable par cœur. **Stockage** liste tous les montages signalés par taux d'utilisation avec leurs octets disponibles. **Réseau** liste les interfaces externes signalées avec les deux familles IP et la vitesse de liaison. Sur les pairs mis à jour, le débit agrège les interfaces externes actives dès que des échantillons sont disponibles. Les pairs plus anciens signalent leur portée d'échantillonnage réseau d'origine.

Un instantané partiel nomme chaque collecteur manquant et sa raison. Un pair indisponible conserve sa propre dernière observation avec un avertissement. Le changement d'hôte efface le relevé précédent. Un instantané vieux de plus de 15 secondes est marqué comme obsolète. Une horloge distante en avance de plus de 15 secondes est signalée séparément. La CLI et les agents peuvent obtenir le même instantané avec `omnitron --json system --node <id>`.

### Constructeur de tableaux de bord {#dashboard-builder}

Ouvrez `/dashboard-builder`, sélectionnez un tableau de bord, puis choisissez **Edit layout**. **Add panel** vous permet de choisir le nombre d'applications et les totaux de ressources, l'historique conservé du processeur ou de la mémoire, les échecs et redémarrages, le moteur d'exécution du contrôleur ou les alertes actives. Définissez le titre, la largeur et, éventuellement, le nom exact de l'application. Un panneau d'application suit le projet et la pile sélectionnés. Les panneaux du contrôleur identifient explicitement leur portée.

Utilisez les options d'un panneau pour le modifier, le déplacer vers l'avant ou vers l'arrière (y compris par déplacement direct au clavier avec protection contre les conflits lors de modifications simultanées de la disposition) ou le supprimer. Ces actions fonctionnent au clavier. Les cartes se réorganisent sur une seule colonne sur les écrans étroits. L'action **Data** d'un graphique ouvre les observations exactes sur lesquelles il repose. Les graphiques historiques utilisent les échantillons conservés avec leurs horodatages d'origine. Les échantillons manquants laissent des vides. Une source indisponible ou une autorisation manquante s'affiche sur le panneau concerné. Une requête d'alerte en échec ne peut pas être convertie en un compteur nul.

Lorsque le mode **Live** est en pause, la sélection d'une autre source de données ou d'une autre fenêtre d'historique effectue une lecture unique. **Refresh** demande une nouvelle observation.

**Dashboard options → Settings** modifie le nom, l'intervalle d'actualisation et la fenêtre d'historique. **New dashboard** crée un tableau vierge. **Duplicate** crée une disposition indépendante. **Export layout** et **Import layout** transfèrent un document JSON versionné entre navigateurs. L'importation valide la disposition et crée un tableau de bord distinct. Les modifications de disposition sont enregistrées dans ce navigateur. Si le stockage refuse une écriture, exportez la disposition de la session avant de fermer la fenêtre. Le document contient les définitions des panneaux et les filtres. Les mesures et les autorisations proviennent de la Console réceptrice.

### Paramètres {#settings}

`/settings` utilise quatre onglets Prism pour le compte connecté et les préférences d'alerte locales au navigateur :

- **General** — affiche le profil du compte actuel (nom d'utilisateur, nom affiché, rôle, identifiant utilisateur) aux côtés de la carte **Backend runtime** (`BackendRuntimeCard`).
- **Security** — changement de mot de passe en libre-service validé côté client avec `consolePasswordError` avant d'appeler `OmnitronAuth.changePassword`.
- **Sessions** — répertorie les sessions actives provenant de `OmnitronAuth.getActiveSessions`, marque la session `current`, révoque individuellement les autres sessions via `OmnitronAuth.signOut` et propose **Revoke All Others** lorsqu'il existe plus d'une autre session active.
- **Notifications** — commutateurs locaux au navigateur (`localStorage`) pour les notifications de bureau (demandant l'autorisation `Notification` du navigateur à l'activation), les alertes sonores et le seuil de gravité minimal (`ALERT_SEVERITIES` : `info`, `warning`, `critical`).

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

L'application web utilise les trois rôles humains du démon (`viewer`, `operator`, `admin`) via `OmnitronAccess.describe()`. La réponse est construite à partir des décorateurs RPC actifs et des règles d'autorisation. Il n'existe aucune matrice de rôles maintenue indépendamment dans le navigateur.

| Surface | Comportement |
| --- | --- |
| Navigation et pages protégées | Affichées uniquement lorsque la méthode de lecture sous-jacente est accordée (`/audit` nécessite à la fois `OmnitronAudit.available` et `OmnitronAudit.list` ; `/pipelines` au niveau projet nécessite `OmnitronPipelines.listWorkspace` ; `/backups` nécessite n'importe quelle autorisation de lecture `OmnitronBackups`) |
| Contrôles de mutation et boîtes de dialogue | Masqués lorsque la capacité RPC correspondante est absente |
| Access | Affiche les autorisations de méthodes du compte actuel ; les contrôles de compte administrateur requièrent leurs propres autorisations |
| Espace de travail SSH | Administrateur uniquement, avec vérifications en direct de la session et de la propriété à chaque opération |
| Settings | Préférences du compte et de la session actuels, et changements de mot de passe |

`useAccess()` et `Can` consomment des capacités typées `service.method` ; `AccessBoundary` utilise le point d'entrée d'authentification uniquement par garde de Prism. Une vérification manquante ou échouée n'accorde aucun droit. Le démon applique indépendamment chaque requête. Consultez [Accès à la Console](./access.md) pour les limites et les points d'extension.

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

La Console utilise deux transports pour une seule API Netron. Les appels typés tels que `OmnitronLogs.queryLogs` et `OmnitronNodes.getKernelRollout` utilisent le transport HTTP sous `/netron/`. Les événements poussés utilisent le transport WebSocket sur `/ws`. Le navigateur authentifie son pair Netron et s'abonne via `OmnitronEvents`.

L'application web s'abonne via un unique `DaemonWsClient` (`src/netron/ws-client.ts`) qui alimente le magasin temps réel partagé. La barre d'état maintient un abonnement dans toute la Console authentifiée, y compris lors d'un accès direct à Access, Files ou Terminal. Les abonnements des pages partagent la même connexion ; quitter une page ne déconnecte pas la barre d'état.

**Live** signifie que l'authentification et l'abonnement aux événements ont tous deux réussi. **Polling** signifie que la diffusion push est indisponible et qu'une interrogation bornée fournit les mises à jour. La libération du dernier consommateur réinitialise immédiatement l'état de la connexion ; une page précédemment connectée ne peut pas laisser d'indicateur Live obsolète. La déconnexion et les sessions révoquées ferment leurs abonnements. Ces règles s'appliquent à chaque rôle autorisé.

## Modes de compilation et d'exécution {#build--run-modes}

### Mode développement {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Le client RPC utilise un `baseUrl` relatif ; le serveur de développement Vite joue donc le rôle de proxy vers le démon (voir `vite.config.ts`) : `/netron/*` → `http://localhost:9801` (HTTP du démon) et `/ws` → le transport WebSocket Netron du démon sur `:9802`. Le démon doit déjà être en cours d'exécution (`omnitron up`).

Le serveur de développement écoute délibérément sur `9810`, en dehors de la plage `9800`–`9803`. Il demandait autrefois le port `9802` — le port WebSocket du démon — de sorte qu'il ne pouvait pas démarrer pendant que le démon avec lequel il doit communiquer était actif, et son propre proxy `/ws` bouclait sur lui-même. Connectez-vous avec le même compte que celui utilisé pour la compilation de production : la migration `001_initial_schema` initialise un unique utilisateur `admin` avec le mot de passe `admin` au premier démarrage du démon, et ce mot de passe doit être modifié dans Settings → Security avant toute exposition externe. Le démarrage de la Console se replie sur l'interface de bouclage tant que cet identifiant initial reste actif. Un nœud maître refuse tout enregistrement TCP/HTTP/WebSocket public tant que la vérification des identifiants ne confirme pas que le mot de passe initial n'est plus accepté ; une vérification indisponible refuse également la publication.

### Compilation de production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Le paquet compilé est généré dans `webapp/dist/`. Il n'est **pas** servi directement par le démon : `omnitron webapp start` lance un conteneur `omnitron-nginx` qui monte `dist/`, le sert sur `:9800` et agit comme proxy inverse pour `/netron/*` vers l'écouteur HTTP du démon (`:9801`) et pour `/ws` vers son transport WebSocket (`:9802`).

Un conteneur nginx en cours d'exécution peut lire ce répertoire directement. Pour effectuer une validation pendant que la Console sert du trafic, utilisez la [compilation isolée](#publishing-console-updates) depuis la racine du dépôt Omni. Le répertoire de sortie doit être nouveau.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Activez le backend et le frontend ensemble lorsqu'une modification ajoute des services RPC. `OmnitronAccess` et `OmnitronTerminal` sont enregistrés au démarrage du nœud maître ; copier uniquement les ressources du navigateur ne permet pas de les activer. Planifiez le redémarrage du démon en tenant compte des charges supervisées, vérifiez les nouveaux services via la CLI, puis basculez les ressources servies. Conservez le frontend précédent à disposition pour un retour arrière.

Avant le redémarrage, relevez le statut de chaque application et l'état de ses processus enfants, et pas seulement le nombre agrégé d'applications en ligne. Vérifiez que les exécutables natifs existent toujours, que le graphe de dépendances installé résout bien l'instance Titan prévue et que les vérifications d'exécution immuables réussissent. Des processus de longue durée peuvent rester sains alors même que leurs dépendances sur disque sont devenues incompatibles avec un nouveau démarrage.

Préservez le backend, le frontend, la configuration, l'instantané cohérent de la base de données, les fichiers de verrouillage et les artefacts de dépendances réels précédents. Une révision source ou un manifeste de hachage seul ne permet pas de reconstruire un environnement d'exécution lié en développement et non archivé. Ne remplacez pas l'ancien hachage d'intégrité d'une expérience pour admettre de nouvelles dépendances ; enregistrez une suite distincte et conservez ses résultats précédents.

Après l'activation, vérifiez les autorisations effectives avec `omnitron access show`, comparez chaque processus précédemment actif à la référence initiale et contrôlez la santé des applications en plus du statut des processus. Testez les vues admin, operator et viewer, la révocation de session et une connexion SSH vérifiée indépendamment. Vérifiez que les changements de confiance et les événements du cycle de vie du terminal apparaissent dans Audit. Supprimez les comptes de test temporaires et fermez les shells de test après vérification.

### Ouvrir l'application web {#open-the-webapp}

| Commande | Effet |
| ------- | ------ |
| `omnitron webapp build` | Compile le paquet (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Démarre le conteneur `omnitron-nginx` servant les fichiers statiques et la passerelle (`-f`/`--force` le recrée) |
| `omnitron webapp stop` | Arrête et supprime le conteneur nginx |
| `omnitron webapp status` | Indique si le conteneur de la console est en cours d'exécution / sain |
| `omnitron webapp open` | Ouvre l'application web active dans le navigateur du système (la démarre d'abord si elle est arrêtée) |

Toutes les commandes de cycle de vie de la Console prennent en charge `--json` avec un résultat structuré unique et sans texte de progression. L'échec d'une étape ultérieure après un démarrage réussi est signalé par `outcome: "applied"`, plutôt que de laisser entendre que la Console a été arrêtée à nouveau. Utilisez `omnitron --json webapp status` pour inspecter l'état observé du conteneur ; consultez [Sortie CLI et résultats du cycle de vie](./cli.md#webapp-console-ui).


## Sélecteur de projet {#project-switcher}

L'en-tête affiche l'espace de travail nommé par l'URL actuelle. Utilisez le menu d'espace de travail pour revenir à un projet. Ouvrir un lien vers un autre projet vous dirige vers le propriétaire de la ressource, y compris dans un nouvel onglet. Le bouton Précédent du navigateur revient à l'adresse précédente et à son filtre de pile.

## Données vides et indisponibles {#empty--error-states}

Un inventaire terminé ne contenant aucune entrée affiche un état vide. Un échec de lecture initial affiche son erreur ainsi qu'une action pour réessayer. Lorsqu'une actualisation échoue après un succès antérieur, les pages qui conservent la dernière observation l'indiquent comme obsolète. Un refus d'accès efface les mesures protégées dans la vue concernée. Une réponse tardive provenant de la vue précédente ne peut pas la repeupler. Vérifiez l'espace de travail actuel et les autorisations avant de réessayer.

## Caractéristiques de performance {#performance-characteristics}

- **Découpage de code** — chaque page est chargée avec `React.lazy`.
- **HMR** — Vite + SWC ; instantané en développement.
- **Interrogation + push** — les pages interrogent le démon à intervalle régulier et le magasin temps réel partagé `zustand` applique les événements poussés ; aucune couche de cache TanStack/React Query.
- **WebSocket** pour les abonnés à `OmnitronEvents` — un socket `DaemonWsClient` par onglet.

## Ajouter une nouvelle page {#adding-a-new-page}

1. Placez la page sous `src/pages/` et enregistrez sa route différée dans `src/routes/index.tsx`.
2. Déclarez la portée système ou projet de la page, les autorisations RPC requises et la prise en charge du filtre de pile dans `src/routes/navigation.tsx`. La barre latérale, la palette de commandes et le garde de route lisent la même définition. Utilisez le constructeur d'URL d'espace de travail partagé pour les liens vers les ressources.
3. Effectuez les lectures via le service Netron typé dans `src/netron/client.ts`. Réutilisez l'inventaire partagé pour les données de projet et `usePolledResource` pour les mesures actualisées indépendamment.
4. Testez l'accès direct, les changements d'espace de travail et le rôle le moins privilégié pouvant utiliser la page.

## Anti-modèles {#anti-patterns}

- **Stocker des secrets dans `localStorage`.** N'y conservez que le jeton d'authentification ; pour les véritables secrets, le service `OmnitronSecrets` du démon est l'emplacement approprié.
- **Interroger périodiquement au lieu de s'abonner.** Lorsque `OmnitronEvents` émet déjà le changement, utilisez-le : cela évite au démon de nombreux allers-retours RPC.
- **Contourner `AuthGuard`.** Chaque route protégée doit être placée sous l'enveloppe `<AuthGuard>` ; les vérifications d'authentification ponctuelles par page finissent par dériver.
- **Appeler le démon directement avec `fetch`.** Utilisez les proxys de service typés de `src/netron/client.ts` : ils transportent le jeton au porteur et fournissent un typage de bout en bout à partir des DTO du démon.

## Administration SSH et des rôles {#ssh-and-role-administration}

L’[espace de travail SSH](./terminal.md) fournit des onglets de terminal indépendants, une vue scindée, la recherche, l’examen avant collage et un cycle de vie CLI/backend partagé via Xec. Il est chargé à la demande et reste monté lors de la navigation après sa première utilisation.

[Accès](./access.md) affiche la politique du démon en cours d’exécution pour chaque rôle humain. Les administrateurs peuvent créer des comptes, modifier les rôles et révoquer des sessions. Les modifications de compte et leurs lignes d’audit sont validées conjointement ; les requêtes sur l’annuaire des comptes ne renvoient jamais de condensats de mots de passe ni de secrets de second facteur.

## Navigation compacte et défilement {#compact-navigation-and-scrolling}

Les pages de la Console utilisent un unique fil d’Ariane pour la localisation et la navigation. Un titre de niveau 1 masqué et le titre de l’onglet du navigateur conservent le nom de la page pour l’accessibilité. Les éléments parents du fil d’Ariane utilisent le routage côté client, de sorte que la navigation entre sections préserve les espaces de travail montés et leurs sessions SSH. Les actions de la page restent à côté du fil d’Ariane ; les titres de contenu continuent d’identifier les cartes et les sous-sections.

L’élément actif de la barre latérale identifie la section propriétaire de la ressource ouverte. Les éléments parents du fil d’Ariane pointent vers les inventaires que l’opérateur peut consulter. Le bouton Précédent du navigateur restaure la page d’origine avec son espace de travail et son filtre initiaux.

L’enveloppe applicative occupe toute la fenêtre d’affichage disponible. Son en-tête, sa navigation et sa barre d’état restent fixes dans la fenêtre, tandis que les pages ordinaires défilent dans la zone principale. Les volets SSH et le canevas de topologie gèrent leur propre défilement interne. La barre d’état masque progressivement les détails secondaires sur les écrans étroits tout en conservant l’état de connexion et la santé des applications. Les jetons de thème Prism fournissent les couleurs d’arrière-plan, de texte, de curseur et de sélection du terminal.


### Retour d’information sur les opérations {#feedback-for-operations}

Les opérations déclenchées par l’utilisateur réagissent immédiatement à l’endroit même de l’action. Le composant partagé `OperationStatus` de la Console affiche le nom de l’opération, le contexte pertinent et le temps d’attente écoulé ; les boutons de chargement MUI empêchent les soumissions répétées. Après dix secondes, l’état indique explicitement qu’il attend toujours une confirmation. Il s’agit d’indicateurs d’attente, et non d’estimations de progression. Les lecteurs d’écran reçoivent l’état de l’opération sans annonce vocale chaque seconde ; les préférences de réduction des animations sont respectées.

La connexion et la fermeture SSH, l’ouverture et l’enregistrement de fichiers, les contrôles de transfert, les modifications de comptes et de rôles, les imports de piles, les lectures/plans/modifications de topologie, l’enregistrement des définitions d’automatisation, le nettoyage des versions et l’actualisation manuelle des nœuds utilisent ce retour d’information. Les erreurs restent affichées dans la boîte de dialogue ou l’espace de travail où l’opération a été demandée. Les mutations ne sont pas relancées automatiquement. Un délai d’expiration de requête ne doit pas être présenté comme la preuve que l’opération distante a échoué ou a été annulée.

Lors d’une actualisation en arrière-plan, la vue autorisée actuelle peut conserver la dernière lecture réussie. Une actualisation explicite affiche son propre état d’attente. Les transferts conservent la progression en octets et en fichiers fournie par le démon ; un téléversement en attente de publication ne signifie pas que l’opération est terminée simplement parce que tous les octets ont été transmis.

Le contrat de conception est le même pour chaque nouvelle action : prise en compte immédiate, état d’attente fidèle à la réalité, résultat confirmé ou échec exploitable, et détails à la demande. Gardez le retour principal à côté du contrôle déclencheur ; évitez les bannières et boîtes de dialogue redondantes. Un achèvement incertain constitue un état distinct, jamais un succès ni un pourcentage fictif. Le focus clavier et les annonces d’état accessibles font partie intégrante de l’action, et non d’un mode d’interaction supplémentaire.

La CLI et les agents doivent recevoir les mêmes catégories de résultats et identifiants de diagnostic que la Console. En HTTP RPC, des codes d’erreur numériques stables distinguent l’accès refusé (403), la perte d’identité (401), les conflits (409) et l’autorité indisponible (503). Ni un indicateur de chargement ni un message d’erreur en anglais ne constitue un contrat d’automatisation.

### Lire un événement de journal développé {#reading-an-expanded-log-event}

Un événement développé prolonge la ligne sélectionnée sur une même surface, avec un mince liseré indiquant le niveau et un contexte aligné séparé par de fins filets. Les messages multilignes conservent les sauts de ligne et les jetons longs passent à la ligne dans la fenêtre d’affichage. Sur les fenêtres étroites, le message passe sous son horodatage, son application et son niveau, et les champs de métadonnées s’empilent.

Appuyer sur **Entrée** ou **Espace** sur la ligne la développe. **Échap** replie l’événement et replace le focus sur le bouton de dépliement. Les champs de l’application, les heures d’événement et de capture, le flux source, la trace et les étiquettes restent lisibles sans ouvrir de carte JSON. **Événement brut** expose l’enregistrement d’origine complet, y compris la séquence de capture et les métadonnées de réception. **Copier le JSON** copie cet enregistrement et signale un éventuel échec du presse-papiers avec une solution de repli par texte sélectionnable.

### Tableaux, filtres et fenêtres superposées {#tables-filters-and-overlays}

Les composants partagés `Table` et `AdminDataTable` de Prism confinent le défilement horizontal à l’intérieur de `TableViewport`. Placez le focus sur une région de tableau nommée pour défiler au clavier ; les lignes dotées de `onRowClick` acceptent également Entrée et Espace sans intercepter les liens ou boutons imbriqués. La pagination reste en dehors des lignes défilantes et se réorganise lorsque son conteneur est étroit. `maxHeight` contraint les lignes, et non la pagination. La Console attribue aux grands tableaux opérationnels une largeur minimale lisible au lieu de compresser leurs colonnes dans la fenêtre.

L’audit est un historique réservé aux administrateurs regroupant les actions du plan de contrôle sur l’ensemble des projets ; le sélecteur d’espace de travail ne le restreint pas. Les filtres de ressource, d’action et d’acteur sont explicites. Chaque ligne affiche un horodatage compact, l’action, le résultat et l’acteur. Développez-la d’un clic, ou avec Entrée ou Espace, pour consulter l’heure exacte, la ressource, l’origine et les détails structurés via le même moteur de rendu de champs que les journaux d’application. Échap replie les détails. Les identifiants longs passent à la ligne à l’intérieur de la rangée.

Les badges d’acteur préservent la distinction entre **Client local** (`omnitron-local`, CLI ou MCP admis via le socket Unix privé), **Système** (action propre au démon), **Service** (un autre principal du plan de contrôle) et **Utilisateur** (un compte de la Console). L’identité complète enregistrée reste disponible dans les détails ; un badge n’invente pas de nom d’utilisateur et ne fusionne pas des principaux distincts.

**Charger les plus anciens** fige la page affichée et suit l’identifiant de la dernière entrée. Le serveur ordonne les horodatages identiques par identifiant et compare les horodatages directement dans PostgreSQL, de sorte que la précision moindre des horodatages en JavaScript ne puisse pas ignorer d’enregistrements. **Reprendre** ou **Actualiser** revient à la page la plus récente. Un curseur supprimé impose une actualisation ; un historique indisponible n’est jamais représenté comme une piste d’audit vide et saine. Les détails structurés sont bornés et les identifiants sensibles sont caviardés aussi bien en écriture qu’en lecture, y compris dans les tableaux imbriqués d’enregistrements anciens. Les marqueurs historiques `[object]` ne peuvent pas reconstituer des informations qui n’ont jamais été enregistrées.

Accès utilise un menu compact d’actions sur le compte, une référence des rôles repliable et une recherche de permissions effaçable dotée d’un état explicite lorsqu’aucun résultat ne correspond. Les permissions continuent de provenir du démon ; le réagencement visuel ne modifie pas la politique.

Les formulaires et les menus héritent des surcharges MUI de Prism. Les boîtes de dialogue occupent les petites fenêtres d’affichage avec `100dvh` ; leur contenu défile tandis que les boutons d’action restent accessibles. Les libellés de menu longs passent à la ligne, les paires de champs de formulaire s’empilent sur les petites fenêtres et les actions secondaires de compte rendent le focus clavier à leur déclencheur lors de la fermeture. Ouvrez une boîte de dialogue de confirmation pour passer une opération en revue ; le simple fait d’ouvrir un menu ou un formulaire ne l’exécute pas.

La sélection d’espace de travail utilise le même menu MUI et le même espacement Prism que les actions de ligne, les contrôles Select et les menus contextuels. Les groupes de menus ont un espacement symétrique autour des séparateurs, et le menu défile dans la fenêtre d’affichage comme une seule région clavier. Les touches fléchées permettent de se déplacer entre les éléments ; Début/Fin atteignent ses extrémités. **Ajouter un projet** ouvre le formulaire d’enregistrement existant et n’est proposé qu’avec `OmnitronProject.addProject` ; l’ouverture du formulaire n’enregistre rien.

Exécutez tous les tests de la Console avec `pnpm --dir apps/omnitron/webapp test`. Cette commande inclut à la fois les tests de `test/webapp` et ceux colocalisés dans `webapp/src` en utilisant les mêmes alias que la suite du paquet, y compris les points de connexion réels des nœuds de topologie.

La Console transmet le thème partagé `omnitronTheme` de Prism à `PrismProvider`. Ce thème fournit les surfaces claires et sombres, la géométrie des composants et les états d’interaction.

## Espace d’automatisation {#automation-workspace}

Les administrateurs utilisent **Pipelines** pour modifier les dépendances de tâches, sélectionner les cibles d’exécution et vérifier une définition exacte avant de démarrer une exécution. Ouvrez une exécution enregistrée pour inspecter ses étapes et sa sortie. [Exécution et reprise des pipelines](./automation.md)

**Flows** relie des sources, des décisions et des sorties. Un administrateur peut tester un événement d’exemple et inspecter l’effet proposé avant d’activer le graphe dans l’espace de travail sélectionné. [Construire un flux d’événements](./flows.md)

**Agent Studio** met un opérateur en relation avec une équipe via des connecteurs d’abonnement locaux. Dans l’espace de travail système, un entretien peut recommander un modèle de démarrage de projet. Dans un espace de travail de projet, la conversation appartient à ce projet et peut être limitée à une seule pile. L’opérateur examine la proposition. La création de fichiers et le déploiement utilisent les permissions et le processus de validation de leurs services respectifs. [Essayer Agent Studio](./studio.md#try-agent-studio)

## Configuration de la surveillance {#watch-configuration}

La réactivation de la surveillance utilise la dernière configuration acceptée par le démon lors du démarrage ou du rechargement, y compris une configuration sélectionnée depuis un projet enregistré. Elle ne redécouvre pas une configuration sans rapport depuis le répertoire de travail de l’appelant. Les observateurs de compilation pour les applications enregistrées apparaissent dans le même état de surveillance que les observateurs de fichiers classiques.

Les lectures de définitions, les compilations initiales et les recompilations surveillées résolvent les libellés source du compilateur et les diagnostics par rapport à l’entrée source. Elles ne dépendent pas du répertoire de travail du processus contrôleur. Les sources des paquets de l’espace de travail sont compilées selon la même politique de résolution ; les paquets installés conservent leur identité de dépendance à l’exécution.


## Espace de fichiers {#file-workspace}

[Fichiers](./files.md) fournit deux emplacements de nœuds indépendants à onglets, une édition de texte avec vérification de version et des copies durables entre nœuds. Les onglets Prism et les vues de tableaux partagent l’enveloppe de la Console ; CodeMirror ne se charge que lorsqu’un document est ouvert. Les fenêtres étroites conservent les deux panneaux derrière un sélecteur A/B. L’export par défaut est `/`, limité par l’autorisation de l’administrateur et le compte système du démon ; la configuration du nœud peut restreindre les racines, les passer en lecture seule ou désactiver l’accès. La sélection d’un répertoire expose explicitement les modes fichier d’archive et empaquetage-restauration, avec détection des formats pris en charge sur les nœuds choisis. La progression du transfert distingue les instantanés, l’encodage, les octets réseau, la restauration et la publication incomplète ; les échecs de nettoyage conservent une action dédiée de nouvelle tentative.


## Contrats d’API partagés {#shared-api-contracts}

La Console et la CLI partagent les contrats réseau exportés par `@omnitron-dev/omnitron/dto/services`. La couverture des sauvegardes, les requêtes d’audit, la santé des nœuds, la progression des déploiements et la progression de compilation des versions sont déclarées dans la couche DTO commune ; les implémentations du démon consomment les mêmes définitions. Les exports de types de service existants restent disponibles par souci de compatibilité. La vérification de types de la Console ne charge ni les implémentations du démon, ni la base de données, ni les services, et un test de non-régression sur le graphe de compilation garantit cette frontière.

## Publication des mises à jour de Console {#publishing-console-updates}

À partir d'une extraction des sources, `pnpm --filter @omnitron/console build` vérifie les types et génère le build dans un répertoire temporaire avant la publication. `omnitron webapp build` utilise le même chemin. Il ne laisse jamais Vite vider le répertoire servi par nginx.

Les ressources hachées sont admises avant que le nouveau HTML ne soit remplacé de manière atomique, tandis que le répertoire monté reste en place. Les URL existantes ne peuvent pas changer d'octets. Le module de publication conserve au moins trois générations et une période de grâce de sept jours ; le nettoyage ne supprime que les fichiers enregistrés dans son registre de publication dont les octets sont inchangés. Il ne purge jamais les fichiers non liés. Le registre et un verrou d'écriture exclusif se trouvent à côté de `dist`, en dehors de la racine web. Un processus de publication tué laisse un verrou avec son PID pour inspection ; vérifiez que le processus est arrêté avant de le supprimer.

Le figeur de runtime refuse tout paquet contenant un répertoire `webapp` sans `webapp/dist/index.html`. Incluez la version complète précompilée de Console avant le figeage ; un paquet volontairement sans interface graphique omet complètement `webapp`. Ne modifiez jamais un runtime scellé pour ajouter des ressources manquantes : préparez un artefact complet, vérifiez-le, puis activez-le via le workflow de [transfert backend](./backend-handoff.md) et réconciliez le conteneur Console avec `omnitron webapp start`.

Seules les réponses réussies pour les ressources sont mises en cache : les URL hachées par contenu sont immuables ; les ressources non hachées nécessitent une revalidation après une heure. Les réponses en échec, y compris les fragments manquants (404), utilisent `Cache-Control: no-store`. Cela évite qu'un fichier temporairement manquant ne maintienne un navigateur sur une route en échec après rétablissement. Les navigateurs ayant mis en cache de tels échecs depuis d'anciennes versions peuvent nécessiter un rechargement forcé.

Un onglet ouvert conserve son build chargé. Console compare son identifiant de build avec la version dans `/console-version.json` à l'aide du [moniteur de mise à jour Prism](../frontend/prism/components.md#update-notices). Deux notifications proposent **Recharger** pour des raisons différentes.

- **Mise à jour de Console disponible.** Le serveur a signalé un identifiant de build différent.
- **Impossible de charger cette page.** Une ressource n'a pas pu être chargée. Vérifiez la connexion avant de supposer qu'un nouveau build est disponible.

Une route en échec laisse les éditeurs et terminaux ouverts montés. Enregistrez votre brouillon et vérifiez toute opération en cours avant de choisir **Recharger**. La protection contre les modifications non enregistrées de l'éditeur de fichiers s'applique également à un rechargement explicite. Console n'actualise pas automatiquement la page et ne répète pas une commande.

Depuis la racine des sources Omni, utilisez `pnpm exec xec build-console --out-dir` avec une nouvelle destination pour vérifier, empaqueter et estampiller un candidat. Pour publier depuis une extraction révisée, exécutez la commande suivante. Elle reconstruit le bundle et met à jour le répertoire `webapp/dist` de cette extraction.

```bash
pnpm exec xec build-console
```

Conservez l'extraction révisée précédente, le verrou et les ressources pour la récupération. Une mise à jour concernant uniquement Console ne redémarre ni le démon, ni les applications, ni les workers d'expérience. La mise à jour du code backend reste une [opération de maintenance du démon](./daemon.md#updating-a-source-runtime) distincte.

Console configure le moteur de graphiques utilisé par Prism avec les moteurs de rendu en courbes/aires et en barres, les légendes, l'interaction clavier, la barre d'outils, les exports et les annotations. Les autres consommateurs de Prism conservent leur moteur par défaut. Ajoutez les imports de graphiques supplémentaires dans le fichier `src/charts.ts` de Console lorsque vous introduisez un autre type de graphique. Les fragments MUI/Emotion préservent l'ordre d'initialisation source ; testez l'application compilée dans un navigateur après avoir modifié les règles de découpage en fragments, et ne vous fiez pas uniquement à un code de sortie réussi du bundler.

La suite de tests de non-régression du module de publication couvre le remplacement HTML interrompu, les ressources d'onglets déjà ouverts, les conflits d'URL immuables et la rétention bornée. Exécutez-la avec `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Couverture historique dans les diagnostics de nœud {#historical-coverage-in-node-diagnostics}

La lecture de la réplication sépare une file d'attente actuelle saine de la couverture antérieure à l'existence des reçus durables. Développez **Historique avant les reçus · couverture et lacunes** pour afficher chaque plage source auditée, les lignes vérifiées/attendues, les enregistrements existants et restaurés, l'heure de vérification, la précision conservée et l'historique antérieur indisponible. Cette vue s'appuie sur les mêmes preuves que `omnitron node check` ; consultez la [procédure de récupération](./cluster.md#history-before-delivery-receipts).

Lorsqu'une récupération révisée comble une lacune connue, le panneau dépliable affiche son explication, l'heure de vérification et la source de preuve distincte. L'audit initial reste disponible ; aucun avertissement non résolu n'est effacé par une lecture réussie de la file d'attente actuelle.


### Flux de journaux en direct et historique complet {#live-log-tail-and-complete-history}

La carte de l'application démarre avec un maximum de 200 entrées de journal. Avec un curseur, le suivi en direct interroge le serveur toutes les deux secondes avec une fenêtre bornée allant jusqu'à 50 événements correspondants par interrogation et conserve jusqu'à 2 000 lignes dans le navigateur. Une fenêtre pleine est explicitement signalée : un pic de trafic peut dépasser ce que le suivi en direct affiche. Utilisez une plage temporelle historique et la pagination pour consulter l'ensemble complet des enregistrements conservés en base de données, y compris les événements arrivés tardivement avec des horodatages source antérieurs. Les indicateurs de capture/journal et d'acquittement de la base de données décrivent le stockage durable indépendamment de cet affichage borné. Un indicateur d'ingestion sain ne signifie pas que toutes les lignes stockées sont actuellement affichées à l'écran.


### Versions et déploiements actuels {#releases-and-current-deployments}

La vue **État du déploiement** dans les pages Versions et détails de pile combine l'inventaire existant du projet avec l'historique des déploiements. Elle affiche le nombre réel d'applications en cours d'exécution par rapport aux applications configurées pour chaque pile ainsi que l'accessibilité des nœuds. Le dernier déploiement enregistré est daté et lié séparément. Le nombre d'artefacts stockés sur le contrôleur utilise le filtre de projet sélectionné. La construction d'un artefact ne démarre pas une pile.

**Historique : test** est une étiquette historique neutre. **Git : aucune branche distante** décrit une observation du contrôle de source au moment de la compilation, et non un déploiement local. Les processus qui n'attestent pas leur version actuelle affichent **Version actuelle non signalée**. Les lectures en échec et les nœuds injoignables restent à l'état inconnu. Les actualisations d'inventaire réutilisent le magasin d'espace de travail partagé ; le changement de projet ignore les réponses tardives provenant de l'ancien espace de travail.

Les reçus de lancement vérifiés apparaissent séparément de l'historique des déploiements, avec une couverture par nœud et les raisons concrètes des preuves manquantes ou contradictoires. **Inspecter les fichiers installés** lance une comparaison explicite en lecture seule avec les archives conservées. L'action affiche sa progression et conserve son résultat horodaté séparément de l'identité de lancement : des fichiers installés modifiés, des versions de base ambiguës et des backends de nœud non pris en charge ne deviennent pas une version en cours d'exécution vérifiée. Les points d'entrée correspondants sont libellés comme des vérifications partielles, et non comme une intégrité complète de l'installation.

`omnitron release status <project>` utilise le même modèle de lecture ; ajoutez `--inspect-installed` pour effectuer la même comparaison disque à la demande. Consultez [Versions et vérification](./releases.md#understand-what-is-built-and-what-is-running) pour connaître les limites des preuves, le format JSON et les codes de sortie.

## Voir aussi {#see-also}

- [CLI](./cli.md) — la même surface opérateur depuis le terminal
- [Référence des services](./services-reference.md) — chaque RPC consommé par
  l'application web
- [Architecture](./architecture.md) — où se situe l'application web
- [Prism](../frontend/prism/index.md) — fournit le client RPC
  `@omnitron-dev/prism/netron` utilisé par l'application web, ainsi que
  certains composants d'interface utilisateur (la majeure partie de l'interface repose sur MUI)
- [netron-browser](../frontend/netron/browser.md) — le transport RPC navigateur
  sous-jacent sur lequel s'appuie le client netron de Prism
