---
sidebar_position: 1
id: "it/titan/overview"
slug: "/it/docs/titan/overview"
title: "Framework Titan"
description: "Un framework backend TypeScript componibile — DI, ciclo di vita, validazione e un piano RPC indipendente dal trasporto."
locale: "it"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Framework Titan {#titan-framework}

Titan è **il framework backend**. Viene eseguito all'interno della tua applicazione Node.js
e può essere avviato direttamente con `node dist/main.js`. Installa le sue dipendenze
di runtime e fornisci la configurazione e l'infrastruttura richieste dai moduli
scelti. Il deployment in produzione richiede inoltre le procedure applicative di
readiness, sicurezza, migrazione dei dati e ripristino; consulta la guida alla
[prontezza per la produzione](../deployment/production-readiness.md).

> **Titan è autosufficiente.** [Omnitron](../omnitron/overview.md)
> è un livello opzionale separato costruito al di sopra — utile per flotte multi-app,
> console web, provisioning dichiarativo dell'infrastruttura e server MCP per agenti
> AI. Per un singolo servizio backend non ne hai bisogno. Consulta
> [Confronto tra Titan e Omnitron](../foundations/titan-vs-omnitron.md) per
> il confine esatto.

È volutamente compatto nel nucleo ed esteso in superficie:
un kernel applicativo focalizzato affiancato da un ricco catalogo di moduli
opzionali.

## Cos'è Titan {#what-titan-is}

Un framework backend ti offre quattro cose che altrimenti dovresti costruire manualmente:

1. **Un modo per dichiarare la struttura** — quali servizi esistono, come dipendono
   l'uno dall'altro, quando si avviano e quando si arrestano.
2. **Un modo per esporli** — in rete, dietro autenticazione,
   con osservabilità integrata.
3. **Un modo per gestirli in esercizio** — configurazione, logging, health check, metriche,
   tracce, attività pianificate.
4. **Un modo per gestire il ripristino** — errori tipizzati, arresto controllato (graceful shutdown),
   retry, circuit breaker, lock.

Titan fornisce tutti e quattro gli aspetti con un nucleo volutamente minimale
(`Application`, `Container`, `Lifecycle`) e una libreria di moduli
che si compongono nel runtime di cui hai effettivamente bisogno.

## Cosa non è Titan {#what-titan-is-not}

- **Non è un runtime "tuttofare".** I moduli sono pacchetti di workspace
  installabili separatamente. Puoi eseguire un'app Titan anche con uno solo di essi.
- **Non è privo di convenzioni.** Titan adotta scelte precise sull'esplicitezza:
  provider dichiarati e responsabilità esplicita del ciclo di vita. Il contesto della richiesta
  utilizza `AsyncLocalStorage` laddove le API di trasporto e autenticazione lo richiedano.
- **Non è un'API di decoratori intercambiabile.** Nexus fornisce la dependency
  injection di Titan; Titan e Netron definiscono i propri contratti di modulo,
  ciclo di vita e servizio. Verifica tali confini quando migri un'applicazione esistente.
  La [guida alla migrazione da NestJS](./migrations/from-nestjs.md) mappa le API;
  le somiglianze non implicano la stessa provenienza progettuale. Consulta la pagina sulla
  [compatibilità](../reference/compatibility.md) per il supporto dei runtime.

## Il modello mentale {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Il kernel `Application` possiede il container, il ciclo di vita e l'event
bus. I moduli registrano i provider nel container. I servizi sono provider
che si registrano anche presso Netron. Netron li espone sui diversi
trasporti. I middleware avvolgono ogni chiamata.

Tutto qui. Tutto il resto — i moduli opzionali dell'ecosistema, i decoratori
di validazione, gli helper per la resilienza — è costruito sopra queste quattro
primitive.

## Cosa copre questa sezione {#what-this-section-covers}

Questa è la sezione di riferimento per Titan stesso. È densa, tecnica
e presuppone che tu abbia letto l'[introduzione](../intro.md) e completato la
[guida rapida](../getting-started/quickstart.md).

| Area                                                          | Quando leggerla                                       |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| [Concetti](./concepts/design-principles.md)                   | Prima di progettare un nuovo sistema basato su Titan  |
| [Applicazione](./application/bootstrap.md)                    | Quando avvii, arresti o supervisioni un'applicazione  |
| [Moduli](./modules-system/defining-modules.md)                | Quando organizzi i servizi in unità riutilizzabili    |
| [Dependency Injection](./di/overview.md)                      | Quando devi controllare come vengono istanziati i componenti |
| [Decoratori](./decorators/index.md)                           | Riferimento per ogni decoratore fornito dal framework |
| [Validazione](./validation/overview.md)                       | Quando gli input attraversano un confine di attendibilità |
| [Errori](./errors/overview.md)                                | Quando ti servono errori tipizzati e classificabili   |
| [Netron RPC](./netron.md)                                     | Quando esponi servizi in rete                         |
| [Configurazione](./configuration/overview.md)                 | Quando il runtime deve leggere le impostazioni        |
| [Logging](./logging/overview.md)                              | Quando ti servono log strutturati e consapevoli del contesto |
| [Tracing](./tracing.md)                                       | Quando correli il lavoro tra più servizi              |
| [Resilienza](./resilience/overview.md)                        | Quando ti proteggi da guasti parziali                 |
| [Testing](./testing/overview.md)                              | Quando scrivi test rapidi e deterministici             |
| [Best practice](./best-practices/structuring-services.md)     | Quando vuoi che il team converga su convenzioni condivise |
| [Catalogo dei moduli](./modules/index.mdx)                    | Moduli pubblici e relative integrazioni               |

## Versionamento e confini pubblici {#versioning-and-public-boundaries}

Titan è in versione pre-1.0. Usa gli entry point dichiarati dei pacchetti, fissa le versioni
e verifica gli aggiornamenti rispetto ai contratti consumati dalla tua applicazione. Una
release minor può modificare un contratto pubblico. Consulta la guida alla [compatibilità](../reference/compatibility.md).

L'[indice delle API](../reference/api-index.mdx) ricava i percorsi di importazione dai manifest
dei pacchetti e i simboli dagli export TypeScript. I file sorgente non raggiungibili tramite
tali entry point sono dettagli implementativi. Una semplice annotazione nel sorgente
non rende supportato un import profondo arbitrario.

Continua a leggere: [Principi di progettazione](./concepts/design-principles.md).
