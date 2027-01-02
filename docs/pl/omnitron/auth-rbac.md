---
sidebar_position: 14
id: "pl/omnitron/auth-rbac"
slug: "/pl/docs/omnitron/auth-rbac"
title: "Uwierzytelnianie i RBAC"
description: "Uwierzytelnianie, sesje, JWT, role RBAC oraz propagacja kontekstu RLS."
locale: "pl"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9dd26c1a9e7b96ec"
---

# Uwierzytelnianie i RBAC {#auth-rbac}

:::info
Ta strona omawia warstwę uwierzytelniania i autoryzacji **zorientowaną na operatora**
(CLI, aplikacja webowa, MCP, komunikacja service-to-service). Jeśli szukasz prymitywów
autoryzacji niezależnych od frameworka (gramatyka uprawnień, nadpisania dla
poszczególnych użytkowników, warunki ABAC, mostek RLS, dziennik audytu),
zacznij od [Uwierzytelniania i autoryzacji](../auth/index.md).
:::

Omnitron uwierzytelnia operatorów oraz tożsamości maszynowe na płaszczyźnie sterowania. Dokument [Dostęp do Konsoli](./access.md) opisuje zaimplementowany przepływ zarządzania kontami współdzielony przez aplikację webową i CLI. Poniższe przykłady dotyczące tożsamości użytkowników końcowych stanowią wzorce integracji aplikacji; nie są to dodatkowe metody logowania do Konsoli.

## Trzy powierzchnie tożsamości {#three-identity-surfaces}

| Powierzchnia | Źródło zaufania | Przepływ uwierzytelniania |
| ------------ | --------------- | ------------------------- |
| Lokalny CLI | Uprawnienia pliku na poziomie OS (gniazdo Unix `0o600`) | Niejawny administrator — JWT nie jest wymagany |
| Aplikacja webowa / zdalny CLI | JWT wystawiony przez `OmnitronAuth.signIn` | Peer uwierzytelniany tokenem; bieżące uprawnienia sprawdzane przy każdym wywołaniu |
| Service-to-service (klaster, flota, synchronizacja) | Sekret podpisujący specyficzny dla węzła, osiągany przez zarejestrowane połączenie SSH | Krótkożyjący JWT `service_role` na uwierzytelnionym peerze |

Aplikacje w Twoim ekosystemie dodają **czwartą** powierzchnię — użytkowników
końcowych uwierzytelniających się w jednej z Twoich aplikacji. Zalecany
wzorzec (stosowany w referencyjnej konfiguracji produkcyjnej) to:

| Twoja powierzchnia | Źródło zaufania | Przepływ uwierzytelniania |
| ------------------ | --------------- | ------------------------- |
| Wywołania HTTP / WS użytkownika końcowego | JWT wystawiony przez *Twoją* aplikację tożsamości | Ten sam JWT weryfikowany przez każdą aplikację w architekturze fan-out |

## Trzy role RBAC {#three-rbac-roles}

| Rola | Dziedziczy | Co może robić |
| ---- | ---------- | ------------- |
| `viewer` | — | Tylko odczyt: lista / inspekcja / status / metryki / stan zdrowia / logi |
| `operator` | `viewer` | Viewer + cykl życia: start / stop / restart / reload / skalowanie |
| `admin` | `operator`, `viewer` | Operator + dowolne wykonanie poleceń, SSH, automatyzacja, shutdown / reloadConfig / sekrety / setMetricsEnabled |

Przyjmowanie replikacji oraz potwierdzenia skrzynki nadawczej (outbox) wymagają uprawnień
administratora lub usługi. Operatorzy mogą przeglądać diagnostykę, ale nie mogą fałszować
dowodów trwałości zapisu ani zwalniać kolejkowanych rekordów.

Metody deklarują jawne listy ról poprzez `VIEWER_ROLES`, `OPERATOR_ROLES` oraz `ADMIN_ROLES`. Współdzielona hierarchia w `@omnitron-dev/access/roles` obsługuje także sprawdzanie podmiotów na żywo na granicach konta i terminala. Nieznane role nie otrzymują żadnych niejawnych uprawnień.

Walidacja tokenu człowieka na węźle master odczytuje bieżącą rolę konta z PostgreSQL. Stare roszczenie roli w JWT nie może utrzymać zdegradowanej roli. `OmnitronAccess.describe()` wyprowadza katalog UI z dekoratorów działających usług oraz reguł autoryzacji Titan. Zobacz [zachowanie unieważniania](./access.md#change-roles-and-revoke-sessions).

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

→ Zobacz [Powierzchnia Daemon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service),
aby poznać pełną mapę ról dla poszczególnych metod.

## Współdzielony JWT w aplikacjach fan-out {#shared-jwt-across-fan-out-apps}

Jeden właściciel tożsamości wystawia tokeny użytkowników; każdy backend weryfikuje ich
podpis i odpytuje właściciela o bieżącą sesję oraz przyznane uprawnienia. Sama ważność
podpisu nie ustanawia bieżących uprawnień. Utrzymuj poświadczenia ludzkie i usługowe pod
jawną kontrolą wystawcy oraz izoluj klucze podpisujące według granic zaufania.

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

Użyj dostarczonego [predefiniowanego modułu współdzielonej sesji](../titan/modules/shared-session.md)
i dostarcz adapter `sessionAuthority(sessionId, userId)` należący do aplikacji.
Właściciel odczytuje swoją bazę danych bezpośrednio; pozostałe backendy wywołują
chronioną usługę `SessionAuthority`. Współdziel okablowanie startowe w jednym pakiecie
przestrzeni roboczej, zachowując definicje polityk w bezpiecznej dla przeglądarki warstwie Access.

Tryb zgodności rejestru obsługuje `sessionRedis` i `sessionLookup`, ale
nigdy nie przywraca wpisów pamięci podręcznej automatycznie. Przywracanie z cache
i unieważnianie muszą współdzielić protokół serializacji. Trafienie w Redisie nie dowodzi,
że nowsze unieważnienie w bazie danych lub zmiana uprawnień zostały już rozpropagowane.

## Uprawnienia aplikacji bez duplikowania silników polityk {#application-authority-without-duplicate-policy-engines}

Rozdziel trzy obszary odpowiedzialności:

- **Access** ocenia klucze uprawnień, hierarchię ról systemowych oraz polityki sesji.
- **Titan / Titan Auth** walidują poświadczenia, rozwiązują bieżące uprawnienia,
  izolują kontekst wywołania i egzekwują dopuszczenie na poziomie transportu/metody.
- **Aplikacja** jest właścicielem swoich kont, przypisań oraz rekordów zasobów. Jej
  kanoniczny adapter odczytuje spójną migawkę bazy danych i korzysta ze współdzielonych
  predykatów; mechanizmy kontrolne CLI oraz przeglądarki konsumują te uprawnienia.

Wielokrotnego użytku rola uprawnień aplikacji powinna odwoływać się do definicji, a nie
kopiować swoich nadań do każdego konta. Oddziel rangę systemową od takich definicji:
zmiana nazwy roli niestandardowej nie może tworzyć tożsamości usługowej ani warstwy
administracyjnej. Sumuj mające zastosowanie nadania, ale wymagaj spełnienia **wszystkich**
mających zastosowanie polityk sesji. Brakujące przypisane definicje muszą blokować dostęp,
a nie po cichu usuwać ograniczenia.

Serializuj wrażliwe zmiany przypisań wraz z bieżącym aktorem, celem oraz definicjami
ról. Zweryfikuj górny limit delegacji i zatwierdź rekord audytu w tej samej
[transakcji bazodanowej Titan](../titan/modules/database.mdx). Formularz powinien
przenosić wersję lub przypisania, które edytował, dzięki czemu współbieżne zmiany zwrócą
konflikt zamiast nadpisać pracę innego administratora.

Rotacja tokenów odświeżania, przedłużenie sesji oraz wystawienie tokenu dostępu również
należą do jednej transakcji. Błąd podpisywania lub magazynu uprawnień musi zachować
przedstawione poświadczenie odświeżania. Repozytoria dołączają do kontekstu transakcji Titan,
który deleguje obsługę transakcji/punktów zapisu do Kysera; nie mogą one rozpoczynać
niezależnej transakcji wewnątrz operacji. Aktualizuj pamięci podręczne zgodności dopiero po
zatwierdzeniu transakcji i nie uwzględniaj ich w decyzjach autoryzacyjnych.

Są to wymagania dotyczące integracji po stronie aplikacji. Predefiniowany moduł współdzielonej
sesji nie tworzy schematu przypisań ról aplikacji, magazynu tokenów odświeżania ani edytora.

## Aktywacja aktualizacji autoryzacji {#activate-an-authorization-update}

Traktuj kontroler, rezydującego właściciela wykonania oraz środowiska uruchomieniowe aplikacji
jako osobne artefakty. Udane przekazanie (handoff) backendu aktualizuje kontroler; nie
zastępuje jednak kodu załadowanego już przez właściciela ani przez aplikację. Zweryfikuj każdy
artefakt przed ogłoszeniem zakończenia wdrożenia bezpieczeństwa. Restart właściciela wymaga
okna serwisowego aplikacji; nie wnioskuj o bezprzerwowej aktualizacji właściciela na podstawie
`handoffSupported`.

W przypadku współdzielonego organu sesji najpierw zastosuj kompatybilne addytywne zmiany
schematu, a następnie zaktualizuj sam organ, jego konsumentów oraz interfejs zarządzania kontami.
Skonfiguruj punkt końcowy organu jawnie. Nadaj równoległym klientom Netron unikalne
tożsamości trasowania; wspólna etykieta diagnostyczna nie jest tożsamością. Przed uruchomieniem
artefaktu sprawdź, czy jego adapter startowy i aplikacja wskazują na to samo środowisko
uruchomieniowe Titan.

Porównaj `omnitron access show --json` z sekcją **Access** w Konsoli, uwzględniając różnice
w ich tożsamościach: lokalne gniazdo dostępne wyłącznie dla właściciela przyznaje lokalne
uprawnienia administracyjne, podczas gdy przeglądarka dysponuje rolą zalogowanego konta.
Zweryfikuj role viewer i operator przez rzeczywisty transport tokenów, włączając w to
bezpośrednie wywołania zabronionych metod. Samo ukrycie elementu nawigacji nie stanowi
sprawdzenia uprawnień. Zmień rolę konta testowego w trakcie aktywnego połączenia i zweryfikuj
unieważnienie sesji; po zakończeniu testu usuń konto tymczasowe oraz jego sesje.

Zachowaj kolumny addytywne podczas wycofywania kodu. Gdy nowe przypisania uprawnień lub
ograniczenia sesji zostaną już użyte, starszy artefakt, który je ignoruje, nie jest bezpiecznym
celem rollbacku, nawet jeśli potrafi odczytać schemat. Przed przywróceniem starszej wersji
sprawdź zarówno kompatybilność danych, jak i semantykę autoryzacji.

## Pamięć podręczna tokenów {#token-cache}

Predefiniowany moduł współdzielonej sesji oraz demon Omnitron wyłączają buforowanie wyników
uwierzytelniania. Weryfikacja podpisu może być buforowana niezależnie. Netron ponownie
waliduje trwałe peery oparte na tokenach przed każdym wywołaniem, dzięki czemu zmiana roli
na żywo dociera do bramki metody bez ponownego nawiązywania połączenia. Czas wygaśnięcia
ogranicza również buforowane wyniki, gdy inna aplikacja jawnie włączy buforowanie.

Awarie magazynu uprawnień nadal zwracają kod 503. Nie zezwalają one na użycie nieaktualnej
autoryzacji. Operacje będące w toku zachowują kontekst, z którym zostały dopuszczone;
krytyczne mutacje muszą dodatkowo stosować sprawdzenia własności i uprawnień na poziomie transakcji.

## Powiązanie tokenu przez `cnf.fp` {#token-binding-via-cnffp}

Standardowe uwierzytelnianie JWT ma jedną słabość: skradziony krótkożyjący
token działa aż do wygaśnięcia. **`cnf.fp` wiąże JWT z łańcuchem
odświeżania** — jeśli łańcuch ulegnie rotacji lub unieważnieniu, JWT
natychmiast staje się nieważny, nawet przed upływem czasu wygaśnięcia.

Jak to działa:

1. Aplikacja tożsamości wystawia token odświeżania i zapisuje jego identyfikator `rtid`.
2. Podczas generowania dostępowego JWT wpisuje
   `cnf.fp = HMAC(secret, rtid)` do roszczeń JWT.
3. Każdy backend, po zweryfikowaniu podpisu + sesji, dodatkowo:
   a. Odczytuje **aktualnie aktywny** identyfikator tokenu odświeżania sesji
      z kanonicznej migawki uprawnień.
   b. Oblicza `HMAC(secret, currentRtid)`.
   c. Jeśli `cnf.fp` nie pasuje → odrzuca żądanie z kodem 401.

Rezultat: jeśli łańcuch odświeżania ulegnie rotacji (użytkownik zalogował się gdzie indziej)
lub unieważnieniu (użytkownik zmienił hasło), JWT natychmiast przestaje działać,
bez czekania na `exp`.

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Sekret HMAC jest konwencjonalnie taki sam jak klucz podpisujący JWT —
to jedna powierzchnia rotacji obsługiwana przez mechanizm `kid`.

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

Tokeny odświeżania są **jednorazowe** — użycie `rtid_N` unieważnia go
i generuje `rtid_N+1`. Ponowne użycie starego tokenu odświeżania stanowi
silny sygnał kradzieży tokenu.

## Weryfikacja JWT wieloma kluczami (rotacja bez przestojów) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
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

1. Dodaj nowy klucz pod nowym identyfikatorem `kid`.
2. Zacznij podpisywać nowym `kid` (wszędzie — skoordynowane wdrożenie).
3. Poczekaj, aż wygasną wszystkie tokeny podpisane starym kluczem (`exp`).
4. Usuń stary klucz z `verificationKeys`.

Zero przestojów, zero wymuszonych wylogowań.

## Propagacja kontekstu RLS {#rls-context-propagation}

Menedżer uwierzytelniania Netron wypełnia `authContext` w metadanych
wywołania; **wrapper wywołania** mapuje to na zakres RLS kysera, aby
polityki Postgresa widziały odpowiednie zmienne sesji.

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

Uwierzytelnione wywołanie instaluje swój kontekst RLS na czas trwania wywołania. Repozytoria skonfigurowane z wtyczką Kysera RLS odczytują ten kontekst. Ten wrapper przepuszcza wywołania bez kontekstu uwierzytelniania dalej do polityk metod publicznych i polityk bazy danych aplikacji.

:::note{title="Jeden wrapper, dwa miejsca, które go stosują"}
`transport/http/server.ts` stosuje go dla każdego żądania. Każdy transport
gniazdowy — WebSocket, TCP, Unix — przekazuje wywołania przez
`remote-peer.ts`, który stosuje go dla każdego wywołania w gałęzi `CALL`
i buduje mapę metadanych o tym samym kształcie, dzięki czemu wrapper
napisany z myślą o HTTP działa bez zmian.

Do niedawna istniała wyłącznie połowa HTTP, a wywołanie przychodzące
przez WebSocket wykonywało się **bez kontekstu RLS**. Powodowało to bezpieczną
porażkę (fail-closed) zamiast otwarcia dostępu — kysera nadaje zapytaniom `SELECT`
predykat niemożliwy do spełnienia i sprawia, że `UPDATE` / `DELETE` nie modyfikują
żadnych wierszy — więc objawiało się to jako strona działająca w czasie rzeczywistym,
która była po prostu pusta. Dlatego problem przetrwał: błędna odpowiedź wyglądała jak
brak danych, a nie błąd.
:::

## Wzorce hierarchii ról dla RBAC użytkowników końcowych {#role-hierarchy-patterns-for-end-user-rbac}

Dla własnego systemu ról aplikacji (odrębnego od powyższych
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

Scentralizowana hierarchia = brak doraźnych sprawdzeń dla poszczególnych funkcji.
Warstwowa widoczność (wyniki wyszukiwania, widoki profili) oraz warstwowa moderacja
(kto może zbanować kogo) budowane są z tych prymitywów.

## Anonimowe endpointy i komunikacja service-to-service {#anonymous-and-service-to-service-endpoints}

Trzy schematy uwierzytelniania dla metody:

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

Ścieżka master-to-node jest zaimplementowana w `cluster/mesh-link.ts` oraz `cluster/slave-connector.ts`. Wykorzystuje zarejestrowane połączenie SSH węzła do pobrania jego sekretu podpisującego, wystawia token JWT HS256 z wystawcą `omnitron` i rolą `service_role` (domyślny czas życia to pięć minut), a następnie uwierzytelnia stałego peera. Każde wywołanie RPC musi jawnie zezwalać na tę tożsamość. Stałe `CONTROL_PLANE_ROLES` oraz `CONTROL_PLANE_READ_ROLES` sprawiają, że to rozróżnienie można wielokrotnie wykorzystywać.

Tożsamość maszynowa znajduje się poza hierarchią ról użytkowników. Nie przyznaje uprawnień do administracji kontami ani interaktywnego dostępu SSH. Nie twórz konta użytkownika z rolą `service_role`, nie używaj ponownie sesji Console jako poświadczenia maszynowego ani nie wnioskuj o dostępie maszynowym na podstawie rangi roli.

## Wzorzec klucza API (dla integracji headless) {#api-key-pattern-for-headless-integrations}

Dla agentów CI, integracji partnerskich lub klientów skryptowych, które nie powinny przechodzić przez interaktywne logowanie:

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

Następnie w swoim menedżerze uwierzytelniania akceptuj zarówno token JWT, jak i klucz API:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

Klucze API posiadają własną listę zakresów (scopes) — węższą niż role JWT — dzięki czemu skompromitowany klucz otwiera wyłącznie te zasoby, do których otrzymał dostęp.

## Drugi składnik uwierzytelniania TOTP / WebAuthn {#totp--webauthn-second-factor}

Dla użytkowników (szczególnie administratorów) wymagaj drugiego składnika podczas logowania:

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

WebAuthn / klucze passkey zapewniają silniejsze zabezpieczenie przy takim samym kształcie przepływu.

Console nie posiada obecnie przepływu rejestracji ani weryfikacji MFA. Zapisane pola `totpEnabled` / `pgpEnabled` nie implementują takiego mechanizmu. `requiresMfa` nie jest wymuszaną opcją RPC w Titan. Przyszła bramka drugiego składnika musi weryfikować dowód po stronie serwera, wiązać go z bieżącą sesją oraz wymuszać go we wspólnej ścieżce autoryzacji, zanim interfejs UI będzie mógł go udostępnić.

## Odzyskiwanie sparowanego konta jako właściciel instalacji {#installation-owner-recovery}

*Protokół v1 (Omnitron 0.4.17+).* Jeden wcześniej zarejestrowany właściciel instalacji może zastąpić hasło sparowanego konta w uczestniczącej aplikacji po utracie dostępu do aplikacji. W przeciwieństwie do zwykłej zmiany hasła, sama rola demona ani lokalne gniazdo Unix nie wystarczają do potwierdzenia tej tożsamości.

### Inicjalizacja instalacji {#commissioning-owner-recovery}

1. **Utwórz klucz passkey właściciela:** otwórz `/auth/owner-recovery/enroll` w źródle HTTPS aplikacji Console, aby utworzyć klucz passkey ES256 weryfikujący użytkownika i wyeksportować `id`, `publicKey` (SPKI PEM) oraz `userHandle`. Klucz inicjalizacyjny Ed25519 offline przechowuj na hoście provisionującym.
2. **Podpisz manifest offline:** ustaw niezmienne identyfikatory instalacji/właściciela/podmiotu, dodatnie generacje, dokładne źródła HTTPS, klucze publiczne kontrolera i odbiorcy, wyeksportowany deskryptor klucza passkey oraz `enrollmentTokenHash` (zapisany małymi literami skrót SHA-256 losowego 32-bajtowego tokena rejestracyjnego w formacie base64url przekazanego prywatnie właścicielowi):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Przygotuj dwa niezależne magazyny:** utwórz dwa puste zwykłe pliki o uprawnieniach `0600` należące do demona (`databasePath` oraz `continuityPath`) w osobnych katalogach `0700` z niezależnymi politykami kopii zapasowych i przywracania. SQLite używa super-dziennika wycofywania (rollback super-journal) obejmującego oba pliki w celu wykrycia wycofania migawki pojedynczego magazynu.
4. **Skonfiguruj kontroler:** zapisz plik JSON autorytetu o uprawnieniach `0600` należący do demona, zawierający `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` oraz `commission` (podpisany manifest), a następnie ustaw `ownerRecovery.authorityFile` w pliku `~/.omnitron/config.json` węzła master. Węzły slave nigdy nie wystawiają usługi autorytetu.
5. **Sparuj konto podczas aktywnej sesji:** właściciel rozpoczyna parowanie ze swojej aktywnej sesji aplikacji, przesyła token rejestracyjny w Console i weryfikuje klucz passkey. `OmnitronOwnerRecovery.enroll` zwraca jednorazowo **8 jednorazowych 128-bitowych kodów odzyskiwania offline** — przechowuj je osobno od uwierzytelniacza. Autorytet ogranicza liczbę oczekujących przeglądów do `64` i limituje próby użycia kodów offline do `8` na 5 minut.

### Pięcioetapowy protokół odzyskiwania w czasie wykonywania {#owner-recovery-runtime-protocol}

1. **Begin:** backend aplikacji wywołuje `OmnitronOwnerRecovery@1.0.0.begin` przez uwierzytelniony Netron, wiążąc skrót intencji i 5-minutowy termin ważności z prywatną, wygasającą sesją przeglądarki.
2. **Approve:** w zarejestrowanym źródle HTTPS kontrolera (`/auth/owner-recovery`) właściciel weryfikuje asercję WebAuthn i przesyła jeden kod offline do `approve`, atomowo zużywając kod i przejmując blokadę podmiotu.
3. **Return:** kontroler wydaje krótkotrwałą, jednorazową kontynuację wyłącznie uwierzytelnionej przeglądarce, która wysyła żądanie POST z powrotem na zarejestrowany adres zwrotny HTTPS aplikacji wraz z weryfikacją tej samej sesji przeglądarki.
4. **Claim & apply:** właściciel wprowadza nowe hasło w źródle aplikacji; aplikacja wywołuje `claim`, aby uzyskać grant odseparowany domenowo, i uruchamia `ApplicationOwnerRecovery@1.replaceOwnPassword`, aktualizując weryfikator hasła, zwiększając epokę unieważniania sesji i zapisując podpisane potwierdzenie w jednej transakcji.
5. **Acknowledge / reconcile:** aplikacja dostarcza podpisane potwierdzenie do `OmnitronOwnerRecovery.acknowledge`. Jeśli odpowiedź zostanie utracona po wywołaniu `claim`, `OmnitronOwnerRecovery.status` oraz `cancel` zwracają podpisane autoryzacje `receipt-query` / `fence`, które aplikacja wykonuje względem własnej usługi `ApplicationOwnerRecovery@1` (`cancel` zamyka wyłącznie nieodebrane operacje; ponowienie próby nie może ponownie wystawić uprawnień na podstawie samego identyfikatora operacji).

[Integracja z aplikacją](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protokół inicjalizacji i odzyskiwania](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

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

Po wykonaniu upgrade Netron przechowuje poświadczenie prywatnie i ponownie waliduje jego uprawnienia przed każdym wywołaniem. Zmienione role docierają do bramki metody; unieważnione lub wygasłe poświadczenia są odrzucane. Poświadczenia uwierzytelniające nigdy nie są ujawniane w zserializowanym kontekście.

W przypadku rotacji tokena podczas otwartego gniazda: klient otrzymuje komunikat push `token.expiring-soon`, odświeża token przez HTTP i ponownie nawiązuje połączenie WS. Aplikacja może również korzystać z jawnie włączonego zadania uwierzytelniania; aplikacje oparte wyłącznie na plikach cookie HTTP powinny zachować swój dotychczasowy przepływ odświeżania.

## Prywatny magazyn uruchomieniowy {#private-runtime-storage}

W systemach POSIX katalogi uruchomieniowe są zabezpieczane uprawnieniami `0700`, a pliki stanu, kopii zapasowych i dzienników uprawnieniami `0600`. Zabezpieczanie otwiera cel bez podążania za końcowym dowiązaniem symbolicznym, sprawdza jego typ i właściciela, zmienia uprawnienia na tym otwartym pliku i weryfikuje wynik. Współdzielone pliki połączone dowiązaniami twardymi oraz niezgodni właściciele są odrzucani. Nieudana zmiana uprawnień oznacza błąd operacji, a nie udaną niezabezpieczoną kopię zapasową.

Główny plik musi istnieć. Brak opcjonalnych plików towarzyszących SQLite `-wal`/`-shm` jest dopuszczalny; inne błędy dostępu są propagowane. Nie używaj dowiązań symbolicznych jako zamienników prywatnych plików uruchomieniowych. Te sprawdzenia są specyficzne dla systemu POSIX; wdrożenia w systemie Windows wymagają równoważnej polityki ACL ograniczonej wyłącznie do właściciela. Nie zamieniają one zapisywalnego katalogu nadrzędnego w piaskownicę chroniącą przed uprzywilejowanym procesem lokalnym.

## Dziennik audytu {#audit-logging}

Demon zapisuje zdarzenia płaszczyzny sterowania za pośrednictwem `AuditService`. Obecne pola przesyłane w protokole to `action`, `resourceType`, `resourceId` oraz `details`; tożsamość aktora pochodzi z kontekstu żądania. Zdarzenia można przeglądać na stronie **Audit** w Console lub za pomocą polecenia `omnitron audit`.

Tworzenie konta, zmiany ról i unieważnianie sesji zapisują swoje wiersze audytu w tej samej transakcji PostgreSQL co sama mutacja. Błąd zapisu audytu wycofuje całą transakcję. Interaktywne SSH wymaga pomyślnego zapisu audytu przed zmianą zaufania hosta lub otwarciem sesji; zakończenie cyklu życia jest rejestrowane w trybie best effort. Wiele starszych ścieżek operacyjnych nadal używa audytu best-effort w celu zachowania dostępności. Gwarancje te różnią się między sobą i nie należy ich traktować jako uniwersalnej polityki audytu fail-closed.

Tokeny, hasła, klucze SSH, polecenia oraz transkrypcje terminala są wykluczone ze szczegółów audytu nowych kont i terminali. Ślad w bazie danych nie jest zewnętrznym archiwum odpornym na manipulację; wdrożenia wymagające takiej właściwości potrzebują osobno kontrolowanego ujścia audytu (audit sink).

## Antywzorce {#anti-patterns}

- **Słabsze sprawdzanie uwierzytelniania w niestandardowych trasach HTTP niż w warstwie RPC.** Zawsze wywołuj ten sam predykat dostępu (`assertAccess`, `requireRole`) z obu ścieżek.
- **Tokeny w adresach URL.** Pojawiają się w logach proxy, historii przeglądarki i nagłówkach referer. Zawsze używaj `Authorization: Bearer`.
- **Brak `cnf.fp` w operacjach wysokiego ryzyka.** 15-minutowy token JWT sprawdza się w API do odczytu; w przypadku akcji destrukcyjnych preferuj powiązanie tokena (token-binding), aby rotacja unieważniała go natychmiastowo.
- **Pomijanie RLS dla usług „wewnętrznych”.** Wywołujący wewnętrzni przekazują własny AuthContext; nawet zapytania samej aplikacji tożsamości korzystają z RLS jako obrony w głąb (defense in depth).
- **Klucze API bez zakresów.** Klucz API pozbawiony zakresów to w praktyce poświadczenie o pełnych uprawnieniach. Zawsze wymagaj listy zakresów.
- **Jeden klucz do wszystkiego.** Rozdzielaj klucze dla poszczególnych integracji, aby rotacja i unieważnianie były granularne.
- **Logowanie tokenów.** Nawet na poziomie debug tokeny JWT w logach pozwalają każdemu z dostępem do logów podszywać się pod użytkowników. W przypadku błędów loguj `kid` + `code`, nigdy pełnego tokena.
- **`allowAnonymous: true` na endpoincie mutującym.** Bądź jednoznaczny; automatyczne wykrywanie tylko do odczytu jest w porządku, ale wszystko, co zapisuje stan, powinno wymagać uwierzytelniania.

## Zobacz także {#see-also}

- [Demon / Przepływ uwierzytelniania](./daemon.md#auth-flow) — własne uwierzytelnianie demona
- [Dostęp do Console](./access.md) — zarządzanie kontami i efektywne uprawnienia
- [Przestrzeń robocza SSH](./terminal.md) — przypięte terminale i własność
- [Dokumentacja usług](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` i metody terminala
- [Dobre praktyki / Współdzielone uwierzytelnianie](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — dokumentacja modułu JWT
- [`titan-database`](../titan/modules/database.mdx) — wtyczka RLS
