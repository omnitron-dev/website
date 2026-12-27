---
id: "pt-br/titan/modules/rls"
slug: "/pt-br/docs/titan/modules/rls"
title: "Guards de contexto RLS"
description: "Os decorators de guard de contexto incluídos, sua semântica de bypass e a fronteira com as políticas de banco de dados."
locale: "pt-br"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# Guards de contexto RLS {#rls-context-guards}

`@omnitron-dev/titan/module/rls` é um ponto de entrada público para decorators de
guard. Apesar do caminho, ele não exporta um `RlsModule` para registrar.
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
fornecido a partir de dados de requisição não verificados não é uma fronteira de
autorização.

## Guards e comportamento {#guards-and-behaviour}

| Exportação | Verificação |
| --- | --- |
| `RequireRlsContext(options?)` | O contexto existe, além dos requisitos selecionados de usuário, tenant, papel e permissão |
| `RequireUser()` | O contexto possui um usuário |
| `RequireTenant()` | O contexto possui um tenant |
| `RequireRole(role)` | O contexto possui um usuário e o papel especificado |
| `RequirePermission(permission)` | O contexto possui um usuário e a permissão especificada |
| `RequireAdmin()` | O contexto está explicitamente marcado com `auth.isSystem`; apenas uma string de papel `admin` não é suficiente |
| `RlsProtected(message?)` | Qualquer contexto RLS está presente |
| `getRlsGuardRequirements(target, key)` | Lê os metadados declarados do guard |
| `RlsGuardError` | Erro lançado quando um requisito do guard não é atendido |
| `RLS_GUARD_METADATA_KEY` | Chave de metadados contendo os requisitos declarados |

`RequireRlsContextOptions` aceita `requireUser`, `requireTenant`,
`roles`, `permissions` e `message`. Em `roles` e `permissions`,
a implementação aceita **qualquer** entrada correspondente. Fornecer ambos os
grupos exige que cada grupo seja aprovado. Um contexto confiável com
`auth.isSystem` **ignora essas verificações**.

O wrapper é assíncrono. Aguarde os métodos protegidos com await e teste tanto
chamadas aceitas quanto rejeitadas.

## Conectando a autenticação do Netron ao contexto RLS {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` (e `@omnitron-dev/titan-database/rls`)
exporta os helpers de runtime que mapeiam um `AuthContext` autenticado do
Netron para um escopo de execução `@kysera/rls`:

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

Use `mapAuthToRLSContext(auth, options?)` quando você precisar diretamente do
objeto `RLSContext` mapeado e restrinja `withSystemRLSContext` a jobs internos
auditados.

## Três fronteiras separadas {#three-separate-boundaries}

1. A [autenticação RPC](../netron/authentication.md) estabelece a identidade.
2. Um guard de contexto controla se um método pode ser executado nesse contexto.
3. O [RLS de banco de dados](./database.mdx) restringe as linhas lidas ou gravadas.

Um decorator sozinho não instala políticas de linha no banco de dados, não
inicia uma transação nem propaga identidade entre chamadas remotas. Teste o
isolamento de tenant na fronteira do repositório, incluindo contexto ausente e
uma requisição entre tenants.

A [ponte RLS](../../auth/rls-bridge.md) mais ampla é uma proposta de design
para composição. Suas extensões de versão de permissão e rastreamento de
atividade são separadas desses guards incluídos.
