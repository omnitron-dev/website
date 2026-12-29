---
sidebar_position: 4
id: "fr/titan/resilience/timeout"
slug: "/fr/docs/titan/resilience/timeout"
title: "Délai d'expiration"
description: "Appels bornés — chaque dépendance externe doit avoir une échéance."
locale: "fr"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "e4ed363ab17f2ab5"
---

# Délai d'expiration {#timeout}

Chaque appel vers une dépendance externe doit disposer d'un délai
d'expiration. Un appel sans limite peut rester bloqué indéfiniment,
monopolisant un emplacement de requête, une connexion ou un thread de travail.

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

`TimeoutOptions` a pour signature `{ timeout: number; errorMessage?: string }`
(voir `utils/resilience.ts`). À l'expiration du délai, `withTimeout` rejette
avec une `Error` dont le `name` vaut `'TimeoutError'` (utilisez
`isTimeoutError(e)` pour le vérifier). Son temporisateur d'échéance interne
est annulé immédiatement dès que la promesse d'entrée est résolue ou rejetée,
afin que les appels rapides ne laissent aucun temporisateur actif en attente.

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

Enveloppe le corps de la méthode dans un délai d'expiration. Comme
`withTimeout`, il n'annule pas l'opération sous-jacente.

## Annulation {#cancellation}

Un délai d'expiration qui n'annule pas l'opération sous-jacente se contente
d'*ignorer* le résultat — l'opération continue de s'exécuter en consommant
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

Pour les bibliothèques qui ne prennent pas en charge l'annulation, l'opération
se poursuit jusqu'à son terme en arrière-plan. Votre méthode renvoie tout de
même l'erreur d'expiration.

## Choisir un délai d'expiration {#choosing-a-timeout}

Un délai d'expiration doit être supérieur à la pire latence légitime
attendue, avec une marge de sécurité :

| Opération                       | Plage raisonnable |
| ------------------------------- | ----------------- |
| Lecture en cache                | 100 ms            |
| RPC intra-cluster               | 1–5 s             |
| API HTTP externe                | 5–30 s            |
| Service amont à traitement long | 60 s+             |

Trop court → expirations intempestives sur des chemins légitimement lents.
Trop long → épuisement des ressources lorsque la dépendance se bloque.

Mesurez d'abord ; choisissez un délai égal à p99.9 × 2.

## Délais en cascade {#cascading-timeouts}

Le délai d'expiration d'une chaîne d'appels (votre service → A → B → C)
correspond au *minimum* le long de cette chaîne. Si le service interne C
dispose d'un délai de 30 s et votre service d'un délai de 10 s,
l'utilisateur voit une erreur au bout de 10 s tandis que C continue de
s'exécuter en arrière-plan.

Bonne pratique : propagez les échéances vers l'aval. Faites en sorte que les
délais internes soient plus courts que les délais externes, avec une certaine
marge.

## Détection des expirations {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-patrons {#anti-patterns}

- **Aucun délai d'expiration sur les appels sortants.** Le bug en production
  le plus courant dans les systèmes distribués.
- **Le même délai partout.** Un délai de 30 s sur une lecture en cache n'a
  aucun sens ; un délai de 5 s sur un téléversement long provoquera des
  échecs. Adaptez-le à chaque opération.
- **Délai d'expiration sans annulation.** Le framework rend la main ;
  l'opération continue de tourner. Les ressources s'accumulent. Utilisez des
  signaux d'annulation.
- **Intercepter `TimeoutError` et poursuivre l'exécution.** Une opération
  ayant expiré peut tout de même s'achever en arrière-plan. L'interception
  peut provoquer des effets de bord en double lorsque les deux chemins
  s'exécutent.

→ Retour à la [Vue d'ensemble de la résilience](./overview.md).
