---
sidebar_position: 4
id: "pl/titan/netron/authentication"
slug: "/pl/docs/titan/netron/authentication"
title: "Uwierzytelnianie"
description: "Menedżery AuthenticationManager i AuthorizationManager, biblioteka BuiltInPolicies oraz konfiguracja AuthConfig."
locale: "pl"
canonicalId: "titan/netron/authentication"
canonicalSha256: "c2b89a9f809f6372"
---

# Uwierzytelnianie {#authentication}

:::info
Ta strona stanowi dokumentację referencyjną warstwy Netron dla `AuthConfig`,
PolicyEngine oraz biblioteki `BuiltInPolicies`. Aby zapoznać się z pełnym
przekrojem mechanizmów autoryzacji (gramatyka uprawnień, nadpisania na
poziomie użytkownika, mostek RLS, audyt), zacznij od sekcji
[Uwierzytelnianie i autoryzacja](../../auth/index.md). Wyższopoziomowe
dekoratory fasadowe kompilujące się do poniższej postaci `@Auth({policies})`
opisano w sekcji [Uprawnienia → Zakresy](../../auth/permissions.md#scopes).
:::

Netron rozdziela **uwierzytelnianie** (kim jest wywołujący?) od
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

| Menedżer                 | Zadanie                                                         |
| ------------------------ | --------------------------------------------------------------- |
| `AuthenticationManager`  | Walidacja poświadczeń, utworzenie kontekstu uwierzytelnienia    |
| `AuthorizationManager`   | Ewaluacja polityk względem kontekstu uwierzytelnienia         |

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

Podczas uruchamiania aplikacji przekaż menedżery uwierzytelniania i autoryzacji do `netron.configureAuth`. [Samouczek dotyczący sesji](../../tutorial/03-auth.md#wire-the-module) łączy preset współdzielonej sesji z bazą PostgreSQL i podpina oba menedżery przed uruchomieniem nasłuchu HTTP.

## Jedna decyzja wywołania we wszystkich transportach {#one-invocation-decision-across-transports}

Transport HTTP oraz trwałe transporty Netron stosują tę samą decyzję autoryzacyjną:
najpierw zarejestrowane listy ACL usługi, następnie zadeklarowane wymagania
metody, a na końcu opcjonalne `authDefaultDeny`. Brak menedżera uwierzytelniania
lub autoryzacji nigdy nie wyłącza jawnie chronionej metody. Skonfiguruj wymaganych
dostawców tożsamości i polityk; żądania bez wystarczających uprawnień są
odrzucane przed wykonaniem metody.

Przy `authDefaultDeny: true` opublikowana metoda wymaga listy ACL lub jawnej
deklaracji autoryzacji. Samo `@Public()` oznacza wystawienie na zewnątrz, a nie
uprawnienie. Zamierzony dostęp anonimowy należy zadeklarować jawnie. Niedostępna
instancja usługi lub brakujące metadane autoryzacji skutkują błędem
niedostępności usługi zamiast pominięcia weryfikacji. Potok HTTP wymaga podczas
konfiguracji loggera peer, aby odrzucone sprawdzenia trafiały na standardową
ścieżkę diagnostyczną.

Wybór usługi następuje przed autoryzacją. Do ewaluacji list ACL i polityk
używana jest dokładnie opublikowana tożsamość usługi, włącznie z wsadowymi
wywołaniami HTTP. Wybór jednej wersji nigdy nie powoduje ewaluacji uprawnień
innej wersji.

## Przekazywanie ruchu przez bramkę {#forwarding-through-a-gateway}

Opublikowanie zdalnego `Interface` w innym punkcie końcowym Netron tworzy
granicę delegacji. Zarejestruj listę ACL w `AuthorizationManager` dla
przekazywanej usługi lub metody w tej bramce. Netron sprawdza rzeczywistego
przychodzącego wywołującego względem tej listy ACL przed przekazaniem żądania;
poświadczenia upstream samej bramki nie przyznają dostępu jej klientom.
Brakująca lista ACL powoduje odrzucenie żądania, w tym żądań anonimowych oraz
wyjątków uwierzytelniania HTTP. Unieważnienie listy ACL obowiązuje dla kolejnych
wywołań oraz operacji na właściwościach w ramach istniejących połączeń.

Usługa upstream nadal stosuje własne strażniki. Definicje przenoszą ograniczenia
transportowe, a nie wykonywalne polityki autoryzacji, dlatego bramka musi
zadeklarować własną politykę delegacji. Zaufane wywołania lokalne przez interfejs
zachowują swój kontrakt wewnątrzprocesowy. Preferuj wąskie uprawnienia dla
metod i jawne wersje usług.

## Kontekst uwierzytelnienia {#auth-context}

Każde uwierzytelnione wywołanie niesie ze sobą kontekst uwierzytelnienia zawierający:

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

To właśnie względem tego kontekstu dopasowywane są polityki `AuthConfig`.
(Pola `userId`, `roles` oraz `permissions` są wymagane; pole `scopes` jest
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

Ta sama konfiguracja jest również akceptowana bezpośrednio przez `@Public`:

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

Nazwa polityki jest zgodna z konwencją pokazaną w funkcji pomocniczej
(`role:admin`, `role:any:admin,support` itd.) — rejestracja nadaje nazwę
na podstawie logiki danego helpera.

## Niestandardowe polityki {#custom-policies}

Polityka jest obiektem typu `PolicyDefinition`:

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
Zwróć uwagę, że **nie** istnieje `context.args` (użyj `context.method?.args`) i na
kontekście **nie** ma punktu zaczepienia DI — domknij w funkcji zależności
potrzebne Twojej polityce. Dokładne definicje typów znajdują się w plikach
`netron/auth/policy-engine.ts` oraz `netron/auth/types.ts`.

## Poziom klasy a poziom metody {#class-level-vs-method-level}

Działają oba podejścia; deklaracja na poziomie metody nadpisuje deklarację na
poziomie klasy dla tej konkretnej metody:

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

Użyj flag `inherit` / `override` w `AuthConfig`, aby sterować semantyką
łączenia w bardziej szczegółowych przypadkach.

## Instalacja reguł autoryzacji HTTP przed rozpoczęciem nasłuchu {#install-http-authority-before-listening}

Skonfiguruj natywne uwierzytelnianie i zabezpieczenia ciasteczek przed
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

Serwer HTTP instaluje te bramki podczas wiązania peer, przed wywołaniem
`listen`, zarówno dla wywołań pojedynczych, jak i wsadowych. Konfigurowanie
zabezpieczeń HTTP po uruchomieniu transportu jest odrzucane. Wyłączenie
początkowego logowania z podwójnej weryfikacji CSRF (double-submit) nie zwalnia
go z bramki weryfikującej nagłówek Origin.

`httpSecurity.authenticateEndpoint` steruje wbudowanym punktem końcowym
`/netron/authenticate`. Domyślnie ma wartość `'enabled'` dla istniejących
klientów. Aplikacje posiadające własną natywną usługę logowania powinny ustawić
`'disabled'`: wbudowana trasa zwraca wówczas kod 404 bez uruchamiania dostawcy
poświadczeń ani zwracania kontekstu uwierzytelnienia. Gdy punkt ten jest
włączony, wymusza skonfigurowaną politykę Origin nawet wtedy, gdy nie wysłano
żadnego ciasteczka. Lista wyjątków CSRF dla RPC nie zwalnia tego punktu
końcowego z walidacji Origin.

Transport Node HTTP odrzuca zadeklarowane lub strumieniowane ciała żądań
przekraczające `maxRequestSize` kodem HTTP 413 przed wywołaniem usługi.
Odrzucenie nie może wydostać się poza wywołanie zwrotne żądania Node ani
zakończyć działania serwera. Rozłączenie klienta anuluje również oczekujący
strumień odpowiedzi, także wtedy, gdy odpowiedź stanie się gotowa już po
zamknięciu połączenia.

Weryfikator poświadczeń może rozwiązywać nieprzezroczystą sesję względem bazy
danych; token JWT nie jest wymagany. Wyłącz pamięć podręczną tokenów
uwierzytelniania, jeśli unieważnienie roli lub sesji musi zadziałać już przy
kolejnym żądaniu, a nie ma jawnego protokołu unieważniania pamięci podręcznej.
Wrażliwe przejścia stanów powinny ponownie sprawdzać własność sesji w ramach
tej samej transakcji, która zmienia poświadczenie.

`issueTokens` i `clearTokens` publikują ciasteczka przez natywny zakres żądania.
Nigdy nie akceptuj od klienta metadanych wydawania tokenów ani `authContext`.
Transport HTTP odtwarza uprawnienia na podstawie zweryfikowanego poświadczenia.
Usługa korzystająca z `withAuthRLSContext` może odczytać bieżący zakres serwera
przez `getCurrentRLSAuthContext()`; wywołania anonimowe muszą otrzymać własny
pusty zakres zamiast dziedziczyć otaczającego aktora.

## Błąd weryfikacji a awaria usługi {#verification-failure-versus-service-failure}

Odrzucone poświadczenie i niedostępny weryfikator poświadczeń mają różne
znaczenie. Zwróć standardowy wynik nieprawidłowego poświadczenia dla tokena,
który weryfikator poprawnie sprawdził i odrzucił. Rzuć
`AuthenticationUnavailableError` w przypadku awarii bazy danych, dostawcy
tożsamości lub równoważnej infrastruktury weryfikującej. Natywny limit czasu
uwierzytelniania zwraca ten sam wynik niedostępności.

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
`authentication_unavailable`; nie wykonuje obsługi anonimowej ani nie czyści
ciasteczek. To rozróżnienie jest zachowane w pojedynczych żądaniach oraz
zarówno w sekwencyjnych, jak i równoległych wywołaniach wsadowych. Pozwala to
edytorowi zachować wersję roboczą podczas awarii bez przyznawania uprawnień na
podstawie zapisanej w przeglądarce tożsamości. Odpowiedź publiczna pomija
źródłowy błąd bazy danych lub dostawcy.

## Semantyka błędów {#failure-semantics}

Ścieżka egzekwowania uprawnień w Netron rzuca zwykły `TitanError` niosący
**kod** błędu (a nie podklasy `AuthError`/`PermissionError`):

| Błąd                                   | Rzucany wyjątek                              | Kod / Status                 |
| -------------------------------------- | -------------------------------------------- | ---------------------------- |
| Brak poświadczeń                       | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Nieprawidłowy token                    | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Uwierzytelniony, ale polityka odmówiła | `TitanError`                                 | `FORBIDDEN` / 403            |

Rozróżniaj błędy po **kodzie**, a nie po klasie — np.
`err.code === ErrorCode.UNAUTHORIZED` vs `ErrorCode.FORBIDDEN` (lub po
statusie HTTP 401/403). Klasy `AuthError` / `PermissionError` co prawda istnieją
w module błędów (obie dziedziczą po `HttpError`, który dziedziczy po
`TitanError`), ale warstwa uwierzytelniania ich nie tworzy, więc
`instanceof AuthError` nie dopasuje rzuconego błędu uwierzytelniania.

## Antywzorce {#anti-patterns}

- **Sprawdzanie uprawnień w ciele metod.** Niweczy działanie frameworka polityk.
  Używaj `@Auth(...)`. Sprawdzenia w treści metod duplikują logikę polityk i
  rozjeżdżają się z resztą bazy kodu.
- **Pojedynczy super-zakres (`'admin'`).** Płaski model zakresów załamuje się
  wraz ze wzrostem systemu. Preferuj hierarchiczne zakresy (`orders:*`,
  `orders:read`, `orders:write`), aby móc przyznawać najmniejsze potrzebne
  uprawnienia.
- **Uwierzytelnianie i autoryzacja jako jedyna kontrola.** Mechanizmy auth mówią
  *kto* może wywołać metodę. Nie mówią, *czy dane wejściowe są poprawne* ani
  *czy zasób znajduje się we właściwym stanie*. Łącz je z `@Validate` i
  sprawdzeniami domenowymi.
