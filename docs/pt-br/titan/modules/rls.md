---
id: "pt-br/titan/modules/rls"
slug: "/pt-br/docs/titan/modules/rls"
title: "Guards de contexto RLS"
description: "Os decorators de guard de contexto incluídos, sua semântica de bypass e a fronteira com as políticas do banco de dados."
locale: "pt-br"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
---

# Guards de contexto RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` é um ponto de entrada público para decorators
de guard. Apesar do caminho, ele não exporta um `RlsModule` para registro.
Os decorators leem diretamente o contexto atual de `@kysera/rls`.

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

Estabeleça um contexto confiável antes de invocar o método. Um contexto
fornecido a partir de dados de requisição não verificados não constitui uma
fronteira de autorização.

## Guards e comportamento {#guards-and-behaviour}

| Exportação | Verificação |
| --- | --- |
| `RequireRlsContext(options?)` | O contexto existe, além dos requisitos selecionados de usuário, tenant, função e permissão |
| `RequireUser()` | O contexto possui um usuário |
| `RequireTenant()` | O contexto possui um tenant |
| `RequireRole(role)` | O contexto possui um usuário e a função nomeada |
| `RequirePermission(permission)` | O contexto possui um usuário e a permissão nomeada |
| `RequireAdmin()` | O contexto está explicitamente marcado como `auth.isSystem`; apenas uma string de função `admin` não é suficiente |
| `RlsProtected(message?)` | Qualquer contexto RLS está presente |
| `getRlsGuardRequirements(target, key)` | Lê os metadados de guard declarados |
| `RlsGuardError` | Erro lançado quando um requisito de guard não é atendido |
| `RLS_GUARD_METADATA_KEY` | Chave de metadados contendo os requisitos declarados |

`RequireRlsContextOptions` aceita `requireUser`, `requireTenant`,
`roles`, `permissions` e `message`. Em `roles` e `permissions`,
a implementação aceita **qualquer** entrada correspondente. Fornecer ambos os
grupos exige que cada grupo passe na verificação. Um contexto confiável com
`auth.isSystem` **ignora essas verificações**.

O wrapper é assíncrono. Use `await` nos métodos protegidos por guard e teste
tanto chamadas aceitas quanto rejeitadas.

## Três fronteiras distintas {#three-separate-boundaries}

1. A [autenticação RPC](../netron/authentication.md) estabelece a identidade.
2. Um guard de contexto controla se um método pode ser executado nesse contexto.
3. A [RLS de banco de dados](./database.mdx) restringe as linhas lidas ou gravadas.

Um decorator por si só não instala políticas de linha no banco de dados, não
inicia uma transação nem propaga a identidade em uma chamada remota. Teste o
isolamento de tenant na fronteira do repositório, incluindo contexto ausente e
uma requisição entre tenants.

A [ponte RLS](../../auth/rls-bridge.md) mais ampla é uma proposta de design
para composição. Suas extensões de versionamento de permissões e rastreamento de
atividades são separadas destes guards incluídos.
