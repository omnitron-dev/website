---
sidebar_position: 6
id: "de/titan/identifiers"
slug: "/de/docs/titan/identifiers"
title: "Identifikatoren"
description: "Welchen ID-Generator Sie wählen sollten und warum der Standard zeitlich geordnet ist."
locale: "de"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Identifikatoren {#identifiers}

`@omnitron-dev/titan/utils` liefert acht ID-Generatoren mit. Sie unterscheiden sich
darin, was sie garantieren, und diese Unterschiede spielen vor allem dort eine
Rolle, wo die ID zu einem Datenbankschlüssel wird.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — der Standard für gespeicherte Zeilen {#generateuuidv7--the-default-for-stored-rows}

Eine UUIDv7 nach RFC 9562: ein 48-Bit-Millisekunden-Zeitstempel, eine
4-Bit-Version, ein 12-Bit-Zähler, eine 2-Bit-Variante und 62 Bit Zufälligkeit
(insgesamt 128 Bit). Daraus ergeben sich zwei Eigenschaften, die beide äußerst
nützlich sind.

**Sie sortiert sich als String nach Erstellungszeit.** `01a07bd1-66a7-7c7a-…` —
der führende Hexadezimalteil ist der Zeitstempel, sodass die lexikalische
Reihenfolge der chronologischen entspricht. Ein darauf basierender B-Tree hängt
neue Einträge an einer Seite an, statt in zufällige Seiten zu schreiben — das
ist der Unterschied zwischen einer heißen Blattseite und einem verstreuten
Index. Ein UUIDv4-Primärschlüssel gibt diese Lokalität grundlos auf.

**Sie ist innerhalb eines Prozesses monoton.** Innerhalb derselben Millisekunde
wird der Zähler erhöht (4096 pro ms). Bei einem Zählerüberlauf rückt der
Zeitstempel um eins vor, anstatt sich zu wiederholen — die Sortierreihenfolge
bleibt also selbst bei einem Burst erhalten, der schneller als die Uhr ist.

Gemessen, nicht nur abgeleitet: 20 000 aufeinanderfolgende Aufrufe kommen
bereits sortiert und ohne Duplikate heraus.

Die Zufallszahlen stammen aus `node:crypto` und werden aus einem
640-Byte-Pool entnommen, der etwa alle 64 IDs neu gefüllt wird — bei einem Burst
fällt also nur ein einziger Syscall an statt vierundsechzig.

`generateUuid()` ist ein Alias hierfür. Bevorzugen Sie den expliziten Namen —
`Uuid` allein wird von den meisten als „v4“ gelesen, und genau auf die Version
kommt es hier an.

## Die übrigen Generatoren {#the-rest}

| Funktion                    | Aufbau                                  | Verwendungszweck                                        |
| --------------------------- | --------------------------------------- | ------------------------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 Hex-Zeichen (aus einer v7)  | eine DI-Auflösung — ebenfalls zeitlich geordnet         |
| `generateConnectionId()`    | `conn_` + 16 Hex-Zeichen                | eine Transportverbindung                                |
| `generateTraceId()`         | 32 Hex-Zeichen                          | W3C Trace Context trace-id                              |
| `generateSpanId()`          | 16 Hex-Zeichen                          | W3C Trace Context span-id                               |
| `generateLockValue()`       | 32 Hex-Zeichen                          | der Fencing-Wert eines verteilten Locks                 |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 Hex-Zeichen            | alles andere, das ein lesbares Präfix benötigt          |

Die Längen für Trace und Span sind keine Stilfrage: W3C Trace Context legt sie
auf 16 bzw. 8 Byte fest, sodass ein Wert mit einer anderen Länge von jedem
Empfänger des Headers abgelehnt wird.

`generateLockValue()` ist bewusst zufällig statt zeitlich geordnet. Ein
Lock-Wert wird bei der Freigabe auf Gleichheit geprüft — entscheidend ist, dass
niemand ihn erraten oder rekonstruieren kann, und eine zeitliche Sortierung
wäre eine Einladung, genau das zu versuchen.

## Auswahl {#choosing}

Verwenden Sie `generateUuidV7()` für alles, was in einer Tabelle landet. Nutzen
Sie eine Hex-ID mit Präfix für Dinge, die im Arbeitsspeicher oder in einer
Logzeile leben, wo ein Mensch beim Lesen davon profitiert, sofort zu erkennen,
um welche Art von Objekt es sich handelt. Verwenden Sie die Trace- und
Span-Hilfsfunktionen ausschließlich für ihr jeweiliges Protokoll.

Für URL-sichere IDs, die kürzer als eine UUID sind — etwa ein Freigabe-Link
oder ein öffentliches Handle — siehe
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 Base36-Zeichen gegenüber 36 bei
einer UUID, ohne Bindestriche, die maskiert werden müssten oder beim Doppelklick
verloren gehen.

Was Sie dabei aufgeben, ist die Sortierreihenfolge, und es lohnt sich, genau zu
verstehen, warum. `cuid()` speist `Date.now()` (zusammen mit einem Salt, einem
Zähler und einem Host-Fingerprint) in SHA3-512 ein und gibt einen zufälligen
führenden Buchstaben gefolgt von einem Base36-Ausschnitt dieses Hash-Digests
aus — in die ID ist kein Zeitstempel-Teilstring eingebettet, sodass
aufeinanderfolgende IDs nicht chronologisch sortiert sind. Gemessen: 5 000 in
Folge kommen unsortiert heraus, während 20 000 UUIDv7s bereits sortiert sind.

Sie verzichten außerdem auf das *Format*: eine `uuid`-Spalte in Postgres sowie
jedes Tool, das diese Struktur erkennt.

Kurz gesagt: cuid dort, wo die ID von Menschen gelesen oder eingetippt wird, und
`generateUuidV7()` dort, wo sie als Schlüssel dient.
