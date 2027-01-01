---
sidebar_position: 3
id: "fr/titan/best-practices/observability"
slug: "/fr/docs/titan/best-practices/observability"
title: "Observabilité"
description: "Journaux, métriques, traces — les trois piliers et comment utiliser chacun d'eux."
locale: "fr"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "95dce026dfa349d4"
---

# Observabilité {#observability}

Trois piliers, trois objectifs :

| Pilier    | Répond à                                                                   | Coût par événement |
| --------- | -------------------------------------------------------------------------- | ------------------ |
| Journaux  | « Que s'est-il passé ? » — contexte exact d'un événement                   | Le plus élevé      |
| Métriques | « Combien, à quelle fréquence ? » — agrégats sur de nombreux événements    | Le plus faible     |
| Traces    | « Comment le travail s'est-il déroulé ? » — relation entre les événements | Moyen              |

Chaque pilier répond à une question à laquelle les autres ne peuvent pas répondre. Vous avez besoin des trois.

## Journaux {#logs}

Pour chaque événement sur lequel vous pourriez avoir besoin d'enquêter un jour. Structurés,
contextuels et adaptés au niveau de gravité.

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
- Journaliser des objets sans limite de taille — ils finissent par peser plusieurs mégaoctets.

→ Voir [Journalisation](../logging/overview.md).

## Métriques {#metrics}

Pour toute quantité que vous souhaitez représenter sur un graphique, utiliser pour des alertes ou interroger de manière
agrégée.

```typescript
metrics.histogram('order.processing.ms', { tier: order.tier }, durationMs);
metrics.counter('order.created.total', { source: 'web' }, 1);
metrics.gauge('cache.size', {}, this.cache.size);
```

Trois types de métriques :

- **Counter** (compteur) — strictement croissant. Nombre total d'événements.
- **Gauge** (jauge) — valeur à un instant donné. Taille actuelle, connexions actives.
- **Histogram** (histogramme) — distribution de valeurs. Latences, tailles.

La cardinalité est importante : chaque combinaison unique de valeurs de labels
crée une série temporelle distincte. `tier=basic|pro|enterprise` convient
(3 séries) ; `userId=…` ne convient pas (des millions de séries).

→ Voir [titan-metrics](../modules/metrics).

## Traces {#traces}

Pour identifier quel appel à quel service a provoqué la lenteur ou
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
  `traceparent` dans la version `v0.4.46`).
- Les appels HTTP / DB / RPC sortants (injectez `formatTraceparent(currentTrace())`
  explicitement).
- Les unités de travail longues susceptibles d'échouer.

→ Voir [Traçage](../tracing.md).

## Quoi instrumenter {#what-to-instrument}

Un service canonique expose :

| Signal                                         | Type      | Pourquoi                                 |
| ---------------------------------------------- | --------- | ---------------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | Débit, taux d'erreur                     |
| `rpc_request_duration_seconds{method}`         | Histogram | Distribution de la latence               |
| `db.query.duration_ms{table}`                  | Histogram | Latence de queue de la base de données   |
| `outbound.duration_ms{provider}`               | Histogram | Performance des services tiers           |
| `cache.hit_rate{cache}`                        | Gauge     | Efficacité du cache                      |
| `app.active_connections{transport}`            | Gauge     | Utilisation des ressources               |
| `lifecycle.boot_ms`                            | Histogram | SLA de démarrage                         |

La paire `rpc_requests_total` / `rpc_request_duration_seconds` est
émise automatiquement par `titan-metrics` (remarque : les durées sont exprimées en **secondes**,
conformément à la convention Prometheus). Les autres sont des exemples de noms pour
les signaux que vous configurez par service. Les métriques personnalisées sont destinées aux
grandeurs spécifiques à votre domaine.

## Politique d'alerte {#alerting-policy}

Déclenchez des alertes sur :

- **Taux d'erreur** — `rpc_requests_total{status=error}` divisé par
  `rpc_requests_total` dépasse le seuil.
- **Latence** — `rpc_request_duration_seconds` p99 > SLO.
- **Épuisement des ressources** — pool de connexions saturé, profondeur de file d'attente élevée.
- **Santé** — l'état de disponibilité passe à `unhealthy`.

Ne déclenchez pas d'alertes sur :

- Des lignes de journaux individuelles (utilisez les journaux pour l'investigation, pas pour les alertes).
- Des variations de taux de compteurs qui ne sont pas des erreurs (les changements de niveau info ne
  doivent réveiller personne d'astreinte).
- Des écarts cosmétiques (une augmentation de 5 % de la latence correspond à du bruit normal).

## Corrélation {#correlation}

Les trois piliers sont corrélés via des identifiants partagés :

- **`traceId`** — identique sur chaque ligne de journal et chaque span d'une même
  trace.
- **`service` / `method`** — labels sur les métriques, champs sur les journaux.
- **`userId` / `requestId`** — champs sur les journaux et attributs sur les spans.

En pratique : une requête lente dans votre tableau de bord (métrique) possède un
`traceId` ; récupérez la trace (spans) pour voir où le temps a été passé ; récupérez
les journaux par `traceId` pour voir ce qui s'est produit dans chaque span.

## Anti-patrons {#anti-patterns}

- **Un seul pilier.** Les journaux seuls : impossible d'agréger. Les métriques seules :
  impossible d'enquêter. Les traces seules : impossible de quantifier. Utilisez les trois.
- **Les journaux comme métriques.** Compter avec `grep error /var/log/app.log` est
  lent, fragile et sujet aux pertes. Émettez un compteur ; configurez l'alerte sur le compteur.
- **Les métriques comme journaux.** Une métrique dotée d'un label `userId` est une
  série temporelle à haute cardinalité qui fait exploser le backend de métriques.
  Utilisez les journaux pour les données par utilisateur.
- **Le traçage sans échantillonnage.** Chaque span finit dans le
  collecteur ; le coût est bien réel. Échantillonnez à grande échelle (le relais s'en
  charge).
