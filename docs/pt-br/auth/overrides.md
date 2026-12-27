---
sidebar_position: 2
id: "pt-br/auth/overrides"
slug: "/pt-br/docs/auth/overrides"
title: "Substituições por usuário"
description: "Proposta de design para conceder ou negar uma permissão individual em conjunto com os padrões de papel."
locale: "pt-br"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# Substituições por usuário {#per-user-overrides}

:::caution{title="RFC de design"}
As substituições de permissão por usuário sobre os padrões de papel fazem parte da pilha de autorização planejada. Hoje, o Omnitron armazena apenas `(user, role)`; a tabela de substituições e as regras de mesclagem abaixo representam o design alvo.
:::

O **conjunto efetivo de permissões** de um usuário é a união de:

1. As permissões padrão de cada papel que ele possui, E
2. Quaisquer **permissões personalizadas** concedidas diretamente a ele.

A camada de substituições é estritamente aditiva — as substituições só podem incluir permissões; para retirar uma permissão vinda de um papel, altere o papel do usuário em vez de negar uma entrada individual. Isso mantém o caminho de resolução ("resolve") como uma única união de conjuntos, sem semântica inesperada de subtração.

## Por que as substituições existem {#why-overrides-exist}

Sem substituições, a única forma de conceder a um moderador uma única capacidade extra — digamos `admin.security.alerts` — seria promovê-lo para o nível `security`, que carrega todo o conjunto `admin.security.*`. As substituições expressam a intenção mais restrita sem os efeitos colaterais.

## Dois escopos, formato idêntico {#two-scopes-identical-shape}

| Escopo      | Coluna de armazenamento                 | Serviço                     |
|-------------|-----------------------------------------|-----------------------------|
| Plataforma  | `users.customPermissions: string[]`     | `UserPermissionService`     |
| Organização | `employees.customPermissions: string[]` | `EmployeePermissionService` |

Cada serviço expõe as mesmas três operações:

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

Cada mutação faz três coisas de forma atômica:

1. **Validar** a chave de permissão no registro canônico (`isValidPlatformPermission` / `isValidOrgPermission`). Erros de digitação são recusados.
2. **Gravar uma linha de log de auditoria** (`actorType: 'admin'`, `targetType: 'user'|'employee'`, `details: { permission }`).
3. **Incrementar a versão de permissão do alvo** para que todo token de acesso ativo que ele possua se torne obsoleto na próxima requisição e o fluxo de atualização emita um novo token com o conjunto atualizado.

## Resolução {#resolution}

`auth.service.signin` / `refresh` lê tanto o conjunto vindo dos papéis quanto as substituições e grava a união diretamente no JWT:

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

O mesmo formato se aplica ao escopo da organização por meio de `DynamicPolicyService.loadPermissions`.

## Propagação em tempo real {#live-propagation}

Uma concessão ou revogação dispara `AuthService.bumpPermissionVersion(userId)`, que incrementa o contador `omni:perm-v:{userId}` no Redis. Em toda chamada autenticada, o wrapper de invocação ([Ponte de RLS → aplicação de permVer](./rls-bridge.md)) compara a claim `pv` do JWT com o contador ativo:

- Igual → a requisição prossegue.
- Snapshot do token mais antigo → `PERMISSION_VERSION_STALE` (401). O fluxo de refresh token do cliente emite um novo JWT com o conjunto atualizado; a requisição original é repetida automaticamente. Sem necessidade de novo login.

A janela de propagação é limitada a uma ida e volta (round-trip) de RPC.

## Superfície RPC de administração {#admin-rpc-surface}

Os endpoints do lado da plataforma residem em `UsersService` e exigem a permissão `admin.users.permissions` (declarada como `critical` no registro — um papel genérico `admin` NÃO a recebe por padrão; o operador a concede explicitamente):

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

Os endpoints do lado da organização residem em `Organizations` e usam a mesma permissão `org.roles.assign` usada na atribuição de papéis (substituições por colaborador compartilham a mesma superfície de autoridade da atribuição de papéis dentro de uma organização):

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## Veja também {#see-also}

- [Permissões](./permissions.md) — registro, gramática e matcher.
- [Ponte de RLS](./rls-bridge.md) — contador permVer + wrapper de invocação.
- [Trilha de auditoria](./audit-trail.md) — o que cada mutação grava.
