---
sidebar_position: 1
id: "de/titan/netron/services"
slug: "/de/docs/titan/netron/services"
title: "Dienste"
description: "@Service, @Public, Service-Deskriptoren und Peers."
locale: "de"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
---

# Dienste {#services}

Ein Netron-Service ist eine TypeScript-Klasse, die das Framework über das
Netzwerk an einen benannten, versionierten Bezeichner bindet.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Der Bezeichner lautet `name@semver`. Zusammen bilden sie die
*öffentliche Identität* des Services – genau das, was Clients an
`queryInterface` übergeben.

Die Version ist Teil der Identität und kein Implementierungsdetail.
`users@1.0.0` und `users@2.0.0` sind **unterschiedliche Services**, die in
derselben Anwendung koexistieren, verschiedene Methodensignaturen bereitstellen
und von Clients aufgerufen werden können, die sich auf die eine oder andere
Version festlegen.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Dies ist der kanonische Weg für die API-Versionierung. Clients legen sich auf
die Version fest, für die sie entwickelt wurden; Server können mehrere
Versionen parallel betreiben, bis die Clients migriert sind.

## `@Public()` – explizite Freigabe {#public--opt-in-exposure}

Methoden sind standardmäßig prozessintern privat. `@Public()` markiert eine
Methode als per RPC aufrufbar.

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

Dies ist ein *bewusster* Reibungspunkt. Viele Frameworks geben automatisch jede
öffentliche Methode frei; Netron tut das nicht. Der Grund: Methoden, die
prozessintern unproblematisch wirken, können bei einer Freigabe gefährlich sein
(rein interne Operationen, Hilfsmethoden, die eine Validierung umgehen, oder
veraltete Routen). `@Public()` erfordert eine explizite Entscheidung pro
Methode.

## Service-Deskriptoren {#service-descriptors}

Wenn Sie eine `@Service`-Klasse registrieren, extrahiert Netron
*Service-Metadaten* – einen Datensatz, der aus den Design-Typen von
`reflect-metadata` aufgebaut wird:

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

(Reflection erfasst zur Laufzeit nur die *Typnamen*, keine vollständigen
Schemata – z. B. `Promise`, `String`, `Object`. Generische Typargumente werden
dabei entfernt.)

Gegen diese Metadaten löst `queryInterface<T>()` auf. Das generische `<T>` ist
Ihr clientseitig bereitgestelltes TypeScript-Interface; über das Netzwerk werden
die oben gezeigten Metadaten übertragen.

Die Deskriptor-Metadaten werden durch den `@Service`-Decorator (über
`reflect-metadata`) auf die Klasse gestempelt und beim Freigeben des Services
wieder ausgelesen. Der lokale Peer ist über die laufende `Netron`-Instanz
erreichbar:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Gemeinsam genutzte typisierte Verträge – `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Anstatt String-Namen und clientseitige Generics auf beiden Seiten zu
wiederholen, definieren Sie einen gemeinsamen `ServiceDescriptor` in einem
Vertragspaket mithilfe von `@omnitron-dev/netron-protocol` und übergeben ihn
serverseitig an `@Service(...)` sowie in Browser- und React-Clients an
`client.service(...)` / `client.invoke(...)`:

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
`getCurrentInvocationContext()` aus `@omnitron-dev/titan/netron` aufrufen, um
den aktiven `serviceName`, `methodName`, `requestId`, `peerId`, `transport` und
den verifizierten `auth`-Kontext auszulesen, ohne eigene Parameter-Decorators
erfinden zu müssen.

Die Omnitron Console stellt dieselben Metadaten über den Operator-Service
bereit.

## Auswahl einer Service-Version {#selecting-a-service-version}

HTTP- und persistente Netron-Transports lösen Namen identisch auf. Eine exakte
unversionierte Veröffentlichung wie `orders` hat Vorrang vor `orders@2.0.0`,
wenn der Aufrufer `orders` anfordert. Existiert keine unversionierte
Veröffentlichung, wählt eine unqualifizierte Anfrage die höchste gültige
semantische Version aus. Eine explizite Anfrage nach `orders@1.0.0` erfordert
genau diese Veröffentlichung; sie fällt niemals auf eine andere Version
zurück. Die Registrierungsreihenfolge beeinflusst diese Entscheidung nicht.
Wird eine Veröffentlichung entfernt, bleiben die anderen Versionen weiterhin
verfügbar. Verwenden Sie explizite Versionen, wenn eine Anwendung von einem
bestimmten Wire-Vertrag abhängt.

## Peers {#peers}

Das Runtime-Modell von Netron kennt zwei Peer-Typen:

- **`LocalPeer`** — repräsentiert den aktuellen Prozess. Verwaltet die Menge
  der registrierten Services. Einmal pro `Application` vorhanden.
- **`RemotePeer`** — ein Proxy zu einem anderen Prozess. Aufrufe über den Proxy
  werden als RPC-Pakete serialisiert.

Der `LocalPeer` der Anwendung ist über `app.netron?.getLocalPeer()` zugänglich.
Sie interagieren selten direkt damit – das Framework verdrahtet Services
automatisch in seinem Namen.

`RemotePeer` ist die clientseitige Sicht. `netron.connect(address)` gibt einen
solchen zurück; den typisierten Proxy erhalten Sie über dessen Methode
`queryInterface<T>('name@version')`.

## Lokale vs. entfernte Aufrufe – derselbe Code {#local-vs-remote-calls--the-same-code}

Ein Service im selben Prozess lässt sich wie eine normale Methode aufrufen –
ganz ohne RPC:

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

Das Framework erkennt, dass `users` ein lokaler Provider ist, und leitet Aufrufe
direkt weiter. Keine Serialisierung, kein Transport, keine Middleware. Derselbe
Code von außerhalb des Prozesses läuft über das Netzwerk.

Das bedeutet: **Sie schreiben Services unabhängig davon, von wo sie aufgerufen
werden, immer auf dieselbe Weise.** Die Optimierung zwischen Netzwerkaufruf und
lokalem Aufruf bleibt unsichtbar.

## Mehrere Services pro Klasse? Nein. {#multiple-services-per-class-no}

Eine Klasse = ein Service = ein Bezeichner. Wenn eine Klasse Methoden enthält,
die zu verschiedenen Services gehören, teilen Sie sie in zwei Klassen auf.

Das ist beabsichtigt. Unzusammenhängende Methoden in einem Service
zusammenzufassen macht den Wire-Vertrag weniger kohärent und erschwert die
Versionierung.

## Autorisierung auf Service-Ebene vs. Methoden-Ebene {#service-level-decorators}

`@Service` erkennt `@Public()`-Instanzfelder über Prototyp-Metadaten
(`netron:public-fields`), ohne die Klasse bereits beim Import zu
instantiieren; Unterklassen erben Feld-Metadaten und können sie überschreiben,
ohne ihre Elternklasse zu verändern. Zentrale Netron-Wire-Tasks (`CORE_TASK_*`)
werden mit expliziten Wire-Namen registriert (`TaskManager.addTask(fn, wireName)`),
sodass Minifizierung niemals das Routing unterbricht.

`@Auth(...)` ist in `v0.4.46` **ausschließlich ein Decorator auf
Methoden-Ebene** – er kompiliert nicht auf einer Klassendeklaration, und der
Methoden-Authorizer von Netron liest niemals `@Auth`-Metadaten auf
Klassen-Ebene (oder `AuthConfig.inherit` / `override`). Deklarieren Sie
`@Auth(...)` (oder `@Public({ auth: ... })`) an jeder freigegebenen
`@Public()`-Methode:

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

Für serviceweite Standardregeln über alle Methoden hinweg (mit optionalen
Überschreibungen pro Methode über `methodACL.__override`) registrieren Sie eine
Service-ACL am `AuthorizationManager` und aktivieren `authDefaultDeny: true`,
sodass jede Methode ohne explizite Policy oder ACL standardmäßig abgewiesen
wird. Siehe [Authentifizierung](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` und die Optionen von `@Public` gelten ebenfalls nur auf
> Methoden-Ebene (beachten Sie außerdem, dass `@RateLimit` / `@Cache` aus
> `@omnitron-dev/titan/decorators` lediglich Metadaten speichern – siehe
> [RPC-Middleware](./middleware.md#per-method-policy-via-decorators)).

## Anti-Patterns {#anti-patterns}

- **Veränderlicher Service-Zustand.** Singleton-Services werden über alle Aufrufe
  hinweg gemeinsam genutzt. Zustand, der in `this` gespeichert wird, ist
  geteilter Zustand mit allen damit verbundenen Nebenläufigkeitsrisiken.
  Beschränken Sie den Instanzzustand eines Services auf Referenzen (Datenbank,
  Cache, Konfiguration); aufrufbezogener Zustand gehört in methodenlokale
  Variablen oder in einen `Request`-gebundenen Kontext.
- **Private Methoden mit `@Public` dekorieren.** Private Methoden sind nicht
  für den Aufruf von außen gedacht. Wenn Sie eine öffentliche Methode benötigen,
  benennen Sie sie entsprechend um und machen Sie sie zu einem Teil des
  Vertrags.
- **Service-Identitäten in einer Klasse vermischen.** „UsersService“ und
  „AdminService“ sollten zwei getrennte Klassen sein, selbst wenn sie
  Hilfsmethoden teilen. Der Wire-Vertrag gilt jeweils pro Klasse.
- **Die Version weglassen.** `@Service('users')` lässt die Version **leer**
  (der qualifizierte Name lautet dann nur `users` statt `users@1.0.0`). Das ist
  zwar eine gültige Identität, aber Clients lösen `'users'` dann ohne
  Versionsbindung auf. Geben Sie immer die explizite Version an.
