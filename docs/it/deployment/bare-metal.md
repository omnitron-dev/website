---
sidebar_position: 5
id: "it/deployment/bare-metal"
slug: "/it/docs/deployment/bare-metal"
title: "Linux con systemd"
description: "Identifica l'ambito del servizio, prepara la supervisione e verifica un rilascio su un host o una VM Linux."
locale: "it"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Eseguire Omnitron su Linux con systemd {#run-omnitron-on-linux-with-systemd}

Inizia dall'account di servizio e dalla relativa directory dell'istanza. Su un host esistente,
ispeziona l'installazione corrente prima di modificare le unit, il runtime o la selezione
dell'applicazione. Conserva le build dei ruoli correnti e gli ID di rilascio dell'applicazione per il ripristino.

## Topologia {#topology}

In [modalità residente](../omnitron/architecture.md#component-map), systemd supervisiona
l'owner e il guardian. Il guardian supervisiona il backend. L'owner esegue i processi
applicativi, che possono sopravvivere a un passaggio di consegne compatibile del backend.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Verifica la modalità effettiva con `omnitron status`. Un demone standalone può avere un
singolo servizio. Usa le informazioni sui ruoli riportate dalla tua installazione.

## Prerequisiti {#prerequisites}

- Verifica i [requisiti di runtime](../getting-started/installation.md#prerequisites)
  per la CLI e le applicazioni.
- Scegli un account e una directory dell'istanza persistente. Usa lo stesso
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
sul controller e verificane il destinatario. Un rilascio applicativo e il runtime
di Omnitron hanno identità e procedure di aggiornamento separate.

## Scegliere un ambito di servizio {#systemd-unit}

| Ambito | Directory delle unit | Confine operativo |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Gestito dal user manager dell'account di servizio |
| `system` | `/etc/systemd/system/` | Installazione a livello di host con revisione amministrativa |

Per un'installazione residente esistente con un runtime sigillato selezionato, prepara
le definizioni di servizio proposte nell'ambito previsto. Questo esempio utilizza
il user manager. La preparazione scrive un piano e lascia inalterati i processi in esecuzione.

```bash
omnitron service install --scope user --prepare
```

Verifica gli hash del runtime, l'ambito e l'identità dell'istanza. Un owner selezionato
in modo indipendente deve soddisfare i requisiti del backend. Per un host Linux vuoto in fase
di provisioning come slave di sistema residente con account dedicato, inizializza solo la
policy dello slave residente (`omnitron service initialize-system-slave --check` poi
`<review>`), esegui `omnitron service install --scope system --prepare`, pubblica
il primo record privato di supervisione (`omnitron service publish-initial-system-plan
--check` poi `<review>`) e fai in modo che l'amministratore root esamini e installi
la coppia di unit `/etc/systemd/system` arrestate con `omnitron service
system-pair-initial review|install|observe --publication <base64url>` in un ambiente
pulito. Consulta [preparazione del servizio e coppie di
sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) e
[distribuzione di sistema Linux](../omnitron/cluster.md#linux-system-delivery) per i
passaggi relativi all'account Linux dedicato e all'amministratore.

## Abilitare e verificare {#enable--start}

Per l'ambito user indicato sopra, l'installazione utilizza `omnitron service install --scope user`.
Esegui l'installazione solo dopo aver esaminato il piano e completato qualsiasi arresto richiesto.
Se hai fornito un hash dell'owner durante la preparazione, fornisci lo stesso hash in fase di installazione.
Mantieni disponibili il piano e il runtime precedenti fino all'accettazione.

Rileggi il risultato con lo stesso account.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Per l'ambito system, ispeziona il gestore di sistema senza `--user`. Verifica che i commit di owner,
guardian e backend corrispondano al piano. Indaga su qualsiasi osservazione dell'owner mancante o
obsoleta prima di modificare le applicazioni.

## Configurazione del database {#database-setup}

Identifica il database e il volume utilizzati da ciascun servizio. Confronta lo schema
attivo con la [cronologia delle migrazioni](../omnitron/releases.md#inspect-migration-provenance).
Testa il ripristino su una copia isolata prima di accettare una modifica allo schema.

## Reverse proxy {#reverse-proxy-nginx}

Instrada il nome host pubblico verso il gateway applicativo previsto. Mantieni privato il
listener di gestione. Verifica una normale richiesta utente attraverso la rotta pubblica
e un controllo di readiness separato per ciascuna dipendenza.

## Certificati TLS {#tls-via-lets-encrypt}

Usa il provider di certificati configurato per il tuo ingress. Conferma il nome host,
la catena e il percorso di rinnovo dall'esterno dell'host dopo una modifica al proxy.

## Aggiornamento {#updating}

| Modifica | Procedura |
| --- | --- |
| Codice applicativo | [Esamina e avvia un rilascio](./index.md#preview-the-change) |
| Solo backend | Verifica [identità dei ruoli e passaggio di consegne](../omnitron/architecture.md#component-map) e accertati che le generazioni applicative sopravvivano |
| Owner o guardian | Esamina definizioni di servizio, tempi di fermo, dati conservati e piano di rollback prima di sostituire i ruoli |

Se la gestione si disconnette, [ispeziona il tentativo esistente](../omnitron/releases.md#remote-start-evidence)
prima di inviare una seconda modifica. Un nuovo owner potrebbe dover verificare o reinstallare
gli artefatti applicativi selezionati. Conferma il deployment sul destinatario.

## Backup {#backups}

Controlla la [pianificazione e i risultati effettivi dei backup](../omnitron/cli.md#backups)
sul demone responsabile di ciascun database. Includi i volumi esterni nel piano di
ripristino. Un cambio di rilascio da solo non può ripristinare i contenuti del database.

## Flotta multi-server {#multi-server-fleet}

Per ogni host, esegui i [controlli di stato remoti](../omnitron/cli.md#check-a-running-node)
e registra i ruoli correnti. Usa il [flusso di lavoro Fleet](../omnitron/cli.md#fleet-operations)
per le modifiche al runtime tra i nodi registrati.

## Monitoraggio {#monitoring}

Confronta lo stato del servizio con `omnitron stack status example test` per il
progetto e lo stack registrati. Ispeziona lo stesso intervallo temporale nei log
dell'applicazione e nel journal. Per i servizi user, esegui il comando seguente.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Fai un inventario dei listener effettivi e dei client consentiti su questo host. Verifica che
solo l'ingress previsto sia raggiungibile pubblicamente e che la rotta di gestione
funzioni dal controller.

## Checklist di hardening {#hardening-checklist}

- Verifica l'identità del servizio e i permessi sui suoi file di stato e di credenziali.
- Mantieni i segreti fuori dagli archivi applicativi e dai log.
- Verifica che il runtime conservato e il rilascio precedente siano ancora disponibili.
- Testa un ripristino con i dati che gli utenti avrebbero scritto dopo il deployment.

## Quando scegliere un host Linux {#when-bare-metal-beats-dockerk8s}

Scegli questo modello quando il tuo team gestisce l'host, lo storage, l'ingress e il
ripristino. Se uno scheduler possiede già le repliche applicative, usa i suoi controlli
di ciclo di vita e integrità per quei carichi di lavoro.

## Vedi anche {#see-also}

- [Checklist di deployment](./index.md)
- [Operazioni su progetti e stack](../omnitron/projects.md)
- [Backup e ripristino dei dati](../omnitron/cli.md#backups)
