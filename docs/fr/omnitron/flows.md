---
id: "fr/omnitron/flows"
slug: "/fr/docs/omnitron/flows"
title: "Flux d'événements"
description: "Observez un hôte, modélisez des décisions et distribuez une notification, une tâche de maintenance examinée ou du travail pour un membre Studio."
locale: "fr"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# Flux d'événements {#event-flows}

Un flux transforme une observation en une décision sur le contrôleur qui possède l'espace de travail. Un administrateur peut le dessiner dans **Flux**. Un responsable Studio peut proposer le même graphe dans une salle d'équipe. Les deux s'ouvrent dans le même éditeur, avec le même catalogue de composants, le même validateur et le même aperçu sur événement d'exemple.

:::info{title="Aperçu interactif"}
Testez le moniteur de disque ci-dessous avec un événement d'exemple avant d'activer un flux sur un hôte.
:::

Le point d'entrée public `@omnitron-dev/omnitron/flows` expose les types de graphes, la validation, le registre et l'évaluateur d'aperçu utilisés par l'éditeur. Un aperçu calcule les nœuds visités et les effets proposés. L'activation autorise le contrôleur à les distribuer. [Index de l'API](../reference/api-index.mdx)

## Créer un moniteur d'espace disque {#disk-space}

Commencez avec le modèle d'espace disque. Choisissez un volume sur le contrôleur, définissez l'intervalle et saisissez un seuil bas ainsi qu'un seuil de rétablissement plus élevé. Les sorties par défaut enregistrent une notification locale lorsque l'espace devient insuffisant et une autre lors du rétablissement.

L'exemple enregistré ci-dessous passe à l'état bas en dessous de 10 Gio et se rétablit à 12 Gio. Parcourez les observations pour voir à quel moment une action est déclenchée. Les échantillons ont été évalués par le moteur de flux d'Omnitron.

<DiskFlowTrace hydrate="visible" locale="fr" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Choisissez la source, saisissez un événement d'exemple et inspectez les connexions mises en surbrillance. L'aperçu répertorie les données et les effets qui atteindraient chaque destination. Enregistrez le brouillon, vérifiez l'espace de travail cible et activez sa révision examinée. Le contrôleur enregistre les observations et les distributions suivantes dans son historique local. Un opérateur de projet peut prévisualiser une proposition d'équipe et utiliser **Soumettre pour examen par un administrateur** afin de partager sa définition avec les administrateurs de ce contrôleur. Le projet et la pile déterminent l'endroit où le brouillon apparaît et les actions qu'il peut cibler. L'opérateur reçoit un accusé de réception pour cette révision. La salle privée, les conversations avec les fournisseurs et les connecteurs restent avec l'équipe. Un administrateur ouvre le brouillon soumis dans l'espace de travail cible et l'examine avant activation.

## Choisir une action {#actions}

| Composant | Résultat |
| --- | --- |
| Notification locale | Enregistre une notification visible par l'opérateur dans l'espace de travail du flux. |
| Attribuer une tâche Studio | Envoie l'attribution configurée à l'équipe et au membre désignés. La distribution identifie le tour qui en résulte. |
| Demander un examen de pipeline | Prépare la révision de pipeline sélectionnée afin qu'un administrateur l'inspecte. |
| Exécuter le pipeline de publication approuvé | Démarre le pipeline de maintenance de projet épinglé à l'aide d'étapes de publication locales bornées. Les relevés disque et les messages entrants ne deviennent jamais des paramètres de commande. |

Pour automatiser le nettoyage, publiez et qualifiez d'abord une tâche de maintenance de projet qui sait quelles données elle possède. Liez son pipeline de publication local et sa révision à la branche basse. Un second signal durant le même intervalle d'espace insuffisant maintient l'incident ouvert. Le nettoyage suivant redevient éligible après un rétablissement suivi d'une nouvelle baisse. Un administrateur peut mettre le flux en pause et inspecter chaque distribution individuellement. [Exécution et reprise de pipeline](./automation.md)

## Connecter une source d'événements {#sources}

Une source manuelle accepte une entrée de test. Une source d'événements entrants sélectionne un type d'événement. Les clients Netron authentifiés soumettent un événement à une activation particulière, et le contrôleur peut observer en direct les événements du cycle de vie des piles dans son espace de travail. Un contrôleur hors ligne manque les diffusions locales. La contre-pression avant admission est signalée par le contrôleur. La source disque lit les octets disponibles du système de fichiers sous le compte système du contrôleur.

Un événement identifie son nœud source, son type et ses valeurs nommées. Utilisez **Sélectionner les champs** pour limiter les données qui atteignent une sortie. Les branches peuvent agir indépendamment. Le contrôleur valide conjointement l'événement traité, la condition et les identifiants de distribution. Répéter le même événement soumis renvoie l'accusé de réception d'origine. Modifier son contenu sous la même identité lève un conflit.

## Surveiller un maillage depuis un seul contrôleur {#mesh}

Choisissez **Nœud inscrit** comme source disque. Sélectionnez le nœud dans le registre de flotte ainsi que le point de montage exact signalé par son démon. La révision lie l'identifiant du nœud, le point de terminaison de gestion et la clé d'hôte SSH approuvée. Un relevé récent et authentifié transmet l'identifiant du nœud, le point de montage et les octets disponibles dans le graphe. Le contrôleur qui a activé le flux possède ses seuils, ses notifications et ses accusés de distribution.

Un pair déconnecté, un point de montage manquant ou une clé d'hôte modifiée apparaît comme une erreur de source. L'état de seuil précédent reste en place jusqu'à l'arrivée d'un échantillon valide. Remplacer l'inscription ou modifier son identité de confiance nécessite un nouvel examen. Plusieurs flux sur le même contrôleur partagent un instantané de pair lors d'une passe d'échantillonnage. Sur les pairs Linux, `mesh.disk@1` mesure `/` via `OmnitronInfra.inspectHostServices` épinglé (en vérifiant `/etc/os-release` ancré sur le point de montage `/`) et lit les montages non-racine via l'appel léger `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })`.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Ouvrez **Événements récents** sur un flux enregistré pour voir **Échantillonnage interrompu** et **Échantillonnage repris**. La première observation en échec ouvre une lacune. Les échecs répétés maintiennent cette lacune ouverte. Lorsqu'un contrôleur redémarre après avoir manqué un intervalle, l'historique identifie également l'échéance manquée. La mesure valide suivante pilote la décision. Les valeurs historiques à l'intérieur d'une lacune sont inconnues.

Placez un moniteur de disque et son pipeline de nettoyage qualifié sur le contrôleur propre au volume lorsque le nettoyage doit se poursuivre malgré une partition réseau. Pour une supervision centralisée, sélectionnez le pair inscrit comme source et conservez les notifications sur le contrôleur de l'opérateur. Le déploiement sur la flotte et la reprise disposent de leurs propres accusés de réception spécifiques à chaque cible. Chaque salle Studio et chaque journal de flux possède un unique contrôleur propriétaire. [Architecture des nœuds et de la flotte](./architecture.md)

Pour permettre à un second contrôleur de posséder un flux de notification manuel, envoyez-lui un brouillon inactif pour examen local. L'administrateur de destination choisit de l'activer ou non. [Envoyer un flux à un autre contrôleur](./studio.md#peer-flow-review)

## Étendre un contrôleur {#components}

Chaque composant déclare sa version, ses champs et ses ports de sortie. Les développeurs peuvent installer un pack de composants JSON borné dans `$OMNITRON_HOME/flow-components.json` (détenu par le compte démon sans droits d'écriture pour le groupe ni pour les autres utilisateurs ; jusqu'à `64` composants) et le charger au démarrage du contrôleur :

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

Composez les transformations de champs intégrées et une décision finale facultative. Le composant résultant apparaît dans l'éditeur humain et dans le catalogue MCP du responsable. Son empreinte contribue à la révision examinée du flux.

Par exemple, le composant **Réserve disque** ci-dessus sélectionne `freeBytes` et applique un seuil avec des valeurs plancher et de rétablissement définies par l'opérateur. Il expose les mêmes ports **bas** et **rétabli** dans chaque projet. Un pack mal formé produit un diagnostic tandis que les composants intégrés restent disponibles. Le registre versionné est également accessible aux hôtes personnalisés via `@omnitron-dev/omnitron/flows`.

Via RPC, `OmnitronFlows` expose `submitProposal({ project, threadId, proposalId })` pour transmettre les propositions Studio aux administrateurs de projet, `list` paginé par curseur, et `markNotificationsRead` (avec `inboxFor` sur `notifications`) pour synchroniser les accusés de lecture par utilisateur aux côtés de `OmnitronAlerts`. Lors du retour arrière d'un contrôleur vers une version scellée plus ancienne, assurez-vous d'abord que les transferts de flux actifs et les enregistrements de journal plus récents sont compatibles avec l'environnement d'exécution cible. [Travailler avec une équipe Studio](./studio.md#team-room)

## API programmatique des flux — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Validez, compilez et prévisualisez des flux hors ligne sans démarrer de démon à l'aide de `@omnitron-dev/omnitron/flows` (les graphes prennent en charge jusqu'à `maxFlowNodes` = `64` nœuds acycliques et `128` arêtes) :

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Export | Rôle |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Construit le moniteur de disque standard à quatre nœuds (`host.disk@1` → `logic.threshold@1` → deux branches `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Valide la structure, la limite de nœuds (`maxFlowNodes = 64`), l'acyclicité et les schémas de champs par composant |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compile un index d'adjacence une seule fois ou exécute un aperçu ponctuel renvoyant `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Valide les bornes d'identité et de données scalaires d'un événement (32 clés max., 16 Kio) et vérifie les types d'événements réservés du démon (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Enregistrent des composants versionnés personnalisés (`name@version`) et inspectent les descripteurs de nœuds disponibles (`FlowNodeDescriptor`) |
