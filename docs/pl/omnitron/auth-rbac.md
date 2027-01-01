---
sidebar_position: 14
id: "pl/omnitron/auth-rbac"
slug: "/pl/docs/omnitron/auth-rbac"
title: "Uwierzytelnianie i RBAC"
description: "Uwierzytelnianie, sesje, JWT, role RBAC, propagacja kontekstu RLS."
locale: "pl"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "a7c03224e10ead38"
---

# Uwierzytelnianie i RBAC {#auth-rbac}

:::info
Ta strona opisuje powierzchnię uwierzytelniania **zorientowaną na operatora**
(CLI, aplikacja webowa, MCP, komunikacja service-to-service). Aby poznać niezależne od frameworka
prymitywy autoryzacji (gramatykę uprawnień, nadpisania dla poszczególnych użytkowników, warunki ABAC, mostek RLS, dziennik audytu), zacznij od [Uwierzytelnianie i autoryzacja](../auth/index.md).
:::

Omnitron uwierzytelnia operatorów ludzkich oraz tożsamości maszynowe w płaszczyźnie sterowania. Dokument [Dostęp do Console](./access.md) opisuje zaimplementowany przepływ zarządzania kontami współdzielony przez aplikację webową i CLI. Poniższe przykłady dotyczące tożsamości użytkowników końcowych stanowią wzorce integracji aplikacji; nie są one dodatkowymi metodami logowania do Console.

## Trzy powierzchnie tożsamości {#three-identity-surfaces}

| Powierzchnia | Źródło zaufania | Przepływ uwierzytelniania |
| ------------ | --------------- | ------------------------- |
| Lokalne CLI | Uprawnienia plików na poziomie systemu operacyjnego (gniazdo Unix `0o600`) | Domyślny administrator — JWT nie jest wymagany |
| Aplikacja webowa / zdalne CLI | Token JWT wystawiony przez `OmnitronAuth.signIn` | Peer uwierzytelniany tokenem; bieżące uprawnienia sprawdzane przy każdym wywołaniu |
| Service-to-service (klaster, flota, synchronizacja) | Sekret podpisujący specyficzny dla węzła, osiągany przez zarejestrowane połączenie SSH | Krótkożyjący JWT `service_role` na uwierzytelnionym peerze |

Aplikacje w Twoim ekosystemie dodają **czwartą** powierzchnię — użytkowników końcowych
uwierzytelniających się w jednej z Twoich aplikacji. Zalecanym
wzorcem (stosowanym w referencyjnej konfiguracji produkcyjnej) jest:

| Twoja powierzchnia | Źródło zaufania | Przepływ uwierzytelniania |
| ------------------ | --------------- | ------------------------- |
| Wywołania HTTP / WS użytkownika końcowego | Token JWT wystawiony przez *Twoją* aplikację tożsamości | Ten sam token JWT weryfikowany przez każdą aplikację w architekturze fan-out |

## Trzy role RBAC {#three-rbac-roles}

| Rola | Dziedziczy | Zakres uprawnień |
| ---- | ---------- | ---------------- |
| `viewer` | — | Tylko odczyt: listowanie / inspekcja / status / metryki / kondycja / logi |
| `operator` | `viewer` | Uprawnienia `viewer` + cykl życia: start / stop / restart / przeładowanie / skalowanie |
| `admin` | `operator`, `viewer` | Uprawnienia `operator` + dowolne wykonywanie poleceń, SSH, automatyzacja, shutdown / reloadConfig / sekrety / setMetricsEnabled |

Przyjmowanie replikacji oraz potwierdzania skrzynki wychodzącej (outbox) wymagają uprawnień administratora lub
uprawnień serwisowych. Operatorzy mogą przeglądać diagnostykę, ale nie mogą fałszować dowodów trwałości
ani zwalniać zakolejkowanych rekordów.

Metody jawnie deklarują listy ról za pomocą `VIEWER_ROLES`, `OPERATOR_ROLES` oraz `ADMIN_ROLES`. Współdzielona hierarchia w `@omnitron-dev/access/roles` wspiera również sprawdzanie podmiotów (principals) na żywo na granicach kont i terminali. Nieznane role nie otrzymują żadnych domyślnych uprawnień.

Walidacja tokenów ludzkich na węźle głównym (master) odczytuje bieżącą rolę konta z PostgreSQL. Starszy claim roli w JWT nie może podtrzymać zdegradowanej roli. `OmnitronAccess.describe()` wyprowadza katalog interfejsu użytkownika z dekoratorów działających usług oraz reguł autoryzacji Titan. Zobacz [zachowanie unieważniania](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Zobacz [Demon / powierzchnia RPC](./daemon.md#rpc-surface--omnitrondaemon-service),
aby zapoznać się z pełną mapą ról dla poszczególnych metod.

## Współdzielony JWT w aplikacjach fan-out {#shared-jwt-across-fan-out-apps}

Jeden właściciel tożsamości wystawia tokeny użytkowników; każdy backend weryfikuje ich podpis
oraz odpytuje właściciela o bieżącą sesję i nadane uprawnienia. Sama ważność podpisu
nie stanowi o bieżących uprawnieniach. Utrzymuj poświadczenia ludzkie i serwisowe pod
jawną kontrolą wystawcy oraz izoluj poświadczenia podpisujące według granic zaufania.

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
i dostarcz adapter `sessionAuthority(sessionId, userId)` należący do aplikacji.
Właściciel czyta bezpośrednio ze swojej bazy danych; pozostałe backendy wywołują chronioną
usługę `SessionAuthority`. Współdziel okablowanie rozruchowe (bootstrap) w jednym pakiecie przestrzeni roboczej,
utrzymując definicje polityk w warstwie Access bezpiecznej dla przeglądarki.

Tryb zgodności rejestru obsługuje `sessionRedis` oraz `sessionLookup`, ale
nigdy nie przywraca wpisów pamięci podręcznej automatycznie. Przywracanie pamięci podręcznej i unieważnianie
muszą współdzielić protokół serializacji. Trafienie w Redis nie dowodzi, że nowsze
unieważnienie w bazie danych lub edycja uprawnień zostały rozpropagowane.

## Uprawnienia aplikacji bez duplikowania silników polityk {#application-authority-without-duplicate-policy-engines}

Rozdziel trzy odpowiedzialności:

- **Access** ocenia klucze uprawnień, hierarchię ról systemowych oraz polityki sesji.
- **Titan / Titan Auth** weryfikują poświadczenia, rozwiązują bieżące uprawnienia, izolują
  kontekst wywołania oraz egzekwują dopuszczanie na poziomie transportu i metod.
- **Aplikacja** jest właścicielem rekordów swoich kont, przypisań oraz zasobów. Jej
  kanoniczny adapter odczytuje spójną migawkę bazy danych i korzysta ze współdzielonych
  predykatów; kontrolki CLI oraz przeglądarki konsumują te uprawnienia.

Wielokrotnego użytku rola uprawnień aplikacji powinna odwoływać się do definicji, a nie kopiować
jej nadania na każde konto. Oddziel rangę systemową od takich definicji:
zmiana nazwy niestandardowej roli nie może tworzyć tożsamości serwisowej ani warstwy administracyjnej.
Sumuj mające zastosowanie nadania uprawnień, ale wymagaj spełnienia **wszystkich** mających zastosowanie polityk sesji. Brakujące
przypisane definicje muszą blokować dostęp, zamiast po cichu znosić ograniczenia.

Serializuj wrażliwe zmiany przypisań wraz z bieżącym aktorem, celem i definicjami
ról. Weryfikuj górny limit delegacji i zatwierdzaj rekord audytu w tej
samej [transakcji bazodanowej Titan](../titan/modules/database.mdx). Formularz powinien
przenosić edytowaną wersję lub przypisania, aby współbieżne zmiany zwracały
konflikt zamiast nadpisywać pracę innego administratora.

Rotacja refresh tokenów, przedłużanie sesji oraz wystawianie access tokenów również należą
do jednej transakcji. Błąd podpisu lub magazynu uprawnień musi zachować
przedstawione poświadczenie odświeżania. Repozytoria dołączają do kontekstu transakcji Titan,
który deleguje obsługę transakcji i punktów zapisu (savepoint) do Kysera; nie mogą one rozpoczynać
niezależnej transakcji wewnątrz operacji. Aktualizuj pamięci podręczne zgodności po
zatwierdzeniu (commit) i wyklucz je z decyzji autoryzacyjnych.

Są to wymagania integracyjne po stronie aplikacji. Preset shared-session nie
tworzy schematu przypisań ról, magazynu refresh tokenów ani edytora dla aplikacji.

## Aktywacja aktualizacji autoryzacji {#activate-an-authorization-update}

Traktuj kontroler, rezydującego właściciela wykonania (execution owner) oraz środowiska uruchomieniowe aplikacji jako
odrębne artefakty. Udane przekazanie (handoff) backendu aktualizuje kontroler; nie
zastępuje kodu załadowanego już przez właściciela lub aplikację. Zweryfikuj każdy
artefakt przed ogłoszeniem zakończenia wdrożenia bezpieczeństwa. Restart właściciela
wymaga okna serwisowego dla aplikacji; nie wnioskuj o bezprzerwowym uaktualnieniu właściciela
na podstawie `handoffSupported`.

W przypadku współdzielonego organu sesji najpierw zastosuj kompatybilne, addytywne zmiany schematu,
a następnie zaktualizuj organ, jego konsumentów oraz interfejs zarządzania kontami. Jawnie skonfiguruj
punkt końcowy organu. Nadaj równoczesnym klientom Netron unikalne
tożsamości routingu; wspólna etykieta diagnostyczna nie jest tożsamością. Przed uruchomieniem
artefaktu zweryfikuj, czy jego adapter rozruchowy (bootstrap) i aplikacja wskazują na to samo
środowisko uruchomieniowe Titan.

Porównaj `omnitron access show --json` z sekcją Console **Access**, pamiętając jednak o
ich tożsamościach: lokalne gniazdo dostępne wyłącznie dla właściciela nadaje lokalne uprawnienia
administracyjne, podczas gdy przeglądarka ma rolę zalogowanego konta. Zweryfikuj role `viewer`
oraz `operator` poprzez rzeczywisty transport oparty na tokenach, w tym bezpośrednie wywołania
zabronionych metod. Samo ukrycie elementu nawigacji nie jest sprawdzeniem uprawnień. Zmień
rolę konta testowego w trakcie aktywnego połączenia i zweryfikuj unieważnienie sesji; po zakończeniu testu usuń
konto tymczasowe oraz jego sesje.

Zachowaj addytywne kolumny podczas wycofywania (rollback) kodu. Gdy nowe przypisania uprawnień lub
ograniczenia sesji są już w użyciu, starszy artefakt, który je ignoruje, nie jest bezpiecznym
celem wycofania, nawet jeśli potrafi odczytać schemat. Przed przywróceniem sprawdź zarówno zgodność danych, jak i
semantykę autoryzacji.

## Pamięć podręczna tokenów {#token-cache}

Preset shared-session oraz demon Omnitron wyłączają buforowanie wyników
uwierzytelniania. Weryfikacja podpisu może być buforowana niezależnie. Netron ponownie waliduje
trwałe peery oparte na tokenach przed każdym wywołaniem, dzięki czemu zmiana roli na żywo
dociera do bramki metody bez ponownego łączenia. Czas wygaśnięcia ogranicza również buforowane wyniki,
gdy inna aplikacja jawnie włączy buforowanie.

Błędy magazynu uprawnień nadal zwracają kod 503. Nie dopuszczają one nieaktualnej autoryzacji.
Operacje w toku zachowują kontekst, z jakim zostały dopuszczone; krytyczne
mutacje muszą dodatkowo stosować weryfikację własności i uprawnień na poziomie transakcji.

## Wiązanie tokenów za pomocą `cnf.fp` {#token-binding-via-cnffp}

Standardowe uwierzytelnianie JWT ma jedną słabość: skradziony krótkożyjący token
działa aż do wygaśnięcia. **`cnf.fp` wiąże token JWT z łańcuchem
odświeżania** — jeśli łańcuch ulegnie rotacji lub unieważnieniu, token JWT staje się
nieważny natychmiast, jeszcze przed upływem czasu ważności.

Jak to działa:

1. Aplikacja tożsamości wystawia refresh token i zapisuje jego identyfikator `rtid`.
2. Podczas generowania dostępowego tokena JWT wpisuje
   `cnf.fp = HMAC(secret, rtid)` w claimy JWT.
3. Każdy backend, po zweryfikowaniu podpisu i sesji, dodatkowo:
   a. Odczytuje **aktualnie aktywny** identyfikator refresh tokena sesji
      z kanonicznej migawki organu uprawnień.
   b. Oblicza `HMAC(secret, currentRtid)`.
   c. Jeśli `cnf.fp` nie pasuje → odrzuca żądanie z kodem 401.

Rezultat: jeśli łańcuch odświeżania ulegnie rotacji (użytkownik zalogował się gdzie indziej)
lub unieważnieniu (użytkownik zmienił hasło), token JWT natychmiast przestaje
działać bez czekania na `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Sekret HMAC jest konwencjonalnie taki sam jak klucz podpisujący
JWT — jedna powierzchnia rotacji obsługiwana przez mechanizm `kid`.

## Rotacja refresh tokenów {#refresh-token-rotation}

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

Refresh tokeny są **jednorazowe** — użycie `rtid_N` unieważnia go
i wytwarza `rtid_N+1`. Ponowne użycie starego refresh tokena stanowi
silny sygnał kradzieży tokena.

## Wielokluczowa weryfikacja JWT (rotacja bez przestojów) {#multi-key-jwt-verification-rotation-without-downtime}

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
wybierają pasujący klucz na podstawie `kid`. Przeprowadź rotację w następujący sposób:

1. Dodaj nowy klucz pod nowym `kid`.
2. Zacznij podpisywać nowym `kid` (wszędzie — skoordynowane wdrożenie).
3. Poczekaj, aż wygasną wszystkie tokeny podpisane starym kluczem (`exp`).
4. Usuń stary klucz z `verificationKeys`.

Zero przestojów, zero wymuszonych wylogowań.

## Propagacja kontekstu RLS {#rls-context-propagation}

Menedżer uwierzytelniania Netron wypełnia `authContext` w metadanych
wywołania; **wrapper wywołania** mapuje go na zakres RLS w kysera,
aby polityki Postgres widziały właściwe zmienne sesji.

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

Uwierzytelnione wywołanie instaluje swój kontekst RLS na czas trwania wywołania. Repozytoria skonfigurowane z wtyczką Kysera RLS odczytują ten kontekst. Wrapper ten przepuszcza wywołania bez kontekstu uwierzytelniania bezpośrednio do publicznych metod i polityk bazodanowych aplikacji.

:::note{title="Jeden wrapper, dwa miejsca jego zastosowania"}
`transport/http/server.ts` stosuje go dla każdego żądania. Każdy transport
gniazdowy — WebSocket, TCP, Unix — przekazuje wywołania przez
`remote-peer.ts`, który stosuje go dla każdego wywołania w gałęzi `CALL`
i buduje mapę metadanych o tym samym kształcie, dzięki czemu wrapper
napisany pod HTTP działa bez zmian.

Do niedawna istniała tylko część HTTP, a wywołanie przychodzące
przez WebSocket uruchamiało się **bez kontekstu RLS**. Powodowało to bezpieczne odrzucenie (fail closed)
zamiast otwarcia dostępu — kysera nadaje zapytaniu `SELECT` niespełnialny predykat
i sprawia, że `UPDATE` / `DELETE` nie modyfikują żadnych wierszy — przez co objawiało się to jako
strona czasu rzeczywistego, która była po prostu pusta; dlatego błąd ten przetrwał tak długo:
niepoprawna odpowiedź wyglądała jak brak danych, a nie jak błąd.
:::

## Wzorce hierarchii ról dla RBAC użytkowników końcowych {#role-hierarchy-patterns-for-end-user-rbac}

Dla własnego systemu ról Twojej aplikacji (odrębnego od powyższych
ról operatora) zadeklaruj hierarchię i pozwól funkcjom
bibliotecznym obsługiwać pierwszeństwo:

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
widoczność (wyniki wyszukiwania, widoki profili) oraz warstwowa moderacja
(kto kogo może zbanować) komponują się z tych prymitywów.

## Endpointy anonimowe i service-to-service {#anonymous-and-service-to-service-endpoints}

Trzy warianty uwierzytelniania na metodę:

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

Ścieżka komunikacji master-to-node jest zaimplementowana w `cluster/mesh-link.ts` oraz `cluster/slave-connector.ts`. Wykorzystuje ona zarejestrowane połączenie SSH węzła w celu pobrania sekretu podpisującego tego węzła, wystawia token JWT HS256 z wystawcą `omnitron` oraz rolą `service_role` (domyślny czas życia to pięć minut), a następnie uwierzytelnia trwałe połączenie równorzędne (peer). Każde wywołanie RPC musi jawnie zezwalać na tę tożsamość. `CONTROL_PLANE_ROLES` oraz `CONTROL_PLANE_READ_ROLES` pozwalają na wielokrotne użycie tego rozróżnienia.

Tożsamość maszynowa znajduje się poza hierarchią ról użytkowników ludzkich. Nie daje uprawnień do administracji kontami ani do interaktywnego SSH. Nie twórz konta użytkownika z rolą `service_role`, nie używaj ponownie sesji Console jako poświadczenia maszynowego ani nie wyprowadzaj dostępu maszynowego na podstawie rangi roli.

## Wzorzec kluczy API (dla integracji headless) {#api-key-pattern-for-headless-integrations}

Dla agentów CI, integracji partnerskich lub klientów skryptowych, którzy nie powinni przechodzić przez interaktywne logowanie:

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

Następnie w menedżerze uwierzytelniania akceptuj token JWT albo klucz API:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

Klucze API przenoszą własną listę zakresów (scopes) — węższą niż role JWT — dzięki czemu skompromitowany klucz otwiera tylko te drzwi, do których przyznano mu dostęp.

## Drugi składnik TOTP / WebAuthn {#totp--webauthn-second-factor}

Dla użytkowników ludzkich (zwłaszcza administratorów) wymagaj drugiego składnika podczas logowania:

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

WebAuthn / klucze dostępu (passkeys) są silniejsze; kształt przepływu jest taki sam.

Console nie ma obecnie przepływu rejestracji ani weryfikacji MFA. Przechowywane pola `totpEnabled` / `pgpEnabled` nie implementują takiego mechanizmu. `requiresMfa` nie jest wymuszaną opcją RPC w Titan. Przyszła bramka drugiego składnika musi weryfikować dowód po stronie serwera, wiązać go z bieżącą sesją oraz wymuszać go we wspólnej ścieżce autoryzacji, zanim interfejs użytkownika będzie mógł go udostępniać.

## Odzyskiwanie sparowanego konta jako właściciel instalacji {#installation-owner-recovery}

*Protokół v1 (Omnitron 0.4.17+).* Jeden wstępnie zarejestrowany właściciel instalacji może zastąpić hasło sparowanego konta w aplikacji uczestniczącej po utracie dostępu do aplikacji. W przeciwieństwie do zwykłych zmian hasła, sama rola demona ani lokalne gniazdo Unix nie wystarczają do potwierdzenia tej tożsamości.

### Uruchamianie instalacji {#commissioning-owner-recovery}

1. **Utwórz klucz dostępu (passkey) właściciela:** otwórz `/auth/owner-recovery/enroll` pod adresem HTTPS Console, aby utworzyć klucz dostępu ES256 z weryfikacją użytkownika i wyeksportować `id`, `publicKey` (SPKI PEM) oraz `userHandle`. Zachowaj klucz Ed25519 offline używany do uruchomienia (commissioning) na hoście provisioningu.
2. **Podpisz manifest offline:** ustaw niezmienne identyfikatory instalacji/właściciela/podmiotu, dodatnie generacje, dokładne origin HTTPS, klucze publiczne kontrolera i odbiorcy, wyeksportowany deskryptor klucza dostępu oraz `enrollmentTokenHash` (zapisany małymi literami skrót SHA-256 losowego 32-bajtowego tokena rejestracyjnego w formacie base64url przekazanego prywatnie właścicielowi):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Przygotuj niezależne podwójne magazyny danych:** utwórz dwa puste zwykłe pliki z uprawnieniami `0600` należące do demona (`databasePath` oraz `continuityPath`) w osobnych katalogach `0700` z niezależnymi politykami kopii zapasowych i odtwarzania. SQLite używa super-dziennika wycofywania (rollback super-journal) obejmującego oba pliki w celu wykrywania wycofania migawki pojedynczego magazynu.
4. **Skonfiguruj kontroler:** zapisz należący do demona plik JSON urzędu (authority) z uprawnieniami `0600` zawierający `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` oraz `commission` (podpisany manifest), a następnie ustaw `ownerRecovery.authorityFile` w pliku `~/.omnitron/config.json` węzła master. Węzły podrzędne (slaves) nigdy nie udostępniają usługi urzędu.
5. **Sparuj konto, będąc jeszcze zalogowanym:** właściciel rozpoczyna parowanie z poziomu aktywnej sesji aplikacji, przesyła token rejestracyjny w Console i weryfikuje klucz dostępu. `OmnitronOwnerRecovery.enroll` zwraca jednorazowo **8 jednorazowych 128-bitowych kodów odzyskiwania offline** — przechowuj je oddzielnie od uwierzytelniacza. Urząd ogranicza liczbę oczekujących przeglądów do `64` oraz limituje próby użycia kodów offline do `8` na 5 minut.

### Pięcioetapowy protokół odzyskiwania w czasie wykonania {#owner-recovery-runtime-protocol}

1. **Begin:** backend aplikacji wywołuje `OmnitronOwnerRecovery@1.0.0.begin` przez uwierzytelniony Netron, wiążąc skrót intencji (intent digest) oraz 5-minutowy termin z prywatną wygasającą sesją przeglądarki.
2. **Approve:** pod zarejestrowanym adresem HTTPS kontrolera (`/auth/owner-recovery`) właściciel weryfikuje asercję WebAuthn i przesyła jeden kod offline do `approve`, atomowo zużywając kod i przejmując blokadę podmiotu.
3. **Return:** kontroler wydaje krótkotrwałą, jednorazową kontynuację wyłącznie przeglądarce przedstawiającej dowód, która odsyła żądanie POST na zarejestrowany adres zwrotny HTTPS aplikacji wraz z weryfikacją sesji tej samej przeglądarki.
4. **Claim & apply:** właściciel wprowadza nowe hasło pod adresem aplikacji; aplikacja wywołuje `claim`, aby uzyskać poświadczenie z separacją domenową (domain-separated grant), i uruchamia `ApplicationOwnerRecovery@1.replaceOwnPassword`, aktualizując weryfikator hasła, zwiększając epokę unieważniania sesji oraz zapisując podpisane potwierdzenie w jednej transakcji.
5. **Acknowledge / reconcile:** aplikacja dostarcza podpisane potwierdzenie do `OmnitronOwnerRecovery.acknowledge`. Jeśli odpowiedź zaginie po wywołaniu `claim`, metody `OmnitronOwnerRecovery.status` i `cancel` zwracają podpisane autoryzacje `receipt-query` / `fence`, które aplikacja wykonuje względem własnej usługi `ApplicationOwnerRecovery@1` (`cancel` zamyka wyłącznie nieodebrane operacje; ponawianie próby nie może ponownie wystawić uprawnień na podstawie samego identyfikatora operacji).

[Integracja aplikacji](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protokół uruchomienia i odzyskiwania](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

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

Po przejściu na protokół WebSocket (upgrade) Netron przechowuje poświadczenie prywatnie i ponownie weryfikuje jego uprawnienia przed każdym wywołaniem. Zmienione role docierają do bramki metody; unieważnione lub wygasłe poświadczenia są odrzucane. Poświadczenia uwierzytelniające nigdy nie są ujawniane w serializowanym kontekście.

W przypadku rotacji tokena przy otwartym gnieździe: klient otrzymuje powiadomienie push `token.expiring-soon`, odświeża token przez HTTP i ponownie nawiązuje połączenie WS. Aplikacja może również korzystać z jawnie włączonego zadania uwierzytelniania; aplikacje oparte wyłącznie na plikach cookie HTTP powinny zachować swój dotychczasowy przepływ odświeżania.

## Prywatny magazyn czasu wykonania {#private-runtime-storage}

W systemach POSIX katalogi czasu wykonania są zamykane z uprawnieniami `0700`, a pliki stanu, kopii zapasowych oraz dzienników z uprawnieniami `0600`. Zabezpieczanie otwiera cel bez podążania za końcowym dowiązaniem symbolicznym, sprawdza jego typ i właściciela, zmienia uprawnienia na otwartym pliku i weryfikuje wynik. Współdzielone pliki z dowiązaniami twardymi (hard-link) oraz niezgodni właściciele są odrzucani. Nieudana zmiana uprawnień jest błędem operacji, a nie udaną niezabezpieczoną kopią zapasową.

Plik główny musi istnieć. Brak opcjonalnych plików towarzyszących SQLite `-wal`/`-shm` jest dozwolony; inne błędy dostępu są propagowane dalej. Nie używaj dowiązań symbolicznych jako zamienników dla prywatnych plików czasu wykonania. Sprawdzenia te są specyficzne dla systemu POSIX; wdrożenia w systemie Windows wymagają równoważnej polityki ACL ograniczonej wyłącznie do właściciela. Nie zamieniają one katalogu nadrzędnego z prawem zapisu w piaskownicę chroniącą przed uprzywilejowanym procesem lokalnym.

## Logowanie audytowe {#audit-logging}

Demon zapisuje zdarzenia płaszczyzny sterowania (control plane) za pośrednictwem `AuditService`. Bieżące pola przesyłane w sieci to `action`, `resourceType`, `resourceId` oraz `details`; tożsamość aktora pochodzi z kontekstu żądania. Zdarzenia można przeglądać na stronie **Audit** w Console lub za pomocą polecenia `omnitron audit`.

Tworzenie kont, zmiany ról oraz unieważnianie sesji zapisują swoje wiersze audytu w tej samej transakcji PostgreSQL co sama mutacja. Błąd audytu wycofuje całą transakcję. Interaktywne SSH wymaga pomyślnego zapisu audytu przed zmianą zaufania hosta lub otwarciem sesji; rejestrowanie zakończenia cyklu życia działa w trybie best-effort. Wiele starszych ścieżek operacyjnych nadal używa audytu best-effort w celu zachowania dostępności. Gwarancje te różnią się od siebie i nie należy ich przedstawiać jako uniwersalnej polityki audytu fail-closed.

Tokeny, hasła, klucze SSH, polecenia oraz transkrypcje terminala są wykluczone ze szczegółów audytu nowych kont i terminali. Ślad w bazie danych nie jest zewnętrznym archiwum odpornym na manipulację (tamper-evident); wdrożenia wymagające tej właściwości potrzebują osobno kontrolowanego ujścia audytu (audit sink).

## Antywzorce {#anti-patterns}

- **Sprawdzanie uwierzytelniania we własnych trasach HTTP słabsze niż na powierzchni RPC.** Zawsze wywołuj ten sam predykat dostępu (`assertAccess`, `requireRole`) z obu ścieżek.
- **Tokeny w adresach URL.** Pojawiają się w logach serwerów proxy, historii przeglądarki i nagłówkach Referer. Zawsze używaj `Authorization: Bearer`.
- **Brak `cnf.fp` przy operacjach wysokiego ryzyka.** 15-minutowy JWT sprawdza się w API tylko do odczytu; dla operacji destrukcyjnych preferuj powiązanie tokena (token-binding), aby rotacja unieważniała go natychmiast.
- **Pomijanie RLS dla usług „wewnętrznych”.** Wywołujący wewnętrzni przekazują własny AuthContext; nawet własne zapytania aplikacji tożsamości korzystają z RLS jako mechanizmu obrony w głąb (defense in depth).
- **Klucze API bez zakresów.** Klucz API pozbawiony zakresów to w praktyce poświadczenie o pełnych uprawnieniach. Zawsze wymagaj listy zakresów.
- **Jeden klucz do wszystkiego.** Wydzielaj osobne klucze dla każdej integracji, aby rotacja i unieważnianie mogły być precyzyjne.
- **Logowanie tokenów.** Nawet na poziomie debugowania tokeny JWT w logach pozwalają każdemu z dostępem do logów podszywać się pod użytkowników. Przy błędach loguj `kid` + `code`, nigdy całego tokena.
- **`allowAnonymous: true` na endpoincie mutującym stan.** Bądź precyzyjny; automatyczne odkrywanie tylko do odczytu jest w porządku, ale wszystko, co zapisuje stan, powinno wymagać uwierzytelniania.

## Zobacz też {#see-also}

- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — własne uwierzytelnianie demona
- [Dostęp do Console](./access.md) — zarządzanie kontami i efektywne uprawnienia
- [Przestrzeń robocza SSH](./terminal.md) — przypięte terminale i własność
- [Dokumentacja referencyjna usług](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` oraz metody terminala
- [Dobre praktyki / Współdzielone uwierzytelnianie](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — dokumentacja referencyjna modułu JWT
- [`titan-database`](../titan/modules/database.mdx) — wtyczka RLS
