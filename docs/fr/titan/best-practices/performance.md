---
sidebar_position: 4
id: "fr/titan/best-practices/performance"
slug: "/fr/docs/titan/best-practices/performance"
title: "Performances"
description: "Où les applications Titan gagnent ou perdent en latence et en débit."
locale: "fr"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Performances {#performance}

Le coût du framework Titan est faible. La plupart des problèmes de performances résident dans votre code ou vos dépendances. Cette page détaille ce qu'apporte le framework — et ce qui relève de votre responsabilité.

## Où le framework passe du temps {#where-the-framework-spends-time}

Par appel Netron, le framework ajoute :

| Étape | Coût typique |
| ----- | ------------ |
| Réception transport + décodage | 5–15 µs |
| Recherche du descripteur de service | <1 µs |
| Validation (schéma typique) | 1–5 µs |
| Distribution de la méthode | <1 µs |
| Encodage du résultat + envoi transport | 5–15 µs |

Surcoût total du framework par appel : environ 15–40 µs.

Pour une méthode qui effectue une seule requête en base de données, la base de données est le goulot d'étranglement — le surcoût du framework est imperceptible. Pour une méthode qui ne fait rien (un contrôle de santé), le surcoût du framework domine. N'optimisez pas la mauvaise couche.

## Ce qui dépend de vous {#whats-on-you}

### Requêtes en base de données {#database-queries}

Le problème de performances le plus courant. Motifs fréquents :

- **N+1.** Chargement d'une liste suivi d'une requête par élément. Utilisez des jointures ou des chargements par lots.
- **Index manquants.** Requêtes lentes sur de grandes tables. Profilez et ajoutez des index sur les chemins critiques.
- **Sur-récupération.** SELECT * sur une table large alors que vous n'avez besoin que de trois colonnes. Effectuez une projection explicite.

Le framework ne vous aide pas ici. `titan-database` expose Kysely ; écrivez des requêtes efficaces.

### Surcoût de la validation {#validation-overhead}

Les validateurs précompilés sont rapides (1–5 µs), mais pas gratuits. Pour les chemins très sollicités :

- Gardez des schémas légers.
- Évitez les raffinements coûteux (`z.string().refine(asyncCheck)`).
- Pour les appels internes de confiance, omettez `@Validate` (TypeScript garantit déjà le type).

### Journalisation {#logging}

Chaque ligne de journal coûte :

- ~1 µs pour le formatage (avec pino).
- ~5–10 µs pour l'écriture vers un transport.
- Davantage si un processeur s'exécute.

Dans une boucle serrée, 1 000 lignes de journal par seconde sont acceptables ; 1 million ne l'est pas. Passez la journalisation en boucle au niveau `trace` (désactivé en production) ou échantillonnez.

### Mise en cache {#cache}

Le meilleur levier d'optimisation pour les services fortement orientés lecture. `titan-cache` avec le palier LRU :

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` prend `ttl` en **secondes** (et non en millisecondes) ainsi qu'un `keyGenerator` pour la clé de cache. Un taux de succès du cache de 95 % divise la charge de votre base de données par 20. Le jeu en vaut largement la chandelle.

## Mesurer {#measuring}

On ne peut pas optimiser ce que l'on ne mesure pas.

### Latence par méthode {#per-method-latency}

`titan-metrics` émet par défaut un histogramme `rpc_request_duration_seconds` par méthode (étiqueté par `method`). Surveillez le p99 / p99.9 — les moyennes masquent le comportement en queue de distribution.

### Profilage par appel {#per-call-profiling}

Pour une méthode lente spécifique, enveloppez les sous-opérations dans des spans enfants afin que le contexte de trace se propage à chacune d'elles :

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` renvoie un `TraceContext` enfant ; `withTrace` l'installe pour le traitement enveloppé. La couche de traçage de Titan assure uniquement la propagation — la mesure temporelle et l'exportation des spans proviennent d'une couche de télémétrie (le module relay ou un collecteur OTel) superposée au-dessus, ce qui permet de voir où le temps est consommé.

### Profilage au niveau du processus {#process-level-profiling}

Node.js dispose d'un profilage CPU intégré :

```bash
node --prof src/main.js
```

Utilisez-le pour identifier les fonctions chaudes dans l'ensemble de l'application. Combinez-le avec `--prof-process` pour obtenir une sortie lisible par un humain.

Pour un profilage sûr en production, utilisez `clinic.js` ou `0x`.

## Mise à l'échelle verticale vs horizontale {#scaling-vertically-vs-horizontally}

Une seule application Titan peut gérer confortablement plusieurs milliers d'appels par seconde sur une machine modeste. Lorsque vous avez besoin de plus :

- **Verticalement.** Machine plus puissante, davantage de workers via `titan-pm`.
- **Horizontalement.** Davantage d'instances derrière un répartiteur de charge.

Les deux approches conviennent. Le framework est sans état par défaut (les singletons conservent l'infrastructure, pas l'état des requêtes) ; la mise à l'échelle horizontale est la voie la plus simple.

## Anti-patterns {#anti-patterns}

- **Optimisation prématurée.** N'optimisez pas ce que vous n'avez pas mesuré.
- **Tout mettre en cache.** Ajoute de la complexité et des bogues d'invalidation de cache. Ne mettez en cache que les chemins critiques.
- **Threading dans Node.** Utilisez des worker threads via `titan-pm` pour les véritables tâches liées au CPU. N'utilisez pas directement `Worker` dans le code de service.
- **Un état Singleton géant.** Un cache de 1 Go dans un singleton représente un tas de 1 Go. Utilisez un cache externe (palier Redis) ou un LRU borné.

## Voir aussi {#read-also}

- [titan-cache](../modules/cache) — stratégies de mise en cache.
- [titan-pm](../modules/pm) — pools de workers pour les tâches CPU.
- [Résilience / Timeout](../resilience/timeout.md) — appels externes bornés.

[Bonnes pratiques](/fr/docs/titan/best-practices) regroupe les guides sur la structure des services, les erreurs, l'observabilité et les performances.
