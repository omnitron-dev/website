---
sidebar_position: 4
id: "it/titan/resilience/timeout"
slug: "/it/docs/titan/resilience/timeout"
title: "Gestione del timeout"
description: "Chiamate delimitate nel tempo — ogni dipendenza esterna necessita di una scadenza."
locale: "it"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "d797467ef22d7695"
---

# Gestione del timeout {#timeout}

Ogni chiamata verso una dipendenza esterna dovrebbe prevedere un timeout. Una chiamata che ne è priva può rimanere appesa all'infinito, occupando uno slot di richiesta, una connessione o un worker thread.

## `withTimeout()` — la funzione {#withtimeout--the-function}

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

`TimeoutOptions` corrisponde a `{ timeout: number; errorMessage?: string }` (vedi `utils/resilience.ts`). Alla scadenza del timeout, `withTimeout` rigetta con un `Error` il cui `name` è `'TimeoutError'` (usa `isTimeoutError(e)` per verificarlo).

L'operazione sottostante **non** viene annullata automaticamente — vedi "Annullamento" più avanti.

## `@Timeout` — il decoratore {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` esporta un interceptor di metodo `Timeout`:

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Avvolge il corpo del metodo in un timeout. Come `withTimeout`, non annulla l'operazione sottostante.

## Annullamento {#cancellation}

Un timeout che non annulla l'operazione sottostante si limita a *ignorare* il risultato: l'operazione continua a essere eseguita, trattenendo risorse. Per un annullamento cooperativo, passa un `AbortSignal`:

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

Per le librerie prive di supporto all'annullamento tramite abort, l'operazione prosegue fino al completamento in background. Il tuo metodo restituirà comunque l'errore di timeout.

## Scegliere un timeout {#choosing-a-timeout}

Un timeout dovrebbe essere superiore alla peggiore latenza legittima prevista, con un margine aggiuntivo:

| Operazione                                 | Intervallo ragionevole |
| ------------------------------------------ | ---------------------- |
| Lookup in cache                            | 100 ms                 |
| RPC in-cluster                             | 1–5 s                  |
| API HTTP esterna                           | 5–30 s                 |
| Upstream a lunga esecuzione                | 60 s+                  |

Troppo breve → timeout spuri su percorsi legittimamente lenti.
Troppo lungo → esaurimento delle risorse quando la dipendenza si blocca.

Misura prima; scegli un timeout pari a p99.9 × 2.

## Timeout a cascata {#cascading-timeouts}

Il timeout di una catena (il tuo servizio → A → B → C) è il *minimo* lungo l'intera catena. Se il servizio interno C ha un timeout di 30 s e il tuo servizio ha un timeout di 10 s, l'utente riceve l'errore dopo 10 s mentre C continua a girare in background.

Pattern: propaga le scadenze verso il basso. Imposta i timeout interni più brevi di quelli esterni, lasciando un certo margine.

## Rilevare i timeout {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  if (isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-pattern {#anti-patterns}

- **Nessun timeout sulle chiamate in uscita.** Il bug di produzione più comune nei sistemi distribuiti.
- **Lo stesso timeout ovunque.** Un timeout di 30 s su un lookup in cache è inutile; un timeout di 5 s su un upload lungo è errato. Adattalo all'operazione.
- **Timeout senza annullamento.** Il framework restituisce il controllo; l'operazione continua a girare. Le risorse si accumulano. Usa gli abort signal.
- **Catturare `TimeoutError` e proseguire.** Un'operazione andata in timeout può comunque completarsi in background. Catturare l'errore può causare effetti collaterali duplicati quando entrambi i percorsi vengono eseguiti.

→ Torna alla [Panoramica sulla resilienza](./overview.md).
