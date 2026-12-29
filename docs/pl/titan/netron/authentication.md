---
sidebar_position: 4
id: "pl/titan/netron/authentication"
slug: "/pl/docs/titan/netron/authentication"
title: "Uwierzytelnianie"
description: "Menedżery AuthenticationManager i AuthorizationManager, biblioteka BuiltInPolicies oraz konfiguracja AuthConfig."
locale: "pl"
canonicalId: "titan/netron/authentication"
canonicalSha256: "3b6208d830934c84"
---

# Uwierzytelnianie {#authentication}

:::info
Ta strona stanowi dokumentację referencyjną warstwy Netron dla `AuthConfig`,
PolicyEngine oraz biblioteki `BuiltInPolicies`. Kompleksowe omówienie
mechanizmów autoryzacji (składnia uprawnień, nadpisania na poziomie użytkownika,
mostek RLS, audyt) znajduje się w sekcji
[Uwierzytelnianie i autoryzacja](../../auth/index.md). Wyższopoziomowe
dekoratory fasadowe kompilujące się do poniższej postaci `@Auth({policies})`
opisano w rozdziale [Uprawnienia → Zakresy](../../auth/permissions.md#scopes).
:::

Netron oddziela **uwierzytelnianie** (kim jest wywołujący?) od
**autoryzacji** (czy ten wywołujący może wykonać tę operację?). Dwa
menedżery, jeden współdzielony silnik polityk, komponowalne polityki.

Ścieżka importu:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Dwa menedżery {#the-two-managers}

| Menedżer                 | Zadanie                                                       |
| ------------------------ | ------------------------------------------------------------- |
| `AuthenticationManager`  | Walidacja poświadczeń, utworzenie kontekstu uwierzytelniania  |
| `AuthorizationManager`   | Ewaluacja polityk względem kontekstu uwierzytelniania         |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

Podczas uruchamiania aplikacji przekaż menedżery uwierzytelniania i autoryzacji do `netron.configureAuth`. [Samouczek sesji](../../tutorial/03-auth.md#wire-the-module) podłącza preset współdzielonych sesji do PostgreSQL i rejestruje oba menedżery przed uruchomieniem nasłuchu HTTP.

## Jedna decyzja wywołania między transportami {#one-invocation-decision-across-transports}

Transport HTTP oraz trwałe transporty Netron stosują tę samą decyzję autoryzacyjną:
zarejestrowane listy ACL usługi, następnie zadeklarowane wymagania metody, a potem
opcjonalne `authDefaultDeny`. Brak menedżera uwierzytelniania lub autoryzacji nigdy nie
wyłącza jawnie chronionej metody. Skonfiguruj wymaganych dostawców tożsamości i polityk;
żądania bez wystarczających uprawnień są odrzucane przed wykonaniem metody.

Przy `authDefaultDeny: true` opublikowana metoda wymaga listy ACL lub jawnej
deklaracji autoryzacji. Samo `@Public()` oznacza wystawienie na zewnątrz, a nie
przyznanie uprawnień. Celowy dostęp anonimowy należy zadeklarować jawnie. Niedostępna
instancja usługi lub brak metadanych autoryzacji skutkuje błędem niedostępności usługi
zamiast pominięcia sprawdzeń. Potok HTTP wymaga przekazania loggera peera podczas
konfiguracji, aby nieudane sprawdzenia trafiały na standardową ścieżkę diagnostyczną.

Wybór usługi następuje przed autoryzacją. Do ewaluacji list ACL i polityk używana
jest dokładna tożsamość opublikowanej usługi, w tym przy wsadowych wywołaniach HTTP.
Wybór wersji nigdy nie powoduje ewaluacji uprawnień innej wersji.

## Przekazywanie ruchu przez bramkę {#forwarding-through-a-gateway}

Opublikowanie zdalnego `Interface` w innym punkcie końcowym Netron tworzy granicę
delegacji. Zarejestruj listę ACL w `AuthorizationManager` dla przekazywanej usługi
lub metody na tej bramce. Netron sprawdza rzeczywistego przychodzącego wywołującego
względem tej listy ACL przed przekazaniem wywołania; poświadczenia bramki wobec usługi
nadrzędnej nie nadają dostępu jej klientom. Brak listy ACL powoduje odrzucenie żądania,
w tym żądań anonimowych oraz wyjątków uwierzytelniania HTTP. Cofnięcie listy ACL
obowiązuje dla kolejnych wywołań oraz operacji na właściwościach na istniejących połączeniach.

Usługa nadrzędna nadal stosuje własne mechanizmy ochronne. Definicje przenoszą
ograniczenia transportowe, a nie wykonywalne polityki autoryzacji, dlatego bramka
musi zadeklarować własną politykę delegacji. Zaufane wywołania lokalne przez interfejs
zachowują swój kontrakt wewnątrzprocesowy. Preferuj wąskie uprawnienia do metod
i jawne wersje usług.

## Kontekst uwierzytelniania {#auth-context}

Każde uwierzytelnione wywołanie niesie ze sobą kontekst uwierzytelniania zawierający:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

To względem tego obiektu dopasowywane są polityki `AuthConfig` (`userId`, `roles`
oraz `permissions` są wymagane; `scopes`, `claims`, `token` i `metadata` są
opcjonalne).

## `@Auth(config)` — konfiguracja metody {#authconfig--configuring-a-method}

`AuthConfig` (z `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.43
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.43
}
```

Użycie:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

Ta sama konfiguracja jest również akceptowana bezpośrednio w `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Wybierz jeden styl w projekcie.

## `BuiltInPolicies` — definicje polityk wielokrotnego użytku {#builtinpolicies--reusable-policy-definitions}

Przestrzeń nazw `BuiltInPolicies` tworzy definicje polityk, które można
zarejestrować w silniku polityk:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.43: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Odwołanie po nazwie w `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Nazwa polityki stosuje konwencję pokazaną w funkcji pomocniczej
(`role:admin`, `role:any:admin,support` itd.) — rejestracja
ustawia nazwę na podstawie logiki tej funkcji.

## Polityki niestandardowe {#custom-policies}

Polityka to obiekt `PolicyDefinition`:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

Kontekst przekazywany do `evaluate` ma typ `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Zwróć uwagę, że **nie ma** `context.args` (użyj `context.method?.args`) i
**nie ma** mechanizmu DI w tym kontekście — domknij w funkcji zależności
potrzebne polityce. Wewnątrz dowolnej metody usługi oznaczonej `@Public()`
zweryfikowane dane uwierzytelniania oraz metadane żądania bieżącego wywołania
można odczytać za pomocą `getCurrentInvocationContext()` z `@omnitron-dev/titan/netron`.

## Logowanie audytowe, sesje, sprawdzanie nagłówka Origin i uwierzytelnianie WebSocket {#audit-sessions-origin-and-ws-auth}

Poza silnikiem polityk pakiety `@omnitron-dev/titan/netron/auth` oraz
`@omnitron-dev/titan/netron/transport/websocket` eksportują towarzyszące
elementy bezpieczeństwa:

| Eksport | Punkt wejścia | Rola |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturalne logowanie audytowe uwierzytelniania i RPC z ujściami plikowymi lub w pamięci |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Śledzenie sesji po stronie serwera oraz weryfikacja unieważnień |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Ścisła weryfikacja nagłówka `Origin` dla żądań z przeglądarki uwierzytelnianych ciasteczkami |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Akceptacja ciasteczek HTTP-only lub tokenów `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Uwierzytelnianie uzgadniania połączenia (upgrade handshake) i ponowna walidacja poświadczeń WS przy każdym wywołaniu |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Powiązanie stałego kontekstu `AuthContext` z zaufanym transportem lokalnym (np. gniazdem Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Dekoratory strażników RLS oraz mappery kontekstu uwierzytelniania na kontekst RLS |

## Listy ACL na poziomie usługi a `@Auth` na poziomie metody {#class-level-vs-method-level}

:::warning{title="`@Auth` działa wyłącznie na poziomie metody w `v0.4.43`"}
**Nie** umieszczaj `@Auth(...)` na deklaracji klasy `@Service`: `@Auth` jest
typowany jako dekorator metody, a autoryzator Netron sprawdza wyłącznie
metadane `METHOD_AUTH` na poziomie metody (nigdy nie odczytuje `@Auth` na
poziomie klasy ani `AuthConfig.inherit` / `override`).
:::

Aby wymusić domyślną politykę dla wszystkich metod usługi przy jednoczesnym
nadpisywaniu pojedynczych metod, zarejestruj listę ACL usługi w `AuthorizationManager`
(używając `__override: true` w ACL metody, aby zastąpić ustawienie domyślne
usługi) i włącz `authDefaultDeny: true` w `netron.configureAuth(...)`:

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## Konfiguracja uwierzytelniania HTTP przed rozpoczęciem nasłuchu {#install-http-authority-before-listening}

Skonfiguruj natywne uwierzytelnianie i zabezpieczenia ciasteczek przed uruchomieniem
transportu HTTP. Nie ingeruj w prywatny potok middleware transportu z poziomu haka
`afterStart`: na tym etapie gniazdo może już przyjmować żądania.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

Serwer HTTP instaluje te bramki podczas wiązania peera, przed wywołaniem `listen`,
zarówno dla wywołań pojedynczych, jak i wsadowych. Konfigurowanie zabezpieczeń HTTP po
uruchomieniu transportu jest odrzucane. Zwolnienie początkowego logowania z mechanizmu
double-submit CSRF nie zwalnia go z bramki Origin.

Opcja `httpSecurity.authenticateEndpoint` steruje wbudowanym punktem końcowym
`/netron/authenticate`. Domyślnie ma wartość `'enabled'` dla istniejących klientów.
Aplikacje posiadające własną natywną usługę logowania powinny ustawić ją na
`'disabled'`: wbudowana trasa zwraca wtedy 404 bez wywoływania dostawcy poświadczeń
i bez zwracania kontekstu uwierzytelniania. Gdy jest włączona, wymusza skonfigurowaną
politykę Origin nawet wtedy, gdy nie przesłano żadnego ciasteczka. Lista wyjątków
CSRF dla RPC nie zwalnia tego punktu końcowego z walidacji Origin.

Transport Node HTTP odrzuca zadeklarowane lub strumieniowane ciała żądań przekraczające
`maxRequestSize` kodem HTTP 413 przed wywołaniem usługi. Odrzucenie nie może wydostać się
poza callback żądania Node ani zakończyć działania serwera. Rozłączenie klienta anuluje
również oczekujący strumień odpowiedzi, także wtedy, gdy odpowiedź staje się gotowa już po
zamknięciu połączenia.

Weryfikator poświadczeń może rozwiązywać nieprzezroczysty identyfikator sesji względem
bazy danych; token JWT nie jest wymagany. Wyłącz pamięć podręczną tokenów uwierzytelniania,
jeśli cofnięcie roli lub sesji musi zadziałać od razu przy kolejnym żądaniu i nie ma
jawnego protokołu unieważniania pamięci podręcznej. Wrażliwe przejścia stanów powinny
ponownie weryfikować własność sesji w ramach tej samej transakcji, która zmienia poświadczenia.

Funkcje `issueTokens` i `clearTokens` publikują ciasteczka przez natywny zakres żądania.
Nigdy nie akceptuj od klienta metadanych wystawiania tokenów ani obiektu `authContext`.
Transport HTTP odtwarza uprawnienia na podstawie zweryfikowanych poświadczeń. Usługa
korzystająca z `withAuthRLSContext` może odczytać bieżący zakres serwera za pomocą
`getCurrentRLSAuthContext()`; wywołania anonimowe muszą otrzymać własny pusty
zakres, zamiast dziedziczyć otaczającego aktora.

## Błąd weryfikacji a niedostępność usługi {#verification-failure-versus-service-failure}

Odrzucone poświadczenia oraz niedostępny weryfikator poświadczeń mają różne
znaczenie. Zwróć standardowy wynik nieprawidłowych poświadczeń dla tokena, który
weryfikator poprawnie sprawdził i odrzucił. Rzuć `AuthenticationUnavailableError`
w przypadku awarii bazy danych, dostawcy tożsamości lub równoważnej infrastruktury
weryfikacyjnej. Ten sam wynik niedostępności stosuje natywny limit czasu uwierzytelniania.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Niedostępny weryfikator zwraca HTTP 503 ze stabilnym kodem błędu
`authentication_unavailable`; nie uruchamia procedury obsługi dla żądania anonimowego
ani nie czyści ciasteczek. To rozróżnienie jest zachowane w pojedynczych żądaniach
oraz w obu trybach wsadowych — sekwencyjnym i równoległym. Pozwala to edytorowi
zachować wersję roboczą podczas awarii bez nadawania uprawnień na podstawie zbuforowanej
w przeglądarce tożsamości. Publiczna odpowiedź pomija źródłowy błąd bazy danych lub dostawcy.

## Semantyka błędów {#failure-semantics}

Ścieżka egzekwowania Netron rzuca zwykły `TitanError` zawierający **kod**
błędu (a nie podklasy `AuthError`/`PermissionError`):

| Niepowodzenie                           | Rzucony wyjątek                              | Kod / Status                 |
| --------------------------------------- | -------------------------------------------- | ---------------------------- |
| Brak poświadczeń                        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Nieprawidłowy token                     | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Uwierzytelniono, lecz polityka odmówiła | `TitanError`                                 | `FORBIDDEN` / 403            |

Rozróżniaj błędy po **kodzie**, a nie po klasie — np.
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (lub status
HTTP 401/403). Klasy `AuthError` / `PermissionError` istnieją w module błędów
(obie rozszerzają `HttpError`, która rozszerza `TitanError`), lecz warstwa
uwierzytelniania ich nie instancjonuje, więc `instanceof AuthError` nie
dopasuje się do rzuconego błędu uwierzytelniania.

## Antywzorce {#anti-patterns}

- **Sprawdzanie uprawnień w ciele metod.** Niweczy zalety frameworka polityk.
  Używaj `@Auth(...)`. Sprawdzenia w kodzie metody duplikują polityki
  i rozjeżdżają się z resztą bazy kodu.
- **Pojedynczy super-zakres (`'admin'`).** Płaski model zakresów załamuje się
  wraz ze wzrostem systemu. Preferuj zakresy hierarchiczne (`orders:*`,
  `orders:read`, `orders:write`), aby móc nadawać najmniejsze wymagane uprawnienia.
- **Uwierzytelnianie jako jedyne zabezpieczenie.** Uwierzytelnianie mówi, *kto* może
  wywołać metodę. Nie mówi, *czy dane wejściowe są poprawne* ani *czy zasób jest
  w odpowiednim stanie*. Łącz je z `@Validate` i sprawdzeniami domenowymi.
