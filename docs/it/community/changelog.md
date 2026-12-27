---
sidebar_position: 3
id: "it/community/changelog"
slug: "/it/docs/community/changelog"
title: "Note di rilascio"
description: "Le novità introdotte in Omnitron, dove trovare il codice sorgente corrispondente e come pianificare un aggiornamento."
locale: "it"
canonicalId: "community/changelog"
canonicalSha256: "270e13247ee784de"
---

# Note di rilascio {#release-notes}

L'[indice delle API](../reference/api-index.mdx) copre i 35 pacchetti presenti in
[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40).
Questa pagina evidenzia le modifiche che influiscono su configurazione, codice applicativo e operazioni.
Per ogni versione, consulta il [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Novità introdotte nella 0.4.40 {#where-to-find-release-notes}

| Attività | Cosa verificare |
| --- | --- |
| Esaminare backup e ambito del workspace nella [Console](../omnitron/console.md#backups) | La barra laterale e la command palette raggruppano le attività di controller e progetto in cinque sezioni. La nuova pagina **Backups** (`/backups`) mostra la copertura, i record di archivio ricercabili e le ricevute delle operazioni. La modifica della destinazione SSH di un nodo cancella le credenziali precedenti e richiede una selezione esplicita. |
| Ricaricare un modulo Lua del gateway locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) confronta una modifica `lua/*.lua` tra due commit Git rispetto ai file montati attivi e verifica i worker OpenResty sostitutivi preservando il container. |
| Ripristinare un upload diretto rifiutato verso il gateway | Il destinatario scrive gli archivi in ingresso come account di servizio registrato (`0600`) e convalida l'identità del file prima della pubblicazione. Lo [staging del gateway](../omnitron/releases.md#prepare-gateway) supporta un singolo nuovo tentativo revisionato solo statico dopo un rifiuto. |
| Riprendere un passaggio di consegne interrotto del backend | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) ispeziona in sola lettura un'attivazione interrotta. Le installazioni utente gestite su macOS verificano la supervisione scaricata e supportano [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) dopo l'uscita di una sorgente ripristinata. |
| Limitare l'arresto controllato in [Titan](../titan/application/shutdown.md#appstop-options) | La chiamata diretta `app.stop({ timeout })` condivide un'unica scadenza monotonica tra drain, hook, attività di arresto, rilascio delle risorse, arresto di Netron e gestori di pulizia. |
| Mantenere prevedibili focus e scorrimento nell'interfaccia | [`MobileSidenav` di Prism](../frontend/prism/layouts.md#behaviour) chiude il proprio drawer e rilascia focus trap e blocco dello scorrimento quando subentra la vista desktop. Il [Knowledge graph](../frontend/prism/components.md#knowledgegraph) etichetta la propria finestra di dialogo espansa a partire dal titolo e restituisce il focus al pulsante Expand. Le [schede di Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantengono attivi i pannelli con focus durante l'idratazione e posticipano la chiusura del pannello durante la pressione del puntatore. |

## Novità introdotte nella 0.4.39 {#release-0-4-39}

| Attività | Cosa verificare |
| --- | --- |
| Eseguire il commit di un [batch di eventi Titan](../titan/modules/events.mdx#transactions) | Il commit ora attende ogni conferma e si interrompe in caso di errore. Usa ogni batch una sola volta e riconcilia gli effetti precedenti. |
| Mantenere aperto il lavoro non salvato | Gli [avvisi di aggiornamento di Prism](../frontend/prism/components.md#update-notices) distinguono una nuova build da un caricamento fallito di una risorsa. La [Console](../omnitron/console.md#publishing-console-updates) propone un ricaricamento mantenendo aperti gli editor. |
| Diagnosticare un riavvio | Usa la [generazione di avvio](../omnitron/console.md#which-launch) quando leggi lo stato di readiness. La cronologia dei log può estendersi attraverso i riavvii. Il rifiuto dell'accesso cancella gli snapshot interessati. |
| Migliorare il first paint | I [layout di Lumen](../lumen/this-site.md#client-asset-url) possono precaricare un font con fingerprint e condividere URL CSS identici. Prism posiziona la pagina attiva nella barra laterale prima dell'attivazione. |
| Esaminare un branch più recente | [Fissa entrambe le revisioni sorgente](../omnitron/releases.md#published-source) per un singolo aggiornamento. Il checkout registrato rimane invariato. |
| Verificare le evidenze infrastrutturali precedenti | I [controlli dei mount](../omnitron/backend-handoff.md#historical-mounts) possono convalidare una ricevuta storica completa utilizzando la stessa osservazione Docker. La distribuzione nativa calcola il budget sia per la convalida che per l'estrazione dell'archivio. |

## Novità introdotte nella 0.4.38 {#release-0-4-38}

| Attività | Modifica |
| --- | --- |
| Installare i pacchetti | Workstation e CI possono [scaricare i pacchetti senza effettuare il login](../getting-started/package-registry.md). La pubblicazione richiede comunque il publisher gestito. |
| Confermare la consegna locale degli eventi | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) consente al produttore di attendere i listener immediati prima di contrassegnare un elemento dell'outbox come consegnato. I consumer devono comunque gestire eventuali duplicati. |
| Aggiornare un gateway | Una [modifica del gateway](../omnitron/releases.md#prepare-gateway) revisionata può preparare in staging un modulo Lua OpenResty esistente su host compatibili. La revisione copre i worker in esecuzione, entrambi gli alberi e la release di ritorno. |
| Valutare un avvio fallito | Il percorso di deployment mantenuto verifica risultati aggiornati delle probe HTTP. Rilevare più volte lo stesso errore memorizzato nella cache non può autorizzare un rollback. |
| Ripristinare una pubblicazione | Se manca soltanto la release GitHub, [verifica il workspace di release originale](./contributing.md#browser-approval-for-a-package-batch) prima di ripararla. |

## Modifiche recenti per attività {#recent-changes}

- **0.4.37** ha reso la preservazione dell'infrastruttura il comportamento predefinito per gli aggiornamenti degli stack Xec. I gateway diretti esistenti possono preparare in staging i nuovi asset statici prima dello switch. Controlla prima l'[ammissione della release](../omnitron/releases.md).
- **0.4.35–0.4.36** ha aggiunto una transizione revisionata dell'SDK di registro e la preparazione di uno snapshot di rollback mentre le applicazioni continuano a essere eseguite.
- **0.4.32** ha aggiunto la copia del sorgente accessibile da tastiera in Lumen. Netron React ha aggiunto la rimozione delle query e la cancellazione della cache per le viste montate.

## Novità introdotte nella 0.4.17 {#release-0-4-17}

| Area | Cosa cambia per te |
| --- | --- |
| Ripristino dell'accesso | Un proprietario dell'installazione può registrare una passkey e conservare offline i codici monouso. Un'applicazione associata può quindi sostituire la password del proprietario e revocare le sessioni precedenti. [Ripristino del proprietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK del progetto | Una release può richiedere archivi SDK inclusi nei commit dell'applicazione. Dopo lo sviluppo locale, ripristina tale distribuzione con `omnitron sdk vendored` e verifica i file installati con `omnitron sdk status`. [Selezione dell'SDK](../omnitron/releases.md) |
| Object storage | Le copie S3 preservano le chiavi contenenti caratteri Unicode, spazi ed escape percentuali letterali. [Operazioni di storage](../titan/modules/storage.md#operations) |

## Novità introdotte nella 0.4.16 {#release-0-4-16}

| Area | Cosa cambia per te |
| --- | --- |
| Deployment remoti | Quando una connessione cade, il controller può utilizzare il risultato di avvio del nodo ricevente e i file verificati per riprovare. Un avvio parziale segnala le applicazioni già online. [Ripristino del deployment](../omnitron/releases.md) |
| Documentazione | Lumen preserva le intestazioni delle tabelle e l'allineamento delle colonne tra HTML, Markdown e PDF. I commenti nel codice restano leggibili in entrambi i temi. I breadcrumb seguono il tema attivo fin dalla prima pagina renderizzata. [Lumen](../lumen/architecture.md) |
| Applicazioni React | Prism conserva lo stato dei componenti figli quando viene ricostruita la lista dei provider. Netron isola le sessioni in memoria predefinite per client e rispetta lo storage esplicito del browser nel proprio client React e nel provider di autenticazione. [Netron per React](../frontend/netron/multi-backend.md) |
| Notifiche | La chiusura di Rotif durante l'avvio sblocca i publisher in attesa. Le sottoscrizioni multiprocesso preservano i pattern completi dei canali. [Notifiche Titan](../titan/modules/notifications.mdx) |

## Novità introdotte nella 0.4.15 {#release-0-4-15}

| Se vuoi… | Inizia qui |
| --- | --- |
| Lavorare con più agenti in un progetto | Crea una room, scegli un lead e collega gli adapter locali. I membri possono condividere note e assumere incarichi. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizzare un'operazione | Disegna un flusso, visualizza l'anteprima di un evento di esempio ed esamina la revisione successiva prima dell'attivazione. Un altro controller registrato può ricevere una bozza inattiva per la propria revisione. [Flussi di eventi](../omnitron/flows.md) |
| Scoprire perché un nodo ha generato un avviso di storage | Esamina nella Console le osservazioni RAID e NVMe del nodo Linux che ha inviato la segnalazione. [Integrità dello storage dell'host](../omnitron/diagnostics.md#host-storage-health) |
| Creare un sito di documentazione | Lumen cede il controllo tra una pagina e l'altra durante il rendering parallelo e può servire una generazione pubblicata senza caricare il proprio renderer. [Rendering di un corpus esteso](../lumen/architecture.md#rendering-a-large-corpus) |

La release include inoltre aggiornamenti del controller, conservazione delle release, Netron React e Prism. Per l'elenco completo e le versioni precedenti, consulta il [changelog del repository](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Associare un'installazione al relativo sorgente {#versioning-policy}

1. Controlla il pacchetto installato con `npm ls @omnitron-dev/titan`, oppure sostituiscilo con il pacchetto usato dalla tua applicazione.
2. Apri il tag Git corrispondente. I suoi manifest dichiarano i runtime supportati e gli intervalli di peer dependency.
3. Per le modifiche indicate come **main**, verifica il commit specificato prima di dipenderne. **Design proposal** identifica una specifica con lavoro ancora da implementare.

### Come si allineano le versioni dei pacchetti {#per-package-versioning}

Il flusso di rilascio di Xec promuove le note scritte in **Unreleased** nella sezione versionata durante la preparazione di una release. Il repository utilizza un'unica versione di rilascio per l'insieme pubblicato. Progetti indipendenti come Xec e Kysera mantengono una propria cronologia delle release. [Processo di rilascio](./contributing.md#release-process)

### Compatibilità pre-1.0 {#pre-10-exception}

Una minor release pre-1.0 può modificare i contratti pubblici. Verifica insieme client e server quando aggiorni servizi distribuiti in modo indipendente.

## Pianificare un aggiornamento {#upgrade-guides}

Leggi le voci intermedie del changelog, fissa il grafo delle dipendenze ed esercita i percorsi usati dal tuo progetto. Un aggiornamento del runtime richiede anche una build applicativa compatibile e un percorso di ripristino testato. [Compatibilità](../reference/compatibility.md) · [Aggiornamenti del runtime](../omnitron/cli.md#local-runtime-updates)

### Identificare le modifiche incompatibili {#breaking-change-communication}

Confronta i due changelog con tag, le dichiarazioni pubbliche e le note di migrazione per i percorsi usati dalla tua applicazione. Le [guide alla migrazione](../titan/migrations/index.md) descrivono transizioni specifiche e identificano le proposte di design.

### Verificare il supporto {#support-windows}

Per i requisiti di runtime, consulta [Compatibilità](../reference/compatibility.md). La [politica di sicurezza](./security.md#supported-versions) identifica le linee di rilascio supportate per le segnalazioni di vulnerabilità.

## Seguire le release {#subscribe-to-releases}

### Date di pubblicazione {#release-cadence}

Usa il tag Git per datare una release. Il [registro dei pacchetti](../getting-started/package-registry.md) registra l'ora di importazione per gli archivi migrati. Verifica la versione esatta del pacchetto e l'integrità quando confronti le release.

GitHub fornisce l'[archivio delle release](https://github.com/omnitron-dev/omni/releases) e il [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Per verificare un pacchetto in modo indipendente, esegui `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Riferimenti correlati {#see-also}

Trova un pacchetto in base al ruolo nell'[indice dei pacchetti](../reference/packages.md) oppure ispeziona un simbolo pubblico nell'[indice delle API](../reference/api-index.mdx).
