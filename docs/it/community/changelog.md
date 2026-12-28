---
sidebar_position: 3
id: "it/community/changelog"
slug: "/it/docs/community/changelog"
title: "Note di rilascio"
description: "Le novità rilasciate in Omnitron, dove trovare il codice sorgente corrispondente e come pianificare un aggiornamento."
locale: "it"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Note di rilascio {#release-notes}

L'[indice delle API](../reference/api-index.mdx) copre i 35 pacchetti di
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42).
Questa pagina evidenzia le modifiche che riguardano la configurazione, il codice applicativo e le operazioni.
Per ogni rilascio, consulta il [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Novità della versione 0.4.42 {#where-to-find-release-notes}

- Lumen applica gli stili del server prima che i componenti condivisi inizializzino le cache. Gli esempi interattivi continuano a caricarsi su richiesta.
- Netron React e Prism possono accorpare le letture simultanee in un ambito di accesso esplicito. Titan espone i contatori di ammissione e rispetta gli intervalli tra i tentativi.
- Gli amministratori possono cancellare separatamente metriche e log operativi dalla CLI o dalla Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Verifica le modifiche al gateway locale dopo un avvio a freddo senza avviare le applicazioni. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Novità della versione 0.4.41 {#release-0-4-41}

| Attività | Cosa verificare |
| --- | --- |
| Simulare una migrazione additiva PostgreSQL con un data owner indipendente | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) e `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) verificano i rilasci in esercizio, candidati e di ritorno compatibili rispetto a un data owner PostgreSQL dedicato (`OmnitronPreservedDataOwner`) con writer fencing, controlli sulle partizioni mensili e ricevute di ripristino durevoli. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) prepara il ritorno di un handler sullo stesso SDK e `reviewRegistryCliRelease` verifica i programmi storici di migrazione del registro. |
| Eseguire operazioni PostgreSQL online tra migrazioni consolidate | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) aggiunge le callback `afterMigration` e `afterMigrationPrefix` che condividono un singolo session advisory lock, un `MigrationSqlClient` preso in prestito, un `db` Kysely preso in prestito e `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` applica un prefisso inclusivo. |
| Collaborare su documenti live e flussi di revisione strutturati | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) estende `LumenService` a 38 metodi RPC su 14 migrazioni (`lumen_001`–`lumen_014`): modifiche su intervalli con cursori riprendibili, cronologia e ripristino delle revisioni, discussioni ancorate e menzioni, suggerimenti, percorsi/fasi/quorum/promemoria/escalation/ribilanciamento condizionali di revisione, stream di riepilogo e analytics delle revisioni, conferme di lettura per la casella personale e sincronizzazione delle selezioni su più istanze Redis (`createRedisLiveEditBus`). Gli [ambienti di ricerca Prism](../frontend/prism/research.md) aggiungono `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, equazioni e tabelle visuali TipTap e `useKnowledgeNavigation`. |
| Mappare le selezioni DOM al sorgente Markdown e tracciare alternative di dimostrazioni matematiche | `@omnitron-dev/lumen-ast` aggiunge `projectTextRange` per la proiezione esatta sorgente-testo in UTF-16 ([Authoring](../lumen/authoring.md#programmatic-ast-and-ui)), mentre `@omnitron-dev/lumen` aggiunge pubblicazioni matematiche `CorpusGraph` e il ricalcolo del supporto multi-dimostrazione ([Panoramica di Lumen](../lumen/overview.md#mathematical-publications)). |
| Svuotare la cache obsoleta alla revoca dell'accesso | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) ripulisce sia le query standard che quelle infinite e `keepPreviousData` in caso di risposte 401/403 definitive, e annulla le letture in sospeso su `setError`; `@omnitron-dev/netron-browser/middleware` (e `@omnitron-dev/prism/netron`) esportano `errorStatus` insieme a `isAuthError`. |
| Gestire il triage di avvisi, flussi, container, trace e dashboard in [Console](../omnitron/console.md) | Casella unificata delle notifiche per avvisi e flussi (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` e `ReviewDialog` di Prism), guardie di revisione ottimistiche sulle regole di avviso (`expectedRevision`), associazione `expectedContainerId` per le azioni sui container, navigazione da Log a Trace, ricerca per progetti e pipeline, scadenza della readiness obsoleta e modifica delle dashboard da tastiera. |

## Novità della versione 0.4.40 {#release-0-4-40}

| Attività | Cosa verificare |
| --- | --- |
| Verificare backup e ambito del workspace in [Console](../omnitron/console.md#backups) | Barra laterale e command palette raggruppano le attività di controller e progetto in cinque sezioni. La nuova pagina **Backups** (`/backups`) mostra la copertura, i record di archivio ricercabili e le ricevute delle operazioni. La modifica della destinazione SSH di un nodo cancella le credenziali precedenti e richiede una selezione esplicita. |
| Ricaricare un modulo Lua di un gateway locale | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) esamina una modifica a `lua/*.lua` tra due commit Git rispetto ai file montati live e verifica i worker OpenResty sostitutivi preservando il container. |
| Recuperare un caricamento diretto su gateway rifiutato | Il destinatario scrive gli archivi in ingresso come account di servizio registrato (`0600`) e valida l'identità del file prima della pubblicazione. Lo [staging del gateway](../omnitron/releases.md#prepare-gateway) supporta un singolo nuovo tentativo esaminato esclusivamente per asset statici dopo un rifiuto. |
| Riprendere un passaggio di consegne del backend interrotto | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) ispeziona in sola lettura un'attivazione interrotta. Le installazioni utente macOS gestite verificano la supervisione scaricata e supportano [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) dopo l'uscita di una sorgente ripristinata. |
| Limitare lo spegnimento controllato in [Titan](../titan/application/shutdown.md#appstop-options) | `app.stop({ timeout })` diretto condivide un'unica scadenza monotonica tra drain, hook, attività di arresto, dismissione, arresto di Netron e handler di pulizia. |
| Mantenere prevedibili focus e scorrimento nell'interfaccia | [`MobileSidenav` di Prism](../frontend/prism/layouts.md#behaviour) chiude il proprio drawer e rilascia focus trap e blocco dello scorrimento quando subentra il layout desktop. Il [grafo della conoscenza](../frontend/prism/components.md#knowledgegraph) etichetta la propria finestra espansa dal titolo e riporta il focus su Expand. Le [schede di Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) mantengono attivi i pannelli con focus durante l'idratazione e rinviano la chiusura del pannello durante la pressione del puntatore. |

## Novità della versione 0.4.39 {#release-0-4-39}

| Attività | Cosa verificare |
| --- | --- |
| Eseguire il commit di un [batch di eventi Titan](../titan/modules/events.mdx#transactions) | Il commit ora attende ogni conferma e si arresta in caso di errore. Usa ciascun batch una sola volta e riconcilia gli effetti precedenti. |
| Mantenere aperto il lavoro non salvato | Gli [avvisi di aggiornamento di Prism](../frontend/prism/components.md#update-notices) distinguono una nuova build da un caricamento di risorsa non riuscito. [Console](../omnitron/console.md#publishing-console-updates) propone un ricaricamento mantenendo gli editor aperti. |
| Diagnosticare un riavvio | Usa la [generazione di avvio](../omnitron/console.md#which-launch) durante la lettura della readiness. La cronologia dei log può estendersi tra più riavvii. Il rifiuto dell'accesso svuota gli snapshot interessati. |
| Migliorare il first paint | I [layout di Lumen](../lumen/this-site.md#client-asset-url) possono precaricare un font con fingerprint e condividere URL CSS identici. Prism posiziona la pagina attiva nella barra laterale prima dell'attivazione. |
| Esaminare un branch più recente | [Fissa entrambe le revisioni sorgente](../omnitron/releases.md#published-source) per un singolo aggiornamento. Il checkout registrato rimane al suo posto. |
| Verificare le evidenze infrastrutturali precedenti | I [controlli di mount](../omnitron/backend-handoff.md#historical-mounts) possono validare una ricevuta storica completa utilizzando la stessa osservazione Docker. La distribuzione nativa calcola il budget sia per la validazione che per l'estrazione dell'archivio. |

## Novità della versione 0.4.38 {#release-0-4-38}

| Attività | Modifica |
| --- | --- |
| Installare pacchetti | Le workstation e la CI possono [scaricare pacchetti senza effettuare il login](../getting-started/package-registry.md). La pubblicazione richiede comunque il publisher gestito. |
| Confermare la consegna locale degli eventi | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) consente al produttore di attendere i listener immediati prima di contrassegnare un elemento dell'outbox come consegnato. I consumer devono comunque gestire eventuali duplicati. |
| Aggiornare un gateway | Una [modifica al gateway](../omnitron/releases.md#prepare-gateway) esaminata può preparare un modulo Lua OpenResty esistente sugli host compatibili. La verifica copre i worker in esecuzione, entrambi gli alberi e il rilascio di ritorno. |
| Valutare un avvio fallito | Il percorso di deployment mantenuto verifica risultati freschi dei probe HTTP. Rilevare più volte lo stesso errore memorizzato in cache non può autorizzare un rollback. |
| Ripristinare la pubblicazione | Se manca soltanto il rilascio su GitHub, [verifica il workspace di rilascio originale](./contributing.md#browser-approval-for-a-package-batch) prima di ripararlo. |

## Modifiche recenti per attività {#recent-changes}

- **0.4.37** ha reso la preservazione dell'infrastruttura il comportamento predefinito per gli aggiornamenti dello stack Xec.
  I gateway diretti esistenti possono preparare i nuovi asset statici prima di
  effettuare il cambio. Verifica prima l'[ammissione del rilascio](../omnitron/releases.md).
- **0.4.35–0.4.36** hanno aggiunto una transizione verificata dell'SDK del registro e la preparazione
  di uno snapshot di rollback mentre le applicazioni continuano a essere eseguite.
- **0.4.32** ha aggiunto la copia del sorgente accessibile da tastiera in Lumen. Netron
  React ha aggiunto la rimozione delle query e lo svuotamento della cache per le viste montate.

## Novità della versione 0.4.17 {#release-0-4-17}

| Area | Cosa cambia per te |
| --- | --- |
| Ripristino dell'accesso | Un proprietario dell'installazione può registrare una passkey e conservare offline i codici monouso. Un'applicazione associata può quindi sostituire la password del proprietario e revocare le sessioni precedenti. [Ripristino del proprietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK del progetto | Un rilascio può richiedere archivi SDK inclusi nei commit dell'applicazione. Dopo lo sviluppo locale, ripristina tale distribuzione con `omnitron sdk vendored` e verifica i file installati con `omnitron sdk status`. [Selezione dell'SDK](../omnitron/releases.md) |
| Object storage | Le copie S3 preservano le chiavi contenenti Unicode, spazi ed escape percentuali letterali. [Operazioni di storage](../titan/modules/storage.md#operations) |

## Novità della versione 0.4.16 {#release-0-4-16}

| Area | Cosa cambia per te |
| --- | --- |
| Deployment remoti | Quando cade una connessione, il controller può utilizzare il risultato di avvio del nodo ricevente e i file verificati per riprovare. Un avvio parziale segnala le applicazioni già online. [Ripristino del deployment](../omnitron/releases.md) |
| Documentazione | Lumen preserva le intestazioni delle tabelle e l'allineamento delle colonne tra HTML, Markdown e PDF. I commenti nel codice restano leggibili in entrambi i temi. I breadcrumb seguono il tema attivo sin dalla prima pagina renderizzata. [Lumen](../lumen/architecture.md) |
| Applicazioni React | Prism mantiene lo stato dei componenti figli quando viene ricostruita una lista di provider. Netron isola le sessioni in memoria predefinite per client e rispetta lo storage esplicito del browser nel proprio client React e nel provider di autenticazione. [Netron per React](../frontend/netron/multi-backend.md) |
| Notifiche | La chiusura di Rotif durante l'avvio sblocca i publisher in attesa. Le sottoscrizioni multi-processo preservano i pattern di canale completi. [Notifiche di Titan](../titan/modules/notifications.mdx) |

## Novità della versione 0.4.15 {#release-0-4-15}

| Se vuoi… | Inizia da qui |
| --- | --- |
| Lavorare con più agenti in un progetto | Crea una room, scegli un lead e collega gli adattatori locali. I membri possono condividere note e assumere incarichi. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizzare un'operazione | Disegna un flusso, visualizza l'anteprima di un evento di esempio ed esamina la revisione successiva prima dell'attivazione. Un altro controller registrato può ricevere una bozza inattiva per la propria revisione. [Flussi di eventi](../omnitron/flows.md) |
| Scoprire perché un nodo ha generato un avviso di storage | Ispeziona in Console le osservazioni RAID e NVMe del nodo Linux che ha inviato la segnalazione. [Stato dello storage dell'host](../omnitron/diagnostics.md#host-storage-health) |
| Costruire un sito di documentazione | Lumen cede il controllo tra una pagina e l'altra durante il rendering parallelo e può servire una generazione pubblicata senza caricare il proprio renderer. [Rendering di un corpus esteso](../lumen/architecture.md#rendering-a-large-corpus) |

Il rilascio include anche aggiornamenti del controller, conservazione dei rilasci, Netron React e Prism. Per l'elenco completo e i rilasci precedenti, leggi il [changelog del repository](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Associare un'installazione al relativo sorgente {#versioning-policy}

1. Verifica il pacchetto installato con `npm ls @omnitron-dev/titan`, oppure sostituiscilo con il pacchetto usato dalla tua applicazione.
2. Apri il tag Git corrispondente. I suoi manifest dichiarano i runtime supportati e gli intervalli delle peer dependency.
3. Per le modifiche descritte come **main**, verifica il commit indicato prima di dipenderne. **Proposta di design** identifica una specifica con lavoro ancora da implementare.

### Come si allineano le versioni dei pacchetti {#per-package-versioning}

Il workflow di rilascio di Xec promuove le note redatte in **Unreleased** nella sezione versionata quando prepara una release. Il repository utilizza un'unica versione di rilascio per l'insieme pubblicato. Progetti indipendenti come Xec e Kysera hanno le proprie cronologie di rilascio. [Processo di rilascio](./contributing.md#release-process)

### Compatibilità pre-1.0 {#pre-10-exception}

Una release minor pre-1.0 può modificare i contratti pubblici. Verifica insieme client e server quando aggiorni servizi distribuiti in modo indipendente.

## Pianificare un aggiornamento {#upgrade-guides}

Leggi le voci intermedie del changelog, fissa il grafo delle dipendenze ed esercita i percorsi usati dal tuo progetto. Un aggiornamento del runtime richiede anche una build dell'applicazione compatibile e un percorso di ripristino testato. [Compatibilità](../reference/compatibility.md) · [Aggiornamenti del runtime](../omnitron/cli.md#local-runtime-updates)

### Identificare le breaking change {#breaking-change-communication}

Confronta i due changelog taggati, le dichiarazioni pubbliche e le note di migrazione per i percorsi usati dalla tua applicazione. Le [guide alla migrazione](../titan/migrations/index.md) descrivono transizioni specifiche e identificano le proposte di design.

### Verificare il supporto {#support-windows}

Per i requisiti di runtime, consulta [Compatibilità](../reference/compatibility.md). La [policy di sicurezza](./security.md#supported-versions) identifica le linee di rilascio supportate per le segnalazioni di vulnerabilità.

## Seguire le release {#subscribe-to-releases}

### Date di pubblicazione {#release-cadence}

Usa il tag Git per datare una release. Il [registro dei pacchetti](../getting-started/package-registry.md) registra il momento dell'importazione per gli archivi migrati. Verifica la versione esatta e l'integrità del pacchetto quando confronti le release.

GitHub mette a disposizione l'[archivio delle release](https://github.com/omnitron-dev/omni/releases) e il [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Per verificare un pacchetto in autonomia, esegui `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Riferimenti correlati {#see-also}

Trova un pacchetto in base al suo ruolo nell'[indice dei pacchetti](../reference/packages.md), oppure ispeziona un simbolo pubblico nell'[indice delle API](../reference/api-index.mdx).
