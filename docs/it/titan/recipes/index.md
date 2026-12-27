---
sidebar_position: 1
id: "it/titan/recipes/index"
slug: "/it/docs/titan/recipes"
title: "Ricette"
description: "Composizioni multi-modulo end-to-end per backend comuni."
locale: "it"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Ricette {#recipes}

Le pagine dei singoli moduli spiegano cosa fa ciascun modulo. Questa sezione
mostra come si **compongono** — stack reali per le architetture backend più
comuni, con configurazioni `forRoot` complete e il collegamento tra moduli che
li fa funzionare insieme.

Ogni ricetta si legge dall'alto verso il basso: scegli quella corrispondente al
tuo carico di lavoro, copia l'`AppModule`, sostituisci i valori delle variabili
d'ambiente e rilascia in produzione.

## Ricette {#recipes-1}

| Ricetta                                                                      | Caso d'uso                                                            |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Stack di servizi API](./api-service.md)                                     | API pubblica HTTP / WS: auth, database, cache, rate limiting, health, metriche |
| [Flotta di worker](./worker-fleet.md)                                        | Job in background tra pod: process manager, lock distribuito, scheduler, metriche |
| [Stack di osservabilità](./observability-stack.md)                           | Log / metriche / trace / health, inviati tramite il relay            |
| [Pipeline di notifiche](./notifications-pipeline.md)                         | Producer → coda → worker → canali, con rate limit + preferenze       |
| [SaaS multi-tenant](./multi-tenant-saas.md)                                  | Database isolato con RLS, iniezione contestuale, rate limit per tenant |

## Come leggere una ricetta {#how-to-read-a-recipe}

Ogni ricetta ha la stessa struttura:

1. **Struttura** — che tipo di backend è e quando sceglierlo.
2. **Diagramma architetturale** — i moduli coinvolti e come si scambiano i dati.
3. **`AppModule`** — il modulo radice canonico con ogni `forRoot`
   necessario.
4. **Note di collegamento tra moduli** — i dettagli non ovvi: quale token del
   modulo A viene consumato dal modulo B, quale ordine conta, quali valori di
   configurazione devono concordare.
5. **Checklist di produzione** — cosa verificare prima del rilascio.

## Mappa delle dipendenze dei moduli {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Usa questa mappa per pianificare il tuo stack: parti dal carico di lavoro
(API / worker / notifiche) e segui le dipendenze.
