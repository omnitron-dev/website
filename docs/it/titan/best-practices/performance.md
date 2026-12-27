---
sidebar_position: 4
id: "it/titan/best-practices/performance"
slug: "/it/docs/titan/best-practices/performance"
title: "Prestazioni"
description: "Dove le applicazioni Titan guadagnano o perdono latenza e throughput."
locale: "it"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# Prestazioni {#performance}

Il costo del framework Titan è ridotto. La maggior parte dei problemi di prestazioni risiede nel tuo codice o nelle tue dipendenze. Questa pagina illustra il contributo del framework e ciò che dipende da te.

## Dove il framework impiega il tempo {#where-the-framework-spends-time}

Per ogni chiamata Netron, il framework aggiunge:

| Passaggio | Costo tipico |
| ------------------------------------ | ------------ |
| Ricezione trasporto + decodifica | 5–15 µs |
| Ricerca descrittore del servizio | <1 µs |
| Validazione (schema tipico) | 1–5 µs |
| Dispatch del metodo | <1 µs |
| Codifica risultato + invio trasporto | 5–15 µs |

Overhead totale del framework per chiamata: circa 15–40 µs.

Per un metodo che esegue una singola query sul database, il collo di bottiglia è il database: l'overhead del framework è impercettibile. Per un metodo che non fa nulla (un health check), domina l'overhead del framework. Non ottimizzare il livello sbagliato.

## Cosa dipende da te {#whats-on-you}

### Query sul database {#database-queries}

Il singolo problema di prestazioni più comune. Pattern tipici:

- **N+1.** Caricare un elenco ed eseguire poi una query per elemento. Usa join o caricamenti in batch.
- **Indici mancanti.** Query lente su tabelle di grandi dimensioni. Profila il carico e aggiungi indici per gli hot path.
- **Over-fetching.** Eseguire SELECT * su una tabella molto ampia quando servono tre colonne. Proietta esplicitamente i campi necessari.

Qui il framework non può aiutarti. `titan-database` espone Kysely; scrivi query efficienti.

### Overhead di validazione {#validation-overhead}

I validatori precompilati sono veloci (1–5 µs) ma non gratuiti. Per gli hot path più critici:

- Mantieni gli schema ridotti.
- Evita refinement costosi (`z.string().refine(asyncCheck)`).
- Per chiamate interne affidabili, evita `@Validate` (TypeScript garantisce già il tipo).

### Logging {#logging}

Ogni riga di log costa:

- ~1 µs per la formattazione (con pino).
- ~5–10 µs per la scrittura su un trasporto.
- Di più se viene eseguito un processore.

In un ciclo stretto, 1000 righe di log al secondo sono accettabili; 1 milione no. Sposta il logging nei cicli al livello `trace` (disabilitato in produzione) oppure adotta il campionamento.

### Cache {#cache}

Il miglior vantaggio singolo per i servizi a prevalenza di letture. `titan-cache` con il livello LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` accetta `ttl` in **secondi** (non in millisecondi) e un `keyGenerator` per la chiave di cache. Un tasso di cache hit del 95% riduce di 20× il carico sul database. Ne vale ampiamente la pena.

## Misurazione {#measuring}

Non puoi ottimizzare ciò che non misuri.

### Latenza per metodo {#per-method-latency}

`titan-metrics` emette per impostazione predefinita un istogramma `rpc_request_duration_seconds` per ciascun metodo (etichettato per `method`). Osserva p99 / p99.9: le medie nascondono il comportamento sulle code.

### Profilazione per singola chiamata {#per-call-profiling}

Per uno specifico metodo lento, racchiudi le sotto-operazioni in span figli in modo che il contesto di trace si propaghi a ciascuna di esse:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` restituisce un `TraceContext` figlio; `withTrace` lo imposta per il lavoro racchiuso al suo interno. Il livello di tracing di Titan gestisce solo la propagazione: la misurazione temporale e l'esportazione degli span provengono da un livello di telemetria sovrapposto (il modulo relay o un sink OTel), che mostra dove viene speso il tempo.

### Profilazione a livello di processo {#process-level-profiling}

Node.js dispone di un profiler CPU integrato:

```bash
node --prof src/main.js
```

Usalo per individuare le funzioni più onerose nell'intera applicazione. Combinalo con `--prof-process` per ottenere un output leggibile.

Per una profilazione sicura in produzione, utilizza `clinic.js` o `0x`.

## Scalabilità verticale e orizzontale {#scaling-vertically-vs-horizontally}

Una singola applicazione Titan può gestire agevolmente diverse migliaia di chiamate al secondo su una macchina modesta. Quando serve di più:

- **Verticalmente.** Macchina più potente, più worker tramite `titan-pm`.
- **Orizzontalmente.** Più istanze dietro un load balancer.

Entrambe le opzioni sono valide. Il framework è stateless per impostazione predefinita (i singleton mantengono l'infrastruttura, non lo stato delle richieste); la scalabilità orizzontale è la strada più semplice.

## Anti-pattern {#anti-patterns}

- **Ottimizzazione prematura.** Non ottimizzare ciò che non hai misurato.
- **Mettere tutto in cache.** Aggiunge complessità e bug legati all'invalidazione della cache. Metti in cache solo gli hot path.
- **Threading manuale in Node.** Usa i worker thread tramite `titan-pm` per il lavoro realmente CPU-bound. Non utilizzare direttamente `Worker` nel codice del servizio.
- **Un unico enorme stato Singleton.** Una cache da 1 GB in un singleton equivale a 1 GB di heap. Usa una cache esterna (livello Redis) oppure una LRU con limite dimensionale.

## Leggi anche {#read-also}

- [titan-cache](../modules/cache) — strategie di caching.
- [titan-pm](../modules/pm) — pool di worker per carico CPU.
- [Resilienza / Timeout](../resilience/timeout.md) — chiamate esterne con timeout.

[Best practice](/it/docs/titan/best-practices) raccoglie le guide su struttura dei servizi, gestione degli errori, osservabilità e prestazioni.
