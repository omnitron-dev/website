---
sidebar_position: 2
id: "pl/auth/overrides"
slug: "/pl/docs/auth/overrides"
title: "Nadpisania na poziomie użytkownika"
description: "Propozycja projektu nadawania lub odbierania pojedynczego uprawnienia obok domyślnych uprawnień roli."
locale: "pl"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Nadpisania na poziomie użytkownika {#per-user-overrides}

:::caution{title="RFC projektu"}
Indywidualne nadpisania uprawnień użytkowników nakładane na domyślne uprawnienia ról są częścią planowanego stosu autoryzacji. Obecnie Omnitron przechowuje wyłącznie pary `(user, role)`; poniższa tabela nadpisań oraz reguły łączenia stanowią projekt docelowy.
:::

**Efektywny zbiór uprawnień** użytkownika stanowi sumę zbiorów:

1. domyślnych uprawnień każdej posiadanej przez niego roli ORAZ
2. wszelkich **uprawnień niestandardowych** nadanych mu bezpośrednio.

Warstwa nadpisań jest ściśle addytywna — nadpisania mogą wyłącznie
DODAWAĆ uprawnienia; aby usunąć uprawnienie wynikające z roli, należy
zmienić rolę użytkownika zamiast negować pojedynczy wpis. Dzięki temu
ścieżka rozwiązywania uprawnień pozostaje pojedynczą sumą zbiorów bez
nieoczekiwanej semantyki odejmowania.

## Dlaczego istnieją nadpisania {#why-overrides-exist}

Bez nadpisań jedynym sposobem na przyznanie jednemu moderatorowi
pojedynczej dodatkowej możliwości — powiedzmy `admin.security.alerts` —
byłoby awansowanie go na poziom `security`, co wiąże się z nadaniem
całego pakietu `admin.security.*`. Nadpisania pozwalają wyrazić węższą
intencję bez efektów ubocznych.

## Dwa zakresy, identyczny kształt {#two-scopes-identical-shape}

| Zakres      | Kolumna w bazie                              | Serwis                                   |
|-------------|----------------------------------------------|------------------------------------------|
| Platforma   | `users.customPermissions: string[]`          | `UserPermissionService`                  |
| Organizacja | `employees.customPermissions: string[]`      | `EmployeePermissionService`              |

Każdy serwis udostępnia te same trzy operacje:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Każda mutacja wykonuje atomowo trzy czynności:

1. **Waliduje** klucz uprawnienia względem kanonicznego
   rejestru (`isValidPlatformPermission` /
   `isValidOrgPermission`). Literówki są odrzucane.
2. **Zapisuje wiersz w dzienniku audytu** (`actorType: 'admin'`,
   `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Podbija wersję uprawnień celu**, dzięki czemu każdy aktywny
   token dostępu posiadany przez użytkownika staje się nieaktualny przy
   kolejnym żądaniu, a przepływ odświeżania wystawia nowy token ze
   zaktualizowanym zbiorem.

## Rozwiązywanie uprawnień {#resolution}

`auth.service.signin` / `refresh` odczytuje zarówno zbiór wynikający
z roli, jak i nadpisania, a następnie zapisuje ich sumę bezpośrednio
w tokenie JWT:

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

Ten sam schemat obowiązuje w zakresie organizacji za pośrednictwem
`DynamicPolicyService.loadPermissions`.

## Propagacja na żywo {#live-propagation}

Nadanie lub odebranie uprawnienia wywołuje metodę `AuthService.bumpPermissionVersion(userId)`,
która inkrementuje licznik `omni:perm-v:{userId}` w Redisie.
Przy każdym uwierzytelnionym wywołaniu wrapper wywołania
([Mostek RLS → egzekwowanie permVer](./rls-bridge.md)) porównuje
pole `pv` tokena JWT z bieżącym licznikiem:

- Równe → żądanie jest realizowane.
- Migawka w tokenie starsza → `PERMISSION_VERSION_STALE` (401).
  Kliencki przepływ odświeżania tokena wystawia nowy JWT z aktualnym
  zbiorem uprawnień; pierwotne żądanie jest automatycznie ponawiane.
  Bez ponownego logowania.

Okno propagacji jest ograniczone czasem jednego cyklu komunikacji (round-trip) RPC.

## Interfejs RPC administratora {#admin-rpc-surface}

Endpointy po stronie platformy znajdują się w `UsersService` i są
chronione uprawnieniem `admin.users.permissions` (zadeklarowanym w
rejestrze jako `critical` — ogólna rola `admin` NIE otrzymuje go
domyślnie; operator nadaje je jawnie):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Endpointy po stronie organizacji znajdują się w `Organizations` i
korzystają z tego samego uprawnienia `org.roles.assign`, które służy
do przypisywania ról (indywidualne nadpisania dla pracowników należą
do tego samego zakresu uprawnień co przypisywanie ról w organizacji):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Zobacz także {#see-also}

- [Uprawnienia](./permissions.md) — rejestr, gramatyka, mechanizm dopasowywania.
- [Mostek RLS](./rls-bridge.md) — licznik permVer + wrapper wywołań.
- [Ślad audytowy](./audit-trail.md) — co zapisuje każda mutacja.
