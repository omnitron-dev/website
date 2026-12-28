---
sidebar_position: 1
id: "pt-br/auth/permissions"
slug: "/pt-br/docs/auth/permissions"
title: "Permissões"
description: "Confira como os padrões de permissão são correspondidos no núcleo de acesso compartilhado e onde uma aplicação deve impor o resultado."
locale: "pt-br"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# Permissões {#permissions}

A correspondência de permissões é implementada [no núcleo de acesso compartilhado](./access-policy.md).
O `@Auth({ permissions })` do Netron usa correspondência **explícita**. As políticas da aplicação
podem escolher a correspondência **hierárquica**, que é o padrão de `access/permissions`.
Os exemplos nesta página descrevem portões de transporte e catálogos de aplicação;
os papéis de operador do supervisor permanecem como uma política separada.

## Gramática {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| Token       | Exemplos                                  | Observações                                          |
|-------------|-------------------------------------------|------------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | Domínio de nível superior                            |
| `resource`  | `users`, `shops`, `employees`             | Entidade dentro do escopo                            |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| Verbo aplicado ao recurso                            |
| `sub`       | `own`, `assigned`                         | Refinamento opcional (por exemplo, `posts.edit.own`) |

Chaves de exemplo para um registro pertencente à aplicação:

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

| Concedido            | Autoriza                                                                             |
|----------------------|--------------------------------------------------------------------------------------|
| `*`                  | Todas as permissões em todos os escopos (reservado para o papel de proprietário)     |
| `admin.*`            | Todas as chaves que começam com `admin.` (`admin.users.list`, `admin.users.ban`, …)  |
| `admin.users.*`      | `admin.users.list`, `admin.users.ban`, …                                             |

O `.*` ao final é a forma explícita (e única) de curinga: a entrada
concedida deve terminar em `.*` para que a expansão de prefixo seja aplicada. Um
prefixo simples sem o asterisco (`admin.users`) no **modo explícito** autoriza **apenas**
a chave exata `admin.users` — ele não concede implicitamente as chaves
abaixo dela. Escreva `.*` explicitamente quando você quiser dizer "tudo abaixo
daqui".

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

Consulte [Condições ABAC](./abac-conditions.md) para uma composição
mais rica (and / or / not, horário do dia, portões de MFA).

## Comparador {#matcher}

`permissionMatches(granted, required)` retorna true quando:

1. `granted === '*'` (curinga completo)
2. `granted === required` (correspondência exata)
3. `granted` termina em `.*` e `required` começa com o prefixo
   (por exemplo, `admin.users.*` cobre `admin.users.ban`)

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
cobre `required`). `@Auth({ permissions })` exige **todas** as permissões
listadas, cada uma resolvida por meio desse comparador.

## Escopos {#scopes}

:::caution{title="Padrão pertencente à aplicação"}
`@omnitron-dev/access` e `@omnitron-dev/titan` fornecem o comparador de permissões
(`permissionMatches`, `hasPermission`, `isValidPermissionKey`) e o portão
`@Auth({ permissions, policies })` do Netron. Decoradores específicos de escopo
(`@RequirePlatformPermission`, `@RequireOrgPermission`), tabelas de papéis e
constantes de catálogo (`PLATFORM_PERMISSIONS`) são **padrões da camada de aplicação**
que você define sobre essas primitivas — eles não são exportações pré-empacotadas.
:::

Uma estrutura multi-tenant comum define dois escopos de aplicação que compartilham o
mesmo comparador, formato de registro e mecanismo de substituição, diferindo apenas em onde
cada concessão é armazenada:

| Escopo      | Armazenamento típico da aplicação                     | Exemplo de decorador personalizado |
|-------------|-------------------------------------------------------|------------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`      | `@RequirePlatformPermission(p)`    |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`         |

Ao implementar um decorador de escopo de organização na sua aplicação, faça com que ele aceite
um `OrgIdResolver` para que uma chave de permissão tenha como escopo uma organização extraída
dos argumentos da chamada:

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## Validação {#validation}

Valide cada chave de permissão referenciada em uma mutação de papel da aplicação
em relação ao catálogo da sua aplicação usando `isValidPermissionKey` de
`@omnitron-dev/access/permissions`:

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

Rejeite toda a mutação de criação ou atualização de papel no serviço da sua
aplicação caso haja qualquer chave desconhecida — o catálogo é a fonte da verdade para que erros de digitação nunca
cheguem à persistência.

## Veja também {#see-also}

- [Substituições por usuário](./overrides.md) — concessões aditivas para um
  único usuário sem elevar seu papel.
- [Condições ABAC](./abac-conditions.md) — portões sem permissão
  (janela de tempo, MFA, IP).
- [Modelo mental](./mental-model.md) — como as camadas se compõem.
