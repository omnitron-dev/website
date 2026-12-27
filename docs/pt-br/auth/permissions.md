---
sidebar_position: 1
id: "pt-br/auth/permissions"
slug: "/pt-br/docs/auth/permissions"
title: "Permissões"
description: "Veja como os padrões de permissão correspondem no núcleo de acesso compartilhado e onde uma aplicação deve aplicar o resultado."
locale: "pt-br"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# Permissões {#permissions}

A correspondência de permissões é implementada [no núcleo de acesso compartilhado](./access-policy.md).
O `@Auth({ permissions })` do Netron usa correspondência **explícita**. As políticas da aplicação
podem optar pela correspondência **hierárquica**, o padrão de `access/permissions`.
Os exemplos nesta página descrevem gates de transporte e catálogos de aplicação;
os papéis de operador do supervisor permanecem uma política separada.

## Gramática {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Exemplos                                  | Observações                                   |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domínio de nível superior                     |
| `resource`  | `users`, `shops`, `employees`             | Entidade dentro do escopo                     |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verbo sobre o recurso                         |
| `sub`       | `own`, `assigned`                         | Refinamento opcional (ex.: `posts.edit.own`)  |

Exemplos de chaves para um registro pertencente à aplicação:

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## Curingas {#wildcards}

Conceder um curinga autoriza todas as chaves que correspondem ao prefixo.

| Concedida            | Autoriza                                                            |
|----------------------|---------------------------------------------------------------------|
| `*`                  | Todas as permissões em todos os escopos (reservado para o papel de proprietário) |
| `admin.*`            | Todas as chaves que começam com `admin.` (`admin.users.list`, `admin.users.ban`, …) |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                            |

O `.*` no final é a forma explícita (e única) de curinga: a
entrada concedida deve terminar em `.*` para que a expansão de prefixo se aplique. Um
prefixo simples sem o asterisco (`admin.users`) no **modo explícito** autoriza **apenas**
a chave exata `admin.users` — ele não concede implicitamente as
chaves abaixo dela. Escreva explicitamente `.*` quando quiser dizer "tudo abaixo
disso".

## Composição {#composition}

Um método que lista duas permissões em `@Auth({permissions})`
exige *ambas* por padrão:

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

Para semântica de *qualquer uma*, registre `BuiltInPolicies.requireAnyPermission`
no `PolicyEngine` e referencie-a pelo nome gerado. O campo
`policies` de `@Auth` aceita **strings de nome** de política (ou uma
expressão `{ all } / { any }` / `and|or|not` delas), nunca
objetos de política inline:

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

Veja [Condições ABAC](./abac-conditions.md) para uma
composição mais rica (and / or / not, horário do dia, gates de MFA).

## Comparador {#matcher}

`permissionMatches(granted, required)` retorna verdadeiro quando:

1. `granted === '*'` (curinga completo)
2. `granted === required` (correspondência exata)
3. `granted` termina em `.*` e `required` começa com o prefixo
   (ex.: `admin.users.*` cobre `admin.users.ban`)

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

O comparador fica em
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
(`netron/auth/utils.ts`). `hasPermission(grantedPermissions, required)`
o aplica sobre um conjunto concedido (verdadeiro quando qualquer entrada concedida
cobre `required`). `@Auth({ permissions })` exige **todas** as
permissões listadas, cada uma resolvida por meio desse comparador.

## Escopos {#scopes}

Dois escopos já vêm prontos de fábrica; ambos compartilham o comparador, o
formato do registro e o mecanismo de sobrescrita — eles diferem apenas em
onde a concessão é armazenada.

| Escopo      | Armazenamento                                  | Decorador                         |
|-------------|------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

O decorador de escopo `org` aceita um `OrgIdResolver` para que uma única
permissão se aplique a uma organização específica extraída dos
argumentos da chamada:

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validação {#validation}

Cada chave de permissão referenciada em uma definição de papel é
validada contra o registro no momento da escrita:

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` rejeitam toda a mutação diante de qualquer
chave desconhecida — o registro é a fonte da verdade e erros de digitação
nunca chegam à camada de persistência.

## Veja também {#see-also}

- [Sobrescritas por usuário](./overrides.md) — concessões aditivas em um
  único usuário sem alterar seu papel.
- [Condições ABAC](./abac-conditions.md) — gates não baseados em permissão
  (janela de tempo, MFA, IP).
- [Modelo mental](./mental-model.md) — como as camadas se compõem.
