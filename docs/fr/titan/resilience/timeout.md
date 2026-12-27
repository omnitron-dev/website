---
sidebar_position: 4
id: "fr/titan/resilience/timeout"
slug: "/fr/docs/titan/resilience/timeout"
title: "Délai d'expiration"
description: "Appels bornés — chaque dépendance externe doit avoir une échéance."
locale: "fr"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Délai d'expiration {#timeout}

Chaque appel vers une dépendance externe doit disposer d'un délai d'expiration. Un appel qui en est dépourvu peut rester bloqué indéfiniment, retenant un créneau de requête, une connexion ou un thread de travail.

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

`TimeoutOptions` est `{ timeout: number; errorMessage?: string }`
(voir `utils/resilience.ts`). En cas d'expiration, `withTimeout` rejette avec
une `Error` dont le `name` vaut `'TimeoutError'` (utilisez `isTimeoutError(e)`
pour le vérifier).

L'opération sous-jacente n'est **pas** annulée automatiquement — voir
« Annulation » ci-dessous.

## `@Timeout` — le décorateur {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` exporte un intercepteur de méthode
`Timeout` :

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Enveloppe le corps de la méthode dans un délai d'expiration. Comme `withTimeout`, n'annule pas
l'opération sous-jacente.

## Annulation {#cancellation}

Un délai d'expiration qui n'annule pas l'opération sous-jacente se contente
d'*ignorer* le résultat — l'opération continue de s'exécuter, retenant des
ressources. Pour une annulation coopérative, passez un `AbortSignal` :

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

Pour les bibliothèques qui ne prennent pas en charge l'annulation, l'opération s'exécute jusqu'à
son terme en arrière-plan. Votre méthode renvoie tout de même l'erreur de délai d'expiration.

## Choisir un délai d'expiration {#choosing-a-timeout}

Un délai d'expiration doit être supérieur à la pire latence légitime attendue,
avec une marge :

| Opération                                  | Plage raisonnable |
| ------------------------------------------ | ----------------- |
| Recherche dans le cache                    | 100 ms            |
| RPC intra-cluster                          | 1–5 s             |
| API HTTP externe                           | 5–30 s            |
| Service amont de longue durée              | 60 s+             |

Trop court → expirations intempestives sur des chemins légitimement lents.
Trop long → épuisement des ressources lorsque la dépendance se bloque.

Mesurez d'abord ; choisissez un délai d'expiration à p99.9 × 2.

## Délais d'expiration en cascade {#cascading-timeouts}

Un délai d'expiration sur une chaîne (votre service → A → B → C) correspond au *minimum*
le long de la chaîne. Si le service interne C a un délai de 30 s et que votre service
a un délai de 10 s, l'utilisateur observe 10 s et vous voyez C continuer à s'exécuter
en arrière-plan.

Modèle recommandé : propagez les échéances vers l'aval. Rendez les délais internes plus courts que
les délais externes, avec une certaine marge.

## Détecter les expirations {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-modèles {#anti-patterns}

- **Aucun délai d'expiration sur les appels sortants.** Le bug de production le plus courant
  dans les systèmes distribués.
- **Le même délai d'expiration partout.** Un délai de 30 s pour une recherche en cache n'a
  aucun sens ; un délai de 5 s pour un téléversement volumineux est défaillant. Adaptez le délai
  à l'opération.
- **Délai d'expiration sans annulation.** Le framework rend la main ; l'opération
  continue de tourner. Les ressources s'accumulent. Utilisez des signaux
  d'annulation.
- **Capturer `TimeoutError` et poursuivre.** Une opération expirée peut malgré tout
  se terminer en arrière-plan. La capture peut provoquer des effets de bord en double
  lorsque les deux chemins s'exécutent.

→ Retour à la [vue d'ensemble de la résilience](./overview.md).
