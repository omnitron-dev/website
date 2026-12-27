---
sidebar_position: 1
id: "pl/titan/best-practices/structuring-services"
slug: "/pl/docs/titan/best-practices/structuring-services"
title: "Strukturyzacja serwisów"
description: "Jak dobierać rozmiar, organizować i komponować serwisy wraz ze wzrostem bazy kodu."
locale: "pl"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# Strukturyzacja serwisów {#structuring-services}

Serwis jest jednostką zachowania. Moduł jest jednostką kompozycji. Dobierz ich rozmiary właściwie, a baza kodu będzie się skalować; dobierz je źle, a przestanie.

## Dobierz rozmiar serwisu według jego ograniczonego kontekstu {#size-a-service-by-its-bounded-context}

Serwis powinien odwzorowywać jeden *bounded context* (ograniczony kontekst) — jeden spójny obszar znaczenia biznesowego. Nie jedną tabelę w bazie danych, nie jeden endpoint HTTP, nie jeden ekran. Jeden ograniczony kontekst.

| Zły rozmiar                                 | Lepiej                                  |
| ------------------------------------------- | --------------------------------------- |
| `UsersTableService` (jedna tabela)          | `UsersService` (pojęcie użytkownika)    |
| `LoginEndpointService` (jedna trasa)      | `AuthService` (uwierzytelnianie ogółem) |
| `OrderListPageService` (jeden ekran)        | `OrdersService` (zamówienia ogółem)     |

Zbyt mały serwis topi bazę kodu w kodzie szablonowym służącym do koordynacji. Zbyt duży serwis staje się niewygodny w testowaniu i refaktoryzacji.

Praktyczna zasada: 5–15 metod `@Public` to zdrowy zakres. Powyżej 20 zacznij dzielić serwis.

## Wywołania między aplikacjami {#calls-across-applications}

W ramach jednego procesu wstrzykuj serwis. Między aplikacjami Titan udostępniaj wersjonowany serwis Netron i wywołuj jego typowany interfejs przez klienta Netron. Nadaj metodzie serwisu politykę autoryzacji raz. Serwis ewaluuje tę samą politykę dla wywołujących z przeglądarki, CLI oraz innych serwisów. Przyznawaj dostęp zgodnie z uwierzytelnioną tożsamością każdego wywołującego.

Używaj transportu Netron dopasowanego do połączenia. Na przykład przeglądarka może używać HTTP do żądań oraz WebSocket do subskrypcji. Netron zarządza uzgadnianiem połączenia (handshake), wywoływaniem metod i ramkowaniem zdarzeń na tych połączeniach. Podczas integrowania dostawcy z jego własnym protokołem sieciowym utrzymuj tego klienta w adapterze dostawcy, a operację aplikacyjną udostępniaj przez Netron. [Transporty Netron](../netron/transports.md)

## Grupuj serwisy w moduły według domeny, a nie warstwy {#group-services-into-modules-by-domain-not-by-layer}

**Źle** — według warstwy:

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

„Moduł kontrolerów” nie ma wspólnego mianownika — łączy ze sobą niepowiązane funkcje tylko dlatego, że dzielą nazwę warstwy.

**Dobrze** — według domeny:

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

Teraz `UsersModule` jest samowystarczalny. Jego refaktoryzacja nie dotyka niepowiązanego kodu.

## Utrzymuj metody `@Public` małe {#keep-public-methods-small}

Metoda `@Public` stanowi kontrakt sieciowy. Powinna:

- Przyjmować typowane dane wejściowe (walidowane na granicy).
- Delegować właściwą pracę do prywatnych metod lub klas pomocniczych.
- Zwracać typowany wynik.

Większość logiki powinna znajdować się w metodach prywatnych lub we wstrzykiwanych elementach pomocniczych (repozytoriach, walidatorach, kalkulatorach). Metoda `@Public` jest jedynie otoczką.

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

Czytanie metody `@Public` daje odbiorcy obraz kontraktu sieciowego oraz wysokopoziomowego przepływu. Szczegóły wypełniają elementy pomocnicze.

## Unikaj wywołań serwis-do-serwisu w tym samym procesie, gdy to możliwe {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

Dwa serwisy w tym samym procesie mogą wywoływać się bezpośrednio przez DI. Jest to dopuszczalne — może jednak maskować sprzężenie. Dwa wzorce, które warto preferować:

- **Współdzielone repozytorium.** Jeśli zarówno `UsersService`, jak i `OrdersService` muszą wyszukiwać użytkowników, oba wstrzykują `UsersRepository`. Nie potrzebują samego `UsersService`.
- **Zdarzenia domenowe.** Jeśli `OrdersService` musi zareagować na zmianę użytkownika, zasubskrybuj zdarzenie `user.updated` zamiast wywoływać `UsersService` bezpośrednio.

Ogranicza to bezpośrednie zależności między serwisami i ułatwia (późniejszy) podział na osobne procesy.

## Śmiało używaj dostawców prywatnych dla modułu {#use-module-private-providers-liberally}

Dostawca umieszczony w `providers`, ale nie w `exports`, jest niewidoczny dla innych modułów. Używaj tego dla:

- Wewnętrznych repozytoriów (`UsersRepository`).
- Walidatorów (`UsersValidator`).
- Mapperów (`UsersDtoMapper`).
- Elementów pomocniczych używanych przez publiczne API, których nikt inny nie potrzebuje.

Mniejsza powierzchnia eksportu oznacza mniejsze sprzężenie.

## Unikaj wzorca dziedziczenia serwisu po serwisie {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

Dwa problemy:

- **Ukryte sprzężenie.** Zmiana w `BaseService` wpływa na każdą podklasę.
- **Niejasności w DI.** Co zostaje wstrzyknięte do `BaseService`? To samo, czy różne zależności w zależności od podklasy?

Preferuj kompozycję: wydziel wspólną logikę do serwisu pomocniczego i go wstrzyknij.

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## Antywzorce {#anti-patterns}

- **Serwisy-bogi (God services).** Jeden `AppService` z 30 metodami obejmującymi każdą domenę. Zawsze nadaje się do podziału.
- **Serwisy anemiczne.** Serwis będący jedną metodą delegującą do jednego wywołania repozytorium. Wstaw go bezpośrednio (inline); taki serwis nie wnosi żadnej wartości.
- **Bezpośredni dostęp do bazy danych w metodach `@Public`.** Sprzęga kontrakt sieciowy ze schematem bazy. Użyj repozytorium (nawet bardzo prostego).
- **Stan w serwisach typu singleton.** Stan instancji jest współdzielony między wszystkimi wywołaniami. Przenieś go do serwisu o zasięgu `Request` albo zapisuj w bazie danych.
