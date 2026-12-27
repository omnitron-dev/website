---
sidebar_position: 1
id: "pl/titan/modules-system/defining-modules"
slug: "/pl/docs/titan/modules-system/defining-modules"
title: "Definiowanie modułów"
description: "Jednostka kompozycji w Titan — czym jest moduł, jak się komponuje i jak go dobrze projektować."
locale: "pl"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# Definiowanie modułów {#defining-modules}

Moduł jest jednostką kompozycji w Titan. Jest to klasa z dekoratorem `@Module`, która deklaruje trzy zbiory:

- **`providers`** — co ten moduł *wnosi* do kontenera.
- **`imports`** — od czego ten moduł *zależy* z innych modułów.
- **`exports`** — co ten moduł *udostępnia* modułom go importującym.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

To cała powierzchnia dla większości modułów.

## Zasada widoczności {#the-visibility-rule}

Provider jest widoczny dla:

1. **Innych providerów w tym samym module** — zawsze.
2. **Providerów w modułach, które importują ten moduł** — tylko jeśli
   provider jest wymieniony w `exports`.

Provider umieszczony w `providers`, ale nie w `exports`, jest **prywatny dla modułu**.
Może być wstrzykiwany przez serwisy w tym module, ale inny moduł,
który go importuje, nie może go zobaczyć.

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

To ta sama zasada hermetyzacji, którą zapewniają moduły w każdym systemie
modularnym. Korzystaj z niej. Moduł, który eksportuje wszystko, jest trudniejszy
w refaktoryzacji niż moduł eksportujący wyłącznie swoją powierzchnię publiczną.

## Zasada kompozycji {#the-composition-rule}

`imports` jest przechodnie w jednym kierunku: jeśli `A` importuje `B`, to `A`
może korzystać z eksportów `B`. **Nie** jest przechodnie dalej — jeśli `A`
importuje `B`, a `B` importuje `C`, to `A` nie widzi automatycznie
eksportów `C`, chyba że `B` je reeksportuje.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Reeksportuj, gdy chcesz *dołączyć* zależność do swojego publicznego
kontraktu. W przeciwnym razie moduły importujące powinny bezpośrednio importować to, czego potrzebują.

## Kompletny przykład {#a-complete-example}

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
    this.logger.info('findById', { id });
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

Przeczytaj tę strukturę od góry do dołu:

- `UsersRepository` jest prywatny dla modułu. Zawiera wstrzyknięty
  `ConfigService` (widoczny, ponieważ zaimportowaliśmy `ConfigModule`).
- `UsersService` jest eksportowany. Zależy od `UsersRepository` (ten sam
  moduł) i `LoggerService` (zaimportowany).
- `UsersModule` eksportuje `UsersService`, aby inne moduły importujące
  `UsersModule` mogły go wstrzykiwać.

## Moduł główny {#the-root-module}

Jeden moduł jest szczególny: ten, który przekazujesz do `Application.create`. Jest to
**korzeń** (*root*). Przechodnie `imports` modułu głównego tworzą cały
kontener.

Moduł główny zazwyczaj nie ma własnych providerów — jedynie komponuje
pozostałe:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

To silna konwencja. Oznacza, że moduł główny stanowi
„manifest” Twojej aplikacji — otwierasz `AppModule` i od razu widzisz,
z czego składa się aplikacja.

## Moduły statyczne a dynamiczne {#static-vs-dynamic-modules}

Powyższy przykład to **moduł statyczny** — ma stałą strukturę
zadeklarowaną w momencie definiowania klasy. Większość modułów w Twojej bazie kodu
będzie statyczna.

**Moduł dynamiczny** jest tworzony przez statyczną metodę `forRoot()` /
`forFeature()`, która zwraca `DynamicModule`. Moduły dynamiczne
przyjmują konfigurację:

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

Szczegóły znajdziesz w [Modułach dynamicznych](./dynamic-modules.md).

## Tożsamość modułu {#module-identity}

Moduły są identyfikowane przez **referencję klasy**, a nie po nazwie. Dwukrotne
zaimportowanie tej samej klasy modułu jest operacją bez efektu (no-op); framework wykonuje deduplikację.
Zaimportowanie dwóch *różnych* klas, które obie eksportują tę samą klasę
providera, powoduje konflikt — kontener rzuci w czasie rejestracji
wyraźnym błędem.

Oznacza to, że nie możesz mieć dwóch modułów `UsersModule` w tej samej
aplikacji. Jeśli chcesz skomponować dwa niepowiązane serwisy, które oba
zarządzają „użytkownikami”, nadaj modułom różne nazwy.

## Dobre projektowanie {#designing-well}

Kilka praktycznych zasad, które procentują w miarę rozrastania się bazy kodu:

### Jeden moduł na kontekst ograniczony {#one-module-per-bounded-context}

Grupuj serwisy według koncepcji domenowej, którą obsługują, a nie według warstwy
technicznej. `UsersModule` zawiera `UsersService`, `UsersRepository` i
`UsersValidator`. **Nie** zawiera `EmailService`, nawet jeśli
moduł użytkowników wysyła e-maile powitalne — to trafia do `NotificationsModule`,
który `UsersModule` importuje.

Moduł, który rozrasta się powyżej 5–10 providerów, to zazwyczaj dwa moduły
udające jeden. Podziel go.

### Utrzymuj `exports` możliwie najmniejsze {#keep-exports-minimal}

Jeśli provider nie musi być widoczny poza modułem, nie
eksportuj go. Mniejsza powierzchnia eksportów ułatwia refaktoryzację.

### Unikaj cyklicznych importów {#avoid-circular-imports}

Jeśli `A` importuje `B`, a `B` importuje `A`, oba moduły wymagają
restrukturyzacji. Framework wykryje to podczas uruchamiania i rzuci błędem z
czytelną ścieżką cyklu. Typowe rozwiązania:

- Wydziel trzeci moduł, od którego zależą zarówno `A`, jak i `B`.
- Użyj współdzielonego interfejsu w osobnym module, który oba moduły implementują.

Zobacz [Zależności cykliczne](../di/circular-dependencies.md).

### Pakuj powiązane moduły infrastrukturalne przez `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })` jest lepsze niż proszenie każdego
wywołującego o samodzielne łączenie `JwtSigner` i `JwtVerifier`. Zapewnij
wysokopoziomowy punkt wejścia, który komponuje niskopoziomowe providery.
