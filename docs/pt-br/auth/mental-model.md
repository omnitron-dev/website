---
sidebar_position: 6
id: "pt-br/auth/mental-model"
slug: "/pt-br/docs/auth/mental-model"
title: "Modelo Mental"
description: "Rastreie uma decisão proposta de acesso na aplicação desde um ator autenticado até uma permissão e um recurso."
locale: "pt-br"
canonicalId: "auth/mental-model"
canonicalSha256: "50b7a311ca757997"
---

# Modelo Mental {#mental-model}

:::caution{title="RFC de Design"}
Esta página descreve o modelo de autorização alvo. Hoje, o Omnitron entrega apenas a superfície base de autenticação; a divisão em camadas de papel/permissão/condição/RLS mostrada abaixo é uma referência de design.
:::

```mermaid
flowchart TB
  Token["Verified JWT: sub, roles, permissions, pv, sid, cnf.fp"]
  Counter[("Permission version in Redis")]
  Invocation["Netron invocation wrapper"]
  Context["Admitted AuthContext"]
  Token --> Invocation
  Counter -->|Check permission version| Invocation
  Invocation -->|Admit request| Context
  Context --> Gate["Authorization gate"]
  Context --> RLS["Kysera row-level policies"]
  Context --> Policy["Organization policy"]
  Context --> Service["Service permission checks"]
  Gate --> Audit["Privileged-action audit"]
  RLS --> Audit
  Policy --> Audit
  Service --> Audit
```

Quatro camadas. Elas compartilham **uma única** identidade (o
`AuthContext` resolvido via JWT), **um único** comparador de permissões (`permissionMatches` /
`hasPermission` em `netron/auth/utils.ts`), **um único** contador
(`perm-v:{userId}`) e **um único** destino de auditoria (`audit_logs`).

## Camada 1 — Papéis {#layer-1--roles}

Um usuário possui um ou mais papéis. Cada papel nomeia um conjunto
padrão de permissões. Os papéis têm granularidade ampla — menos de dez em toda
a plataforma e alguns poucos por organização. Predicados de nível
(`canModerateUserWithRole`) residem em `@yourorg/auth-utils/role-hierarchy`
e são os únicos consumidores dos números de prioridade de papel; verificações que
dependem de capacidades específicas checam **permissões**, e não
papéis.

## Camada 2 — Permissões {#layer-2--permissions}

Strings no registro canônico, avaliadas por `permissionMatches`,
gravadas no JWT no momento da emissão. O curinga `.*` expande para o
conjunto de chaves sob seu prefixo (um prefixo simples sem o asterisco
*não* é uma concessão hierárquica — ele corresponde apenas à chave exata). O
comparador é a **única fonte da verdade** para responder "este conjunto concedido
autoriza esta permissão exigida?" — usado sem alterações tanto no
escopo da plataforma quanto no da organização, no decorador `@Auth` do servidor,
no contexto de política do @kysera/rls e no frontend
`<PermissionGuard>` / `usePermission()`.

## Camada 3 — Condições ABAC {#layer-3--abac-conditions}

Quando papel + permissão não são suficientes, uma `PolicyDefinition`
anexa um teste de atributo: janela de tempo, MFA step-up recente,
IP da requisição, feature flag, limite de taxa. Factories integradas cobrem
os formatos comuns; políticas personalizadas são objetos simples registrados
no `PolicyEngine`. A composição é feita via `{and|or|not}`.

## Camada 4 — RLS {#layer-4--rls}

As políticas do @kysera/rls são disparadas em toda consulta ao banco de dados e consomem o
MESMO `AuthContext` que as verificações no lado da aplicação enxergam. O
nível STRICT (`audit_logs`, `platform_roles`, `users`,
`user_sessions`, `organization_roles`) falha de forma fechada diante de um
contexto de autenticação ausente — SQL bruto sem contexto não consegue vazar
dados. Outras tabelas operam de forma permissiva para leituras anônimas.

## Propagação em tempo real {#live-propagation}

Toda alteração no conjunto efetivo de permissões de um usuário incrementa
`perm-v:{userId}`. O wrapper de invocação compara o
snapshot `pv` do JWT com o contador ativo em cada chamada;
divergência ⇒ fluxo de refresh-token ⇒ novo JWT com o conjunto atualizado.
A janela de propagação é limitada a uma única viagem de ida e volta RPC —
sem necessidade de fazer login novamente.

## Por que um único modelo mental? {#why-one-mental-model}

Antes da unificação:

- O comparador de escopo de plataforma (`shared/permissions.ts`) aceitava
  apenas curingas `.*`.
- O comparador de escopo de organização (`dynamic-policy.service.ts`) percorria
  curingas por segmento E honrava a concessão hierárquica por prefixo.
- Dois registros (`shared/permissions.ts` + JSON de org-roles)
  podiam divergir entre si.
- Três cópias no frontend de `ADMIN_ROLES = ['admin','superadmin']`
  ficaram dessincronizadas.
- `audit_logs` possuía uma política de RLS de passagem direta.
- A rota `/admin` fazia o controle com base em um conjunto de papéis codificado manualmente que
  excluía silenciosamente os níveis de moderação e segurança.

Cada um desses pontos era um bug real. A arquitetura acima resolve
todos eles fazendo com que as camadas compartilhem a mesma base — há exatamente
um único lugar para investigar quando algo autoriza (ou deixa de autorizar)
inesperadamente.

## Veja também {#see-also}

- [Permissões](./permissions.md) — gramática, comparador e registro.
- [Sobrescritas por usuário](./overrides.md) — concessões aditivas e
  propagação em tempo real.
- [Condições ABAC](./abac-conditions.md) — verificações que não dependem de permissão.
- [Ponte RLS](./rls-bridge.md) — aplicação na camada de banco de dados +
  conexão de permVer.
- [Trilha de auditoria](./audit-trail.md) — camada de responsabilização.
