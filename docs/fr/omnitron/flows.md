---
id: "fr/omnitron/flows"
slug: "/fr/docs/omnitron/flows"
title: "Flux d'événements"
description: "Observez un hôte, modélisez des décisions et distribuez une notification, une tâche de maintenance examinée ou du travail pour un membre de Studio."
locale: "fr"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Flux d'événements {#event-flows}

Un flux transforme une observation en une décision sur le contrôleur propriétaire de l'espace de travail. Un administrateur peut le dessiner dans **Flux**. Un responsable Studio peut proposer le même graphe dans une salle d'équipe. Les deux s'ouvrent dans le même éditeur, avec le même catalogue de composants, le même validateur et le même aperçu sur un événement exemple.

:::info{title="Disponibilité"}
Omnitron 0.4.15 intègre l'éditeur et le runtime du contrôleur. Testez le moniteur de disque ci-dessous avec un événement exemple avant de l'activer sur un hôte.
:::

Le point d'entrée public `@omnitron-dev/omnitron/flows` expose les types de graphes, la validation, le registre et l'évaluateur d'aperçu utilisés par l'éditeur. Un aperçu calcule les nœuds parcourus et les effets proposés. L'activation autorise le contrôleur à les distribuer. [Index de l'API](../reference/api-index.mdx)

## Créer un moniteur d'espace disque {#disk-space}

Commencez avec le modèle d'espace disque. Choisissez un volume sur le contrôleur, définissez l'intervalle, puis saisissez un seuil bas et un seuil de rétablissement plus élevé. Les sorties par défaut enregistrent une notification locale lorsque l'espace devient faible et une autre lors du rétablissement.

L'exemple enregistré ci-dessous passe à l'état bas sous 10 Gio et se rétablit à 12 Gio. Parcourez les observations pour voir à quel moment une action doit être déclenchée. Les échantillons ont été évalués par le moteur de flux d'Omnitron.

<DiskFlowTrace hydrate="visible" locale="fr" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Choisissez la source, saisissez un événement exemple et inspectez les connexions mises en surbrillance. L'aperçu répertorie les données et les effets qui atteindraient chaque destination. Enregistrez le brouillon, vérifiez l'espace de travail cible et activez sa révision examinée. Le contrôleur enregistre les observations et les distributions suivantes dans son historique local. Un opérateur de projet peut prévisualiser une proposition d'équipe et utiliser **Soumettre pour examen par l'administrateur** afin d'en partager la définition avec les administrateurs de ce contrôleur. Le projet et la pile déterminent où le brouillon apparaît et quelles actions il peut cibler. L'opérateur reçoit un reçu pour cette révision. La salle privée, les conversations avec les fournisseurs et les connecteurs restent au sein de l'équipe. Un administrateur ouvre le brouillon soumis dans l'espace de travail cible et l'examine avant de l'activer.

## Choisir une action {#actions}

| Composant | Résultat |
| --- | --- |
| Notification locale | Enregistre une notification visible par l'opérateur dans l'espace de travail du flux. |
| Assigner une tâche Studio | Envoie l'assignation configurée à l'équipe et au membre spécifiés. La distribution identifie le tour qui en résulte. |
| Demander l'examen d'un pipeline | Prépare la révision de pipeline sélectionnée pour qu'un administrateur puisse l'inspecter. |
| Exécuter un pipeline de publication approuvé | Démarre le pipeline de maintenance de projet épinglé à l'aide d'étapes de publication locales bornées. Les relevés disque et les messages entrants ne deviennent jamais des paramètres de commande. |

Pour automatiser le nettoyage, publiez et qualifiez d'abord une tâche de maintenance de projet qui sait quelles données lui appartiennent. Liez son pipeline de publication local et sa révision à la branche basse. Un second signal pendant le même intervalle d'espace faible maintient l'incident ouvert. Le nettoyage suivant redevient éligible après un rétablissement suivi d'une nouvelle baisse. Un administrateur peut mettre le flux en pause et inspecter chaque distribution individuellement. [Exécution et reprise de pipeline](./automation.md)

## Connecter une source d'événements {#sources}

Une source manuelle accepte une entrée de test. Une source d'événements entrants sélectionne un type d'événement. Les clients Netron authentifiés soumettent un événement à une activation donnée, et le contrôleur peut observer en direct les événements du cycle de vie des piles dans son espace de travail. Un contrôleur hors ligne manque les diffusions locales. La contre-pression avant admission est signalée par le contrôleur. La source disque lit les octets disponibles du système de fichiers sous le compte système du contrôleur.

Un événement identifie son nœud source, son type et des valeurs nommées. Utilisez **Sélectionner les champs** pour limiter les données qui atteignent une sortie. Les branches peuvent agir indépendamment. Le contrôleur valide ensemble l'événement traité, la condition et les identifiants de distribution. Soumettre à nouveau le même événement renvoie le reçu d'origine. Modifier son contenu sous la même identité déclenche un conflit.

## Surveiller un maillage depuis un seul contrôleur {#mesh}

Choisissez **Nœud enrôlé** comme source disque. Sélectionnez le nœud dans le registre de la flotte ainsi que le point de montage exact signalé par son démon. La révision associe l'identifiant du nœud, le point de terminaison de gestion et la clé d'hôte SSH approuvée. Une lecture récente et authentifiée injecte l'identifiant du nœud, le point de montage et les octets disponibles dans le graphe. Le contrôleur qui a activé le flux détient ses seuils, ses notifications et ses reçus de distribution.

Un pair déconnecté, un montage manquant ou une clé d'hôte modifiée apparaît comme une erreur de source. L'état de seuil précédent reste en vigueur jusqu'à l'arrivée d'un échantillon valide. Le remplacement de l'enregistrement ou la modification de son identité de confiance nécessite un nouvel examen. Plusieurs flux sur le même contrôleur partagent un instantané de pair lors d'une passe d'échantillonnage.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Ouvrez **Événements récents** sur un flux enregistré pour voir **Échantillonnage interrompu** et **Échantillonnage repris**. La première observation échouée ouvre une lacune. Des échecs répétés maintiennent cette lacune ouverte. Lorsqu'un contrôleur redémarre après avoir sauté un intervalle, l'historique identifie également l'échéance manquée. La mesure valide suivante pilote la décision. Les valeurs historiques à l'intérieur d'une lacune sont inconnues.

Placez un moniteur de disque et son pipeline de nettoyage qualifié sur le contrôleur propre au volume lorsque le nettoyage doit se poursuivre malgré une partition réseau. Pour une supervision centralisée, sélectionnez le pair enrôlé comme source et conservez les notifications sur le contrôleur de l'opérateur. Le déploiement sur la flotte et la reprise disposent de leurs propres reçus spécifiques à la cible. Chaque salle Studio et chaque journal de flux a un seul contrôleur propriétaire. [Architecture des nœuds et de la flotte](./architecture.md)

Pour laisser un second contrôleur prendre en charge un flux de notification manuelle, envoyez-lui un brouillon inactif pour examen local. L'administrateur de destination choisit de l'activer ou non. [Envoyer un flux à un autre contrôleur](./studio.md#peer-flow-review)

## Étendre un contrôleur {#components}

Chaque composant déclare sa version, ses champs et ses ports de sortie. Les développeurs peuvent installer un pack de composants JSON borné à l'emplacement `$OMNITRON_HOME/flow-components.json` et le charger au démarrage du contrôleur. Composez les transformations de champs intégrées et une décision finale facultative. Le composant obtenu apparaît dans l'éditeur humain et dans le catalogue MCP du responsable. Son empreinte contribue à la révision de flux examinée.

Par exemple, un composant **Réserve disque** peut sélectionner `freeBytes` et appliquer un seuil avec des valeurs plancher et de rétablissement définies par l'opérateur. Il expose les mêmes ports **bas** et **rétabli** dans chaque projet. Un pack mal formé génère un diagnostic tandis que les composants intégrés restent disponibles. Le registre versionné est également accessible aux hôtes personnalisés via `@omnitron-dev/omnitron/flows`. [Travailler avec une équipe Studio](./studio.md#team-room)
