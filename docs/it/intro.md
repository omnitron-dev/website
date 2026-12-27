---
sidebar_position: 1
id: "it/intro"
slug: "/it/docs/intro"
title: "Introduzione"
description: "Scegli un tutorial, ispeziona un nodo in esecuzione, segui un deployment o trova un'API pubblica."
locale: "it"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Inizia con Omnitron {#get-started-with-omnitron}

Realizza un servizio TypeScript, connetti un client o esegui servizi sulle tue macchine.
Inizia dalla [guida rapida](./getting-started/quickstart.md) per vedere un client invocare
`signals.read()` tramite HTTP. Esegui l'esempio in locale con Node.js
e npm. Non sono richiesti account, database, Docker o demoni.

## Scegli un punto di partenza {#choose-a-starting-point}

| Voglio… | Inizia da qui | Verifica il risultato |
| --- | --- | --- |
| Installare un pacchetto | [Registro dei pacchetti](./getting-started/package-registry.md) | Leggere una versione specifica di Titan senza effettuare l'accesso |
| Imparare costruendo | [Tutorial applicativo](./tutorial/index.md) | Invocare un servizio da un client React |
| Controllare un nodo in esecuzione | [Stato dalla CLI](./omnitron/cli.md#check-a-running-node) | Verificare la corrispondenza tra owner, build e processi figli |
| Analizzare un singolo stack | [Creare un comando di sola lettura](./omnitron/cli.md#inspect-one-stack) | Confrontare lo stato di salute dell'applicazione con la disponibilità dell'infrastruttura |
| Seguire una release | [Verifiche di deployment](./omnitron/cli.md#trace-a-deployment) | Verificare la release selezionata e ciascuna generazione in esecuzione |
| Trovare un pacchetto o un simbolo | [Indice API](./reference/api-index.mdx) | Confrontare il percorso di importazione e i sorgenti con la propria build |
| Decidere dove eseguire il sistema | [Privacy e proprietà dei dati](./foundations/privacy.md) | Identificare ogni archivio dati e connessione esterna |

## Lo stack {#the-stack}

[Titan](./titan/overview.md) esegue il tuo servizio. [Netron](./titan/netron.md) lo collega a un
client browser tramite HTTP o WebSocket.
[Prism](./frontend/prism/index.md) fornisce componenti React.
[Lumen](./lumen/overview.md) pubblica la documentazione.

Il [supervisore Omnitron](./omnitron/overview.md) è opzionale. Gestisce
processi e infrastruttura tramite CLI e Console.
[Esplora un nodo](./omnitron/architecture.md) per tracciare un comando attraverso backend,
owner e guardian.

## Contratti sulla rete {#contracts-across-the-wire}

Condividere un tipo TypeScript intercetta gli errori quando entrambe le parti compilano sullo stesso
contratto. A runtime, [valida gli input](./titan/validation/overview.md),
[autentica i chiamanti](./titan/netron/authentication.md) e
[versiona i servizi](./titan/netron/services.md) distribuiti in modo indipendente.

## Aggiungere funzionalità in modo intenzionale {#add-capabilities-deliberately}

Scegli l'attività successiva dalla [mappa per sviluppatori](./getting-started/developer-map.md).
Ogni guida è affiancata da una verifica concreta. Per i requisiti del ciclo di vita e la configurazione
dei singoli pacchetti, consulta la [mappa dei moduli Titan](./titan/modules/module-map.mdx).

## Verificare lo stato di implementazione prima di adottare un design {#read-implementation-status-before-adopting-a-design}

Una **Design RFC** descrive una proposta. Ad esempio, il
[design dell'autorizzazione](./auth/index.md) copre aspetti più ampi rispetto ai
[ruoli operatore](./omnitron/auth-rbac.md) del supervisore. Consulta la [compatibilità](./reference/compatibility.md)
e le [note di rilascio](./community/changelog.md) per la versione in uso.

## Lavorare dai sorgenti {#work-from-source}

La [piattaforma](https://github.com/omnitron-dev/omni) e la
[documentazione](https://github.com/omnitron-dev/website) hanno repository separati.
La [guida ai contributi](./community/contributing.md) spiega come verificarli entrambi.
