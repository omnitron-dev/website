---
sidebar_position: 3
id: "de/titan/concepts/mental-model"
slug: "/de/docs/titan/concepts/mental-model"
title: "Mentales Modell"
description: "Verstehen Sie eine laufende Titan-Anwendung aus drei Blickwinkeln — dem Netron-Wire-Contract, den internen Abläufen eines DI-Services und dem Modul-Lifecycle."
locale: "de"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# Mentales Modell {#mental-model}

Ein Bild einer laufenden Titan-Anwendung aus drei Blickwinkeln:

## Blickwinkel 1 — Von außerhalb des Prozesses {#viewpoint-1--from-outside-the-process}

Aus Netzwerksicht ist ein Titan-Service **eine Menge benannter Methoden
hinter einem versionierten Bezeichner**. Der Bezeichner lautet `name@semver`,
die Methoden sind alle mit `@Public` markierten Methoden und das Wire-Format
ist Netron — den Transport wählen Sie selbst.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Einem Client ist es gleichgültig, welcher DI-Container den Service
instanziiert hat, welches Modul ihn deklariert hat oder welche Lifecycle-Phase
gerade läuft. Für ihn zählt allein der Wire-Contract. **Der Wire-Contract ist
das TypeScript-Interface.**

## Blickwinkel 2 — Aus dem Inneren einer Service-Methode {#viewpoint-2--from-inside-a-service-method}

Innerhalb eines Methodenrumpfs ist Ihr Service eine gewöhnliche TypeScript-Klasse:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Was im Methodenrumpf *nicht* sichtbar, aber real ist:

- Der Container hat dieses Objekt genau einmal instanziiert (Standard-Scope:
  Singleton) und verwendet es für jeden Aufruf wieder.
- `this.logger` stammt aus `LoggerModule` (und kann über
  `logger.child({ service: 'orders' })` oder `@Logger('orders')` gescoped werden).
- Da `@Contract(OrdersContract)` über `@Service` steht, validiert Netron
  das Argument `id` gegen `IdSchema`, *bevor* der Methodenrumpf ausgeführt wird
  (und wirft bei Nichtübereinstimmung einen `TitanError` `400 INVALID_ARGUMENT`;
  für `@Validate` oder `output`-Validierung mit `422 ValidationError` umschließen
  Sie dies mit `ValidationMiddleware`).
- Wenn Sie `@omnitron-dev/titan/tracing` in Ihrer Ingress-Middleware installieren
  (`extractTraceparent` + `withTrace`), bleibt `currentTrace()` über den gesamten
  asynchronen Scope gebunden (beachten Sie, dass Netron `traceparent`-Header in
  `v0.4.51` nicht automatisch weiterleitet — verdrahten Sie ausgehende Header
  explizit über `formatTraceparent`).
- Das Fehlerverhalten über die Leitung hängt vom Transport ab:
  - Ein `TitanError` (einschließlich Unterklassen wie `NetronError`, `HttpError`,
    `ValidationError`) wird über alle Transporte hinweg vollständig mit seinem
    `code`, `httpStatus`, `message` und `details` übertragen.
  - Ein einfacher `Error` / `TypeError`, der über **HTTP** geworfen wird,
    durchläuft `toTitanError` und wird als `500 INTERNAL_ERROR` zurückgegeben.
    Über **binäre Transporte** (WebSocket, TCP, Unix) kodiert der msgpack-Serializer
    Standard-`Error`-Unterklassen über ext `126`, wobei Klassenidentität und
    Nachricht erhalten bleiben, während Stack-Traces standardmäßig entfernt werden
    (siehe [Serialisierung](../netron/serialization.md)).

  Das ist wichtig für das, was Sie in eine Fehlermeldung schreiben: Bei binären
  Transporten **wird die Nachricht unverändert übertragen**, sodass
  `throw new Error(\`bad password for ${user}\`)` genau diese Zeichenkette an den
  Aufrufer sendet. Werfen Sie für erwartete Fehler einen `TitanError` mit einer
  bewusst für Clients formulierten Meldung und protokollieren Sie sensible Details
  separat.

Sie schreiben die Methode so, als gäbe es all das nicht. Das Framework verdrahtet
es im Hintergrund.

## Blickwinkel 3 — Aus Sicht des Lifecycles {#viewpoint-3--from-the-lifecycles-perspective}

Die Lifecycle-Zustandsmaschine sieht die Anwendung als **eine topologisch
sortierte Menge von Providern**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Das Framework garantiert:

- Das `onInit` eines Providers wird erst aufgerufen, nachdem das `onInit`
  jeder seiner Abhängigkeiten abgeschlossen ist.
- Provider werden abgebaut (`onDestroy` / `dispose` / `@PreDestroy`), bevor
  ihre besitzenden Module `onStop` / `onDestroy` in umgekehrter
  Modul-Abhängigkeitsreihenfolge ausführen.
- Ein Fehler während des eager `onInit` lässt `Application.create()` fehlschlagen;
  ein Fehler während `onStart` eines Moduls macht gestartete Module über
  `onStop` rückgängig und gibt den Container frei.
- Ein Fehler während `onStop` / `onDestroy` (ohne Timeout) wird protokolliert,
  und die Bereinigung läuft für die verbleibenden Module/Provider weiter.

Dies ist dieselbe Garantie, die moderne DI-Frameworks (Spring, Guice, Dagger)
bieten. Die Implementierung des Lifecycle-Zustands steht im
[Quellcode-Repository](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts)
zur Verfügung. Diese Quelldatei ist kein unterstützter Paket-Import; verwenden Sie
die öffentlichen [Application- und Lifecycle-APIs](../../reference/api-index.mdx).

## Drei Prinzipien, die Sie verinnerlichen sollten {#three-things-to-internalise}

### 1. Der Container ist die Welt {#1-the-container-is-the-world}

Wenn Sie sich fragen „Woher kommt X?“, lautet die Antwort: „Der Container hat
es aus einem Provider aufgelöst, der in irgendeinem Modul deklariert wurde.“
Immer. Es gibt keine Globals. Es gibt keine Singletons, die auf `Object`
gespeichert oder aus einer `state.ts`-Datei importiert werden. Wenn Sie sich
dabei ertappen, zu Zustand auf Modulebene zu greifen, verlassen Sie das Modell
von Titan.

### 2. Methoden sind einfach nur Methoden {#2-methods-are-just-methods}

Eine `@Public`-Methode unterscheidet sich nicht von einer privaten Methode,
außer dass Netron Aufrufe an sie weiterleiten kann. Sie können
`this.findById(...)` aus derselben Klasse heraus aufrufen; das ist ein ganz
normaler Methodenaufruf. Sie können `other.findById(...)` aus einem anderen
Service im selben Prozess aufrufen; auch das ist ein ganz normaler
Methodenaufruf. Erst wenn der Aufruf die Prozessgrenze über die Leitung
überschreitet, kommt Netron ins Spiel — und die Beteiligung von Netron bleibt
für den Methodenrumpf unsichtbar.

Deshalb lassen sich Titan-Services so einfach testen: Instanziieren Sie die
Klasse mit Mock-Abhängigkeiten und rufen Sie die Methoden direkt auf. Es wird
kein „Test-Client“ benötigt, es sei denn, Sie testen die Wire-Schicht selbst.

### 3. Das Framework tritt in den Hintergrund {#3-the-framework-gets-out-of-the-way}

Sobald eine `Application` gestartet ist, tut das Framework während eines
Requests fast nichts mehr. Netron dekodiert ein Paket, schlägt einen Service
in einer Map nach, validiert Parameter, ruft die Methode auf und kodiert das
Ergebnis. Der Container wird nicht bei jedem Aufruf konsultiert (Services sind
standardmäßig Singletons; ihre Instanzen befinden sich bereits im Speicher).
Der Lifecycle wird nicht konsultiert (er hat `onStart` abgeschlossen und
wartet auf `onStop`).

Sie führen eine TypeScript-Methode in einem Node.js-Prozess aus. Das Framework
ist das umgebende Gerüst, kein Interpreter pro Aufruf.

## Was dies für die Performance bedeutet {#what-this-means-for-performance}

Der Hot Path eines Titan-Services sieht wie folgt aus:

1. Der Transport empfängt Bytes.
2. msgpack deserialisiert diese in einen Request.
3. Nachschlagen des Service-Deskriptors (ein einzelner Map-Lookup).
4. Parametervalidierung (vorkompilierter Zod-Validator).
5. Methodenaufruf.
6. Serialisierung des Ergebnisses.
7. Der Transport sendet Bytes.

Die Schritte 3–6 sind Framework-Code. Sie liegen bei O(1) pro Aufruf. Der
DI-Container befindet sich nicht auf dem Hot Path. Der Lifecycle befindet sich
nicht auf dem Hot Path. Der Event-Bus befindet sich nicht auf dem Hot Path.

Wenn Sie Titan auf Durchsatz optimieren, optimieren Sie Ihren Methodenrumpf,
Ihre Validierungsschemas und Ihre Transportkonfiguration. Das Framework selbst
ist zur Laufzeit nahezu unsichtbar.

Informationen zur Reihenfolge, in der Titan den Container aufbaut und
Transporte startet, finden Sie unter [Application-Bootstrap](../application/bootstrap.md).
