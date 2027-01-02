---
sidebar_position: 4
id: "fr/titan/best-practices/performance"
slug: "/fr/docs/titan/best-practices/performance"
title: "Performances"
description: "Où les applications Titan gagnent ou perdent en latence et en débit."
locale: "fr"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Performances {#performance}

Le coût du framework Titan est faible. La plupart des problèmes de performances proviennent de votre code ou de vos dépendances. Cette page détaille ce que le framework apporte — et ce qui relève de votre responsabilité.

## Où le framework passe son temps {#where-the-framework-spends-time}

Pour chaque appel Netron, le framework ajoute :

| Étape                                  | Coût typique |
| -------------------------------------- | ------------ |
| Réception transport + décodage         | 5–15 µs      |
| Recherche du descripteur de service    | <1 µs        |
| Validation (schéma typique)            | 1–5 µs       |
| Dispatch de la méthode                 | <1 µs        |
| Encodage du résultat + envoi transport | 5–15 µs      |

Coût total du framework par appel : environ 15–40 µs.

Pour une méthode qui effectue une seule requête en base de données, la base de données constitue le goulot d'étranglement — le surcoût du framework est invisible. Pour une méthode qui ne fait rien (un contrôle de santé), le surcoût du framework domine. N'optimisez pas la mauvaise couche.

## Ce qui dépend de vous {#whats-on-you}

### Requêtes en base de données {#database-queries}

C'est de loin le problème de performances le plus courant. Schémas classiques :

- **N+1.** Charger une liste puis exécuter une requête par élément. Utilisez des jointures ou des chargements par lots (*batch loads*).
- **Index manquants.** Requêtes lentes sur de grandes tables. Profilez et ajoutez des index sur les chemins critiques (*hot paths*).
- **Sur-récupération (*over-fetching*).** Faire un SELECT * sur une table large alors que vous n'avez besoin que de trois colonnes. Projetez explicitement les colonnes utiles.

Le framework ne vous aide pas sur ce point. `titan-database` expose Kysely ; écrivez des requêtes efficaces.

### Surcoût de la validation {#validation-overhead}

Les validateurs précompilés sont rapides (1–5 µs), mais pas gratuits. Pour les chemins très sollicités :

- Gardez des schémas compacts.
- Évitez les raffinements coûteux (`z.string().refine(asyncCheck)`).
- Pour les appels internes de confiance, omettez `@Validate` (TypeScript garantit déjà le type).

### Journalisation {#logging}

Chaque ligne de journal coûte :

- ~1 µs pour le formatage (avec pino).
- ~5–10 µs pour l'écriture vers un transport.
- Davantage si un processeur s'exécute.

Dans une boucle serrée, 1 000 lignes de journal par seconde sont acceptables ; 1 million ne l'est pas. Passez la journalisation en boucle au niveau `trace` (désactivé en production) ou échantillonnez.

### Cache {#cache}

Le meilleur levier de gain pour les services à forte dominante de lecture. `titan-cache` avec le niveau LRU :

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` prend `ttl` en **secondes** (et non en millisecondes) ainsi qu'un `keyGenerator` pour la clé de cache. Un taux de succès du cache (*cache hit rate*) de 95 % divise la charge de votre base de données par 20. Le jeu en vaut la chandelle.

## Mesurer {#measuring}

On ne peut pas optimiser ce que l'on ne mesure pas.

### Latence par méthode {#per-method-latency}

Lorsqu'une méthode de service est annotée avec `@TrackMetrics` de `@omnitron-dev/titan-metrics`, `titan-metrics` émet un histogramme `rpc_request_duration_seconds` (étiqueté par `method`) en plus de `rpc_requests_total`. Surveillez les percentiles p99 / p99.9 — les moyennes masquent le comportement en queue de distribution.

### Profilage par appel {#per-call-profiling}

Pour une méthode lente spécifique, encapsulez les sous-opérations dans des spans enfants afin que le contexte de trace se propage à chacune d'elles :

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` renvoie un `TraceContext` enfant ; `withTrace` l'installe pour le traitement encapsulé. La couche de traçage de Titan gère uniquement la propagation — la mesure temporelle des spans et leur export proviennent d'une couche de télémétrie (le module relay ou un collecteur OTel) placée au-dessus, qui montre où passe le temps.

### Profilage au niveau du processus {#process-level-profiling}

Node.js intègre un outil de profilage CPU :

```bash
node --prof src/main.js
```

Utilisez-le pour identifier les fonctions coûteuses dans l'ensemble de l'application. Combinez-le avec `--prof-process` pour obtenir une sortie lisible par un humain.

Pour un profilage sûr en production, utilisez `clinic.js` ou `0x`.

## Mise à l'échelle verticale ou horizontale {#scaling-vertically-vs-horizontally}

Une seule application Titan peut confortablement gérer plusieurs milliers d'appels par seconde sur une machine modeste. Lorsque vous avez besoin de plus :

- **Verticalement.** Une machine plus puissante, davantage de workers via `titan-pm`.
- **Horizontalement.** Davantage d'instances derrière un répartiteur de charge (*load balancer*).

Les deux approches conviennent. Le framework est sans état (*stateless*) par défaut (les singletons portent l'infrastructure, pas l'état des requêtes) ; la mise à l'échelle horizontale est la voie la plus simple.

## Anti-modèles {#anti-patterns}

- **Optimisation prématurée.** N'ajustez pas ce que vous n'avez pas mesuré.
- **Tout mettre en cache.** Ajoute de la complexité et des bogues d'invalidation de cache. Ne mettez en cache que les chemins critiques.
- **Threading dans Node.** Utilisez les worker threads via `titan-pm` pour les véritables traitements liés au CPU. N'utilisez pas directement `Worker` dans le code de service.
- **Un état Singleton géant.** Un cache de 1 Go dans un singleton représente un tas (*heap*) de 1 Go. Utilisez un cache externe (niveau Redis) ou un cache LRU borné.

## Lire aussi {#read-also}

- [titan-cache](../modules/cache) — stratégies de mise en cache.
- [titan-pm](../modules/pm) — pools de workers pour les tâches CPU.
- [Résilience / Timeout](../resilience/timeout.md) — appels externes bornés.

[Bonnes pratiques](/fr/docs/titan/best-practices) regroupe les guides sur la structure des services, les erreurs, l'observabilité et les performances.
