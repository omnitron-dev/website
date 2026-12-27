---
sidebar_position: 1
id: "de/titan/concepts/design-principles"
slug: "/de/docs/titan/concepts/design-principles"
title: "Designprinzipien"
description: "Die sieben Engineering-Entscheidungen, die jede API in Titan prägen."
locale: "de"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Designprinzipien {#design-principles}

Jedes Framework beruht auf einigen tragenden Grundentscheidungen. Bei Titan sind es
sieben. Sie sind innerhalb des Frameworks nicht verhandelbar – sie bestimmen, wie
das Framework entworfen wurde, warum die APIs so aussehen, wie sie aussehen, und
was sich ändert, wenn Sie darauf aufbauen.

## 1. Explizitheit statt Magie {#1-explicitness-over-magic}

Registrieren Sie Anwendungs-Provider und Importe explizit:

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Einige APIs nutzen zusätzlich Discovery und Konventionen: Scheduler- und
Event-Decorators scannen registrierte Provider, die Modul-Discovery kann
konfigurierte Pfade laden, und bestimmte Methoden-Decorators lesen
konventionelle Instanzfelder oder ein Ambient-Fallback aus. Prüfen Sie den
jeweiligen Wiring-Vertrag jedes Decorators, anstatt davon auszugehen, dass
Constructor Injection die einzige Quelle einer Abhängigkeit ist.

## 2. Nur für das bezahlen, was Sie nutzen {#2-pay-only-for-what-you-use}

Titan-Module sind separate Workspace-Pakete, doch der Titan-Core hängt bereits
von Pino, Zod, WebSocket-Unterstützung und weiteren Runtime-Bibliotheken ab.
Config und Logger werden standardmäßig geladen, sofern Core-Module nicht
deaktiviert werden. Eine ungenutzte Integration kann zwar ihre Initialisierung
vermeiden, ohne dass ihr Paket dadurch aus dem Installationsgraphen entfernt
wird.

Nutzen Sie das [Modul-Abhängigkeitsinventar](../modules/module-map.mdx#install-footprint)
sowie die Paket-Manifeste, um den Installationsaufwand nachzuvollziehen. Eine
reine Pakettrennung allein führt weder zu einem kleineren Runtime-Footprint noch
zu einer unabhängigen Versionskompatibilität.

## 3. Dieselben Primitive betreiben das System {#3-the-same-primitives-operate-the-system}

Omnitron baut auf dem Lifecycle, der DI und Netron RPC von Titan auf. Die CLI
und die Console nutzen veröffentlichte Daemon-Services. Eigenständige
Titan-Services benötigen weiterhin ihr eigenes Wiring sowie eigene
Authentifizierung und Instrumentierung; durch den bloßen Import eines Moduls
erhalten sie weder den HTTP-Metrikserver des Daemons noch Orchestrator-Bridges.

Health-RPC und HTTP-Probes sind unterschiedliche Einstiegspunkte. Verfolgen Sie
die tatsächliche Route oder Service-Methode, die von einem Operator verwendet
wird, bevor Sie ihr Verhalten einem bestimmten Modul zuschreiben.

## 4. Der Vertrag ist ein TypeScript-Typ {#4-the-contract-is-a-typescript-type}

Der Übertragungsvertrag zwischen dem Server und jedem Aufrufer – ob Browser,
Mobile, Service-to-Service oder CLI – ist das **TypeScript-Service-Interface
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
selben `tsc`-Aufruf fehlschlagen. Ein Auseinanderlaufen der Verträge (Drift) ist
ein Kompilierungsfehler – und kein Produktionsalarm um 3 Uhr morgens.

## 5. Fehler sind Werte {#5-errors-are-values}

Service-Methoden, die fehlschlagen können, werfen typisierte Fehler
(`TitanError` und seine Unterklassen), die jeweils einen HTTP-ähnlichen Status,
ein strukturiertes `details`-Payload und einen stabilen `code` enthalten. Der
Client erhält denselben typisierten Fehler mit demselben Payload.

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

Native `Error`-Instanzen, die aus Ihrem Code nach oben propagieren, werden mit
`ErrorCode.INTERNAL_ERROR` (Status 500) umschlossen und auf dem Server samt
Original-Stack protokolliert. Der Client sieht niemals einen intransparenten
500er-Fehler ohne Struktur.

## 6. Der Lifecycle ist beobachtbar {#6-lifecycle-is-observable}

Jeder Service kann `onInit`, `onStart`, `onStop` und `onDestroy` deklarieren.
Der Container ruft sie in **Abhängigkeitsreihenfolge** auf – Services mit mehr
Abhängigkeiten werden nach ihren Abhängigkeiten initialisiert und vor ihnen
heruntergefahren. Ein Fehler in einer beliebigen Phase bricht den
entsprechenden Übergang mit einem typisierten Fehler ab. Es gibt keinen
„halb initialisierten“ Zustand, in dem einige Services bereit sind und andere
nicht.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

Beim Herunterfahren werden die Lifecycle-Hooks in umgekehrter Reihenfolge mit
einem globalen `gracefulShutdownTimeout`-Watchdog ausgeführt. Ein harter Exit
stellt sicher, dass keine Zombie-Prozesse zurückbleiben.

## 7. Der Container ist die Single Source of Truth {#7-the-container-is-the-single-source-of-truth}

Jedes von Titan verwaltete Objekt gehört dem Nexus-Container. Der Container
löst Abhängigkeiten auf, verwaltet Scopes, wendet Middleware an und löst
Lifecycle-Hooks aus. Daraus ergeben sich drei Konsequenzen:

- **Keine Globals.** Ein „globaler Service“ ist ein Provider mit
  Singleton-Scope im Container.
- **Kein Instance-Leaking.** Tests instanziieren für jeden Test einen eigenen,
  frischen Container; zwischen den Tests bleibt nichts bestehen.
- **Ein einziger Ort zum Nachsehen.** Wenn Sie fragen „Was enthält diese
  Anwendung?“, lautet die Antwort: „Alles, was der Container hält, in der von
  den Modulen deklarierten Topologie.“

## Die Struktur, die sich aus diesen Entscheidungen ergibt {#the-shape-these-decisions-produce}

Eine Titan-Anwendung ist von außen betrachtet:

- Ein einzelnes `Application`-Objekt, dem alles gehört.
- Ein Baum aus Modulen mit deklarierten Importen, Exporten und Providern.
- Eine Menge von Services, die über Netron bereitgestellt werden.
- Eine Menge optionaler Ökosystem-Module (Config, Logger, DB, Cache usw.).
- Kein Ambient-State.

Eine Titan-Anwendung ist aus dem Inneren einer Service-Methode betrachtet:

- `this` ist die Service-Instanz mit ihren per Constructor Injection
  übergebenen Abhängigkeiten.
- Methodenparameter werden gegen das von Ihnen deklarierte Schema validiert.
- Der Trace-Kontext ist an den aktuellen Async-Scope gebunden.
- Der über `this.logger` erreichbare Logger ist an den Service-Namen gebunden.
- Geworfene Fehler werden zu typisierten Antworten auf der Leitung.

Das ist das gesamte Framework. Lesen Sie weiter, um die Funktionsweise im Detail
kennenzulernen.
