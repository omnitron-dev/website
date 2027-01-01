---
sidebar_position: 1
id: "de/titan/concepts/design-principles"
slug: "/de/docs/titan/concepts/design-principles"
title: "Designprinzipien"
description: "Die sieben Architekturentscheidungen, die jede API in Titan prägen."
locale: "de"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Designprinzipien {#design-principles}

Jedes Framework basiert auf einigen tragenden Entscheidungen. Bei Titan sind es
sieben. Innerhalb des Frameworks sind sie nicht verhandelbar — sie bestimmen,
wie das Framework entworfen wurde, warum die APIs so aussehen, wie sie aussehen,
und was sich ändert, wenn Sie darauf aufbauen.

## 1. Explizitheit statt Magie {#1-explicitness-over-magic}

Registrieren Sie Anwendungs-Provider und Importe explizit:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Einige APIs nutzen ebenfalls Discovery und Konventionen: Scheduler- und
Event-Dekoratoren durchsuchen registrierte Provider, Module Discovery kann
konfigurierte Pfade laden, und bestimmte Methoden-Dekoratoren lesen
konventionelle Instanzfelder oder einen umgebenden Fallback. Prüfen Sie den
Wiring-Vertrag jedes Dekorators, statt davon auszugehen, dass Constructor
Injection die einzige Quelle einer Abhängigkeit ist.

## 2. Sie zahlen nur für das, was Sie nutzen {#2-pay-only-for-what-you-use}

Titan-Module sind separate Workspace-Pakete, aber der Titan-Kern hängt bereits
von Pino, Zod, WebSocket-Unterstützung und weiteren Runtime-Bibliotheken ab.
Config und Logger werden standardmäßig geladen, sofern die Core-Module nicht
deaktiviert werden. Eine ungenutzte Integration umgeht zwar möglicherweise die
Initialisierung, entfernt ihr Paket jedoch nicht aus dem Installationsgraphen.

Nutzen Sie das [Modul-Abhängigkeitsverzeichnis](../modules/module-map.mdx#install-footprint)
und die Paket-Manifeste, um den Installationsaufwand einzuschätzen. Die bloße
Aufteilung in Pakete garantiert weder einen kleineren Runtime-Footprint noch
eine unabhängige Versionskompatibilität.

## 3. Dieselben Primitive steuern das System {#3-the-same-primitives-operate-the-system}

Omnitron baut auf dem Lifecycle von Titan, DI und Netron RPC auf. Die CLI und
die Console nutzen veröffentlichte Daemon-Services. Eigenständige Titan-Services
benötigen weiterhin ihr eigenes Wiring, ihre eigene Authentifizierung und
Instrumentierung; durch den bloßen Import eines Moduls erhalten sie weder den
HTTP-Metrik-Server des Daemons noch Orchestrator-Bridges.

Health-RPC und HTTP-Probes sind unterschiedliche Einstiegspunkte. Verfolgen Sie
die tatsächliche Route oder Service-Methode, die ein Operator verwendet, bevor
Sie deren Verhalten einem Modul zuschreiben.

## 4. Der Vertrag ist ein TypeScript-Typ {#4-the-contract-is-a-typescript-type}

Der Übertragungsvertrag zwischen dem Server und jedem Aufrufer — Browser,
Mobile, Service-to-Service, CLI — ist das **TypeScript-Service-Interface
selbst**. Es gibt keinen Codegen-Schritt. Keine OpenAPI-Spezifikation, die
synchron gehalten werden muss. Keine Protobuf-Kompilierung.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Eine Signaturänderung auf dem Server lässt den Build bei jedem Aufrufer im
selben `tsc`-Aufruf fehlschlagen. Drift ist ein Compile-Fehler und kein
nächtlicher Produktions-Alarm um 3 Uhr morgens.

## 5. Fehler sind Werte {#5-errors-are-values}

Service-Methoden, die fehlschlagen können, werfen typisierte Fehler (`TitanError`
und seine Unterklassen), die jeweils einen HTTP-ähnlichen Status, eine
strukturierte `details`-Payload und einen stabilen `code` tragen. Der Client
erhält denselben typisierten Fehler mit derselben Payload.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

Über den **HTTP**-Transport werden native `Error`-Instanzen, die aus Ihrem Code
aufsteigen, durch `toTitanError` in `ErrorCode.INTERNAL_ERROR` (Status `500`)
konvertiert und auf dem Server protokolliert. Über **binäre Netron-Transporte**
(WebSocket, TCP, Unix) werden Standard-`Error`-Unterklassen über msgpack ext
`126` serialisiert, wobei ihre Klassenidentität und Nachricht erhalten bleiben
(Stack-Traces werden standardmäßig weggelassen). Werfen Sie explizite
`TitanError`-Instanzen mit gezielten Meldungen für Client-seitige Fehler, statt
rohe `Error`-Nachrichten über das Netzwerk zu senden.

## 6. Der Lifecycle ist beobachtbar {#6-lifecycle-is-observable}

Provider deklarieren `onInit` und `onDestroy` (oder `@PostConstruct` /
`@PreDestroy`), während `@Module`-Klassen `onStart(app)` und `onStop(app)`
deklarieren. Titan führt den Start und Stopp von Modulen in Abhängigkeits- bzw.
umgekehrter Abhängigkeitsreihenfolge aus und gibt DI-Provider-Instanzen vor
dem Teardown der Module frei. Ein Fehler beim Start bricht den Übergang ab und
macht bereits gestartete Module rückgängig, sodass kein „halb initialisierter“
Ausführungszustand entsteht.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

Der Shutdown führt Lifecycle-Hooks in umgekehrter Reihenfolge mit einem globalen
`gracefulShutdownTimeout`-Watchdog aus. Ein harter Exit garantiert, dass keine
Zombie-Prozesse zurückbleiben.

## 7. Der Container ist die Single Source of Truth {#7-the-container-is-the-single-source-of-truth}

Jedes von Titan verwaltete Objekt gehört dem Nexus-Container. Der Container
löst Abhängigkeiten auf, verwaltet Scopes, wendet Middleware an und löst
Lifecycle-Hooks aus. Daraus folgen drei Konsequenzen:

- **Keine Globals.** Ein „globaler Service“ ist ein Provider mit
  Singleton-Scope im Container.
- **Kein Instanz-Leaking.** Tests instanziieren pro Test einen frischen
  Container; nichts wird zwischen ihnen übertragen.
- **Eine zentrale Anlaufstelle.** Wenn Sie fragen: „Was enthält diese App?“,
  lautet die Antwort: „Alles, was der Container hält, in der von den Modulen
  deklarierten Topologie.“

## Die Struktur, die sich aus diesen Entscheidungen ergibt {#the-shape-these-decisions-produce}

Von außen betrachtet ist eine Titan-App:

- Ein einzelnes `Application`-Objekt, dem alles gehört.
- Ein Modulbaum mit deklarierten Imports / Exports / Providers.
- Eine Menge von Services, die über Netron bereitgestellt werden.
- Eine Menge optionaler Ökosystem-Module (Config, Logger, DB, Cache usw.).
- Keinerlei impliziter Umgebungszustand.

Aus dem Inneren einer Service-Methode betrachtet gilt für eine Titan-App:

- `this` ist die Service-Instanz, deren Abhängigkeiten per Konstruktor injiziert
  wurden.
- Eingabeargumente werden automatisch validiert, wenn ein `@Contract` auf
  Klassenebene über `@Service` deklariert wird (oder vollständige
  Ein-/Ausgabevalidierung über `ValidationMiddleware`).
- Bei Einbindung in der Ingress-Middleware (`extractTraceparent` + `withTrace`)
  bleibt ein W3C-Trace-Kontext über `@omnitron-dev/titan/tracing` an den
  aktuellen Async-Scope gebunden.
- Strukturiertes Logging wird über `LOGGER_TOKEN` (`ILogger`) oder `@Logger()`
  injiziert.
- Geworfene Fehler werden zu strukturierten Antworten auf der Leitung
  (`TitanError` über alle Transporte hinweg; HTTP verpackt einfache
  `Error`-Instanzen als `500 INTERNAL_ERROR`).

Das ist das gesamte Framework. Lesen Sie weiter, um die Mechanismen im Detail
kennenzulernen.
