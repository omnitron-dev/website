---
sidebar_position: 1
id: "pl/titan/netron/services"
slug: "/pl/docs/titan/netron/services"
title: "Serwisy"
description: "@Service, @Public, deskryptory serwisów oraz peery."
locale: "pl"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# Serwisy {#services}

Serwis Netron to klasa TypeScript, którą framework wiąże z nazwanym, wersjonowanym identyfikatorem w komunikacji sieciowej.

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

Identyfikatorem jest `name@semver`. Razem tworzą one *publiczną tożsamość* serwisu — wartość, którą klienci przekazują do `queryInterface`.

Wersja jest częścią tożsamości, a nie szczegółem implementacyjnym. `users@1.0.0` oraz `users@2.0.0` to **odrębne serwisy**, które mogą współistnieć w tej samej aplikacji, udostępniać różne sygnatury metod i być wywoływane przez klientów przypiętych do jednej lub drugiej wersji.

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

Jest to kanoniczny sposób wersjonowania API. Klienci przypinają się do wersji, dla której zostali napisani; serwery mogą uruchamiać wiele wersji równolegle, dopóki klienci nie przejdą na nowszą wersję.

## `@Public()` — jawne udostępnianie {#public--opt-in-exposure}

Domyślnie metody są prywatne dla procesu. `@Public()` oznacza metodę jako dostępną do wywołania przez RPC.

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

Jest to *celowy* punkt tarcia. Wiele frameworków automatycznie udostępnia każdą publiczną metodę; Netron tego nie robi. Powód: metody, które wyglądają poprawnie wewnątrz procesu, mogą być niebezpieczne po udostępnieniu na zewnątrz (operacje wyłącznie wewnętrzne, metody pomocnicze omijające walidację, przestarzałe ścieżki). `@Public()` wymaga podjęcia jawnej decyzji dla każdej metody.

## Deskryptory serwisów {#service-descriptors}

Gdy rejestrujesz klasę `@Service`, Netron wyodrębnia *metadane serwisu* — rekord zbudowany na podstawie typów projektowych `reflect-metadata`:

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

(Refleksja rejestruje *nazwy typów* w czasie wykonania, a nie pełne schematy — np. `Promise`, `String`, `Object`. Argumenty typów generycznych są wymazywane.)

To właśnie względem tych metadanych działa `queryInterface<T>()`. Parametr generyczny `<T>` to Twój interfejs TypeScript dostarczany po stronie klienta; przez sieć przesyłane są powyższe metadane.

Metadane deskryptora są zapisywane na klasie przez dekorator `@Service` (za pomocą `reflect-metadata`) i odczytywane ponownie podczas udostępniania serwisu. Lokalny peer jest dostępny przez uruchomioną instancję `Netron`:

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### Współdzielone typowane kontrakty — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

Zamiast powtarzać ciągi znaków z nazwami oraz typy generyczne po stronie klienta na obu końcach komunikacji, zdefiniuj jeden współdzielony `ServiceDescriptor` w pakiecie kontraktowym za pomocą `@omnitron-dev/netron-protocol` i przekaż go do `@Service(...)` na serwerze oraz `client.service(...)` / `client.invoke(...)` w klientach przeglądarkowych i Reactowych:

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

Wewnątrz dowolnego handlera `@Public()` wywołaj `getCurrentInvocationContext()` z `@omnitron-dev/titan/netron`, aby odczytać aktywne pola `serviceName`, `methodName`, `requestId`, `peerId`, `transport` oraz zweryfikowany kontekst `auth` bez wymyślania dekoratorów parametrów.

Konsola Omnitron udostępnia te same metadane za pośrednictwem serwisu operatora.

## Wybór wersji serwisu {#selecting-a-service-version}

Transporty HTTP oraz trwałe transporty Netron rozwiązują nazwy identycznie. Dokładna publikacja bez wersji, taka jak `orders`, ma pierwszeństwo przed `orders@2.0.0`, gdy wywołujący żąda `orders`. Jeśli nie istnieje publikacja bez wersji, niekwalifikowane żądanie wybiera najwyższą prawidłową wersję semantyczną. Jawne żądanie `orders@1.0.0` wymaga dokładnie tej publikacji; nigdy nie cofa się do innej wersji. Kolejność rejestracji nie wpływa na tę decyzję. Usunięcie jednej publikacji pozostawia pozostałe wersje dostępne. Używaj jawnych wersji, gdy aplikacja polega na konkretnym kontrakcie sieciowym.

## Peery {#peers}

Model uruchomieniowy Netron ma dwa typy peerów:

- **`LocalPeer`** — reprezentuje bieżący proces. Posiada zestaw zarejestrowanych serwisów. Jeden na obiekt `Application`.
- **`RemotePeer`** — proxy do innego procesu. Wywołania na proxy są serializowane jako pakiety RPC.

Obiekt `LocalPeer` aplikacji jest dostępny przez `app.netron?.getLocalPeer()`. Rzadko wchodzisz z nim w bezpośrednią interakcję — framework automatycznie spina serwisy w jego imieniu.

`RemotePeer` to widok po stronie klienta. `netron.connect(address)` zwraca taki obiekt; typowane proxy uzyskujesz poprzez jego metodę `queryInterface<T>('name@version')`.

## Wywołania lokalne a zdalne — ten sam kod {#local-vs-remote-calls--the-same-code}

Serwis w tym samym procesie można wywoływać jak zwykłą metodę — bez udziału RPC:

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

Oznacza to, że **piszesz serwisy w ten sam sposób niezależnie od tego, skąd są wywoływane**. Optymalizacja wywołań lokalnych względem sieciowych jest niewidoczna.

## Wiele serwisów w jednej klasie? Nie. {#multiple-services-per-class-no}

Jedna klasa = jeden serwis = jeden identyfikator. Jeśli klasa zawiera metody należące do różnych serwisów, podziel ją na dwie klasy.

Jest to zamierzone. Wrzucanie niepowiązanych metod do jednego serwisu zmniejsza spójność kontraktu sieciowego i komplikuje wersjonowanie.

## Dekoratory na poziomie serwisu {#service-level-decorators}

Oprócz dekoratorów na poziomie metod możesz zastosować `@Auth` na poziomie **klasy** — obejmuje on wtedy każdą metodę `@Public` w tej klasie:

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

Dekorator `@Auth` na poziomie metody **nadpisuje** konfigurację z poziomu klasy dla tej konkretnej metody (użyj flag `inherit` / `override` w `AuthConfig`, aby uzyskać dokładniejszą kontrolę). Aby zezwolić na dostęp anonimowy dla jednej metody, zadeklaruj `@Auth({ allowAnonymous: true })`.

> `@Auth` jest jedynym dekoratorem, który łączy się w ten sposób na poziomie klasy. `@RateLimit`, `@Cache` oraz pozostałe opcje `@Public` działają wyłącznie na poziomie metod.

## Antywzorce {#anti-patterns}

- **Mutowalny stan serwisu.** Serwisy singletonowe są współdzielone między wywołaniami. Stan przechowywany w `this` jest stanem współdzielonym, ze wszystkimi wynikającymi z tego zagrożeniami współbieżności. Ogranicz stan instancji serwisu do referencji (baza danych, pamięć podręczna, konfiguracja); stan na potrzeby pojedynczego wywołania należy trzymać w zmiennych lokalnych metody lub w kontekście o zasięgu `Request`.
- **Dekorowanie metod prywatnych za pomocą `@Public`.** Metody prywatne nie są przeznaczone do wywoływania z zewnątrz. Jeśli potrzebujesz metody publicznej, zmień jej nazwę i uczyń ją częścią kontraktu.
- **Mieszanie tożsamości serwisów w jednej klasie.** "UsersService" i "AdminService" powinny być dwiema osobnymi klasami, nawet jeśli współdzielą funkcje pomocnicze. Kontrakt sieciowy jest definiowany na poziomie klasy.
- **Pomijanie wersji.** `@Service('users')` pozostawia wersję **pustą** (kwalifikowana nazwa to po prostu `users`, a nie `users@1.0.0`). Jest to poprawna tożsamość, ale klienci rozwiązują wtedy `'users'` bez przypięcia do wersji. Zawsze podawaj jawną wersję.
