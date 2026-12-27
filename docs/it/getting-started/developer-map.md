---
id: "it/getting-started/developer-map"
slug: "/it/docs/getting-started/developer-map"
title: "Mappa dello sviluppatore"
description: "Percorsi diretti da un'attività di sviluppo alla guida, al riferimento API e al passaggio di verifica."
locale: "it"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Mappa dello sviluppatore {#developer-map}

Scegli l'attività che stai svolgendo ora. Ogni percorso collega una guida pratica
al riferimento necessario quando l'applicazione diventa più complessa.

## Costruire un backend {#build-a-backend}

| Attività | Guida | Verifica |
| --- | --- | --- |
| Configurare l'accesso ai pacchetti | [Configurazione del registry](./package-registry.md) | Leggere i metadati del pacchetto e verificare l'host dell'archivio |
| Avviare un servizio | [Avvio rapido](./quickstart.md) · [Ciclo di vita](../titan/application/lifecycle.md) | Compilare, effettuare una chiamata RPC, arrestare in modo pulito |
| Organizzare le dipendenze | [Sistema di moduli](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Risolvere il grafo e testare gli override |
| Archiviare i dati | [Database](../titan/modules/database.mdx) | Eseguire le migrazioni e testare il rollback delle transazioni |
| Autenticare le chiamate | [Emissione di token](../auth/token-issuance.md) · [Autenticazione RPC](../titan/netron/authentication.md) | Testare credenziali mancanti, scadute e insufficienti |
| Isolare i tenant | [Guardie di contesto](../titan/modules/rls.md) · [Database](../titan/modules/database.mdx) | Tentare una lettura e una scrittura cross-tenant |
| Coordinare il lavoro | [Lock](../titan/modules/lock.mdx) · [Scheduler](../titan/modules/scheduler.mdx) | Testare la perdita del lock, i job sovrapposti e lo shutdown |
| Gestire il ripristino dalle dipendenze | [Resilienza](../titan/resilience/overview.md) | Verificare timeout, esaurimento delle risorse e ripristino |

## Costruire un'interfaccia {#build-an-interface}

| Attività | Guida | Verifica |
| --- | --- | --- |
| Chiamare RPC da qualsiasi UI | [Client browser](../frontend/netron/browser.md) | Connettersi, chiamare, gestire un errore tipizzato, disconnettersi |
| Eseguire query da React | [Binding React](../frontend/netron/react.md) · [Caching](../frontend/netron/caching.md) | Stato di caricamento, vuoto, errore, mutazione e invalidazione |
| Comporre una schermata | [Componenti Prism](../frontend/prism/components.md) · [Layout](../frontend/prism/layouts.md) | Navigazione da tastiera e viewport stretto |
| Acquisire input | [Form](../frontend/prism/forms.md) | Validazione lato client e rifiuto lato server |
| Rendere persistenti le preferenze | [Stato](../frontend/prism/state.md) · [Tema](../frontend/prism/theme.md) | Hydration e una migrazione dello stato persistente |
| Chiamare un endpoint REST | [Client HTTP](../frontend/prism/http.md) | Cancellazione e policy di retry esplicita |
| Adattare il sorgente dei componenti | [CLI Prism](../frontend/prism/cli.md) | Esaminare il codice copiato e il diff del registry |
| Validare l'accessibilità | [Accessibilità](../frontend/prism/accessibility.md) | Focus, etichette, entrambi i temi e zoom |

## Testare e gestire {#test-and-operate}

| Attività | Guida | Verifica |
| --- | --- | --- |
| Testare un modulo | [Testing](../testing/index.md) · [Helper per i test](../testing/testing-package.md) | Attendere il cleanup; isolare stato e storage |
| Supervisionare le applicazioni | [Operazioni](../omnitron/overview.md) · [Configurazione](../omnitron/configuration.md) | Stato di salute, riavvio e comportamento allo shutdown |
| Distribuire una release | [Ciclo di vita delle release](../omnitron/releases.md) | Build, gate, deploy, attestazione e prova di rollback |
| Diagnosticare un deployment | [CLI](../omnitron/cli.md) · [Osservabilità](../omnitron/observability.md) | Ispezionare il runtime effettivo e i risultati diagnostici |
| Preparare la produzione | [Idoneità alla produzione](../deployment/production-readiness.md) | Verificare le procedure di guasto e ripristino |

## Creare progetti e automatizzare il lavoro {#projects-and-automation}

| Attività | Guida | Verifica |
| --- | --- | --- |
| Scegliere uno starter | [Progetti e stack](../omnitron/projects.md#choose-a-project) | Eseguire il servizio generato, l'operazione sul database o il task Xec |
| Collegare un team di agenti | [Agent Studio](../omnitron/studio.md#team-room) | Assegnare un'attività delimitata e ispezionarne il risultato nella stanza del progetto |
| Rispondere a un evento dell'host | [Flussi di eventi](../omnitron/flows.md#disk-space) | Visualizzare in anteprima le letture normali, di spazio ridotto e di ripristino prima dell'attivazione |
| Ispezionare un'esecuzione interrotta | [Pipeline](../omnitron/automation.md) | Confrontare i risultati dei passaggi con le ricevute remote prima di riprendere |

## Trovare l'API esatta {#find-the-exact-api}

Usa l'[indice dei pacchetti](../reference/packages.md) per scegliere una dipendenza
e l'[indice delle API](../reference/api-index.mdx) per trovare un export o un percorso
di importazione. La [mappa dei moduli](../titan/modules/module-map.mdx) spiega la composizione.
Il [glossario](../reference/glossary.md) chiarisce la terminologia.

Le pagine contrassegnate come **Design RFC** descrivono un'architettura applicativa che richiede
ulteriore implementazione. Leggi il riferimento del modulo distribuito prima di
adottare la forma del codice di una RFC.
