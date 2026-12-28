---
sidebar_position: 1
id: "pl/auth/permissions"
slug: "/pl/docs/auth/permissions"
title: "Uprawnienia"
description: "Sprawdź, jak wzorce uprawnień są dopasowywane we wspólnym rdzeniu dostępu oraz gdzie aplikacja musi egzekwować wynik."
locale: "pl"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Uprawnienia {#permissions}

Dopasowywanie uprawnień jest zaimplementowane we [wspólnym rdzeniu dostępu](./access-policy.md).
Dekorator `@Auth({ permissions })` w Netronie używa dopasowania **jawnego**. Polityki aplikacji
mogą wybrać dopasowanie **hierarchiczne** — domyślne dla `access/permissions`.
Przykłady na tej stronie opisują bramki warstwy transportowej oraz katalogi aplikacji;
role operatorskie nadzorcy pozostają osobną polityką.

## Gramatyka {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Przykłady                                 | Uwagi                                              |
|-------------|-------------------------------------------|----------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domena najwyższego poziomu                         |
| `resource`  | `users`, `shops`, `employees`             | Encja wewnątrz zakresu                             |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Operacja (czasownik) na zasobie                    |
| `sub`       | `own`, `assigned`                         | Opcjonalne doprecyzowanie (np. `posts.edit.own`)   |

Przykładowe klucze dla rejestru zarządzanego przez aplikację:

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

Nadanie symbolu wieloznacznego autoryzuje każdy klucz pasujący do prefiksu.

| Nadane               | Autoryzuje                                                                 |
|----------------------|----------------------------------------------------------------------------|
| `*`                  | Każde uprawnienie w każdym zakresie (zarezerwowane dla roli właściciela)   |
| `admin.*`            | Każdy klucz zaczynający się od `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                   |

Końcowe `.*` to jawna (i jedyna) forma symbolu wieloznacznego: aby zadziałało
rozwinięcie prefiksu, nadany wpis musi kończyć się na `.*`. Sam
prefiks bez gwiazdki (`admin.users`) w **trybie jawnym** autoryzuje **wyłącznie**
dokładny klucz `admin.users` — nie przyznaje niejawnie kluczy
znajdujących się pod nim. Zapisz jawnie `.*`, gdy masz na myśli „wszystko poniżej”.

## Kompozycja {#composition}

Metoda wymieniająca dwa uprawnienia w `@Auth({permissions})`
domyślnie wymaga *obu* z nich:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Aby uzyskać semantykę *jednego z uprawnień*, zarejestruj `BuiltInPolicies.requireAnyPermission`
w `PolicyEngine` i odwołaj się do niej przez wygenerowaną nazwę. Pole
`policies` dekoratora `@Auth` przyjmuje **ciągi znaków z nazwami** polityk (lub złożone z nich
wyrażenie `{ all } / { any }` / `and|or|not`), nigdy
obiektów polityk przekazywanych bezpośrednio:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Zobacz [warunki ABAC](./abac-conditions.md), aby poznać bogatsze
możliwości kompozycji (and / or / not, pora dnia, bramki MFA).

## Mechanizm dopasowania {#matcher}

`permissionMatches(granted, required)` zwraca wartość true, gdy:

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

Funkcja dopasowująca znajduje się w
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
stosuje ją wobec zbioru nadanych uprawnień (zwraca wartość true, gdy dowolny nadany wpis
obejmuje `required`). `@Auth({ permissions })` wymaga **wszystkich**
wymienionych uprawnień, z których każde jest sprawdzane przez ten mechanizm dopasowania.

## Zakresy {#scopes}

:::caution{title="Wzorzec po stronie aplikacji"}
Pakiety `@omnitron-dev/access` i `@omnitron-dev/titan` dostarczają mechanizm dopasowania uprawnień
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) oraz bramkę
`@Auth({ permissions, policies })` z Netrona. Dekoratory specyficzne dla zakresów
(`@RequirePlatformPermission`, `@RequireOrgPermission`), tabele ról oraz
stałe katalogów (`PLATFORM_PERMISSIONS`) to **wzorce warstwy aplikacji**,
które definiujesz na bazie tych prymitywów — nie są one gotowymi eksportami pakietów.
:::

Typowy układ wielodostępny (multi-tenant) definiuje dwa zakresy aplikacji, które współdzielą
ten sam mechanizm dopasowania, kształt rejestru i mechanizm nadpisań, różniąc się jedynie miejscem
przechowywania poszczególnych nadań:

| Zakres      | Typowe miejsce zapisu w aplikacji                   | Przykładowy własny dekorator     |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

Implementując w aplikacji dekorator zakresu organizacji, spraw, aby przyjmował
`OrgIdResolver` — dzięki temu jeden klucz uprawnienia będzie zawężony do organizacji wyodrębnionej
z argumentów wywołania:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Walidacja {#validation}

Waliduj każdy klucz uprawnienia użyty w mutacji roli aplikacji
względem katalogu swojej aplikacji, korzystając z `isValidPermissionKey` z pakietu
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Odrzucaj w serwisie aplikacji całą mutację tworzenia lub aktualizacji roli
w przypadku dowolnego nieznanego klucza — katalog jest źródłem prawdy, dzięki czemu literówki nigdy
nie trafią do warstwy utrwalania.

## Zobacz też {#see-also}

- [Nadpisania dla pojedynczych użytkowników](./overrides.md) — addytywne nadania dla
  pojedynczego użytkownika bez podnoszenia jego roli.
- [Warunki ABAC](./abac-conditions.md) — bramki nieoparte na uprawnieniach
  (okno czasowe, MFA, IP).
- [Model mentalny](./mental-model.md) — jak łączą się poszczególne warstwy.
