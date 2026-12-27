---
sidebar_position: 14
id: "pl/omnitron/auth-rbac"
slug: "/pl/docs/omnitron/auth-rbac"
title: "Uwierzytelnianie i RBAC"
description: "Uwierzytelnianie, sesje, JWT, role RBAC, propagacja kontekstu RLS."
locale: "pl"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9c26c97a05c68721"
---

# Uwierzytelnianie i RBAC {#auth-rbac}

:::info
Ta strona opisuje powierzchnię uwierzytelniania i autoryzacji z perspektywy **operatora**
(CLI, aplikacja webowa, MCP, komunikacja service-to-service). Aby zapoznać się
z niezależnymi od frameworka prymitywami autoryzacji (gramatyka uprawnień,
nadpisania per użytkownik, warunki ABAC, mostek RLS, dziennik audytu),
zacznij od [Uwierzytelniania i autoryzacji](../auth/index.md).
:::

Omnitron uwierzytelnia operatorów (ludzi) oraz tożsamości maszynowe na płaszczyźnie sterowania. Dokument [Dostęp do Console](./access.md) opisuje zaimplementowany przepływ zarządzania kontami współdzielony przez aplikację webową i CLI. Poniższe przykłady dotyczące tożsamości użytkownika końcowego są wzorcami integracji aplikacji; nie są to dodatkowe metody logowania do Console.

## Trzy powierzchnie tożsamości {#three-identity-surfaces}

| Powierzchnia | Źródło zaufania | Przepływ uwierzytelniania |
| ------------ | --------------- | ------------------------- |
| Lokalne CLI | Uprawnienia plików na poziomie systemu operacyjnego (gniazdo Unix `0o600`) | Niejawny administrator — JWT nie jest wymagany |
| Aplikacja webowa / zdalne CLI | JWT wystawiony przez `OmnitronAuth.signIn` | Partner uwierzytelniony tokenem; bieżące uprawnienia są sprawdzane przy każdym wywołaniu |
| Service-to-service (klaster, flota, synchronizacja) | Sekret podpisujący specyficzny dla węzła, osiągany przez zarejestrowane połączenie SSH | Krótkożyjący JWT `service_role` na uwierzytelnionym partnerze |

Aplikacje w Twoim ekosystemie dodają **czwartą** powierzchnię — użytkowników
końcowych uwierzytelniających się w jednej z Twoich aplikacji. Zalecany
wzorzec (stosowany w referencyjnym wdrożeniu produkcyjnym) to:

| Twoja powierzchnia | Źródło zaufania | Przepływ uwierzytelniania |
| ------------------ | --------------- | ------------------------- |
| Wywołania HTTP / WS użytkownika końcowego | JWT wystawiony przez *Twoją* aplikację tożsamości | Ten sam JWT weryfikowany przez każdą aplikację w rozgłoszeniu (fan-out) |

## Trzy role RBAC {#three-rbac-roles}

| Rola | Dziedziczy | Co może robić |
| ---- | ---------- | ------------- |
| `viewer` | — | Tylko odczyt: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + cykl życia: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + dowolne wykonanie poleceń, SSH, automatyzacja, shutdown / reloadConfig / secrets / setMetricsEnabled |

Przyjmowanie danych replikacji oraz potwierdzenia skrzynki nadawczej (outbox) wymagają
uprawnień administratora lub usługi. Operatorzy mogą sprawdzać diagnostykę, ale nie
mogą fałszować dowodów trwałości ani zwalniać kolejkowanych rekordów.

Metody deklarują jawne listy ról za pomocą `VIEWER_ROLES`, `OPERATOR_ROLES` i `ADMIN_ROLES`. Współdzielona hierarchia w `@omnitron-dev/access/roles` obsługuje również bieżące sprawdzenia podmiotu (principal) na granicach kont i terminali. Nieznane role nie otrzymują żadnych niejawnych uprawnień.

Walidacja ludzkich tokenów na węźle master odczytuje bieżącą rolę konta z PostgreSQL. Oświadczenie (claim) roli ze starego JWT nie może zachować zdegradowanej roli. `OmnitronAccess.describe()` wyprowadza katalog UI z dekoratorów działających usług oraz reguł autoryzacji Titan. Zobacz [zachowanie przy unieważnianiu](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Zobacz [Powierzchnia Demona / RPC](./daemon.md#rpc-surface--omnitrondaemon-service),
aby uzyskać pełną mapę ról dla poszczególnych metod.

## Współdzielony JWT w aplikacjach typu fan-out {#shared-jwt-across-fan-out-apps}

Jeden właściciel tożsamości wystawia tokeny użytkowników; każdy backend weryfikuje ich
podpis i odpytuje właściciela o bieżącą sesję oraz uprawnienia. Sama ważność podpisu
nie ustanawia bieżącego upoważnienia. Trzymaj poświadczenia ludzkie i usługowe pod
jawną kontrolą wystawcy i izoluj poświadczenia podpisujące według granic zaufania.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Wzorzec współdzielonej fabryki uwierzytelniania {#shared-auth-factory-pattern}

Użyj dostarczonego [presetu shared-session](../titan/modules/shared-session.md)
i dostarcz własny adapter `sessionAuthority(sessionId, userId)` należący do aplikacji.
Właściciel odczytuje swoją bazę danych bezpośrednio; pozostałe backendy wywołują chronioną
usługę `SessionAuthority`. Współdziel okablowanie rozruchowe (bootstrap wiring) w jednym
pakiecie przestrzeni roboczej, zachowując definicje polityk w bezpiecznej dla przeglądarki warstwie Access.

Tryb zgodności rejestru obsługuje `sessionRedis` i `sessionLookup`, ale nigdy
nie przywraca wpisów pamięci podręcznej automatycznie. Przywracanie z pamięci
podręcznej i unieważnianie muszą współdzielić protokół serializacji. Trafienie
w Redis nie dowodzi, że nowsze unieważnienie w bazie danych lub zmiana uprawnień
zostały rozpropagowane.

## Autorytet aplikacji bez duplikowania silników polityk {#application-authority-without-duplicate-policy-engines}

Rozdziel trzy odpowiedzialności:

- **Access** ocenia klucze uprawnień, hierarchię ról systemowych i polityki sesji.
- **Titan / Titan Auth** walidują poświadczenia, ustalają bieżący autorytet, izolują
  kontekst wywołania i egzekwują dopuszczenie transportu oraz metody.
- **Aplikacja** jest właścicielem swoich rekordów kont, przypisań i zasobów. Jej
  kanoniczny adapter odczytuje spójną migawkę bazy danych i korzysta ze współdzielonych
  predykatów; kontrolki CLI i przeglądarki konsumują ten autorytet.

Wielokrotnego użytku rola uprawnień aplikacji powinna odwoływać się do definicji,
a nie kopiować swoich uprawnień do każdego konta. Oddziel rangę systemową od takich
definicji: zmiana nazwy niestandardowej roli nie może tworzyć tożsamości usługowej ani
warstwy administracyjnej. Sumuj mające zastosowanie uprawnienia, ale wymagaj spełnienia
**wszystkich** mających zastosowanie polityk sesji. Brakujące przypisane definicje
muszą blokować dostęp, zamiast po cichu usuwać ograniczenia.

Serializuj wrażliwe zmiany przypisań wraz z bieżącymi definicjami aktora, celu
i ról. Zweryfikuj pułap delegacji (delegation ceiling) i zatwierdź rekord audytu
w tej samej [transakcji bazodanowej Titan](../titan/modules/database.mdx). Formularz
powinien przenosić wersję lub przypisania, które edytował, aby współbieżne zmiany
zwracały konflikt zamiast nadpisywać pracę innego administratora.

Rotacja tokenów odświeżania, przedłużanie sesji oraz wystawianie tokenów dostępu
również należą do jednej transakcji. Błąd podpisywania lub magazynu autorytetu musi
zachować przedstawione poświadczenie odświeżania. Repozytoria dołączają do kontekstu
transakcji Titan, który deleguje obsługę transakcji/punktów zapisu (savepoint) do
Kysera; nie mogą one rozpoczynać niezależnej transakcji wewnątrz operacji. Aktualizuj
pamięci podręczne zgodności po zatwierdzeniu transakcji i trzymaj je z dala od
decyzji autoryzacyjnych.

Są to wymagania integracyjne po stronie aplikacji. Preset shared-session nie tworzy
schematu przypisań ról aplikacji, magazynu tokenów odświeżania ani edytora.

## Aktywacja aktualizacji autoryzacji {#activate-an-authorization-update}

Traktuj kontroler, rezydującego właściciela wykonania (resident execution owner)
oraz środowiska uruchomieniowe aplikacji jako osobne artefakty. Udane przekazanie
(handoff) backendu aktualizuje kontroler; nie zastępuje kodu załadowanego już przez
właściciela ani przez aplikację. Sprawdź każdy artefakt przed ogłoszeniem wdrożenia
bezpieczeństwa za zakończone. Restart właściciela wymaga okna serwisowego aplikacji;
nie wnioskuj o aktualizacji właściciela bez przerwy w działaniu na podstawie flagi
`handoffSupported`.

W przypadku współdzielonego autorytetu sesji najpierw zastosuj zgodne addytywne
zmiany schematu, a następnie zaktualizuj autorytet, jego konsumentów oraz interfejs
zarządzania kontami. Skonfiguruj punkt końcowy autorytetu jawnie. Nadaj równoległym
klientom Netron unikalne tożsamości routingu; współdzielona etykieta diagnostyczna
nie jest tożsamością. Przed uruchomieniem artefaktu upewnij się, że jego adapter
rozruchowy oraz aplikacja rozwiązują to samo środowisko uruchomieniowe Titan.

Porównaj `omnitron access show --json` z widokiem **Access** w Console, pamiętając
o różnicy ich tożsamości: lokalne gniazdo przeznaczone wyłącznie dla właściciela
przyznaje lokalne uprawnienia administracyjne, podczas gdy przeglądarka ma rolę
zalogowanego konta. Zweryfikuj role viewer i operator za pośrednictwem rzeczywistego
transportu tokenowego, w tym bezpośrednie wywołania zabronionych metod. Samo ukrycie
elementu nawigacji nie stanowi sprawdzenia uprawnień. Zmień rolę konta testowego
w trakcie aktywnego połączenia i zweryfikuj unieważnienie sesji; po zakończeniu testu
usuń tymczasowe konto wraz z jego sesjami.

Zachowaj kolumny addytywne podczas wycofywania kodu (rollback). Gdy nowe przypisania
uprawnień lub ograniczenia sesji zostaną już użyte, starszy artefakt, który je
ignoruje, nie jest bezpiecznym celem wycofania, nawet jeśli potrafi odczytać schemat.
Przed przywróceniem starszej wersji sprawdź zarówno zgodność danych, jak i semantykę
autoryzacji.

## Pamięć podręczna tokenów {#token-cache}

Preset shared-session oraz demon Omnitron wyłączają buforowanie wyników
uwierzytelniania. Weryfikacja podpisu może być buforowana niezależnie. Netron
ponownie waliduje trwałych partnerów uwierzytelnionych tokenem przed każdym wywołaniem,
dzięki czemu zmiana roli na żywo dociera do bramki metody bez ponownego łączenia.
Czas wygaśnięcia ogranicza również buforowane wyniki, gdy inna aplikacja jawnie
włączy buforowanie.

Błędy magazynu autorytetu nadal zwracają status 503. Nie zezwalają one na
przestarzałą autoryzację. Operacje w trakcie wykonania zachowują kontekst, z którym
zostały dopuszczone; krytyczne mutacje muszą dodatkowo stosować sprawdzenia własności
i autorytetu na poziomie transakcji.

## Powiązanie tokenu przez `cnf.fp` {#token-binding-via-cnffp}

Standardowe uwierzytelnianie JWT ma jedną słabość: skradziony krótkożyjący
token działa aż do wygaśnięcia. **`cnf.fp` wiąże JWT z łańcuchem odświeżania** —
jeśli łańcuch ulegnie rotacji lub unieważnieniu, JWT staje się natychmiast
nieważny, jeszcze przed upływem czasu wygaśnięcia.

Jak to działa:

1. Aplikacja tożsamości wystawia token odświeżania i zapisuje jego identyfikator `rtid`.
2. Podczas tworzenia dostępowego JWT umieszcza
   `cnf.fp = HMAC(secret, rtid)` w oświadczeniach (claims) JWT.
3. Każdy backend, po zweryfikowaniu podpisu i sesji, dodatkowo:
   a. Odczytuje **aktualnie aktywny** identyfikator tokenu odświeżania sesji
      z kanonicznej migawki autorytetu.
   b. Oblicza `HMAC(secret, currentRtid)`.
   c. Jeśli `cnf.fp` nie pasuje → odrzuca żądanie z kodem 401.

Rezultat: jeśli łańcuch odświeżania ulegnie rotacji (użytkownik zalogował się
gdzie indziej) lub unieważnieniu (użytkownik zmienił hasło), JWT natychmiast
przestaje działać bez czekania na `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Sekret HMAC jest konwencjonalnie taki sam jak klucz podpisujący JWT — to
jedna powierzchnia rotacji obsługiwana przez mechanizm `kid`.

## Rotacja tokenów odświeżania {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

Tokeny odświeżania są **jednorazowego użytku** — użycie `rtid_N` unieważnia go
i generuje `rtid_N+1`. Ponowne użycie starego tokenu odświeżania jest silnym
sygnałem kradzieży tokenu.

## Wielokluczowa weryfikacja JWT (rotacja bez przestoju) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Podczas wystawiania ustaw `kid: 'k2025-04'` w nagłówku JWT. Weryfikatory
wybierają pasujący klucz na podstawie `kid`. Rotacja przebiega następująco:

1. Dodaj nowy klucz pod nowym `kid`.
2. Zacznij podpisywać nowym `kid` (wszędzie — skoordynowane wdrożenie).
3. Poczekaj, aż wszystkie tokeny podpisane starym kluczem wygasną (`exp`).
4. Usuń stary klucz z `verificationKeys`.

Zero przestojów, zero wymuszonych wylogowań.

## Propagacja kontekstu RLS {#rls-context-propagation}

Menedżer uwierzytelniania Netron wypełnia `authContext` w metadanych
wywołania; **wrapper wywołania** mapuje to na zakres RLS w kysera,
dzięki czemu polityki Postgres widzą właściwe zmienne sesyjne.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Uwierzytelnione wywołanie instaluje swój kontekst RLS na czas trwania wywołania. Repozytoria skonfigurowane z wtyczką RLS Kysera odczytują ten kontekst. Ten wrapper przepuszcza wywołania bez kontekstu uwierzytelniania dalej do publicznych metod aplikacji i polityk bazy danych.

:::note{title="Jeden wrapper, dwa miejsca, które go stosują"}
`transport/http/server.ts` stosuje go dla każdego żądania. Każdy transport
gniazdowy — WebSocket, TCP, Unix — przekazuje wywołania przez `remote-peer.ts`,
który stosuje go dla każdego wywołania w gałęzi `CALL` i buduje mapę metadanych
o tym samym kształcie, dzięki czemu wrapper napisany pod HTTP działa bez zmian.

Jeszcze do niedawna istniała tylko połowa HTTP, a wywołanie przychodzące przez
WebSocket działało **bez kontekstu RLS**. Kończyło się to bezpiecznym zamknięciem
(fail-closed), a nie otwarciem — kysera nadaje zapytaniom `SELECT` niemożliwy do
spełnienia predykat i sprawia, że `UPDATE` / `DELETE` nie dotykają żadnych wierszy —
przez co objawiało się to jako strona czasu rzeczywistego, która była po prostu
pusta, i dlatego przetrwało tak długo: błędna odpowiedź wyglądała jak brak danych,
a nie błąd.
:::

## Wzorce hierarchii ról dla RBAC użytkowników końcowych {#role-hierarchy-patterns-for-end-user-rbac}

Dla własnego systemu ról aplikacji (odrębnego od powyższych ról operatora)
zadeklaruj hierarchię i pozwól funkcjom bibliotecznym obsłużyć pierwszeństwo:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Scentralizowana hierarchia = brak doraźnych sprawdzeń dla poszczególnych funkcji.
Warstwowa widoczność (wyniki wyszukiwania, widoki profili) oraz warstwowa
moderacja (kto może kogo zbanować) komponują się z tych prymitywów.

## Endpointy anonimowe i międzyusługowe {#anonymous-and-service-to-service-endpoints}

Trzy warianty uwierzytelniania dla metod:

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

Ścieżka master-do-węzła jest zaimplementowana w `cluster/mesh-link.ts` oraz `cluster/slave-connector.ts`. Wykorzystuje zarejestrowane połączenie SSH węzła do pobrania jego sekretu podpisującego, wystawia token JWT HS256 z wystawcą `omnitron` i rolą `service_role` (domyślny czas życia to pięć minut), a następnie uwierzytelnia trwałe połączenie równorzędne (peer). Każda procedura RPC musi jawnie zezwalać na tę tożsamość. Stałe `CONTROL_PLANE_ROLES` oraz `CONTROL_PLANE_READ_ROLES` pozwalają wielokrotnie wykorzystywać to rozróżnienie.

Tożsamość maszynowa znajduje się poza hierarchią ról ludzkich. Nie zapewnia dostępu administracyjnego do kont ani interaktywnych sesji SSH. Nie twórz konta użytkownika z rolą `service_role`, nie używaj ponownie sesji Console jako poświadczeń maszynowych ani nie wnioskuj o dostępie maszynowym na podstawie rangi roli.

## Wzorzec klucza API (dla integracji bezinterfejsowych) {#api-key-pattern-for-headless-integrations}

Dla agentów CI, integracji partnerskich lub klientów skryptowych, którzy
nie powinni przechodzić przez interaktywne logowanie:

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Następnie w menedżerze uwierzytelniania akceptuj zarówno JWT, jak i klucz API:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

Klucze API posiadają własną listę zakresów — węższą niż role JWT —
dzięki czemu skompromitowany klucz otwiera tylko te drzwi, do których przyznano mu dostęp.

## Drugi składnik uwierzytelniania TOTP / WebAuthn {#totp--webauthn-second-factor}

W przypadku użytkowników (szczególnie administratorów) wymagaj drugiego składnika
podczas logowania:

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / klucze dostępu (passkeys) są silniejsze; kształt przepływu pozostaje taki sam.

Console nie ma obecnie przepływu rejestracji ani weryfikacji MFA. Przechowywane pola `totpEnabled` / `pgpEnabled` go nie implementują. `requiresMfa` nie jest egzekwowaną opcją RPC w Titan. Przyszła bramka drugiego składnika musi weryfikować dowód po stronie serwera, powiązać go z bieżącą sesją i egzekwować go na współdzielonej ścieżce autoryzacji, zanim interfejs użytkownika będzie mógł go udostępniać.

## Odzyskiwanie powiązanego konta jako właściciel instalacji {#installation-owner-recovery}

Zanim utracisz dostęp, oddaj instalację do użytku, powiąż konto aplikacji i zarejestruj właściciela w Console. Przechowuj kody odzyskiwania offline oddzielnie od klucza dostępu (passkey). Odzyskiwanie jest dostępne dla tej konkretnej instalacji oraz powiązanego konta.

Podczas odzyskiwania właściciel sprawdza konto i operację w Console, a następnie potwierdza je kluczem dostępu oraz jednym nieużytym kodem. Aplikacja otrzymuje nowe hasło, unieważnia istniejące sesje konta i zapisuje wynik w tej samej transakcji. Po utraconej odpowiedzi repliki aplikacji mogą odczytać podpisane potwierdzenie pierwotnej operacji. Anulowanie musi uwzględniać zmianę, którą aplikacja już zatwierdziła. [Integracja aplikacji](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protokół uruchomienia i odzyskiwania](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Uwierzytelnianie w połączeniach WebSocket {#auth-in-websockets}

Uwierzytelnianie WS jest weryfikowane wyłącznie przy **żądaniu aktualizacji protokołu (upgrade request)**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Po aktualizacji połączenia Netron przechowuje poświadczenia prywatnie i ponownie weryfikuje
ich uprawnienia przed każdym wywołaniem. Zmienione role docierają do bramki metody; unieważnione
lub wygasłe poświadczenia są odrzucane. Poświadczenia uwierzytelniające nigdy nie są ujawniane
w serializowanym kontekście.

W przypadku rotacji tokena podczas otwartego gniazda: klient otrzymuje
powiadomienie push `token.expiring-soon`, odświeża token przez HTTP i ponownie
nawiązuje połączenie WS. Aplikacja może również użyć jawnie włączonego zadania uwierzytelniania;
aplikacje oparte wyłącznie na plikach cookie HTTP powinny zachować swój ustalony przepływ odświeżania.

## Prywatna pamięć uruchomieniowa {#private-runtime-storage}

W systemach POSIX katalogi uruchomieniowe są zabezpieczane uprawnieniami `0700`, a pliki stanu,
kopii zapasowych i dziennika — uprawnieniami `0600`. Zabezpieczanie otwiera cel bez podążania za końcowym dowiązaniem symbolicznym,
sprawdza jego typ i właściciela, zmienia uprawnienia na tym otwartym pliku i weryfikuje
wynik. Współdzielone pliki z dowiązaniami twardymi oraz niezgodni właściciele są odrzucani. Nieudana
zmiana uprawnień oznacza błąd operacji, a nie udaną niezabezpieczoną kopię zapasową.

Plik główny musi istnieć. Brak opcjonalnych plików towarzyszących SQLite `-wal`/`-shm` jest
dozwolony; inne błędy dostępu są propagowane dalej. Nie używaj dowiązań symbolicznych jako zamienników
prywatnych plików uruchomieniowych. Te sprawdzenia są specyficzne dla POSIX; wdrożenia w systemie Windows wymagają
równoważnej polityki ACL ograniczonej wyłącznie do właściciela. Nie zamieniają one zapisywalnego katalogu nadrzędnego
w piaskownicę chroniącą przed uprzywilejowanym procesem lokalnym.

## Logowanie audytowe {#audit-logging}

Demon zapisuje zdarzenia płaszczyzny sterowania za pośrednictwem `AuditService`. Bieżące pola przesyłowe to `action`, `resourceType`, `resourceId` oraz `details`; tożsamość aktora pochodzi z kontekstu żądania. Zdarzenia można przeglądać na stronie **Audit** w Console lub za pomocą polecenia `omnitron audit`.

Tworzenie kont, zmiany ról i unieważnianie sesji zapisują swoje wiersze audytu w tej samej transakcji PostgreSQL co mutacja. Błąd audytu powoduje ich wycofanie. Interaktywne SSH wymaga pomyślnego zapisu audytu przed zmianą zaufania hosta lub otwarciem sesji; zakończenie cyklu życia odbywa się w trybie best-effort. Wiele starszych ścieżek operacyjnych nadal stosuje audyt best-effort, aby zachować dostępność. Gwarancje te różnią się od siebie i nie należy ich przedstawiać jako uniwersalnej polityki audytu typu fail-closed.

Tokeny, hasła, klucze SSH, polecenia oraz transkrypcje terminala są wykluczone ze szczegółów audytu nowych kont i terminali. Ślad w bazie danych nie stanowi zewnętrznego archiwum odpornego na manipulacje; wdrożenia wymagające tej właściwości potrzebują oddzielnie kontrolowanego ujścia audytu.

## Antywzorce {#anti-patterns}

- **Sprawdzanie uwierzytelniania w niestandardowych trasach HTTP słabsze niż na warstwie RPC.** Zawsze wywołuj ten sam predykat dostępu (`assertAccess`, `requireRole`) z obu ścieżek.
- **Tokeny w adresach URL.** Pojawiają się w logach proxy, historii przeglądarki i nagłówkach referer. Zawsze używaj `Authorization: Bearer`.
- **Brak `cnf.fp` przy operacjach wysokiego ryzyka.** 15-minutowy JWT sprawdza się w API tylko do odczytu; przy akcjach destrukcyjnych preferuj powiązanie tokena (token-binding), aby rotacja unieważniała go natychmiastowo.
- **Pomijanie RLS dla usług „wewnętrznych”.** Wywołujący wewnętrzni przekazują własny AuthContext; nawet własne zapytania aplikacji tożsamości zyskują dzięki RLS dodatkową warstwę obrony (defense in depth).
- **Klucze API bez zakresów.** Klucz API pozbawiony zakresów to w praktyce poświadczenie o pełnych uprawnieniach. Zawsze wymagaj listy zakresów.
- **Jeden klucz do wszystkiego.** Rozdzielaj klucze dla każdej integracji, aby rotacja i unieważnianie były precyzyjne.
- **Logowanie tokenów.** Nawet na poziomie debugowania tokeny JWT w logach pozwalają każdemu z dostępem do logów podszywać się pod użytkowników. Przy błędach loguj `kid` + `code`, nigdy całego tokena.
- **`allowAnonymous: true` na endpoincie mutującym.** Bądź jednoznaczny; automatyczne wykrywanie tylko do odczytu jest w porządku, ale wszystko, co zapisuje stan, powinno wymagać uwierzytelnienia.

## Zobacz także {#see-also}

- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — własne uwierzytelnianie demona
- [Dostęp do Console](./access.md) — zarządzanie kontami i efektywne uprawnienia
- [Przestrzeń robocza SSH](./terminal.md) — przypięte terminale i własność
- [Dokumentacja usług](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` i metody terminala
- [Dobre praktyki / Współdzielone uwierzytelnianie](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — dokumentacja modułu JWT
- [`titan-database`](../titan/modules/database.mdx) — wtyczka RLS
