---
sidebar_position: 4
id: "it/titan/resilience/timeout"
slug: "/it/docs/titan/resilience/timeout"
title: "Gestione dei timeout"
description: "Chiamate delimitate: ogni dipendenza esterna richiede una scadenza."
locale: "it"
canonicalId: "titan/resilience/timeout"
canonicalSha256: "b858bcb9484c719a"
---

# Gestione dei timeout {#timeout}

Ogni chiamata verso una dipendenza esterna dovrebbe avere un timeout. Una chiamata
priva di timeout può rimanere bloccata all'infinito, occupando uno slot di richiesta, una connessione
o un thread worker.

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

`TimeoutOptions` corrisponde a `{ timeout: number; errorMessage?: string }`
(vedi `utils/resilience.ts`; usa `createTimeoutError(message)` per costruire manualmente un
errore di timeout corrispondente). Alla scadenza, `withTimeout` rigetta con
un `Error` il cui `name` è `'TimeoutError'` (verifica con `e instanceof Error && isTimeoutError(e)`).
Il suo timer interno di scadenza viene cancellato immediatamente non appena la
promise in ingresso si risolve o viene rigettata, così le chiamate rapide non lasciano timer pendenti
attivi.

L'operazione sottostante **non** viene annullata automaticamente — vedi
"Annullamento" più avanti.

## `@Timeout` — il decoratore {#timeout--the-decorator}

`@omnitron-dev/titan/decorators` esporta un intercettore di metodo `Timeout`
(predefinito `ms: 5_000`, che lancia alla scadenza la classe
`TimeoutError` di `@omnitron-dev/titan/decorators`):

```typescript
import { Timeout } from '@omnitron-dev/titan/decorators';

@Timeout({ ms: 5_000 })
async fetchUpstream() {
  return await fetch(this.url);
}
```

Avvolge il corpo del metodo in un timeout. Come `withTimeout`, non
annulla l'operazione sottostante.

## Annullamento {#cancellation}

Un timeout che non annulla l'operazione sottostante si limita a
*ignorar*ne il risultato — l'operazione continua a essere eseguita, trattenendo
risorse. Per un annullamento cooperativo, passa un `AbortSignal`:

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

Per le librerie prive di supporto all'interruzione, l'operazione prosegue fino al
completamento in background. Il tuo metodo restituisce comunque l'errore
di timeout.

## Scegliere un timeout {#choosing-a-timeout}

Un timeout dovrebbe essere superiore alla peggiore latenza legittima
attesa, più un margine di sicurezza:

| Operazione | Intervallo consigliato |
| ------------------------------------------ | ----------------- |
| Ricerca in cache | 100 ms |
| RPC intra-cluster | 1–5 s |
| API HTTP esterna | 5–30 s |
| Upstream a lunga esecuzione | 60 s+ |

Troppo breve → timeout spuri su percorsi legittimamente lenti.
Troppo lungo → esaurimento delle risorse quando la dipendenza si blocca.

Misura prima di decidere; scegli un timeout pari a p99.9 × 2.

## Timeout a cascata {#cascading-timeouts}

Il timeout lungo una catena (il tuo servizio → A → B → C) è il *minimo*
presente nella catena. Se il servizio interno C ha un timeout di 30 s e il tuo servizio
ha un timeout di 10 s, l'utente vede 10 s mentre C continua a girare
in background.

Pattern consigliato: propaga le scadenze verso il basso. Imposta i timeout interni più brevi rispetto a
quelli esterni, lasciando un margine.

## Rilevare i timeout {#detecting-timeouts}

```typescript
import { isTimeoutError } from '@omnitron-dev/titan/utils';

catch (e) {
  // isTimeoutError expects an Error instance, not `unknown`
  if (e instanceof Error && isTimeoutError(e)) {
    // handle timeout specifically
  }
}
```

## Anti-pattern {#anti-patterns}

- **Nessun timeout sulle chiamate in uscita.** Il bug di produzione più comune
  nei sistemi distribuiti.
- **Stesso timeout ovunque.** Un timeout di 30 s su una ricerca in cache è
  inutile; un timeout di 5 s su un caricamento prolungato è errato. Adattalo
  all'operazione.
- **Timeout senza annullamento.** Il framework restituisce il controllo;
  l'operazione continua a girare. Le risorse si accumulano. Usa i segnali
  di abort.
- **Catturare `TimeoutError` e proseguire.** Un'operazione andata in timeout
  può comunque completarsi in background. Catturare l'errore può causare
  effetti collaterali duplicati quando entrambi i flussi vengono eseguiti.

→ Torna alla [Panoramica sulla resilienza](./overview.md).
