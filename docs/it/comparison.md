---
sidebar_position: 2
id: "it/comparison"
slug: "/it/docs/comparison"
title: "Confronto con le alternative"
description: "Valuta l'architettura Omnitron rispetto ai requisiti di un'applicazione esistente."
locale: "it"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# Confronto con le alternative {#vs-alternatives}

Usa i requisiti dell'applicazione per confrontare gli stack. I contratti seguenti descrivono Omnitron stesso; non stabiliscono l'origine del suo design né una relazione storica con altri progetti. API simili non costituiscono prova di derivazione.

Se stai migrando da una di queste soluzioni, le [guide alla migrazione](./titan/migrations) coprono gli aspetti meccanici. Questa pagina riguarda l'**idoneità**.

## Quadro generale {#the-big-picture}

Omnitron è organizzato attorno a responsabilità distinte:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan compone i provider e gli hook del ciclo di vita dell'applicazione. Netron espone i metodi dei servizi attraverso i trasporti configurati. Omnitron gestisce i processi dell'applicazione e fornisce API operative. Un'applicazione Titan può essere eseguita senza il demone Omnitron. Consulta [architettura](./foundations/architecture.md) per i confini tra i pacchetti.

## Confronto con NestJS {#vs-nestjs}

Quando valuti un'applicazione che utilizza NestJS, mappa esplicitamente i suoi contratti su Titan invece di dare per scontato che decoratori con nomi simili siano compatibili.

| Aspetto | Contratto Omnitron | Verifica per la migrazione |
| --- | --- | --- |
| Injection | Token Nexus, provider e scope | Visibilità dei provider e contesto della richiesta |
| Composizione dell'applicazione | Moduli Titan e factory dinamiche | Ordine di inizializzazione e arresto |
| Esposizione dei servizi | Servizi Netron e metodi pubblici | Contratto client, trasporto e autenticazione |
| Validazione | Decoratori di validazione e schemi Titan | Validazione di input/output e traduzione degli errori |
| Infrastruttura | [moduli Titan](./titan/modules) opt-in | Opzioni effettive, adattatori e titolarità delle connessioni |
| Operazioni | Demone Omnitron opzionale | Configurazione dei processi e requisiti di deployment |

Non è implicita alcuna classifica in termini di footprint o throughput. Misura lo stesso carico di lavoro con le dipendenze, i trasporti e le impostazioni di produzione che l'applicazione utilizzerà.

### Scegli NestJS quando… {#pick-nestjs-when}

Mantenere un'applicazione NestJS esistente può evitare una migrazione quando il suo comportamento attuale soddisfa già i requisiti. Fai un inventario delle sue integrazioni e procedure operative prima di stimare una sostituzione.

### Scegli Omnitron quando… {#pick-omnitron-when}

Valuta Titan quando l'applicazione necessita dei suoi contratti di moduli/DI, del modello a servizi di Netron o del controllo dei processi di Omnitron. Testa un endpoint rappresentativo e il relativo percorso di avvio/arresto prima di migrare il resto.

→ Migrazione: [da NestJS](./titan/migrations/from-nestjs.md)

## Confronto con tRPC {#vs-trpc}

Per un progetto che utilizza tRPC, confronta il contratto di servizio e i requisiti dei client. I client Netron utilizzano interfacce di servizio TypeScript condivise; la configurazione del trasporto, l'autenticazione e la serializzazione restano parti esplicite dell'applicazione.

| Aspetto | Percorso Netron/Titan da valutare |
| --- | --- |
| Contratto | Interfacce di servizio condivise e metodi pubblici |
| Trasporti | Implementazioni HTTP, WebSocket, TCP e Unix; verifica la funzionalità richiesta sul trasporto selezionato |
| Streaming | Chiamate in streaming supportate e comportamento di cancellazione |
| Autenticazione | Autenticazione Netron configurata più autorizzazione applicativa |
| Client React | Provider, hook e query cache di `netron-react` |
| Composizione lato server | Netron standalone o servizi gestiti da Titan |

Consulta [Netron](./titan/netron.md) e [integrazione React](./frontend/netron/react.md). Queste sono scelte architetturali, non dichiarazioni di compatibilità con le API di tRPC.

### Scegli tRPC quando… {#pick-trpc-when}

Per un'applicazione tRPC esistente, valuta se cambiare il confine RPC risolve un requisito concreto. Includi client hook, middleware, contratti di errore e subscription nei costi della migrazione.

### Scegli Omnitron quando… {#pick-omnitron-when-1}

Valuta Netron quando il suo modello a servizi o il trasporto richiesto è adatto all'applicazione. Aggiungi Titan per la DI e la gestione del ciclo di vita, quindi seleziona i moduli infrastrutturali in base al comportamento che implementano. Il demone Omnitron è una scelta operativa separata.

## Confronto con Fastify / Express / Hono {#vs-fastify--express--hono}

Confronta il contratto HTTP di cui l'applicazione ha bisogno con il contratto a metodi di servizio di Netron. Un'API orientata ai percorsi e un'interfaccia a metodi RPC hanno requisiti diversi in termini di client, autenticazione e gestione degli errori.

Omnitron non stabilisce un vantaggio di throughput o dimensione del bundle rispetto a questi progetti. Esegui un benchmark riproducibile con le stesse impostazioni di routing, validazione, serializzazione e connessione prima di formulare valutazioni sulle prestazioni.

### Scegli il server HTTP quando… {#pick-the-http-server-when}

Mantieni il confine HTTP attuale quando le sue route e i suoi middleware implementano già il contratto richiesto. Tieni conto dei client esterni che dipendono da percorsi, codici di stato, header e formati del body.

### Scegli Omnitron quando… {#pick-omnitron-when-2}

Valuta un confine di servizio Netron quando i client possono consumare metodi RPC tipizzati. Titan può gestire i provider e il ciclo di vita del servizio. Testa separatamente eventuali comportamenti HTTP personalizzati laddove l'applicazione ne abbia ancora bisogno.

## Confronto con PM2 / systemd / Docker Compose {#vs-pm2--systemd--docker-compose}

Omnitron fornisce supervisione dei processi e API RPC operative. La sua configurazione, il ciclo di vita dell'applicazione e i controlli di accesso devono essere valutati rispetto al gestore di deployment esistente; responsabilità simili nella gestione dei processi non implicano un'origine progettuale comune.

Verifica le policy di riavvio, i timeout di arresto, il passaggio delle variabili d'ambiente, la gestione dei log, i limiti delle risorse, la persistenza e il ripristino dai guasti sul percorso di deployment effettivo. La presenza di un'opzione in un tipo non ne garantisce l'applicazione a runtime.

### Scegli PM2 quando… {#pick-pm2-when}

Se un deployment utilizza attualmente PM2, fai un inventario delle definizioni dei processi e del comportamento di riavvio prima di sostituirli. Conferma che un deployment Omnitron preservi le garanzie operative specifiche su cui l'applicazione fa affidamento.

### Scegli systemd quando… {#pick-systemd-when}

Per i deployment gestiti da systemd, considera l'ordine di avvio dei servizi, le credenziali, i permessi e le policy a livello di host. La supervisione delle applicazioni e la gestione dei servizi del sistema operativo sono responsabilità separate che possono coesistere.

### Scegli Docker Compose / k8s quando… {#pick-docker-compose--k8s-when}

Per i deployment basati su container, mantieni espliciti i requisiti di rete dei container, volumi e orchestrazione. Verifica come il proprietario del processo Omnitron e l'orchestratore dei container interagiscono durante l'avvio, il riavvio e l'arresto.

### Scegli Omnitron quando… {#pick-omnitron-when-3}

Valuta Omnitron quando le applicazioni necessitano delle sue API di registrazione, controllo dei processi, ispezione e operatività. Esegui il normale percorso di deployment e ripristino; una singola chiamata RPC diretta riuscita non è sufficiente a convalidare la supervisione.

## Confronto con il tipico "stack TypeScript moderno" {#vs-the-typical-modern-typescript-stack}

Mappa ogni responsabilità dell'applicazione in modo indipendente:

| Responsabilità | Pacchetto o integrazione di competenza dell'applicazione |
| --- | --- |
| DI e ciclo di vita | Nexus e Titan |
| RPC dei servizi | Netron |
| Stato client React | `netron-react` |
| Componenti UI | Prism |
| Integrazione database | `titan-database`, Kysely e Kysera |
| Verifica JWT / token di risorsa | `titan-auth`; i flussi di login/sessione/OAuth richiedono codice applicativo |
| Infrastruttura | Moduli Titan selezionati e relativi adattatori configurati |
| Operazioni sui processi | Demone Omnitron e client |

La composizione dei pacchetti non collega automaticamente l'autenticazione, l'invalidazione della cache, gli endpoint di health check o i backend di telemetria esterni. Esamina ciascun confine di integrazione nella [mappa dei moduli](./titan/modules/module-map.mdx).

## Compromessi onesti {#honest-tradeoffs}

L'utilizzo di questi pacchetti introduce contratti che l'applicazione deve gestire in prima persona: interfacce di servizio, visibilità della DI, comportamento del trasporto e pulizia del ciclo di vita. Potrebbero essere necessari adattatori per database, provider di notifiche o sink di telemetria esistenti.

Consulta le pagine dei moduli per il comportamento implementato e le lacune note. Non esiste alcuna garanzia generalizzata che ogni opzione dichiarata sia attiva, che ogni backend sia persistente o che ogni decoratore sia collegato automaticamente. Le prestazioni, il footprint e l'idoneità al deployment richiedono riscontri concreti dall'applicazione prevista.

## Vedi anche {#see-also}

- [Migrazione / da NestJS](./titan/migrations/from-nestjs.md)
- [Migrazione / da Express](./titan/migrations/from-express.md)
- [Migrazione / da prom-client](./titan/migrations/from-prom-client.md)
- [Principi](./foundations/principles.md) — perché questo stack è strutturato così
- [Architettura](./foundations/architecture.md) — la composizione dei livelli
