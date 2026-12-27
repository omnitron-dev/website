---
id: "it/reference/compatibility"
slug: "/it/docs/reference/compatibility"
title: "Compatibilità e stato"
description: "Requisiti di runtime, confini dei pacchetti, versionamento e distinzione tra API implementate e proposte di design."
locale: "it"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# Compatibilità e stato {#compatibility-and-status}

L'[indice API](./api-index.mdx) registra uno snapshot Git degli export pubblici. Confronta il commit mostrato lì con la build che stai utilizzando. Per un'installazione da registro, consulta le dichiarazioni distribuite e il tag corrispondente alla tua versione esatta del pacchetto. Le [note di rilascio](../community/changelog.md) rimandano alle funzionalità rilasciate e alle relative guide.

| Superficie | Requisito o confine |
| --- | --- |
| Titan | Node.js 22 o successivo, ESM |
| CLI e demone Omnitron | Node.js 22.14+ su 22.x, 23.6+ su 23.x oppure 24+ ([requisiti di installazione](../getting-started/installation.md#prerequisites)) |
| Workspace dei sorgenti | pnpm 12.16.1; usa la versione indicata nel campo `packageManager` della root |
| Applicazioni TypeScript | Decorator legacy e metadati dei decorator; consulta la [guida rapida](../getting-started/quickstart.md) |
| RPC per browser | `netron-browser`; HTTP e WebSocket, indipendente dal framework UI |
| Integrazione React | `netron-react` e Prism; consulta le relative `peerDependencies` per le dipendenze React e UI |
| Altri runtime | I [test cross-runtime](../testing/cross-runtime.md) coprono pacchetti selezionati; non garantiscono il supporto del demone su Bun o Deno |
| IPC del demone | Socket Unix; verifica il sistema operativo e il target di deployment prima di adottare il demone |
| Provisioning dell'infrastruttura | Docker per l'infrastruttura basata su container; il [bare-metal](../deployment/bare-metal.md) ha requisiti separati |
| Sito di documentazione | Un consumer Lumen separato con il proprio manifest e la propria versione di TypeScript; usa il bridge SDK canonico per i sorgenti non pubblicati e un lock del registro per i pacchetti rilasciati |

## API implementate rispetto al design {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) e [Event flows](../omnitron/flows.md) includono workflow utilizzabili nella versione 0.4.15. Le pagine contrassegnate come **Design proposal** o **Design RFC** descrivono garanzie aggiuntive o comportamenti a livello applicativo. La [sezione sull'autorizzazione](../auth/index.md) contiene tali proposte; non è un'opzione che installa un sistema completo di permessi.

Il demone definisce i ruoli operatore `admin`, `operator` e `viewer`. L'accesso viene verificato rispetto all'elenco esplicito dei ruoli di ciascun metodo. Le credenziali del control plane utilizzano un'identità di servizio separata. Consulta [Auth & RBAC](../omnitron/auth-rbac.md) per i confini; le applicazioni definiscono i propri ruoli per gli utenti finali.

## Versionamento {#versioning}

Omnitron è in versione pre-1.0. Una release minor può modificare un contratto pubblico.
Prima di aggiornare:

1. Leggi il [changelog](../community/changelog.md) e la relativa guida alla migrazione.
2. Esegui il commit del lockfile dei pacchetti ed esegui la build a partire da quell'esatto grafo delle dipendenze.
3. Compila sia il server sia il client rispetto al contratto previsto.
4. Esegui una chiamata RPC reale, verifica l'autenticazione e testa la procedura di ripristino.
5. Conserva l'artefatto precedente dell'applicazione e un piano di ripristino del database.

Un tipo condiviso intercetta il codice incompatibile durante la compilazione, ma non può
impedire a un client più vecchio già distribuito di chiamare un server più recente.
Pianifica la retrocompatibilità o un rollout coordinato per questo scenario.

## Segnalare un problema di compatibilità {#reporting-a-compatibility-problem}

Includi la versione del pacchetto, la versione di Node.js, il sistema operativo, il trasporto,
la configurazione del compilatore e una riproduzione minima in una
[issue](https://github.com/omnitron-dev/omni/issues).
