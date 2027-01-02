---
sidebar_position: 1
id: "pl/titan/modules-system/defining-modules"
slug: "/pl/docs/titan/modules-system/defining-modules"
title: "Definiowanie modułów"
description: "Jednostka kompozycji w Titan — czym jest moduł, jak się komponuje i jak dobrze go projektować."
locale: "pl"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Definiowanie modułów {#defining-modules}

Moduł jest jednostką kompozycji w Titan. Jest to klasa z dekoratorem
`@Module`, która deklaruje trzy zbiory:

- **`providers`** — co ten moduł *wnosi* do kontenera.
- **`imports`** — od czego ten moduł *zależy* z innych modułów.
- **`exports`** — co ten moduł *udostępnia* modułom importującym.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

To cała struktura większości modułów.

## Zasada widoczności {#the-visibility-rule}

Provider jest widoczny dla:

1. **Innych providerów w tym samym module** — zawsze.
2. **Providerów w modułach importujących ten moduł** — tylko wtedy, gdy
   provider znajduje się na liście `exports`.

Provider umieszczony w `providers`, ale nie w `exports`, jest **prywatny dla modułu**.
Może być wstrzykiwany przez serwisy w tym module, ale inny moduł,
który go importuje, nie będzie go widział.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

To ta sama zasada enkapsulacji, którą dają moduły w każdym systemie
modularnym. Warto z niej korzystać. Moduł, który eksportuje wszystko,
jest trudniejszy do refaktoryzacji niż moduł eksportujący wyłącznie
swój publiczny interfejs.

## Zasada kompozycji {#the-composition-rule}

`imports` jest przechodnie w jednym kierunku: jeśli `A` importuje `B`,
to `A` może korzystać z eksportów `B`. **Nie** jest jednak przechodnie
dalej — jeśli `A` importuje `B`, a `B` importuje `C`, to `A` nie widzi
automatycznie eksportów `C`, chyba że `B` je reeksportuje.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Reeksportuj wtedy, gdy chcesz *włączyć* zależność do swojego publicznego
kontraktu. W przeciwnym razie moduły importujące powinny bezpośrednio
importować to, czego potrzebują.

## Pełny przykład {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Przeczytaj strukturę od góry do dołu:

- `UsersRepository` jest prywatne dla modułu. Zawiera wstrzyknięty
  `ConfigService` (widoczny dzięki zaimportowaniu `ConfigModule`).
- `UsersService` jest eksportowane. Zależy od `UsersRepository` (z tego
  samego modułu) oraz `LoggerService` (zaimportowanego).
- `UsersModule` eksportuje `UsersService`, dzięki czemu inne moduły
  importujące `UsersModule` mogą je wstrzykiwać.

## Moduł główny {#the-root-module}

Jeden moduł jest szczególny: ten, który przekazujesz do `Application.create`.
Jest to moduł **główny** (root). Przechodnie `imports` modułu głównego
tworzą cały kontener.

Moduł główny zazwyczaj nie ma własnych providerów — jedynie komponuje
pozostałe moduły:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

To silna konwencja. Oznacza, że moduł główny stanowi „manifest” Twojej
aplikacji — otwierasz `AppModule` i od razu widzisz, z czego aplikacja
jest zbudowana.

## Moduły statyczne a dynamiczne {#static-vs-dynamic-modules}

Powyższy przykład to **moduł statyczny** — ma ustaloną strukturę
zadeklarowaną w momencie definiowania klasy. Większość modułów w Twoim
kodzie będzie statyczna.

**Moduł dynamiczny** jest tworzony przez statyczną metodę `forRoot()` /
`forFeature()`, która zwraca obiekt `DynamicModule`. Moduły dynamiczne
przyjmują konfigurację:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Szczegóły znajdziesz w sekcji [Moduły dynamiczne](./dynamic-modules.md).

## Tożsamość modułu {#module-identity}

Moduły są identyfikowane przez **referencję do klasy**, a nie po nazwie.
Dwukrotne zaimportowanie tej samej klasy modułu nie wywołuje żadnego
efektu (no-op) — framework automatycznie wykonuje deduplikację.
Zaimportowanie dwóch *różnych* klas, które eksportują tę samą klasę
providera, powoduje konflikt — kontener rzuci czytelny błąd na etapie
rejestracji.

Oznacza to, że w jednej aplikacji nie możesz mieć dwóch modułów
`UsersModule`. Jeśli chcesz skomponować dwa niepowiązane serwisy, które
zarządzają „użytkownikami”, nadaj modułom różne nazwy.

## Dobre praktyki projektowania {#designing-well}

Kilka praktycznych zasad, które procentują wraz ze wzrostem bazy kodu:

### Jeden moduł na ograniczony kontekst (bounded context) {#one-module-per-bounded-context}

Grupuj serwisy według pojęcia domenowego, które obsługują, a nie według
warstwy technicznej. `UsersModule` zawiera `UsersService`, `UsersRepository`
i `UsersValidator`. **Nie** zawiera natomiast `EmailService`, nawet jeśli
moduł użytkowników wysyła e-maile powitalne — to trafia do `NotificationsModule`,
który jest importowany przez `UsersModule`.

Moduł, który rozrasta się powyżej 5–10 providerów, to zazwyczaj dwa moduły
udające jeden. Podziel go.

### Utrzymuj minimalny zbiór `exports` {#keep-exports-minimal}

Jeśli provider nie musi być widoczny poza modułem, nie eksportuj go.
Mniejsza powierzchnia eksportów ułatwia refaktoryzację.

### Unikaj cyklicznych importów {#avoid-circular-imports}

Jeśli `A` importuje `B`, a `B` importuje `A`, oba moduły wymagają
restrukturyzacji. Framework wykryje to podczas uruchamiania i rzuci błąd
z czytelną ścieżką cyklu. Typowe rozwiązania:

- Wydziel trzeci moduł, od którego zależą zarówno `A`, jak i `B`.
- Użyj wspólnego interfejsu w osobnym module, który oba moduły implementują.

Zobacz [Zależności cykliczne](../di/circular-dependencies.md).

### Grupuj powiązane moduły infrastrukturalne za pomocą `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })` jest lepszym
rozwiązaniem niż wymaganie od każdego wywołującego samodzielnego łączenia
`JwtSigner` i `JwtVerifier`. Udostępnij wysokopoziomowy punkt wejścia,
który komponuje niskopoziomowe providery.
