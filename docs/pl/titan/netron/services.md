---
sidebar_position: 1
id: "pl/titan/netron/services"
slug: "/pl/docs/titan/netron/services"
title: "Usługi"
description: "@Service, @Public, deskryptory usług oraz peery."
locale: "pl"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# Usługi {#services}

Usługa Netron to klasa TypeScript, którą framework wiąże w warstwie
sieciowej z nazwanym, wersjonowanym identyfikatorem.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Identyfikator ma postać `name@semver`. Razem tworzą one *publiczną
tożsamość* usługi — czyli wartość, którą klienci przekazują do
`queryInterface`.

Wersja jest częścią tożsamości, a nie szczegółem implementacyjnym.
`users@1.0.0` oraz `users@2.0.0` to **odrębne usługi**, które mogą
współistnieć w tej samej aplikacji, udostępniać różne sygnatury metod
i być wywoływane przez klientów przypiętych do jednej lub drugiej wersji.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Jest to kanoniczny sposób wersjonowania API. Klienci przypinają się do
wersji, dla której zostali napisani; serwery mogą utrzymywać wiele
wersji równolegle, dopóki klienci nie zmigrują.

## `@Public()` — jawne udostępnianie {#public--opt-in-exposure}

Domyślnie metody są prywatne w obrębie procesu. `@Public()` oznacza
daną metodę jako możliwą do wywołania przez RPC.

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

Jest to *celowy* próg ostrożności. Wiele frameworków automatycznie
udostępnia każdą publiczną metodę; Netron tego nie robi. Powód jest
prosty: metody, które wyglądają bezpiecznie wewnątrz procesu, mogą być
niebezpieczne po wystawieniu na zewnątrz (operacje wyłącznie wewnętrzne,
metody pomocnicze omijające walidację, przestarzałe trasy). `@Public()`
wymaga jawnej decyzji dla każdej metody.

## Deskryptory usług {#service-descriptors}

Gdy rejestrujesz klasę `@Service`, Netron wyodrębnia *metadane usługi*
— rekord zbudowany na podstawie typów projektowych z `reflect-metadata`:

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

(Refleksja zapisuje *nazwy typów* w czasie wykonania, a nie pełne
schematy — np. `Promise`, `String`, `Object`. Argumenty typów
generycznych ulegają wymazaniu.)

Na podstawie tych metadanych działa rozwiązywanie w `queryInterface<T>()`.
Parametr generyczny `<T>` to Twój interfejs TypeScript dostarczany po
stronie klienta; przez sieć przesyłane są powyższe metadane.

Metadane deskryptora są zapisywane na klasie przez dekorator `@Service`
(za pośrednictwem `reflect-metadata`) i odczytywane podczas
udostępniania usługi. Lokalny peer jest dostępny przez działającą
instancję `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Konsola Omnitron udostępnia te same metadane za pośrednictwem usługi
operatora.

## Wybór wersji usługi {#selecting-a-service-version}

Transporty HTTP oraz trwałe transporty Netron rozwiązują nazwy
identycznie. Dokładna publikacja bez wersji, taka jak `orders`, ma
pierwszeństwo przed `orders@2.0.0`, gdy wywołujący żąda `orders`. Jeśli
nie istnieje publikacja bez wersji, niekwalifikowane żądanie wybiera
najwyższą prawidłową wersję semantyczną. Jawne żądanie `orders@1.0.0`
wymaga dokładnie tej publikacji; nigdy nie cofa się do innej wersji.
Kolejność rejestracji nie zmienia tej decyzji. Usunięcie jednej
publikacji pozostawia pozostałe wersje dostępne. Używaj jawnych wersji,
gdy aplikacja polega na konkretnym kontrakcie sieciowym.

## Peery {#peers}

Model uruchomieniowy Netron wyróżnia dwa typy peerów:

- **`LocalPeer`** — reprezentuje bieżący proces. Zarządza zbiorem
  zarejestrowanych usług. Występuje jeden na instancję `Application`.
- **`RemotePeer`** — proxy do innego procesu. Wywołania na proxy są
  serializowane jako pakiety RPC.

Dostęp do `LocalPeer` aplikacji można uzyskać przez
`app.netron?.getLocalPeer()`. Rzadko wchodzi się z nim w bezpośrednią
interakcję — framework automatycznie spina usługi w jego imieniu.

`RemotePeer` to widok po stronie klienta. `netron.connect(address)`
zwraca taki obiekt; typowane proxy uzyskuje się za pomocą jego metody
`queryInterface<T>('name@version')`.

## Wywołania lokalne a zdalne — ten sam kod {#local-vs-remote-calls--the-same-code}

Usługę w tym samym procesie można wywoływać jak zwykłą metodę — bez
udziału RPC:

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

Framework wykrywa, że `users` jest lokalnym dostawcą i kieruje
wywołania bezpośrednio. Bez serializacji, bez transportu, bez
middleware. Ten sam kod uruchomiony spoza procesu przechodzi przez sieć.

Oznacza to, że **piszesz usługi w ten sam sposób niezależnie od tego,
skąd są wywoływane**. Optymalizacja rozróżniająca wywołanie sieciowe
i lokalne jest niewidoczna.

## Wiele usług w jednej klasie? Nie. {#multiple-services-per-class-no}

Jedna klasa = jedna usługa = jeden identyfikator. Jeśli klasa zawiera
metody należące do różnych usług, podziel ją na dwie klasy.

Jest to zamierzone. Wrzucanie niepowiązanych metod do jednej usługi
czyni kontrakt sieciowy mniej spójnym i komplikuje wersjonowanie.

## Dekoratory na poziomie usługi {#service-level-decorators}

Oprócz dekoratorów na poziomie metod możesz zastosować `@Auth` na
poziomie **klasy** — obejmuje on wtedy każdą metodę `@Public` w tej
klasie:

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

Dekorator `@Auth` na poziomie metody **nadpisuje** konfigurację z
poziomu klasy dla tej konkretnej metody (do dokładniejszej kontroli
użyj flag `inherit` / `override` w `AuthConfig`). Aby zezwolić na
dostęp anonimowy dla jednej metody, zadeklaruj
`@Auth({ allowAnonymous: true })`.

> `@Auth` jest jedynym dekoratorem, który łączy się w ten sposób na
> poziomie klasy. `@RateLimit`, `@Cache` oraz pozostałe opcje `@Public`
> działają wyłącznie na poziomie metod.

## Antywzorce {#anti-patterns}

- **Mutowalny stan usługi.** Usługi typu singleton są współdzielone
  między wywołaniami. Stan przechowywany w `this` jest stanem
  współdzielonym wraz ze wszystkimi wynikającymi z tego zagrożeniami
  współbieżności. Ogranicz stan instancji usługi do referencji (baza
  danych, pamięć podręczna, konfiguracja); stan pojedynczego wywołania
  należy trzymać w zmiennych lokalnych metody lub w kontekście o zakresie
  `Request`.
- **Dekorowanie prywatnych metod za pomocą `@Public`.** Metody prywatne
  nie są przeznaczone do wywoływania z zewnątrz. Jeśli potrzebujesz
  metody publicznej, zmień jej nazwę i uczyń ją częścią kontraktu.
- **Mieszanie tożsamości usług w jednej klasie.** „UsersService” i
  „AdminService” powinny stanowić dwie osobne klasy, nawet jeśli
  współdzielą funkcje pomocnicze. Kontrakt sieciowy jest przypisany do
  klasy.
- **Pomijanie wersji.** `@Service('users')` pozostawia wersję **pustą**
  (kwalifikowana nazwa to po prostu `users`, a nie `users@1.0.0`). Jest
  to poprawna tożsamość, ale klienci rozwiązują wtedy `'users'` bez
  przypięcia wersji. Zawsze podawaj jawną wersję.
