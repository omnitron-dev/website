---
sidebar_position: 1
id: "fr/titan/tracing"
slug: "/fr/docs/titan/tracing"
title: "Traçage"
description: "Propagation du contexte de trace compatible W3C, sans aucune dépendance."
locale: "fr"
canonicalId: "titan/tracing"
canonicalSha256: "75c40e3c1c6758ac"
---

# Traçage {#tracing}

Titan intègre une couche de traçage minimale qui transporte un contexte compatible `traceparent` du W3C à travers les portées asynchrones via `AsyncLocalStorage`. Aucun SDK OpenTelemetry n'est requis.

Il s'agit de la base. Pour une observabilité complète (spans exportés vers un collecteur, exemplaires, échantillonnage), ajoutez par-dessus [`titan-telemetry-relay`](./modules/telemetry-relay) ou votre propre intégration OTel.

## Surface publique {#public-surface}

```typescript
import {
  // From '@omnitron-dev/titan' main entry (re-exports a subset):
  createSpanId,
  createTraceId,
  currentTrace,
  extractTraceparent,
  formatTraceparent,
  parseTraceparent,
  startSpan,
  withTrace,
  type TraceContext,
} from '@omnitron-dev/titan';

// From '@omnitron-dev/titan/tracing' (the full surface):
import {
  INVALID_SPAN_ID,
  INVALID_TRACE_ID,
  TRACE_FLAGS,
  makeTraceContext,
} from '@omnitron-dev/titan/tracing';
```

## `TraceContext` {#tracecontext}

```typescript
interface TraceContext {
  readonly traceId:       string;   // 32 hex chars (16 bytes)
  readonly spanId:        string;   // 16 hex chars (8 bytes)
  readonly parentSpanId?: string;   // undefined for a root span
  readonly flags:         number;   // W3C trace-flags byte; bit 0 = sampled
}
```

Le champ s'appelle `flags` (et non `traceFlags`), et il n'y a **aucun** champ `traceState` — le type ne fournit que la partie identifiant du contexte de trace W3C. Il est immuable ; créez des contextes enfants avec `startSpan()` plutôt que de le modifier.

Constantes :

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Lire le contexte actif {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Retourne `undefined` si aucune trace n'est active dans la portée asynchrone courante.

## Établir un contexte {#establishing-a-context}

```typescript
import { makeTraceContext, withTrace, TRACE_FLAGS } from '@omnitron-dev/titan/tracing';

await withTrace(
  makeTraceContext({ traceId, spanId, flags: TRACE_FLAGS.SAMPLED }),
  async () => {
    await this.doWork();    // currentTrace() returns the bound context inside this scope
  }
);
```

`withTrace(ctx, fn)` installe `ctx` pendant toute la durée de `fn` (synchrone ou asynchrone) via `AsyncLocalStorage`, puis restaure le contexte précédent. `makeTraceContext` est une fonction utilitaire permettant de construire un littéral de contexte avec `flags` initialisé par défaut à `SAMPLED`.

## Démarrer un span {#starting-a-span}

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a NEW TraceContext (a child of the
// current trace, or of `parent` if given). It does not take a name
// or attributes, and does not return an `end()` callback.
const span = startSpan();

await withTrace(span, async () => {
  await db.query('SELECT 1');
});
```

`startSpan(parent?)` retourne un nouveau `TraceContext` : même `traceId`, un nouvel identifiant `spanId` et `parentSpanId` défini sur le span hérité. S'il n'existe aucun parent (ni aucune trace courante), elle génère une nouvelle trace racine. Il n'y a **ni** cycle de vie de span, ni attributs, ni `end()` ici — ce module gère uniquement la propagation. La mesure du temps, les attributs et l'exportation des spans relèvent d'une couche de télémétrie supérieure (le module relay ou un collecteur OTel).

## En-tête W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Parse incoming header
const trace = extractTraceparent('00-T-S-01');     // returns TraceContext
// or:
const trace = parseTraceparent('00-T-S-01');

// Serialise for outgoing
const header = formatTraceparent(trace);            // '00-T-S-01'
```

Netron utilise ces fonctions utilitaires en interne pour propager le contexte de trace à travers les appels RPC.

## Propagation manuelle {#manual-propagation}

`AsyncLocalStorage` ne se propage pas à travers les worker threads, les frontières de files d'attente ou certaines implémentations de pools de promesses. Capturez et restaurez le contexte manuellement :

```typescript
const captured = currentTrace();
worker.postMessage({ work, trace: captured });

// On the worker side:
worker.on('message', async ({ work, trace }) => {
  await withTrace(trace, async () => {
    await processWork(work);
  });
});
```

## Anti-modèles {#anti-patterns}

- **Lire manuellement le contexte de trace dans la logique métier.**
  Cela va à l'encontre du principe même du module. Faites confiance à la propagation du framework ; laissez le contexte de trace s'attacher automatiquement aux journaux et aux appels en aval.
- **Inclure les identifiants de trace dans les charges utiles d'erreur.** Les erreurs possèdent leur propre structure. La corrélation des traces s'effectue dans l'agrégateur de journaux via `traceId`, et non en transmettant l'identifiant dans l'erreur.
- **Omettre `withTrace` au passage des frontières asynchrones.** Un contexte de trace qui ne se propage pas à travers un worker thread laisse le travail en aval non corrélé. Pensez à capturer et restaurer le contexte.

→ Retour à la [présentation de Titan](./overview.md).
