---
sidebar_position: 4
id: "it/titan/application/health"
slug: "/it/docs/titan/application/health"
title: "Stato di salute"
description: "Liveness, readiness e aggregazione basata su indicatori."
locale: "it"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Stato di salute {#health}

Un'applicazione Titan espone tre segnali indipendenti:

| Segnale      | Domanda a cui risponde                                               | Cosa significa un fallimento                         |
| ------------ | -------------------------------------------------------------------- | ---------------------------------------------------- |
| **Liveness** | Il processo è attivo e reattivo?                                    | Riavviami                                            |
| **Readiness**| Il load balancer dovrebbe inviarmi traffico in questo momento?       | Rimuovimi dalla rotazione, lasciami in esecuzione    |
| **Healthy**  | Tutte le dipendenze su cui faccio affidamento funzionano attualmente?| Indaga; servizio possibilmente degradato             |

Il kernel espone direttamente un riepilogo aggregato: `app.health()`
restituisce un `IHealthStatus` che combina lo stato di salute di ogni modulo registrato,
mentre `app.checkHealth(moduleName)` restituisce lo stato di un singolo modulo. Una registrazione
più avanzata degli indicatori e le probe HTTP sono fornite dal
modulo dell'ecosistema [`titan-health`](../modules/health).

## Leggere lo stato di salute dall'interno dell'app {#reading-health-from-inside-the-app}

`titan-health` include un `HealthService` e registra gli indicatori presso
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

La struttura esatta del valore restituito e i nomi dei token risiedono nel
pacchetto `titan-health` — consulta il suo codice sorgente per l'API canonica.

## Indicatori {#indicators}

Un *indicatore* risponde alla domanda «questa dipendenza è sana?». L'aggregatore
raccoglie gli indicatori dalle sorgenti registrate e li combina secondo una
regola in cui prevale lo stato peggiore:

| Composizione                              | Risultato     |
| ----------------------------------------- | ------------- |
| Tutti `healthy`                           | `healthy`     |
| Almeno un `degraded`, nessun `unhealthy`  | `degraded`    |
| Almeno un `unhealthy`                     | `unhealthy`   |

`degraded` segnala un avviso; `unhealthy` segnala un controllo fallito. La readiness
decide se l'applicazione può gestire un determinato carico di lavoro. Un errore operativo
non deve trasformarsi in un semplice avviso solo perché gli altri controlli hanno esito positivo,
e un avviso deve restare visibile quando la readiness consente il traffico.

## Aggiungere un indicatore {#adding-an-indicator}

L'interfaccia dell'indicatore e l'helper di registrazione si trovano in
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

Poi registralo. Esistono due strade, e non sono equivalenti:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

L'array `indicators` istanzia le classi **senza argomenti**
(`new IndicatorClass()`), quindi `StripeHealth` registrato in quel modo
otterrebbe `stripe === undefined` e fallirebbe al primo controllo anziché in
fase di registrazione. Usalo per gli indicatori che non richiedono dipendenze; risolvi
gli altri tramite DI e passa l'istanza.

## Liveness vs readiness {#liveness-vs-readiness}

Il kernel li separa intenzionalmente. Due scenari rendono la
distinzione importante:

- **Avvio lento** — la tua app è attiva (liveness ✓) ma sta ancora riscaldando
  le cache e aprendo le connessioni alle dipendenze (readiness ✗). L'orchestratore
  dovrebbe mantenere il processo in esecuzione ma non inviargli ancora
  traffico.
- **Errore transitorio di una dipendenza** — la tua app è attiva (liveness ✓)
  e potrebbe servire risposte dalla cache (readiness ✓), ma Stripe non è raggiungibile
  (healthy ✗). L'orchestratore dovrebbe continuare a instradare il traffico; il
  sistema di monitoraggio dovrebbe attivare un avviso.

Se unisci questi segnali in un unico indicatore, l'orchestratore
riavvierà la tua app (da una situazione gestibile a un problema) al minimo singhiozzo di una dipendenza.

## Origine dei dati durante lo sviluppo {#data-origin-during-development}

L'esecuzione dal working tree e una release immutabile installata forniscono evidenze
di origine diverse. Un processo in esecuzione o una probe di integrità andata a buon fine non dimostrano
che i dati provengano da un artefatto verificato. Segnala l'origine separatamente dalla disponibilità
di database, transport e worker.

Rendi esplicita la policy di readiness dell'applicazione. Un carico di lavoro che richiede
producer verificati dovrebbe rifiutare per impostazione predefinita l'assenza di evidenze sull'origine. Uno stack di
sviluppo locale può consentire esplicitamente la readiness operativa mantenendo comunque un
avviso sull'origine. Tale scelta non deve modificare la provenienza salvata in persistenza, rietichettare i vecchi
record né ammettere osservazioni non verificate verso consumer che richiedono dati verificati.
Non dedurre questa eccezione semplicemente dal nome di un progetto o dall'assenza di una variabile
d'ambiente.

Preserva la gravità dei controlli attraverso ogni adapter: un avviso rimane un avviso nello
stato di salute del processo, nella CLI e nella Console; qualsiasi dipendenza effettivamente fallita rimane un errore.
Documenta che cosa un operatore può usare subito, quale evidenza manca e cosa
risolverebbe l'avviso. Testa entrambe le policy tramite il loader di configurazione effettivo
e l'adapter condiviso per la salute del processo.

## Route per le probe {#probe-routes}

`@omnitron-dev/titan-health` **non** monta direttamente route HTTP `/healthz` o `/readyz`
— espone invece il servizio RPC Netron `Health@1.0.0` (`live()`,
`ready()`, `check()`, ecc.). Il transport HTTP di Netron espone separatamente un
endpoint integrato `GET /health`. Per esporre probe HTTP per Kubernetes su `/healthz`
e `/readyz`, monta route HTTP gestite dall'host che delegano a `HealthService`
(`healthService.live()` e `healthService.ready()`) e mappano lo stato su HTTP
`200` / `503`.

Per Kubernetes (esempio una volta che il tuo host espone tali route):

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

## Arresto programmatico in stato unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` restituisce l'aggregato `IHealthStatus`
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
restituisce lo stato per un singolo modulo. Nota che `HealthCheck`
(`'health:check'`) è un evento riservato che il kernel non emette
autonomamente — esegui i controlli di integrità chiamando `app.health()` (ad esempio da una
probe di readiness o da un intervallo), anziché sottoscrivendoti all'evento. Questo pattern
è raro — di solito conviene che sia la probe di readiness a gestirlo in modo
trasparente — ma è disponibile quando ne hai bisogno.

## Anti-pattern {#anti-patterns}

- **Operazioni pesanti negli indicatori.** Gli indicatori vengono chiamati frequentemente
  (ogni pochi secondi per le probe di readiness). Dovrebbero essere ping
  leggeri, non test di integrazione completi.
- **Trattare ogni dipendenza come critica.** La maggior parte delle dipendenze
  dovrebbe degradare, non fallire. Una cache non disponibile non significa che non
  puoi servire richieste; significa che le servi più lentamente.
- **Ignorare la liveness.** Un processo in deadlock che continua
  a rispondere alla liveness non verrà riavviato. La liveness dovrebbe
  esercitare una parte sufficiente del percorso di richiesta per rilevare un event
  loop bloccato.
