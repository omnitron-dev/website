---
sidebar_position: 1
id: "de/titan/netron/services"
slug: "/de/docs/titan/netron/services"
title: "Dienste"
description: "@Service, @Public, Service-Deskriptoren und Peers."
locale: "de"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# Dienste {#services}

Ein Netron-Service ist eine TypeScript-Klasse, die das Framework auf
Transportebene an einen benannten, versionierten Bezeichner bindet.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Der Bezeichner lautet `name@semver`. Zusammen bilden sie die
*öffentliche Identität* des Services – also das, was Clients an
`queryInterface` übergeben.

Die Version ist Teil der Identität und kein Implementierungsdetail.
`users@1.0.0` und `users@2.0.0` sind **eigenständige Services**, die
innerhalb derselben App koexistieren, unterschiedliche Methodensignaturen
bereitstellen und von Clients aufgerufen werden können, die jeweils auf
eine der beiden Versionen festgelegt sind.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Dies ist der kanonische Ansatz für die API-Versionierung. Clients binden
sich fest an die Version, für die sie entwickelt wurden; Server können
mehrere Versionen parallel betreiben, bis alle Clients migriert sind.

## `@Public()` — Explizite Freigabe (Opt-in) {#public--opt-in-exposure}

Methoden sind standardmäßig nur prozessintern sichtbar. `@Public()`
kennzeichnet eine Methode als per RPC aufrufbar.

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

Dies ist eine *bewusste* Hürde. Viele Frameworks geben automatisch jede
öffentliche Methode frei; Netron tut dies nicht. Der Grund: Methoden,
die prozessintern unproblematisch erscheinen, können bei einer Freigabe
nach außen gefährlich sein (rein interne Operationen, Hilfsmethoden zur
Umgehung von Validierungen, veraltete Routen). `@Public()` erzwingt eine
explizite Entscheidung pro Methode.

## Service-Deskriptoren {#service-descriptors}

Wenn Sie eine `@Service`-Klasse registrieren, extrahiert Netron
*Service-Metadaten* – einen Datensatz, der aus den Design-Typen von
`reflect-metadata` erstellt wird:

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

(Reflection erfasst nur die *Typnamen* zur Laufzeit, keine vollständigen
Schemas – z. B. `Promise`, `String`, `Object`. Generische Typargumente
gehen dabei verloren.)

Gegen diese Metadaten löst `queryInterface<T>()` auf. Das Generic `<T>`
ist Ihr TypeScript-Interface, das clientseitig bereitgestellt wird;
über die Leitung werden die oben gezeigten Metadaten übertragen.

Die Deskriptor-Metadaten werden durch den `@Service`-Decorator (über
`reflect-metadata`) an der Klasse hinterlegt und wieder ausgelesen,
sobald der Service freigegeben wird. Der lokale Peer ist über die
laufende `Netron`-Instanz erreichbar:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Gemeinsame typisierte Verträge — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Anstatt String-Namen und clientseitige Generics auf beiden Seiten zu
wiederholen, definieren Sie einen einzigen gemeinsamen `ServiceDescriptor`
in einem Vertragspaket mithilfe von `@omnitron-dev/netron-protocol` und
übergeben ihn auf dem Server an `@Service(...)` sowie auf Browser- und
React-Clients an `client.service(...)` bzw. `client.invoke(...)`:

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

Innerhalb jedes `@Public()`-Handlers können Sie
`getCurrentInvocationContext()` aus `@omnitron-dev/titan/netron`
aufrufen, um den aktiven `serviceName`, `methodName`, `requestId`,
`peerId`, `transport` und den verifizierten `auth`-Kontext auszulesen,
ohne eigene Parameter-Decorators erfinden zu müssen.

Die Omnitron-Konsole stellt dieselben Metadaten über den
Operator-Service bereit.

## Auswahl einer Service-Version {#selecting-a-service-version}

HTTP- und persistente Netron-Transporte lösen Namen identisch auf. Eine
exakte unversionierte Veröffentlichung wie `orders` hat Vorrang vor
`orders@2.0.0`, wenn der Aufrufer `orders` anfordert. Existiert keine
unversionierte Veröffentlichung, wählt eine nicht näher qualifizierte
Anfrage die höchste gültige semantische Version aus. Eine explizite
Anfrage nach `orders@1.0.0` erfordert genau diese Veröffentlichung; es
erfolgt niemals ein Fallback auf eine andere Version. Die
Registrierungsreihenfolge hat keinen Einfluss auf diese Entscheidung.
Wird eine Veröffentlichung entfernt, bleiben die übrigen Versionen
weiterhin verfügbar. Verwenden Sie explizite Versionen, wenn eine
Anwendung von einem bestimmten Wire-Vertrag abhängt.

## Peers {#peers}

Das Runtime-Modell von Netron kennt zwei Peer-Typen:

- **`LocalPeer`** — repräsentiert den aktuellen Prozess. Verwaltet die
  Menge der registrierten Services. Es gibt genau einen pro `Application`.
- **`RemotePeer`** — ein Proxy zu einem anderen Prozess. Aufrufe über
  den Proxy werden als RPC-Pakete serialisiert.

Der `LocalPeer` der Anwendung ist über `app.netron?.getLocalPeer()`
zugänglich. Sie interagieren nur selten direkt damit – das Framework
verdrahtet die Services stellvertretend für ihn.

`RemotePeer` stellt die clientseitige Sicht dar.
`netron.connect(address)` gibt eine entsprechende Instanz zurück; den
typisierten Proxy erhalten Sie über dessen Methode
`queryInterface<T>('name@version')`.

## Lokale vs. Remote-Aufrufe — derselbe Code {#local-vs-remote-calls--the-same-code}

Ein Service im selben Prozess lässt sich wie eine normale Methode
aufrufen – ganz ohne RPC:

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

Das Framework erkennt, dass `users` ein lokaler Provider ist, und leitet
Aufrufe direkt weiter. Keine Serialisierung, kein Transport, keine
Middleware. Derselbe Code läuft bei Aufrufen von außerhalb des Prozesses
über das Netzwerk.

Das bedeutet: **Sie schreiben Services immer auf dieselbe Weise,
unabhängig davon, von wo aus sie aufgerufen werden**. Die Optimierung
zwischen Netzwerk- und lokalem Aufruf bleibt unsichtbar.

## Mehrere Services pro Klasse? Nein. {#multiple-services-per-class-no}

Eine Klasse = ein Service = ein Bezeichner. Wenn eine Klasse Methoden
enthält, die zu unterschiedlichen Services gehören, teilen Sie sie in
zwei Klassen auf.

Dies ist beabsichtigt. Werden unzusammenhängende Methoden in einen
einzigen Service gepackt, verliert der Wire-Vertrag an Kohärenz und
die Versionierung wird unnötig verkompliziert.

## Autorisierung auf Service- vs. Methodenebene {#service-level-decorators}

`@Auth(...)` ist in `v0.4.43` **ausschließlich ein Methoden-Decorator** –
er lässt sich auf einer Klassendeklaration nicht kompilieren, und der
Methoden-Authorizer von Netron liest niemals `@Auth`-Metadaten auf
Klassenebene (ebenso wenig wie `AuthConfig.inherit` / `override`).
Deklarieren Sie `@Auth(...)` (oder `@Public({ auth: ... })`) an jeder
freigegebenen `@Public()`-Methode:

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

Für serviceweite Standardregeln über alle Methoden hinweg (mit
optionalen Überschreibungen pro Methode über `methodACL.__override`)
registrieren Sie eine Service-ACL am `AuthorizationManager` und
aktivieren Sie `authDefaultDeny: true`, sodass jede Methode ohne
explizite Policy oder ACL standardmäßig den Zugriff verweigert
(Fail-Closed). Siehe
[Authentifizierung](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` und die Optionen von `@Public` gelten ebenfalls
> nur auf Methodenebene (beachten Sie außerdem, dass `@RateLimit` /
> `@Cache` aus `@omnitron-dev/titan/decorators` lediglich Metadaten
> speichern – siehe
> [RPC-Middleware](./middleware.md#per-method-policy-via-decorators)).

## Anti-Patterns {#anti-patterns}

- **Veränderlicher Service-Zustand (Mutable State).** Singleton-Services
  werden über alle Aufrufe hinweg gemeinsam genutzt. Zustand, der in
  `this` gespeichert wird, ist geteilter Zustand – mit allen damit
  verbundenen Nebenläufigkeitsrisiken. Beschränken Sie den Zustand einer
  Service-Instanz auf Referenzen (Datenbank, Cache, Konfiguration);
  aufrufbezogener Zustand gehört in methodenlokale Variablen oder in
  einen `Request`-gebundenen Kontext.
- **Dekorieren privater Methoden mit `@Public`.** Private Methoden sind
  nicht dafür vorgesehen, von außen aufgerufen zu werden. Wenn Sie eine
  öffentliche Methode benötigen, benennen Sie diese um und machen Sie
  sie zum Teil des Vertrags.
- **Vermischen von Service-Identitäten in einer Klasse.** „UsersService“
  und „AdminService“ sollten zwei getrennte Klassen sein, selbst wenn
  sie sich Hilfsfunktionen teilen. Der Wire-Vertrag gilt pro Klasse.
- **Weglassen der Version.** `@Service('users')` lässt die Version
  **leer** (der qualifizierte Name lautet dann einfach `users`, nicht
  `users@1.0.0`). Das ist zwar eine gültige Identität, doch Clients
  lösen `'users'` dann ohne Versionsbindung auf. Geben Sie daher immer
  explizit die Version an.
