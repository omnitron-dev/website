---
sidebar_position: 3
id: "pt-br/auth/abac-conditions"
slug: "/pt-br/docs/auth/abac-conditions"
title: "Condições ABAC"
description: "Avalie políticas de acesso contextual (janelas de horário, regras de IP, limites de taxa, feature flags e predicados personalizados) com PolicyEngine e @Auth."
locale: "pt-br"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# Condições ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition` e `BuiltInPolicies` são implementados em
`@omnitron-dev/titan/netron/auth`, enquanto os decoradores `@Auth`, `@Public` e `@Service`
vêm de `@omnitron-dev/titan/decorators`. Quando uma verificação de papel
+ permissão não é suficiente — quando o acesso também depende de **quando**,
**onde** ou **há quanto tempo** o chamador foi autenticado — registre uma
política ABAC integrada ou personalizada no `PolicyEngine`.

Uma `PolicyDefinition` é uma função nomeada, assíncrona e sem efeitos colaterais
que recebe o `ExecutionContext` da requisição e retorna
uma `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Políticas integradas {#built-in-policies}

`BuiltInPolicies` fornece os formatos mais comuns:

| Factory                                          | Nome de política gerado / finalidade                           |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | Rejeitar chamadores anônimos                                   |
| `requireRole(role)`                               | Papel único obrigatório                                        |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combinar múltiplos papéis                                      |
| `requirePermission(perm)`                         | Permissão única obrigatória (com suporte a curingas)           |
| `requireAnyPermission([…])`                       | Qualquer uma das permissões                                    |
| `requirePermissionPattern(pattern)`               | Corresponder permissões do chamador a curingas de segmento `*` delimitados por dois-pontos (`[^:]*`, máx. 5 curingas; metacaracteres regex escapados) |
| `requireResourceOwner()`                          | `auth.userId === resource.owner` (apenas `ExecutionContext` manual via `policyEngine.evaluate()` — o Netron RPC não preenche `context.resource`) |
| `requireTimeWindow(start, end, tz?)`              | Janela de horário do dia (`cacheable: false`)                  |
| `requireBusinessHours(config)`                    | Janela de dias úteis e horário comercial (`cacheable: false`)  |
| `requireIP([…])` / `blockIP([…])`                 | Listas de permissão (`ip:whitelist:...`) / bloqueio (`ip:blacklist:...`) de IP |
| `requireIPRange(cidr)`                            | Permitir chamadores dentro de um bloco CIDR                    |
| `requireAttribute(path, value)`                   | Correspondência arbitrária por caminho com pontos no `ExecutionContext` (ex.: `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | Escopo OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`                | Limite de taxa em memória por chamador (`cacheable: false`)    |
| `requireRateLimit(logger, config)`                | Limite de taxa configurável com suporte a logger (`cacheable: false`) |
| `requireTenantIsolation()`                        | Invariante multi-tenant: tenant do ator === tenant do recurso (apenas `ExecutionContext` manual via `policyEngine.evaluate()` — o Netron RPC não preenche `context.resource`) |
| `requireEnvironment(env)`                         | Permitir apenas em um ambiente de deploy específico (apenas `ExecutionContext` manual via `policyEngine.evaluate()` — o Netron RPC não preenche `context.environment.env`) |
| `requireFeatureFlag(flag, enabled?)`              | Proteger com uma feature flag (`feature:<flag>:<enabled>`)     |

## Políticas personalizadas {#custom-policies}

Uma política personalizada é um objeto simples — registre-a no
PolicyEngine e referencie-a pelo nome a partir de `@Auth`:

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

// Import `Auth`, `Public`, `Service` from '@omnitron-dev/titan/decorators'
@Service('transfers@1.0.0')
class Transfers {
  @Public()
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## Composição {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy built from Netron-populated fields
// (Do NOT use `env:*`, `requireResourceOwner()`, or `requireTenantIsolation()` directly in `@Auth`:
// Netron RPC does not populate `context.environment.env` or `context.resource`, so `{ not: 'env:production' }`
// would evaluate to allowed everywhere, including in production.)
@Auth({ policies: { not: 'role:guest' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **Defina `cacheable: false` em políticas personalizadas sensíveis a tempo e taxa.**
> O `PolicyEngine` armazena decisões de política em cache por 60 segundos por padrão, a menos que
> `policy.cacheable === false`. As factories integradas de janela de horário e limite de taxa
> definem `cacheable: false` automaticamente; omitir isso em uma política personalizada de MFA step-up ou
> com restrição de tempo permitiria que uma verificação expirada continuasse passando por até 60s.

`or` / `evaluateAny` faz curto-circuito sequencialmente assim que uma ramificação permite;
`and` / `evaluateAll` executa todas as ramificações simultaneamente via `Promise.all` (ele **não**
faz curto-circuito).

## Semântica de falhas {#failure-semantics}

`enforceMethodAuthorization` constrói um `TitanError` (`ErrorCode.FORBIDDEN`)
cuja `message` é `PolicyDecision.reason || 'Access denied by policy'`, e
o transporte HTTP serializa essa mensagem diretamente na resposta JSON HTTP `403`.
Mantenha `PolicyDecision.reason` genérico e seguro para os chamadores — nunca coloque
diagnósticos internos, timestamps, limites secretos ou estado da conta em
`reason`. Coloque detalhes exclusivos para operadores em `PolicyDecision.metadata` e no seu
log de auditoria (consulte [Trilha de auditoria](./audit-trail.md)).

## Configuração por chamada {#per-call-configuration}

Algumas das políticas integradas recebem parâmetros específicos para a validação.
`@Auth({ policies })` resolve **strings de nomes de políticas** no registro do
`PolicyEngine` — ele não aceita objetos de política inline — então registre a factory parametrizada uma vez na inicialização e, em seguida,
referencie-a pelo nome que a factory gera:

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

Cada factory deriva seu `name` deterministicamente a partir dos seus
argumentos (consulte o código-fonte de `BuiltInPolicies`), de modo que a instância
registrada e a referência em `@Auth` permaneçam sincronizadas.

## Veja também {#see-also}

- [Permissões](./permissions.md) — a verificação mais simples apenas de permissão
  que cobre cerca de 80% dos casos.
- [Sobrescrições por usuário](./overrides.md) — concessões aditivas sobre
  permissões derivadas de papéis.
- [Trilha de auditoria](./audit-trail.md) — as decisões de política são
  registradas em auditoria via `auditLogger.logAuth(...)` (incluindo o motivo
  da negação) quando uma instância de `AuditLogger` é fornecida ao
  `PolicyEngine`.
