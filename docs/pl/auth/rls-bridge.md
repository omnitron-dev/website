---
sidebar_position: 4
id: "pl/auth/rls-bridge"
slug: "/pl/docs/auth/rls-bridge"
title: "Mostek RLS"
description: "Propozycja projektu przenoszenia uprawnień aplikacji do polityki bezpieczeństwa na poziomie wierszy (RLS) w PostgreSQL."
locale: "pl"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# Mostek RLS {#rls-bridge}

:::caution{title="Prymitywy dostarczone w pakietach a architektura aplikacji"}
Niskopoziomowe prymitywy mostka RLS **są już dostarczane** w pakietach
`@omnitron-dev/titan/netron/auth` i `@omnitron-dev/titan-database/rls`:
`mapAuthToRLSAuthContext`, `mapAuthToRLSContext`, `withAuthRLSContext`,
`withSystemRLSContext`, `getCurrentRLSAuthContext`, a także dekoratory strażników
`@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`,
`@RequirePermission`, `@RequireAdmin`, `@RlsProtected` oraz `RlsGuardError`.
Pokazany poniżej wysokopoziomowy wrapper aplikacyjny (`createRlsInvocationWrapper`,
egzekwowanie `permVer` w Redisie oraz mechanizm zapisu `touchUserActivity`) stanowi
architekturę referencyjną, którą komponujesz we własnym pakiecie uwierzytelniania aplikacji.
:::

Powyższa warstwa uwierzytelniania kontroluje dostęp do **wywołań**. `@kysera/rls` kontroluje dostęp do
**wierszy**. Obie korzystają z tej samej tożsamości — kontekstu `AuthContext`
użytkownika — przenoszonego z wrappera wywołań Netron
do zakresu AsyncLocalStorage @kysera RLS.

Ta strona omawia wrapper, strukturę definiowania polityk oraz
egzekwowanie wersji uprawnień dla każdego żądania (`permVer`), które
dzieli gorącą ścieżkę wrappera.

## Wspólny wrapper {#the-shared-wrapper}

Każdy backend we flocie (np. `main`, `accounting`, `storage`,
`messaging`, `analytics`) podpina TEN SAM
`createRlsInvocationWrapper` z `@yourorg/auth-utils`.
Wrapper wykonuje **cztery** operacje przy każdym uwierzytelnionym wywołaniu RPC:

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
gdy Redis staje się dostępny do rozwiązania z kontenera DI; ten sam
klient bazowy pełni jednocześnie rolę mechanizmu sprawdzania permVer oraz
ujścia dla oznaczania aktywności.

### Aktywność użytkownika {#user-activity}

Funkcja pomocnicza `touchUserActivity` wykonuje atomową operację
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — najwyżej
jeden zapis do Redisa na użytkownika co 60 sekund, niezależnie od wolumenu
żądań we wszystkich pięciu backendach. Dedykowana usługa
`UserActivityFlusherService` w `main` działa w interwale 30-sekundowym,
wykonując SCAN przestrzeni nazw dirty, zbiorczą aktualizację
`users.last_active_at` za pomocą zapytania UPDATE FROM VALUES ograniczonego przez `GREATEST()`
(monotonicznego i idempotentnego), a następnie wywołując UNLINK na kluczach.

Najgorszy przypadek opóźnienia od momentu, gdy „użytkownik coś zrobił”, do chwili, gdy „`users.last_active_at`
zostanie zaktualizowane”, wynosi `windowSeconds + flushIntervalMs` ≈ 90 sekund.
Bez żadnego nowego ruchu RPC między backendami — każdy backend zapisuje do
wspólnej przestrzeni nazw w Redisie, a tylko `main` z niej czyta.

## Polityki RLS {#rls-policies}

Polityka to reguła zezwolenia, odmowy lub filtrowania na poziomie tabeli, która działa wewnątrz
wtyczki PRZED każdym zapytaniem SELECT / INSERT / UPDATE / DELETE. Konstruktory
`defineRLSSchema`, `allow`, `deny` i `filter` stanowią
rzeczywiste API `@kysera/rls`, reeksportowane z
`@omnitron-dev/titan-database/rls`. Funkcja warunku
otrzymuje obiekt `PolicyEvaluationContext`: `ctx.auth` dla tożsamości oraz
`ctx.row` (odczyt/aktualizacja/usunięcie) lub `ctx.data` (utworzenie) dla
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

`ctx.auth` (typu `RLSAuthContext`) zawiera pola `userId`, `roles`,
`permissions`, `tenantId`, `attributes` oraz `isSystem` — mostek
wypełnia je na podstawie aplikacyjnego obiektu `AuthContext`, dzięki czemu
warstwa bazy danych widzi tę samą tożsamość, którą sprawdzają bramki po stronie wywołań.

## Poziomy wtyczek STRICT i PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Pojedyncza instancja wtyczki z ustawieniem `allowUnfilteredQueries: true`
w praktyce sprowadza RLS do roli jedynie wskazówki doradczej. Schemat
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
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Zapytania bez kontekstu uwierzytelniania → 0 wierszy / odrzucenie. Wyjątek `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Anonimowe odczyty publiczne działają. Polityki dotyczą uwierzytelnionych wywołujących. |

Wyjątek `skipFor` dla `'system'` jest wbudowany w każdą politykę jako uzasadniona
furtka dla migracji, zadań w tle oraz jawnych
transakcji w warstwie usług.

## Licznik permVer {#permver-counter}

Klucz `perm-v:{userId}` w Redisie jest inkrementowany przez każdą ścieżkę kodu,
która modyfikuje efektywny zestaw uprawnień użytkownika:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Miejsca inkrementacji (produkcja):

| Mutacja                                           | Wywołujący                                        |
|---------------------------------------------------|---------------------------------------------------|
| Zmiana roli platformowej (`adminUpdateRole`)      | `UsersService.adminUpdateRole`                    |
| Nadanie / odebranie nadpisania platformowego dla użytkownika | `UserPermissionService.{grant,revoke,replaceAll}` |
| Nadanie / odebranie nadpisania organizacyjnego dla pracownika | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Wymuszenie przeniesienia własności organizacji    | `OrganizationsService.forceTransferOwnership`     |

Token JWT przenosi migawkę tej wartości w polu `pv`. Wrapper wywołań każdego backendu
sprawdza bieżący licznik przy każdym wywołaniu —
niezgodność ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ odświeżenie po stronie klienta
wystawia nowy token JWT z aktualnym zestawem uprawnień.

## Tryb fail-open Redisa {#redis-fail-open}

Sprawdzanie permVer działa w trybie best-effort: awaria Redisa przy operacji GET przechodzi
w tryb fail-open ze znacznikiem logu `auth.permver.fail_open`, analogicznie do
`auth.session.fail_open` (MED-2). Ścieżka unieważniania sesji po stronie bazy danych
pozostaje autorytatywnym wyłącznikiem awaryjnym (kill switch).

## Zobacz też {#see-also}

- [Nadpisania per użytkownik](./overrides.md) — co wyzwala inkrementację.
- [Ślad audytowy](./audit-trail.md) — każda inkrementacja jest rejestrowana w dzienniku audytu
  wraz z mutacją, która ją wywołała.
- Dokumentacja źródłowa `@kysera/rls` — szczegóły tworzenia schematów
  wykraczające poza opisany wyżej mostek.
