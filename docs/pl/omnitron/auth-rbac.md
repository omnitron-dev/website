---
sidebar_position: 14
id: "pl/omnitron/auth-rbac"
slug: "/pl/docs/omnitron/auth-rbac"
title: "Uwierzytelnianie i RBAC"
description: "Uwierzytelnianie, sesje, JWT, role RBAC, propagacja kontekstu RLS."
locale: "pl"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "55869078d3b0793c"
---

# Uwierzytelnianie i RBAC {#auth-rbac}

:::info
Ta strona opisuje powierzchnię uwierzytelniania **ukierunkowaną na operatora**
(CLI, aplikacja webowa, MCP, komunikacja service-to-service). Aby zapoznać się
z niezależnymi od frameworka prymitywami autoryzacji (gramatyka uprawnień,
nadpisania dla poszczególnych użytkowników, warunki ABAC, mostek RLS, dziennik
audytu), zacznij od [Uwierzytelnianie i autoryzacja](../auth/index.md).
:::

Omnitron uwierzytelnia operatorów-ludzi oraz tożsamości maszynowe w płaszczyźnie sterowania. Dokument [Dostęp do Console](./access.md) opisuje zaimplementowany przepływ zarządzania kontami współdzielony przez aplikację webową i CLI. Poniższe przykłady dotyczące tożsamości użytkowników końcowych stanowią wzorce integracji aplikacji — nie są dodatkowymi metodami logowania do Console.

## Trzy powierzchnie tożsamości {#three-identity-surfaces}

| Powierzchnia | Źródło zaufania | Przepływ uwierzytelniania |
| ------------ | --------------- | ------------------------- |
| Lokalne CLI | Uprawnienia pliku na poziomie systemu operacyjnego (gniazdo Unix `0o600`) | Domyślny administrator — JWT nie jest wymagany |
| Aplikacja webowa / zdalne CLI | Token JWT wystawiony przez `OmnitronAuth.signIn` | Partner uwierzytelniany tokenem; bieżące uprawnienia sprawdzane przy każdym wywołaniu |
| Service-to-service (klaster, flota, synchronizacja) | Sekret podpisujący specyficzny dla węzła, osiągany przez zarejestrowane połączenie SSH | Krótkotrwały JWT z rolą `service_role` na uwierzytelnionym połączeniu |

Aplikacje w Twoim ekosystemie dodają **czwartą** powierzchnię — użytkowników
końcowych uwierzytelniających się w jednej z Twoich aplikacji. Zalecany
wzorzec (stosowany w referencyjnym środowisku produkcyjnym) to:

| Twoja powierzchnia | Źródło zaufania | Przepływ uwierzytelniania |
| ------------------ | --------------- | ------------------------- |
| Wywołania HTTP / WS użytkownika końcowego | JWT wystawiony przez *Twoją* aplikację tożsamości | Ten sam JWT weryfikowany przez każdą aplikację w architekturze fan-out |

## Trzy role RBAC {#three-rbac-roles}

| Rola | Dziedziczy | Co może robić |
| ---- | ---------- | ------------- |
| `viewer` | — | Tylko odczyt: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + cykl życia: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + dowolne wykonanie poleceń, SSH, automatyzacja, shutdown / reloadConfig / secrets / setMetricsEnabled |

Przyjmowanie danych replikacji oraz potwierdzenia z kolejki outbox wymagają
uprawnień administratora lub usługi. Operatorzy mogą przeglądać diagnostykę, ale
nie mogą fałszować dowodów trwałości zapisu ani zwalniać rekordów z kolejki.

Metody deklarują jawne listy ról poprzez `VIEWER_ROLES`, `OPERATOR_ROLES` oraz `ADMIN_ROLES`. Współdzielona hierarchia w `@omnitron-dev/access/roles` obsługuje również bieżące sprawdzanie podmiotów na granicach kont i terminali. Nieznane role nie otrzymują żadnych domyślnych uprawnień.

Walidacja tokenów ludzkich w węźle głównym odczytuje bieżącą rolę konta z PostgreSQL. Stara deklaracja roli w JWT nie pozwala zachować odebranej roli. `OmnitronAccess.describe()` wyprowadza katalog interfejsu użytkownika z dekoratorów działających usług oraz reguł autoryzacji Titan. Zobacz [zachowanie unieważniania](./access.md#change-roles-and-revoke-sessions).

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

→ Zobacz [Powierzchnia demona / RPC](./daemon.md#rpc-surface--omnitrondaemon-service),
aby zapoznać się z pełną mapą ról dla poszczególnych metod.

## Współdzielony JWT w aplikacjach fan-out {#shared-jwt-across-fan-out-apps}

Jeden właściciel tożsamości wystawia tokeny użytkowników; każdy backend weryfikuje
ich podpis i odpytuje właściciela o bieżącą sesję oraz nadane uprawnienia. Sama
ważność podpisu nie przesądza o aktualnych uprawnieniach. Utrzymuj poświadczenia
ludzi i usług pod jawną kontrolą wystawcy i izoluj klucze podpisujące według
granic zaufania.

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
i zapewnij należący do aplikacji adapter `sessionAuthority(sessionId, userId)`.
Właściciel odczytuje bezpośrednio swoją bazę danych; pozostałe backendy wywołują
chronioną usługę `SessionAuthority`. Współdziel okablowanie rozruchowe w jednym
pakiecie obszaru roboczego, utrzymując jednocześnie definicje polityk w warstwie
Access bezpiecznej dla przeglądarki.

Tryb zgodności rejestru obsługuje `sessionRedis` oraz `sessionLookup`, ale nigdy
nie przywraca automatycznie wpisów z pamięci podręcznej. Przywracanie z cache
i unieważnianie muszą współdzielić protokół serializacji. Trafienie w Redis nie
dowodzi, że nowsze unieważnienie w bazie danych lub zmiana uprawnień zostały już
rozpropagowane.

## Uprawnienia aplikacji bez duplikowania silników polityk {#application-authority-without-duplicate-policy-engines}

Rozdziel trzy obszary odpowiedzialności:

- **Access** ewaluuje klucze uprawnień, hierarchię ról systemowych oraz polityki sesji.
- **Titan / Titan Auth** walidują poświadczenia, rozwiązują bieżące uprawnienia,
  izolują kontekst wywołania i egzekwują dopuszczenie na poziomie transportu oraz metod.
- **Aplikacja** jest właścicielem swoich rekordów kont, przypisań i zasobów. Jej
  kanoniczny adapter odczytuje spójną migawkę bazy danych i korzysta ze
  współdzielonych predykatów; mechanizmy sterujące CLI i przeglądarki konsumują
  te uprawnienia.

Wielokrotnego użytku rola uprawnień w aplikacji powinna odwoływać się do definicji,
a nie kopiować jej uprawnień do każdego konta. Oddziel rangę systemową od takich
definicji: zmiana nazwy roli niestandardowej nie może tworzyć tożsamości usługi ani
poziomu administracyjnego. Sumuj obowiązujące uprawnienia, ale wymagaj spełnienia
**wszystkich** obowiązujących polityk sesji. Brak przypisanych definicji musi
skutkować odmową dostępu, a nie cichym usuwaniem ograniczeń.

Serializuj wrażliwe zmiany przypisań wraz z bieżącymi definicjami aktora, celu
oraz roli. Zweryfikuj pułap delegowania i zatwierdź rekord audytu w tej samej
[transakcji bazodanowej Titan](../titan/modules/database.mdx). Formularz powinien
przenosić wersję lub przypisania, które edytował, tak aby współbieżne zmiany
zwracały konflikt zamiast nadpisywać pracę innego administratora.

Rotacja tokenów odświeżania, przedłużanie sesji oraz wystawianie tokenów dostępu
również należą do jednej transakcji. Błąd podpisu lub magazynu uprawnień musi
zachować przedstawione poświadczenie odświeżania. Repozytoria dołączają do
kontekstu transakcji Titan, który deleguje obsługę transakcji i punktów zapisu
(savepoint) do Kysera; nie mogą one uruchamiać niezależnej transakcji wewnątrz
operacji. Aktualizuj pamięci podręczne zgodności po zatwierdzeniu transakcji i nie
używaj ich w decyzjach autoryzacyjnych.

Są to wymagania integracyjne po stronie aplikacji. Preset shared-session nie
tworzy w aplikacji schematu przypisań ról, magazynu tokenów odświeżania ani
edytora.

## Aktywacja aktualizacji autoryzacji {#activate-an-authorization-update}

Traktuj kontroler, rezydującego właściciela wykonania oraz środowiska uruchomieniowe
aplikacji jako osobne artefakty. Udane przekazanie kontroli backendu (handoff)
aktualizuje kontroler; nie zastępuje ono kodu już załadowanego przez właściciela ani
przez aplikację. Zweryfikuj każdy artefakt przed ogłoszeniem zakończenia wdrożenia
bezpieczeństwa. Restart właściciela wymaga okna serwisowego aplikacji; nie
wnioskuj na podstawie `handoffSupported`, że aktualizacja właściciela odbędzie się
bez przerwy.

W przypadku współdzielonego źródła uprawnień sesji najpierw zastosuj kompatybilne
addytywne zmiany schematu, a następnie zaktualizuj źródło uprawnień, jego
konsumentów oraz interfejs zarządzania kontami. Skonfiguruj punkt końcowy źródła
uprawnień w sposób jawny. Nadaj równoległym klientom Netron unikalne tożsamości
routingu; współdzielona etykieta diagnostyczna nie jest tożsamością. Przed
uruchomieniem artefaktu upewnij się, że jego adapter rozruchowy oraz aplikacja
rozwiązują ten sam runtime Titan.

Porównaj wynik `omnitron access show --json` z widokiem **Access** w Console,
uwzględniając ich tożsamości: lokalne gniazdo dostępne tylko dla właściciela daje
lokalne uprawnienia administracyjne, podczas gdy przeglądarka ma rolę zalogowanego
konta. Zweryfikuj role `viewer` i `operator` poprzez rzeczywisty transport
tokenów, włącznie z bezpośrednimi wywołaniami zabronionych metod. Samo ukrycie
elementu nawigacji nie jest sprawdzeniem uprawnień. Zmień rolę konta testowego
w trakcie połączenia i zweryfikuj unieważnienie sesji; po sprawdzeniu usuń
tymczasowe konto i jego sesje.

Zachowaj addytywne kolumny podczas wycofywania kodu (rollback). Gdy nowe
przypisania uprawnień lub ograniczenia sesji zostaną już użyte, starszy artefakt,
który je ignoruje, nie jest bezpiecznym celem wycofania, nawet jeśli potrafi
odczytać schemat. Przed przywróceniem starszej wersji sprawdź zarówno zgodność
danych, jak i semantykę autoryzacji.

## Pamięć podręczna tokenów {#token-cache}

Preset shared-session oraz demon Omnitron wyłączają buforowanie wyników
uwierzytelniania. Weryfikacja podpisu może być buforowana niezależnie. Netron
ponownie waliduje trwałych partnerów uwierzytelnianych tokenem przed każdym
wywołaniem, dzięki czemu zmiana roli na żywo dociera do bramki metody bez
ponownego łączenia. Czas wygaśnięcia również ogranicza buforowane wyniki, gdy
inna aplikacja jawnie włączy buforowanie.

Błędy magazynu uprawnień nadal zwracają 503. Nie zezwalają one na użycie
nieaktualnej autoryzacji. Operacje będące w toku zachowują kontekst, z którym
zostały dopuszczone; operacje modyfikacji o krytycznym znaczeniu muszą dodatkowo
stosować sprawdzenia własności i uprawnień na poziomie transakcji.

## Powiązanie tokenu przez `cnf.fp` {#token-binding-via-cnffp}

Standardowe uwierzytelnianie JWT ma jedną słabość: skradziony krótkotrwały token
działa aż do wygaśnięcia. **`cnf.fp` wiąże token JWT z łańcuchem odświeżania** —
jeśli łańcuch ulegnie rotacji lub unieważnieniu, JWT staje się natychmiast
nieważny jeszcze przed upływem czasu wygaśnięcia.

Jak to działa:

1. Aplikacja tożsamości wystawia token odświeżania i zapisuje jego identyfikator `rtid`.
2. Podczas wystawiania dostępowego JWT zapisuje w jego roszczeniach
   `cnf.fp = HMAC(secret, rtid)`.
3. Każdy backend po zweryfikowaniu podpisu i sesji dodatkowo:
   a. Pobiera **aktualnie aktywny** identyfikator tokenu odświeżania sesji
      z kanonicznej migawki źródła uprawnień.
   b. Oblicza `HMAC(secret, currentRtid)`.
   c. Jeśli `cnf.fp` się nie zgadza → odrzuca żądanie kodem 401.

Rezultat: jeśli łańcuch odświeżania przejdzie rotację (użytkownik zalogował się
gdzie indziej) lub zostanie unieważniony (użytkownik zmienił hasło), JWT
natychmiast przestaje działać bez czekania na `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Sekret HMAC jest konwencjonalnie tym samym kluczem co klucz podpisujący JWT —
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

Tokeny odświeżania są **jednorazowe** — użycie `rtid_N` unieważnia go i tworzy
`rtid_N+1`. Ponowne użycie starego tokenu odświeżania stanowi silny sygnał
kradzieży tokenu.

## Weryfikacja JWT wieloma kluczami (rotacja bez przestoju) {#multi-key-jwt-verification-rotation-without-downtime}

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

Podczas wystawiania ustaw `kid: 'k2025-04'` w nagłówku JWT. Weryfikatory wybierają
pasujący klucz na podstawie `kid`. Rotację przeprowadza się następująco:

1. Dodaj nowy klucz pod nowym identyfikatorem `kid`.
2. Zacznij podpisywać nowym `kid` (wszędzie — skoordynowane wdrożenie).
3. Poczekaj, aż wszystkie tokeny podpisane starym kluczem wygasną (`exp`).
4. Usuń stary klucz z `verificationKeys`.

Zero przestojów, zero wymuszonych wylogowań.

## Propagacja kontekstu RLS {#rls-context-propagation}

Menedżer uwierzytelniania Netron wypełnia pole `authContext` w metadanych
wywołania; **wrapper wywołania** mapuje je na zakres RLS w kysera, dzięki czemu
polityki Postgres widzą właściwe zmienne sesyjne.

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

Uwierzytelnione wywołanie instaluje swój kontekst RLS na czas trwania połączenia.
Repozytoria skonfigurowane z wtyczką Kysera RLS odczytują ten kontekst. Ten
wrapper przepuszcza wywołania bez kontekstu uwierzytelniania do metod publicznych
aplikacji oraz polityk bazy danych.

:::note{title="Jeden wrapper, dwa miejsca jego zastosowania"}
`transport/http/server.ts` stosuje go dla każdego żądania. Każdy transport
gniazdowy — WebSocket, TCP, Unix — przekazuje wywołania przez `remote-peer.ts`,
który stosuje go dla każdego wywołania w gałęzi `CALL` i buduje mapę metadanych
o tym samym kształcie, dzięki czemu wrapper napisany pod HTTP działa bez zmian.

Do niedawna istniała wyłącznie połowa obsługująca HTTP, a wywołanie docierające
przez WebSocket działało **bez kontekstu RLS**. Kończyło się to zamknięciem dostępu
zamiast jego otwarciem (fail-closed) — kysera nadaje zapytaniom `SELECT`
niemożliwy do spełnienia predykat i sprawia, że `UPDATE` / `DELETE` nie dotykają
żadnych wierszy — przez co objawiało się to jako strona czasu rzeczywistego, która
była po prostu pusta. Dlatego problem utrzymywał się tak długo: błędna odpowiedź
wyglądała jak brak danych, a nie błąd.
:::

## Wzorce hierarchii ról dla RBAC użytkowników końcowych {#role-hierarchy-patterns-for-end-user-rbac}

Dla własnego systemu ról w aplikacji (niezależnego od powyższych ról operatorów)
zadeklaruj hierarchię i pozwól funkcjom biblioteki obsługiwać pierwszeństwo:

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

Scentralizowana hierarchia = brak doraźnych sprawdzeń per funkcja. Warstwowa
widoczność (wyniki wyszukiwania, widoki profili) oraz warstwowa moderacja (kto
może zbanować kogo) składają się z tych prymitywów.

## Endpointy anonimowe i komunikacja service-to-service {#anonymous-and-service-to-service-endpoints}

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

Ścieżka master-do-węzła (master-to-node) jest zaimplementowana w `cluster/mesh-link.ts` oraz `cluster/slave-connector.ts`. Wykorzystuje ona zarejestrowane połączenie SSH węzła do pobrania jego klucza podpisującego, wystawia token JWT HS256 z wystawcą `omnitron` i rolą `service_role` (domyślny czas życia to pięć minut), a następnie uwierzytelnia stałego peera. Każde wywołanie RPC musi jawnie zezwalać na tę tożsamość. Stałe `CONTROL_PLANE_ROLES` i `CONTROL_PLANE_READ_ROLES` pozwalają na ponowne użycie tego rozróżnienia.

Tożsamość maszynowa znajduje się poza hierarchią ról użytkowników ludzkich. Nie daje ona uprawnień do administracji kontami ani do interaktywnego SSH. Nie twórz konta użytkownika z rolą `service_role`, nie używaj ponownie sesji Console jako poświadczeń maszynowych i nie wnioskuj dostępu maszynowego na podstawie rangi roli.

## Wzorzec klucza API (dla integracji headless) {#api-key-pattern-for-headless-integrations}

Dla agentów CI, integracji partnerskich lub klientów skryptowych,
którzy nie powinni przechodzić przez interaktywne logowanie:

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

Klucze API posiadają własną listę zakresów (scopes) — węższą niż role JWT —
dzięki czemu skompromitowany klucz otwiera wyłącznie te zasoby, do których otrzymał dostęp.

## Drugi składnik uwierzytelniania TOTP / WebAuthn {#totp--webauthn-second-factor}

Dla użytkowników ludzkich (zwłaszcza administratorów) wymagaj drugiego
składnika podczas logowania:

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

WebAuthn / klucze dostępu (passkeys) zapewniają silniejsze zabezpieczenie przy takim samym kształcie przepływu.

Console obecnie nie posiada przepływu rejestracji ani weryfikacji MFA. Przechowywane pola `totpEnabled` / `pgpEnabled` go nie implementują. `requiresMfa` nie jest wymuszaną opcją Titan RPC. Przyszła bramka drugiego składnika musi weryfikować dowód po stronie serwera, powiązać go z bieżącą sesją oraz wymuszać go na współdzielonej ścieżce autoryzacji, zanim interfejs użytkownika będzie mógł tę funkcję udostępniać.

## Odzyskiwanie powiązanego konta jako właściciel instalacji {#installation-owner-recovery}

*Protokół v1 (Omnitron 0.4.17+).* Jeden wcześniej zarejestrowany właściciel instalacji
może zastąpić hasło powiązanego konta w uczestniczącej aplikacji po utracie
dostępu do aplikacji. W przeciwieństwie do zwykłej zmiany hasła, sama rola demona
ani lokalne gniazdo Unix nie mogą potwierdzić tej tożsamości.

### Konfiguracja początkowa instalacji {#commissioning-owner-recovery}

1. **Utwórz klucz dostępu (passkey) właściciela:** otwórz `/auth/owner-recovery/enroll`
   pod adresem HTTPS aplikacji Console, aby utworzyć klucz passkey ES256 z weryfikacją
   użytkownika i wyeksportować `id`, `publicKey` (SPKI PEM) oraz `userHandle`. Klucz
   wdrożeniowy Ed25519 offline przechowuj na hoście provisioningowym.
2. **Podpisz manifest w trybie offline:** ustaw niezmienne identyfikatory instalacji/właściciela/podmiotu,
   dodatnie generacje, dokładne adresy origin HTTPS, klucze publiczne kontrolera i odbiorcy,
   wyeksportowany deskryptor klucza passkey oraz `enrollmentTokenHash` (skrót SHA-256 zapisany
   małymi literami z losowego, 32-bajtowego tokena rejestracyjnego base64url przekazanego prywatnie właścicielowi):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Przygotuj niezależne podwójne magazyny danych:** utwórz dwa puste zwykłe pliki `0600`,
   których właścicielem jest demon (`databasePath` i `continuityPath`), w osobnych katalogach
   `0700` o niezależnych politykach kopii zapasowych i przywracania. SQLite wykorzystuje
   super-dziennik wycofywania (rollback super-journal) obejmujący oba pliki w celu wykrycia przywrócenia migawki tylko jednego z magazynów.
4. **Skonfiguruj kontroler:** zapisz plik JSON organu z uprawnieniami `0600` należący do demona,
   zawierający `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM),
   `databasePath`, `continuityPath` oraz `commission` (podpisany manifest), i
   ustaw `ownerRecovery.authorityFile` w pliku `~/.omnitron/config.json` węzła master.
   Węzły slave nigdy nie wystawiają usługi organu.
5. **Powiąż konto, będąc jeszcze zalogowanym:** właściciel inicjuje parowanie z aktywnej
   sesji aplikacji, podaje token rejestracyjny w Console i weryfikuje
   klucz passkey. `OmnitronOwnerRecovery.enroll` zwraca jednorazowo **8 jednorazowych, 128-bitowych
   kodów odzyskiwania offline** — przechowuj je osobno od uwierzytelniacza.
   Organ ogranicza liczbę oczekujących weryfikacji do `64` oraz liczbę prób użycia kodu offline
   do `8` na 5 minut.

### Pięcioetapowy protokół odzyskiwania w czasie wykonywania {#owner-recovery-runtime-protocol}

1. **Rozpoczęcie (Begin):** backend aplikacji wywołuje `OmnitronOwnerRecovery@1.0.0.begin`
   przez uwierzytelniony Netron, wiążąc skrót intencji i 5-minutowy limit czasu
   z prywatną, wygasającą sesją przeglądarki.
2. **Zatwierdzenie (Approve):** na zarejestrowanym adresie origin HTTPS kontrolera (`/auth/owner-recovery`)
   właściciel weryfikuje asercję WebAuthn i wysyła jeden kod offline do
   `approve`, atomowo zużywając kod oraz zakładając blokadę na podmiot.
3. **Powrót (Return):** kontroler wydaje krótkotrwałą, jednorazową kontynuację
   wyłącznie uwierzytelniającej się przeglądarce, która wysyła żądanie POST z powrotem na
   zarejestrowany adres zwrotny HTTPS aplikacji wraz z weryfikacją tej samej sesji przeglądarki.
4. **Odebranie i zastosowanie (Claim & apply):** właściciel wprowadza nowe hasło na originie
   aplikacji; aplikacja wywołuje `claim`, aby uzyskać odseparowane domenowo uprawnienie i
   uruchamia `ApplicationOwnerRecovery@1.replaceOwnPassword`, aktualizując weryfikator hasła,
   zwiększając epokę unieważniania sesji i zapisując podpisane potwierdzenie
   w jednej transakcji.
5. **Potwierdzenie / uzgodnienie (Acknowledge / reconcile):** aplikacja dostarcza podpisane potwierdzenie do
   `acknowledge`. Jeśli odpowiedź zostanie utracona po `claim`, repliki uzgadniają stan poprzez
   `status`, `receipt` i `fence` (`cancel` zamyka jedynie nieodebrane operacje;
   ponowienie próby nie pozwala na ponowne wydanie uprawnienia na podstawie samego identyfikatora operacji).

[Integracja z aplikacją](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protokół konfiguracji i odzyskiwania](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Uwierzytelnianie w WebSockets {#auth-in-websockets}

Uwierzytelnianie WS jest weryfikowane wyłącznie podczas **żądania upgrade**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Po uaktualnieniu połączenia (upgrade) Netron przechowuje poświadczenia prywatnie i ponownie weryfikuje ich
uprawnienia przed każdym wywołaniem. Zmienione role docierają do bramki metod; unieważnione
lub wygasłe poświadczenia są odrzucane. Poświadczenia uwierzytelniające nigdy nie są ujawniane
w serializowanym kontekście.

W przypadku rotacji tokena przy otwartym gnieździe: klient otrzymuje
powiadomienie push `token.expiring-soon`, odświeża token przez HTTP i
ponownie nawiązuje połączenie WS. Aplikacja może również korzystać z jawnie włączonego zadania uwierzytelniania;
aplikacje oparte wyłącznie na ciasteczkach HTTP powinny zachować swój dotychczasowy przepływ odświeżania.

## Prywatny magazyn środowiska uruchomieniowego {#private-runtime-storage}

W systemach POSIX katalogi środowiska uruchomieniowego są zabezpieczane uprawnieniami `0700`, a pliki stanu, kopii zapasowych oraz
dzienników — uprawnieniami `0600`. Zabezpieczanie otwiera cel bez podążania za końcowym dowiązaniem symbolicznym,
sprawdza jego typ i właściciela, zmienia uprawnienia na tym otwartym pliku i weryfikuje
wynik. Współdzielone pliki z dowiązaniami twardymi (hard-linked) oraz niezgodni właściciele są odrzucani. Nieudana
zmiana uprawnień oznacza niepowodzenie operacji, a nie udaną niezabezpieczoną kopię zapasową.

Główny plik musi istnieć. Brak opcjonalnych plików towarzyszących SQLite `-wal`/`-shm` jest
dopuszczalny; pozostałe błędy dostępu są propagowane. Nie używaj dowiązań symbolicznych jako zamienników
prywatnych plików środowiska uruchomieniowego. Sprawdzenia te są specyficzne dla systemu POSIX; wdrożenia w systemie Windows
wymagają równoważnej polityki ACL dającej dostęp wyłącznie właścicielowi. Nie zamieniają one katalogu nadrzędnego
z prawem zapisu w piaskownicę chroniącą przed uprzywilejowanym procesem lokalnym.

## Logowanie audytowe {#audit-logging}

Demon zapisuje zdarzenia płaszczyzny sterowania za pośrednictwem `AuditService`. Obecne pola przesyłowe to `action`, `resourceType`, `resourceId` oraz `details`; tożsamość aktora pochodzi z kontekstu żądania. Zdarzenia można przeglądać na stronie **Audit** w Console lub za pomocą polecenia `omnitron audit`.

Tworzenie kont, zmiany ról oraz unieważnianie sesji zapisują swoje wiersze audytu w tej samej transakcji PostgreSQL co sama mutacja. Błąd audytu powoduje jej wycofanie (rollback). Interaktywne SSH wymaga pomyślnego zapisu audytu przed zmianą zaufania hosta lub otwarciem sesji; rejestrowanie zakończenia cyklu życia odbywa się w trybie best-effort. Wiele starszych ścieżek operacyjnych nadal stosuje audyt best-effort w celu zachowania dostępności. Gwarancje te różnią się między sobą i nie należy ich traktować jako uniwersalnej polityki audytu fail-closed.

Tokeny, hasła, klucze SSH, polecenia oraz transkrypcje terminala są wykluczone ze szczegółów audytu nowych kont/terminali. Ślad w bazie danych nie jest odpornym na manipulacje archiwum zewnętrznym; wdrożenia wymagające takiej właściwości potrzebują oddzielnie kontrolowanego ujścia audytu (audit sink).

## Antywzorce {#anti-patterns}

- **Słabsze sprawdzanie uwierzytelniania w niestandardowych trasach HTTP niż na powierzchni
  RPC.** Zawsze wywołuj ten sam predykat dostępu (`assertAccess`,
  `requireRole`) z obu ścieżek.
- **Tokeny w adresach URL.** Pojawiają się w logach serwerów proxy, historii przeglądarki,
  nagłówkach referer. Zawsze używaj `Authorization: Bearer`.
- **Brak `cnf.fp` przy operacjach wysokiego ryzyka.** 15-minutowy JWT sprawdza się
  w API do odczytu; w przypadku działań destrukcyjnych preferuj powiązanie tokena (token-binding), aby
  rotacja unieważniała go natychmiast.
- **Pomijanie RLS dla usług „wewnętrznych”.** Wywołujący wewnętrzni
  przekazują własny AuthContext; nawet własne zapytania aplikacji tożsamości
  korzystają z RLS jako dodatkowej warstwy obrony (defense in depth).
- **Klucze API bez zakresów.** Klucz API pozbawiony zakresów to w praktyce
  poświadczenie o pełnych uprawnieniach. Zawsze wymagaj listy zakresów.
- **Jeden klucz do wszystkiego.** Oddzielne klucze dla każdej integracji umożliwiają
  granularną rotację i unieważnianie.
- **Logowanie tokenów.** Nawet na poziomie debugowania obecność JWT w logach pozwala
  każdemu, kto ma dostęp do logów, podszyć się pod użytkowników. W razie błędów loguj `kid` + `code`,
  nigdy pełnego tokena.
- **`allowAnonymous: true` na endpoincie modyfikującym stan.** Bądź precyzyjny;
  automatyczne wykrywanie w trybie tylko do odczytu jest w porządku, ale wszystko, co zapisuje
  stan, powinno wymagać uwierzytelniania.

## Zobacz także {#see-also}

- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — własne uwierzytelnianie demona
- [Dostęp do Console](./access.md) — zarządzanie kontami i efektywne uprawnienia
- [Przestrzeń robocza SSH](./terminal.md) — przypięte terminale i własność
- [Dokumentacja usług](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` oraz metody terminala
- [Dobre praktyki / Współdzielone uwierzytelnianie](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — dokumentacja modułu JWT
- [`titan-database`](../titan/modules/database.mdx) — wtyczka RLS
