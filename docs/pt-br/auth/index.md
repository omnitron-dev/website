---
sidebar_position: 0
id: "pt-br/auth/index"
slug: "/pt-br/docs/auth"
title: "Autenticação e autorização"
description: "Encontre as APIs de acesso e tokens implementadas e explore o modelo proposto de autorização da aplicação."
locale: "pt-br"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# Autenticação e autorização {#authentication-authorisation}

:::info{title="Status da implementação"}
A [política de acesso compartilhada](./access-policy.md), os adaptadores de JWT/sessão do Titan e os gates de autorização do Netron já estão implementados. Páginas marcadas explicitamente como Design RFC descrevem a arquitetura adicional da aplicação. O daemon atual do Omnitron já inclui emissão de JWT, ciclo de vida de sessão e os papéis `admin`, `operator` e `viewer` (veja `OmnitronAuth` em [referência de serviços](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Estas páginas descrevem o design mais amplo de autorização da aplicação. Veja [autenticação de operador](../omnitron/auth-rbac.md) para conferir as verificações de papéis implementadas no daemon.
:::

A superfície de autenticação e autorização do Titan/Omnitron é dividida em quatro camadas. Cada camada pode ser composta de forma independente; a próxima página que você deve ler depende do que você precisa fazer.

| Se você quiser…                                                | Comece aqui                                |
|----------------------------------------------------------------|--------------------------------------------|
| Compartilhar papéis e permissões entre servidor e UI           | [Política de acesso compartilhada](./access-policy.md) |
| Validar um token JWT e carregar o usuário                      | [`@titan-auth` — primitivas JWT](../titan/modules/auth.mdx) (além de `./preset/shared-session`, `./preset/session-authority` — `SessionAuthorityService` restrito a `service_role` + `sessions.resolve` — e `./owner-recovery` para recuperação via código offline ou passkey) |
| Proteger um método RPC com um papel, permissão ou política     | [Decorator `@Auth` e PolicyEngine](../titan/netron/authentication.md) |
| Compor uma string de permissão (gramática, curingas, hierarquia) | [Permissões](./permissions.md)           |
| Conceder uma permissão a um único usuário além do seu papel    | [Sobrescrições por usuário](./overrides.md) |
| Aplicar condições baseadas em atributos (janela de tempo, MFA, IP) | [Condições ABAC](./abac-conditions.md) |
| Projetar o contexto de autenticação em uma política `@kysera/rls` | [Ponte RLS](./rls-bridge.md)          |
| Registrar cada decisão de autorização para auditoria           | [Trilha de auditoria](./audit-trail.md)    |
| Entregar tokens ao cliente — cookies ou bearer, e CSRF         | [Emissão e transporte de tokens](./token-issuance.md) |
| Entender como as quatro camadas se encaixam                     | [Modelo mental](./mental-model.md)         |
| Migrar de `@RequireRole(...)` para strings de permissão        | [Migração: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Ordem de leitura para quem integra pela primeira vez {#reading-order-for-first-time-integrators}

1. **[Modelo mental](./mental-model.md)** — uma página, um diagrama, explicando como papéis, permissões, condições e RLS se combinam.
2. **[Permissões](./permissions.md)** — gramática, curingas e concessão hierárquica por prefixo. Leia uma vez, consulte sempre.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configure o verificador de JWT e o decorator `@Auth`.
4. **[Condições ABAC](./abac-conditions.md)** quando você precisar de controles além de papel/permissão (horário do dia, MFA reforçado, IP da requisição, feature flag).
5. **[Ponte RLS](./rls-bridge.md)** quando seus controles também precisarem ser aplicados na camada do banco de dados.
6. **[Trilha de auditoria](./audit-trail.md)** quando você precisar comprovar, posteriormente, por que uma decisão foi tomada daquela forma.

Cada página traz links de volta para os exemplos executáveis em [`recipes/api-service`](../titan/recipes/api-service.md) e [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
