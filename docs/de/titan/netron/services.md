---
sidebar_position: 1
id: "de/titan/netron/services"
slug: "/de/docs/titan/netron/services"
title: "Dienste"
description: "@Service, @Public, Service-Deskriptoren und Peers."
locale: "de"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# Dienste {#services}

Ein Netron-Service ist eine TypeScript-Klasse, die das Framework an einen benannten, versionierten Bezeichner im Netzwerkprotokoll bindet.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Der Bezeichner lautet `name@semver`. Zusammen bilden sie die *öffentliche Identität* des Services – also das, was Clients an `queryInterface` übergeben.

Die Version ist Teil der Identität und kein Implementierungsdetail. `users@1.0.0` und `users@2.0.0` sind **eigenständige Services**, die in derselben Anwendung koexistieren, unterschiedliche Methodensignaturen bereitstellen und von Clients aufgerufen werden können, die jeweils auf die eine oder andere Version festgelegt sind.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Dies ist der kanonische Weg für die API-Versionierung. Clients binden sich an die Version, für die sie geschrieben wurden; Server können mehrere Versionen parallel betreiben, bis die Clients migriert sind.

## `@Public()` – Opt-in-Freigabe {#public--opt-in-exposure}

Methoden sind standardmäßig prozessintern privat. `@Public()` markiert eine Methode als per RPC aufrufbar.

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

Dies ist eine *bewusste* Hürde. Viele Frameworks geben jede öffentliche Methode automatisch frei; Netron tut das nicht. Der Grund: Methoden, die innerhalb des Prozesses unproblematisch wirken, können bei einer Freigabe nach außen gefährlich sein (rein interne Operationen, Hilfsmethoden, die eine Validierung umgehen, veraltete Routen). `@Public()` erfordert eine explizite Entscheidung pro Methode.

## Service-Deskriptoren {#service-descriptors}

Wenn Sie eine `@Service`-Klasse registrieren, extrahiert Netron *Service-Metadaten* – einen Datensatz, der aus den Design-Typen von `reflect-metadata` aufgebaut wird:

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

(Die Reflection erfasst die *Typnamen* zur Runtime, keine vollständigen Schemas – z. B. `Promise`, `String`, `Object`. Generische Typargumente gehen durch Type Erasure verloren.)

Diese Metadaten sind die Grundlage, gegen die `queryInterface<T>()` auflöst. Das generische `<T>` ist Ihr clientseitig bereitgestelltes TypeScript-Interface; über das Netzwerk werden die oben gezeigten Metadaten übertragen.

Die Deskriptor-Metadaten werden durch den `@Service`-Decorator (über `reflect-metadata`) auf der Klasse hinterlegt und bei der Freigabe des Services wieder ausgelesen. Der lokale Peer ist über die laufende `Netron`-Instanz erreichbar:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Die Omnitron-Console stellt dieselben Metadaten über den Operator-Service bereit.

## Eine Service-Version auswählen {#selecting-a-service-version}

HTTP- und persistente Netron-Transports lösen Namen identisch auf. Eine exakte, unversionierte Veröffentlichung wie `orders` hat Vorrang vor `orders@2.0.0`, wenn der Aufrufer `orders` anfordert. Existiert keine unversionierte Veröffentlichung, wählt eine nicht qualifizierte Anfrage die höchste gültige semantische Version aus. Eine explizite Anfrage nach `orders@1.0.0` erfordert genau diese Veröffentlichung; es erfolgt niemals ein Fallback auf eine andere Version. Die Registrierungsreihenfolge ändert diese Entscheidung nicht. Wird eine Veröffentlichung entfernt, bleiben die anderen Versionen weiterhin verfügbar. Verwenden Sie explizite Versionen, wenn eine Anwendung von einem bestimmten Protokollvertrag abhängt.

## Peers {#peers}

Das Runtime-Modell von Netron kennt zwei Peer-Typen:

- **`LocalPeer`** – repräsentiert den aktuellen Prozess. Besitzt die Menge der registrierten Services. Einer pro `Application`.
- **`RemotePeer`** – ein Proxy zu einem anderen Prozess. Aufrufe auf dem Proxy werden als RPC-Pakete serialisiert.

Der `LocalPeer` der Anwendung ist über `app.netron?.getLocalPeer()` zugänglich. Sie interagieren selten direkt damit – das Framework verdrahtet die Services stellvertretend.

`RemotePeer` ist die clientseitige Sicht. `netron.connect(address)` gibt einen solchen zurück; über dessen `queryInterface<T>('name@version')` erhalten Sie den typisierten Proxy.

## Lokale vs. Remote-Aufrufe – derselbe Code {#local-vs-remote-calls--the-same-code}

Ein Service im selben Prozess lässt sich wie eine normale Methode aufrufen – ganz ohne RPC:

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

Das Framework erkennt, dass `users` ein lokaler Provider ist, und leitet Aufrufe direkt weiter. Keine Serialisierung, kein Transport, keine Middleware. Derselbe Code von außerhalb des Prozesses läuft über das Netzwerk.

Das bedeutet: **Sie schreiben Services immer auf dieselbe Weise, unabhängig davon, von wo sie aufgerufen werden**. Die Optimierung zwischen lokalem und Netzwerkaufruf ist unsichtbar.

## Mehrere Services pro Klasse? Nein. {#multiple-services-per-class-no}

Eine Klasse = ein Service = ein Bezeichner. Wenn eine Klasse Methoden enthält, die zu unterschiedlichen Services gehören, teilen Sie sie in zwei Klassen auf.

Das ist beabsichtigt. Unzusammenhängende Methoden in einem Service zusammenzuwerfen, macht den Protokollvertrag weniger kohärent und erschwert die Versionierung.

## Decorators auf Service-Ebene {#service-level-decorators}

Zusätzlich zu Decorators auf Methodenebene können Sie `@Auth` auch auf **Klassenebene** anwenden – er gilt dann für jede `@Public`-Methode der Klasse:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

Ein `@Auth` auf Methodenebene **überschreibt** die Klassenkonfiguration für diese Methode (verwenden Sie die Flags `inherit` / `override` in `AuthConfig` für eine feinere Steuerung). Um anonymen Zugriff für eine einzelne Methode zu erlauben, deklarieren Sie `@Auth({ allowAnonymous: true })`.

> `@Auth` ist der einzige Decorator, der sich auf Klassenebene auf diese Weise kombinieren lässt. `@RateLimit`, `@Cache` und die weiteren Optionen von `@Public` gelten nur auf Methodenebene.

## Anti-Patterns {#anti-patterns}

- **Veränderlicher Service-Zustand.** Singleton-Services werden über Aufrufe hinweg gemeinsam genutzt. Zustand, der in `this` gespeichert wird, ist gemeinsam genutzter Zustand – mit allen damit verbundenen Nebenläufigkeitsrisiken. Beschränken Sie den Instanzzustand eines Services auf Referenzen (Datenbank, Cache, Konfiguration); aufrufbezogener Zustand gehört in methodenlokale Variablen oder in einen `Request`-gebundenen Kontext.
- **Private Methoden mit `@Public` dekorieren.** Private Methoden sind nicht für den Aufruf von außen vorgesehen. Wenn Sie eine öffentliche Methode benötigen, benennen Sie sie um und machen Sie sie zum Teil des Vertrags.
- **Service-Identitäten in einer Klasse mischen.** „UsersService“ und „AdminService“ sollten zwei getrennte Klassen sein, selbst wenn sie Hilfsmethoden teilen. Der Protokollvertrag gilt pro Klasse.
- **Die Version weglassen.** `@Service('users')` lässt die Version **leer** (der qualifizierte Name lautet dann einfach `users` statt `users@1.0.0`). Das ist zwar eine gültige Identität, aber Clients lösen `'users'` dann ohne Versionsbindung auf. Geben Sie immer die explizite Version an.
