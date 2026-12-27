---
sidebar_position: 50
id: "pl/titan/migrations/auth-1-to-2"
slug: "/pl/docs/titan/migrations/auth-1-to-2"
title: "Migracja Auth v1 → v2"
description: "Propozycja projektu przeniesienia aplikacji na planowany model autoryzacji."
locale: "pl"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Migracja: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="RFC projektu"}
Ten plan migracji towarzyszy planowanemu stosowi autoryzacji opisanemu w sekcji [Uwierzytelnianie i autoryzacja](../../auth/index.md). Zunifikowany silnik uprawnień, claim `pv` oraz mostek RLS to docelowe kształty — nie są to zmiany wdrożone w bieżącej kompilacji Omnitron. Traktuj poniższe kroki jako kontrakt aktualizacji przekazywany zespołowi platformowemu wdrażającemu ten stos.
:::

Warstwa Auth zyskała zunifikowany silnik uprawnień, fasady
dekoratorów, nadpisania na poziomie użytkownika, propagację `permVer`
w czasie rzeczywistym oraz bardziej rygorystyczny podział poziomów RLS.
Struktura przesyłanego tokenu JWT rozszerzyła się o jeden nowy claim
(`pv`); wszystko pozostałe zachowuje kompatybilność wsteczną lub daje się
zaktualizować za pomocą codemodu.

Na tej stronie zestawiono zmiany w miejscach wywołań dla istniejących
aplikacji aktualizowanych z warstwy sprzed unifikacji.

## TL;DR {#tldr}

| Przed | Po |
|---|---|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})` | `@RequirePlatformPermission('admin.users.list')` |
| Metoda serwisu `this.requirePermission(actor, orgId, 'shops.create')` | (stopniowo) `@RequireOrgPermission('org.shops.create')` na RPC; zachowaj strażnika w warstwie serwisu jako dodatkową warstwę obrony |
| Frontend `user.platformRole === 'admin'` | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">` |
| Frontend `<RoleGuard roles={['admin','superadmin']}>` | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>` |
| Zdefiniowane wprost `ADMIN_ROLES = ['admin','superadmin']` w trzech plikach | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'` |

## Ciągi uprawnień {#permission-strings}

Klucze uprawnień nie uległy zmianie. Zbiór się POWIĘKSZYŁ (nowe wpisy:
`admin.users.permissions`, `admin.orgs.*`,
`admin.security.impersonate`, cały rejestr `org.*`); stare
klucze nadal działają. Mechanizm dopasowywania jest teraz spójny we wszystkich
zakresach — symbole wieloznaczne (`admin.*`) oraz hierarchiczne nadawanie przez prefiks
(`admin.users` nadaje `admin.users.ban`) działają identycznie na poziomie
platformy i organizacji.

## Fasady dekoratorów {#decorator-façades}

Dekoratory `@RequirePlatformPermission` oraz `@RequireOrgPermission`
kompilują się do:

| Dekorator | Forma bazowa |
|---|---|
| `@RequirePlatformPermission(p)` | `@Public({auth:{permissions:[p]}})` |
| `@RequirePlatformPermission(p, { roles })` | `@Public({auth:{permissions:[p], roles}})` |
| `@RequireOrgPermission(p)` | `@Public({auth:{policies:[org-permission:p:default]}})` |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])` | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)` | Złożenie OR (platform || org) |

Migracja jest mechaniczna. Gotowy codemod (w pliku
`scripts/migrate-auth-decorators.mjs`) obsługuje oba warianty —
możesz też po prostu wyszukać `@Public({ auth: { ` za pomocą grepa i przepisać wywołania ręcznie;
wariant platformowy jest zdecydowanie najczęstszy.

## Claim `permVer` w JWT {#permver-jwt-claim}

Token dostępu zyskał jeden nowy claim:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Weryfikatory, które **nie** sprawdzają `pv`, działają dalej bez zmian —
pole jest ignorowane. Weryfikatory korzystające z
`createRlsInvocationWrapper` z pakietu `@yourorg/auth-utils` otrzymują
egzekwowanie `pv` od razu po przekazaniu klienta `permVerRedis`.

Handler po stronie klienta powinien traktować
`PERMISSION_VERSION_STALE` (401) tak samo jak `TOKEN_EXPIRED` —
uruchomić przepływ odświeżania tokenu i ponowić wywołanie. Kanoniczna
implementacja dodaje trzy linie do istniejącej logiki odświeżania przy błędzie 401
w wrapperze RPC Netron.

## Nadpisania uprawnień na poziomie użytkownika {#per-user-permission-overrides}

Nowa warstwa API; istniejące aplikacje nie wymagają żadnej migracji — wdrożenie
nadpisań ma charakter wyłącznie przyrostowy. Najważniejsze elementy:

- Baza danych: `users.customPermissions: jsonb` (migracja 045).
- Serwis: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission`
  / `adminRevokeUserPermission` / `adminSetUserPermissions`
  w `UsersService`, chronione uprawnieniem `admin.users.permissions`.
- Identyczny kształt w zakresie organizacji dla `employees.customPermissions`
  poprzez `EmployeePermissionService`.

Więcej informacji o działaniu w czasie rzeczywistym znajdziesz w sekcji [Nadpisania na poziomie użytkownika](../../auth/overrides.md).

## Podział wtyczki RLS {#rls-plugin-split}

Dotychczasowa pojedyncza wtyczka `rlsPlugin({ allowUnfilteredQueries: true,
requireContext: false })` zostaje zastąpiona dwiema instancjami:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Jeśli Twoja aplikacja ma zadania w tle (workers) lub skrypty odpytujące tabele STRICT
(`audit_logs`, `platform_roles`, `users`, `user_sessions`,
`organization_roles`) bez uwierzytelnionego kontekstu,
MUSZĄ one wejść w kontekst roli `'system'` — dotychczasowe ciche
pomijanie kontroli przez brak kontekstu przestało istnieć.

Zobacz [Mostek RLS](../../auth/rls-bridge.md), aby poznać kontrakt mostka
oraz mechanizm awaryjny `'system'`.

## Frontend {#frontend}

Bramki prezentacyjne zostały rozdzielone na dwa prymitywy:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

Największy wpływ miała migracja bramki sekcji `/admin` —
wcześniej był to zakodowany na stałe zestaw ról `['admin','superadmin']`, który
blokował dostęp dla `moderator` i `security`; teraz `PermissionGuard`
ze wspólnym warunkiem `any-of` dla uprawnień administracyjnych otwiera tę sekcję dla każdego
poziomu posiadającego co najmniej jedną zdolność administracyjną.

## DTO — usunięte pola aktora {#dtos--removed-actor-fields}

Ze wszystkich DTO metod RPC `admin*` usunięto pole `adminId: string`.
To samo dotyczy pola `viewerId` w `getProfile` / `getProfileByUsername` /
`getFollowers` / `getFollowing`. Serwer wyprowadza aktora
ze zweryfikowanego tokenu JWT za pomocą `actorId()` — klient nie ma już
możliwości deklarowania, że działa jako inny administrator.

Jeśli Twój klient wysyłał te pola, nowe DTO odrzucą je na
granicy walidacji zod; po prostu usuń to pole z wywołania.

## Szybka weryfikacja poprawności {#quick-sanity-check}

Po aktualizacji każdy backend powinien:

1. Uruchamiać się przez omnitron bez błędów.
2. Zwracać `HTTP 200` pod adresem `/health`.
3. Przy PIERWSZYM uwierzytelnionym wywołaniu nie zapisywać nic szczególnego
   (ścieżka optymistyczna) ALBO zalogować wpis `auth.session.fail_open`,
   jeśli Redis jest nieosiągalny (znacznik telemetryczny MED-2).

Odpowiedź `PERMISSION_VERSION_STALE` (401) w momencie zmiany roli jest
nowym standardem — przepływ odświeżania tokenu po stronie klienta obsługuje ją
w sposób przezroczysty.
