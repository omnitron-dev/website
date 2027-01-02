---
sidebar_position: 5
id: "it/deployment/bare-metal"
slug: "/it/docs/deployment/bare-metal"
title: "Linux con systemd"
description: "Identifica lo scope del servizio, prepara la supervisione e verifica un rilascio su un host o una VM Linux."
locale: "it"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# Eseguire Omnitron su Linux con systemd {#run-omnitron-on-linux-with-systemd}

Inizia dall'account di servizio e dalla relativa directory di istanza. Su un host esistente,
ispeziona l'installazione corrente prima di modificare unità, runtime o selezione delle
applicazioni. Conserva le build dei ruoli correnti e gli ID di rilascio delle applicazioni per il ripristino.

## Topologia {#topology}

In [modalità residente](../omnitron/architecture.md#component-map), systemd supervisiona
l'owner e il guardian. Il guardian supervisiona il backend. L'owner esegue i
processi applicativi, che possono sopravvivere a un handoff compatibile del backend.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Verifica la modalità effettiva con `omnitron status`. Un demone standalone può avere un
singolo servizio. Utilizza le informazioni sui ruoli riportate dalla tua installazione.

## Prerequisiti {#prerequisites}

- Verifica i [requisiti di runtime](../getting-started/installation.md#prerequisites)
  per la CLI e le applicazioni.
- Scegli un account e una directory di istanza persistente. Usa la stessa variabile
  `OMNITRON_HOME` quando ispezioni tale istanza.
- Controlla lo spazio su disco per il nuovo runtime, il rilascio conservato e i dati di ripristino.
  Conferma che l'account di servizio possa leggere la configurazione dell'applicazione.

```bash
node --version
omnitron --version
omnitron service status
```

## Distribuire la build {#ship-the-build}

Compila e qualifica l'applicazione su un target compatibile.
[Prepara il rilascio](../omnitron/releases.md#deploy-a-qualified-release)
sul controller e verificane il destinatario. Un rilascio applicativo e il
runtime di Omnitron hanno identità e procedure di aggiornamento distinte.

## Scegliere lo scope del servizio {#systemd-unit}

| Scope | Directory delle unità | Confine operativo |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Gestito dallo user manager dell'account di servizio |
| `system` | `/etc/systemd/system/` | Installazione a livello di host con revisione amministrativa |

Per un'installazione residente esistente con un runtime sigillato selezionato, prepara
le definizioni di servizio proposte nello scope desiderato. Questo esempio utilizza
lo user manager. La preparazione scrive un piano e lascia inalterati i processi in esecuzione.

```bash
omnitron service install --scope user --prepare
```

Verifica gli hash del runtime, lo scope e l'identità dell'istanza. Un owner selezionato
in modo indipendente deve soddisfare i requisiti del backend. Per un host Debian o Ubuntu x86-64
pulito, puoi pubblicare una distribuzione Linux x64 `v24.10.0` verificata sul
controller con `pnpm exec xec publish-initial-runtime` ed eseguire
**Nodes → Install Omnitron** nella Console (che crea l'account bloccato `omnitron`
in `/var/lib/omnitron-node`, installa i pacchetti OS mancanti, abilita
systemd linger ed entrambe le unità `/etc/systemd/system`, verifica tutti e tre i ruoli
e registra gli aggiornamenti gestiti senza richiedere Node, npm o un checkout sul
target). In alternativa, per effettuare il provisioning manuale di un host Linux vuoto come
slave di sistema residente con account dedicato, inizializza solo la
policy dello slave residente (`omnitron service initialize-system-slave --check` poi
`<review>`), esegui `omnitron service install --scope system --prepare`, pubblica
il primo record privato di supervisione (`omnitron service publish-initial-system-plan
--check` poi `<review>`) e fai in modo che l'amministratore root esamini e installi
la coppia di unità `/etc/systemd/system` arrestate con `omnitron service
system-pair-initial review|install|observe --publication <base64url>` in un ambiente
pulito. Su uno slave di sistema iniziale intatto senza Docker e senza
workload, `omnitron health` segnala Docker come `not-required` finché non viene introdotto Docker o un
workload; se rootless Docker è già in esecuzione per l'account di servizio,
la prima preparazione di sistema registra il relativo socket `DOCKER_HOST` verificato. Consulta
[preparazione dei servizi e coppie di sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) e
[distribuzione su sistemi Linux](../omnitron/cluster.md#linux-system-delivery) per i
passaggi dedicati all'account Linux e all'amministratore.

## Abilitazione e verifica {#enable--start}

Per lo scope utente indicato sopra, l'installazione utilizza `omnitron service install --scope user`.
Installa solo dopo aver esaminato il piano e completato qualsiasi arresto necessario.
Se hai fornito un hash dell'owner durante la preparazione, fornisci lo stesso hash all'installazione.
Mantieni disponibili il piano precedente e il runtime fino all'accettazione.

Rileggi il risultato sotto lo stesso account.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Per lo scope di sistema, ispeziona il system manager senza `--user`. Fai corrispondere i commit di owner,
guardian e backend al piano. Indaga su qualsiasi osservazione mancante o obsoleta dell'owner
prima di modificare le applicazioni.

## Configurazione del database {#database-setup}

Identifica il database e il volume utilizzati da ciascun servizio. Confronta lo schema
live con la [cronologia delle migrazioni](../omnitron/releases.md#inspect-migration-provenance).
Testa il ripristino su una copia isolata prima di accettare una modifica allo schema.

## Reverse proxy {#reverse-proxy-nginx}

Instrada l'hostname pubblico verso il gateway applicativo previsto. Mantieni privato il
listener di gestione. Verifica una normale richiesta utente tramite la rotta pubblica
e un controllo di readiness separato per ciascuna dipendenza.

## Certificati TLS {#tls-via-lets-encrypt}

Utilizza il provider di certificati configurato per il tuo ingress. Conferma l'hostname,
la catena e il percorso di rinnovo dall'esterno dell'host dopo una modifica al proxy.

## Aggiornamento {#updating}

| Modifica | Procedura |
| --- | --- |
| Codice applicativo | [Esamina e avvia un rilascio](./index.md#preview-the-change) |
| Solo backend | Verifica [identità dei ruoli e handoff](../omnitron/architecture.md#component-map) e assicurati che le generazioni delle applicazioni sopravvivano |
| Owner o guardian | Esamina le definizioni dei servizi, i tempi di inattività, i dati conservati e il piano di rollback prima di sostituire i ruoli |

Se la gestione si disconnette, [ispeziona il tentativo esistente](../omnitron/releases.md#remote-start-evidence)
prima di emettere una seconda modifica. Un nuovo owner potrebbe dover verificare o reinstallare
gli artefatti applicativi selezionati. Conferma il deployment sul destinatario.

## Backup {#backups}

Controlla la [pianificazione e i risultati effettivi dei backup](../omnitron/cli.md#backups)
sul demone responsabile di ciascun database. Includi i volumi esterni nel
piano di ripristino. Un solo cambio di rilascio non può ripristinare il contenuto del database.

## Fleet multi-server {#multi-server-fleet}

Per ciascun host, esegui i [controlli di stato remoti](../omnitron/cli.md#check-a-running-node)
e registra i ruoli correnti. Usa il [flusso di lavoro Fleet](../omnitron/cli.md#fleet-operations)
per le modifiche al runtime sui nodi registrati.

## Monitoraggio {#monitoring}

Confronta lo stato dei servizi con `omnitron stack status example test` per il
progetto e lo stack registrati. Ispeziona lo stesso intervallo temporale nei log
applicativi e nel journal. Per i servizi utente, esegui il comando seguente.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Fai l'inventario dei listener effettivi e dei client consentiti su questo host. Verifica che
solo l'ingress previsto sia raggiungibile pubblicamente e che la rotta di gestione
funzioni dal controller.

## Checklist di hardening {#hardening-checklist}

- Controlla l'identità del servizio e i permessi sui suoi file di stato e delle credenziali.
- Mantieni i segreti fuori dagli archivi applicativi e dai log.
- Verifica che il runtime conservato e il rilascio precedente siano ancora disponibili.
- Testa un ripristino con i dati che gli utenti avrebbero scritto dopo il deployment.

## Quando scegliere un host Linux {#when-bare-metal-beats-dockerk8s}

Scegli questo modello quando il tuo team gestisce l'host, lo storage, l'ingress e il
ripristino. Se un orchestratore possiede già le repliche applicative, utilizza i suoi
controlli di ciclo di vita e di integrità per quei workload.

## Vedi anche {#see-also}

- [Checklist di deployment](./index.md)
- [Operazioni su progetti e stack](../omnitron/projects.md)
- [Backup e ripristino dei dati](../omnitron/cli.md#backups)
