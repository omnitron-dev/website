---
sidebar_position: 4
id: "pt-br/auth/rls-bridge"
slug: "/pt-br/docs/auth/rls-bridge"
title: "Ponte RLS"
description: "Proposta de design para levar as permissões da aplicação a uma política de segurança em nível de linha no PostgreSQL."
locale: "pt-br"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# Ponte RLS {#rls-bridge}

:::caution{title="RFC de design"}
A stack da ponte RLS documentada aqui (wrapper, imposição de `permVer`, projeção genérica de políticas) é uma arquitetura planejada, não o que o Omnitron entrega hoje. Considere os trechos de código como formatos de referência que você implementaria no seu próprio pacote de utilitários de autenticação.
:::

A camada de autenticação acima controla **chamadas**. `@kysera/rls` controla
**linhas**. Ambos usam a mesma identidade — o `AuthContext` do usuário —
transportada do wrapper de invocação do Netron para o escopo
AsyncLocalStorage do @kysera RLS.

Esta página aborda o wrapper, o formato de criação de políticas e
a imposição de versão de permissão por requisição (`permVer`) que
compartilha o caminho crítico do wrapper.

## O wrapper compartilhado {#the-shared-wrapper}

Cada backend da frota (por exemplo, `main`, `accounting`, `storage`,
`messaging`, `analytics`) conecta o MESMO
`createRlsInvocationWrapper` de `@yourorg/auth-utils`. O
wrapper faz **quatro** coisas em toda RPC autenticada:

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

Em `bootstrap.ts`:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

A referência `deferredPermVerRedis` é preenchida em `afterCreate`
assim que o Redis fica resolvível no contêiner de DI; o mesmo
cliente subjacente atua tanto na consulta de permVer quanto no
registro de atividade.

### Atividade do usuário {#user-activity}

O auxiliar `touchUserActivity` executa um comando atômico
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` — no máximo
uma escrita no Redis por usuário a cada 60 segundos, independentemente do
volume de requisições nos cinco backends. Um
`UserActivityFlusherService` dedicado em `main` é executado em intervalos
de 30 segundos para fazer SCAN no namespace dirty, atualizar em lote
`users.last_active_at` com um UPDATE FROM VALUES limitado por `GREATEST()`
(monotônico e idempotente) e, em seguida, fazer UNLINK nas chaves.

O atraso no pior caso entre "o usuário fez algo" e "`users.last_active_at`
avança" é `windowSeconds + flushIntervalMs` ≈ 90 segundos.
Não há novo tráfego RPC entre backends — cada backend escreve no
namespace Redis compartilhado; apenas `main` faz a leitura.

## Políticas RLS {#rls-policies}

Uma política é uma regra allow/deny/filter por tabela executada dentro do
plugin ANTES de cada SELECT / INSERT / UPDATE / DELETE. Os
construtores `defineRLSSchema`, `allow`, `deny` e `filter` são a
API real de `@kysera/rls`, reexportada de
`@omnitron-dev/titan-database/rls`. A função de condição
recebe um `PolicyEvaluationContext`: `ctx.auth` para a identidade e
`ctx.row` (leitura/atualização/exclusão) ou `ctx.data` (criação) para o
registro em avaliação:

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

`ctx.auth` (um `RLSAuthContext`) carrega `userId`, `roles`,
`permissions`, `tenantId`, `attributes` e `isSystem` — a
ponte preenche esses campos a partir do `AuthContext` da aplicação para que a
camada de banco de dados veja a mesma identidade verificada pelas barreiras de chamada.

## Camadas de plugin STRICT vs PERMISSIVE {#strict-vs-permissive-plugin-tiers}

Uma única instância de plugin com `allowUnfilteredQueries: true`
historicamente reduz o RLS a uma dica consultiva. O
esquema é dividido em duas camadas por meio de duas instâncias de plugin:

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

| Camada      | Tabelas                                                                    | Comportamento                                                            |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | Consultas sem contexto de autenticação → 0 linhas / recusadas. Válvula de escape `'system'`. |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | Leituras públicas anônimas funcionam. Políticas aplicam-se a chamadores autenticados. |

Um skipFor `'system'` é incorporado em toda política como a saída
legítima para migrações, workers em segundo plano e transações
explícitas na camada de serviço.

## Contador permVer {#permver-counter}

A chave Redis `perm-v:{userId}` é incrementada por qualquer caminho de código
que altere o conjunto efetivo de permissões de um usuário:

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

Pontos de incremento (produção):

| Mutação                                                           | Chamador                                               |
|-------------------------------------------------------------------|--------------------------------------------------------|
| Alteração de papel na plataforma (`adminUpdateRole`)              | `UsersService.adminUpdateRole`                         |
| Concessão / revogação de sobrescrita de plataforma por usuário    | `UserPermissionService.{grant,revoke,replaceAll}`      |
| Concessão / revogação de sobrescrita de organização por funcionário | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| Transferência forçada de propriedade da organização               | `OrganizationsService.forceTransferOwnership`          |

O JWT carrega o snapshot na claim `pv`. O wrapper de invocação de cada
backend consulta o contador ativo em toda chamada —
divergência ⇒ `PERMISSION_VERSION_STALE` (401) ⇒ a renovação no cliente
emite um novo JWT com o conjunto atualizado.

## Fail-open do Redis {#redis-fail-open}

A verificação de permVer é feita em modo de melhor esforço: uma indisponibilidade do Redis em GET entra em
fail-open com uma tag de log `auth.permver.fail_open`, espelhando
`auth.session.fail_open` (MED-2). O caminho de revogação de sessão no banco de dados
continua sendo o interruptor definitivo.

## Veja também {#see-also}

- [Sobrescritas por usuário](./overrides.md) — o que dispara um incremento.
- [Trilha de auditoria](./audit-trail.md) — cada incremento é registrado na auditoria
  junto com a mutação que o disparou.
- Documentação upstream de `@kysera/rls` — detalhes de criação de esquema
  além da ponte acima.
