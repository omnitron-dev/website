---
sidebar_position: 4
id: "it/titan/application/health"
slug: "/it/docs/titan/application/health"
title: "Stato di salute"
description: "Liveness, readiness e aggregazione basata su indicatori."
locale: "it"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# Stato di salute {#health}

Un'applicazione Titan espone tre segnali indipendenti:

| Segnale      | Domanda a cui risponde                                           | Significato in caso di errore                       |
| ------------ | ---------------------------------------------------------------- | --------------------------------------------------- |
| **Liveness** | Il processo è attivo e reattivo?                                 | Riavviami                                           |
| **Readiness**| Il load balancer dovrebbe inviarmi traffico in questo momento?   | Rimuovimi dalla rotazione, ma lasciami in esecuzione|
| **Healthy**  | Tutte le dipendenze su cui faccio affidamento funzionano ora?    | Indaga; servizio potenzialmente degradato           |

Il kernel espone direttamente un riepilogo aggregato: `app.health()`
restituisce un `IHealthStatus` che combina lo stato di salute di ogni modulo registrato,
mentre `app.checkHealth(moduleName)` restituisce lo stato di un singolo modulo. Una
registrazione più ricca degli indicatori e i probe HTTP provengono dal modulo
dell'ecosistema [`titan-health`](../modules/health).

## Leggere lo stato di salute dall'interno dell'app {#reading-health-from-inside-the-app}

`titan-health` fornisce un `HealthService` e registra gli indicatori presso
l'applicazione. Iniettalo dove hai bisogno di leggere lo stato di salute aggregato:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

La forma esatta del valore restituito e i nomi dei token si trovano nel
pacchetto `titan-health` — consulta il relativo sorgente per l'API canonica.

## Indicatori {#indicators}

Un *indicatore* risponde alla domanda «questa dipendenza è integra?». L'aggregatore
raccoglie gli indicatori dalle sorgenti registrate e li combina con una
regola in cui prevale lo stato peggiore:

| Composizione                   | Risultato     |
| ------------------------------ | ------------- |
| Tutti `healthy`                | `healthy`     |
| Almeno un `degraded`, nessun `unhealthy` | `degraded`  |
| Almeno un `unhealthy`          | `unhealthy`   |

`degraded` segnala un avviso; `unhealthy` segnala un controllo fallito. La readiness
decide se l'applicazione può servire un determinato carico di lavoro. Un guasto
operativo non deve trasformarsi in un avviso solo perché gli altri controlli vengono superati,
e un avviso deve restare visibile quando la readiness consente il traffico.

## Aggiungere un indicatore {#adding-an-indicator}

L'interfaccia dell'indicatore e l'helper di registrazione risiedono in
`titan-health`. Tipicamente:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Quindi registralo. Esistono due percorsi, e non sono equivalenti:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

L'array `indicators` istanzia la classe **senza argomenti**
(`new IndicatorClass()`), quindi `StripeHealth` registrato in questo modo
riceverebbe `stripe === undefined` e fallirebbe al primo controllo anziché alla
registrazione. Usalo per gli indicatori che non richiedono dipendenze; risolvi gli
altri tramite DI e passa direttamente l'istanza.

## Liveness e readiness a confronto {#liveness-vs-readiness}

Il kernel mantiene intenzionalmente separati questi due concetti. Due scenari rendono
importante questa distinzione:

- **Avvio lento** — la tua app è attiva (liveness ✓) ma sta ancora scaldando
  le cache e connettendosi alle dipendenze (readiness ✗). L'orchestratore
  dovrebbe mantenere il processo in esecuzione ma non inviare ancora traffico.
- **Errore transitorio di una dipendenza** — la tua app è attiva (liveness ✓)
  e potrebbe servire risposte dalla cache (readiness ✓), ma Stripe non è raggiungibile
  (healthy ✗). L'orchestratore dovrebbe mantenere il flusso di traffico; il
  sistema di monitoraggio dovrebbe attivare un avviso.

Se unisci questi segnali in un unico indicatore, l'orchestratore
riavvierà la tua app (trasformando una situazione gestibile in un problema) ogni volta che una dipendenza ha un intoppo.

## Origine dei dati durante lo sviluppo {#data-origin-during-development}

L'esecuzione dal working tree e una release immutabile installata forniscono evidenze
di origine differenti. Un processo in esecuzione o un probe di salute riuscito non dimostra
che i dati provengano da un artefatto verificato. Segnala l'origine separatamente dalla
disponibilità di database, trasporto e worker.

Rendi esplicita la policy di readiness dell'applicazione. Un carico di lavoro che richiede
produttori verificati dovrebbe rifiutare per impostazione predefinita la mancanza di evidenza sull'origine.
Uno stack di sviluppo locale può consentire esplicitamente la readiness operativa pur mantenendo
un avviso sull'origine. Tale scelta non deve modificare la provenienza persistita, rietichettare i
record precedenti né ammettere osservazioni non verificate verso consumer che richiedono dati verificati.
Non dedurre questa eccezione semplicemente dal nome di un progetto o da una variabile d'ambiente
mancante.

Preserva la gravità del controllo attraverso ogni adapter: un avviso rimane un avviso nello
stato di salute del processo, nella CLI e nella Console; qualsiasi dipendenza effettivamente guasta
rimane un errore. Documenta ciò che un operatore può utilizzare fin da subito, quale evidenza manca e cosa
farebbe rientrare l'avviso. Testa entrambe le policy attraverso il caricatore di configurazione reale
e l'adapter condiviso per lo stato di salute del processo.

## Route dei probe {#probe-routes}

Quando `titan-health` viene caricato con il suo supporto ai probe HTTP,
espone route mappate sui tre segnali (tipicamente `/healthz`,
`/readyz`, più una variante JSON dettagliata). I nomi esatti dei percorsi e i
codici di stato sono configurati per singolo progetto — consulta `titan-health`.

Per Kubernetes (esempio):

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Arresto programmatico in caso di stato unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` restituisce l'`IHealthStatus` aggregato
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
restituisce lo stato di un singolo modulo. Nota che `HealthCheck`
(`'health:check'`) è un evento riservato che il kernel non emette
autonomamente — avvia i controlli di salute chiamando `app.health()` (ad esempio da un
probe di readiness o da un intervallo), non iscrivendoti all'evento. Questo pattern
è raro — di solito conviene lasciare che il probe di readiness gestisca questo aspetto
in modo trasparente — ma è disponibile quando serve.

## Anti-pattern {#anti-patterns}

- **Operazioni pesanti negli indicatori.** Gli indicatori vengono invocati frequentemente
  (ogni pochi secondi per i probe di readiness). Dovrebbero essere ping
  leggeri, non test di integrazione completi.
- **Trattare ogni dipendenza come critica.** La maggior parte delle dipendenze
  dovrebbe degradare, non fallire. Il fatto che una cache sia offline non significa che non
  puoi servire richieste; significa che le servi più lentamente.
- **Ignorare la liveness.** Un processo andato in deadlock che continuasse
  a rispondere al probe di liveness non verrebbe riavviato. La liveness dovrebbe
  esercitare una porzione sufficiente del percorso delle richieste per rilevare un event
  loop bloccato.
