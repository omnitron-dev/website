---
sidebar_position: 1
id: "de/utilities/index"
slug: "/de/docs/utilities"
title: "Übersicht"
description: "Wählen Sie ein Hilfspaket für Promises, IDs, Events, Binärdaten oder eine durchsuchbare Wissensdatenbank."
locale: "de"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Hilfspakete {#utilities}

Diese Pakete können einzeln installiert werden und teilen dieselbe Omnitron-Release-Version. Wählen Sie das Paket aus, das zu Ihrer Anwendung passt.

| Aufgabe | Paket | Was es bietet |
| --- | --- | --- |
| Asynchrone Aufgaben koordinieren | [Common](./common.md) | Promise-Hilfsfunktionen, begrenzte Nebenläufigkeit, Type Predicates und Datenstrukturen |
| URL-sichere Kennung generieren | [Cuid](./cuid.md) | Kollisionsresistente String-IDs |
| Event innerhalb eines Prozesses zustellen | [EventEmitter](./eventemitter.md) | Listener mit parallelem, seriellem und Reduktionsmodus |
| Wert für Speicherung oder Transport kodieren | [MessagePack](./msgpack.md) | Binäre Serialisierung mit registrierten Erweiterungen für zusätzliche Typen |
| Codebasis für die Suche indexieren | [KB](./kb.md) | Quellextraktion, Indexierung und Abfragen |

## Wo sie eingesetzt werden {#where-theyre-used}

Titan Events verwendet EventEmitter für seinen Event-Bus. Der Paket-Serialisierer von Netron nutzt MessagePack für binäres RPC. Die Omnitron-CLI stellt Agenten die KB-Suche und -Indexierung über `omnitron kb mcp` zur Verfügung.

## Eigenständige Nutzung {#standalone-use}

Um einen Wert in einem Node.js-Projekt hin und her zu serialisieren, installieren Sie den Codec und importieren seine beiden Operationen.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

Der Paketmanager installiert die Runtime-Abhängigkeiten des Codecs einschließlich Common. Der [Paketindex](../reference/packages.md) führt die weiteren Plattformpakete und ihre Aufgaben auf.
