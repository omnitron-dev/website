---
sidebar_position: 2
id: "fr/titan/logging/transports"
slug: "/fr/docs/titan/logging/transports"
title: "Transports de logs"
description: "Où vont les enregistrements de logs : stdout asynchrone, flux de destination supplémentaires et collecteur asynchrone ITransport."
locale: "fr"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# Transports de logs {#log-transports}

Le logger de Titan repose sur Pino. Chaque ligne de log est envoyée vers stdout (de façon asynchrone, ou via `multistream` lorsqu'il existe des collecteurs supplémentaires). En plus de cela, vous disposez de **deux** moyens de diffuser les enregistrements ailleurs :

- **`destinations`** — des flux Pino bruts. Chacun reçoit la ligne JSON sérialisée sous forme de `Buffer`/bloc et est branché directement dans le `multistream` de Pino.
- **`transports`** (`ITransport`) — des objets dont la méthode `write(log)` reçoit chaque **enregistrement entièrement sérialisé puis reconverti en objet**, délivré **hors** du chemin critique de Pino et **isolé** dans un bloc try/catch. `flush()` est attendue via `await` par `LoggerService.flush()`.

Les deux approches sont fonctionnelles. Cette page couvre le chemin d'écriture, puis `destinations`, ensuite `transports`, et enfin quand utiliser l'un ou l'autre.

## Le véritable chemin d'écriture : les flux Pino asynchrones {#the-real-write-path-async-pino-streams}

Lorsque le module démarre (`LoggerModule.forRoot(...)`), `LoggerService` construit le logger Pino racine selon l'une des configurations suivantes :

- **Ni `destinations`, ni `transports`, sortie JSON** — Pino écrit vers une **destination stdout asynchrone** (`pino.destination({ dest: 1, sync: false })`). Les appels de log ne bloquent pas la boucle d'événements sur l'appel système `write()`. C'est la configuration par défaut pour la quasi-totalité des applications en production.
- **Sortie formatée, sans collecteurs supplémentaires** — Pino écrit via un flux `pino-pretty` directement vers stdout (voir [Format de sortie](./overview.md)).
- **`destinations` et/ou `transports` configurés** — Pino écrit via `multistream` vers le flux stdout **plus** chaque flux de `destinations` **plus** (dès qu'un transport est enregistré) un unique flux de diffusion (*fan-out*) qui alimente les collecteurs `ITransport`. Chaque flux `destinations` fourni par l'utilisateur est encapsulé dans **`LogSinkGuard`** (`packages/titan/src/modules/logger/sink-guard.ts`), qui prend en charge `delivery?: 'sync' | 'async'`, plafonne les données en attente en mémoire tampon à **1 Mio** (`MAX_PENDING_BYTES`), applique un délai d'attente d'acquittement d'écriture de **30 s** et isole les erreurs de flux afin qu'un collecteur lent ou défaillant ne place jamais l'enveloppe dans l'état d'erreur de `Writable` ni ne bloque les flux frères.

Source : la branche de sélection de flux dans `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) et `LogSinkGuard` (`packages/titan/src/modules/logger/sink-guard.ts`).

### Diffusion vers des flux supplémentaires avec `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` est la méthode par flux bruts permettant d'envoyer les mêmes lignes de log JSON vers un autre endroit que stdout — un fichier, un socket, un second collecteur. Chaque entrée est soit un `WritableStream` brut, soit `{ stream, level?, delivery?: 'sync' | 'async' }`, et reçoit du JSON formaté par Pino sous forme de bloc :

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

Inspectez la mise en mémoire tampon, les pertes et les erreurs par collecteur à l'exécution via `loggerService.getSinkHealth(): LogSinkHealth[]`.

Le flux stdout est toujours inclus comme premier flux ; vos entrées y sont ajoutées en parallèle. Utilisez `pino.destination()` ou `fs.createWriteStream()` pour les cibles fichier. L'option est typée sur `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` dans `logger.types.ts`).

### Stdout asynchrone et arrêt du processus {#async-stdout-and-shutdown}

Lorsque stdout est la destination asynchrone, les lignes mises en mémoire tampon peuvent être perdues si le processus est tué brutalement. Pour récupérer ce qui peut l'être lors d'un arrêt propre, `LoggerService` installe un hook de vidage à l'échelle du processus sur `beforeExit`, `SIGTERM` et `SIGINT`, qui appelle `flushSync()` sur chaque destination asynchrone enregistrée (`LoggerService.installFlushOnExit`). `SIGKILL` entraîne tout de même la perte des données non vidées — aucune récupération en espace utilisateur n'est possible dans ce cas.

Le hook de vidage est installé **une seule fois par processus** et suit la destination de chaque instance `LoggerService` dans un `Set` partagé, de sorte que les initialisations répétées (tests, rechargement à chaud) n'omettent ni ne doublent le vidage.

## L'interface `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Seuls `name` et `write` sont requis ; `flush` est facultatif. Il n'existe pas de méthode `dispose()`, ni de hook `filter`, ni d'options `bufferSize`/`flushEveryMs`. (Définition : l'interface `ITransport` dans `logger.types.ts`.)

### Comment `write()` est pilotée {#how-write-is-driven}

La méthode `write()` d'un transport enregistré **est appelée pour chaque ligne de log**, avec les garanties suivantes (`LoggerService.createTransportFanout`) :

- **Elle reçoit l'enregistrement entièrement sérialisé, reconverti en objet.** Le flux de diffusion est branché dans le `multistream` de Pino ; il reçoit donc exactement ce que Pino émet — du JSON, que le service analyse avec `JSON.parse` avant d'appeler `write(record)`. (Si, pour une raison quelconque, une ligne n'est pas un JSON valide, la chaîne brute est transmise à la place.)
- **Après les processeurs, après le filtrage par niveau.** Les enregistrements arrivent après que le [pipeline de processeurs](./processors.md) les a transformés ou filtrés, et uniquement pour les logs ayant passé le filtre de niveau.
- **Hors du chemin critique.** La livraison est différée d'une macrotâche (`setImmediate`), de sorte qu'un `transport.write` lent ou synchrone ne peut jamais bloquer le chemin critique de Pino (le `setImmediate` dans `createTransportFanout`).
- **Bornée et isolée des erreurs.** Chaque transport s'exécute via `deliverTransport()` dans son propre bloc try/catch avec un délai d'attente d'acquittement de **5 s** (abandonnant les écritures pendant les fenêtres en cours d'exécution ou de temporisation plutôt que de laisser croître des files d'attente illimitées) ; les promesses rejetées sont consignées dans l'état de santé du collecteur sans faire planter la journalisation ni affecter les transports frères.

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` confirme toutes les `destinations` protégées et attend l'exécution de `flush()` sur chaque transport enregistré qui en définit une (`LoggerService.flush`). Si une destination ou un transport présente des octets non confirmés, des octets perdus ou des erreurs de livraison enregistrées, **`flush()` lève une `AggregateError`** plutôt que de réussir silencieusement. Inspectez les compteurs des collecteurs à tout moment via `loggerService.getSinkHealth(): LogSinkHealth[]`.

### Avertissement : configurez les transports dans `forRoot` {#caveat-configure-transports-at-forroot}

Le flux de diffusion qui alimente les transports est créé **à l'initialisation**, et uniquement si au moins un transport était enregistré à ce moment-là — c'est la branche multistream qui le raccorde (la branche multistream de `LoggerService.initialize`). Conséquences :

- **Configurez les transports dans `forRoot`** (ou via le constructeur) pour garantir la livraison. La liste active `this.transports` est lue à chaque écriture, donc les transports ajoutés à l'initialisation reçoivent tous les enregistrements.
- **`addTransport()` après l'initialisation** n'est pris en compte **que si le logger a été initialisé avec au moins un transport** (c'est ce qui a créé le flux de diffusion ; la liste active qu'il lit inclut alors le nouveau transport). Si le logger a démarré avec **zéro** transport, aucun flux de diffusion n'existe : un appel ultérieur à `addTransport()` enregistrera bien le transport (et son `flush()` sera tout de même exécuté), mais son `write()` ne recevra aucun enregistrement. En cas de doute, enregistrez vos transports dès le départ.

## Transport intégré {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

L'unique transport d'exemple fourni. Son constructeur accepte un `ILogger` **optionnel** (paramètre positionnel — il n'y a pas d'objet d'options, ni d'option `pretty`/`stderr`/`filter`), et `write(log)` transfère l'appel à `logger?.info({ log }, 'Console transport log')`. Sans logger, il ne fait rien. (Source : `ConsoleTransport` dans `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Il s'agit davantage d'une implémentation de référence que d'un collecteur de production — pour une sortie courante, vous n'avez pas besoin de transport du tout (stdout est utilisé par défaut, et `destinations` couvre les flux bruts supplémentaires). Il n'existe **pas de `FileTransport`** ni de rotation intégrée : utilisez `destinations` avec un flux d'écriture rotatif, ou (choix courant en production) écrivez le JSON sur stdout et laissez un agent de collecte au niveau du système d'exploitation gérer les fichiers et la rotation.

## `destinations` ou `transports` : lequel choisir {#destinations-vs-transports-which-to-use}

Les deux diffusent les enregistrements vers l'extérieur ; ils diffèrent par ce qu'ils reçoivent et la manière dont ils s'exécutent :

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Reçoit | bloc JSON sérialisé brut (`Buffer`) | **objet** d'enregistrement analysé |
| Raccordement | une branche `multistream` de Pino | un flux de diffusion → `write(record)` |
| Ordonnancement | `multistream` de Pino encapsulé dans `LogSinkGuard` (`delivery?: 'sync' \| 'async'`, plafond 1 Mio, délai d'acquittement 30 s) | Macrotâche différée avec délai d'acquittement de 5 s et abandon pendant les fenêtres en cours / de temporisation |
| Gestion des erreurs | Isolée par `LogSinkGuard` (n'entre jamais dans l'état d'erreur `Writable` ; suivie dans `getSinkHealth()`) | Isolée par un try/catch par transport (suivie dans `getSinkHealth()`) |
| Cycle de vie | `flushSync()` à la sortie (stdout asynchrone) + confirmé par `LoggerService.flush()` (lève `AggregateError` en cas de pertes/erreurs) | `flush()` attendu par `LoggerService.flush()` (lève `AggregateError` en cas de pertes/erreurs) |
| Ajout dynamique | s.o. (défini dans `forRoot`) | `addTransport()` fonctionne **si et seulement si** ≥1 transport à l'initialisation |
| Idéal pour | collecteurs d'octets bruts à haut débit (fichiers, sockets) | collecteurs structurés nécessitant l'objet analysé + isolation des erreurs |

Règle générale : optez pour **`destinations`** lorsque vous souhaitez récupérer les octets JSON bruts sur un flux (rotation de fichiers, socket, agent de collecte système) ; optez pour **`transports`** lorsque vous avez besoin de l'objet d'enregistrement analysé, d'une livraison isolée du chemin critique et des collecteurs frères, ou d'un hook de cycle de vie `flush()`.

## Anti-patrons {#anti-patterns}

- **Ajouter le premier transport après l'initialisation.** Avec zéro transport dans `forRoot`, aucun flux de diffusion n'existe, si bien qu'un appel ultérieur à `addTransport()` ne délivrera pas `write()`. Enregistrez au moins un transport dès le départ.
- **Effectuer un traitement synchrone lourd dans `write()`.** La livraison s'effectue hors du chemin critique, mais un transport bloquant monopolise tout de même la boucle d'événements durant sa macrotâche. Regroupez par lots et expédiez de manière asynchrone (voir `flush()`).
- **Écritures fichier synchrones dans un flux `destinations`.** Elles bloquent la boucle d'événements. Préférez un flux asynchrone associé à un agent de collecte de logs au niveau du système d'exploitation.
- **Écrire des enregistrements structurés sous forme de texte.** Un collecteur qui fait `String(log)` annule l'intérêt de la journalisation structurée. Conservez le JSON ou l'objet intact.
- **Compter sur un `FileTransport` ou une rotation intégrée.** Il n'y en a pas. Utilisez `destinations` avec un flux rotatif, ou expédiez stdout.
