---
sidebar_position: 3
id: "fr/titan/best-practices/observability"
slug: "/fr/docs/titan/best-practices/observability"
title: "Observabilité"
description: "Logs, métriques, traces — les trois piliers et comment utiliser chacun d'eux."
locale: "fr"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "fec1df0a1866c473"
---

# Observabilité {#observability}

Trois piliers, trois objectifs :

| Pilier    | Répond à                                                                 | Coût par événement |
| --------- | ------------------------------------------------------------------------ | ------------------ |
| Logs      | « Que s'est-il passé ? » — contexte exact pour un événement              | Le plus élevé      |
| Métriques | « Combien, à quelle fréquence ? » — agrégats sur de nombreux événements  | Le plus faible     |
| Traces    | « Comment le traitement s'est-il déroulé ? » — relation entre événements | Moyen              |

Chaque pilier répond à une question à laquelle les autres ne peuvent pas répondre. Vous avez besoin des trois.

## Logs {#logs}

Pour chaque événement sur lequel vous pourriez avoir besoin d'enquêter un jour. Structurés,
contextuels, avec un niveau adapté.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

À éviter :

- Journaliser dans des boucles serrées sans échantillonnage.
- Journaliser des secrets (utilisez un `RedactionProcessor`).
- Journaliser des objets sans limite de taille — ils finissent par faire plusieurs mégaoctets.

→ Voir [Journalisation](../logging/overview.md).

## Métriques {#metrics}

Pour toute grandeur que vous souhaitez tracer en graphique, utiliser pour des alertes ou interroger
de façon agrégée.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

Trois types de métriques :

- **Counter** — strictement croissant. Nombre total d'événements.
- **Gauge** — valeur à un instant donné. Taille actuelle, connexions actives.
- **Histogram** — distribution de valeurs. Latences, tailles.

La cardinalité compte : chaque combinaison unique de valeurs de labels
crée une série temporelle distincte. `tier=basic|pro|enterprise` convient très bien
(3 séries) ; `userId=…` ne convient pas (millions de séries).

→ Voir [titan-metrics](../modules/metrics).

## Traces {#traces}

Pour identifier quel appel vers quel service a provoqué le ralentissement ou
l'échec. Une trace par requête, des spans pour les sous-opérations.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

Ne créez pas de span pour chaque appel de fonction. Créez des spans pour :

- Les appels RPC / HTTP entrants (branchez `extractTraceparent(req.headers)` +
  `withTrace` dans votre middleware d'entrée — Netron n'extrait pas automatiquement
  `traceparent` dans `v0.4.49`).
- Les appels HTTP / DB / RPC sortants (injectez `formatTraceparent(currentTrace())`
  explicitement).
- Les longues unités de travail susceptibles d'échouer.

→ Voir [Traçage](../tracing.md).

## Quoi instrumenter {#what-to-instrument}

Un service canonique expose :

| Signal                                         | Type      | Pourquoi                            |
| ---------------------------------------------- | --------- | ----------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Débit, taux d'erreur                |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribution de la latence          |
| `db.query.duration_ms{table}`                  | Histogram | Latence de queue de base de données |
| `outbound.duration_ms{provider}`               | Histogram | Performance des services tiers      |
| `cache.hit_rate{cache}`                        | Gauge     | Efficacité du cache                 |
| `app.active_connections{transport}`            | Gauge     | Utilisation des ressources          |
| `lifecycle.boot_ms`                            | Histogram | SLA de démarrage                    |

La paire `rpc_requests_total` / `rpc_request_duration_seconds` est
émise par `titan-metrics` pour les méthodes décorées avec `@TrackMetrics`
de `@omnitron-dev/titan-metrics` (pas automatiquement pour les méthodes RPC
non décorées ; notez que les durées sont en **secondes**, selon la
convention Prometheus). Les autres sont des noms illustratifs pour les signaux que vous
câblez par service. Les métriques personnalisées servent aux grandeurs propres au domaine.

## Politique d'alerte {#alerting-policy}

Déclenchez des alertes sur :

- **Taux d'erreur** — `rpc_requests_total{status=error}` divisé par
  `rpc_requests_total` dépasse le seuil.
- **Latence** — `rpc_request_duration_seconds` p99 > SLO.
- **Épuisement des ressources** — pool de connexions saturé, file d'attente élevée.
- **État de santé** — la disponibilité bascule sur `unhealthy`.

Ne déclenchez pas d'alerte sur :

- Des lignes de log individuelles (utilisez les logs pour l'investigation, pas pour les alertes).
- Des variations de taux de compteurs qui ne sont pas des erreurs (les changements de niveau info
  ne doivent réveiller personne).
- Des écarts cosmétiques (une hausse de 5 % de la latence est du bruit normal).

## Corrélation {#correlation}

Les trois piliers sont corrélés via des identifiants partagés :

- **`traceId`** — identique dans chaque ligne de log et chaque span d'une même
  trace.
- **`service` / `method`** — labels sur les métriques, champs dans les logs.
- **`userId` / `requestId`** — champs dans les logs et attributs de span.

En pratique : une requête lente dans votre tableau de bord (métrique) possède un
`traceId` ; récupérez la trace (spans) pour voir où le temps a été passé ; récupérez
les logs par `traceId` pour voir ce qui s'est produit dans chaque span.

## Anti-patterns {#anti-patterns}

- **Un seul pilier.** Les logs seuls : impossible d'agréger. Les métriques seules :
  impossible d'enquêter. Les traces seules : impossible de quantifier. Utilisez les trois.
- **Les logs comme métriques.** Compter avec `grep error /var/log/app.log` est
  lent, fragile et sujet aux pertes. Émettez un compteur ; alertez sur le compteur.
- **Les métriques comme logs.** Une métrique portant un label `userId` est une
  série temporelle à forte cardinalité qui fait exploser le backend de métriques.
  Utilisez les logs pour les données par utilisateur.
- **Le traçage sans échantillonnage.** Chaque span finit dans le
  collecteur ; le coût est bien réel. Échantillonnez à grande échelle (le relais
  s'en charge).
