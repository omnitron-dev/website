---
sidebar_position: 1
id: "pl/titan/netron/services"
slug: "/pl/docs/titan/netron/services"
title: "Usługi"
description: "@Service, @Public, deskryptory usług oraz peery."
locale: "pl"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
---

# Usługi {#services}

Usługa Netron to klasa TypeScript, którą framework wiąże w warstwie sieciowej z nazwanym, wersjonowanym identyfikatorem.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Identyfikator ma postać `name@semver`. Razem tworzą one *publiczną tożsamość* usługi — wartość przekazywaną przez klientów do `queryInterface`.

Wersja stanowi część tożsamości, a nie szczegół implementacyjny. `users@1.0.0` oraz `users@2.0.0` to **odrębne usługi**, które mogą współistnieć w tej samej aplikacji, udostępniać różne sygnatury metod i być wywoływane przez klientów przypiętych do jednej lub drugiej wersji.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Jest to kanoniczny sposób wersjonowania API. Klienci przypinają się do wersji, dla której zostali napisani; serwery mogą utrzymywać wiele wersji równolegle do czasu migracji klientów.

## `@Public()` — jawne udostępnianie {#public--opt-in-exposure}

Domyślnie metody są prywatne dla bieżącego procesu. Dekorator `@Public()` oznacza metodę jako dostępną do wywołania przez RPC.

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

Jest to *celowy* próg ostrożności. Wiele frameworków automatycznie udostępnia każdą publiczną metodę; Netron tego nie robi. Powód: metody, które wyglądają niewinnie wewnątrz procesu, mogą być niebezpieczne po wystawieniu na zewnątrz (operacje wyłącznie wewnętrzne, metody pomocnicze omijające walidację, przestarzałe ścieżki). `@Public()` wymusza jawną decyzję dla każdej metody.

## Deskryptory usług {#service-descriptors}

Podczas rejestracji klasy `@Service` Netron wyodrębnia *metadane usługi* — rekord zbudowany na podstawie typów projektowych `reflect-metadata`:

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

(Refleksja rejestruje *nazwy typów* w czasie wykonania, a nie pełne schematy — np. `Promise`, `String`, `Object`. Argumenty typów generycznych ulegają wymazaniu.)

To na podstawie tych metadanych `queryInterface<T>()` rozwiązuje interfejs. Parametr generyczny `<T>` to Twój interfejs TypeScript dostarczany po stronie klienta; warstwa sieciowa przenosi powyższe metadane.

Metadane deskryptora są zapisywane na klasie przez dekorator `@Service` (za pośrednictwem `reflect-metadata`) i odczytywane podczas udostępniania usługi. Lokalny peer jest dostępny przez działającą instancję `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Współdzielone typowane kontrakty — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Zamiast powtarzać nazwy tekstowe i typy generyczne po obu stronach, zdefiniuj jeden współdzielony `ServiceDescriptor` w pakiecie kontraktowym za pomocą `@omnitron-dev/netron-protocol` i przekazuj go do `@Service(...)` na serwerze oraz do `client.service(...)` / `client.invoke(...)` w klientach przeglądarkowych i React:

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

Wewnątrz dowolnego handlera `@Public()` wywołaj `getCurrentInvocationContext()` z `@omnitron-dev/titan/netron`, aby odczytać aktywne pola `serviceName`, `methodName`, `requestId`, `peerId`, `transport` oraz zweryfikowany kontekst `auth` bez tworzenia własnych dekoratorów parametrów.

Konsola Omnitron udostępnia te same metadane za pośrednictwem usługi operatorskiej.

## Wybór wersji usługi {#selecting-a-service-version}

Transporty HTTP oraz trwałe transporty Netron rozwiązują nazwy identycznie. Dokładna publikacja bez wersji, taka jak `orders`, ma pierwszeństwo przed `orders@2.0.0`, gdy wywołujący żąda `orders`. Jeśli nie istnieje publikacja bez wersji, niekwalifikowane żądanie wybiera najwyższą poprawną wersję semantyczną. Jawne żądanie `orders@1.0.0` wymaga dokładnie tej publikacji — nigdy nie cofa się do innej wersji. Kolejność rejestracji nie wpływa na tę decyzję. Usunięcie jednej publikacji pozostawia pozostałe wersje dostępne. Używaj jawnych wersji, gdy aplikacja polega na konkretnym kontrakcie sieciowym.

## Peery {#peers}

Model uruchomieniowy Netron obejmuje dwa typy peerów:

- **`LocalPeer`** — reprezentuje bieżący proces. Zarządza zbiorem zarejestrowanych usług. Przypada jeden na `Application`.
- **`RemotePeer`** — proxy do innego procesu. Wywołania na tym proxy są serializowane jako pakiety RPC.

Instancja `LocalPeer` aplikacji jest dostępna przez `app.netron?.getLocalPeer()`. Rzadko wchodzi się z nią w bezpośrednią interakcję — framework łączy usługi w jej imieniu.

`RemotePeer` to widok po stronie klienta. Zwraca go wywołanie `netron.connect(address)`; typowane proxy uzyskujesz przez jego metodę `queryInterface<T>('name@version')`.

## Wywołania lokalne a zdalne — ten sam kod {#local-vs-remote-calls--the-same-code}

Usługę działającą w tym samym procesie można wywoływać jak zwykłą metodę — bez udziału RPC:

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

Framework wykrywa, że `users` jest lokalnym dostawcą i kieruje wywołania bezpośrednio. Bez serializacji, bez transportu, bez middleware. Ten sam kod wywołany spoza procesu przechodzi przez sieć.

Oznacza to, że **piszesz usługi w ten sam sposób niezależnie od tego, skąd są wywoływane**. Optymalizacja rozróżniająca wywołanie sieciowe i lokalne jest niewidoczna.

## Wiele usług w jednej klasie? Nie. {#multiple-services-per-class-no}

Jedna klasa = jedna usługa = jeden identyfikator. Jeśli klasa zawiera metody należące do różnych usług, podziel ją na dwie klasy.

Jest to celowe założenie. Wrzucanie niepowiązanych metod do jednej usługi obniża spójność kontraktu sieciowego i komplikuje wersjonowanie.

## Autoryzacja na poziomie usługi a na poziomie metody {#service-level-decorators}

`@Service` wykrywa pola instancji oznaczone `@Public()` na podstawie metadanych prototypu (`netron:public-fields`) bez tworzenia instancji klasy w momencie importu, a podklasy dziedziczą i mogą nadpisywać metadane pól bez mutowania klasy nadrzędnej. Rdzeniowe zadania sieciowe Netron (`CORE_TASK_*`) są rejestrowane z jawnymi nazwami sieciowymi (`TaskManager.addTask(fn, wireName)`), dzięki czemu minifikacja nigdy nie psuje routingu.

`@Auth(...)` jest w wersji `v0.4.46` **wyłącznie dekoratorem na poziomie metody** — nie kompiluje się na deklaracji klasy, a mechanizm autoryzacji metod Netron nigdy nie odczytuje metadanych `@Auth` z poziomu klasy (ani `AuthConfig.inherit` / `override`). Deklaruj `@Auth(...)` (lub `@Public({ auth: ... })`) na każdej udostępnianej metodzie `@Public()`:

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

Aby zdefiniować domyślne reguły dla całej usługi obejmujące każdą metodę (z opcjonalnym nadpisywaniem per metoda przez `methodACL.__override`), zarejestruj ACL usługi w `AuthorizationManager` i włącz `authDefaultDeny: true`, dzięki czemu każda metoda pozbawiona jawnej polityki lub ACL zostanie domyślnie odrzucona (fail-closed). Zobacz [Uwierzytelnianie](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` oraz opcje `@Public` działają również wyłącznie na poziomie metody (warto pamiętać, że `@RateLimit` / `@Cache` z `@omnitron-dev/titan/decorators` zapisują jedynie metadane — zobacz [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Antywzorce {#anti-patterns}

- **Mutowalny stan usługi.** Usługi typu singleton są współdzielone między wywołaniami. Stan przechowywany w `this` jest stanem współdzielonym ze wszystkimi wynikającymi z tego zagrożeniami współbieżności. Ogranicz stan instancji usługi do referencji (baza danych, pamięć podręczna, konfiguracja); stan pojedynczego wywołania należy trzymać w zmiennych lokalnych metody lub w kontekście o zasięgu `Request`.
- **Dekorowanie metod prywatnych za pomocą `@Public`.** Metody prywatne nie są przeznaczone do wywoływania z zewnątrz. Jeśli potrzebujesz metody publicznej, zmień jej nazwę i uczyń ją częścią kontraktu.
- **Mieszanie tożsamości usług w jednej klasie.** „UsersService” i „AdminService” powinny być dwiema osobnymi klasami, nawet jeśli współdzielą funkcje pomocnicze. Kontrakt sieciowy jest przypisany do klasy.
- **Pomijanie wersji.** `@Service('users')` pozostawia wersję **pustą** (kwalifikowana nazwa to samo `users`, a nie `users@1.0.0`). Jest to poprawna tożsamość, ale klienci rozwiązują wtedy `'users'` bez przypięcia do wersji. Zawsze podawaj jawną wersję.
