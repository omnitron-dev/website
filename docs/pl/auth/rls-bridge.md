---
sidebar_position: 4
id: "pl/auth/rls-bridge"
slug: "/pl/docs/auth/rls-bridge"
title: "Mostek RLS"
description: "Propozycja projektu przenoszenia uprawnień aplikacji do polityki bezpieczeństwa na poziomie wierszy w PostgreSQL."
locale: "pl"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# Mostek RLS {#rls-bridge}

:::caution{title="Dostarczone prymitywy a architektura aplikacji"}
Niskopoziomowe prymitywy mostka RLS są **już dostarczane** w
`@omnitron-dev/titan/netron/auth` oraz `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, a także `getCurrentRLSAuthContext` (eksportowane wyłącznie z
`@omnitron-dev/titan/netron/auth`) oraz dekoratory strażników
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` i `RlsGuardError`
(uwaga: `@RequireRlsContext({ permissions })` sprawdza spełnienie **KTÓREGOKOLWIEK** z uprawnień za pomocą
`.some(...)`, w przeciwieństwie do `@Auth({ permissions })` w Netron, które wymaga **WSZYSTKICH**).
Przedstawiony poniżej wysokopoziomowy wrapper aplikacyjny (`createRlsInvocationWrapper`, egzekwowanie
`permVer` w Redisie oraz flusher `touchUserActivity`) stanowi
architekturę referencyjną, którą składasz we własnym pakiecie uwierzytelniania aplikacji.
:::

Powyższa warstwa uwierzytelniania kontroluje dostęp do **wywołań**. `@kysera/rls` kontroluje dostęp do
**wierszy**. Obie korzystają z tej samej tożsamości — obiektu
`AuthContext` użytkownika — przekazywanej z wrappera wywołań Netron
do zakresu AsyncLocalStorage w @kysera RLS.

Na tej stronie omówiono wrapper, sposób definiowania polityk oraz
egzekwowanie wersji uprawnień (`permVer`) dla każdego żądania, które
współdzieli gorącą ścieżkę wrappera.

## Współdzielony wrapper {#the-shared-wrapper}

Każdy backend we flocie (np. `main`, `accounting`, `storage`,
`messaging`, `analytics`) podłącza TEN SAM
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
bazowy klient obsługuje zarówno odczyt permVer, jak i
zapis znaczników aktywności.

### Aktywność użytkownika {#user-activity}

Funkcja pomocnicza `touchUserActivity` wykonuje atomowe polecenie
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — maksymalnie
jeden zapis w Redisie na użytkownika co 60 sekund, niezależnie od
wolumenu żądań we wszystkich pięciu backendach. Dedykowana usługa
`UserActivityFlusherService` w `main` uruchamia się w 30-sekundowym
interwale, aby przeskanować (SCAN) przestrzeń nazw oznaczoną jako dirty, wsadowo zaktualizować
`users.last_active_at` za pomocą zapytania UPDATE FROM VALUES ograniczonego funkcją `GREATEST()`
(monotonicznego i idempotentnego), a następnie usunąć klucze poleceniem UNLINK.

Maksymalne opóźnienie od momentu wykonania akcji przez użytkownika do aktualizacji
`users.last_active_at` wynosi `windowSeconds + flushIntervalMs` ≈ 90 sekund.
Rozwiązanie nie generuje żadnego dodatkowego ruchu RPC między backendami — każdy backend zapisuje do
współdzielonej przestrzeni nazw w Redisie, a odczytuje wyłącznie `main`.

## Polityki RLS {#rls-policies}

Polityka to reguła allow/deny/filter przypisana do tabeli, która wykonuje się wewnątrz
wtyczki PRZED każdym zapytaniem SELECT / INSERT / UPDATE / DELETE. Buildery
`defineRLSSchema`, `allow`, `deny`, `filter` należą do
właściwego API `@kysera/rls`, reeksportowanego z
`@omnitron-dev/titan-database/rls`. Funkcja warunku
otrzymuje obiekt `PolicyEvaluationContext`: `ctx.auth` zawierający tożsamość oraz
`ctx.row` (dla odczytu/aktualizacji/usunięcia) lub `ctx.data` (dla utworzenia) reprezentujący oceniany rekord:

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

`ctx.auth` (typu `RLSAuthContext`) przechowuje pola `userId`, `roles`,
`permissions`, `tenantId`, `attributes` oraz `isSystem` —
mostek wypełnia je na podstawie obiektu `AuthContext` aplikacji, dzięki czemu
warstwa bazy danych widzi tę samą tożsamość, którą sprawdzają bramki po stronie wywołań.

## Poziomy wtyczki STRICT vs PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Pojedyncza instancja wtyczki z opcją `allowUnfilteredQueries: true`
w praktyce sprowadza RLS jedynie do roli zalecenia. Schemat
został podzielony na dwa poziomy za pomocą dwóch instancji wtyczki:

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

| Poziom      | Tabele                                                                     | Zachowanie                                                                |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Zapytania bez kontekstu uwierzytelniania → 0 wierszy / odrzucenie. Wyjście awaryjne `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonimowe odczyty publiczne działają. Polityki mają zastosowanie do uwierzytelnionych wywołujących.    |

Opcja skipFor dla roli `'system'` jest wbudowana w każdą politykę jako prawomocne
obejście dla migracji, workerów działających w tle oraz jawnych
transakcji w warstwie usług.

## Licznik permVer {#permver-counter}

Klucz `perm-v:{userId}` w Redisie jest inkrementowany przez każdą ścieżkę kodu,
która modyfikuje efektywny zestaw uprawnień użytkownika:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Miejsca inkrementacji (produkcja):

| Mutacja                                          | Wywołujący                                            |
|---------------------------------------------------|---------------------------------------------------|
| Zmiana roli platformowej (`adminUpdateRole`)          | `UsersService.adminUpdateRole`                    |
| Nadanie / cofnięcie nadpisania uprawnień platformowych użytkownika         | `UserPermissionService.{grant,revoke,replaceAll}` |
| Nadanie / cofnięcie nadpisania uprawnień organizacyjnych pracownika          | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Wymuszone przeniesienie własności organizacji                       | `OrganizationsService.forceTransferOwnership`     |

Token JWT przenosi migawkę tego licznika w polu `pv`. Wrapper wywołań
każdego backendu sprawdza bieżącą wartość licznika przy każdym wywołaniu —
rozbieżność ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ odświeżenie sesji po stronie klienta
wystawia nowy token JWT z aktualnym zestawem uprawnień.

## Tryb fail-open dla Redisa {#redis-fail-open}

Weryfikacja permVer działa na zasadzie best-effort: awaria Redisa podczas operacji GET powoduje przejście
w tryb fail-open z tagiem logów `auth.permver.fail_open`, analogicznie do
`auth.session.fail_open` (MED-2). Mechanizm unieważniania sesji po stronie bazy danych
pozostaje autorytatywnym wyłącznikiem awaryjnym.

## Zobacz także {#see-also}

- [Nadpisania dla poszczególnych użytkowników](./overrides.md) — co wyzwala inkrementację.
- [Ścieżka audytu](./audit-trail.md) — każda inkrementacja jest rejestrowana w logach audytu
  wraz z mutacją, która ją wywołała.
- Dokumentacja źródłowa `@kysera/rls` — szczegóły tworzenia schematów
  wykraczające poza opisany powyżej mostek.
