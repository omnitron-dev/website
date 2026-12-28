---
sidebar_position: 1
id: "de/titan/netron/services"
slug: "/de/docs/titan/netron/services"
title: "Dienste"
description: "@Service, @Public, Service-Deskriptoren und Peers."
locale: "de"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# Dienste {#services}

Ein Netron-Service ist eine TypeScript-Klasse, die das Framework über das Netzwerk an einen benannten, versionierten Bezeichner bindet.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Der Bezeichner lautet `name@semver`. Zusammen bilden sie die *öffentliche Identität* des Services – also das, was Clients an `queryInterface` übergeben.

Die Version ist Teil der Identität und kein Implementierungsdetail. `users@1.0.0` und `users@2.0.0` sind **eigenständige Services**, die in derselben Anwendung koexistieren, unterschiedliche Methodensignaturen bereitstellen und von Clients aufgerufen werden können, die gezielt auf die eine oder andere Version festgelegt sind.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Dies ist der kanonische Weg für API-Versionierung. Clients pinnen sich auf die Version, für die sie geschrieben wurden; Server können mehrere Versionen parallel betreiben, bis die Clients migriert sind.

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

Dies ist ein *bewusster* Reibungspunkt. Viele Frameworks geben automatisch jede öffentliche Methode frei; Netron tut dies nicht. Der Grund: Methoden, die innerhalb des Prozesses unproblematisch wirken, können bei externer Freigabe gefährlich sein (rein interne Operationen, Hilfsmethoden, die eine Validierung umgehen, veraltete Routen). `@Public()` erfordert eine explizite Entscheidung pro Methode.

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

(Reflection erfasst die *Typnamen* zur Laufzeit, keine vollständigen Schemata – z. B. `Promise`, `String`, `Object`. Generische Typargumente gehen dabei durch Type Erasure verloren.)

Diese Metadaten sind die Grundlage, gegen die `queryInterface<T>()` auflöst. Das generische `<T>` ist Ihr TypeScript-Interface, das clientseitig bereitgestellt wird; über das Netzwerk werden die oben genannten Metadaten übertragen.

Die Deskriptor-Metadaten werden vom `@Service`-Decorator (über `reflect-metadata`) auf der Klasse hinterlegt und bei der Freigabe des Services wieder ausgelesen. Der lokale Peer ist über die laufende `Netron`-Instanz erreichbar:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Gemeinsame typisierte Verträge – `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Anstatt String-Namen und clientseitige Generics an beiden Enden zu wiederholen, definieren Sie einen gemeinsamen `ServiceDescriptor` in einem Contract-Paket mithilfe von `@omnitron-dev/netron-protocol` und übergeben ihn serverseitig an `@Service(...)` sowie in Browser- und React-Clients an `client.service(...)` / `client.invoke(...)`:

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

Rufen Sie innerhalb eines beliebigen `@Public()`-Handlers `getCurrentInvocationContext()` aus `@omnitron-dev/titan/netron` auf, um den aktiven `serviceName`, `methodName`, `requestId`, `peerId`, `transport` und den verifizierten `auth`-Kontext zu inspizieren, ohne eigene Parameter-Decorators erfinden zu müssen.

Die Omnitron-Konsole stellt dieselben Metadaten über den Operator-Service bereit.

## Auswahl einer Service-Version {#selecting-a-service-version}

HTTP- und persistente Netron-Transporte lösen Namen identisch auf. Eine exakte unversionierte Veröffentlichung wie `orders` hat Vorrang vor `orders@2.0.0`, wenn der Aufrufer `orders` anfordert. Existiert keine unversionierte Veröffentlichung, wählt eine nicht qualifizierte Anfrage die höchste gültige semantische Version. Eine explizite Anfrage nach `orders@1.0.0` erfordert genau diese Veröffentlichung; sie fällt niemals auf eine andere Version zurück. Die Registrierungsreihenfolge ändert diese Entscheidung nicht. Das Entfernen einer Veröffentlichung lässt die anderen Versionen weiterhin verfügbar. Verwenden Sie explizite Versionen, wenn eine Anwendung von einem bestimmten Wire-Vertrag abhängt.

## Peers {#peers}

Das Runtime-Modell von Netron kennt zwei Peer-Typen:

- **`LocalPeer`** – repräsentiert den aktuellen Prozess. Verwaltet die Menge der registrierten Services. Einer pro `Application`.
- **`RemotePeer`** – ein Proxy zu einem anderen Prozess. Aufrufe auf dem Proxy werden als RPC-Pakete serialisiert.

Der `LocalPeer` der Anwendung ist über `app.netron?.getLocalPeer()` zugänglich. Sie interagieren selten direkt mit ihm – das Framework verdrahtet Services in seinem Namen.

`RemotePeer` ist die clientseitige Sicht. `netron.connect(address)` gibt einen solchen zurück; den typisierten Proxy erhalten Sie über dessen `queryInterface<T>('name@version')`.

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

Das bedeutet: **Sie schreiben Services immer auf dieselbe Weise, unabhängig davon, von wo sie aufgerufen werden**. Die Optimierung zwischen Netzwerkaufruf und lokalem Aufruf bleibt unsichtbar.

## Mehrere Services pro Klasse? Nein. {#multiple-services-per-class-no}

Eine Klasse = ein Service = ein Bezeichner. Wenn eine Klasse Methoden enthält, die zu unterschiedlichen Services gehören, teilen Sie sie in zwei Klassen auf.

Das ist beabsichtigt. Das Zusammenfassen unzusammenhängender Methoden in einem Service macht den Wire-Vertrag weniger kohärent und verkompliziert die Versionierung.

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

Ein `@Auth` auf Methodenebene **überschreibt** die Klassenkonfiguration für diese Methode (verwenden Sie die Flags `inherit` / `override` in `AuthConfig` für eine feinere Steuerung). Um anonymen Zugriff auf eine einzelne Methode zuzulassen, deklarieren Sie `@Auth({ allowAnonymous: true })`.

> `@Auth` ist der einzige Decorator, der sich auf Klassenebene auf diese Weise kombinieren lässt. `@RateLimit`, `@Cache` und die weiteren Optionen von `@Public` gelten ausschließlich auf Methodenebene.

## Anti-Patterns {#anti-patterns}

- **Veränderlicher Service-Zustand.** Singleton-Services werden über Aufrufe hinweg geteilt. In `this` gespeicherter Zustand ist geteilter Zustand – mit allen damit verbundenen Nebenläufigkeitsrisiken. Beschränken Sie den Zustand einer Service-Instanz auf Referenzen (Datenbank, Cache, Konfiguration); aufrufbezogener Zustand gehört in lokale Methodenvariablen oder einen `Request`-gebundenen Kontext.
- **Dekorieren privater Methoden mit `@Public`.** Private Methoden sind nicht dafür gedacht, von außen aufgerufen zu werden. Wenn Sie eine öffentliche Methode benötigen, benennen Sie sie um und machen Sie sie zum Teil des Vertrags.
- **Vermischen von Service-Identitäten in einer Klasse.** „UsersService“ und „AdminService“ sollten zwei Klassen sein, selbst wenn sie sich Hilfsmethoden teilen. Der Wire-Vertrag gilt pro Klasse.
- **Auslassen der Version.** `@Service('users')` lässt die Version **leer** (der qualifizierte Name ist dann lediglich `users`, nicht `users@1.0.0`). Das ist zwar eine gültige Identität, aber Clients lösen `'users'` dann ohne Versions-Pinning auf. Geben Sie immer die explizite Version an.
