---
sidebar_position: 0
id: "pt-br/auth/index"
slug: "/pt-br/docs/auth"
title: "Autenticação e Autorização"
description: "Encontre as APIs de acesso e token implementadas e explore o modelo proposto de autorização da aplicação."
locale: "pt-br"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# Autenticação e Autorização {#authentication-authorisation}

:::info{title="Status de implementação"}
A [política de acesso compartilhada](./access-policy.md), os adaptadores de JWT/sessão do Titan e os portões de autorização do Netron estão implementados. As páginas marcadas explicitamente como Design RFC descrevem uma arquitetura adicional da aplicação. O daemon atual do Omnitron já inclui emissão de JWT, ciclo de vida de sessão e os papéis `admin`, `operator` e `viewer` (consulte `OmnitronAuth` em [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)). Estas páginas descrevem o design mais amplo de autorização da aplicação. Consulte [autenticação de operadores](../omnitron/auth-rbac.md) para ver as verificações de papéis implementadas no daemon.
:::

A superfície de autenticação do Titan/Omnitron é dividida em quatro camadas. Cada camada pode ser composta de forma independente; escolha a próxima página de acordo com o que você está tentando fazer.

| Se você deseja…                                                | Comece aqui                                |
|----------------------------------------------------------------|--------------------------------------------|
| Compartilhar papéis e permissões entre servidor e UI           | [Política de acesso compartilhada](./access-policy.md) |
| Validar um JWT e identificar um usuário                        | [Primitivas JWT de `@titan-auth`](../titan/modules/auth.mdx) |
| Proteger um método RPC por papel / permissão / política        | [Decorador `@Auth` e PolicyEngine](../titan/netron/authentication.md) |
| Compor uma string de permissão (gramática, curingas, hierarquia) | [Permissões](./permissions.md)            |
| Conceder uma permissão a um único usuário além do seu papel    | [Sobrescritas por usuário](./overrides.md) |
| Aplicar condições baseadas em atributos (janela de tempo, MFA, IP) | [Condições ABAC](./abac-conditions.md)    |
| Projetar o contexto de autenticação em uma política `@kysera/rls` | [Ponte RLS](./rls-bridge.md)              |
| Registrar cada decisão de autorização para auditoria           | [Trilha de auditoria](./audit-trail.md)   |
| Enviar tokens ao cliente — cookies ou bearer, e CSRF           | [Emissão de tokens e transportes](./token-issuance.md) |
| Entender como as quatro camadas se encaixam                    | [Modelo mental](./mental-model.md)        |
| Migrar de `@RequireRole(...)` para strings de permissão      | [Migração: auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## Ordem de leitura para quem está integrando pela primeira vez {#reading-order-for-first-time-integrators}

1. **[Modelo mental](./mental-model.md)** — uma página, um diagrama, mostrando como papéis / permissões / condições / RLS se combinam.
2. **[Permissões](./permissions.md)** — gramática, curingas e concessão hierárquica por prefixo. Leia uma vez, consulte sempre.
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — configure o verificador de JWT e o decorador `@Auth`.
4. **[Condições ABAC](./abac-conditions.md)** quando você precisar de controles além de papel/permissão (horário do dia, elevação de MFA, IP da requisição, feature flag).
5. **[Ponte RLS](./rls-bridge.md)** quando os seus controles também precisarem ser aplicados na camada do banco de dados.
6. **[Trilha de auditoria](./audit-trail.md)** quando você precisar comprovar, posteriormente, por que uma decisão foi tomada daquela forma.

Cada página aponta de volta para os exemplos executáveis em
[`recipes/api-service`](../titan/recipes/api-service.md) e
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md).
