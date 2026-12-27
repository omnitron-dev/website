---
sidebar_position: 4
id: "pl/auth/rls-bridge"
slug: "/pl/docs/auth/rls-bridge"
title: "Mostek RLS"
description: "Propozycja projektu przenoszenia uprawnień aplikacji do polityki zabezpieczeń na poziomie wiersza (RLS) w PostgreSQL."
locale: "pl"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# Mostek RLS {#rls-bridge}

:::caution{title="Projekt RFC"}
Opisany tutaj stos mostka RLS (wrapper, egzekwowanie `permVer`, generyczna projekcja polityk) to planowana architektura, a nie rozwiązanie dostarczane obecnie przez Omnitron. Traktuj fragmenty kodu jako wzorce referencyjne do zaimplementowania we własnym pakiecie narzędzi uwierzytelniania (auth-utils).
:::

Opisana wyżej warstwa uwierzytelniania kontroluje **wywołania**. `@kysera/rls` kontroluje
**wiersze**. Obie korzystają z tej samej tożsamości — `AuthContext`
użytkownika — przekazywanej przez mostek z wrappera wywołań Netron
do zakresu AsyncLocalStorage biblioteki @kysera RLS.

Na tej stronie omówiono wrapper, sposób definiowania polityk oraz
egzekwowanie wersji uprawnień (`permVer`) dla każdego żądania, które
współdzieli gorącą ścieżkę wrappera.

## Współdzielony wrapper {#the-shared-wrapper}

Każdy backend we flocie (np. `main`, `accounting`, `storage`,
`messaging`, `analytics`) podpina TEN SAM
`createRlsInvocationWrapper` z `@yourorg/auth-utils`. Wrapper
wykonuje **cztery** operacje przy każdym uwierzytelnionym wywołaniu RPC:

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

W pliku `bootstrap.ts`:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

Referencja `deferredPermVerRedis` jest wypełniana w `afterCreate`,
gdy Redis staje się dostępny z kontenera DI; ten sam
klient pełni jednocześnie rolę magazynu do odczytu permVer oraz
punktu zapisu aktywności użytkownika.

### Aktywność użytkownika {#user-activity}

Funkcja pomocnicza `touchUserActivity` wykonuje atomową operację
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — co najwyżej
jeden zapis do Redisa na użytkownika w ciągu 60 sekund, niezależnie od
wolumenu żądań we wszystkich pięciu backendach. Dedykowana usługa
`UserActivityFlusherService` w `main` uruchamia się co 30 sekund,
skanując (SCAN) przestrzeń nazw oznaczoną jako „dirty”, wykonuje wsadową
aktualizację `users.last_active_at` za pomocą zapytania UPDATE FROM
VALUES ograniczonego funkcją `GREATEST()` (monotonicznego i idempotentnego),
a następnie usuwa klucze przez UNLINK.

Maksymalne opóźnienie od momentu wykonania akcji przez użytkownika do aktualizacji
`users.last_active_at` wynosi `windowSeconds + flushIntervalMs` ≈ 90 sekund.
Rozwiązanie nie generuje żadnego dodatkowego ruchu RPC między backendami — każdy backend zapisuje do
współdzielonej przestrzeni nazw w Redisie, a odczyt wykonuje wyłącznie `main`.

## Polityki RLS {#rls-policies}

Polityka to reguła zezwalająca, blokująca lub filtrująca przypisana do tabeli (allow/deny/filter), która jest uruchamiana wewnątrz
wtyczki PRZED każdym zapytaniem SELECT / INSERT / UPDATE / DELETE. Konstruktory
`defineRLSSchema`, `allow`, `deny`, `filter` pochodzą z
właściwego API `@kysera/rls`, reeksportowanego z
`@omnitron-dev/titan-database/rls`. Funkcja warunku
otrzymuje obiekt `PolicyEvaluationContext`: `ctx.auth` z tożsamością oraz
`ctx.row` (odczyt/aktualizacja/usuwanie) lub `ctx.data` (tworzenie) z
ocenianym rekordem:

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

Obiekt `ctx.auth` (typu `RLSAuthContext`) zawiera pola `userId`, `roles`,
`permissions`, `tenantId`, `attributes` oraz `isSystem` —
mostek wypełnia je na podstawie aplikacyjnego `AuthContext`, dzięki czemu
warstwa bazy danych widzi tę samą tożsamość, którą weryfikują bramki po stronie wywołań.

## Poziomy wtyczek STRICT i PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Pojedyncza instancja wtyczki z opcją `allowUnfilteredQueries: true`
sprowadzała dotąd RLS jedynie do roli niewiążącej wskazówki. Schemat
jest podzielony na dwa poziomy za pomocą dwóch instancji wtyczki:

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| Poziom      | Tabele                                                                     | Zachowanie                                                               |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Zapytania bez kontekstu uwierzytelniania → 0 wierszy / odmowa. Wyjście awaryjne `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Publiczne odczyty anonimowe działają. Polityki mają zastosowanie do uwierzytelnionych wywołujących. |

Parametr skipFor o wartości `'system'` jest wbudowany w każdą politykę jako prawowita
ścieżka obejścia dla migracji, workerów w tle oraz jawnych
transakcji w warstwie usług.

## Licznik permVer {#permver-counter}

Klucz Redis `perm-v:{userId}` jest inkrementowany przez każdą ścieżkę kodu,
która modyfikuje efektywny zestaw uprawnień użytkownika:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Miejsca inkrementacji (produkcja):

| Mutacja                                           | Wywołujący                                        |
|---------------------------------------------------|---------------------------------------------------|
| Zmiana roli platformowej (`adminUpdateRole`)      | `UsersService.adminUpdateRole`                    |
| Nadanie / cofnięcie nadpisania platformowego dla użytkownika | `UserPermissionService.{grant,revoke,replaceAll}` |
| Nadanie / cofnięcie nadpisania organizacyjnego dla pracownika | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Wymuszenie przekazania własności organizacji      | `OrganizationsService.forceTransferOwnership`     |

Token JWT przenosi migawkę licznika w roszczeniu `pv`. Wrapper wywołań
każdego backendu sprawdza bieżący licznik przy każdym wywołaniu —
niezgodność ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ odświeżenie po stronie klienta
generuje nowy JWT z aktualnym zestawem uprawnień.

## Tryb fail-open dla Redisa {#redis-fail-open}

Sprawdzanie `permVer` działa w trybie best-effort: awaria Redisa przy operacji GET przechodzi
w tryb fail-open z tagiem logu `auth.permver.fail_open`, analogicznie do
`auth.session.fail_open` (MED-2). Ścieżka unieważniania sesji po stronie bazy danych
pozostaje autorytatywnym wyłącznikiem awaryjnym.

## Zobacz także {#see-also}

- [Nadpisania dla użytkowników](./overrides.md) — co wyzwala inkrementację licznika.
- [Dziennik audytu](./audit-trail.md) — każda inkrementacja jest rejestrowana w audycie
  wraz z mutacją, która ją wywołała.
- Dokumentacja źródłowa `@kysera/rls` — szczegółowe informacje o definiowaniu schematów
  wykraczające poza powyższy mostek.
