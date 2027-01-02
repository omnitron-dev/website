---
sidebar_position: 1
id: "de/titan/netron/services"
slug: "/de/docs/titan/netron/services"
title: "Dienste"
description: "@Service, @Public, Service-Deskriptoren und Peers."
locale: "de"
canonicalId: "titan/netron/services"
canonicalSha256: "835fd8d8734cee5f"
---

# Dienste {#services}

Ein Netron-Dienst ist eine TypeScript-Klasse, die das Framework über das Netzwerk an einen benannten, versionierten Bezeichner bindet.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Der Bezeichner lautet `name@semver`. Zusammen bilden sie die *öffentliche Identität* des Dienstes — also das, was Clients an `queryInterface` übergeben.

Die Version ist Teil der Identität, kein Implementierungsdetail. `users@1.0.0` und `users@2.0.0` sind **verschiedene Dienste**, die in derselben Anwendung koexistieren, unterschiedliche Methodensignaturen bereitstellen und von Clients aufgerufen werden können, die jeweils auf die eine oder andere Version festgelegt sind.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **Klassen-Token-Anforderung für automatische Bereitstellung:** `ServiceExposer` prüft
> `container.has(serviceClass)`, wenn `@Service`-Klassen an `LocalPeer` gebunden werden.
> Registrieren Sie jede automatisch bereitgestellte `@Service`-Klasse unter ihrem eigenen
> Klassen-Token (zum Beispiel `providers: [UsersServiceV1]`) — wird sie **ausschließlich**
> unter einem Symbol-Token registriert (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`),
> überspringt die automatische Bereitstellung sie. Wenn Sie zusätzlich ein Symbol-Token
> benötigen, legen Sie dafür einen Alias mit `useExisting: UsersServiceV1` an.

Dies ist der kanonische Weg für API-Versionierung. Clients legen sich auf die Version fest, für die sie entwickelt wurden; Server können mehrere Versionen parallel betreiben, bis Clients migriert sind.

## `@Public()` — explizite Freigabe (Opt-in) {#public--opt-in-exposure}

Methoden sind standardmäßig prozessintern privat. `@Public()` kennzeichnet eine Methode als per RPC aufrufbar.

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

Dies ist ein *bewusster* Reibungspunkt. Viele Frameworks geben jede öffentliche Methode automatisch frei; Netron tut dies nicht. Der Grund: Methoden, die innerhalb des Prozesses unproblematisch wirken, können bei externer Freigabe gefährlich sein (rein interne Operationen, Hilfsmethoden, die die Validierung umgehen, veraltete Routen). `@Public()` erfordert eine explizite Entscheidung pro Methode.

## Service-Deskriptoren {#service-descriptors}

Wenn Sie eine `@Service`-Klasse registrieren, extrahiert Netron *Dienst-Metadaten* — einen Datensatz, der aus `reflect-metadata`-Designtypen erstellt wird:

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

(Reflection zeichnet zur Laufzeit die *Typnamen* auf, keine vollständigen Schemas — z. B. `Promise`, `String`, `Object`. Generische Typargumente gehen durch Type Erasure verloren.)

Gegen diese Metadaten löst `queryInterface<T>()` auf. Das Generic `<T>` ist Ihr TypeScript-Interface, das clientseitig bereitgestellt wird; über das Netzwerk wird die oben gezeigte Metadatenstruktur übertragen.

Die Deskriptor-Metadaten werden vom `@Service`-Decorator (über `reflect-metadata`) auf der Klasse hinterlegt und ausgelesen, sobald der Dienst freigegeben wird. Der lokale Peer ist über die laufende `Netron`-Instanz erreichbar:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Gemeinsame typisierte Verträge — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Anstatt String-Namen und clientseitige Generics auf beiden Seiten zu wiederholen, definieren Sie einen gemeinsamen `ServiceDescriptor` in einem Vertragspaket mit `@omnitron-dev/netron-protocol` und übergeben ihn serverseitig an `@Service(...)` sowie in Browser- und React-Clients an `client.service(...)` / `client.invoke(...)`:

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

Innerhalb jedes `@Public()`-Handlers können Sie `getCurrentInvocationContext()` aus `@omnitron-dev/titan/netron` aufrufen, um den aktiven `serviceName`, `methodName`, `requestId`, `peerId`, `transport` und den verifizierten `auth`-Kontext einzusehen, ohne eigene Parameter-Decorators zu erfinden.

Die Omnitron-Konsole stellt dieselben Metadaten über den Operator-Dienst bereit.

## Auswahl einer Dienstversion {#selecting-a-service-version}

HTTP- und persistente Netron-Transporte lösen Namen identisch auf. Eine exakte unversionierte Veröffentlichung wie `orders` hat Vorrang vor `orders@2.0.0`, wenn der Aufrufer `orders` anfordert. Existiert keine unversionierte Veröffentlichung, wählt eine unqualifizierte Anfrage die höchste gültige semantische Version aus. Eine explizite Anfrage nach `orders@1.0.0` erfordert genau diese Veröffentlichung; sie fällt niemals auf eine andere Version zurück. Die Registrierungsreihenfolge ändert diese Entscheidung nicht. Wird eine Veröffentlichung entfernt, bleiben die anderen Versionen verfügbar. Verwenden Sie explizite Versionen, wenn eine Anwendung von einem bestimmten Wire-Vertrag abhängt.

## Peers {#peers}

Das Laufzeitmodell von Netron kennt zwei Peer-Typen:

- **`LocalPeer`** — repräsentiert den aktuellen Prozess. Besitzt die Menge der registrierten Dienste. Einer pro `Application`.
- **`RemotePeer`** — ein Proxy zu einem anderen Prozess. Aufrufe auf dem Proxy werden als RPC-Pakete serialisiert.

Der `LocalPeer` der Anwendung ist über `app.netron?.getLocalPeer()` zugänglich. Sie interagieren selten direkt mit ihm — das Framework verdrahtet Dienste stellvertretend automatisch.

`RemotePeer` ist die clientseitige Sicht. `netron.connect(address)` gibt einen zurück; den typisierten Proxy erhalten Sie über dessen Methode `queryInterface<T>('name@version')`.

## Lokale vs. entfernte Aufrufe — derselbe Code {#local-vs-remote-calls--the-same-code}

Ein Dienst im selben Prozess lässt sich wie eine normale Methode aufrufen — ganz ohne RPC:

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

Das bedeutet: **Sie schreiben Dienste auf dieselbe Weise, unabhängig davon, woher sie aufgerufen werden**. Die Optimierung zwischen Netzwerk- und lokalem Aufruf ist unsichtbar.

## Mehrere Dienste pro Klasse? Nein. {#multiple-services-per-class-no}

Eine Klasse = ein Dienst = ein Bezeichner. Wenn eine Klasse Methoden enthält, die zu verschiedenen Diensten gehören, teilen Sie sie in zwei Klassen auf.

Das ist beabsichtigt. Unzusammenhängende Methoden in einen einzigen Dienst zu packen macht den Wire-Vertrag weniger kohärent und erschwert die Versionierung.

## Autorisierung auf Dienst- vs. Methodenebene {#service-level-decorators}

`@Service` erkennt `@Public()`-Instanzfelder aus Prototyp-Metadaten (`netron:public-fields`), ohne die Klasse beim Import zu instanziieren, und Unterklassen erben Feld-Metadaten und können sie überschreiben, ohne ihre Elternklasse zu mutieren. Netron-Kern-Wire-Tasks (`CORE_TASK_*`) werden mit expliziten Wire-Namen registriert (`TaskManager.addTask(fn, wireName)`), sodass Minifizierung das Routing niemals beeinträchtigt.

`@Auth(...)` ist in `v0.4.47` **ausschließlich ein Methoden-Decorator** — er kompiliert nicht auf einer Klassendeklaration, und der Methoden-Authorizer von Netron liest niemals klassenweite `@Auth`-Metadaten (oder `AuthConfig.inherit` / `override`). Deklarieren Sie `@Auth(...)` (oder `@Public({ auth: ... })`) auf jeder freigegebenen `@Public()`-Methode:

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

Für dienstweite Standardregeln über alle Methoden hinweg (mit optionalen Überschreibungen pro Methode über `methodACL.__override`) registrieren Sie eine Dienst-ACL im `AuthorizationManager` und aktivieren Sie `authDefaultDeny: true`, sodass jede Methode ohne explizite Policy oder ACL nach dem Fail-Closed-Prinzip abgelehnt wird. Siehe [Authentifizierung](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` und die Optionen von `@Public` gelten ebenfalls nur auf Methodenebene
> (beachten Sie außerdem, dass `@RateLimit` / `@Cache` aus `@omnitron-dev/titan/decorators`
> lediglich Metadaten speichern — siehe [RPC-Middleware](./middleware.md#per-method-policy-via-decorators)).

## Anti-Patterns {#anti-patterns}

- **Veränderlicher Dienstzustand.** Singleton-Dienste werden über Aufrufe hinweg gemeinsam genutzt. Zustand, der in `this` gespeichert wird, ist geteilter Zustand — mit allen damit verbundenen Nebenläufigkeitsrisiken. Beschränken Sie den Instanzzustand von Diensten auf Referenzen (Datenbank, Cache, Konfiguration); aufrufbezogener Zustand gehört in methodenlokale Variablen oder in einen `Request`-gebundenen Kontext.
- **Private Methoden mit `@Public` dekorieren.** Private Methoden sind nicht dafür gedacht, von außen aufgerufen zu werden. Wenn Sie eine öffentliche Methode benötigen, benennen Sie sie um und machen Sie sie zum Teil des Vertrags.
- **Dienstidentitäten in einer Klasse vermischen.** „UsersService“ und „AdminService“ sollten zwei Klassen sein, selbst wenn sie Hilfsmethoden teilen. Der Wire-Vertrag gilt pro Klasse.
- **Die Version weglassen.** `@Service('users')` lässt die Version **leer** (der qualifizierte Name ist dann nur `users`, nicht `users@1.0.0`). Das ist zwar eine gültige Identität, aber Clients lösen `'users'` dann ohne Versionsbindung auf. Geben Sie immer die explizite Version an.
