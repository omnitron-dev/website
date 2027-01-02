---
sidebar_position: 4
id: "fr/titan/resilience/timeout"
slug: "/fr/docs/titan/resilience/timeout"
title: "Délai d'expiration"
description: "Appels bornés — chaque dépendance externe a besoin d'une échéance."
locale: "fr"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "ddee2a96557903d7"
---

# Délai d'expiration {#timeout}

Chaque appel vers une dépendance externe doit comporter un délai d'expiration. Un appel
qui en est dépourvu peut rester bloqué indéfiniment, monopolisant un emplacement de requête, une connexion
ou un thread de travail.

## `withTimeout()` — la fonction {#withtimeout--the-function}

```typescript
import { withTimeout } from '@omnitron-dev/titan/utils';

// withTimeout takes a Promise (already-invoked), and either a number
// of milliseconds or a { timeout, errorMessage } object.
const result = await withTimeout(fetch(url), 5_000);

// With a custom message:
const result2 = await withTimeout(
  fetch(url),
  { timeout: 5_000, errorMessage: 'upstream fetch timed out' },
);
```

`TimeoutOptions` correspond à `{ timeout: number; errorMessage?: string }`
(voir `utils/resilience.ts` ; utilisez `createTimeoutError(operation, timeoutMs)` pour
construire manuellement une erreur de délai d'expiration correspondante). En cas de dépassement du délai, `withTimeout` rejette avec
une `Error` dont le `name` vaut `'TimeoutError'` (vérifiez `e instanceof Error && isTimeoutError(e)`).
Son minuteur d'échéance interne est annulé immédiatement dès que la
promesse d'entrée est résolue ou rejetée, afin que les appels rapides ne laissent aucun minuteur en attente
actif.

L'opération sous-jacente n'est **pas** annulée automatiquement — voir
« Annulation » ci-dessous.

## `@Timeout` — le décorateur {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporte un intercepteur de méthode `Timeout`
(par défaut `ms: 5_000`, qui lève la classe `TimeoutError` de `@omnitron-dev/titan/decorators`
à l'expiration) :

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Enveloppe le corps de la méthode avec un délai d'expiration. Comme `withTimeout`, il n'annule pas
l'opération sous-jacente.

## Annulation {#cancellation}

Un délai d'expiration qui n'annule pas l'opération sous-jacente ne fait
qu'*ignorer* le résultat — l'opération continue de s'exécuter en monopolisant
des ressources. Pour une annulation coopérative, passez un `AbortSignal` :

```typescript
async function fetchWithDeadline(url: string, signal: AbortSignal) {
  return fetch(url, { signal });
}

const controller = new AbortController();
setTimeout(() => controller.abort(), 5_000);

try {
  await fetchWithDeadline(url, controller.signal);
} catch (e) {
  if (e.name === 'AbortError') {
    // cleanly aborted
  }
}
```

Pour les bibliothèques ne prenant pas en charge l'interruption, l'opération s'exécute jusqu'à
son terme en arrière-plan. Votre méthode renvoie tout de même l'erreur de délai d'expiration.

## Choisir un délai d'expiration {#choosing-a-timeout}

Un délai d'expiration doit être supérieur à la pire latence légitime que vous
attendez, augmentée d'une marge :

| Opération                                  | Plage raisonnable |
| ------------------------------------------ | ----------------- |
| Recherche en cache                         | 100 ms            |
| RPC intra-cluster                          | 1–5 s             |
| API HTTP externe                           | 5–30 s            |
| Traitement amont long                      | 60 s+             |

Trop court → dépassements de délai intempestifs sur des chemins lents mais légitimes.
Trop long → épuisement des ressources lorsque la dépendance reste bloquée.

Mesurez d'abord ; choisissez un délai égal à p99.9 × 2.

## Délais d'expiration en cascade {#cascading-timeouts}

Un délai d'expiration sur une chaîne (votre service → A → B → C) correspond au *minimum*
le long de la chaîne. Si le maillon interne C a un délai de 30 s et que votre service
a un délai de 10 s, l'utilisateur observe 10 s tandis que vous voyez C continuer de tourner
en arrière-plan.

Modèle à suivre : propagez les échéances vers l'aval. Rendez les délais internes plus courts que
les délais externes, avec une certaine marge.

## Détecter les dépassements de délai {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-modèles {#anti-patterns}

- **Aucun délai d'expiration sur les appels sortants.** L'erreur de production la plus courante
  dans les systèmes distribués.
- **Le même délai partout.** Un délai de 30 s sur une recherche en cache est
  absurde ; un délai de 5 s sur un téléversement long est voué à l'échec. Adaptez-le à
  l'opération.
- **Délai d'expiration sans annulation.** Le framework rend la main ;
  l'opération continue de tourner. Les ressources s'accumulent. Utilisez des signaux
  d'interruption.
- **Intercepter `TimeoutError` et continuer.** Une opération ayant expiré
  peut toujours se terminer en arrière-plan. L'intercepter peut provoquer
  des effets de bord en double lorsque les deux chemins s'exécutent.

→ Retour à la [Vue d'ensemble de la résilience](./overview.md).
