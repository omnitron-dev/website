---
sidebar_position: 3
id: "fr/titan/logging/processors"
slug: "/fr/docs/titan/logging/processors"
title: "Processeurs de logs"
description: "Le pipeline ILogProcessor (transformation / suppression, hérité par les loggers enfants) et son articulation avec l'option native redact de Pino."
locale: "fr"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Processeurs de logs {#log-processors}

Lisez ceci en premier : **les processeurs forment un pipeline fonctionnel exécuté sur le chemin critique.**
Chaque `ILogProcessor` enregistré s'exécute sur chaque ligne de log — via le hook `logMethod` de Pino, qui est hérité par le logger racine **et** par tous les loggers enfants. Chaque processeur soit **transforme** l'enregistrement (en retournant l'objet modifié), soit **supprime** complètement le log (en retournant `null`/`undefined`). Le masquage dispose de deux mécanismes opérationnels : l'option native `redact` de Pino (recommandée pour un masquage simple par chemin) et un `RedactionProcessor` (pour une logique arbitraire de transformation ou de suppression).

## Comment s'exécute le pipeline {#how-the-pipeline-runs}

`LoggerService` installe le pipeline en tant que hook `logMethod` de Pino lorsqu'il construit le logger racine (le hook `logMethod` dans `LoggerService.initialize`, `packages/titan/src/modules/logger/logger.service.ts`). Comme le hook réside sur le logger racine, **chaque logger enfant en hérite** — les processeurs s'appliquent partout, et pas uniquement à la racine.

Pour chaque appel de log, le service construit l'enregistrement que voient les processeurs, exécute chaque processeur dans l'ordre, puis supprime le log ou transmet les champs (éventuellement transformés) à Pino (`LoggerService.runProcessors`). La structure de l'enregistrement est la suivante :

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

Après le pipeline, `level`/`time`/`msg` sont retirés avant l'appel car ils sont **gérés par Pino** — Pino réémet ses propres valeurs (dans `runProcessors`). Une `Error` de premier niveau est conservée sous forme d'objet d'origine afin que le sérialiseur d'erreurs natif de Pino continue de s'appliquer (également dans `runProcessors`).

**Chemin rapide.** Lorsqu'aucun processeur n'est enregistré, le hook se résume à une simple vérification de longueur et à un passage direct (le retour anticipé `processors.length === 0` dans le hook), de sorte que le cas courant conserve le surcoût natif de Pino — sans coût supplémentaire.

**Enregistrement dynamique.** La liste des processeurs est lue **par référence à chaque log**, donc un appel à `LoggerService.addProcessor()` après l'initialisation prend effet dès la ligne de log suivante (`LoggerService.addProcessor`, la liste étant consommée dans `runProcessors`). Vous pouvez également enregistrer des processeurs au démarrage via `LoggerModule.forRoot({ processors })`.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## L'interface `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Un processeur se compose d'une unique méthode `process(log)` qui retourne un objet de log transformé, ou `null`/`undefined` pour supprimer l'enregistrement (l'interface `ILogProcessor` dans `logger.types.ts`). Les processeurs s'exécutent dans l'ordre d'enregistrement ; le premier qui retourne `null`/`undefined` court-circuite les suivants et n'émet rien (`runProcessors`).

## Masquage {#redaction}

Le masquage dispose de deux mécanismes opérationnels — choisissez selon vos besoins :

- **L'option `redact` (recommandée pour un masquage simple par chemin).** Le mécanisme de masquage propre à Pino, configuré dans les options du module, s'exécute au sein de la sérialisation de Pino sur le chemin critique. Il est optimisé pour Pino et prend en charge les jokers `*` ainsi que la notation entre crochets. Voir ci-dessous.
- **Un processeur (pour une logique arbitraire de transformation ou de suppression).** Utilisez le pipeline `ILogProcessor` lorsque vous avez besoin d'un masquage conditionnel, d'une logique inter-champs, de valeurs calculées ou d'une suppression. Le `RedactionProcessor` fourni (ci-dessous) couvre le cas simple.

### `redact` (natif à Pino) {#redact-pino-native}

Définissez l'option de module `redact`. `LoggerService` la transmet directement à Pino lors de la construction du logger racine (`redact` dans `LoggerService.initialize`) :

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Il s'agit du masquage natif de Pino, donc :

- Il utilise la **syntaxe de chemins de Pino**, y compris les jokers `*` et la notation entre crochets (`headers["x-api-key"]`).
- Les valeurs correspondantes sont remplacées par `[Redacted]` par défaut. Dans `ILoggerModuleOptions`, `redact` est typé en tant que `string[]` — utilisez un `ILogProcessor` personnalisé si vous avez besoin d'un masquage personnalisé ou d'une suppression de clé (passer la forme objet `{ paths, censor, remove }` de Pino nécessite une assertion de type explicite).
- Il s'exécute au sein de la sérialisation de Pino, directement sur le chemin critique, pour chaque ligne de log — y compris les loggers enfants.

Vous pouvez également fournir la liste via `ConfigService` sous la clé `logger.redact`, que `LoggerService` lit au démarrage (dans `LoggerService.getConfiguration`). **Définissez la liste par application** — Titan ne masque rien par défaut (`redact: config.redact || []` dans `LoggerService.initialize`), car ce qui est considéré comme sensible dépend de chaque projet.

> **Le masquage est une défense en profondeur, pas un contrôle principal.** Il intercepte un champ qui aurait échappé à votre vigilance ; ce n'est pas une autorisation à journaliser des secrets. Ne placez pas d'identifiants dans un appel de log dès le départ.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` est exporté et implémente `ILogProcessor`. Son constructeur accepte un paramètre **positionnel** `string[]` de chemins séparés par des points (et non un objet d'options), et `process()` parcourt chaque chemin et remplace la feuille correspondante par la chaîne littérale `'[REDACTED]'`. Les chemins sont uniquement des segments littéraux séparés par des points — **aucune prise en charge du joker `*`** dans cette classe (source : `RedactionProcessor` dans `logger.module.ts`) :

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Enregistré via `forRoot({ processors })`, il masque **effectivement** vos logs — il s'exécute sur le chemin critique comme n'importe quel processeur. Préférez l'option `redact` de Pino pour un masquage simple par chemin (elle est optimisée pour Pino et prend en charge les jokers ainsi que les chaînes de remplacement personnalisées) ; tournez-vous vers le processeur lorsque vous avez besoin de la puissance supplémentaire du pipeline (logique conditionnelle, suppression).

## Autres mécanismes de mise en forme {#other-shaping-mechanisms}

- **Pour enrichir** chaque ligne avec des champs statiques, vous pouvez également utiliser `base` (`forRoot({ base: { region, version } })`) ou `setContext(...)`, qui alimentent tous deux les liaisons (bindings) de Pino — avec moins de cérémonial qu'un processeur lorsque le champ est constant.
- **Pour ajouter un contexte par requête** (identifiant de trace, identifiant utilisateur), liez un **logger enfant** — voir [Loggers enfants](./child-loggers.md). C'est l'approche idiomatique pour attacher des champs propres à une portée.
- **Pour filtrer par niveau**, définissez le niveau (`forRoot({ level })` ou `setLevel`) ; Pino écarte les enregistrements inférieurs au seuil avant la sérialisation — ce qui est moins coûteux qu'un processeur de suppression pour un simple filtrage par niveau.

## Sortie formatée {#pretty-output}

La sortie lisible par un humain en développement relève de Pino, et non d'un processeur. Consultez [Vue d'ensemble de la journalisation](./overview.md) pour la gestion du formatage lisible (via pino-pretty) par le module et la façon dont le choix entre JSON et sortie formatée est effectué.

## Anti-patrons {#anti-patterns}

- **Un processeur de suppression là où un seuil de niveau suffirait.** Pour supprimer tout un niveau, définissez `level` — Pino écarte les enregistrements en dessous du seuil avant la sérialisation, ce qui est plus économique que d'exécuter un processeur retournant `null`.
- **Un traitement lourd dans `process()`.** Il s'exécute sur chaque ligne de log (après le filtre de niveau). Gardez-le léger ; déléguez les opérations coûteuses d'envoi à un [transport](./transports.md), qui s'exécute hors du chemin critique.
- **Le masquage comme unique protection de confidentialité.** C'est une défense en profondeur. Ne journalisez pas de secrets dès le départ.
- **Un processeur pour un champ constant.** Une valeur statique a sa place dans `base` ou `setContext` ; une valeur propre à une portée appartient à un logger enfant, pas à une transformation globale.
