---
sidebar_position: 2
id: "it/foundations/architecture"
slug: "/it/docs/foundations/architecture"
title: "Architettura full-stack"
description: "Come Omnitron integra backend, comunicazione, interfacce, documentazione e operazioni all'interno di un'infrastruttura sotto il tuo controllo."
locale: "it"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Una piattaforma unica, dall'applicazione alle operazioni {#one-platform-from-application-to-operation}

Omnitron è uno stack completo con confini espliciti. Puoi sviluppare
un'applicazione, connettere i suoi client, documentarne i contratti e gestire
i suoi processi utilizzando la stessa piattaforma. Scegli tu dove viene eseguita
e dove vengono archiviati i dati. [Privacy e proprietà](./privacy.md) spiega
perché questo rappresenta il punto di partenza della progettazione.

## I livelli {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan viene eseguito all'interno di un'applicazione. Omnitron supervisiona le applicazioni.** Netron
è il nucleo di comunicazione utilizzato a entrambi i livelli, con servizi e
permessi differenti. La sessione applicativa di un utente non concede l'accesso
alle API di gestione. Lumen pubblica la documentazione in modo indipendente;
la lettura di un manuale statico non richiede un supervisore in esecuzione.

Il diagramma delle operazioni mostra l'esecuzione residente. La guida dettagliata
sull'[architettura di nodi e flotte](../omnitron/architecture.md) spiega i
confini tra backend, owner, guardian, supervisione del sistema operativo e aggiornamenti.

## Una richiesta, end to end {#a-request-end-to-end}

1. Un'interfaccia Prism utilizza il client browser Netron, direttamente o tramite binding React.
2. Il client invia una chiamata di servizio all'endpoint HTTP o WebSocket configurato dell'applicazione.
3. Il confine del servizio autentica il chiamante, autorizza l'operazione e valida gli input in base al contratto applicativo registrato.
4. Titan risolve il servizio e le relative dipendenze; il codice applicativo esegue il lavoro.
5. Netron restituisce un risultato o un errore strutturato. I binding React aggiornano l'interfaccia.

Un'interfaccia di servizio TypeScript condivisa fornisce al chiamante i tipi a
tempo di compilazione. La validazione e l'autorizzazione a runtime richiedono comunque
i rispettivi schemi e policy configurati. I soli tipi non validano un messaggio di
rete arbitrario. La [guida rapida](../getting-started/quickstart.md) fornisce un
esempio eseguibile di registrazione e configurazione del trasporto.

Una richiesta di gestione segue un percorso separato: operatore → backend → owner o
provider di infrastruttura. Mantenere distinti questi percorsi consente ai permessi
applicativi e ai permessi infrastrutturali di evolvere in modo indipendente.

## Responsabilità dei pacchetti {#where-each-package-lives-in-this-picture}

| Livello | Pacchetto | Responsabilità |
| --- | --- | --- |
| Runtime applicativo | `@omnitron-dev/titan` | Moduli, dependency injection, ciclo di vita e Netron lato server |
| Comunicazione browser | `@omnitron-dev/netron-browser` | Trasporti RPC per browser e contratti client |
| Integrazione React | `@omnitron-dev/netron-react` | Binding per query, mutation e subscription |
| Interfaccia | `@omnitron-dev/prism` | Componenti condivisi, temi, layout e pattern di interazione |
| Conoscenza | `@omnitron-dev/lumen` e pacchetti complementari | Compilazione documenti, navigazione, ricerca locale, island interattive ed esportazioni |
| Operazioni | `@omnitron-dev/omnitron` | Progetti, stack, processi, release, infrastruttura, CLI, Console e MCP |
| Funzionalità | `@omnitron-dev/titan-*` | Moduli opzionali per database, autenticazione, pianificazione, metriche e altro |
| Primitive condivise | Pacchetti comuni, CUID, eventi, MessagePack e testing | Componenti riutilizzabili impiegati in tutta la piattaforma |

[Xec](https://xec.sh/) fornisce le fondamenta di esecuzione e automazione
utilizzate dai workflow di Omnitron. L'integrazione database di Titan utilizza
[Kysera](https://kysera.dev/) per le proprie astrazioni sui database. Questi
progetti correlati hanno proprie API e propri confini di rilascio; non richiedono
un control plane Omnitron gestito in hosting.

## Contratti trasversali {#cross-cutting-concerns}

- **Privacy:** le destinazioni configurate determinano dove vanno i dati; eseguire il
  control plane non richiede telemetria del vendor né un account cloud.
- **Sicurezza:** API tipizzate, validazione degli input, autenticazione e autorità
  sulle operazioni lavorano insieme. Una rete privata da sola non equivale a un'autorizzazione.
- **Affidabilità:** titolarità del ciclo di vita, readiness, stato durevole e risultati
  osservati del ripristino hanno contratti separati. Avviare un processo non equivale
  ad accettare un deployment sano.
- **Riutilizzo:** interfacce client, moduli server, superfici operative e documentazione
  condividono gli stessi componenti della piattaforma anziché mantenere implementazioni
  indipendenti dei propri contratti.

Consulta la [mappa del monorepo](./monorepo.md) per individuare le implementazioni e
[Titan vs Omnitron](./titan-vs-omnitron.md) per scegliere il confine di supervisione.
