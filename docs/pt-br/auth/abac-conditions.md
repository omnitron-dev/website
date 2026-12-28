---
sidebar_position: 3
id: "pt-br/auth/abac-conditions"
slug: "/pt-br/docs/auth/abac-conditions"
title: "Condições ABAC"
description: "Avalie políticas de acesso contextuais (janelas de horário, regras de IP, limites de taxa, feature flags e predicados personalizados) com PolicyEngine e @Auth."
locale: "pt-br"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# Condições ABAC {#abac-conditions}

`PolicyEngine`, `PolicyDefinition`, `BuiltInPolicies` e `@Auth({ policies })`
são implementados e aplicados em `@omnitron-dev/titan/netron/auth`. Quando uma
verificação de papel + permissão não basta — quando o acesso também depende de
**quando**, **onde** ou **há quanto tempo** o chamador foi autenticado —
registre uma política ABAC integrada ou personalizada no `PolicyEngine`.

Uma `PolicyDefinition` é uma função nomeada, assíncrona e livre de efeitos
colaterais que recebe o `ExecutionContext` da requisição e retorna uma
`PolicyDecision`.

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

`BuiltInPolicies` já oferece os formatos mais comuns:

| Fábrica                                          | Nome da política gerado / finalidade                           |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Rejeitar chamadores anônimos                                   |
| `requireRole(role)`                              | Exigir um único papel                                          |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combinar múltiplos papéis                                      |
| `requirePermission(perm)`                        | Exigir uma única permissão (com suporte a curingas)            |
| `requireAnyPermission([…])`                      | Qualquer uma das permissões                                    |
| `requirePermissionPattern(pattern)`              | Comparar permissões do chamador com um padrão glob/regex       |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Janela de horário do dia (`cacheable: false`)                  |
| `requireBusinessHours(config)`                   | Janela de dias úteis e horário comercial (`cacheable: false`)  |
| `requireIP([…])` / `blockIP([…])`                | Listas de permissão (`ip:whitelist:...`) / bloqueio (`ip:blacklist:...`) de IP |
| `requireIPRange(cidr)`                           | Permitir chamadores dentro de um bloco CIDR                    |
| `requireAttribute(path, value)`                  | Correspondência arbitrária por caminho com pontos no `ExecutionContext` (por ex., `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Escopo OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`               | Limite de taxa em memória por chamador (`cacheable: false`)    |
| `requireRateLimit(logger, config)`               | Limite de taxa configurável apoiado por logger (`cacheable: false`) |
| `requireTenantIsolation()`                       | Invariante multilocatário: tenant do ator === tenant do recurso |
| `requireEnvironment(env)`                        | Permitir apenas em um ambiente de deploy específico            |
| `requireFeatureFlag(flag, enabled?)`             | Proteger atrás de uma feature flag (`feature:<flag>:<enabled>`) |

## Políticas personalizadas {#custom-policies}

Uma política personalizada é um objeto simples — registre-a no
PolicyEngine e referencie-a pelo nome em `@Auth`:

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
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

class Transfers {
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

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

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
> O `PolicyEngine` armazena decisões de política em cache por 60 segundos por
> padrão, a menos que `policy.cacheable === false`. As fábricas integradas de
> janela de horário e limite de taxa definem `cacheable: false`
> automaticamente; omitir essa opção em uma política personalizada de MFA
> step-up ou com limite de tempo faria com que uma verificação expirada
> continuasse sendo aprovada por até 60s.

O motor faz curto-circuito no primeiro ramo decisivo — AND falha assim que uma
folha nega, e OR tem sucesso assim que uma permite.

## Semântica de falhas {#failure-semantics}

`PolicyDecision.reason` é capturado no log de auditoria junto com a decisão
`false` para que o operador veja qual barreira negou o acesso e por quê. Exponha
o motivo aos administradores pela mesma interface de log de auditoria (consulte
[Trilha de auditoria](./audit-trail.md)); nunca o envie de volta ao chamador —
isso configura vazamento de informação.

## Configuração por chamada {#per-call-configuration}

Algumas políticas integradas recebem parâmetros específicos da barreira.
`@Auth({ policies })` resolve **strings de nomes de políticas** no registro do
`PolicyEngine` — ele não aceita objetos de política inline — portanto,
registre a fábrica parametrizada uma vez na inicialização e depois
referencie-a pelo nome que a fábrica gera:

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

Cada fábrica deriva seu `name` de forma determinística a partir de seus
argumentos (consulte o código-fonte de `BuiltInPolicies`), para que a instância
registrada e a referência em `@Auth` permaneçam sincronizadas.

## Veja também {#see-also}

- [Permissões](./permissions.md) — a barreira mais simples apenas por
  permissão, que cobre ~80% dos casos.
- [Sobrescritas por usuário](./overrides.md) — concessões aditivas sobre
  permissões derivadas de papéis.
- [Trilha de auditoria](./audit-trail.md) — toda decisão de política é
  registrada em auditoria com o motivo da negação.
