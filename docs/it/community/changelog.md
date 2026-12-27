---
sidebar_position: 3
id: "it/community/changelog"
slug: "/it/docs/community/changelog"
title: "Note di rilascio"
description: "Cosa è stato rilasciato in Omnitron, dove trovare il codice sorgente corrispondente e come pianificare un aggiornamento."
locale: "it"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Note di rilascio {#release-notes}

L'[indice delle API](../reference/api-index.mdx) copre i 35 pacchetti presenti in
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39).
Questa pagina evidenzia le modifiche che riguardano la configurazione, il codice applicativo e le operazioni.
Per ogni versione, consulta il [changelog completo](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md).

## Cosa è stato rilasciato nella 0.4.39 {#where-to-find-release-notes}

| Attività | Cosa verificare |
| --- | --- |
| Eseguire il commit di un [batch di eventi Titan](../titan/modules/events.mdx#transactions) | Il commit ora attende ogni conferma (acknowledgement) e si ferma in caso di errore. Usa ogni batch una sola volta e riconcilia gli effetti precedenti. |
| Mantenere aperto il lavoro non salvato | Gli [avvisi di aggiornamento di Prism](../frontend/prism/components.md#update-notices) distinguono una nuova build da un caricamento di risorsa fallito. [Console](../omnitron/console.md#publishing-console-updates) offre un ricaricamento mantenendo aperti gli editor. |
| Diagnosticare un riavvio | Usa la [generazione di avvio](../omnitron/console.md#which-launch) quando leggi lo stato di readiness. La cronologia dei log può estendersi attraverso i riavvii. Il rifiuto dell'accesso cancella gli snapshot interessati. |
| Migliorare il first paint | I [layout di Lumen](../lumen/this-site.md#client-asset-url) possono precaricare un font con fingerprint e condividere URL CSS identici. Prism posiziona la pagina attiva nella barra laterale prima dell'attivazione. |
| Esaminare un branch più recente | [Fissa entrambe le revisioni sorgente](../omnitron/releases.md#published-source) per un singolo aggiornamento. Il checkout registrato rimane invariato. |
| Verificare le evidenze infrastrutturali precedenti | I [controlli di mount](../omnitron/backend-handoff.md#historical-mounts) possono validare una ricevuta storica completa utilizzando la stessa osservazione Docker. La distribuzione nativa gestisce i budget sia per la validazione dell'archivio sia per l'estrazione. |

## Cosa è stato rilasciato nella 0.4.38 {#release-0-4-38}

| Attività | Modifica |
| --- | --- |
| Installare pacchetti | Le workstation e la CI possono [scaricare pacchetti senza autenticazione](../getting-started/package-registry.md). La pubblicazione richiede comunque il publisher gestito. |
| Confermare la consegna locale degli eventi | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) consente al producer di attendere i listener immediati prima di contrassegnare un elemento outbox come consegnato. I consumer devono comunque gestire i duplicati. |
| Aggiornare un gateway | Una [modifica al gateway](../omnitron/releases.md#prepare-gateway) sottoposta a revisione può predisporre in staging un modulo Lua OpenResty esistente sugli host compatibili. La revisione copre i worker in esecuzione, entrambi gli alberi e la release di ritorno. |
| Valutare un avvio fallito | Il percorso di deployment mantenuto controlla i risultati di nuovi probe HTTP. Rilevare più volte lo stesso errore memorizzato in cache non può autorizzare un rollback. |
| Ripristinare la pubblicazione | Se manca solo la release GitHub, [verifica il workspace di rilascio originale](./contributing.md#browser-approval-for-a-package-batch) prima di ripararlo. |

## Modifiche recenti per attività {#recent-changes}

- **0.4.37** ha reso la preservazione dell'infrastruttura l'impostazione predefinita per gli aggiornamenti dello stack Xec. I gateway diretti esistenti possono predisporre in staging i nuovi asset statici prima dello switch. Controlla prima l'[ammissione della release](../omnitron/releases.md).
- **0.4.35–0.4.36** hanno aggiunto una transizione revisionata dell'SDK del registry e la preparazione di uno snapshot di rollback mentre le applicazioni continuano a essere eseguite.
- **0.4.32** ha aggiunto in Lumen la copia del codice sorgente accessibile da tastiera. Netron React ha aggiunto la rimozione delle query e lo svuotamento della cache per le viste montate.

## Cosa è stato rilasciato nella 0.4.17 {#release-0-4-17}

| Area | Cosa cambia per te |
| --- | --- |
| Ripristino dell'accesso | Il proprietario di un'installazione può registrare una passkey e conservare offline i codici monouso. Un'applicazione associata può poi sostituire la password del proprietario e revocare le sessioni precedenti. [Ripristino del proprietario](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK di progetto | Una release può richiedere archivi SDK inclusi nei commit dell'applicazione. Dopo lo sviluppo locale, ripristina tale distribuzione con `omnitron sdk vendored` e verifica i file installati con `omnitron sdk status`. [Selezione dell'SDK](../omnitron/releases.md) |
| Object storage | Le copie S3 preservano le chiavi contenenti caratteri Unicode, spazi ed escape percentuali letterali. [Operazioni di storage](../titan/modules/storage.md#operations) |

## Cosa è stato rilasciato nella 0.4.16 {#release-0-4-16}

| Area | Cosa cambia per te |
| --- | --- |
| Deployment remoti | Quando una connessione cade, il controller può utilizzare il risultato di avvio del nodo ricevente e i file verificati per riprovare. Un avvio parziale segnala le applicazioni già online. [Ripristino del deployment](../omnitron/releases.md) |
| Documentazione | Lumen preserva le intestazioni delle tabelle e l'allineamento delle colonne tra HTML, Markdown e PDF. I commenti nel codice restano leggibili in entrambi i temi. I breadcrumb seguono il tema attivo fin dalla prima pagina renderizzata. [Lumen](../lumen/architecture.md) |
| Applicazioni React | Prism mantiene lo stato dei componenti figli quando una lista di provider viene ricostruita. Netron isola le sessioni in memoria predefinite per singolo client e rispetta lo storage esplicito del browser nel proprio client React e nel provider di autenticazione. [Netron per React](../frontend/netron/multi-backend.md) |
| Notifiche | La chiusura di Rotif durante l'avvio sblocca i publisher in attesa. Le sottoscrizioni multiprocesso preservano i pattern di canale completi. [Notifiche Titan](../titan/modules/notifications.mdx) |

## Cosa è stato rilasciato nella 0.4.15 {#release-0-4-15}

| Se vuoi… | Inizia da qui |
| --- | --- |
| Lavorare con più agenti in un unico progetto | Crea una room, scegli un lead e collega gli adapter locali. I membri possono condividere note e assumere incarichi. [Agent Studio](../omnitron/studio.md#team-room) |
| Automatizzare un'operazione | Disegna un flusso, visualizza l'anteprima di un evento di esempio e rivedi la sua revisione successiva prima dell'attivazione. Un altro controller registrato può ricevere una bozza inattiva per la propria revisione. [Flussi di eventi](../omnitron/flows.md) |
| Scoprire perché un nodo ha generato un avviso di storage | Ispeziona le osservazioni RAID e NVMe del nodo Linux segnalante in Console. [Integrità dello storage dell'host](../omnitron/diagnostics.md#host-storage-health) |
| Costruire un sito di documentazione | Lumen cede il controllo tra una pagina e l'altra durante il rendering parallelo e può servire una generazione pubblicata senza caricare il proprio renderer. [Rendering di un corpus di grandi dimensioni](../lumen/architecture.md#rendering-a-large-corpus) |

La release copre inoltre gli aggiornamenti del controller, la conservazione delle release, Netron React e Prism. Per l'elenco completo e le release precedenti, leggi il [changelog del repository](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Associare un'installazione al relativo sorgente {#versioning-policy}

1. Controlla il pacchetto installato con `npm ls @omnitron-dev/titan`, oppure sostituiscilo con il pacchetto usato dalla tua applicazione.
2. Apri il tag Git corrispondente. I suoi manifest dichiarano i runtime supportati e gli intervalli delle peer dependency.
3. Per le modifiche descritte come **main**, controlla il commit indicato prima di dipenderne. **Proposta di design** identifica una specifica con lavoro ancora da implementare.

### Come si allineano le versioni dei pacchetti {#per-package-versioning}

Il workflow di rilascio Xec promuove le note scritte in **Unreleased** nella sezione della versione quando prepara una release. Il repository utilizza un'unica versione di rilascio per l'insieme pubblicato. Progetti indipendenti come Xec e Kysera hanno le proprie cronologie di rilascio. [Processo di rilascio](./contributing.md#release-process)

### Compatibilità pre-1.0 {#pre-10-exception}

Una minor release pre-1.0 può modificare i contratti pubblici. Verifica insieme client e server quando aggiorni servizi distribuiti in modo indipendente.

## Pianificare un aggiornamento {#upgrade-guides}

Leggi le voci intermedie del changelog, fissa il grafo delle dipendenze ed esegui test sui percorsi utilizzati dal tuo progetto. Un aggiornamento del runtime richiede anche una build applicativa compatibile e un percorso di ripristino collaudato. [Compatibilità](../reference/compatibility.md) · [Aggiornamenti del runtime](../omnitron/cli.md#local-runtime-updates)

### Identificare le breaking change {#breaking-change-communication}

Confronta i due changelog taggati, le dichiarazioni pubbliche e le note di migrazione per i percorsi usati dalla tua applicazione. Le [guide alla migrazione](../titan/migrations/index.md) descrivono transizioni specifiche e identificano i design proposti.

### Verificare il supporto {#support-windows}

Per i requisiti di runtime, consulta [Compatibilità](../reference/compatibility.md). La [policy di sicurezza](./security.md#supported-versions) identifica le linee di rilascio supportate per le segnalazioni di vulnerabilità.

## Seguire le release {#subscribe-to-releases}

### Date di pubblicazione {#release-cadence}

Usa il tag Git per datare una release. Il [registro dei pacchetti](../getting-started/package-registry.md) registra l'ora di importazione per gli archivi migrati. Controlla la versione esatta e l'integrità del pacchetto quando confronti le release.

GitHub fornisce l'[archivio delle release](https://github.com/omnitron-dev/omni/releases) e il [feed Atom](https://github.com/omnitron-dev/omni/releases.atom). Per verificare un pacchetto in modo indipendente, esegui `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Riferimenti correlati {#see-also}

Trova un pacchetto in base al suo ruolo nell'[indice dei pacchetti](../reference/packages.md), oppure ispeziona un simbolo pubblico nell'[indice delle API](../reference/api-index.mdx).
