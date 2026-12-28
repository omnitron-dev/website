---
sidebar_position: 3
id: "de/titan/concepts/mental-model"
slug: "/de/docs/titan/concepts/mental-model"
title: "Mentales Modell"
description: "Wie Sie sich eine laufende Titan-Anwendung vorstellen sollten."
locale: "de"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "98a1714eb0fb7fa5"
---

# Mentales Modell {#mental-model}

Ein Bild einer laufenden Titan-App, aus drei Perspektiven:

## Perspektive 1 — Von außerhalb des Prozesses {#viewpoint-1--from-outside-the-process}

Ein Titan-Service ist, vom Netzwerk aus betrachtet, **eine Menge benannter Methoden
hinter einem versionierten Bezeichner**. Der Bezeichner lautet `name@semver`, die
Methoden sind alle mit `@Public` markierten Methoden, und das Wire-Format ist
Netron — Sie wählen Ihren Transport.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Einem Client ist es egal, welcher DI-Container den Service instanziiert hat,
welches Modul ihn deklariert hat oder welche Lifecycle-Phase gerade läuft. Ihn
interessiert nur der Wire-Vertrag. **Der Wire-Vertrag ist das TypeScript-Interface.**

## Perspektive 2 — Innerhalb einer Service-Methode {#viewpoint-2--from-inside-a-service-method}

Innerhalb eines Methodenrumpfs ist Ihr Service eine ganz normale TypeScript-Klasse:

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

Was im Methodenrumpf *nicht* sichtbar ist — aber real passiert:

- Der Container hat dieses Objekt genau einmal instanziiert (Standard-Scope:
  Singleton) und verwendet es für jeden Aufruf wieder.
- `this.logger` ist an den Service-Namen gebunden, sodass jede Log-Zeile
  automatisch `service: 'orders'` enthält.
- Der Parameter `id` wurde gegen `IdSchema` validiert, *bevor* der
  Methodenrumpf ausgeführt wird.
- Ein Trace-Kontext ist an den aktuellen Async-Scope angehängt; Aufrufe aus
  dieser Methode an andere Services propagieren ihn weiter.
- Alles, was diese Methode wirft, erreicht den Client **als seine eigene Klasse**.
  Ein `TitanError` kommt als `TitanError` mit seinem `code`, `message`
  und den Details an; ein einfaches `Error` kommt als `Error` an und ein `TypeError`
  als `TypeError` — der Serializer registriert Standardfehler zusammen mit
  `TitanError`, sodass die Klassenidentität über die Leitung erhalten bleibt. Es gibt
  keine `NetronError`-Klasse und keinen `InternalError`-Wrapper.

  Das ist wichtig dafür, was Sie in eine Fehlermeldung schreiben: **Die Nachricht wird
  wortwörtlich übertragen**, sodass `throw new Error(\`bad password for ${user}\`)`
  diesen String an den Aufrufer sendet. Stack-Traces sind der Teil, der standardmäßig
  entfernt wird (siehe [Serialisierung](../netron/serialization.md)); die
  Nachricht jedoch nicht. Werfen Sie für alles, was ein Client sehen soll, einen
  `TitanError` mit einer bewusst formulierten Nachricht, und protokollieren Sie die
  Details separat.

Sie schreiben die Methode so, als gäbe es all das nicht. Das Framework verdrahtet
es im Hintergrund.

## Perspektive 3 — Aus Sicht des Lifecycles {#viewpoint-3--from-the-lifecycles-perspective}

Die Lifecycle-Zustandsmaschine sieht die Anwendung als **eine topologisch
geordnete Menge von Providern**:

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Das Framework garantiert:

- Das `onInit` eines Providers wird erst aufgerufen, nachdem das `onInit`
  jeder seiner Abhängigkeiten abgeschlossen wurde.
- Das `onStop` eines Providers wird vor dem `onStop` jeder seiner
  Abhängigkeiten aufgerufen.
- Ein Fehler während `onInit` bricht den gesamten Startvorgang ab; bei bereits
  teilweise initialisierten Providern wird im Rahmen der Bereinigung `onStop` aufgerufen.
- Ein Fehler während `onStop` bricht das Herunterfahren nicht ab; der Fehler wird
  protokolliert, und das `onStop` des nächsten Providers läuft weiter.

Das ist dieselbe Garantie, die moderne DI-Frameworks (Spring, Guice, Dagger)
bieten. Die Implementierung des Lifecycle-Zustands ist im
[Quellcode-Repository](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/titan/src/application/_internal/lifecycle-state.ts)
verfügbar. Diese Quelldatei ist kein unterstützter Paket-Import; verwenden Sie die
öffentlichen [Application- und Lifecycle-APIs](../../reference/api-index.mdx).

## Drei Grundprinzipien zum Verinnerlichen {#three-things-to-internalise}

### 1. Der Container ist die Welt {#1-the-container-is-the-world}

Wenn Sie sich fragen „Woher kommt X?“, lautet die Antwort: „Der
Container hat es über einen in irgendeinem Modul deklarierten Provider aufgelöst.“ Immer.
Es gibt keine Globals. Es gibt keine Singletons, die auf `Object` gespeichert oder
aus einer `state.ts`-Datei importiert werden. Wenn Sie merken, dass Sie zu Zustand auf
Modulebene greifen wollen, verlassen Sie das Modell von Titan.

### 2. Methoden sind einfach Methoden {#2-methods-are-just-methods}

Eine `@Public`-Methode unterscheidet sich nicht von einer privaten Methode, außer dass
Netron Aufrufe an sie weiterleiten kann. Sie können `this.findById(...)` aus
derselben Klasse heraus aufrufen; es ist ein normaler Methodenaufruf. Sie können
`other.findById(...)` von einem anderen Service im selben Prozess aus aufrufen; es ist
ein normaler Methodenaufruf. Erst wenn der Aufruf über die Leitung geht, wird Netron
beteiligt — und die Beteiligung von Netron bleibt für den Methodenrumpf unsichtbar.

Deshalb ist das Testen von Titan-Services so einfach: Instanziieren Sie die Klasse mit
Mock-Abhängigkeiten und rufen Sie die Methoden direkt auf. Es wird kein „Test-Client“
benötigt, es sei denn, Sie testen den Wire-Layer selbst.

### 3. Das Framework hält sich aus dem Weg {#3-the-framework-gets-out-of-the-way}

Sobald eine `Application` gestartet wurde, tut das Framework während eines Requests
fast nichts. Netron dekodiert ein Paket, schlägt einen Service in einer
Map nach, validiert Parameter, ruft die Methode auf und kodiert das Ergebnis. Der
Container wird nicht bei jedem Aufruf befragt (Services sind standardmäßig
Singletons; ihre Instanzen liegen bereits im Speicher). Der Lifecycle wird nicht
befragt (er hat `onStart` abgeschlossen und wartet auf `onStop`).

Sie führen eine TypeScript-Methode in einem Node.js-Prozess aus. Das
Framework ist das umgebende Gerüst, kein Interpreter pro Aufruf.

## Was das für die Performance bedeutet {#what-this-means-for-performance}

Der Hot Path eines Titan-Services ist:

1. Der Transport empfängt Bytes.
2. msgpack deserialisiert diese in einen Request.
3. Nachschlagen des Service-Deskriptors (ein Map-Lookup).
4. Parametervalidierung (vorkompilierter Zod-Validator).
5. Methodenaufruf.
6. Serialisierung des Ergebnisses.
7. Der Transport sendet Bytes.

Die Schritte 3–6 sind Framework-Code. Sie liegen bei O(1) pro Aufruf. Der DI-Container
befindet sich nicht auf dem Hot Path. Der Lifecycle befindet sich nicht auf dem Hot Path.
Der Event-Bus befindet sich nicht auf dem Hot Path.

Wenn Sie Titan auf Durchsatz optimieren, optimieren Sie Ihren Methodenrumpf,
Ihre Validierungsschemas und Ihre Transportkonfiguration. Das
Framework selbst ist zur Runtime praktisch unsichtbar.

Siehe [Anwendungs-Bootstrap](../application/bootstrap.md) für die Reihenfolge, in der Titan den Container aufbaut und Transporte startet.
