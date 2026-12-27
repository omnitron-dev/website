---
sidebar_position: 1
id: "it/foundations/principles"
slug: "/it/docs/foundations/principles"
title: "Principi"
description: "Privacy, ownership, contratti condivisi e gestione responsabile lungo l'intero stack."
locale: "it"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# Principi {#principles}

Omnitron riunisce codice applicativo e operazioni in un unico sistema che puoi
ospitare e ispezionare. Privacy, sicurezza e affidabilità operativa ne definiscono i confini.

## Mantieni esplicita l'ownership {#keep-ownership-explicit}

L'operatore sceglie dove viene eseguito il sistema, dove vengono archiviati i suoi dati
e chi può controllarlo. Non esiste alcun control plane obbligatorio del vendor. La telemetria operativa
serve l'operatore tramite lo storage configurato e le connessioni della flotta.

Documenta le connessioni esterne, distingui l'autorità applicativa dall'autorità
dell'operatore e mantieni visibili gli esiti di rilascio e ripristino. Questi sono
contratti ingegneristici, non la promessa che il solo self-hosting renda sicuro un sistema. La
[guida su privacy e ownership](./privacy.md) descrive i confini nel dettaglio.

## Condividi i contratti {#share-contracts}

I client Netron possono compilare contro le interfacce di servizio senza generare un
SDK client. Mantieni questi tipi in un pacchetto condiviso oppure usa importazioni type-only.
Versiona il contratto quando chiamanti distribuiti in modo indipendente richiedono comportamenti diversi.

Una firma TypeScript è un vincolo a compile-time. A runtime, valida
gli input, autentica i chiamanti e autorizza ogni operazione protetta.
La serializzazione non sostituisce questi controlli.

## Componi in modo esplicito {#compose-explicitly}

Dichiara provider, import ed export nei moduli. Usa injection token
dove le implementazioni variano. Configurazione e logging sono registrati come
moduli core per impostazione predefinita; le capacità aggiuntive sono opt-in.

Le dipendenze tra moduli continuano a contare. Un lock distribuito richiede Redis; un
modulo database richiede un driver e una connessione attiva. Leggi la
[mappa dei moduli](../titan/modules/module-map.mdx) prima di comporre un sistema.

Titan supporta il discovery opzionale sul filesystem, ma la registrazione esplicita
dei moduli rende più semplice verificare le dipendenze all'avvio.

## Rendi osservabile il ciclo di vita {#make-lifecycle-observable}

I servizi acquisiscono risorse durante l'inizializzazione e l'avvio, per poi rilasciarle
durante lo shutdown. Imposta timeout e rendi lo shutdown sicuro per il lavoro
in corso. Testa sia gli avvii falliti e gli shutdown interrotti, sia il percorso nominale.

Il [riferimento sul ciclo di vita](../titan/application/lifecycle.md) descrive
l'ordinamento. Evita di fare affidamento sull'esatto interleaving di provider non correlati.

## Separa il runtime dalla supervisione {#separate-runtime-from-supervision}

Un'applicazione Titan è un normale processo. Usa un process supervisor adeguato
al tuo deployment. Aggiungi Omnitron quando hai bisogno del suo modello di progetto,
della gestione dell'infrastruttura, del workflow di rilascio o delle operazioni remote.

La CLI e la console web usano i servizi RPC del demone. L'accesso operativo
ha una propria identità e propri permessi; condividere un trasporto non concede
la stessa autorità a ogni chiamante.

## Segnala ciò che è accaduto {#report-what-happened}

Restituisci errori tipizzati, registra un contesto sufficiente per diagnosticare i guasti e tieni
i dettagli sensibili fuori dalle risposte pubbliche. Readiness, avvio riuscito del processo
e deployment riuscito sono affermazioni diverse. Verifica ciascuna al
livello che ne detiene la responsabilità.

Per le pratiche di deployment, continua con
[Idoneità alla produzione](../deployment/production-readiness.md).
