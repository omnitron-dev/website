---
sidebar_position: 5
id: "it/deployment/bare-metal"
slug: "/it/docs/deployment/bare-metal"
title: "Linux con systemd"
description: "Identifica l'ambito del servizio, prepara la supervisione e verifica un rilascio su un host o una VM Linux."
locale: "it"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Eseguire Omnitron su Linux con systemd {#run-omnitron-on-linux-with-systemd}

Inizia dall'account di servizio e dalla relativa directory dell'istanza. Su un host esistente,
ispeziona l'installazione corrente prima di modificare le unit, il runtime o la selezione
dell'applicazione. Conserva le build dei ruoli attuali e gli ID di rilascio dell'applicazione per il ripristino.

## Topologia {#topology}

In [modalità residente](../omnitron/architecture.md#component-map), systemd supervisiona
l'owner e il guardian. Il guardian supervisiona il backend. L'owner esegue
i processi applicativi, che possono sopravvivere a un passaggio di consegne compatibile del backend.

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
- Scegli un account e una directory dell'istanza persistente. Usa la stessa
  `OMNITRON_HOME` quando ispezioni quell'istanza.
- Controlla lo spazio su disco per il nuovo runtime, il rilascio conservato e i dati di ripristino.
  Conferma che l'account di servizio possa leggere la configurazione dell'applicazione.

```bash
node --version
omnitron --version
omnitron service status
```

## Distribuisci la build {#ship-the-build}

Compila e qualifica l'applicazione su un target compatibile.
[Prepara il rilascio](../omnitron/releases.md#deploy-a-qualified-release)
sul controller e verificane il destinatario. Un rilascio applicativo e il
runtime Omnitron hanno identità e procedure di aggiornamento separate.

## Scegli un ambito del servizio {#systemd-unit}

| Ambito | Directory delle unit | Confine operativo |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Gestito dal user manager dell'account di servizio |
| `system` | `/etc/systemd/system/` | Installazione a livello di host con revisione amministrativa |

Per un'installazione residente esistente con un runtime sigillato selezionato, prepara
le definizioni di servizio proposte nell'ambito previsto. Questo esempio usa
lo user manager. La preparazione scrive un piano e lascia inalterati i processi in esecuzione.

```bash
omnitron service install --scope user --prepare
```

Verifica gli hash del runtime, l'ambito e l'identità dell'istanza. Un owner selezionato
in modo indipendente deve soddisfare i requisiti del backend. Consulta [preparazione del servizio e coppie di
sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) per i passaggi
relativi all'account Linux dedicato e all'amministratore.

## Abilita e verifica {#enable--start}

Per l'ambito utente sopra indicato, l'installazione usa `omnitron service install --scope user`.
Installa solo dopo aver esaminato il piano e completato qualsiasi arresto necessario.
Se hai fornito un hash dell'owner durante la preparazione, fornisci lo stesso hash all'installazione.
Mantieni disponibili il piano e il runtime precedenti fino all'accettazione.

Rileggi il risultato sotto lo stesso account.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Per l'ambito di sistema, ispeziona il gestore di sistema senza `--user`. Confronta i commit di owner,
guardian e backend con il piano. Indaga su qualsiasi rilevazione dell'owner mancante o obsoleta
prima di modificare le applicazioni.

## Configurazione del database {#database-setup}

Identifica il database e il volume usati da ciascun servizio. Confronta lo schema
attivo con la [cronologia delle migrazioni](../omnitron/releases.md#inspect-migration-provenance).
Testa il ripristino su una copia isolata prima di accettare una modifica dello schema.

## Reverse proxy {#reverse-proxy-nginx}

Instrada l'hostname pubblico verso il gateway applicativo previsto. Mantieni privato il
listener di gestione. Verifica una normale richiesta utente attraverso la rotta pubblica
e un controllo di readiness separato per ciascuna dipendenza.

## Certificati TLS {#tls-via-lets-encrypt}

Usa il provider di certificati configurato per il tuo ingress. Conferma l'hostname,
la catena e il percorso di rinnovo dall'esterno dell'host dopo una modifica al proxy.

## Aggiornamento {#updating}

| Modifica | Procedura |
| --- | --- |
| Codice dell'applicazione | [Esamina e avvia un rilascio](./index.md#preview-the-change) |
| Solo backend | Verifica [identità dei ruoli e passaggio di consegne](../omnitron/architecture.md#component-map) e accertati che le generazioni applicative sopravvivano |
| Owner o guardian | Esamina le definizioni dei servizi, i tempi di inattività, i dati conservati e il piano di rientro prima di sostituire i ruoli |

Se la gestione si disconnette, [ispeziona il tentativo esistente](../omnitron/releases.md#remote-start-evidence)
prima di emettere una seconda modifica. Un nuovo owner potrebbe dover verificare o reinstallare
gli artefatti applicativi selezionati. Conferma il deployment sul destinatario.

## Backup {#backups}

Controlla la [pianificazione e i risultati effettivi dei backup](../omnitron/cli.md#backups)
sul demone responsabile di ciascun database. Includi i volumi esterni nel
piano di ripristino. Un cambio di rilascio da solo non può ripristinare il contenuto del database.

## Flotta multi-server {#multi-server-fleet}

Per ogni host, esegui i [controlli di stato remoti](../omnitron/cli.md#check-a-running-node)
e registra i ruoli attuali. Usa il [flusso di lavoro Fleet](../omnitron/cli.md#fleet-operations)
per le modifiche al runtime sui nodi registrati.

## Monitoraggio {#monitoring}

Confronta lo stato del servizio con `omnitron stack status example test` per il
progetto e lo stack registrati. Ispeziona lo stesso intervallo temporale nei log
dell'applicazione e nel journal. Per i servizi utente, esegui il seguente comando.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Fai l'inventario dei listener effettivi e dei client consentiti su questo host. Verifica che
solo l'ingress previsto sia raggiungibile pubblicamente e che la rotta di gestione
funzioni dal controller.

## Checklist di hardening {#hardening-checklist}

- Verifica l'identità del servizio e i permessi sui suoi file di stato e delle credenziali.
- Tieni i segreti fuori dagli archivi applicativi e dai log.
- Verifica che il runtime conservato e il rilascio precedente siano ancora disponibili.
- Testa un ripristino con i dati che gli utenti avrebbero scritto dopo il deployment.

## Quando scegliere un host Linux {#when-bare-metal-beats-dockerk8s}

Scegli questo modello quando il tuo team gestisce l'host, lo storage, l'ingress e il
ripristino. Se uno scheduler possiede già le repliche dell'applicazione, usa i suoi controlli
di ciclo di vita e stato di salute per quei carichi di lavoro.

## Vedi anche {#see-also}

- [Checklist di deployment](./index.md)
- [Operazioni su progetti e stack](../omnitron/projects.md)
- [Backup e ripristino dei dati](../omnitron/cli.md#backups)
