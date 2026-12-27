---
sidebar_position: 1
id: "pl/auth/permissions"
slug: "/pl/docs/auth/permissions"
title: "Uprawnienia"
description: "Sprawdź, jak dopasowywane są wzorce uprawnień we wspólnym rdzeniu dostępu oraz gdzie aplikacja musi egzekwować wynik."
locale: "pl"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Uprawnienia {#permissions}

Dopasowywanie uprawnień jest zaimplementowane we [wspólnym rdzeniu dostępu](./access-policy.md).
Dekorator `@Auth({ permissions })` w Netronie używa dopasowania **jawnego**. Polityki aplikacji mogą wybrać dopasowanie **hierarchiczne**, które jest domyślnym trybem `access/permissions`.
Przykłady na tej stronie opisują bramki transportowe i katalogi aplikacji; role operatorskie supervisora pozostają osobną polityką.

## Gramatyka {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Przykłady                                 | Uwagi                                            |
|-------------|-------------------------------------------|--------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domena najwyższego poziomu                       |
| `resource`  | `users`, `shops`, `employees`             | Encja wewnątrz zakresu                           |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Czasownik opisujący operację na zasobie          |
| `sub`       | `own`, `assigned`                         | Opcjonalne doprecyzowanie (np. `posts.edit.own`) |

Przykładowe klucze dla rejestru należącego do aplikacji:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Symbole wieloznaczne {#wildcards}

Przyznanie symbolu wieloznacznego autoryzuje każdy klucz pasujący do prefiksu.

| Przyznane            | Autoryzuje                                                                             |
|----------------------|----------------------------------------------------------------------------------------|
| `*`                  | Każde uprawnienie w każdym zakresie (zarezerwowane dla roli właściciela)               |
| `admin.*`            | Każdy klucz zaczynający się od `admin.` (`admin.users.list`, `admin.users.ban`, …)     |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                               |

Końcowe `.*` jest jawną (i jedyną) formą symbolu wieloznacznego:
przyznany wpis musi kończyć się na `.*`, aby zadziałało rozwijanie prefiksu. Sam
prefiks bez gwiazdki (`admin.users`) w **trybie jawnym** autoryzuje **wyłącznie**
dokładny klucz `admin.users` — nie przyznaje niejawnie kluczy znajdujących się
poniżej niego. Zapisz jawnie `.*`, gdy masz na myśli „wszystko poniżej”.

## Kompozycja {#composition}

Metoda wymieniająca dwa uprawnienia w `@Auth({permissions})`
wymaga domyślnie *obu* z nich:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Aby uzyskać semantykę *któregokolwiek z nich*, zarejestruj `BuiltInPolicies.requireAnyPermission`
w `PolicyEngine` i odwołaj się do niego przez wygenerowaną nazwę. Pole
`policies` dekoratora `@Auth` przyjmuje **ciągi znaków z nazwami** polityk (lub złożone z nich
wyrażenie `{ all } / { any }` / `and|or|not`), nigdy
obiekty polityk przekazane bezpośrednio:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Zobacz [warunki ABAC](./abac-conditions.md), aby poznać bardziej rozbudowaną
kompozycję (and / or / not, pora dnia, bramki MFA).

## Mechanizm dopasowania {#matcher}

Funkcja `permissionMatches(granted, required)` zwraca true, gdy:

1. `granted === '*'` (pełny symbol wieloznaczny)
2. `granted === required` (dokładne dopasowanie)
3. `granted` kończy się na `.*`, a `required` zaczyna się od tego prefiksu
   (np. `admin.users.*` obejmuje `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

Mechanizm dopasowania znajduje się w pakiecie
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). Funkcja `hasPermission(grantedPermissions, required)`
stosuje go względem zbioru przyznanych uprawnień (zwraca true, gdy dowolny przyznany wpis
pokrywa `required`). Dekorator `@Auth({ permissions })` wymaga **wszystkich**
wymienionych uprawnień, z których każde jest rozstrzygane za pomocą tego mechanizmu dopasowania.

## Zakresy {#scopes}

Domyślnie dostarczane są dwa zakresy; oba współdzielą mechanizm dopasowania,
strukturę rejestru oraz mechanizm nadpisań — różnią się jedynie
miejscem przechowywania przyznanego uprawnienia.

| Zakres      | Przechowywanie                                        | Dekorator                         |
|-------------|-------------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`      | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

Dekorator zakresu organizacji przyjmuje `OrgIdResolver`, dzięki czemu pojedyncze
uprawnienie dotyczy konkretnej organizacji wyodrębnionej z
argumentów wywołania:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Walidacja {#validation}

Każdy klucz uprawnienia użyty w definicji roli jest
walidowany względem rejestru w momencie zapisu:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` odrzucają całą mutację przy każdym
nieznanym kluczu — rejestr jest źródłem prawdy, a literówki
nigdy nie trafiają do warstwy persystencji.

## Zobacz także {#see-also}

- [Nadpisania dla poszczególnych użytkowników](./overrides.md) — addytywne uprawnienia dla
  pojedynczego użytkownika bez podnoszenia jego roli.
- [Warunki ABAC](./abac-conditions.md) — bramki niezwiązane z uprawnieniami
  (okno czasowe, MFA, IP).
- [Model mentalny](./mental-model.md) — jak poszczególne warstwy łączą się ze sobą.
