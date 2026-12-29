---
sidebar_position: 4
id: "pl/auth/rls-bridge"
slug: "/pl/docs/auth/rls-bridge"
title: "Mostek RLS"
description: "Propozycja projektu przenoszącego uprawnienia aplikacyjne do polityki zabezpieczeń na poziomie wiersza (RLS) w PostgreSQL."
locale: "pl"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# Mostek RLS {#rls-bridge}

:::caution{title="Dostarczone prymitywy a architektura aplikacji"}
Niskopoziomowe prymitywy mostka RLS są **już dostarczane** w pakietach
`@omnitron-dev/titan/netron/auth` i `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, a także dekoratory strażników
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` oraz `RlsGuardError`
(uwaga: `@RequireRlsContext({ permissions })` sprawdza spełnienie **dowolnego**
uprawnienia (ANY-of) za pomocą `.some(...)`, w przeciwieństwie do Netron
`@Auth({ permissions })`, które wymaga **wszystkich** (ALL-of)).
Przedstawiony poniżej wysokopoziomowy wrapper aplikacyjny (`createRlsInvocationWrapper`,
egzekwowanie `permVer` w Redisie oraz flusher `touchUserActivity`) stanowi
architekturę referencyjną, którą składasz we własnym pakiecie uwierzytelniania aplikacji.
:::

Powyższa warstwa uwierzytelniania kontroluje dostęp do **wywołań**. `@kysera/rls`
kontroluje dostęp do **wierszy**. Obie korzystają z tej samej tożsamości —
obiektu `AuthContext` użytkownika — przenoszonej z wrappera wywołań Netron
do zakresu AsyncLocalStorage dla @kysera RLS.

Ta strona opisuje wrapper, sposób definiowania polityk oraz egzekwowanie wersji
uprawnień (`permVer`) dla każdego żądania, które współdzieli gorącą ścieżkę wrappera.

## Wspólny wrapper {#the-shared-wrapper}

Każdy backend we flocie (np. `main`, `accounting`, `storage`,
`messaging`, `analytics`) podpina TEN SAM
`createRlsInvocationWrapper` z `@yourorg/auth-utils`. Wrapper wykonuje
**cztery** operacje przy każdym uwierzytelnionym wywołaniu RPC:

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

W `bootstrap.ts`:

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
gdy tylko Redis staje się osiągalny z kontenera DI; ten sam
klient pełni jednocześnie rolę źródła odczytów permVer oraz
ujścia zdarzeń aktualizacji aktywności.

### Aktywność użytkownika {#user-activity}

Funkcja pomocnicza `touchUserActivity` wykonuje atomową operację
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — co najwyżej
jeden zapis do Redisa na użytkownika na 60 sekund, niezależnie od wolumenu
żądań we wszystkich pięciu backendach. Dedykowana usługa
`UserActivityFlusherService` w `main` uruchamia się co 30 sekund, aby
przeskanować (SCAN) przestrzeń nazw zmienionych kluczy, wykonać zbiorczą
aktualizację `users.last_active_at` za pomocą zapytania UPDATE FROM VALUES
ograniczonego przez `GREATEST()` (monotonicznego i idempotentnego), a następnie
usunąć klucze poleceniem UNLINK.

Maksymalne opóźnienie od momentu „użytkownik coś zrobił” do chwili „wartość
`users.last_active_at` wzrasta” wynosi `windowSeconds + flushIntervalMs` ≈ 90 sekund.
Brak dodatkowego ruchu RPC między backendami — każdy backend zapisuje do
wspólnej przestrzeni nazw w Redisie, a odczytuje tylko `main`.

## Polityki RLS {#rls-policies}

Polityka to reguła allow/deny/filter przypisana do tabeli, która wykonuje się
wewnątrz wtyczki PRZED każdym zapytaniem SELECT / INSERT / UPDATE / DELETE.
Buildery `defineRLSSchema`, `allow`, `deny`, `filter` należą do rzeczywistego
API `@kysera/rls`, reeksportowanego z `@omnitron-dev/titan-database/rls`.
Funkcja warunku otrzymuje obiekt `PolicyEvaluationContext`: `ctx.auth` dla tożsamości
oraz `ctx.row` (odczyt/aktualizacja/usunięcie) lub `ctx.data` (tworzenie) dla
ocenianego rekordu:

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

`ctx.auth` (typu `RLSAuthContext`) zawiera `userId`, `roles`,
`permissions`, `tenantId`, `attributes` oraz `isSystem` — mostek
wypełnia ten obiekt na podstawie aplikacyjnego `AuthContext`, dzięki czemu
warstwa bazy danych widzi tę samą tożsamość, którą sprawdzają bramki po stronie wywołań.

## Poziomy wtyczki STRICT a PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Pojedyncza instancja wtyczki z ustawieniem `allowUnfilteredQueries: true`
historycznie sprowadzała RLS jedynie do roli wskazówki. Schemat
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

| Poziom | Tabele | Zachowanie |
|---|---|---|
| STRICT | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Zapytania bez kontekstu uwierzytelniania → 0 wierszy / odmowa. Wyjątek `'system'`. |
| PERMISSIVE | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonimowe odczyty publiczne działają. Polityki obowiązują dla uwierzytelnionych wywołujących. |

W każdą politykę wbudowano regułę skipFor dla `'system'` jako pełnoprawny
wyjątek dla migracji, workerów działających w tle oraz jawnych transakcji
w warstwie serwisowej.

## Licznik permVer {#permver-counter}

Klucz `perm-v:{userId}` w Redisie jest inkrementowany przez każdą ścieżkę
kodu, która modyfikuje efektywny zestaw uprawnień użytkownika:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Miejsca inkrementacji (produkcja):

| Mutacja | Wywołujący |
|---|---|
| Zmiana roli platformowej (`adminUpdateRole`) | `UsersService.adminUpdateRole` |
| Nadanie / odebranie nadpisania uprawnień platformowych użytkownika | `UserPermissionService.{grant,revoke,replaceAll}` |
| Nadanie / odebranie nadpisania uprawnień organizacyjnych pracownika | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Wymuszone przekazanie własności organizacji | `OrganizationsService.forceTransferOwnership` |

Token JWT przenosi migawkę licznika w polu `pv`. Wrapper wywołań
każdego backendu odpytuje aktualny licznik przy każdym wywołaniu —
niezgodność ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ odświeżenie po stronie
klienta generuje nowy token JWT z aktualnym zestawem uprawnień.

## Tryb fail-open dla Redisa {#redis-fail-open}

Sprawdzanie permVer działa na zasadzie best-effort: awaria Redisa przy operacji
GET przechodzi w tryb fail-open z tagiem logu `auth.permver.fail_open`, co
odzwierciedla zachowanie `auth.session.fail_open` (MED-2). Ścieżka unieważniania
sesji po stronie bazy danych pozostaje autorytatywnym wyłącznikiem awaryjnym.

## Zobacz także {#see-also}

- [Nadpisania na poziomie użytkownika](./overrides.md) — co wyzwala inkrementację.
- [Ślad audytowy](./audit-trail.md) — każda inkrementacja jest rejestrowana
  w dzienniku audytu wraz z mutacją, która ją wywołała.
- Dokumentacja źródłowa `@kysera/rls` — szczegóły tworzenia schematów
  wykraczające poza opisany powyżej mostek.
