---
sidebar_position: 4
id: "fr/titan/resilience/timeout"
slug: "/fr/docs/titan/resilience/timeout"
title: "Délai d'expiration"
description: "Appels bornés — chaque dépendance externe nécessite une échéance."
locale: "fr"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Délai d'expiration {#timeout}

Tout appel à une dépendance externe doit comporter un délai d'expiration. Un appel sans délai peut rester bloqué indéfiniment, monopolisant un emplacement de requête, une connexion ou un thread de travail.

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

`TimeoutOptions` est `{ timeout: number; errorMessage?: string }` (voir `utils/resilience.ts` ; utilisez `createTimeoutError(message)` pour créer manuellement une erreur d'expiration correspondante). En cas d'expiration, `withTimeout` rejette avec une `Error` dont le `name` vaut `'TimeoutError'` (vérifiez `e instanceof Error && isTimeoutError(e)`). Son minuteur interne d'échéance est immédiatement effacé dès que la promesse en entrée est résolue ou rejetée, de sorte que les appels rapides ne laissent aucun minuteur en attente actif.

L'opération sous-jacente n'est **pas** annulée automatiquement — voir « Annulation » ci-dessous.

## `@Timeout` — le décorateur {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporte un intercepteur de méthode `Timeout` (par défaut `ms: 5_000`, levant la classe `TimeoutError` de `@omnitron-dev/titan/decorators` à l'expiration) :

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Enveloppe le corps de la méthode dans un délai d'expiration. Comme `withTimeout`, il n'annule pas l'opération sous-jacente.

## Annulation {#cancellation}

Un délai d'expiration qui n'annule pas l'opération sous-jacente se contente d'*ignorer* le résultat — l'opération continue de s'exécuter en monopolisant des ressources. Pour une annulation coopérative, passez un `AbortSignal` :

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

Pour les bibliothèques ne prenant pas en charge l'abandon, l'opération s'exécute jusqu'à son terme en arrière-plan. Votre méthode renvoie tout de même l'erreur d'expiration.

## Choisir un délai d'expiration {#choosing-a-timeout}

Un délai d'expiration doit être supérieur à la pire latence légitime attendue, avec une marge :

| Opération | Plage raisonnable |
| --------- | ----------------- |
| Recherche en cache | 100 ms |
| RPC intra-cluster | 1–5 s |
| API HTTP externe | 5–30 s |
| Service amont à exécution longue | 60 s+ |

Trop court → expirations intempestives sur des chemins lents mais légitimes.
Trop long → épuisement des ressources lorsque la dépendance ne répond plus.

Mesurez d'abord ; choisissez un délai à p99.9 × 2.

## Délais d'expiration en cascade {#cascading-timeouts}

Le délai d'expiration d'une chaîne (votre service → A → B → C) correspond au *minimum* le long de la chaîne. Si le service interne C a un délai de 30 s et que votre service a un délai de 10 s, l'utilisateur observe 10 s et vous voyez C continuer à s'exécuter en arrière-plan.

Bonne pratique : propagez les échéances vers l'aval. Définissez des délais internes inférieurs aux délais externes, avec une marge suffisante.

## Détecter les expirations {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-patrons {#anti-patterns}

- **Aucun délai sur les appels sortants.** Le bogue de production le plus fréquent dans les systèmes distribués.
- **Même délai partout.** Un délai de 30 s sur une recherche en cache est absurde ; un délai de 5 s sur un téléversement volumineux est défaillant. Adaptez-le à l'opération.
- **Délai d'expiration sans annulation.** Le framework rend la main ; l'opération continue de tourner. Les ressources s'accumulent. Utilisez des signaux d'abandon.
- **Intercepter `TimeoutError` et poursuivre.** Une opération expirée peut tout de même se terminer en arrière-plan. L'intercepter peut provoquer des effets de bord en double lorsque les deux chemins s'exécutent.

→ Retour à la [vue d'ensemble de la résilience](./overview.md).
