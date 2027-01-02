---
sidebar_position: 1
id: "fr/titan/tracing"
slug: "/fr/docs/titan/tracing"
title: "Traçage"
description: "Propagation de contexte de trace compatible W3C, sans aucune dépendance."
locale: "fr"
canonicalId: "titan/tracing"
canonicalSha256: "936331cb8f91b894"
---

# Traçage {#tracing}

Titan intègre une couche de traçage minimale qui transporte un contexte compatible `traceparent` du W3C à travers les portées asynchrones via `AsyncLocalStorage`.
Aucun SDK OpenTelemetry n'est requis.

Il s'agit de la base. Pour un traçage distribué complet (spans exportés vers un collecteur, attributs de span, exemplars, échantillonnage), ajoutez un SDK et un exportateur OpenTelemetry par-dessus (notez que [`titan-telemetry-relay`](./modules/telemetry-relay) relaie les journaux, les métriques, les événements, l'état de santé et les alertes plutôt que les spans de trace).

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

Le champ est `flags` (et non `traceFlags`), et il n'y a **aucun** champ `traceState` — le type ne fournit que la partie identifiant du contexte de trace W3C. Il est immuable ; créez des enfants avec `startSpan()` plutôt que de le modifier.

Constantes :

```typescript
INVALID_TRACE_ID     // '00000000000000000000000000000000'
INVALID_SPAN_ID      // '0000000000000000'
TRACE_FLAGS.SAMPLED  // 0x01
TRACE_FLAGS.NONE     // 0x00   (there is no TRACE_FLAGS.NOT_SAMPLED)
```

## Lecture du contexte actif {#reading-the-active-context}

```typescript
const trace = currentTrace();   // TraceContext | undefined
```

Renvoie `undefined` si aucune trace n'est active dans la portée asynchrone courante.

## Établissement d'un contexte {#establishing-a-context}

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

## Démarrage d'un span {#starting-a-span}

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

`startSpan(parent?)` renvoie un nouveau `TraceContext` : même `traceId`, un nouvel identifiant `spanId`, et `parentSpanId` défini sur le span hérité. S'il n'existe aucun parent (ni aucune trace courante), il crée une nouvelle trace racine. Il n'y a **aucun** cycle de vie de span, aucun attribut ni aucune méthode `end()` ici — ce module est dédié uniquement à la propagation. Le chronométrage des spans, les attributs, l'échantillonnage et l'exportation vers un collecteur relèvent d'un SDK/exportateur OpenTelemetry ajouté par-dessus (`titan-telemetry-relay` gère les journaux, les métriques, les événements, l'état de santé et les alertes, et non les spans de trace).

## En-tête W3C `traceparent` {#w3c-traceparent-header}

```typescript
// Extract from an incoming headers object / Headers instance:
const traceFromHeaders = extractTraceparent(req.headers);

// Or parse a raw traceparent header string directly:
const trace = parseTraceparent('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');

// Serialise for an outgoing request header:
const header = trace ? formatTraceparent(trace) : undefined;
```

Dans la version `v0.4.49`, `@omnitron-dev/titan/tracing` est une primitive de propagation autonome — Netron n'extrait ni n'injecte **automatiquement** les en-têtes `traceparent` lors des appels RPC. Branchez `extractTraceparent(req.headers)` + `withTrace` dans votre middleware HTTP et joignez `formatTraceparent(currentTrace())` sur les appels sortants lorsque vous propagez des traces au-delà des frontières de processus.

## Propagation manuelle {#manual-propagation}

`AsyncLocalStorage` ne se propage pas à travers les worker threads, les frontières de files d'attente ou certaines implémentations de pools de Promise. Capturez et restaurez le contexte manuellement :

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

## Anti-patrons {#anti-patterns}

- **Lire manuellement le contexte de trace dans la logique métier.** Cela va à l'encontre du principe. Branchez `extractTraceparent` / `withTrace` une seule fois à la frontière d'entrée et `formatTraceparent(currentTrace())` dans votre enveloppe de transport sortante afin que les méthodes métier restent indépendantes du traçage.
- **Inclure des identifiants de trace dans les charges utiles d'erreur.** Les erreurs possèdent leur propre structure. La corrélation des traces s'effectue dans l'agrégateur de journaux via `traceId`, et non en transmettant l'identifiant dans l'erreur.
- **Omettre `withTrace` au passage des frontières asynchrones.** Un contexte de trace qui ne se propage pas à travers un worker thread laisse le travail en aval sans corrélation. Capturez et restaurez le contexte.

→ Retour à la [Vue d'ensemble de Titan](./overview.md).
