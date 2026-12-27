---
sidebar_position: 3
id: "pt-br/auth/abac-conditions"
slug: "/pt-br/docs/auth/abac-conditions"
title: "Condições ABAC"
description: "Proposta de design para avaliar regras contextuais de acesso, como janelas de horário, condições de rede e autenticação recente."
locale: "pt-br"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# Condições ABAC {#abac-conditions}

:::caution{title="RFC de design"}
As condições ABAC (restrições por horário do dia, IP e MFA recente) fazem parte da stack de autorização planejada. Atualmente, o Omnitron não avalia predicados de atributos de requisição; os formatos de política abaixo representam o design-alvo.
:::

Quando a verificação de função + permissão não é suficiente — quando o acesso também
depende de **quando**, **onde** ou **há quanto tempo foi autenticado**
o chamador — escreva uma política ABAC.

Uma `PolicyDefinition` é uma função nomeada, assíncrona e livre de efeitos colaterais
que recebe o `ExecutionContext` da requisição e retorna
uma `PolicyDecision`.

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## Políticas integradas {#built-in-policies}

`BuiltInPolicies` já inclui os formatos mais comuns:

| Fábrica                                          | Finalidade                                                     |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | Rejeita chamadores anônimos                                    |
| `requireRole(role)`                              | Exige uma única função                                         |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | Combina múltiplas funções                                      |
| `requirePermission(perm)`                        | Exige uma única permissão (com suporte a curingas)             |
| `requireAnyPermission([…])`                      | Qualquer uma das permissões                                    |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | Janela de horário do dia                                       |
| `requireIP([…])` / `blockIP([…])`                | Listas de permissão / bloqueio de IP                           |
| `requireAttribute(path, value)`                  | Correspondência arbitrária por caminho com pontos no `ExecutionContext` (ex.: `auth.metadata.tier`) `=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | Escopo OAuth2/OIDC                                             |
| `rateLimit(maxRequests, windowMs)`               | Limite de taxa por chamador (a política retorna negação ao exceder a cota) |
| `requireTenantIsolation()`                       | Invariante multi-tenant: tenant do ator === tenant do recurso  |
| `requireEnvironment(env)`                        | Permite apenas em um ambiente de implantação específico        |
| `requireFeatureFlag(flag, enabled?)`             | Protege o acesso por trás de uma feature flag                  |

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

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

O motor faz curto-circuito no primeiro ramo decisivo — AND
falha assim que uma folha nega, e OR tem sucesso assim que uma
permite.

## Semântica de falha {#failure-semantics}

`PolicyDecision.reason` é capturado no log de auditoria junto com
a decisão `false` para que o operador veja qual barreira negou o acesso e
por quê. Exiba o motivo para os administradores por meio da mesma interface de log de auditoria
(consulte [Trilha de auditoria](./audit-trail.md)); nunca o retorne para
o chamador — isso configura vazamento de informações.

## Configuração por chamada {#per-call-configuration}

Algumas das políticas integradas recebem parâmetros específicos da barreira.
`@Auth({ policies })` resolve **strings de nome de política** no
registro do `PolicyEngine` — ele não aceita objetos de política
inline — portanto, registre a fábrica parametrizada uma vez na inicialização
e, em seguida, referencie-a pelo nome que a fábrica gera:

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

- [Permissões](./permissions.md) — a barreira mais simples baseada apenas em
  permissões que cobre cerca de 80% dos casos.
- [Substituições por usuário](./overrides.md) — concessões aditivas sobre
  as permissões derivadas de funções.
- [Trilha de auditoria](./audit-trail.md) — toda decisão de política é
  registrada no log de auditoria com o motivo da negação.
