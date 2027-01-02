---
sidebar_position: 1
id: "fr/titan/tracing"
slug: "/fr/docs/titan/tracing"
title: "Traçage"
description: "Propagation de contexte de trace compatible W3C, sans aucune dépendance."
locale: "fr"
canonicalId: "titan/tracing"
canonicalSha256: "ac8177a7643971ff"
---

# Traçage {#tracing}

Titan intègre une couche de traçage minimale qui transporte un contexte
compatible avec le standard W3C `traceparent` à travers les portées asynchrones
via `AsyncLocalStorage`. Aucun SDK OpenTelemetry n'est requis.

Il s'agit de la base. Pour une observabilité complète (spans exportés vers un
collecteur, exemplars, échantillonnage), ajoutez par-dessus le module
[`titan-telemetry-relay`](./modules/telemetry-relay) ou votre propre intégration
OTel.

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

Le champ s'appelle `flags` (et non `traceFlags`), et il n'y a **pas** de champ
`traceState` — le type ne contient que la partie identifiante du contexte de
trace W3C. Il est immuable ; produisez des contextes enfants avec
`startSpan()` plutôt que de le modifier.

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

Retourne `undefined` si aucune trace n'est active dans la portée asynchrone
courante.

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

`withTrace(ctx, fn)` installe `ctx` pendant toute la durée d'exécution de `fn`
(synchrone ou asynchrone) via `AsyncLocalStorage`, puis restaure le contexte
précédent. `makeTraceContext` est un utilitaire pratique pour construire un
littéral de contexte avec `flags` défini par défaut sur `SAMPLED`.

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

`startSpan(parent?)` retourne un nouveau `TraceContext` : le même `traceId`, un
nouveau `spanId` et `parentSpanId` défini sur le span hérité. S'il n'existe aucun
parent (ni aucune trace courante), il crée une nouvelle trace racine. Il n'y a
**aucun** cycle de vie de span, attribut ou méthode `end()` ici — ce module
gère uniquement la propagation. La mesure temporelle, les attributs et l'export
des spans relèvent d'une couche de télémétrie (le module relais ou un collecteur
OTel) placée au-dessus.

## En-tête W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

Dans `v0.4.48`, `@omnitron-dev/titan/tracing` est une primitive de propagation
autonome — Netron n'extrait ni n'injecte **pas** automatiquement les en-têtes
`traceparent` à travers les appels RPC. Branchez
`extractTraceparent(req.headers)` + `withTrace` dans votre middleware HTTP et
attachez `formatTraceparent(currentTrace())` aux appels sortants lorsque vous
propagez des traces entre processus.

## Propagation manuelle {#manual-propagation}

`AsyncLocalStorage` ne se propage pas à travers les worker threads, les limites
de files d'attente ou certaines implémentations de pools de Promise. Capturez
et restaurez le contexte manuellement :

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

## Pratiques à éviter {#anti-patterns}

- **Lire manuellement le contexte de trace dans la logique métier.** Cela va à
  l'encontre du principe même de l'outil. Branchez `extractTraceparent` /
  `withTrace` une seule fois à la frontière entrante et
  `formatTraceparent(currentTrace())` dans votre wrapper de transport sortant
  afin que les méthodes métier restent agnostiques vis-à-vis du traçage.
- **Inclure les identifiants de trace dans les charges utiles d'erreur.** Les
  erreurs ont leur propre structure. La corrélation des traces s'effectue dans
  l'agrégateur de journaux via `traceId`, et non en transmettant l'identifiant
  dans l'erreur.
- **Omettre `withTrace` aux frontières asynchrones.** Un contexte de trace qui
  ne se propage pas à travers un worker thread laisse le travail en aval sans
  corrélation. Capturez-le et restaurez-le.

→ Retour à la [Présentation de Titan](./overview.md).
