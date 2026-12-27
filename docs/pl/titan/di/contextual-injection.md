---
sidebar_position: 6
id: "pl/titan/di/contextual-injection"
slug: "/pl/docs/titan/di/contextual-injection"
title: "Wstrzykiwanie kontekstowe"
description: "Rozwiązywanie różnych dostawców na podstawie kontekstu uruchomieniowego — bieżącego użytkownika, środowiska, flag funkcji czy tenanta."
locale: "pl"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "32a1087d8b426eee"
---

# Wstrzykiwanie kontekstowe {#contextual-injection}

Wstrzykiwanie kontekstowe pozwala rozwiązywać pojedynczy token do **różnych
dostawców** w zależności od kontekstu uruchomieniowego — bieżącego użytkownika,
aktywnego tenanta, środowiska lub flagi funkcji. Ta sama zależność,
inna implementacja, wybierana na poziomie żądania lub zakresu.

Cały podsystem znajduje się w pliku
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/titan/src/nexus/context.ts).
Składa się z czterech ruchomych części:

- **`ContextProvider`** — kontener par klucz/wartość dla wartości kontekstu
  (`get`/`set`/`has`/…), z dziedziczeniem przez łańcuch nadrzędny.
- **`ContextManager`** — zarządza aktywnym obiektem `ContextProvider`
  (izolowanym per przepływ asynchroniczny poprzez `AsyncLocalStorage`) oraz rejestrem
  strategii rozwiązywania.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  mając tablicę kandydujących dostawców oraz `ResolutionContext`,
  wybiera jednego z nich.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  dostawca, którego wartość jest obliczana na podstawie kontekstu rozwiązywania.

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

## Kiedy jest to potrzebne {#when-you-need-it}

Trzy scenariusze, które sprowadzają się do zasady „ta zależność zależy od tego, kto
pyta”:

1. **Multi-tenancy.** Tenant A korzysta z innego backendu pamięci masowej
   niż tenant B.
2. **Flagi funkcji.** Nowi użytkownicy otrzymują nowy procesor płatności;
   starzy korzystają ze starszej wersji.
3. **Zachowanie zależne od roli.** Administratorzy widzą zapytania z audytem; zwykli
   użytkownicy widzą standardowe zapytania.

Bez wstrzykiwania kontekstowego trzeba by pisać
`if (tenant === 'X') { useA() } else { useB() }` w każdym konsumencie.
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

Dwa fakty dotyczące tego przepływu warto ustalić na samym początku:

1. **Wartości kontekstu żyją w `ContextProvider`, a nie w
   `ContextManager`.** `ContextManager.getCurrentContext()` zwraca
   aktywny obiekt `ContextProvider`, a metody `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` znajdują się właśnie na *tym* obiekcie
   (interfejs `ContextProvider` w `nexus/context.ts`).
2. **Wybór strategii to jawne wywołanie.** Strategia nigdy nie uruchamia się
   „automatycznie” przy zwykłym `container.resolve(token)`. Kod, który
   dysponuje kilkoma kandydującymi dostawcami dla danego tokena, wywołuje
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   co przechodzi przez zarejestrowane strategie i zwraca jednego dostawcę
   (`ContextManager.selectProvider`). Odczytywany przez nią obiekt `ResolutionContext.metadata` jest
   budowany przez funkcję `createResolutionContext`, która spłaszcza bieżący
   `ContextProvider` do zwykłego obiektu za pomocą `toObject()`
   (`createResolutionContext`).

Cztery elementy składowe:

- **`ContextProvider`** — kontener klucz/wartość przypisany do danego przepływu.
- **`ContextKey<T>`** — typowany klucz dla pojedynczego elementu kontekstu.
- **`ResolutionStrategy`** — mapuje `(kandydujący dostawcy, kontekst) →
  jeden dostawca`.
- **`ContextAwareProvider`** — dostawca, którego wartość jest obliczana na
  podstawie kontekstu rozwiązywania.

## Wbudowane strategie {#built-in-strategies}

| Strategia               | Co odczytuje                                  |
| ----------------------- | --------------------------------------------- |
| `TenantStrategy`        | Identyfikator tenanta z kontekstu             |
| `RoleBasedStrategy`     | Rolę bieżącego użytkownika                    |
| `EnvironmentStrategy`   | NODE_ENV / środowisko sterowane konfiguracją  |
| `FeatureFlagStrategy`   | Zapytanie o flagę                             |

Komponują się one z `ContextManager`, aby sterować rozwiązywaniem zależności.

## Definiowanie klucza kontekstu {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` to rejestr predefiniowanych kluczy używanych przez framework
(kanoniczny zestaw znajduje się w kodzie źródłowym).

## Ustawianie kontekstu dla żądania {#setting-context-per-request}

`ContextManager` zarządza rejestrem strategii oraz aktywnym
kontekstem. Akcesory klucz/wartość —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
znajdują się na obiekcie **`ContextProvider`** zwracanym przez `getCurrentContext()`,
więc middleware żądań sięga przez menedżera, aby ustawiać wartości:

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

Aby powiązać kontekst z jednym przepływem asynchronicznym — tak aby współbieżne żądania nie
widziały swoich wzajemnych wartości — owiń obsługę żądania w
`runWithContext`. Aktywny `ContextProvider` jest przechowywany w ramce
`AsyncLocalStorage`, dzięki czemu każde wywołanie `getCurrentContext()` wewnątrz
wywołania zwrotnego (także pomiędzy `await`) widzi tego samego dostawcę
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> `Container` z Nexus utrzymuje własny `ContextManager` oraz główny
> `ContextProvider`. `container.getContext()` zwraca tego dostawcę, a
> `container.withContext(fn)` wykonuje `fn` wewnątrz ramki kontekstu
> kontenera (`Container.getContext` / `Container.withContext`) — co jest wygodne podczas konfigurowania
> kontekstu poza warstwą HTTP.

## Kompleksowy przykład: wybór dostawcy sterowany kontekstem {#end-to-end-context-driven-provider-selection}

Oto pełna pętla odzwierciedlająca test integracyjny w
`test/nexus/context/context.spec.ts`. Wypełniamy kontekst o zakresie
żądania, uruchamiamy w nim handler, budujemy `ResolutionContext` i pozwalamy
strategiom wybrać właściwego dostawcę z tablicy kandydatów:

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

Przebieg `ContextManager.selectProvider`:

- `selectProvider` kończy działanie natychmiast, gdy jest 0 lub 1 kandydat.
- W przeciwnym razie iteruje po strategiach **w kolejności rejestracji**
  (domyślnie `environment`, potem `feature-flag`, następnie `tenant`, a na końcu
  `role-based`) i wywołuje na każdej `applies(token, ctx)`.
- Pierwsza strategia, dla której `applies` zwróci `true`, uruchamia
  `select(providers, ctx)`; jeśli zwróci ono prawdziwego (truthy) dostawcę, ten
  wygrywa. Tutaj `EnvironmentStrategy.applies` zwraca `true` (metadane zawierają
  `environment`), a jej `select` dopasowuje `provider.environment ===
  'production'`.
- Jeśli żadna strategia nie ma zastosowania (lub żadna nie dokona wyboru), następuje powrót do
  `providers[0]`.

Ponieważ `environment` jest rejestrowane jako pierwsze, ma pierwszeństwo przed
`tenant`, gdy obie mogą pasować — kolejność rejestracji rozstrzyga remisy.

## Tworzenie dostawcy świadomego kontekstu {#building-a-context-aware-provider}

`createContextAwareProvider` to funkcja pomocnicza tożsamościowa dla
interfejsu `ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` w `nexus/context.ts`). Zwraca swój argument bez zmian; jej jedynym zadaniem
jest dostarczenie odpowiedniego kształtu typów. Wywołanie zwrotne `provide` otrzymuje
aktywny `ResolutionContext` i zwraca wartość (lub jej Promise);
opcjonalne `canProvide` pozwala dostawcy zrezygnować z obsługi danego kontekstu:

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

Całe rozgałęzienie znajduje się wewnątrz `provide`; odczytuj wszystko, czego potrzebujesz, z
`context.metadata`, które `createResolutionContext` wypełniło z
bieżącego `ContextProvider` poprzez `toObject()` — więc klucz ustawiony jako
`ContextKeys.Tenant` (nazwa `'tenant'`) można odczytać pod
`context.metadata['tenant']`.

Jest to mechanizm **oddzielny** od `ResolutionStrategy`.
Dostawca świadomy kontekstu oblicza *jedną* wartość na podstawie kontekstu;
strategie *wybierają spośród kilku* gotowych dostawców. Użyj
dostawcy świadomego kontekstu, gdy wartość można tanio obliczyć bezpośrednio; użyj
strategii (+ `selectProvider`), gdy masz kilka konkretnych
implementacji do wyboru.

## Kompozycja z zakresami {#composition-with-scopes}

Dostawcy kontekstowi zazwyczaj działają w zakresie `Request` — kontekst
zmienia się wraz z żądaniem, więc rozwiązywanie również powinno. Dostawca
kontekstowy w zakresie `Singleton` rozwiązałby się raz i zapisał wynik w pamięci podręcznej,
niwecząc cały cel.

| Zakres        | Zachowanie przy wstrzykiwaniu kontekstowym                                         |
| ------------- | ---------------------------------------------------------------------------------- |
| `Singleton`   | Strategia uruchamia się raz przy pierwszym rozwiązaniu; wynik cache'owany na zawsze |
| `Request`     | Strategia uruchamia się raz na żądanie; wynik cache'owany na czas żądania           |
| `Transient`   | Strategia uruchamia się przy każdym rozwiązaniu                                    |

`Request` jest niemal zawsze właściwym wyborem. (Zakłada to, że podpięto
`selectProvider`/`provide` do fabryki zarejestrowanej w tym
zakresie — zakres decyduje o tym, jak często ta fabryka uruchamia się ponownie, a
fabryka jest miejscem wywołania strategii lub metody `provide` świadomej kontekstu.)

## Dekorator `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` to dekorator **parametru**, który oznacza
parametr konstruktora (lub metody) do otrzymania pojedynczej **wartości**
kontekstu, identyfikowanej przez jej `ContextKey` — nie wstrzykuje on samego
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

Pod spodem dekorator jedynie zapisuje metadane: umieszcza klucz
w mapie `context:inject` indeksowanej numerem parametru, za pomocą
`Reflect.defineMetadata('context:inject', …)` (dekorator `InjectContext`).
Integrujące środowisko uruchomieniowe odczytuje te metadane i dostarcza
`getCurrentContext().get(key)` dla oznaczonego parametru. (Zwykłe
`container.resolve()` samo w sobie nie interpretuje `context:inject` —
jest to konsumowane przez warstwę usług, która buduje instancję.)

Używaj go oszczędnie. Wciąganie kontekstu do kodu biznesowego zaciera granicę,
którą wstrzykiwanie kontekstowe ma wyznaczać: idealnie usługa
otrzymuje właściwą *implementację* i nigdy sama nie zagląda do kontekstu.

## Własne strategie {#custom-strategies}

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

`select` otrzymuje **tablicę** kandydujących dostawców oraz
`ResolutionContext` i zwraca wybranego dostawcę. `applies` decyduje o tym,
czy strategia w ogóle uruchomi się dla danego tokena/kontekstu.

`registerStrategy` indeksuje strategie po `name`, więc zarejestrowanie
strategii o nazwie pasującej do jednej z wbudowanych zastępuje ją; użyj nowej
nazwy, aby dodać ją obok domyślnych, lub `unregisterStrategy('environment')`,
aby usunąć wbudowaną. Nowo rejestrowane strategie są dopisywane na końcu, więc są
konsultowane *po* czterech domyślnych — kolejność ma znaczenie, ponieważ
pierwsza strategia, która zarówno spełnia `applies`, jak i zwraca dostawcę, wygrywa
(rejestracja strategii i `selectProvider`).

## Antywzorce {#anti-patterns}

- **Wstrzykiwanie kontekstowe dla decyzji statycznych.** Jeśli wybór „który storage”
  zapada przy starcie aplikacji, użyj zwykłego dostawcy (lub
  `EnvironmentStrategy` w momencie rejestracji). Rozwiązanie kontekstowe dodaje
  koszt w czasie wykonania.
- **Ręczne odczytywanie kontekstu wewnątrz usług.** Celem
  wstrzykiwania kontekstowego jest przeniesienie decyzji do strategii lub
  dostawcy świadomego kontekstu, a nie do logiki biznesowej.
- **Pominięcie ustawienia kontekstu.** Strategia odczytująca `tenant` z
  kontekstu, który nigdy nie został ustawiony, nie ma na czym dopasować wyboru, więc
  `selectProvider` wraca do `providers[0]`. Upewnij się, że middleware
  ustawiające kontekst uruchamia się (wewnątrz `runWithContext`), zanim nastąpi
  wybór.
- **Strategia ze skutkami ubocznymi.** Strategie są odpytywane podczas
  rozwiązywania zależności; powinny być czystymi funkcjami kontekstu.
