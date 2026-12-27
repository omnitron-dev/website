---
sidebar_position: 50
id: "pt-br/titan/migrations/auth-1-to-2"
slug: "/pt-br/docs/titan/migrations/auth-1-to-2"
title: "Migração do Auth v1 → v2"
description: "Proposta de design para migrar uma aplicação para o modelo de autorização planejado."
locale: "pt-br"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# Migração: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="RFC de design"}
Este plano de migração acompanha a stack de autorização planejada documentada em [Autenticação e Autorização](../../auth/index.md). O motor unificado de permissões, a claim `pv` e a ponte RLS são formatos-alvo — não alterações que o build atual do Omnitron já tenha disponibilizado. Trate as etapas abaixo como o contrato de atualização que você entregaria a uma equipe de plataforma que esteja adotando essa stack.
:::

A superfície de Auth ganhou um motor unificado de permissões, fachadas de decoradores, sobrescritas por usuário, propagação em tempo real de `permVer` e uma estratificação de RLS mais rigorosa. O formato de JWT na rede ganhou uma nova claim (`pv`); todo o restante mantém compatibilidade retroativa ou pode ser migrado via codemod.

Esta página lista as alterações nos locais de chamada para uma aplicação existente que esteja atualizando a partir da superfície anterior à unificação.

## Resumo (TL;DR) {#tldr}

| Antes                                                           | Depois                                                                             |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| Método de serviço `this.requirePermission(actor, orgId, 'shops.create')` | (gradualmente) `@RequireOrgPermission('org.shops.create')` na RPC; mantenha a guarda na camada de serviço como defesa em profundidade |
| Frontend `user.platformRole === 'admin'`                          | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| Frontend `<RoleGuard roles={['admin','superadmin']}>`            | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| Inline `ADMIN_ROLES = ['admin','superadmin']` em três arquivos  | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## Strings de permissão {#permission-strings}

As chaves de permissão não mudaram. O conjunto CRESCEU (novas entradas: `admin.users.permissions`, `admin.orgs.*`, `admin.security.impersonate`, todo o registro `org.*`); as chaves antigas continuam funcionando. O mecanismo de correspondência agora é consistente em todos os escopos — curingas (`admin.*`) e concessões hierárquicas por prefixo (`admin.users` concede `admin.users.ban`) funcionam de forma idêntica em plataforma e organização.

## Fachadas de decoradores {#decorator-façades}

Os decoradores `@RequirePlatformPermission` e `@RequireOrgPermission` compilam para:

| Decorador                                     | Subjacente                                                   |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | Composto OR (platform || org)                                |

A migração é mecânica. O codemod pré-construído (em `scripts/migrate-auth-decorators.mjs`) trata ambos os formatos — ou basta buscar por `@Public({ auth: { ` com grep e reescrever manualmente; a variante de plataforma é de longe a mais comum.

## Claim `permVer` do JWT {#permver-jwt-claim}

O token de acesso ganhou uma claim:

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

Verificadores que **não** checam `pv` continuam funcionando; o campo é ignorado. Verificadores que consomem `createRlsInvocationWrapper` de `@yourorg/auth-utils` obtêm a aplicação de `pv` pronta para uso assim que passam um cliente `permVerRedis`.

Um manipulador no lado do cliente deve tratar `PERMISSION_VERSION_STALE` (401) da mesma forma que `TOKEN_EXPIRED` — acionar o fluxo de renovação e tentar novamente a chamada. A implementação canônica adiciona três linhas à lógica existente de renovação em 401 no seu wrapper RPC do Netron.

## Sobrescritas de permissão por usuário {#per-user-permission-overrides}

Nova superfície; aplicações existentes não precisam fazer migração — adotar sobrescritas é puramente aditivo. As peças relevantes:

- Banco de dados: `users.customPermissions: jsonb` (migração 045).
- Serviço: `UserPermissionService.{grant, revoke, replaceAll, list}`.
- RPC: `adminListUserPermissions` / `adminGrantUserPermission` / `adminRevokeUserPermission` / `adminSetUserPermissions` em `UsersService`, protegidas por `admin.users.permissions`.
- Formato idêntico no escopo de organização em `employees.customPermissions` via `EmployeePermissionService`.

Consulte [Sobrescritas por usuário](../../auth/overrides.md) para entender o comportamento em tempo de execução.

## Separação do plugin RLS {#rls-plugin-split}

O plugin único anterior à correção `rlsPlugin({ allowUnfilteredQueries: true, requireContext: false })` foi substituído por duas instâncias de plugin:

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

Se sua aplicação tiver workers em segundo plano ou scripts que acessem tabelas STRICT (`audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles`) sem um contexto autenticado, eles DEVEM entrar em um contexto de papel `'system'` — o bypass silencioso anterior por ausência de contexto não existe mais.

Consulte [Ponte RLS](../../auth/rls-bridge.md) para o contrato da ponte e a válvula de escape `'system'`.

## Frontend {#frontend}

As proteções de apresentação foram divididas em duas primitivas:

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

A proteção da seção `/admin` foi a migração mais impactante — antes era um conjunto fixo de papéis `['admin','superadmin']` que bloqueava `moderator` e `security`; agora `PermissionGuard` com a verificação any-of de permissões administrativas comuns abre a seção para todo nível que possua pelo menos uma capacidade administrativa.

## DTOs — campos de ator removidos {#dtos--removed-actor-fields}

Todo DTO de RPC `admin*` teve seu campo `adminId: string` removido. O mesmo vale para `viewerId` em `getProfile` / `getProfileByUsername` / `getFollowers` / `getFollowing`. O servidor deriva o ator a partir do JWT verificado via `actorId()` — não há mais como um cliente alegar estar agindo como um administrador diferente.

Se o seu cliente enviava esses campos, os novos DTOs os rejeitam na fronteira do zod; basta remover o campo da chamada.

## Verificação rápida de sanidade {#quick-sanity-check}

Após a atualização, todo backend deve:

1. Inicializar pelo omnitron sem erros.
2. Retornar `HTTP 200` em `/health`.
3. Registrar uma entrada na PRIMEIRA chamada autenticada que não diga nada (caminho feliz) OU diga `auth.session.fail_open` se o Redis estiver inacessível (a tag de telemetria MED-2).

Um `PERMISSION_VERSION_STALE` (401) no momento em que um papel muda é o novo normal — o fluxo de refresh token do cliente lida com isso de forma transparente.
