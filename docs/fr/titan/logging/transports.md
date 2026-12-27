---
sidebar_position: 2
id: "fr/titan/logging/transports"
slug: "/fr/docs/titan/logging/transports"
title: "Transports de logs"
description: "Où vont les enregistrements de logs : stdout asynchrone, flux de destination supplémentaires et récepteur asynchrone ITransport."
locale: "fr"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# Transports de logs {#log-transports}

Le logger de Titan repose sur Pino. Chaque ligne de log est envoyée vers stdout (de manière asynchrone, ou via `multistream` lorsqu'il existe des récepteurs supplémentaires). En plus de cela, vous disposez de **deux** moyens pour diffuser les enregistrements ailleurs :

- **`destinations`** — des flux Pino bruts. Chacun reçoit la ligne JSON sérialisée sous forme de `Buffer`/chunk et est directement branché sur le `multistream` de Pino.
- **`transports`** (`ITransport`) — des objets dont la méthode `write(log)` reçoit chaque **enregistrement entièrement sérialisé et re-parsé en objet**, transmis **en dehors** du chemin critique de Pino et **isolé** dans un try/catch. `flush()` est attendu par `LoggerService.flush()`.

Les deux approches sont fonctionnelles. Cette page présente le chemin d'écriture, puis `destinations`, ensuite `transports`, et enfin quand utiliser l'une ou l'autre.

## Le véritable chemin d'écriture : les flux Pino asynchrones {#the-real-write-path-async-pino-streams}

Au démarrage du module (`LoggerModule.forRoot(...)`), `LoggerService` construit le logger Pino racine selon l'une des configurations suivantes :

- **Aucun `destinations`, aucun `transports`, sortie JSON** — Pino écrit vers une **destination stdout asynchrone** (`pino.destination({ dest: 1, sync: false })`). Les appels de log ne bloquent pas la boucle d'événements sur l'appel système `write()`. C'est le comportement par défaut pour la quasi-totalité des applications en production.
- **Sortie formatée (pretty), aucun récepteur supplémentaire** — Pino écrit directement vers stdout via un flux `pino-pretty` (voir [Format de sortie](./overview.md)).
- **`destinations` et/ou `transports` configurés** — Pino écrit via `multistream` sur le flux stdout **plus** chaque flux `destinations` **plus** (lorsqu'au moins un transport est enregistré) un unique flux de diffusion (fan-out) qui alimente les récepteurs `ITransport`. Chaque flux `destinations` fourni par l'utilisateur est encapsulé dans un relais asynchrone afin qu'un consommateur lent ou entièrement synchrone ne puisse pas bloquer le chemin critique de Pino ni les autres flux.

Source : la branche de sélection de flux dans `LoggerService.initialize` (`packages/titan/src/modules/logger/logger.service.ts`) et le relais `wrapAsyncStream` dans le même fichier.

### Diffuser vers des flux supplémentaires avec `destinations` {#fanning-out-to-extra-streams-with-destinations}

`destinations` est l'approche par flux brut permettant d'envoyer les mêmes lignes de log JSON ailleurs que vers stdout — un fichier, un socket, un second récepteur. Chaque entrée est soit un `WritableStream` brut, soit `{ stream, level }`, et reçoit le JSON formaté par Pino sous forme de chunk :

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

Le flux stdout est toujours inclus comme premier flux ; vos entrées sont ajoutées en parallèle. Utilisez `pino.destination()` ou `fs.createWriteStream()` pour les cibles fichier. L'option est typée sur `ILoggerModuleOptions.destinations` (`ILoggerModuleOptions.destinations` dans `logger.types.ts`).

### Stdout asynchrone et arrêt du processus {#async-stdout-and-shutdown}

Lorsque stdout est la destination asynchrone, les lignes mises en tampon peuvent être perdues si le processus est tué brutalement. Pour récupérer un maximum de données lors d'un arrêt propre, `LoggerService` installe un hook de vidage à l'échelle du processus sur `beforeExit`, `SIGTERM` et `SIGINT`, qui appelle `flushSync()` sur chaque destination asynchrone enregistrée (`LoggerService.installFlushOnExit`). Avec `SIGKILL`, les données non vidées restent perdues — il n'existe aucun mécanisme de récupération en espace utilisateur pour ce signal.

Le hook de vidage est installé **une seule fois par processus** et suit la destination de chaque instance de `LoggerService` dans un `Set` partagé, de sorte que les initialisations répétées (tests, rechargement à chaud) n'omettent pas le vidage ni ne le déclenchent deux fois.

## L'interface `ITransport` {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

Seuls `name` et `write` sont requis ; `flush` est optionnel. Il n'y a ni méthode `dispose()`, ni hook `filter`, ni options `bufferSize`/`flushEveryMs`. (Définition : l'interface `ITransport` dans `logger.types.ts`.)

### Fonctionnement de `write()` {#how-write-is-driven}

La méthode `write()` d'un transport enregistré **est appelée pour chaque ligne de log**, avec les garanties suivantes (`LoggerService.createTransportFanout`) :

- **Elle reçoit l'enregistrement entièrement sérialisé, re-parsé en objet.** Le flux de diffusion se trouve dans le `multistream` de Pino ; il reçoit donc exactement ce que Pino émet — du JSON, que le service analyse avec `JSON.parse` avant d'appeler `write(record)`. (Si une ligne s'avère ne pas être un JSON valide, la chaîne brute est transmise à la place.)
- **Après les processeurs et après le filtrage par niveau.** Les enregistrements arrivent une fois que le [pipeline de processeurs](./processors.md) les a transformés ou ignorés, et uniquement pour les logs ayant passé le filtre de niveau.
- **En dehors du chemin critique.** La livraison est différée d'une macrotâche (`setImmediate`), de sorte qu'un `transport.write` lent ou synchrone ne puisse jamais bloquer le chemin critique de Pino (le `setImmediate` dans `createTransportFanout`).
- **Isolation des erreurs.** Chaque transport s'exécute dans son propre try/catch et les promesses rejetées sont interceptées : un transport qui lève une exception ou rejette une promesse ne peut jamais casser la journalisation ni affecter les autres transports (le try/catch par transport dans `createTransportFanout`).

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

`LoggerService.flush()` attend `flush()` sur chaque transport enregistré qui définit cette méthode (`LoggerService.flush`). Appelez-la lors de l'arrêt afin de vider tout ce qu'un transport a mis en tampon.

### Mise en garde : configurez les transports dans `forRoot` {#caveat-configure-transports-at-forroot}

Le flux de diffusion qui alimente les transports est créé **à l'initialisation**, et uniquement si au moins un transport a été enregistré à ce moment-là — c'est la branche multistream qui le raccorde (la branche multistream de `LoggerService.initialize`). Conséquences :

- **Configurez les transports dans `forRoot`** (ou via le constructeur) pour garantir la livraison. La liste active `this.transports` est lue à chaque écriture, donc tous les transports ajoutés à l'initialisation reçoivent les enregistrements.
- **`addTransport()` après l'initialisation** n'est pris en compte **que si le logger a été initialisé avec au moins un transport** (c'est ce qui crée le flux de diffusion ; la liste active qu'il lit inclut alors le nouveau transport). Si le logger a démarré avec **zéro** transport, il n'existe aucun flux de diffusion : un appel ultérieur à `addTransport()` enregistrera bien le transport (et son `flush()` sera tout de même exécuté), mais son `write()` ne recevra aucun enregistrement. En cas de doute, enregistrez vos transports dès le départ.

## Transport intégré {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

L'unique transport d'exemple fourni d'origine. Son constructeur accepte un `ILogger` **optionnel** (paramètre positionnel — il n'y a pas d'objet d'options ni d'options `pretty`/`stderr`/`filter`), et `write(log)` relaie vers `logger?.info({ log }, 'Console transport log')`. Sans logger, il ne fait rien. (Source : `ConsoleTransport` dans `logger.module.ts`.)

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

Il s'agit davantage d'une implémentation de référence que d'un récepteur de production — pour une sortie standard, vous n'avez pas du tout besoin de transport (stdout est la valeur par défaut, et `destinations` couvre les flux bruts supplémentaires). Il n'existe **aucun `FileTransport`** ni aucune rotation intégrée : utilisez `destinations` avec un flux d'écriture rotatif, ou (le choix courant en production) écrivez le JSON sur stdout et laissez un collecteur au niveau du système d'exploitation gérer les fichiers et la rotation.

## `destinations` ou `transports` : lequel choisir {#destinations-vs-transports-which-to-use}

Les deux diffusent les enregistrements ; ils diffèrent par ce qu'ils reçoivent et par leur mode d'exécution :

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| Reçoit | chunk JSON sérialisé brut (`Buffer`) | **objet** d'enregistrement parsé |
| Câblage | une branche `multistream` de Pino | un flux de diffusion → `write(record)` |
| Ordonnancement | `multistream` de Pino (flux utilisateur encapsulés en asynchrone) | toujours différé d'une macrotâche |
| Gestion des erreurs | un `_write` qui lève une exception remonte comme erreur de flux | try/catch isolé par transport |
| Cycle de vie | `flushSync()` à la sortie (stdout asynchrone uniquement) | `flush()` attendu par `LoggerService.flush()` |
| Ajout dynamique | n/a (défini dans `forRoot`) | `addTransport()` fonctionne **ssi** ≥1 transport à l'initialisation |
| Idéal pour | les récepteurs d'octets bruts à haut débit (fichiers, sockets) | les récepteurs structurés nécessitant l'objet parsé + isolation des erreurs |

Règle générale : optez pour **`destinations`** lorsque vous voulez les octets JSON bruts sur un flux (rotation de fichiers, socket, collecteur système) ; optez pour **`transports`** lorsque vous voulez l'objet d'enregistrement parsé, une livraison isolée du chemin critique et des autres récepteurs, ou un hook de cycle de vie `flush()`.

## Anti-patrons {#anti-patterns}

- **Ajouter le premier transport après l'initialisation.** Avec zéro transport dans `forRoot`, aucun flux de diffusion n'existe ; un appel ultérieur à `addTransport()` ne livrera donc pas `write()`. Enregistrez au moins un transport dès le départ.
- **Traitement synchrone lourd dans `write()`.** La livraison se fait hors du chemin critique, mais un transport bloquant monopolise tout de même la boucle d'événements durant sa macrotâche. Regroupez par lots et envoyez de manière asynchrone (voir `flush()`).
- **Écritures synchrones sur fichier dans un flux `destinations`.** Elles bloquent la boucle d'événements. Privilégiez un flux asynchrone combiné à un collecteur de logs au niveau du système d'exploitation.
- **Écrire des enregistrements structurés sous forme de texte.** Un récepteur qui fait `String(log)` annule l'intérêt de la journalisation structurée. Conservez le JSON ou l'objet intact.
- **Compter sur un `FileTransport` ou une rotation intégrée.** Il n'en existe pas. Utilisez `destinations` avec un flux rotatif, ou collectez stdout.
