---
sidebar_position: 6
id: "pl/titan/di/contextual-injection"
slug: "/pl/docs/titan/di/contextual-injection"
title: "Wstrzykiwanie kontekstowe"
description: "Rozwiązywanie różnych dostawców na podstawie kontekstu uruchomieniowego — bieżącego użytkownika, środowiska, flag funkcji, tenanta."
locale: "pl"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "1eb87760ba324f01"
---

# Wstrzykiwanie kontekstowe {#contextual-injection}

Wstrzykiwanie kontekstowe pozwala pojedynczemu tokenowi rozwiązywać się do
**różnych dostawców** w zależności od kontekstu uruchomieniowego — bieżącego
użytkownika, aktywnego tenanta, środowiska lub flagi funkcji. Ta sama
zależność, inna implementacja, wybierana na żądanie lub na zakres.

Cały podsystem znajduje się w
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/titan/src/nexus/context.ts).
Składa się z czterech głównych elementów:

- **`ContextProvider`** — kolekcja par klucz/wartość przechowująca
  wartości kontekstu (`get`/`set`/`has`/…) z dziedziczeniem po łańcuchu
  nadrzędnym.
- **`ContextManager`** — zarządza aktywnym `ContextProvider`
  (izolowanym dla każdego przepływu asynchronicznego za pomocą
  `AsyncLocalStorage`) oraz rejestrem strategii rozwiązywania.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  otrzymując tablicę kandydatów dostawców oraz obiekt `ResolutionContext`,
  wybiera jednego z nich.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  dostawca, którego wartość jest obliczana na podstawie kontekstu
  rozwiązywania.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Kiedy jest potrzebne {#when-you-need-it}

Trzy scenariusze, które sprowadzają się do zasady „ta zależność zależy
od tego, kto pyta”:

1. **Multi-tenancy.** Tenant A korzysta z innego backendu pamięci masowej
   niż tenant B.
2. **Flagi funkcji (feature flags).** Nowi użytkownicy otrzymują nowy
   procesor płatności, a dotychczasowi — starszy (legacy).
3. **Zachowanie zależne od roli.** Administratorzy otrzymują zapytania
   rejestrujące audyt, a zwykli użytkownicy — zwykłe zapytania.

Bez wstrzykiwania kontekstowego w każdym konsumencie trzeba byłoby pisać
`if (tenant === 'X') { useA() } else { useB() }`.
Wstrzykiwanie kontekstowe przenosi tę decyzję do kontenera.

## Jak rozwiązywanie przekazuje kontekst {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Na początku warto podkreślić dwa fakty dotyczące tego przepływu:

1. **Wartości kontekstu znajdują się w `ContextProvider`, a nie w
   `ContextManager`.** `ContextManager.getCurrentContext()` zwraca aktywny
   `ContextProvider`, a metody `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` należą właśnie do *tego* obiektu
   (interfejs `ContextProvider` w `nexus/context.ts`).
2. **Wybór strategii jest wywołaniem jawnym.** Strategia nigdy nie
   uruchamia się „automatycznie” przy zwykłym `container.resolve(token)`.
   Kod dysponujący kilkoma kandydatami dostawców dla danego tokena wywołuje
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   który przechodzi przez zarejestrowane strategie i zwraca jednego
   dostawcę (`ContextManager.selectProvider`). Odczytywane przez niego
   pole `ResolutionContext.metadata` jest budowane przez funkcję
   `createResolutionContext`, która spłaszcza bieżący `ContextProvider`
   do zwykłego obiektu za pomocą `toObject()` (`createResolutionContext`).

Cztery elementy składowe:

- **`ContextProvider`** — kolekcja klucz/wartość przypisana do przepływu.
- **`ContextKey<T>`** — typowany klucz dla pojedynczej danej kontekstowej.
- **`ResolutionStrategy`** — mapuje `(candidate providers, context) →
  one provider`.
- **`ContextAwareProvider`** — dostawca, którego wartość jest obliczana
  na podstawie kontekstu rozwiązywania.

## Wbudowane strategie {#built-in-strategies}

| Strategia               | Co odczytuje                       |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | Identyfikator tenanta z kontekstu  |
| `RoleBasedStrategy`     | Rolę bieżącego użytkownika         |
| `EnvironmentStrategy`   | `context.metadata['environment']` (ustawiane przez `ContextKeys.Environment` — nie odczytuje `process.env.NODE_ENV` automatycznie) |
| `FeatureFlagStrategy`   | Zapytanie o flagę                  |

Strategie te współpracują z `ContextManager`, sterując procesem
rozwiązywania.

## Definiowanie klucza kontekstu {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` to rejestr predefiniowanych kluczy używanych przez
framework (kanoniczny zestaw znajdziesz w kodzie źródłowym).

## Ustawianie kontekstu dla żądania {#setting-context-per-request}

`ContextManager` przechowuje rejestr strategii oraz aktywny kontekst.
Akcesory klucz/wartość —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
znajdują się na obiekcie **`ContextProvider`** zwracanym przez
`getCurrentContext()`, więc middleware obsługujące żądania odwołuje się
do nich przez menedżera, aby ustawić wartości:

`ContextManager` nie jest automatycznie rejestrowany jako dostawca w
kontenerze; należy jawnie zarejestrować jego instancję albo wywołać
`getContextManager()` z pakietu `@omnitron-dev/titan/nexus`.

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Aby powiązać kontekst z jednym przepływem asynchronicznym — tak aby
współbieżne żądania nie widziały nawzajem swoich wartości — owiń funkcję
obsługi żądania w `runWithContext`. Aktywny `ContextProvider` jest
przechowywany w ramce `AsyncLocalStorage`, dzięki czemu każde wywołanie
`getCurrentContext()` wewnątrz wywołania zwrotnego (również po
instrukcjach `await`) widzi tego samego dostawcę
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> `Container` w Nexusie utrzymuje własny `ContextManager` oraz główny
> `ContextProvider`. `container.getContext()` zwraca tego dostawcę, a
> `container.withContext(fn)` uruchamia `fn` wewnątrz ramki kontekstu
> kontenera (`Container.getContext` / `Container.withContext`) — jest to
> wygodne, gdy konfigurujesz kontekst poza warstwą HTTP.

## Od początku do końca: wybór dostawcy sterowany kontekstem {#end-to-end-context-driven-provider-selection}

Oto pełny przepływ, odzwierciedlający test integracyjny w
`test/nexus/context/context.spec.ts`. Wypełniamy kontekst o zakresie
żądania, uruchamiamy w nim funkcję obsługującą, budujemy
`ResolutionContext` i pozwalamy strategiom wybrać odpowiedniego dostawcę
z tablicy kandydatów:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Przebieg działania `ContextManager.selectProvider`:

- `selectProvider` kończy działanie od razu, gdy jest 0 lub 1 kandydat.
- W przeciwnym razie iteruje po strategiach **w kolejności rejestracji**
  (domyślnie `environment`, następnie `feature-flag`, `tenant` i
  `role-based`) i dla każdej wywołuje `applies(token, ctx)`.
- Pierwsza strategia, dla której `applies` zwróci `true`, wykonuje
  `select(providers, ctx)`; jeśli zwróci ona niepustego (truthy)
  dostawcę, wygrywa on wybór. Tutaj `EnvironmentStrategy.applies` zwraca
  prawdę (metadane zawierają `environment`), a jej metoda `select`
  dopasowuje warunek `provider.environment === 'production'`.
- Jeśli żadna strategia nie ma zastosowania (lub żadna nie dokona
  wyboru), następuje powrót do `providers[0]`.

Ponieważ `environment` jest rejestrowane jako pierwsze, ma pierwszeństwo
przed `tenant`, gdy oba warunki mogłyby pasować — o rozstrzygnięciu
decyduje kolejność rejestracji.

## Tworzenie dostawcy świadomego kontekstu {#building-a-context-aware-provider}

`createContextAwareProvider` to funkcja pomocnicza tożsamościowa dla
interfejsu `ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` w `nexus/context.ts`). Zwraca swój argument
bez zmian; jej jedynym zadaniem jest nadanie mu typowanej struktury.
Wywołanie zwrotne `provide` otrzymuje aktywny `ResolutionContext` i
zwraca wartość (lub `Promise` z tą wartością); opcjonalna metoda
`canProvide` pozwala dostawcy zrezygnować z obsługi danego kontekstu:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Cała logika rozgałęzień znajduje się wewnątrz `provide`; odczytuj
potrzebne dane z `context.metadata`, które funkcja
`createResolutionContext` wypełniła z bieżącego `ContextProvider` za
pomocą `toObject()` — dzięki temu klucz ustawiony jako
`ContextKeys.Tenant` (o nazwie `'tenant'`) jest dostępny pod
`context.metadata['tenant']`.

Jest to mechanizm **odrębny** od `ResolutionStrategy`. Dostawca świadomy
kontekstu oblicza *jedną* wartość na podstawie kontekstu; strategie
*wybierają spośród kilku* gotowych dostawców. Użyj dostawcy świadomego
kontekstu, gdy wartość można tanio obliczyć w locie (inline); użyj
strategii (wraz z `selectProvider`), gdy masz kilka konkretnych
implementacji do wyboru.

## Kompozycja z zakresami {#composition-with-scopes}

Dostawcy kontekstowi zwykle działają w zakresie `Request` — kontekst
zmienia się dla każdego żądania, więc rozwiązywanie również powinno.
Dostawca kontekstowy o zakresie `Singleton` rozwiązałby się raz i
zapisał wynik w pamięci podręcznej, co zaprzeczałoby jego celowi.

| Zakres        | Zachowanie przy wstrzykiwaniu kontekstowym                                   |
| ------------- | ---------------------------------------------------------------------------- |
| `Singleton`   | Strategia uruchamia się raz przy pierwszym rozwiązaniu; wynik jest buforowany na stałe |
| `Request`     | Strategia uruchamia się raz na żądanie; wynik jest buforowany na czas żądania |
| `Transient`   | Strategia uruchamia się przy każdym rozwiązaniu                              |

`Request` jest niemal zawsze właściwym wyborem. (Zakłada to podpięcie
`selectProvider`/`provide` do fabryki zarejestrowanej w tym zakresie —
zakres określa, jak często fabryka uruchamia się ponownie, a to właśnie w
fabryce wywoływana jest strategia lub metoda `provide` dostawcy
świadomego kontekstu.)

## Dekorator `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` to dekorator **parametru**, który oznacza parametr
konstruktora (lub metody), aby otrzymał pojedynczą **wartość** kontekstu
identyfikowaną przez jej `ContextKey` — nie wstrzykuje on samego
`ContextManager`:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Pod spodem dekorator zapisuje jedynie metadane: umieszcza klucz w mapie
`context:inject` indeksowanej numerem parametru za pomocą
`Reflect.defineMetadata('context:inject', …)` (dekorator `InjectContext`).
Ani `container.resolve()`, ani żadna wbudowana warstwa usług Titan nie
odczytuje obecnie metadanych `'context:inject'` automatycznie — wykorzystaj
je we własnej niestandardowej fabryce lub resolverze, albo wywołaj
bezpośrednio `getContextManager().getCurrentContext().get(key)`.

Używaj go oszczędnie. Wciąganie kontekstu do kodu biznesowego zaciera
granicę, którą wstrzykiwanie kontekstowe ma wyznaczać: w idealnym
przypadku usługa otrzymuje właściwą *implementację* i nigdy sama nie
zagląda do kontekstu.

## Niestandardowe strategie {#custom-strategies}

Zaimplementuj `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— i zarejestruj ją za pomocą `contextManager.registerStrategy(...)`:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` otrzymuje **tablicę** kandydatów dostawców oraz
`ResolutionContext` i zwraca wybranego dostawcę. `applies` decyduje o
tym, czy strategia w ogóle uruchomi się dla danego tokena i kontekstu.

`registerStrategy` indeksuje strategie według pola `name`, więc
rejestracja strategii o nazwie pokrywającej się z wbudowaną powoduje jej
zastąpienie; użyj nowej nazwy, aby dodać strategię obok domyślnych, lub
wywołaj `unregisterStrategy('environment')`, aby usunąć wbudowaną. Nowo
rejestrowane strategie są dopisywane na końcu, dlatego są sprawdzane *po*
czterech domyślnych — kolejność ma znaczenie, ponieważ wygrywa pierwsza
strategia, dla której `applies` zwróci prawdę i która zwróci dostawcę
(rejestracja strategii oraz `selectProvider`).

## Antywzorce {#anti-patterns}

- **Wstrzykiwanie kontekstowe do statycznych decyzji.** Jeśli wybór
  „który backend pamięci” zapada przy starcie aplikacji, użyj zwykłego
  dostawcy (lub `EnvironmentStrategy` w momencie rejestracji).
  Wstrzykiwanie kontekstowe wiąże się z narzutem w czasie wykonania.
- **Ręczne odczytywanie kontekstu wewnątrz usług.** Celem wstrzykiwania
  kontekstowego jest przeniesienie decyzji do strategii lub dostawcy
  świadomego kontekstu, a nie do logiki biznesowej.
- **Pominięcie ustawienia kontekstu.** Strategia odczytująca `tenant` z
  kontekstu, który nigdy nie został ustawiony, nie ma czego dopasować,
  więc `selectProvider` wraca do `providers[0]`. Upewnij się, że
  middleware ustawiające kontekst wykonuje się (wewnątrz
  `runWithContext`) zanim nastąpi wybór.
- **Strategia z efektami ubocznymi.** Strategie są wywoływane podczas
  rozwiązywania zależności; powinny być czystymi funkcjami kontekstu.
