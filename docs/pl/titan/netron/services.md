---
sidebar_position: 1
id: "pl/titan/netron/services"
slug: "/pl/docs/titan/netron/services"
title: "Serwisy"
description: "@Service, @Public, deskryptory serwisów i peery."
locale: "pl"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# Serwisy {#services}

Serwis Netron to klasa TypeScript, którą framework wiąże z nazwanym,
wersjonowanym identyfikatorem w komunikacji sieciowej.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Identyfikator ma postać `name@semver`. Razem tworzą *publiczną
tożsamość* serwisu — czyli wartość, którą klienci przekazują do
`queryInterface`.

Wersja jest częścią tożsamości, a nie szczegółem implementacyjnym.
`users@1.0.0` i `users@2.0.0` to **odrębne serwisy**, które mogą
współistnieć w tej samej aplikacji, udostępniać różne sygnatury metod
oraz być wywoływane przez klientów przypiętych do jednej lub drugiej
wersji.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

To kanoniczny sposób wersjonowania API. Klienci przypinają się do
wersji, pod którą zostali napisani; serwery mogą utrzymywać wiele wersji
równolegle, dopóki klienci nie zmigrują.

## `@Public()` — jawne udostępnianie {#public--opt-in-exposure}

Domyślnie metody są prywatne dla bieżącego procesu. Dekorator
`@Public()` oznacza wybraną metodę jako dostępną przez RPC.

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

To *zamierzony* próg ostrożności. Wiele frameworków automatycznie
udostępnia każdą publiczną metodę; Netron tego nie robi. Powód jest
prosty: metody, które są bezpieczne wewnątrz procesu, mogą być groźne po
wystawieniu na zewnątrz (operacje wyłącznie wewnętrzne, metody
pomocnicze omijające walidację, przestarzałe ścieżki). `@Public()`
wymusza podjęcie jawnej decyzji dla każdej metody.

## Deskryptory serwisów {#service-descriptors}

Podczas rejestracji klasy z `@Service` Netron wyodrębnia *metadane
serwisu* — rekord zbudowany na podstawie typów projektowych z
`reflect-metadata`:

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

(Refleksja zapisuje *nazwy typów* z czasu wykonania, a nie pełne
schematy — np. `Promise`, `String`, `Object`. Argumenty typów
generycznych są wymazywane.)

To właśnie względem tych metadanych działa `queryInterface<T>()`.
Parametr generyczny `<T>` to Twój interfejs TypeScript dostarczany po
stronie klienta; przez sieć przesyłane są powyższe metadane.

Metadane deskryptora są zapisywane na klasie przez dekorator `@Service`
(za pośrednictwem `reflect-metadata`) i odczytywane z powrotem przy
udostępnianiu serwisu. Lokalny peer jest dostępny przez działającą
instancję `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Współdzielone typowane kontrakty — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Zamiast powtarzać nazwy znakowe i typy generyczne po obu stronach,
zdefiniuj jeden współdzielony `ServiceDescriptor` w pakiecie kontraktu za
pomocą `@omnitron-dev/netron-protocol` i przekaż go do `@Service(...)`
na serwerze oraz do `client.service(...)` / `client.invoke(...)` w
klientach przeglądarkowych i reactowych:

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

Wewnątrz dowolnego handlera `@Public()` wywołaj
`getCurrentInvocationContext()` z `@omnitron-dev/titan/netron`, aby
sprawdzić aktywne `serviceName`, `methodName`, `requestId`, `peerId`,
`transport` oraz zweryfikowany kontekst `auth`, bez wymyślania
dekoratorów parametrów.

Konsola Omnitron udostępnia te same metadane za pośrednictwem serwisu
operatora.

## Wybór wersji serwisu {#selecting-a-service-version}

Transporty HTTP oraz trwałe transporty Netron rozwiązują nazwy w
identyczny sposób. Dokładna publikacja bez wersji, taka jak `orders`, ma
pierwszeństwo przed `orders@2.0.0`, gdy wywołujący żąda `orders`. Jeśli
nie istnieje publikacja bez wersji, niekwalifikowane żądanie wybiera
najwyższą poprawną wersję semantyczną. Jawne żądanie `orders@1.0.0`
wymaga dokładnie tej publikacji; nigdy nie cofa się do innej wersji.
Kolejność rejestracji nie wpływa na tę decyzję. Usunięcie jednej
publikacji pozostawia pozostałe wersje dostępne. Używaj jawnych wersji,
gdy aplikacja zależy od konkretnego kontraktu sieciowego.

## Peery {#peers}

Model uruchomieniowy Netron ma dwa rodzaje peerów:

- **`LocalPeer`** — reprezentuje bieżący proces. Jest właścicielem
  zestawu zarejestrowanych serwisów. Jeden na `Application`.
- **`RemotePeer`** — proxy do innego procesu. Wywołania na tym proxy
  są serializowane jako pakiety RPC.

Dostęp do `LocalPeer` aplikacji można uzyskać przez
`app.netron?.getLocalPeer()`. Rzadko wchodzisz z nim w bezpośrednią
interakcję — framework podpina serwisy w jego imieniu.

`RemotePeer` to widok po stronie klienta. `netron.connect(address)`
zwraca taki obiekt; typowane proxy uzyskujesz przez jego metodę
`queryInterface<T>('name@version')`.

## Wywołania lokalne a zdalne — ten sam kod {#local-vs-remote-calls--the-same-code}

Serwis działający w tym samym procesie można wywoływać jak zwykłą metodę
— bez udziału RPC:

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

Framework wykrywa, że `users` jest lokalnym dostawcą i kieruje wywołania
bezpośrednio. Bez serializacji, bez transportu, bez middleware. Ten sam
kod wywołany spoza procesu przechodzi przez sieć.

Oznacza to, że **piszesz serwisy w taki sam sposób niezależnie od tego,
skąd są wywoływane**. Optymalizacja rozróżniająca wywołania sieciowe i
lokalne jest niewidoczna.

## Wiele serwisów w jednej klasie? Nie. {#multiple-services-per-class-no}

Jedna klasa = jeden serwis = jeden identyfikator. Jeśli klasa ma metody
należące do różnych serwisów, podziel ją na dwie klasy.

To celowe rozwiązanie. Wrzucanie niepowiązanych metod do jednego serwisu
obniża spójność kontraktu sieciowego i komplikuje wersjonowanie.

## Autoryzacja na poziomie serwisu a na poziomie metody {#service-level-decorators}

`@Auth(...)` jest w wersji `v0.4.43` **dekoratorem wyłącznie na poziomie
metody** — nie kompiluje się na deklaracji klasy, a mechanizm
autoryzacji metod w Netron nigdy nie odczytuje metadanych `@Auth` z
poziomu klasy (ani `AuthConfig.inherit` / `override`). Deklaruj
`@Auth(...)` (lub `@Public({ auth: ... })`) na każdej udostępnionej
metodzie `@Public()`:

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

Aby zastosować domyślne reguły dla całego serwisu obejmujące każdą
metodę (z opcjonalnymi nadpisaniami dla poszczególnych metod przez
`methodACL.__override`), zarejestruj listę ACL serwisu w
`AuthorizationManager` i włącz `authDefaultDeny: true`, dzięki czemu
każda metoda pozbawiona jawnej polityki lub ACL zostanie domyślnie
odrzucona (fail-closed). Zobacz
[Uwierzytelnianie](./authentication.md#class-level-vs-method-level).

> `@RateLimit`, `@Cache` oraz opcje `@Public` również działają wyłącznie
> na poziomie metody (zauważ też, że `@RateLimit` / `@Cache` z
> `@omnitron-dev/titan/decorators` zapisują jedynie metadane — zobacz
> [Middleware RPC](./middleware.md#per-method-policy-via-decorators)).

## Antywzorce {#anti-patterns}

- **Mutowalny stan serwisu.** Serwisy singletonowe są współdzielone
  między wywołaniami. Stan przechowywany w `this` jest stanem
  współdzielonym, ze wszystkimi wynikającymi z tego zagrożeniami
  współbieżności. Ogranicz stan instancji serwisu do referencji (baza
  danych, pamięć podręczna, konfiguracja); stan pojedynczego wywołania
  należy do lokalnych zmiennych metody lub kontekstu o zakresie
  `Request`.
- **Oznaczanie prywatnych metod dekoratorem `@Public`.** Metody
  prywatne nie są przeznaczone do wywoływania z zewnątrz. Jeśli
  potrzebujesz metody publicznej, zmień jej nazwę i uczyń ją częścią
  kontraktu.
- **Mieszanie tożsamości serwisów w jednej klasie.** „UsersService” i
  „AdminService” powinny być dwiema osobnymi klasami, nawet jeśli
  współdzielą funkcje pomocnicze. Kontrakt sieciowy jest definiowany na
  poziomie pojedynczej klasy.
- **Pomijanie wersji.** `@Service('users')` pozostawia wersję **pustą**
  (kwalifikowana nazwa to po prostu `users`, a nie `users@1.0.0`). Jest
  to poprawna tożsamość, ale klienci rozwiązują wtedy `'users'` bez
  przypięcia do konkretnej wersji. Zawsze podawaj jawną wersję.
