---
sidebar_position: 1
id: "de/titan/best-practices/structuring-services"
slug: "/de/docs/titan/best-practices/structuring-services"
title: "Services strukturieren"
description: "Wie Sie Services richtig dimensionieren, organisieren und zusammensetzen, wenn die Codebasis wächst."
locale: "de"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Services strukturieren {#structuring-services}

Ein Service ist die Einheit für Verhalten. Ein Modul ist die Einheit für Komposition. Stimmen die Größenverhältnisse, skaliert die Codebasis; stimmen sie nicht, skaliert sie nicht.

## Services nach ihrem Bounded Context dimensionieren {#size-a-service-by-its-bounded-context}

Ein Service sollte genau einem *Bounded Context* entsprechen – also einem zusammenhängenden Bereich fachlicher Bedeutung. Nicht einer einzelnen Datenbanktabelle, nicht einem einzelnen HTTP-Endpunkt und nicht einer einzelnen Bildschirmansicht. Einem Bounded Context.

| Schlechte Dimensionierung                     | Besser                                       |
| --------------------------------------------- | -------------------------------------------- |
| `UsersTableService` (eine Tabelle)            | `UsersService` (das Benutzerkonzept)         |
| `LoginEndpointService` (eine Route)           | `AuthService` (Authentifizierung allgemein)  |
| `OrderListPageService` (ein Screen)           | `OrdersService` (Bestellungen allgemein)     |

Ein zu kleiner Service überflutet die Codebasis mit Koordinations-Boilerplate. Ein zu großer Service wird unhandlich beim Testen und Refactoring.

Faustregel: 5–15 `@Public`-Methoden sind gesund. Ab 20 sollten Sie mit dem Aufteilen beginnen.

## Aufrufe über Anwendungsgrenzen hinweg {#calls-across-applications}

Innerhalb eines Prozesses injizieren Sie den Service direkt. Über Titan-Anwendungen hinweg stellen Sie einen versionierten Netron-Service bereit und rufen dessen typisierte Schnittstelle über den Netron-Client auf. Definieren Sie die Autorisierungsrichtlinie der Service-Methode einmalig. Der Service wertet dieselbe Richtlinie für Browser-, CLI- und Service-Aufrufer aus. Gewähren Sie den Zugriff entsprechend der authentifizierten Identität jedes Aufrufers.

Verwenden Sie einen zur Verbindung passenden Netron-Transport. Ein Browser kann beispielsweise HTTP für eine Anfrage und WebSocket für ein Abonnement nutzen. Netron übernimmt auf diesen Verbindungen den Handshake, den Methodenaufruf und das Event-Framing. Wenn Sie einen Provider mit eigenem Wire-Protokoll integrieren, belassen Sie diesen Client im Provider-Adapter und stellen Sie die Anwendungsoperation über Netron bereit. [Netron-Transporte](../netron/transports.md)

## Services nach Domäne statt nach Schicht in Modulen gruppieren {#group-services-into-modules-by-domain-not-by-layer}

**Falsch** – nach Schicht:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

Das „Controller-Modul“ hat keine innere Gemeinsamkeit – es bündelt unzusammenhängende Features nur deshalb, weil sie denselben Schichtnamen teilen.

**Richtig** – nach Domäne:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Jetzt ist `UsersModule` in sich geschlossen. Ein Refactoring berührt keinen unbeteiligten Code.

## `@Public`-Methoden klein halten {#keep-public-methods-small}

Eine `@Public`-Methode ist ein Wire-Vertrag. Sie sollte:

- typisierte Eingaben entgegennehmen (an der Grenze validiert),
- die eigentliche Arbeit an private Hilfsmethoden delegieren,
- eine typisierte Ausgabe zurückgeben.

Der Großteil der Logik sollte in privaten Methoden oder in injizierten Hilfsklassen (Repositories, Validatoren, Calculators) liegen. Die `@Public`-Methode ist lediglich eine Hülle.

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

Beim Lesen der `@Public`-Methode erkennt man sofort den Wire-Vertrag und den übergeordneten Ablauf. Hilfsmethoden und -klassen füllen die Details aus.

## Service-zu-Service-Aufrufe im selben Prozess nach Möglichkeit vermeiden {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Zwei Services im selben Prozess können einander direkt per DI aufrufen. Das funktioniert – kann aber Kopplung verschleiern. Zwei bevorzugte Muster:

- **Gemeinsames Repository.** Wenn sowohl `UsersService` als auch `OrdersService` Benutzer nachschlagen müssen, injizieren beide `UsersRepository`. Sie benötigen nicht `UsersService` selbst.
- **Domänen-Events.** Wenn `OrdersService` auf eine Benutzeränderung reagieren muss, abonnieren Sie `user.updated`, statt `UsersService` direkt aufzurufen.

Beides reduziert direkte Abhängigkeiten zwischen Services und erleichtert das spätere Aufteilen in getrennte Prozesse.

## Modulprivate Provider großzügig einsetzen {#use-module-private-providers-liberally}

Ein Provider in `providers`, der nicht in `exports` steht, ist für andere Module unsichtbar. Nutzen Sie dies für:

- interne Repositories (`UsersRepository`),
- Validatoren (`UsersValidator`),
- Mapper (`UsersDtoMapper`),
- Hilfsklassen, die von der öffentlichen API verwendet werden, aber sonst niemand braucht.

Kleinere Export-Oberflächen bedeuten weniger Kopplung.

## Das Muster „Service erbt von Service“ vermeiden {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

Zwei Probleme:

- **Versteckte Kopplung.** Eine Änderung in `BaseService` wirkt sich auf jede Unterklasse aus.
- **DI-Unklarheit.** Was wird in `BaseService` injiziert? Dasselbe für alle oder je Unterklasse etwas anderes?

Bevorzugen Sie Komposition: Lagern Sie die gemeinsame Logik in einen Hilfs-Service aus und injizieren Sie diesen.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Anti-Patterns {#anti-patterns}

- **God Services.** Ein einzelner `AppService` mit 30 Methoden quer durch jede Domäne. Lässt sich immer aufteilen.
- **Anämische Services.** Ein Service, der nur aus einer Methode besteht, die an einen einzigen Repository-Aufruf delegiert. Lösen Sie ihn direkt beim Aufrufer auf; der Service bietet keinen Mehrwert.
- **Direkter Datenbankzugriff in `@Public`-Methoden.** Koppelt den Wire-Vertrag an das Schema. Verwenden Sie ein Repository (selbst wenn es dünn ist).
- **Zustand in Singleton-Services.** Instanzzustand wird über alle Aufrufe hinweg geteilt. Verlagern Sie ihn entweder in einen `Request`-scoped Service oder speichern Sie ihn in der Datenbank.
