---
sidebar_position: 6
id: "de/titan/identifiers"
slug: "/de/docs/titan/identifiers"
title: "Kennungen"
description: "Welchen ID-Generator Sie wählen sollten und warum der Standard zeitlich sortiert ist."
locale: "de"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Kennungen {#identifiers}

`@omnitron-dev/titan/utils` liefert acht ID-Generatoren mit. Sie unterscheiden sich in ihren
Garantien, und diese Unterschiede fallen vor allem dort ins Gewicht, wo die ID zu einem Datenbankschlüssel wird.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — der Standard für gespeicherte Zeilen {#generateuuidv7--the-default-for-stored-rows}

Eine UUIDv7 gemäß RFC 9562: ein 48-Bit-Millisekunden-Zeitstempel, eine 4-Bit-Version,
ein 12-Bit-Zähler, eine 2-Bit-Variante und 62 Bits Zufallszahlen (insgesamt 128 Bits). Daraus ergeben sich zwei
Eigenschaften, die beide äußerst nützlich sind.

**Sie sortiert als Zeichenkette nach der Erstellungszeit.** `01a07bd1-66a7-7c7a-…` — die führenden
Hex-Zeichen sind der Zeitstempel, sodass die lexikalische Reihenfolge der chronologischen entspricht. Ein darauf indizierter B-Baum
hängt neue Einträge an einer Seite an, statt in zufällige Seiten zu schreiben — das macht den
Unterschied zwischen einer aktiven Blattseite und einem verstreuten Index aus. Ein UUIDv4-Primärschlüssel
gibt diese Lokalität ohne jeden Vorteil auf.

**Sie ist innerhalb eines Prozesses monoton steigend.** Innerhalb derselben Millisekunde wird der Zähler erhöht
(4096 pro ms). Läuft der Zähler über, wird der Zeitstempel um eins erhöht, statt sich zu
wiederholen — die Sortierung bleibt also selbst bei Lastspitzen erhalten, die schneller als die Systemuhr sind.

Gemessen, nicht nur abgeleitet: 20 000 aufeinanderfolgende Aufrufe sind bereits sortiert und enthalten
keine Duplikate.

Die Zufallszahlen stammen aus `node:crypto` und werden aus einem 640-Byte-Pool entnommen, der
alle ~64 IDs neu gefüllt wird. Bei einer Lastspitze fällt somit nur ein einziger Syscall statt vierundsechzig an.

`generateUuid()` ist ein Alias für diese Funktion. Bevorzugen Sie den expliziten Namen — `Uuid`
allein wird von den meisten als „v4“ gelesen, dabei ist die Version hier der entscheidende Punkt.

## Die übrigen Generatoren {#the-rest}

| Funktion                     | Format                               | Verwendungszweck                                        |
| ---------------------------- | ------------------------------------ | ------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 Hex-Zeichen (aus einer v7) | eine DI-Auflösung — ebenfalls zeitlich sortiert         |
| `generateConnectionId()`     | `conn_` + 16 Hex-Zeichen             | eine Transportverbindung                                |
| `generateTraceId()`          | 32 Hex-Zeichen                       | trace-id gemäß W3C Trace Context                        |
| `generateSpanId()`           | 16 Hex-Zeichen                       | span-id gemäß W3C Trace Context                         |
| `generateLockValue()`        | 32 Hex-Zeichen                       | der Fencing-Wert eines verteilten Locks                 |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 Hex-Zeichen         | alles andere, was ein lesbares Tag benötigt             |

Die Längen für Trace- und Span-IDs sind keine Stilfrage: W3C Trace Context legt sie
auf 16 bzw. 8 Bytes fest, sodass ein Wert mit anderer Länge von jedem Empfänger
des Headers abgelehnt wird.

`generateLockValue()` ist bewusst zufällig und nicht zeitlich sortiert. Ein Lock-Wert
wird bei der Freigabe auf Gleichheit geprüft — entscheidend ist, dass ihn niemand
erraten oder rekonstruieren kann, und eine Sortierung wäre eine Einladung zum Ausprobieren.

## Auswahl {#choosing}

Verwenden Sie `generateUuidV7()` für alles, was in einer Tabelle landet. Verwenden Sie eine Hex-ID mit Präfix
für Dinge im Arbeitsspeicher oder in einer Logzeile, bei denen es beim Lesen
hilft zu erkennen, um welche Art von Objekt es sich handelt. Verwenden Sie die Trace- und Span-Helfer
ausschließlich für ihr jeweiliges Protokoll.

Für URL-sichere IDs, die kürzer als eine UUID sind — etwa ein Freigabe-Link oder ein öffentliches Handle — siehe
[`@omnitron-dev/cuid`](../utilities/cuid.md): 16 Base36-Zeichen gegenüber den 36 einer
UUID, ganz ohne Bindestriche, die maskiert werden müssten oder beim Doppelklick verloren gehen.

Was Sie dabei aufgeben, ist die Sortierung, und es lohnt sich, genau zu verstehen, warum. Eine cuid
bettet ZWAR einen Base36-Zeitstempel ein — jedoch hinter einem zufälligen Anfangsbuchstaben, sodass
aufeinanderfolgende IDs nicht chronologisch sortiert sind. Gemessen: 5 000 hintereinander erzeugte IDs sind
unsortiert, während 20 000 UUIDv7s bereits sortiert herauskommen.

Sie geben außerdem das *Format* auf: eine `uuid`-Spalte in Postgres sowie jedes Tool, das
diese Struktur erkennt.

Kurz gesagt: cuid dort, wo die ID von einem Menschen gelesen oder eingetippt wird, und `generateUuidV7()` dort, wo sie
als Schlüssel dient.
