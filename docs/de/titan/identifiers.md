---
sidebar_position: 6
id: "de/titan/identifiers"
slug: "/de/docs/titan/identifiers"
title: "Identifikatoren"
description: "Welchen ID-Generator Sie wählen sollten und warum der Standard zeitlich sortiert ist."
locale: "de"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Identifikatoren {#identifiers}

`@omnitron-dev/titan/utils` liefert acht ID-Generatoren. Sie unterscheiden sich
darin, welche Eigenschaften sie garantieren, und diese Unterschiede spielen vor
allem dort eine Rolle, wo die ID als Datenbankschlüssel dient.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — der Standard für gespeicherte Zeilen {#generateuuidv7--the-default-for-stored-rows}

Eine UUIDv7 nach RFC 9562: ein 48-Bit-Millisekunden-Zeitstempel, gefolgt von
einem 12-Bit-Zähler und 74 Bits Zufallszahlen. Daraus ergeben sich zwei
Eigenschaften, die beide äußerst nützlich sind.

**Sie sortiert als Zeichenkette nach dem Erstellungszeitpunkt.** `01a07bd1-66a7-7c7a-…` —
die führenden Hexadezimalzeichen bilden den Zeitstempel, sodass die
lexikografische Reihenfolge der chronologischen Reihenfolge entspricht. Ein
darauf basierender B-Tree hängt neue Einträge an einem Ende an, statt in
zufällige Seiten zu schreiben – das macht den Unterschied zwischen einer
heißen Blattseite und einem verstreuten Index. Ein Primärschlüssel mit UUIDv4
gibt diese Lokalität ohne jeden Gegenwert auf.

**Sie ist innerhalb eines Prozesses monoton.** Innerhalb derselben Millisekunde
wird der Zähler hochgezählt (4096 pro ms). Bei einem Überlauf des Zählers rückt
der Zeitstempel um eins vor, statt sich zu wiederholen – sodass die Reihenfolge
selbst bei einem Burst erhalten bleibt, der schneller als die Uhr ist.

Gemessen, nicht geschätzt: 20 000 aufeinanderfolgende Aufrufe kommen bereits
sortiert und ohne Duplikate zurück.

Die Zufallszahlen stammen aus `node:crypto` und werden aus einem 640-Byte-Pool
bezogen, der etwa alle 64 IDs neu gefüllt wird – ein Burst kostet also nur
einen einzigen Syscall statt vierundsechzig.

`generateUuid()` ist ein Alias für diese Funktion. Bevorzugen Sie den
expliziten Namen – `Uuid` allein lesen die meisten als „v4“, und genau auf die
Version kommt es hier an.

## Die übrigen Generatoren {#the-rest}

| Funktion                    | Format                         | Verwendungszweck                                       |
| --------------------------- | ------------------------------ | ------------------------------------------------------ |
| `generateResolutionId()`    | `res_` + 32 Hex (aus einer v7) | eine DI-Auflösung – ebenfalls zeitlich sortiert        |
| `generateConnectionId()`    | `conn_` + 16 Hex               | eine Transportverbindung                               |
| `generateTraceId()`         | 32 Hex                         | W3C Trace Context trace-id                             |
| `generateSpanId()`          | 16 Hex                         | W3C Trace Context span-id                              |
| `generateLockValue()`       | 32 Hex                         | der Fencing-Wert eines verteilten Locks                |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 Hex           | alles andere, das ein lesbares Präfix benötigt         |

Die Längen für Trace- und Span-IDs sind keine Stilfrage: W3C Trace Context
legt sie auf 16 bzw. 8 Bytes fest, sodass ein Wert jeder anderen Länge von
jedem Empfänger des Headers abgelehnt wird.

`generateLockValue()` ist bewusst zufällig statt zeitlich sortiert. Ein
Lock-Wert wird beim Freigeben auf Gleichheit geprüft – entscheidend ist, dass
ihn niemand erraten oder rekonstruieren kann, und eine Sortierung wäre eine
Einladung, es zu versuchen.

## Die richtige Wahl {#choosing}

Verwenden Sie `generateUuidV7()` für alles, was in einer Tabelle landet.
Verwenden Sie eine Hex-ID mit Präfix für Dinge, die im Speicher oder in einer
Log-Zeile leben, wo Menschen beim Lesen davon profitieren, auf den ersten Blick
zu erkennen, um welche Art von Objekt es sich handelt. Verwenden Sie die Trace-
und Span-Helfer ausschließlich für das jeweilige Protokoll.

Für URL-sichere IDs, die kürzer als eine UUID sind – etwa ein Share-Link oder
ein öffentliches Handle – siehe [`@omnitron-dev/cuid`](../utilities/cuid.md):
16 Base36-Zeichen gegenüber 36 bei einer UUID, ohne Bindestriche, die maskiert
werden müssten oder bei einem Doppelklick verloren gehen.

Was Sie dabei aufgeben, ist die Sortierung, und es lohnt sich, beim Warum
genau zu sein. Eine cuid bettet zwar einen Base36-Zeitstempel ein – allerdings
hinter einem zufälligen Anfangsbuchstaben, sodass aufeinanderfolgende IDs nicht
chronologisch sortieren. Gemessen: 5 000 Stück in Folge kommen unsortiert
heraus, während 20 000 UUIDv7s bereits sortiert herauskommen.

Außerdem verzichten Sie auf das *Format*: eine `uuid`-Spalte in Postgres sowie
auf jedes Werkzeug, das diese Struktur erkennt.

Also: cuid dort, wo die ID von einem Menschen gelesen oder eingetippt wird,
und `generateUuidV7()` dort, wo sie als Schlüssel dient.
