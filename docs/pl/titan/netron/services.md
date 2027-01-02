---
sidebar_position: 1
id: "pl/titan/netron/services"
slug: "/pl/docs/titan/netron/services"
title: "Usługi"
description: "@Service, @Public, deskryptory usług i peery."
locale: "pl"
canonicalId: "titan/netron/services"
canonicalSha256: "75099e8b96e03074"
---

# Usługi {#services}

Usługa Netron to klasa TypeScript, którą framework wiąże z nazwanym,
wersjonowanym identyfikatorem w warstwie sieciowej.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Identyfikator ma postać `name@semver`. Razem tworzą *publiczną
tożsamość* usługi — to, co klienci przekazują do `queryInterface`.

Wersja jest częścią tożsamości, a nie szczegółem implementacyjnym.
`users@1.0.0` i `users@2.0.0` to **odrębne usługi**, które mogą
współistnieć w tej samej aplikacji, udostępniać różne sygnatury metod
oraz być wywoływane przez klientów przypiętych do jednej lub drugiej wersji.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **Wymóg tokena klasy dla automatycznego udostępniania:** `ServiceExposer`
> sprawdza `container.has(serviceClass)` podczas wiązania klas `@Service`
> z `LocalPeer`. Rejestruj każdą automatycznie udostępnianą klasę `@Service`
> pod jej własnym tokenem klasy (na przykład `providers: [UsersServiceV1]`) —
> jeśli zostanie zarejestrowana **wyłącznie** pod tokenem symbolu
> (`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`), automatyczne
> udostępnianie ją pominie. Jeśli potrzebujesz również tokena symbolu, utwórz
> dla niego alias za pomocą `useExisting: UsersServiceV1`.

Jest to kanoniczny sposób wersjonowania API. Klienci przypinają się do
wersji, dla której zostali napisani; serwery mogą uruchamiać wiele wersji
równolegle, dopóki klienci nie zmigrują.

## `@Public()` — jawne udostępnianie {#public--opt-in-exposure}

Domyślnie metody są prywatne dla procesu. Dekorator `@Public()` oznacza
metodę jako możliwą do wywołania przez RPC.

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

Jest to *celowy* punkt tarcia. Wiele frameworków udostępnia każdą metodę
publiczną automatycznie; Netron tego nie robi. Powód: metody, które
wyglądają bezpiecznie wewnątrz procesu, mogą być niebezpieczne po
udostępnieniu na zewnątrz (operacje wyłącznie wewnętrzne, metody pomocnicze
omijające walidację, przestarzałe ścieżki). `@Public()` wymaga jawnej
decyzji dla każdej metody.

## Deskryptory usług {#service-descriptors}

Gdy rejestrujesz klasę `@Service`, Netron wyodrębnia *metadane usługi* —
rekord zbudowany na podstawie typów projektowych `reflect-metadata`:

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

(Refleksja zapisuje *nazwy typów* czasu wykonania, a nie pełne schematy —
np. `Promise`, `String`, `Object`. Argumenty typów generycznych są wymazywane.)

Na podstawie tych metadanych `queryInterface<T>()` rozwiązuje interfejs.
Parametr generyczny `<T>` to Twój interfejs TypeScript dostarczany po stronie
klienta; przez sieć przesyłane są powyższe metadane.

Metadane deskryptora są nanoszone na klasę przez dekorator `@Service`
(za pomocą `reflect-metadata`) i odczytywane z powrotem podczas udostępniania
usługi. Lokalny peer jest dostępny przez działającą instancję `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Współdzielone kontrakty typowane — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Zamiast powtarzać nazwy ciągów znaków i typy generyczne po obu stronach,
zdefiniuj jeden współdzielony `ServiceDescriptor` w pakiecie kontraktów za
pomocą `@omnitron-dev/netron-protocol` i przekaż go do `@Service(...)` na
serwerze oraz do `client.service(...)` / `client.invoke(...)` w klientach
przeglądarkowych i Reactowych:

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

Wewnątrz dowolnego handlera `@Public()` wywołaj `getCurrentInvocationContext()`
z `@omnitron-dev/titan/netron`, aby odczytać aktywne `serviceName`,
`methodName`, `requestId`, `peerId`, `transport` oraz zweryfikowany kontekst
`auth` bez wymyślania dekoratorów parametrów.

Konsola Omnitron udostępnia te same metadane za pośrednictwem usługi
operatora.

## Wybór wersji usługi {#selecting-a-service-version}

Transporty HTTP i trwałe transporty Netron rozwiązują nazwy w identyczny
sposób. Dokładna niewersjonowana publikacja, taka jak `orders`, ma
pierwszeństwo przed `orders@2.0.0`, gdy wywołujący żąda `orders`. Jeśli nie
istnieje żadna niewersjonowana publikacja, żądanie bez podanej wersji wybiera
najwyższą prawidłową wersję semantyczną. Jawne żądanie `orders@1.0.0` wymaga
dokładnie tej publikacji; nigdy nie przełącza się awaryjnie na inną wersję.
Kolejność rejestracji nie zmienia tej decyzji. Usunięcie jednej publikacji
pozostawia pozostałe wersje dostępne. Używaj jawnych wersji, gdy aplikacja
zależy od konkretnego kontraktu sieciowego.

## Peery {#peers}

Model uruchomieniowy Netron ma dwa typy peerów:

- **`LocalPeer`** — reprezentuje bieżący proces. Posiada zestaw
  zarejestrowanych usług. Jeden na obiekt `Application`.
- **`RemotePeer`** — proxy do innego procesu. Wywołania na proxy są
  serializowane jako pakiety RPC.

Obiekt `LocalPeer` aplikacji jest dostępny przez `app.netron?.getLocalPeer()`.
Rzadko wchodzisz z nim w bezpośrednią interakcję — framework łączy usługi
w jego imieniu.

`RemotePeer` to widok po stronie klienta. `netron.connect(address)` zwraca
taki obiekt; typowane proxy uzyskujesz poprzez jego metodę
`queryInterface<T>('name@version')`.

## Wywołania lokalne a zdalne — ten sam kod {#local-vs-remote-calls--the-same-code}

Usługa w tym samym procesie może być wywoływana jak zwykła metoda —
bez udziału RPC:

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

Framework wykrywa, że `users` jest lokalnym providerem, i kieruje wywołania
bezpośrednio. Bez serializacji, bez transportu, bez middleware. Ten sam kod
wywołany spoza procesu przechodzi przez warstwę sieciową.

Oznacza to, że **piszesz usługi w ten sam sposób niezależnie od tego, skąd
są wywoływane**. Optymalizacja wywołanie sieciowe vs lokalne jest niewidoczna.

## Wiele usług w jednej klasie? Nie. {#multiple-services-per-class-no}

Jedna klasa = jedna usługa = jeden identyfikator. Jeśli klasa ma metody
należące do różnych usług, podziel ją na dwie klasy.

Jest to celowe. Łączenie niepowiązanych metod w jedną usługę sprawia, że
kontrakt sieciowy staje się mniej spójny i komplikuje wersjonowanie.

## Autoryzacja na poziomie usługi a na poziomie metody {#service-level-decorators}

`@Service` wykrywa pola instancji `@Public()` z metadanych prototypu
(`netron:public-fields`) bez tworzenia instancji klasy w czasie importu,
a podklasy dziedziczą i mogą nadpisywać metadane pól bez mutowania klasy
nadrzędnej. Rdzeniowe zadania sieciowe Netron (`CORE_TASK_*`) są rejestrowane
z jawnymi nazwami sieciowymi (`TaskManager.addTask(fn, wireName)`), dzięki
czemu minifikacja nigdy nie psuje routingu.

`@Auth(...)` jest w `v0.4.49` **wyłącznie dekoratorem na poziomie metody** —
nie kompiluje się na deklaracji klasy, a autoryzator metod Netron nigdy nie
odczytuje metadanych `@Auth` z poziomu klasy (ani `AuthConfig.inherit` /
`override`). Deklaruj `@Auth(...)` (lub `@Public({ auth: ... })`) na każdej
udostępnianej metodzie `@Public()`:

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

Aby ustawić domyślne reguły dla całej usługi obejmujące każdą metodę
(z opcjonalnymi nadpisaniami dla poszczególnych metod przez
`methodACL.__override`), zarejestruj ACL usługi w `AuthorizationManager`
i włącz `authDefaultDeny: true`, aby każda metoda bez jawnej polityki lub
ACL odrzucała dostęp domyślnie (fail-closed). Zobacz
[Uwierzytelnianie](./authentication.md#class-level-vs-method-level).

> Opcje `@RateLimit`, `@Cache` i `@Public` również działają wyłącznie na
> poziomie metody (i zwróć uwagę, że `@RateLimit` / `@Cache` z
> `@omnitron-dev/titan/decorators` przechowują wyłącznie metadane — zobacz
> [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Antywzorce {#anti-patterns}

- **Mutowalny stan usługi.** Usługi singletonowe są współdzielone między
  wywołaniami. Stan przechowywany w `this` jest stanem współdzielonym ze
  wszystkimi wynikającymi z tego zagrożeniami współbieżności. Ogranicz stan
  instancji usługi do referencji (baza danych, pamięć podręczna,
  konfiguracja); stan pojedynczego wywołania należy trzymać w zmiennych
  lokalnych metody lub w kontekście o zakresie `Request`.
- **Dekorowanie prywatnych metod za pomocą `@Public`.** Metody prywatne nie
  są przeznaczone do wywoływania z zewnątrz. Jeśli potrzebujesz metody
  publicznej, zmień jej nazwę i uczyń ją częścią kontraktu.
- **Mieszanie tożsamości usług w jednej klasie.** "UsersService" i
  "AdminService" powinny być dwiema osobnymi klasami, nawet jeśli
  współdzielą metody pomocnicze. Kontrakt sieciowy jest definiowany na
  poziomie klasy.
- **Pomijanie wersji.** `@Service('users')` pozostawia wersję **pustą**
  (kwalifikowana nazwa to po prostu `users`, a nie `users@1.0.0`). Jest to
  prawidłowa tożsamość, ale klienci rozwiązują wtedy `'users'` bez
  przypięcia do wersji. Zawsze podawaj jawną wersję.
