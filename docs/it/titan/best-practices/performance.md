---
sidebar_position: 4
id: "it/titan/best-practices/performance"
slug: "/it/docs/titan/best-practices/performance"
title: "Prestazioni"
description: "Dove le applicazioni Titan guadagnano o perdono latenza e throughput."
locale: "it"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# Prestazioni {#performance}

Il costo del framework Titan è ridotto. La maggior parte dei problemi di prestazioni risiede nel tuo codice o nelle tue dipendenze. Questa pagina illustra ciò a cui contribuisce il framework — e ciò che spetta a te.

## Dove il framework impiega il tempo {#where-the-framework-spends-time}

Per ogni chiamata Netron, il framework aggiunge:

| Passaggio                                    | Costo tipico |
| -------------------------------------------- | ------------ |
| Ricezione dal trasporto + decodifica         | 5–15 µs      |
| Ricerca del descrittore del servizio         | <1 µs        |
| Validazione (schema tipico)                  | 1–5 µs       |
| Dispatch del metodo                          | <1 µs        |
| Codifica del risultato + invio sul trasporto | 5–15 µs      |

Overhead totale del framework per chiamata: circa 15–40 µs.

Per un metodo che esegue una singola query al database, il collo di bottiglia è il database — l'overhead del framework è impercettibile. Per un metodo che non fa nulla (un health check), l'overhead del framework domina. Non ottimizzare il livello sbagliato.

## Cosa dipende da te {#whats-on-you}

### Query al database {#database-queries}

Il singolo problema di prestazioni più comune. Pattern ricorrenti:

- **N+1.** Caricare una lista e poi eseguire una query per ogni elemento. Usa join o caricamenti in batch.
- **Indici mancanti.** Query lente su tabelle di grandi dimensioni. Profila e aggiungi indici per i percorsi critici.
- **Over-fetching.** SELECT * su una tabella con molte colonne quando te ne servono tre. Proietta esplicitamente i campi.

Qui il framework non può aiutarti. `titan-database` espone Kysely; scrivi query efficienti.

### Overhead di validazione {#validation-overhead}

I validatori precompilati sono veloci (1–5 µs), ma non a costo zero. Per i percorsi molto critici:

- Mantieni gli schemi essenziali.
- Evita refinement costosi (`z.string().refine(asyncCheck)`).
- Per le chiamate interne fidate, ometti `@Validate` (TypeScript garantisce già il tipo).

### Logging {#logging}

Ogni riga di log costa:

- ~1 µs per la formattazione (con pino).
- ~5–10 µs per la scrittura su un transport.
- Di più se viene eseguito un processor.

In un ciclo stretto, 1000 righe di log al secondo sono accettabili; 1 milione no. Sposta il logging dei cicli al livello `trace` (disabilitato in produzione) oppure applica il campionamento.

### Cache {#cache}

Il singolo miglior vantaggio per i servizi ad alto carico di lettura. `titan-cache` con il livello LRU:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` accetta `ttl` in **secondi** (non millisecondi) e un `keyGenerator` per la chiave di cache. Un cache hit rate del 95% riduce il carico sul database di 20×. Vale lo sforzo.

## Misurazione {#measuring}

Non puoi ottimizzare ciò che non misuri.

### Latenza per metodo {#per-method-latency}

Quando un metodo di servizio è annotato con `@TrackMetrics` da `@omnitron-dev/titan-metrics`, `titan-metrics` emette un istogramma `rpc_request_duration_seconds` (etichettato per `method`) insieme a `rpc_requests_total`. Osserva i percentili p99 / p99.9 — le medie nascondono il comportamento della coda.

### Profilazione per chiamata {#per-call-profiling}

Per un metodo specifico che risulta lento, avvolgi le sotto-operazioni in span figli in modo che il contesto di traccia si propaghi a ciascuna di esse:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` restituisce un `TraceContext` figlio; `withTrace` lo installa per il lavoro racchiuso al suo interno. Il livello di tracciamento di Titan è solo di propagazione — la misurazione temporale e l'esportazione degli span provengono da un livello di telemetria (il modulo relay o un sink OTel) sovrapposto ad esso, che è ciò che mostra dove viene impiegato il tempo.

### Profilazione a livello di processo {#process-level-profiling}

Node.js dispone di profilazione CPU integrata:

```bash
node --prof src/main.js
```

Usala per individuare le funzioni più onerose in tutta l'applicazione. Combinala con `--prof-process` per ottenere un output leggibile.

Per una profilazione sicura in produzione, usa `clinic.js` o `0x`.

## Scalabilità verticale vs orizzontale {#scaling-vertically-vs-horizontally}

Una singola applicazione Titan può gestire comodamente diverse migliaia di chiamate al secondo su una macchina modesta. Quando ti serve di più:

- **Verticalmente.** Macchina più potente, più worker tramite `titan-pm`.
- **Orizzontalmente.** Più istanze dietro un load balancer.

Entrambe le opzioni sono valide. Il framework è stateless per impostazione predefinita (i singleton mantengono l'infrastruttura, non lo stato della richiesta); la scalabilità orizzontale è la strada più semplice.

## Anti-pattern {#anti-patterns}

- **Ottimizzazione prematura.** Non ottimizzare ciò che non hai misurato.
- **Mettere tutto in cache.** Aggiunge complessità e bug di invalidazione della cache. Metti in cache solo i percorsi critici.
- **Threading dentro Node.** Usa i worker thread tramite `titan-pm` per il vero lavoro CPU-bound. Non usare `Worker` direttamente nel codice dei servizi.
- **Un unico stato Singleton gigante.** Una cache da 1 GB in un singleton corrisponde a 1 GB di heap. Usa una cache esterna (livello Redis) o una LRU limitata.

## Leggi anche {#read-also}

- [titan-cache](../modules/cache) — strategie di caching.
- [titan-pm](../modules/pm) — pool di worker per carichi CPU-bound.
- [Resilienza / Timeout](../resilience/timeout.md) — chiamate esterne limitate.

[Best practice](/it/docs/titan/best-practices) raggruppa le guide su struttura dei servizi, errori, osservabilità e prestazioni.
