---
sidebar_position: 4
id: "pl/titan/netron/authentication"
slug: "/pl/docs/titan/netron/authentication"
title: "Uwierzytelnianie"
description: "Zarządzanie uwierzytelnianiem i autoryzacją w Netron: AuthenticationManager, AuthorizationManager, BuiltInPolicies oraz AuthConfig."
locale: "pl"
canonicalId: "titan/netron/authentication"
canonicalSha256: "ebc5997c5e2a04e5"
---

# Uwierzytelnianie {#authentication}

:::info
Ta strona stanowi dokumentację referencyjną warstwy Netron dla `AuthConfig`,
PolicyEngine oraz biblioteki `BuiltInPolicies`. Aby zapoznać się z pełnym
systemem autoryzacji (gramatyką uprawnień, nadpisaniami per użytkownik,
mostkiem RLS i audytem), zacznij od
[Uwierzytelniania i autoryzacji](../../auth/index.md). Opis dekoratorów
fasady wyższego poziomu, które kompilują się do przedstawionej poniżej
postaci `@Auth({policies})`, znajdziesz w sekcji
[Uprawnienia → Zakresy](../../auth/permissions.md#scopes).
:::

Netron oddziela **uwierzytelnianie** (kim jest wywołujący?) od
**autoryzacji** (czy ten wywołujący ma prawo wykonać daną operację?). Dwa
menedżery, jeden współdzielony silnik polityk oraz komponowalne polityki.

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

Podczas uruchamiania aplikacji przekaż menedżery uwierzytelniania i autoryzacji do `netron.configureAuth`. [Samouczek dotyczący sesji](../../tutorial/03-auth.md#wire-the-module) łączy preset współdzielonych sesji z bazą PostgreSQL i podpina oba menedżery przed uruchomieniem nasłuchiwania HTTP.

## Jedna decyzja wywołania dla wszystkich transportów {#one-invocation-decision-across-transports}

Transport HTTP oraz trwałe transporty Netron korzystają z tej samej decyzji
autoryzacyjnej: najpierw zarejestrowane listy ACL usługi, następnie
zadeklarowane wymagania metody, a na końcu opcjonalne `authDefaultDeny`. Brak
menedżera uwierzytelniania lub autoryzacji nigdy nie wyłącza jawnie chronionej
metody. Skonfiguruj wymaganych dostawców tożsamości i polityk; żądania bez
wystarczających uprawnień są odrzucane przed wykonaniem metody.

Przy ustawieniu `authDefaultDeny: true` opublikowana metoda wymaga listy ACL
lub jawnej deklaracji autoryzacji. Samo `@Public()` oznacza jedynie
udostępnienie, a nie nadanie uprawnień. Celowy dostęp anonimowy należy
zadeklarować jawnie. Niedostępna instancja usługi lub brakujące metadane
autoryzacji skutkują błędem niedostępności usługi zamiast pominięcia
weryfikacji. Potok HTTP wymaga podczas konfiguracji loggera peera, aby
nieudane sprawdzenia trafiały na standardową ścieżkę diagnostyczną.

Wybór usługi następuje przed autoryzacją. Do ewaluacji list ACL i polityk
używana jest dokładna tożsamość opublikowanej usługi, w tym przy wywołaniach
wsadowych HTTP. Wybór konkretnej wersji nigdy nie powoduje sprawdzenia
uprawnień innej wersji.

## Przekazywanie wywołań przez bramę {#forwarding-through-a-gateway}

Publikacja zdalnego `Interface` w innym punkcie końcowym Netron tworzy
granicę delegacji. Zarejestruj listę ACL w `AuthorizationManager` dla
przekazywanej usługi lub metody w tej bramie. Netron sprawdza rzeczywistego
przychodzącego wywołującego względem tej listy ACL przed przekazaniem
wywołania; poświadczenia bramy wobec usługi nadrzędnej (upstream) nie
przyznają dostępu jej klientom. Brak listy ACL skutkuje odrzuceniem żądania,
włącznie z żądaniami anonimowymi oraz wyjątkami uwierzytelniania HTTP.
Cofnięcie listy ACL ma zastosowanie do kolejnych wywołań oraz operacji na
właściwościach w ramach istniejących połączeń.

Usługa nadrzędna nadal stosuje własne mechanizmy ochronne. Definicje przenoszą
ograniczenia transportowe, a nie wykonywalne polityki autoryzacji, dlatego
brama musi zadeklarować własną politykę delegacji. Zaufane wywołania lokalne
przez interfejs zachowują swój kontrakt wewnątrzprocesowy. Zaleca się
stosowanie wąskich uprawnień na poziomie metod oraz jawnych wersji usług.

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

To właśnie do tego kontekstu dopasowywane są polityki `AuthConfig` (`userId`,
`roles` oraz `permissions` są wymagane; `scopes`, `claims`, `token` i
`metadata` są opcjonalne).

## `@Auth(config)` — konfiguracja metody {#authconfig--configuring-a-method}

`AuthConfig` (z `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.51
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.51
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

Ta sama konfiguracja jest również akceptowana bezpośrednio w dekoratorze `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Wybierz jeden spójny styl dla całego projektu.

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
  // 21 built-in helpers in v0.4.51: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Odwołuj się do nich po nazwie w `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Nazwa polityki wynika z konwencji pokazanej w funkcji pomocniczej
(`role:admin`, `role:any:admin,support` itd.) — rejestracja ustawia nazwę
na podstawie logiki danego helpera.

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
Zwróć uwagę, że kontekst **nie** zawiera `context.args` (użyj
`context.method?.args`) ani **żadnego** mechanizmu wstrzykiwania zależności (DI) —
domknij w funkcji polityki potrzebne zależności. Wewnątrz dowolnej metody usługi
oznaczonej `@Public()` możesz odczytać zweryfikowane dane uwierzytelniania i
metadane żądania bieżącego wywołania za pomocą `getCurrentInvocationContext()`
z `@omnitron-dev/titan/netron`.

## Logowanie audytu, sesje, weryfikacja Origin oraz uwierzytelnianie WebSocket {#audit-sessions-origin-and-ws-auth}

Poza samym silnikiem polityk pakiety `@omnitron-dev/titan/netron/auth` oraz
`@omnitron-dev/titan/netron/transport/websocket` eksportują uzupełniające
komponenty bezpieczeństwa:

| Eksport | Punkt wejścia | Rola |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Strukturalne logowanie audytowe uwierzytelniania/RPC do pliku lub pamięci |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Śledzenie sesji po stronie serwera oraz weryfikacja unieważnień |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Ścisła weryfikacja `Origin` dla żądań z przeglądarki uwierzytelnianych ciasteczkami |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Akceptacja zarówno ciasteczek HTTP-only, jak i tokenów `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Uwierzytelnianie uzgodnień (handshake) uaktualnienia połączenia oraz ponowna walidacja poświadczeń WS przy każdym wywołaniu |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Powiązanie stałego kontekstu `AuthContext` z zaufanym transportem lokalnym (na przykład gniazdem Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Dekoratory strażników RLS oraz mapery kontekstu uwierzytelniania na kontekst RLS |

## Listy ACL na poziomie usługi a `@Auth` na poziomie metody {#class-level-vs-method-level}

:::warning{title="`@Auth` działa wyłącznie na poziomie metody w `v0.4.51`"}
**Nie** umieszczaj `@Auth(...)` na deklaracji klasy `@Service`: `@Auth` jest
otypowany jako dekorator metody, a mechanizm autoryzacji Netron sprawdza
wyłącznie metadane `METHOD_AUTH` na poziomie metody (nigdy nie odczytuje
`@Auth` na poziomie klasy ani `AuthConfig.inherit` / `override`).
:::

Aby wymusić domyślną politykę dla każdej metody usługi przy jednoczesnym
nadpisywaniu wybranych metod, zarejestruj listę ACL usługi w
`AuthorizationManager` (używając `__override: true` na liście ACL metody, aby
zastąpić wartość domyślną usługi) oraz włącz `authDefaultDeny: true` w
`NetronOptions` — poprzez `new Netron(logger, { authDefaultDeny: true })` lub
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(uwaga: `netron.configureAuth(...)` przyjmuje wyłącznie
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` i nie akceptuje
`authDefaultDeny`). W przypadku samodzielnego sprawdzania list ACL poza
`Netron`, przekaż `{ authDefaultDeny: true }` bezpośrednio do
`new AuthorizationManager(logger, { authDefaultDeny: true })` (wymaga to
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

## Instalacja mechanizmów autoryzacji HTTP przed rozpoczęciem nasłuchiwania {#install-http-authority-before-listening}

Skonfiguruj natywne uwierzytelnianie oraz zabezpieczenia ciasteczek przed
uruchomieniem transportu HTTP. Nie ingeruj w prywatny potok middleware
transportu z poziomu hooka `afterStart`: na tym etapie gniazdo może już
przyjmować żądania.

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
`listen`, zarówno dla pojedynczych wywołań, jak i wywołań wsadowych.
Konfigurowanie zabezpieczeń HTTP po uruchomieniu transportu jest odrzucane.
Wyłączenie początkowego logowania z ochrony CSRF opartej na double-submit nie
zwalnia go z bramki weryfikującej Origin.

`httpSecurity.authenticateEndpoint` steruje wbudowanym punktem końcowym
`/netron/authenticate`. Domyślnie ma wartość `'enabled'` z myślą o
istniejących klientach. Aplikacje posiadające własną natywną usługę logowania
powinny ustawić tę opcję na `'disabled'`: wbudowana trasa zwraca wtedy kod
404 bez uruchamiania dostawcy poświadczeń ani zwracania kontekstu
uwierzytelniania. Gdy opcja jest włączona, egzekwuje skonfigurowaną politykę
Origin nawet wtedy, gdy nie wysłano żadnego ciasteczka. Lista wyjątków CSRF
dla RPC nie zwalnia tego punktu końcowego z walidacji Origin.

Transport Node HTTP odrzuca zadeklarowane lub strumieniowane ciała żądań
przekraczające `maxRequestSize` kodem HTTP 413 przed wywołaniem usługi.
Odrzucenie nie może wydostać się poza callback żądania Node ani zakończyć
działania serwera. Rozłączenie klienta anuluje również oczekujący strumień
odpowiedzi, także wtedy, gdy odpowiedź stanie się gotowa już po zamknięciu
połączenia.

Weryfikator poświadczeń może rozpoznawać nieprzejrzystą (opaque) sesję w bazie
danych; JWT nie jest wymagany. `AuthenticationManager` domyślnie buforuje
zweryfikowane tokeny (`60_000` ms TTL, `10_000` wpisów), wykonuje płytkie
klonowanie `AuthContext` przy każdym przyjęciu (`bindToken`), dzięki czemu dwa
tokeny lub urządzenia współdzielące jednego użytkownika pozostają niezależne w
`contextTokens`, wywołuje `validateToken(token)` z surowym ciągiem znaków
tokenu oraz zwraca `AuthenticationUnavailableError` (HTTP `503`), jeśli
unieważnienie pamięci podręcznej wejdzie w wyścig z trwającym sprawdzaniem.
Po unieważnieniu sesji w jej źródle unieważnij lokalną pamięć podręczną na
**każdej** obsługującej instancji (`netron.revokeToken` /
`netron.revokeUserSessions`, zatwierdzając zmianę w źródle przed
unieważnieniem) — lub wyłącz pamięć podręczną tokenów uwierzytelniania, jeśli
unieważnienie musi zadziałać przy najbliższym wywołaniu HTTP lub aktywnego
połączenia WebSocket bez unieważniania między instancjami. Wrażliwe zmiany
stanu powinny ponownie sprawdzać własność sesji w tej samej transakcji, która
modyfikuje poświadczenie.

`issueTokens` oraz `clearTokens` publikują ciasteczka za pośrednictwem
natywnego zakresu żądania. Nigdy nie przyjmuj od klienta metadanych wydawania
tokenów ani `authContext`. Transport HTTP odtwarza uprawnienia ze
zweryfikowanego poświadczenia. Usługa korzystająca z `withAuthRLSContext` może
odczytać bieżący zakres serwera przez `getCurrentRLSAuthContext()`; wywołania
anonimowe muszą otrzymywać własny pusty zakres zamiast dziedziczyć otaczającego
aktora.

## Błąd weryfikacji a awaria usługi {#verification-failure-versus-service-failure}

Odrzucone poświadczenie oraz niedostępny weryfikator poświadczeń mają różne
znaczenie. Zwróć standardowy wynik nieprawidłowego poświadczenia dla tokenu,
który weryfikator poprawnie sprawdził i odrzucił. Rzuć
`AuthenticationUnavailableError` w przypadku awarii bazy danych, dostawcy
tożsamości lub równoważnej infrastruktury weryfikacyjnej. Ten sam wynik
niedostępności jest używany przy przekroczeniu limitu czasu natywnego
uwierzytelniania.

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
`authentication_unavailable`; nie uruchamia przy tym procedury obsługi dla
użytkowników anonimowych ani nie czyści ciasteczek. Rozróżnienie to jest
zachowane w pojedynczych żądaniach oraz w wywołaniach wsadowych — zarówno
sekwencyjnych, jak i równoległych. Pozwala to edytorowi zachować wersję
roboczą podczas awarii bez przyznawania uprawnień na podstawie buforowanej
tożsamości w przeglądarce. Publiczna odpowiedź pomija źródłowy błąd bazy
danych lub dostawcy.

## Semantyka błędów {#failure-semantics}

Ścieżka egzekwowania uprawnień w Netron rzuca zwykły wyjątek `TitanError` niosący
**kod** błędu (a nie podklasy `AuthError`/`PermissionError`):

| Błąd                                     | Rzucony wyjątek                              | Kod / Status                 |
| ---------------------------------------- | -------------------------------------------- | ---------------------------- |
| Brak poświadczeń                         | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Nieprawidłowy token                      | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Uwierzytelniono, ale polityka odmówiła   | `TitanError`                                 | `FORBIDDEN` / 403            |

Rozróżniaj błędy po **kodzie**, a nie po klasie — np.
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (albo po
statusie HTTP 401/403). Klasy `AuthError` / `PermissionError` rzeczywiście
istnieją w module błędów (obie rozszerzają `HttpError`, który rozszerza
`TitanError`), ale warstwa uwierzytelniania nie tworzy ich instancji, więc
`instanceof AuthError` nie dopasuje rzuconego błędu uwierzytelniania.

## Antywzorce {#anti-patterns}

- **Sprawdzanie uprawnień w ciele metod.** Niweczy sens frameworka polityk.
  Używaj `@Auth(...)`. Sprawdzenia bezpośrednio w metodach duplikują politykę i rozjeżdżają się
  z resztą bazy kodu.
- **Pojedynczy super-zakres (`'admin'`).** Płaski model zakresów załamuje się
  wraz ze wzrostem systemu. Preferuj zakresy hierarchiczne (`orders:*`,
  `orders:read`, `orders:write`), aby przyznawać minimalne wymagane uprawnienia.
- **Auth jako jedyna weryfikacja.** Auth określa, *kto* może wywołać metodę. Nie
  mówi jednak, *czy dane wejściowe są prawidłowe* ani *czy zasób jest
  w odpowiednim stanie*. Łącz je z `@Validate` oraz sprawdzeniami domenowymi.
