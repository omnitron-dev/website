---
id: "it/reference/compatibility"
slug: "/it/docs/reference/compatibility"
title: "Compatibilità e stato"
description: "Requisiti di runtime, confini dei pacchetti, versionamento e distinzione tra API implementate e proposte di design."
locale: "it"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# Compatibilità e stato {#compatibility-and-status}

L'[indice delle API](./api-index.mdx) registra uno snapshot Git delle esportazioni pubbliche. Confronta il commit indicato con la build che utilizzi. Per un'installazione da registry, consulta le dichiarazioni incluse nel pacchetto e il tag corrispondente alla tua versione esatta. Le [note di rilascio](../community/changelog.md) rimandano alle funzionalità pubblicate e alle relative guide.

| Area | Requisito o confine |
| --- | --- |
| Titan | Node.js 22 o successivo (Bun `>=1.2.0` opzionale), ESM |
| Lumen, `titan-lumen`, `netron-react` e `testing` | Node.js 22.12 o successivo (`>=22.12.0`) |
| CLI e daemon Omnitron | Node.js 22.14+ su 22.x, 23.6+ su 23.x o 24+ ([requisiti di installazione](../getting-started/installation.md#prerequisites)) |
| Workspace sorgente | pnpm 12.16.1; usa la versione indicata nel campo `packageManager` alla radice |
| Applicazioni TypeScript | Decoratori legacy e metadati dei decoratori; consulta la [guida rapida](../getting-started/quickstart.md) |
| RPC nel browser | `netron-browser`; HTTP e WebSocket, indipendente dal framework UI |
| Integrazione React | `netron-react` e Prism; consulta le rispettive `peerDependencies` per React e le dipendenze UI |
| Altri runtime | I [test cross-runtime](../testing/cross-runtime.md) coprono pacchetti selezionati; non attestano il supporto del daemon su Bun o Deno |
| IPC del daemon | Socket Unix; verifica il sistema operativo e il target di deployment prima di adottare il daemon |
| Provisioning dell'infrastruttura | Docker per l'infrastruttura basata su container; il deployment [bare-metal](../deployment/bare-metal.md) ha requisiti distinti |
| Sito della documentazione | Un consumer Lumen separato con il proprio manifest e la propria versione di TypeScript; usa il bridge SDK canonico per i sorgenti non pubblicati e un lock sul registry per i pacchetti rilasciati |

## API implementate e proposte di design {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) e i [Flussi di eventi](../omnitron/flows.md) includono flussi di lavoro disponibili dalla versione 0.4.15 (release attuale: `0.4.43`). Le pagine contrassegnate come **Design proposal** o **Design RFC** descrivono garanzie aggiuntive o comportamenti a livello applicativo. La [sezione sull'autorizzazione](../auth/index.md) include tali proposte di design; non è un interruttore che installa un sistema completo di permessi.

Il daemon definisce i ruoli operatore `admin`, `operator` e `viewer`. L'accesso viene verificato rispetto all'elenco esplicito dei ruoli di ciascun metodo. Le credenziali del control plane utilizzano un'identità di servizio separata. Consulta [Autenticazione e RBAC](../omnitron/auth-rbac.md) per i relativi confini; le applicazioni definiscono i propri ruoli per gli utenti finali.

## Versionamento {#versioning}

Omnitron è in fase pre-1.0. Una release minor può modificare un contratto pubblico. Prima di aggiornare:

1. Leggi il [changelog](../community/changelog.md) e la guida alla migrazione pertinente.
2. Esegui il commit del lockfile dei pacchetti e compila a partire da quell'esatto grafo delle dipendenze.
3. Compila sia il server sia il client rispetto al contratto previsto.
4. Esegui una chiamata RPC reale, verifica l'autenticazione e testa la procedura di ripristino.
5. Conserva l'artefatto precedente dell'applicazione e un piano di ripristino del database.

Un tipo condiviso intercetta il codice incompatibile durante la compilazione, ma non può impedire a un client più vecchio già distribuito di chiamare un server più recente. Pianifica la retrocompatibilità o un rollout coordinato per gestire questo caso.

## Segnalare un problema di compatibilità {#reporting-a-compatibility-problem}

Includi la versione del pacchetto, la versione di Node.js, il sistema operativo, il trasporto, la configurazione del compilatore e una piccola riproduzione in una [issue](https://github.com/omnitron-dev/omni/issues).
