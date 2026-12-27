---
sidebar_position: 1
id: "it/deployment/index"
slug: "/it/docs/deployment"
title: "Distribuzione"
description: "Visualizza l'anteprima di una modifica dello stack, verifica la release su ciascun processo e pianifica un ripristino che preservi le nuove scritture."
locale: "it"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Distribuire una release {#deploy-a-release}

Per uno stack Omnitron esistente, identifica la release installata e visualizza l'anteprima di quella
successiva prima di arrestare qualsiasi componente. Per una prima installazione, [scegli una destinazione](#choose-your-path)
e [registra il progetto e lo stack](../omnitron/projects.md).

## Ispezionare uno stack esistente {#inspect-a-stack}

In questi esempi, `example` è il progetto e `test` è lo stack. Sostituiscili con
i nomi registrati sul tuo controller. Questi comandi leggono soltanto lo stato.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Evidenza | Cosa indica | Controllo successivo |
| --- | --- | --- |
| Catalogo delle release | Quali build sono disponibili | Apri il manifest con `omnitron release show` e l'ID della release |
| Release selezionata | Quale build il controller intende eseguire | Confronta le generazioni di nodo, manifest e applicazione effettiva |
| Stato dei processi | Quali dipendenze rispondono ora | Esegui una chiamata alla route esposta agli utenti attraverso il gateway normale |

Un comando `release status` incompleto termina con codice `2`. Risolvi le evidenze mancanti prima
di utilizzare il risultato nell'automazione. Il [riferimento della CLI](../omnitron/cli.md#releases)
copre anche l'ispezione degli archivi installati.

## Visualizzare l'anteprima della modifica {#preview-the-change}

Scegli una [release qualificata](../omnitron/releases.md#deploy-a-qualified-release).
Imposta `RELEASE_ID` nella tua shell sul suo ID esatto di catalogo. Un commit Git da solo non può identificare
il runtime di destinazione, il manifest o l'esito positivo dei controlli di build.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Se il controller deve recuperare un archivio, usa **Fetch and verify** in Console oppure
`omnitron stack prepare-release` con lo stesso progetto, stack e ID release.
La preparazione può scrivere nel catalogo. Ripeti i controlli al termine dell'operazione.

Esamina il destinatario, la release, l'infrastruttura, la cronologia delle migrazioni e il percorso di ripristino.
Dove è richiesta una revisione della distribuzione, usa l'azione esatta restituita dal
controller. Ricontrolla una selezione modificata o una revisione scaduta prima di applicarla.
Vedi le [regole di avvio e arresto](../omnitron/cli.md#stack-management).

## Seguire il lancio {#follow-the-launch}

Apri la vista **Deployments** del progetto in Console e seleziona lo stack di destinazione.
Mantieni aperta la stessa attività tra un tentativo e l'altro. Da terminale, ispeziona separatamente
il trasferimento e le applicazioni in esecuzione.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Se la connessione cade, [ispeziona le evidenze del ricevitore](../omnitron/releases.md#remote-start-evidence)
prima di riprovare. Quando ogni generazione prevista è in esecuzione, verifica l'ID della release,
il manifest e la readiness sul destinatario. Poi testa una richiesta reale attraverso il gateway.
Un trasferimento completato da solo dimostra soltanto l'avvenuta consegna.

## Scegliere il percorso {#choose-your-path}

| Destinazione | Inizia qui |
| --- | --- |
| Un host Linux o una VM | [Esecuzione con systemd](./bare-metal.md) |
| Un container su un singolo host | [Docker Compose](./docker.md) |
| Un cluster con scheduler esterno | [Kubernetes](./kubernetes.md) |
| Una piattaforma applicativa gestita | [PaaS](./paas.md) |

Scegli un unico proprietario per ciascun processo. Se la piattaforma esterna supervisiona direttamente
un servizio, utilizza i suoi controlli di rollout e rollback per quel servizio.

## Checklist operativa {#cross-cutting-concerns}

### Cosa distribuisci {#what-you-ship}

Mantieni insieme gli archivi qualificati, il manifest, le dichiarazioni del progetto e gli asset statici.
Registra il commit sorgente, la piattaforma e il runtime. [Verifica il target
di build](../omnitron/releases.md#match-the-execution-target) prima di spostare la release.

### Cosa fornisce la destinazione {#what-you-provide-at-the-target}

Verifica la [versione di Node.js](../getting-started/installation.md#prerequisites),
lo spazio su disco e l'accesso a ciascun database, cache e object store dichiarato.
Registra gli identificativi dei volumi persistenti prima di sostituire qualsiasi container.

### Variabili d'ambiente {#environment-variables--the-canonical-set}

| Impostazione | Ambito |
| --- | --- |
| `OMNITRON_HOME` | Stato dell'istanza. Usa la stessa directory per il servizio e la sua CLI. |
| `OMNITRON_RELEASES_DIR` | [Directory di archiviazione delle release](../omnitron/releases.md#choose-build-storage) assoluta ed esistente |
| Variabili dell'applicazione | Definite dalle sorgenti di configurazione e dal prefisso d'ambiente di ciascun servizio |

### Log e metriche {#logs-and-metrics}

Usa lo [stato del nodo](../omnitron/cli.md#check-a-running-node) per far corrispondere le build dei ruoli,
i processi e l'età dell'osservazione. Confronta i log dell'applicazione con la fase fallita
e la stessa generazione. Un endpoint di gestione integro da solo non può confermare
la readiness dell'applicazione.

### Segreti {#secrets}

Tieni le credenziali fuori dai sorgenti delle release, dai log e dagli esempi di distribuzione.
Configura il provider di segreti della destinazione e verifica l'accesso con l'account di servizio.

### Migrazioni {#migrations}

Confronta la [cronologia delle migrazioni](../omnitron/releases.md#inspect-migration-provenance)
con lo schema attivo. Prova un'interruzione e un ripristino dopo nuove scritture.
Un avvio con `--infrastructure preserve` salta il setup e le migrazioni. Usa un piano di
riconciliazione revisionato quando la release richiede una delle due operazioni.

### Backup {#backups}

Controlla `omnitron backup list` e `omnitron backup schedules`. Registra il database,
il proprietario, il timestamp e una destinazione di ripristino testata. Senza argomento per il database,
`omnitron backup create` agisce su tutti i database dello stack predisposti localmente.
Vedi [ambiti di backup e controlli di ripristino](../omnitron/cli.md#backups).

### Disponibilità durante una release {#zero-downtime-deploys}

Un reload di un worker e una distribuzione dello stack hanno effetti diversi. Visualizza l'anteprima dell'arresto
con `omnitron stack stop example test --dry-run` quando è necessario un arresto.
Esamina tutte le applicazioni e i container interessati. Prevedi tempo sufficiente per il ripristino del database,
il caricamento della cache e le probe delle dipendenze prima di definire la finestra di manutenzione.

### Multi-regione {#multi-region}

Inizia con una sola destinazione. Verifica la sua release e il percorso normale delle richieste prima di modificare
un'altra regione. Documenta come le regioni condividono i dati e quale copia accetta le scritture.

### Checklist di osservabilità {#observability-checklist}

- Confronta le release selezionate e quelle in esecuzione per ciascuna applicazione.
- Conferma generazioni di processo stabili e conteggi dei riavvii attraverso più probe.
- Verifica le dipendenze e una richiesta utente attraverso il normale ingress.

### Checklist di sicurezza {#security-checklist-deploy-time}

- Conferma l'identità del destinatario e l'ambito di accesso per l'operazione.
- Mantieni le interfacce amministrative sulla rete di gestione prevista.
- Controlla il digest della release e la sorgente degli artefatti di ripristino.

### Rollback {#rollback}

Scegli l'ultima release qualificata in grado di leggere lo schema **attuale** e i nuovi
record. Ripeti [l'anteprima](#preview-the-change) con quell'ID release e il
destinatario attuale. Se dovesse scartare delle scritture, usa la release di ripristino compatibile
e testata oppure fermati ed esamina il piano di recupero dei dati.

Applica l'azione revisionata e ripeti la [verifica del lancio](#follow-the-launch).
I comandi legacy per singola applicazione rifiutano la distribuzione e il rollback.
[Vedi il comportamento della CLI](../omnitron/cli.md#stack-deployment-and-rollback).

## Tieni a portata di mano queste guide {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) tratta gli aggiornamenti del servizio.
[Kubernetes](./kubernetes.md#topology) mostra quale controller possiede ciascun processo.

## Vedi anche {#see-also}

- [Compilare e ispezionare una release](../omnitron/releases.md#build-and-inspect)
- [Architettura di nodi e flotta](../omnitron/architecture.md)
- [Operazioni su progetti e stack](../omnitron/projects.md)
