---
sidebar_position: 4
id: "pl/titan/netron/authentication"
slug: "/pl/docs/titan/netron/authentication"
title: "Uwierzytelnianie"
description: "Menedżery AuthenticationManager i AuthorizationManager, polityki BuiltInPolicies oraz konfiguracja AuthConfig."
locale: "pl"
canonicalId: "titan/netron/authentication"
canonicalSha256: "85a28f3d0fd66101"
---

# Uwierzytelnianie {#authentication}

:::info
Ta strona stanowi dokumentację referencyjną warstwy Netron dla `AuthConfig`,
`PolicyEngine` oraz biblioteki `BuiltInPolicies`. Kompletny opis
mechanizmu autoryzacji (gramatyka uprawnień, nadpisania na poziomie
użytkownika, mostek RLS, audyt) znajduje się w sekcji
[Uwierzytelnianie i autoryzacja](../../auth/index.md). Wyższopoziomowe
dekoratory fasadowe kompilujące się do poniższej postaci `@Auth({policies})`
opisano w sekcji [Uprawnienia → Zakresy](../../auth/permissions.md#scopes).
:::

Netron oddziela **uwierzytelnianie** (kim jest wywołujący?) od
**autoryzacji** (czy wywołujący może wykonać tę operację?). Dwa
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

| Menedżer                 | Zadanie                                                               |
| ------------------------ | --------------------------------------------------------------------- |
| `AuthenticationManager`  | Weryfikacja poświadczeń, utworzenie kontekstu uwierzytelniania        |
| `AuthorizationManager`   | Ewaluacja polityk względem kontekstu uwierzytelniania                 |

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

Podczas uruchamiania aplikacji przekaż menedżery uwierzytelniania i autoryzacji do `netron.configureAuth`. [Samouczek dotyczący sesji](../../tutorial/03-auth.md#wire-the-module) podłącza gotową konfigurację współdzielonych sesji do bazy PostgreSQL i rejestruje oba menedżery przed uruchomieniem nasłuchiwania HTTP.

## Jedna decyzja wywołania we wszystkich transportach {#one-invocation-decision-across-transports}

HTTP oraz trwałe transporty Netron korzystają z tej samej decyzji autoryzacyjnej:
zarejestrowane listy ACL serwisu, następnie zadeklarowane wymagania metody, a na końcu opcjonalne
`authDefaultDeny`. Brak menedżera uwierzytelniania lub autoryzacji nigdy nie wyłącza
ochrony jawnie zabezpieczonej metody. Skonfiguruj wymaganych dostawców tożsamości i polityk;
żądania bez wystarczających uprawnień są odrzucane przed wykonaniem metody.

Przy ustawieniu `authDefaultDeny: true` opublikowana metoda wymaga listy ACL lub jawnej
deklaracji autoryzacji. Samo `@Public()` oznacza jedynie udostępnienie metody, a nie zezwolenie. Zamierzony
dostęp anonimowy należy zadeklarować jawnie. Niedostępna instancja serwisu lub brak
metadanych autoryzacji skutkują błędem niedostępności usługi zamiast pominięcia
weryfikacji. Potok HTTP wymaga przekazania loggera węzła (peer logger) podczas konfiguracji, aby nieudane
sprawdzenia trafiały do standardowej ścieżki diagnostycznej.

Wybór serwisu następuje przed autoryzacją. Do ewaluacji list ACL i polityk używana jest
dokładna tożsamość opublikowanego serwisu, również w wywołaniach wsadowych HTTP. Wybór konkretnej wersji
nigdy nie powoduje ewaluacji uprawnień innej wersji.

## Przekazywanie przez bramę {#forwarding-through-a-gateway}

Opublikowanie zdalnego interfejsu `Interface` w innym punkcie końcowym Netron tworzy granicę
delegacji. Zarejestruj w tej bramie listę ACL w `AuthorizationManager` dla przekazywanego serwisu lub
metody. Netron sprawdza faktycznego wywołującego względem tej listy
ACL przed przekazaniem żądania; nadrzędne poświadczenia samej bramy nie nadają dostępu
jej klientom. Brak listy ACL powoduje odrzucenie żądania, w tym żądań anonimowych
oraz wyjątków uwierzytelniania HTTP. Odwołanie listy ACL ma zastosowanie do kolejnych wywołań
oraz operacji na właściwościach w ramach istniejących połączeń.

Serwis docelowy nadal egzekwuje własne mechanizmy ochronne. Definicje przenoszą ograniczenia
transportowe, a nie wykonywalne polityki autoryzacji, dlatego brama musi zadeklarować
własną politykę delegacji. Zaufane wywołania lokalne przez interfejs zachowują swój
kontrakt wewnątrzprocesowy. Preferuj wąskie uprawnienia dla metod i jawne wersje serwisów.

## Kontekst uwierzytelniania {#auth-context}

Każde uwierzytelnione wywołanie przenosi kontekst uwierzytelniania zawierający:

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

Do tych danych dopasowywane są polityki w `AuthConfig`. (Pola `userId`, `roles`
oraz `permissions` są wymagane; pola `scopes`, `claims`, `token` i `metadata` są
opcjonalne.)

## `@Auth(config)` — konfiguracja metody {#authconfig--configuring-a-method}

`AuthConfig` (z `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.45
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.45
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

Wybierz jeden styl w obrębie projektu.

## `BuiltInPolicies` — definicje polityk wielokrotnego użytku {#builtinpolicies--reusable-policy-definitions}

Przestrzeń nazw `BuiltInPolicies` udostępnia definicje polityk, które możesz
zarejestrować w silniku polityk:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.45: requireAuth, requireAnyPermission,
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
ustawia nazwę na podstawie logiki danego helpera.

## Własne polityki {#custom-policies}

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
Zwróć uwagę, że **nie ma** pola `context.args` (użyj `context.method?.args`) i
**nie ma** mechanizmu DI w samym kontekście — domknij zależności potrzebne Twojej
polityce w jej zakresie. Wewnątrz dowolnej metody serwisu oznaczonej `@Public()` możesz odczytać zweryfikowane dane uwierzytelniania i metadane żądania bieżącego
wywołania za pomocą `getCurrentInvocationContext()` z `@omnitron-dev/titan/netron`.

## Dziennik audytu, sesje, weryfikacja Origin i uwierzytelnianie WebSocket {#audit-sessions-origin-and-ws-auth}

Poza samym silnikiem polityk pakiety `@omnitron-dev/titan/netron/auth` oraz
`@omnitron-dev/titan/netron/transport/websocket` eksportują uzupełniające elementy
bezpieczeństwa:

| Eksport | Punkt wejścia | Rola |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturalne logowanie audytowe auth/RPC z zapisem do pliku lub pamięci |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Śledzenie sesji po stronie serwera oraz weryfikacja odwołania |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Dokładna weryfikacja nagłówka `Origin` dla żądań z przeglądarki uwierzytelnianych ciasteczkami |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Akceptacja zarówno ciasteczek HTTP-only, jak i tokenów `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Uwierzytelnianie uzgadniania połączenia (upgrade handshake) i ponowna weryfikacja poświadczeń WS przy każdym wywołaniu |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Powiązanie stałego kontekstu `AuthContext` z zaufanym transportem lokalnym (na przykład gniazdem Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Dekoratory strażników RLS oraz mapery kontekstu uwierzytelniania na kontekst RLS |

## ACL na poziomie serwisu a `@Auth` na poziomie metody {#class-level-vs-method-level}

:::warning{title="`@Auth` działa wyłącznie na poziomie metod w `v0.4.45`"}
**Nie** umieszczaj `@Auth(...)` na deklaracji klasy `@Service`: `@Auth` jest
typowany jako dekorator metody, a mechanizm autoryzacji Netron sprawdza wyłącznie
metadane `METHOD_AUTH` na poziomie metody (nigdy nie odczytuje `@Auth` z poziomu klasy ani
`AuthConfig.inherit` / `override`).
:::

Aby wymusić domyślną politykę dla wszystkich metod serwisu przy jednoczesnym nadpisywaniu
poszczególnych metod, zarejestruj listę ACL serwisu w `AuthorizationManager` (używając
`__override: true` w ACL metody, aby zastąpić ustawienie domyślne serwisu) oraz włącz
`authDefaultDeny: true` w `netron.configureAuth(...)` — lub przekaż
`{ authDefaultDeny: true }` bezpośrednio do `new AuthorizationManager(logger, { authDefaultDeny: true })`
dla samodzielnego sprawdzania ACL (wymaga to pasującej listy ACL przed pominięciem dla super-admina;
samodzielny `AuthorizationManager` nie analizuje dekoratorów metod):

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

## Instalowanie weryfikacji HTTP przed rozpoczęciem nasłuchiwania {#install-http-authority-before-listening}

Skonfiguruj natywne uwierzytelnianie oraz zabezpieczenia ciasteczek przed uruchomieniem transportu
HTTP. Nie ingeruj w prywatny potok middleware transportu z poziomu hooka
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

Serwer HTTP instaluje te bramki podczas wiązania węzła, przed wywołaniem `listen`, zarówno
dla wywołań pojedynczych, jak i wsadowych. Konfigurowanie zabezpieczeń HTTP po starcie
transportu jest odrzucane. Wyłączenie początkowego logowania z ochrony CSRF (double-submit) nie
zwalnia go z weryfikacji nagłówka `Origin`.

Opcja `httpSecurity.authenticateEndpoint` steruje wbudowanym punktem końcowym
`/netron/authenticate`. Domyślnie ma wartość `'enabled'` dla istniejących klientów. Aplikacje posiadające
własny natywny serwis logowania powinny ustawić ją na `'disabled'`: wbudowana ścieżka zwraca wówczas
kod 404 bez uruchamiania dostawcy poświadczeń ani zwracania kontekstu uwierzytelniania.
Gdy jest włączona, wymusza skonfigurowaną politykę `Origin`, nawet jeśli nie przesłano ciasteczka.
Lista wyjątków CSRF dla RPC nie zwalnia tego punktu końcowego z walidacji `Origin`.

Transport HTTP w Node odrzuca zadeklarowane lub strumieniowane ciała żądań przekraczające
`maxRequestSize` kodem HTTP 413 przed wywołaniem serwisu. Odrzucenie nie może wydostać się
poza wywołanie zwrotne żądania Node ani zakończyć działania serwera. Rozłączenie klienta anuluje również
oczekujący strumień odpowiedzi, w tym gdy odpowiedź staje się gotowa już po zamknięciu
połączenia.

Weryfikator poświadczeń może weryfikować nieprzejrzysty identyfikator sesji w bazie danych; JWT
nie jest wymagany. `AuthenticationManager` domyślnie buforuje zweryfikowane tokeny
(`60_000` ms TTL, `10_000` wpisów), wykonuje płytkie klonowanie `AuthContext` przy każdym dopuszczeniu
(`bindToken`), dzięki czemu dwa tokeny lub urządzenia współdzielące ten sam podmiot pozostają niezależne w
`contextTokens`, przekazuje rozstrzygnięte po stronie serwera `{ transport, serviceName, methodName }`
do `validateToken(token, target)` dla tokenów serwisowych o zasięgu metody oraz zwraca
`AuthenticationUnavailableError` (HTTP `503`), jeśli unieważnienie pamięci podręcznej zbiegnie się z
trwającym sprawdzeniem. Po unieważnieniu sesji w jej źródle wyczyść lokalną pamięć
podręczną na **każdej** obsługującej instancji (`netron.revokeToken` /
`netron.revokeUserSessions`, zatwierdzając zmianę w źródle przed unieważnieniem) —
lub wyłącz pamięć podręczną tokenów uwierzytelniania, jeśli odwołanie musi zadziałać od
najbliższego wywołania HTTP albo aktywnego WebSocket bez unieważniania między instancjami.
Wrażliwe przejścia stanów powinny ponownie sprawdzać własność sesji w ramach
tej samej transakcji, która zmienia poświadczenie.

Funkcje `issueTokens` oraz `clearTokens` publikują ciasteczka przez natywny zakres żądania.
Nigdy nie akceptuj metadanych wydawania tokenów ani `authContext` od klienta. Transport HTTP
odtwarza uprawnienia na podstawie zweryfikowanego poświadczenia. Serwis używający
`withAuthRLSContext` może odczytać bieżący zakres serwera przez
`getCurrentRLSAuthContext()`; wywołania anonimowe muszą otrzymać własny, pusty
zakres zamiast dziedziczyć otaczającego aktora.

## Błąd weryfikacji a awaria usługi {#verification-failure-versus-service-failure}

Odrzucone poświadczenie oraz niedostępny weryfikator poświadczeń mają różne
znaczenia. Dla tokenu, który weryfikator poprawnie sprawdził i odrzucił, zwróć standardowy
wynik nieprawidłowych poświadczeń. Rzuć `AuthenticationUnavailableError`
w przypadku awarii bazy danych, dostawcy tożsamości lub równoważnej infrastruktury weryfikacyjnej.
Natywny limit czasu uwierzytelniania korzysta z tego samego wyniku niedostępności.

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
`authentication_unavailable`; nie uruchamia procedury obsługi anonimowej ani nie czyści
ciasteczek. Rozróżnienie to jest zachowane w pojedynczych żądaniach oraz zarówno w sekwencyjnych,
jak i równoległych wywołaniach wsadowych. Pozwala to edytorowi zachować wersję roboczą podczas awarii bez
nadawania uprawnień na podstawie buforowanej tożsamości przeglądarki. Odpowiedź publiczna pomija
bazowy błąd bazy danych lub dostawcy.

## Semantyka błędów {#failure-semantics}

Ścieżka egzekwowania uprawnień w Netron rzuca zwykły wyjątek `TitanError` zawierający
**kod** błędu (a nie podklasy `AuthError`/`PermissionError`):

| Niepowodzenie                          | Rzucony wyjątek                              | Kod / Status                 |
| -------------------------------------- | -------------------------------------------- | ---------------------------- |
| Brak poświadczeń                       | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Nieprawidłowy token                    | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Uwierzytelniono, ale polityka odmówiła | `TitanError`                                 | `FORBIDDEN` / 403            |

Rozróżniaj błędy po **kodzie**, a nie po klasie — np.
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (lub status
HTTP 401/403). Klasy `AuthError` / `PermissionError` wprawdzie istnieją
w module błędów (obie rozszerzają `HttpError`, która rozszerza `TitanError`),
ale warstwa uwierzytelniania ich nie instancjonuje, więc `instanceof AuthError`
nie dopasuje rzuconego błędu uwierzytelniania.

## Antywzorce {#anti-patterns}

- **Sprawdzanie uprawnień w ciałach metod.** Niweczy sens frameworka polityk.
  Używaj `@Auth(...)`. Kontrole w kodzie duplikują polityki i z czasem
  rozjeżdżają się z resztą bazy kodu.
- **Pojedynczy super-zakres (`'admin'`).** Płaski model zakresów załamuje się
  wraz ze wzrostem projektu. Wybieraj zakresy hierarchiczne (`orders:*`,
  `orders:read`, `orders:write`), aby móc przyznawać minimalne wymagane
  uprawnienia.
- **Uwierzytelnianie jako jedyna kontrola.** Auth określa, *kto* może wywołać
  metodę. Nie mówi, *czy dane wejściowe są poprawne* ani *czy zasób znajduje
  się w odpowiednim stanie*. Łącz je z `@Validate` oraz walidacją domenową.
