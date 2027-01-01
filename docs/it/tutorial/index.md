---
sidebar_position: 1
id: "it/tutorial/index"
slug: "/it/docs/tutorial"
title: "Panoramica"
description: "Un tutorial in 6 passaggi — da una cartella vuota all'applicazione distribuita."
locale: "it"
canonicalId: "tutorial/index"
canonicalSha256: "b5ce82eed75c60aa"
---

# Tutorial — da zero al deployment {#tutorial-from-zero-to-deployed}

Prosegui partendo dalla [prima chiamata HTTP](../getting-started/quickstart.md#inside-the-call). Ogni passaggio aggiunge un livello e include una verifica prima di continuare. Utilizza la stessa release dell'SDK Omnitron in tutto il workspace. Questi esempi sono destinati alla versione 0.4.45.

Alla fine avrai:
- Un backend Titan con autenticazione e database.
- Un frontend React + Prism + netron-react.
- Test unitari, di integrazione ed E2E.
- Un deployment Docker Compose su singolo host.

## I passaggi {#the-steps}

| Passaggio | Cosa realizzi | Tempo |
| ---- | -------------- | ---- |
| [1. Scaffold](./01-scaffold.md) | Monorepo vuoto → prima app Titan funzionante | 10 min |
| [2. Servizio](./02-service.md) | Un servizio RPC tipizzato supportato da un database reale | 20 min |
| [3. Autenticazione](./03-auth.md) | Accesso JWT, sessioni, metodi protetti da ruoli | 25 min |
| [4. Interfaccia frontend](./04-frontend.md) | Interfaccia React + Prism + netron-react che chiama il tuo servizio | 30 min |
| [5. Test](./05-tests.md) | Copertura di test unitari / di modulo / di integrazione / E2E | 25 min |
| [6. Deploy](./06-deploy.md) | Stack Docker Compose su un server | 30 min |

Totale: circa 2,5 ore partendo da zero.

## Convenzioni {#conventions}

- Inizia ogni passaggio dalla root del workspace. Crea le directory padre per i file mostrati e sostituisci eventuali segnaposto indicati come `<like this>`.
- Ogni passaggio riparte dal punto in cui è terminato il precedente.
- Il codice finale risiede in `apps/api/` e `apps/web/` all'interno del tuo monorepo.

## Prerequisiti {#prerequisites}

- [Node.js per il servizio e il supervisore](../getting-started/installation.md#prerequisites)
- pnpm 12 con [instradamento del registry di progetto](../getting-started/package-registry.md#pnpm)
- Docker per PostgreSQL locale e per il passaggio di deployment
- Il client `psql` per i file SQL nei passaggi 2 e 3
- Un editor di codice (consigliato VS Code per TypeScript)

## Conoscenze preliminari richieste {#what-this-tutorial-assumes-you-know}

- TypeScript al livello di chi ha già rilasciato un'app reale.
- React al livello di "useState + useEffect".
- Un po' di SQL.
- Basi di Git.

Cosa **non** ti serve:

- Esperienza con la Dependency Injection (la introdurremo quando necessario).
- Framework RPC (Netron risulterà chiaro lungo il percorso).
- Decoratori (a livello TypeScript, appresi tramite gli esempi).

## Al termine del percorso {#when-youre-done}

Saprai come:
- Definire un servizio Titan ed esporlo tramite Netron.
- Utilizzare efficacemente il container DI.
- Configurare autenticazione e RLS.
- Costruire un'interfaccia React con tipizzazione end-to-end.
- Testare a ogni livello.
- Distribuire in produzione.

Approfondisci poi con la [documentazione di riferimento](../intro.md) — ogni modulo, ogni API, ogni ricetta.
