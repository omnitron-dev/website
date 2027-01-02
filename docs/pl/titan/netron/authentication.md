---
sidebar_position: 4
id: "pl/titan/netron/authentication"
slug: "/pl/docs/titan/netron/authentication"
title: "Uwierzytelnianie"
description: "Menedżery AuthenticationManager i AuthorizationManager, polityki BuiltInPolicies oraz konfiguracja AuthConfig."
locale: "pl"
canonicalId: "titan/netron/authentication"
canonicalSha256: "840d9a8e0764ad0e"
---

# Uwierzytelnianie {#authentication}

:::info
Ta strona stanowi dokumentację referencyjną warstwy Netron dla `AuthConfig`,
silnika PolicyEngine oraz biblioteki `BuiltInPolicies`. Aby poznać
kompleksową warstwę autoryzacji (gramatykę uprawnień, nadpisania dla
poszczególnych użytkowników, mostek RLS, audyt), zacznij od strony
[Uwierzytelnianie i autoryzacja](../../auth/index.md). Wyższopoziomowe
dekoratory fasadowe, które kompilują się do poniższej postaci
`@Auth({policies})`, opisano w sekcji [Uprawnienia →
Zakresy](../../auth/permissions.md#scopes).
:::

Netron oddziela **uwierzytelnianie** (kim jest wywołujący?) od
**autoryzacji** (czy ten wywołujący ma prawo wykonać tę operację?). Dwa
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

| Menedżer                 | Zadanie                                                     |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Walidacja poświadczeń, tworzenie kontekstu uwierzytelniania |
| `AuthorizationManager`   | Ewaluacja polityk względem kontekstu uwierzytelniania       |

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

Podczas uruchamiania aplikacji przekaż menedżery uwierzytelniania i autoryzacji do `netron.configureAuth`. [Samouczek dotyczący sesji](../../tutorial/03-auth.md#wire-the-module) łączy gotową konfigurację współdzielonych sesji z bazą PostgreSQL i podpina oba menedżery przed uruchomieniem nasłuchiwania HTTP.

## Jednolita decyzja wywołania między transportami {#one-invocation-decision-across-transports}

HTTP oraz trwałe transporty Netron stosują tę samą decyzję autoryzacyjną:
zarejestrowane listy ACL usług, następnie zadeklarowane wymagania metod, a na końcu
opcjonalne ustawienie `authDefaultDeny`. Brak menedżera uwierzytelniania lub
autoryzacji nigdy nie wyłącza ochrony jawnie zabezpieczonej metody. Skonfiguruj
wymaganych dostawców tożsamości i polityk; żądania bez wystarczających uprawnień
są odrzucane przed wykonaniem metody.

Gdy ustawiono `authDefaultDeny: true`, opublikowana metoda wymaga listy ACL lub
jawnej deklaracji autoryzacji. Sam dekorator `@Public()` oznacza udostępnienie,
a nie nadanie uprawnień. Celowy dostęp anonimowy należy zadeklarować jawnie.
Niedostępna instancja usługi lub brak metadanych autoryzacji skutkują błędem
niedostępności usługi zamiast pominięcia weryfikacji. Potok HTTP wymaga podczas
konfiguracji loggera węzła (peer logger), aby nieudane sprawdzenia trafiały do
standardowej ścieżki diagnostycznej.

Wybór usługi następuje przed autoryzacją. Do ewaluacji list ACL i polityk używana
jest dokładna tożsamość opublikowanej usługi, w tym w wsadowych wywołaniach HTTP.
Wybór jednej wersji nigdy nie powoduje ewaluacji uprawnień innej wersji.

## Przekazywanie przez bramę {#forwarding-through-a-gateway}

Opublikowanie zdalnego obiektu `Interface` w innym punkcie końcowym Netron tworzy
granicę delegowania. Zarejestruj listę ACL w `AuthorizationManager` dla
przekazywanej usługi lub metody w tej bramie. Netron sprawdza rzeczywistego
przychodzącego wywołującego względem tej listy ACL przed przekazaniem żądania;
nadrzędne poświadczenia bramy nie przyznają dostępu jej klientom. Brak list ACL
powoduje odrzucenie żądania, w tym żądań anonimowych oraz wyjątków
uwierzytelniania HTTP. Cofnięcie listy ACL obowiązuje dla kolejnych wywołań oraz
operacji na właściwościach w ramach istniejących połączeń.

Usługa nadrzędna nadal stosuje własne mechanizmy ochronne. Definicje przenoszą
ograniczenia transportowe, a nie wykonywalne polityki autoryzacji, dlatego brama
musi zadeklarować własną politykę delegowania. Zaufane wywołania lokalne przez
interfejs zachowują swój kontrakt wewnątrzprocesowy. Zaleca się stosowanie wąskich
uprawnień na poziomie metod oraz jawnych wersji usług.

## Kontekst uwierzytelniania {#auth-context}

Każde uwierzytelnione wywołanie niesie kontekst uwierzytelniania zawierający:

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

Jest to struktura, do której dopasowywane są polityki `AuthConfig`. Pola
(`userId`, `roles` oraz `permissions` są wymagane; `scopes`, `claims`, `token`
i `metadata` są opcjonalne).

## `@Auth(config)` — konfiguracja metody {#authconfig--configuring-a-method}

`AuthConfig` (z `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.47
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.47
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

Wybierz jeden styl dla całego projektu.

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
  // 21 built-in helpers in v0.4.47: requireAuth, requireAnyPermission,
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

Nazwa polityki jest zgodna z konwencją pokazaną w funkcji pomocniczej
(`role:admin`, `role:any:admin,support` itd.) — rejestracja
ustawia nazwę na podstawie logiki funkcji pomocniczej.

## Polityki niestandardowe {#custom-policies}

Polityka to obiekt typu `PolicyDefinition`:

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
Zwróć uwagę, że **nie ma** pola `context.args` (użyj `context.method?.args`) oraz
**nie ma** zaczepu DI w kontekście — potrzebne zależności zamknij w domknięciu
polityki. Wewnątrz dowolnej metody usługi oznaczonej `@Public()` możesz odczytać
zweryfikowane uwierzytelnianie bieżącego wywołania oraz metadane żądania za
pomocą `getCurrentInvocationContext()` z `@omnitron-dev/titan/netron`.

## Logowanie audytowe, sesje, weryfikacja źródła i uwierzytelnianie WebSocket {#audit-sessions-origin-and-ws-auth}

Poza silnikiem polityk moduły `@omnitron-dev/titan/netron/auth` oraz
`@omnitron-dev/titan/netron/transport/websocket` eksportują towarzyszące elementy
konstrukcyjne bezpieczeństwa:

| Eksport | Punkt wejścia | Rola |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturalne logowanie audytowe uwierzytelniania/RPC z ujściami plikowymi lub w pamięci |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Śledzenie sesji po stronie serwera i weryfikacja unieważnień |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Dokładna weryfikacja nagłówka `Origin` dla żądań z przeglądarki uwierzytelnianych ciasteczkami |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Akceptowanie ciasteczek HTTP-only lub tokenów `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Uwierzytelnianie uzgodnień upgrade i ponowna weryfikacja poświadczeń WS dla każdego wywołania |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Powiązanie stałego kontekstu `AuthContext` z zaufanym transportem lokalnym (na przykład gniazdem Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Dekoratory strażników RLS i mapery kontekstu uwierzytelniania na kontekst RLS |

## Listy ACL na poziomie usługi a `@Auth` na poziomie metody {#class-level-vs-method-level}

:::warning{title="`@Auth` działa tylko na poziomie metod w `v0.4.47`"}
**Nie** umieszczaj `@Auth(...)` na deklaracji klasy `@Service`: dekorator `@Auth`
jest typowany jako dekorator metody, a mechanizm autoryzacji Netron odczytuje
wyłącznie metadane `METHOD_AUTH` na poziomie metody (nigdy nie czyta `@Auth` na
poziomie klasy ani `AuthConfig.inherit` / `override`).
:::

Aby wymusić domyślną politykę dla każdej metody usługi przy jednoczesnym
nadpisywaniu poszczególnych metod, zarejestruj listę ACL usługi w
`AuthorizationManager` (używając `__override: true` na liście ACL metody w celu
zastąpienia wartości domyślnej usługi) i włącz `authDefaultDeny: true` w
`NetronOptions` — przez `new Netron(logger, { authDefaultDeny: true })` lub
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(uwaga: `netron.configureAuth(...)` przyjmuje jedynie
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` i nie akceptuje
`authDefaultDeny`). W przypadku samodzielnych sprawdzeń ACL poza `Netron`
przekaż `{ authDefaultDeny: true }` bezpośrednio do
`new AuthorizationManager(logger, { authDefaultDeny: true })` (co wymaga
pasującej listy ACL przed obejściem dla superadministratora; samodzielny
`AuthorizationManager` nie analizuje dekoratorów metod):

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

## Konfiguracja uwierzytelniania HTTP przed uruchomieniem nasłuchiwania {#install-http-authority-before-listening}

Skonfiguruj natywne uwierzytelnianie oraz zabezpieczenia ciasteczek przed
uruchomieniem transportu HTTP. Nie ingeruj w prywatny potok oprogramowania
pośredniczącego transportu z poziomu zaczepu `afterStart`: na tym etapie gniazdo
może już przyjmować żądania.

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

Serwer HTTP instaluje te bramki podczas wiązania węzła, przed wywołaniem
`listen`, zarówno dla wywołań pojedynczych, jak i wsadowych. Konfigurowanie
zabezpieczeń HTTP po starcie transportu jest odrzucane. Wyłączenie początkowego
logowania z podwójnie przesyłanej ochrony CSRF nie zwalnia go z bramki Origin.

Opcja `httpSecurity.authenticateEndpoint` steruje wbudowanym punktem końcowym
`/netron/authenticate`. Domyślnie ma wartość `'enabled'` dla istniejących
klientów. Aplikacje posiadające własną natywną usługę logowania powinny ustawić
ją na `'disabled'`: wbudowana trasa zwraca wtedy 404 bez wykonywania dostawcy
poświadczeń ani zwracania kontekstu uwierzytelniania. Gdy jest włączona, wymusza
skonfigurowaną politykę Origin nawet wtedy, gdy nie wysłano ciasteczka. Lista
wyłączeń CSRF dla RPC nie zwalnia tego punktu końcowego z walidacji Origin.

Transport HTTP w Node odrzuca zadeklarowane lub strumieniowane ciała żądań
przekraczające `maxRequestSize` kodem HTTP 413 przed wywołaniem usługi. Odrzucenie
nie może wydostać się poza wywołanie zwrotne żądania Node ani zakończyć działania
serwera. Rozłączenie klienta anuluje również oczekujący strumień odpowiedzi,
w tym w sytuacji, gdy odpowiedź staje się gotowa już po zamknięciu połączenia.

Weryfikator poświadczeń może rozwiązywać nieprzezroczystą sesję względem bazy
danych; token JWT nie jest wymagany. `AuthenticationManager` domyślnie buforuje
zweryfikowane tokeny (TTL `60_000` ms, `10_000` wpisów), wykonuje płytką kopię
`AuthContext` przy każdym dopuszczeniu (`bindToken`), dzięki czemu dwa tokeny
lub urządzenia współdzielące jeden podmiot pozostają niezależne w
`contextTokens`, przekazuje rozwiązane po stronie serwera
`{ transport, serviceName, methodName }` do `validateToken(token, target)` dla
tokenów usługowych o zakresie ograniczonym do metody oraz zwraca
`AuthenticationUnavailableError` (HTTP `503`), jeśli unieważnienie pamięci
podręcznej ściga się z trwającą weryfikacją. Po unieważnieniu sesji u jej źródła
unieważnij lokalną pamięć podręczną w **każdej** obsługującej instancji
(`netron.revokeToken` / `netron.revokeUserSessions`, zatwierdzając zmianę
źródłową przed unieważnieniem) — lub wyłącz pamięć podręczną tokenów
uwierzytelniania, jeśli unieważnienie musi zadziałać przy kolejnym wywołaniu HTTP
lub na aktywnym połączeniu WebSocket bez międzyinstancyjnego unieważniania.
Wrażliwe przejścia stanów powinny ponownie sprawdzać własność sesji w ramach
tej samej transakcji, która zmienia poświadczenia.

Funkcje `issueTokens` i `clearTokens` publikują ciasteczka przez natywny zakres
żądania. Nigdy nie akceptuj metadanych wystawiania tokenów ani `authContext` od
klienta. Transport HTTP odtwarza uprawnienia na podstawie zweryfikowanego
poświadczenia. Usługa korzystająca z `withAuthRLSContext` może odczytać bieżący
zakres serwera poprzez `getCurrentRLSAuthContext()`; wywołania anonimowe muszą
otrzymywać własny pusty zakres, a nie dziedziczyć podmiotu nadrzędnego.

## Błąd weryfikacji a awaria usługi {#verification-failure-versus-service-failure}

Odrzucone poświadczenie oraz niedostępny weryfikator poświadczeń mają różne
znaczenie. Zwróć standardowy wynik nieprawidłowego poświadczenia dla tokenu,
który weryfikator sprawdził pomyślnie i odrzucił. Rzuć
`AuthenticationUnavailableError` w przypadku awarii bazy danych, dostawcy
tożsamości lub równoważnej infrastruktury weryfikacyjnej. Limit czasu natywnego
uwierzytelniania używa tego samego wyniku niedostępności.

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
`authentication_unavailable`; nie wykonuje procedury obsługi dla użytkowników
anonimowych ani nie czyści ciasteczek. Rozróżnienie to jest zachowywane w
pojedynczych żądaniach oraz w sekwencyjnych i równoległych wywołaniach
wsadowych. Pozwala ono edytorowi zachować wersję roboczą podczas awarii bez
przyznawania uprawnień na podstawie buforowanej tożsamości z przeglądarki.
Publiczna odpowiedź pomija szczegółowy błąd bazy danych lub dostawcy.

## Semantyka błędów {#failure-semantics}

Ścieżka egzekwowania uprawnień w Netron rzuca zwykły wyjątek `TitanError`
zawierający **kod** błędu (a nie podklasy `AuthError`/`PermissionError`):

| Błąd                                               | Rzucany wyjątek                              | Kod / Status                 |
| -------------------------------------------------- | -------------------------------------------- | ---------------------------- |
| Brak poświadczeń                                   | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Nieprawidłowy token                                | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Uwierzytelniono, lecz polityka odmówiła dostępu    | `TitanError`                                 | `FORBIDDEN` / 403            |

Rozróżniaj błędy po **kodzie**, a nie po klasie — np.
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (lub po
statusie HTTP 401/403). Klasy `AuthError` / `PermissionError` rzeczywiście
istnieją w module błędów (obie rozszerzają `HttpError`, który rozszerza
`TitanError`), ale warstwa uwierzytelniania nie tworzy ich instancji, więc
`instanceof AuthError` nie dopasuje rzuconego błędu uwierzytelniania.

## Antywzorce {#anti-patterns}

- **Sprawdzanie uprawnień w ciele metod.** Niweczy sens mechanizmu polityk.
  Używaj `@Auth(...)`. Ręczne sprawdzenia w kodzie duplikują politykę i z
  czasem rozjeżdżają się z resztą bazy kodu.
- **Pojedynczy super-zakres (`'admin'`).** Płaski model zakresów załamuje
  się wraz ze wzrostem projektu. Preferuj hierarchiczne zakresy (`orders:*`,
  `orders:read`, `orders:write`), aby móc nadawać minimalne wymagane uprawnienia.
- **Warstwa auth jako jedyna weryfikacja.** Auth określa *kto* może wywołać
  metodę. Nie mówi jednak *czy dane wejściowe są poprawne* ani *czy zasób
  znajduje się w odpowiednim stanie*. Łącz ją z `@Validate` oraz kontrolami domenowymi.
