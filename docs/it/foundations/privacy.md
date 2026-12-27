---
id: "it/foundations/privacy"
slug: "/it/docs/foundations/privacy"
title: "Privacy e titolarità"
description: "Una piattaforma full-stack self-hosted: dove risiedono codice, dati operativi, credenziali e control plane, e quali connessioni scegli di abilitare."
locale: "it"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Il tuo sistema. Il tuo perimetro. {#your-system-your-boundary}

Omnitron nasce per chi vuole sviluppare e gestire un sistema completo senza
cedere il control plane o i dati operativi a un fornitore software. Sei tu a
scegliere le macchine, lo storage, la rete e le persone abilitate ad
amministrarlo. Il control plane viene eseguito sulla tua infrastruttura.
Durante l'installazione dell'SDK, il package manager invia le richieste dei
pacchetti al [registro Omnitron](../getting-started/package-registry.md). I
download sono pubblici. Mantieni le credenziali di pubblicazione separate dagli
ambienti di installazione e di runtime.

È questa la ragion d'essere dell'intero stack. **Titan** esegue la logica
applicativa, **Netron** la connette, **Prism** ne costruisce l'interfaccia,
**Lumen** ne pubblica la documentazione e il **supervisor di Omnitron** ne
gestisce i processi e l'infrastruttura. Lo stesso sistema può funzionare su una
macchina di sviluppo, su server privati o su macchine cloud sotto la tua
amministrazione. La scelta dell'hosting resta tua.

## La privacy è un confine architetturale {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

La telemetria operativa integrata è destinata ai **tuoi operatori**: log
applicativi, metriche dei processi e cronologia dei deployment. Il relay locale
scrive sul log collector Omnitron configurato. La replica della flotta invia i
record al controller che hai configurato. Questi percorsi non richiedono alcun
account di product analytics né un endpoint di raccolta gestito da Omnitron.

Il self-hosting rende questo confine ispezionabile, ma non mantiene
automaticamente privata ogni applicazione. Il codice applicativo, le
integrazioni, il provider di hosting e le policy di rete determinano il resto
dei flussi di dati.

## Sapere dove finisce ogni tipo di dato {#know-where-each-kind-of-data-goes}

| Dati | Proprietario e destinazione | Cosa decidi tu |
| --- | --- | --- |
| Record applicativi e media | Il database e l'object storage della tua applicazione | Accesso, conservazione, crittografia e backup |
| stdout, stderr ed eventi del ciclo di vita dell'applicazione | Journal di consegna locale, log storage configurato e replica opzionale della flotta | Cosa emette l'applicazione, chi può leggerlo e per quanto tempo viene conservato |
| Metriche dei processi e cronologia di controllo | Storage del nodo e database del controller configurato | Appartenenza alla flotta, accesso e conservazione |
| Sorgenti e artefatti di rilascio | Working tree, directory di runtime installate e storage delle release configurato | Registro, macchine di build, accesso agli artefatti e selezione delle release |
| Backup | La destinazione selezionata nella tua configurazione di backup | Pianificazione, conservazione, accesso per il ripristino ed eliminazione |
| Credenziali | Il secret provider configurato e le credenziali necessarie ai processi autorizzati | Provider, chiavi, rotazione e accesso dei processi |
| Ricerca nella documentazione | L'indice di ricerca statico nel browser del lettore | Quali contenuti pubblicare; i contenuti privati devono essere esclusi prima della pubblicazione |

I record operativi possono contenere dati sensibili. Una destinazione privata
non rende sicuro registrare una password nei log. Limita la raccolta alla fonte
e concedi l'accesso diagnostico in modo consapevole. Consulta
[osservabilità](../omnitron/observability.md),
[segreti](../omnitron/cli.md#secrets-encrypted-at-rest) e
[backup](../omnitron/cli.md#backups).

## Le connessioni fanno parte del design {#connections-are-part-of-the-design}

L'esecuzione del control plane non richiede alcun contatto con un cloud
Omnitron. Altre connessioni hanno scopi specifici:

- **Installazione e provisioning** possono scaricare pacchetti, Node.js, codice
  sorgente o immagini container dai registri configurati e dai servizi di
  distribuzione upstream. Un runtime self-hosted non equivale a un installer
  offline.
- **Amministrazione remota** si connette ai nodi che registri. L'identità
  dell'host SSH e l'autorità RPC sono verifiche distinte. Un accesso SSH
  riuscito, da solo, non autorizza ogni operazione in Console.
- **Osservabilità della flotta** collega i nodi al controller e allo storage
  che configuri. Un controller può essere una workstation o un server in una
  rete di gestione; la sua collocazione non è imposta dal fornitore software.
- **Integrazioni opzionali** possono contattare servizi esterni di posta,
  storage, monitoraggio o applicativi quando configurate. Verifica le relative
  destinazioni come parte del tuo deployment.

Questo manuale distribuisce i propri font e l'indice di ricerca insieme al sito.
La ricerca viene eseguita localmente. Seguendo un link verso una sorgente
esterna si esce dal sito, e l'apertura di un esempio con mappe può contattare
il fornitore di tile selezionato da quell'esempio. Anche l'hosting statico
applica una propria policy per i log di accesso.

## Il controllo deve restare tracciabile {#control-must-remain-accountable}

Privacy, sicurezza e affidabilità rispondono a domande diverse:

| Domanda | Meccanismo |
| --- | --- |
| Chi riceve i dati? | Destinazioni di storage e di rete esplicite sotto il tuo controllo |
| Chi può modificare il sistema? | RPC autenticate, ruoli operatore, socket locali privati e identità di nodo attendibili |
| Cosa ha effettivamente modificato un'operazione? | Piani con ambito delimitato, revisioni registrate, identità di release e ricevute delle operazioni |
| Cosa sopravvive a un'interruzione del control plane? | In modalità residente, gestione indipendente delle applicazioni, journal persistenti e ripristino supervisionato del backend |
| Come ci si ripristina da un aggiornamento? | Artefatti conservati, rollback revisionato e readiness osservata; le migrazioni dei dati applicativi richiedono un piano di ripristino dedicato |

CLI, Console e integrazioni con agenti utilizzano gli stessi servizi di
backend. Un agente deve ricevere solo i permessi adeguati al proprio compito.
Collegare un agente o usare RPC tipizzate non rende affidabili le sue
istruzioni né infallibili le sue azioni. Il
[modello di accesso](../omnitron/auth-rbac.md) e gli
[ambiti delle operazioni](../omnitron/projects.md) definiscono i confini
concreti.

## Stack completo, senza adozione obbligatoria di ogni livello {#full-stack-without-mandatory-adoption-of-every-layer}

Usa la piattaforma completa quando desideri un percorso coerente dal codice
applicativo fino alla gestione operativa. Usa i singoli pacchetti quando
risolvono un problema più circoscritto: un servizio Titan può essere eseguito
direttamente sotto Node.js e un manuale Lumen può essere servito come file
statici. Per questi utilizzi il supervisor è opzionale.

La piattaforma utilizza dipendenze open source e funzionalità di sistema; non
pretende di eliminare la software supply chain né la necessità di mettere in
sicurezza l'host. La sua responsabilità è rendere espliciti e verificabili i
propri confini. La [mappa dello stack completo](./architecture.md) mostra come
si integrano i pacchetti; [all'interno di un nodo](../omnitron/architecture.md)
mostra dove risiedono controllo ed esecuzione.
