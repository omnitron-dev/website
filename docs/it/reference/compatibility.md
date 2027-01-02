---
id: "it/reference/compatibility"
slug: "/it/docs/reference/compatibility"
title: "Compatibilità e stato"
description: "Requisiti di runtime, confini dei pacchetti, gestione delle versioni e distinzione tra API implementate e proposte di progettazione."
locale: "it"
canonicalId: "reference/compatibility"
canonicalSha256: "b42719a612b51724"
---

# Compatibilità e stato {#compatibility-and-status}

L'[indice delle API](./api-index.mdx) registra uno snapshot Git delle esportazioni pubbliche. Confronta il commit mostrato lì con la build che utilizzi. Per un'installazione da registry, consulta le dichiarazioni distribuite e il tag relativo alla versione esatta del tuo pacchetto. Le [note di rilascio](../community/changelog.md) rimandano alle funzionalità distribuite e alle relative guide.

| Superficie | Requisito o confine |
| --- | --- |
| Titan | Node.js 22 o superiore (Bun `>=1.2.0` opzionale), ESM |
| Lumen, `titan-lumen`, `netron-react` e `testing` | Node.js 22.12 o superiore (`>=22.12.0`) |
| Omnitron CLI e daemon | Node.js 22.14+ su 22.x, 23.6+ su 23.x oppure 24+ ([requisiti di installazione](../getting-started/installation.md#prerequisites)) |
| Journal dei job di storage (`openStorageJournal`) | Host POSIX e `node:sqlite` di Node.js con `enableDefensive` e `StatementSync.prototype.iterate` (baseline testata: Node.js 24.13.0) |
| Workspace sorgente | pnpm 12.31.0; utilizza la versione indicata nel campo `packageManager` alla radice |
| Applicazioni TypeScript | Decoratori legacy e metadati dei decoratori; consulta la [guida rapida](../getting-started/quickstart.md) |
| RPC su browser | `netron-browser`; HTTP e WebSocket, indipendente dal framework UI |
| Integrazione React | `netron-react` e Prism; consulta le rispettive `peerDependencies` per le dipendenze React e UI |
| Altri runtime | I [test cross-runtime](../testing/cross-runtime.md) coprono pacchetti selezionati; non garantiscono il supporto del daemon su Bun o Deno |
| IPC del daemon | Socket Unix; verifica il sistema operativo e il target di deployment prima di adottare il daemon |
| Provisioning dell'infrastruttura | Docker per l'infrastruttura basata su container; il deployment [bare-metal](../deployment/bare-metal.md) prevede requisiti separati |
| Sito della documentazione | Un consumer Lumen separato con un proprio manifest e una propria versione di TypeScript; usa il bridge SDK canonico per i sorgenti non pubblicati e un lock da registry per i pacchetti rilasciati |

## API implementate rispetto alla progettazione {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) ed [Event flows](../omnitron/flows.md) includono flussi di lavoro disponibili dalla versione 0.4.15 (release attuale: `0.4.47`). Le pagine contrassegnate come **Design proposal** o **Design RFC** descrivono garanzie aggiuntive o comportamenti a livello applicativo. La [sezione dedicata all'autorizzazione](../auth/index.md) include tali proposte di progettazione; non è un interruttore che installa un sistema completo di permessi.

Il daemon definisce i ruoli operatore `admin`, `operator` e `viewer`. L'accesso viene verificato rispetto all'elenco esplicito dei ruoli di ciascun metodo. Le credenziali del control plane utilizzano un'identità di servizio separata. Consulta [Auth & RBAC](../omnitron/auth-rbac.md) per i relativi confini; le applicazioni definiscono i propri ruoli per gli utenti finali.

## Gestione delle versioni {#versioning}

Omnitron è in fase pre-1.0. Una release minor può modificare un contratto pubblico.
Prima di aggiornare:

1. Leggi il [changelog](../community/changelog.md) e la relativa guida alla migrazione.
2. Esegui il commit del file di lock dei pacchetti ed effettua la build a partire da quell'esatto grafo delle dipendenze.
3. Compila sia il server sia il client rispetto al contratto previsto.
4. Metti alla prova una chiamata RPC reale, l'autenticazione e la tua procedura di ripristino.
5. Conserva l'artefatto applicativo precedente e un piano di ripristino del database.

Un tipo condiviso intercetta il codice incompatibile durante la compilazione, ma non può impedire a un client meno recente e già distribuito di invocare un server più aggiornato. Pianifica la retrocompatibilità o un rollout coordinato per questo scenario.

## Segnalazione di un problema di compatibilità {#reporting-a-compatibility-problem}

Includi la versione del pacchetto, la versione di Node.js, il sistema operativo, il transport, la configurazione del compilatore e una riproduzione minimale in una [issue](https://github.com/omnitron-dev/omni/issues).
