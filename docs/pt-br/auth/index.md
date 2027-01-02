---
sidebar_position: 0
id: "pt-br/auth/index"
slug: "/pt-br/docs/auth"
title: "Autenticação e Autorização"
description: "Encontre as APIs de acesso e de tokens já implementadas e explore o modelo de autorização proposto para aplicações."
locale: "pt-br"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# Autenticação e Autorização {#authentication-authorisation}

:::info{title="Status de implementação"}
A [política de acesso compartilhada](./access-policy.md), os adaptadores de JWT/sessão do Titan e as verificações de autorização do Netron já estão implementados. As páginas marcadas explicitamente como Design RFC descrevem arquitetura adicional de aplicação. O daemon atual do Omnitron inclui emissão de JWT, ciclo de vida de sessões e os papéis `admin`, `operator` e `viewer` (consulte `OmnitronAuth` em [referência de serviços](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Estas páginas descrevem o design mais amplo de autorização de aplicações. Consulte [autenticação de operadores](../omnitron/auth-rbac.md) para ver as verificações de papel implementadas no daemon.
:::

A superfície de autenticação e autorização do Titan/Omnitron é dividida em quatro camadas. Cada
camada pode ser composta de forma independente; escolha a próxima página
de acordo com o que você está tentando fazer.

| Se você quiser…                                                | Comece aqui                               |
|----------------------------------------------------------------|-------------------------------------------|
| Compartilhar papéis e permissões entre servidor e interface | [Política de acesso compartilhada](./access-policy.md) |
| Conferir o token JWT, obtendo a identidade do titular          | [Primitivas JWT de `@titan-auth`](../titan/modules/auth.mdx) (além de `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` protegido por `service_role` + `sessions.resolve` — `./preset/service-token` para tokens S2S `ServiceTokenPolicy` com escopo restrito e `./owner-recovery` para recuperação por código offline/passkey) |
| Proteger um método RPC por papel / permissão / política        | [Decorador `@Auth` e PolicyEngine](../titan/netron/authentication.md) |
| Compor uma string de permissão (gramática, curingas, hierarquia) | [Permissões](./permissions.md)          |
| Conceder uma permissão a um único usuário além do seu papel    | [Sobrescritas por usuário](./overrides.md) |
| Aplicar condições baseadas em atributos (janela de tempo, MFA, IP) | [Condições ABAC](./abac-conditions.md) |
| Projetar o contexto de autenticação em uma política `@kysera/rls` | [Ponte RLS](./rls-bridge.md)           |
| Registrar cada decisão de autorização para auditoria           | [Trilha de auditoria](./audit-trail.md)   |
| Entregar tokens ao cliente — cookies ou bearer, e CSRF         | [Emissão e transporte de tokens](./token-issuance.md) |
| Entender como as quatro camadas se encaixam                    | [Modelo mental](./mental-model.md)        |
| Migrar de `@RequireRole(...)` para strings de permissão        | [Migração: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Ordem de leitura para quem integra pela primeira vez {#reading-order-for-first-time-integrators}

1. **[Modelo mental](./mental-model.md)** — uma página, um diagrama:
   como papéis / permissões / condições / RLS se combinam.
2. **[Permissões](./permissions.md)** — gramática, curingas e
   concessão hierárquica por prefixo. Leia uma vez e consulte sempre que precisar.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configure o
   verificador de JWT e o decorador `@Auth`.
4. **[Condições ABAC](./abac-conditions.md)** quando você precisar de
   verificações além de papel/permissão (horário do dia, MFA reforçado,
   IP da requisição, feature flag).
5. **[Ponte RLS](./rls-bridge.md)** quando suas verificações também precisarem
   se aplicar à camada de banco de dados.
6. **[Trilha de auditoria](./audit-trail.md)** quando você precisar comprovar,
   posteriormente, que uma decisão foi tomada daquela maneira.

Todas as páginas trazem links para os exemplos executáveis em
[`recipes/api-service`](../titan/recipes/api-service.md) e
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
