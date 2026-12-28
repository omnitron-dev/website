---
sidebar_position: 4
id: "pl/titan/netron/authentication"
slug: "/pl/docs/titan/netron/authentication"
title: "Uwierzytelnianie"
description: "Menedżery AuthenticationManager i AuthorizationManager, biblioteka BuiltInPolicies oraz konfiguracja AuthConfig."
locale: "pl"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Uwierzytelnianie {#authentication}

:::info
Ta strona stanowi dokumentację referencyjną warstwy Netron dla `AuthConfig`,
silnika PolicyEngine oraz biblioteki `BuiltInPolicies`. Aby poznać pełny przekrój
mechanizmów autoryzacji (gramatykę uprawnień, nadpisania na poziomie użytkownika,
mostek RLS, audyt), zacznij od sekcji
[Uwierzytelnianie i autoryzacja](../../auth/index.md). Dekoratory fasadowe
wyższego poziomu, które kompilują się do poniższej postaci `@Auth({policies})`,
opisano w sekcji [Uprawnienia → Zakresy](../../auth/permissions.md#scopes).
:::

Netron oddziela **uwierzytelnianie** (kim jest wywołujący?) od
**autoryzacji** (czy wywołujący ma prawo to zrobić?). Dwa menedżery, jeden
współdzielony silnik polityk oraz komponowalne polityki.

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

| Menedżer                 | Zadanie                                                         |
| ------------------------ | --------------------------------------------------------------- |
| `AuthenticationManager`  | Walidacja poświadczeń, tworzenie kontekstu uwierzytelniania     |
| `AuthorizationManager`   | Ewaluacja polityk względem kontekstu uwierzytelniania           |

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

Podczas uruchamiania aplikacji przekaż menedżery uwierzytelniania i autoryzacji do `netron.configureAuth`. [Samouczek dotyczący sesji](../../tutorial/03-auth.md#wire-the-module) łączy preset współdzielonej sesji z bazą PostgreSQL i podpina oba menedżery przed uruchomieniem nasłuchiwania HTTP.

## Jedna decyzja wywołania w różnych transportach {#one-invocation-decision-across-transports}

Transport HTTP oraz trwałe transporty Netron stosują tę samą ścieżkę decyzji
autoryzacyjnej: najpierw zarejestrowane listy ACL usługi, następnie zadeklarowane
wymagania metody, a na końcu opcjonalne `authDefaultDeny`. Brak menedżera
uwierzytelniania lub autoryzacji nigdy nie wyłącza ochrony jawnie zabezpieczonej
metody. Skonfiguruj wymaganych dostawców tożsamości i polityk; żądania bez
wystarczających uprawnień są odrzucane przed wykonaniem metody.

Przy ustawieniu `authDefaultDeny: true` opublikowana metoda wymaga listy ACL lub
jawnej deklaracji autoryzacji. Samo `@Public()` oznacza jedynie wystawienie metody
na zewnątrz, a nie przyznanie dostępu — zamierzony dostęp anonimowy należy
zadeklarować jawnie. Niedostępna instancja usługi lub brak metadanych autoryzacji
skutkują błędem niedostępności usługi zamiast pominięcia weryfikacji. Potok HTTP
wymaga podczas konfiguracji przekazania loggera peera, aby nieudane sprawdzenia
trafiały na standardową ścieżkę diagnostyczną.

Wybór usługi następuje przed autoryzacją. Do ewaluacji list ACL i polityk używana
jest dokładna tożsamość opublikowanej usługi, w tym w wsadowych wywołaniach HTTP.
Wybranie konkretnej wersji nigdy nie powoduje ewaluacji uprawnień innej wersji.

## Przekazywanie wywołań przez bramę {#forwarding-through-a-gateway}

Opublikowanie zdalnego `Interface` na innym punkcie końcowym Netron tworzy
granicę delegowania uprawnień. Zarejestruj na tej bramie listę ACL w
`AuthorizationManager` dla przekazywanej usługi lub metody. Przed przekazaniem
wywołania Netron sprawdza faktycznego przychodzącego wywołującego względem tej
listy ACL; poświadczenia bramy używane w kierunku usługi nadrzędnej nie nadają
dostępu jej klientom. Brak listy ACL powoduje odrzucenie żądania, wliczając w to
żądania anonimowe oraz wyjątki uwierzytelniania HTTP. Cofnięcie wpisu ACL
obowiązuje dla kolejnych wywołań i operacji na właściwościach na istniejących
połączeniach.

Usługa nadrzędna nadal stosuje własne mechanizmy ochronne. Definicje przenoszą
ograniczenia transportowe, a nie wykonywalne polityki autoryzacji, dlatego brama
musi zadeklarować własną politykę delegowania. Zaufane wywołania lokalne przez
interfejs zachowują swój kontrakt wewnątrzprocesowy. Zaleca się nadawanie
wąskich uprawnień na poziomie metod oraz wskazywanie jawnych wersji usług.

## Kontekst uwierzytelniania {#auth-context}

Każde uwierzytelnione wywołanie niesie ze sobą kontekst uwierzytelniania zawierający:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

To właśnie do tych pól dopasowywane są polityki `AuthConfig`. (`userId`, `roles`
oraz `permissions` są wymagane; pole `scopes` jest opcjonalne.)

## `@Auth(config)` — konfiguracja metody {#authconfig--configuring-a-method}

`AuthConfig` (z pakietu `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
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

Ta sama konfiguracja jest również akceptowana bezpośrednio wewnątrz `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Wybierz jeden spójny styl dla całego projektu.

## `BuiltInPolicies` — definicje polityk wielokrotnego użytku {#builtinpolicies--reusable-policy-definitions}

Przestrzeń nazw `BuiltInPolicies` dostarcza definicje polityk, które można
zarejestrować w silniku polityk:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Odwołuj się do nich po nazwie w `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Nazwa polityki wynika z konwencji przyjętej w danym helperze (`role:admin`,
`role:any:admin,support` itp.) — rejestracja nadaje nazwę zgodnie z logiką
helpera.

## Własne polityki {#custom-policies}

Polityka ma postać definicji `PolicyDefinition`:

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

Kontekst przekazywany do `evaluate` to `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Zwróć uwagę, że w kontekście **nie ma** pola `context.args` (użyj
`context.method?.args`) ani **żadnego** mechanizmu wstrzykiwania zależności (DI)
— zależności potrzebne polityce przechwytuj przez domknięcie (closure). Wewnątrz
dowolnej metody usługi oznaczonej `@Public()` zweryfikowany kontekst
uwierzytelniania i metadane bieżącego wywołania możesz odczytać przez
`getCurrentInvocationContext()` z `@omnitron-dev/titan/netron`.

## Logowanie audytowe, sesje, weryfikacja Origin i uwierzytelnianie WebSocket {#audit-sessions-origin-and-ws-auth}

Poza samym silnikiem polityk pakiety `@omnitron-dev/titan/netron/auth` oraz
`@omnitron-dev/titan/netron/transport/websocket` eksportują dodatkowe elementy
zabezpieczeń:

| Eksport | Punkt wejścia | Rola |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturalne logowanie audytowe uwierzytelniania i RPC z zapisem do pliku lub w pamięci |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Śledzenie sesji po stronie serwera oraz weryfikacja ich unieważnienia |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Ścisła weryfikacja nagłówka `Origin` dla żądań z przeglądarki uwierzytelnianych ciasteczkami |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Akceptowanie zarówno ciasteczek HTTP-only, jak i tokenów `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Uwierzytelnianie uzgadniania połączenia (upgrade handshake) oraz ponowna walidacja poświadczeń WS przy każdym wywołaniu |

## Poziom klasy a poziom metody {#class-level-vs-method-level}

Działają oba podejścia; konfiguracja na poziomie metody nadpisuje konfigurację
klasy dla tej konkretnej metody:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

W bardziej szczegółowych przypadkach użyj flag `inherit` / `override` w
`AuthConfig`, aby kontrolować semantykę łączenia reguł.

## Konfiguracja zabezpieczeń HTTP przed rozpoczęciem nasłuchiwania {#install-http-authority-before-listening}

Skonfiguruj natywne uwierzytelnianie oraz zabezpieczenia ciasteczek przed
uruchomieniem transportu HTTP. Nie ingeruj w prywatny potok middleware transportu
z poziomu hooka `afterStart`: w tym momencie gniazdo może już przyjmować żądania.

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

Serwer HTTP instaluje te bramki podczas wiązania peera, przed wywołaniem
`listen`, zarówno dla wywołań pojedynczych, jak i wsadowych. Próba
skonfigurowania zabezpieczeń HTTP po starcie transportu zostanie odrzucona.
Zwolnienie początkowego logowania z mechanizmu double-submit CSRF nie zwalnia go
ze sprawdzania nagłówka Origin.

Opcja `httpSecurity.authenticateEndpoint` steruje wbudowanym punktem końcowym
`/netron/authenticate`. Domyślnie ma wartość `'enabled'` ze względu na
istniejących klientów. Aplikacje posiadające własną natywną usługę logowania
powinny ustawić ją na `'disabled'`: wbudowana trasa zwraca wtedy kod 404 bez
wywoływania dostawcy poświadczeń i bez zwracania kontekstu uwierzytelniania. Gdy
jest włączona, wymusza skonfigurowaną politykę Origin nawet wtedy, gdy nie
wysłano żadnego ciasteczka. Lista wyjątków CSRF dla RPC nie zwalnia tego punktu
końcowego z walidacji Origin.

Transport HTTP w Node odrzuca zadeklarowane lub strumieniowane ciała żądań
przekraczające `maxRequestSize` kodem HTTP 413 przed wywołaniem usługi.
Odrzucenie nie może wydostać się poza callback żądania Node ani zatrzymać
serwera. Rozłączenie klienta anuluje również oczekujący strumień odpowiedzi, w
tym w sytuacji, gdy odpowiedź staje się gotowa już po zamknięciu połączenia.

Weryfikator poświadczeń może rozwiązywać nieprzezroczystą (opaque) sesję na
podstawie bazy danych; token JWT nie jest wymagany. Wyłącz pamięć podręczną
tokenów uwierzytelniania, jeśli unieważnienie roli lub sesji musi zadziałać już
przy następnym żądaniu, a nie ma jawnego protokołu unieważniania cache. Wrażliwe
zmiany stanu powinny ponownie weryfikować własność sesji w ramach tej samej
transakcji, która zmienia poświadczenia.

Funkcje `issueTokens` i `clearTokens` publikują ciasteczka poprzez natywny
zakres żądania. Nigdy nie akceptuj od klienta metadanych wystawienia tokenu ani
obiektu `authContext`. Transport HTTP odtwarza uprawnienia ze zweryfikowanych
poświadczeń. Usługa korzystająca z `withAuthRLSContext` może odczytać bieżący
zakres serwera za pomocą `getCurrentRLSAuthContext()`; wywołania anonimowe muszą
otrzymać własny, pusty zakres zamiast dziedziczyć otaczającego aktora.

## Błąd weryfikacji a awaria usługi {#verification-failure-versus-service-failure}

Odrzucone poświadczenia i niedostępny weryfikator poświadczeń mają różne
znaczenie. Zwróć standardowy wynik nieprawidłowych poświadczeń dla tokenu, który
weryfikator pomyślnie sprawdził i odrzucił. Rzuć `AuthenticationUnavailableError`
w przypadku awarii bazy danych, dostawcy tożsamości lub równoważnej
infrastruktury weryfikacyjnej. Przekroczenie limitu czasu natywnego
uwierzytelniania daje ten sam rezultat niedostępności.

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

Niedostępny weryfikator zwraca kod HTTP 503 ze stabilnym kodem błędu
`authentication_unavailable`; nie uruchamia procedury obsługi anonimowej ani nie
czyści ciasteczek. To rozróżnienie jest zachowane w pojedynczych żądaniach oraz w
partiach (batches) zarówno sekwencyjnych, jak i równoległych. Pozwala to
edytorowi zachować wersję roboczą podczas awarii bez nadawania uprawnień na
podstawie buforowanej tożsamości w przeglądarce. Publiczna odpowiedź pomija
szczegółowy błąd bazy danych lub dostawcy.

## Semantyka błędów {#failure-semantics}

Ścieżka egzekwowania uprawnień w Netron rzuca zwykły błąd `TitanError`
zawierający **kod** błędu (a nie podklasy `AuthError`/`PermissionError`):

| Błąd                                               | Rzucany obiekt | Kod / Status           |
| -------------------------------------------------- | -------------- | ---------------------- |
| Brak poświadczeń                                   | `TitanError`   | `UNAUTHORIZED` / 401   |
| Nieprawidłowy token                                | `TitanError`   | `UNAUTHORIZED` / 401   |
| Uwierzytelniony, ale polityka odmówiła dostępu     | `TitanError`   | `FORBIDDEN` / 403      |

Rozróżniaj błędy po **kodzie**, a nie po klasie — np.
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (lub po statusie
HTTP 401/403). Klasy `AuthError` / `PermissionError` rzeczywiście istnieją w
module błędów (obie dziedziczą po `HttpError`, która dziedziczy po `TitanError`),
ale warstwa uwierzytelniania ich nie instancjonuje, więc wyrażenie
`instanceof AuthError` nie dopasuje rzuconego błędu uwierzytelniania.

## Antywzorce {#anti-patterns}

- **Sprawdzanie uprawnień w ciałach metod.** Zaprzecza idei frameworka polityk.
  Używaj `@Auth(...)`. Warunki w kodzie metody duplikują polityki i z czasem
  rozjeżdżają się z resztą bazy kodu.
- **Pojedynczy super-zakres (`'admin'`).** Płaski model zakresów załamuje się
  wraz ze wzrostem aplikacji. Stosuj zakresy hierarchiczne (`orders:*`,
  `orders:read`, `orders:write`), aby móc nadawać uprawnienia zgodnie z zasadą
  najmniejszych przywilejów.
- **Uwierzytelnianie i autoryzacja jako jedyna weryfikacja.** Ten etap określa
  jedynie, *kto* może wywołać metodę. Nie mówi, *czy dane wejściowe są poprawne*
  ani *czy zasób znajduje się w odpowiednim stanie*. Łącz go z dekoratorem
  `@Validate` oraz walidacją domenową.
