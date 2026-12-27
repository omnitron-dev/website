---
id: "pt-br/titan/modules/shared-session"
slug: "/pt-br/docs/titan/modules/shared-session"
title: "Autenticação com sessão compartilhada"
description: "Autoridade de sessão em tempo real, revogação e concessões consistentes entre backends."
locale: "pt-br"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Autenticação com sessão compartilhada {#shared-session-authentication}

`createSharedSessionAuthManager` verifica JWTs por meio de `IJWTService` e vincula credenciais humanas a uma sessão ativa. A aplicação é responsável pelo login, pela persistência, pelo vocabulário de funções e pela criação da sessão. O Titan é responsável pela validação de claims e pela imposição no transporte. O [Access](../../auth/access-policy.md) fornece as regras puras de política.

## Autoridade canônica {#canonical-authority}

Use este modo quando a próxima requisição precisar refletir alterações já confirmadas em sessões, contas ou permissões de funções. Retorne a sessão e as concessões a partir de um único snapshot consistente; não reconstrua a autoridade a partir de um array de permissões em cache no JWT.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` retorna `undefined` para um principal ausente ou revogado, ou um registro com `userId`, `expiresAt`, `isRevoked`, `roles` e `permissions`. Ele pode incluir `activeRefreshTokenId`. Suspensão de conta, comprovação de MFA e condições de função pertencem a essa consulta mantida pela aplicação. O preset valida a resposta e recusa qualquer divergência entre o subject e o proprietário. As funções e permissões atuais substituem as claims correspondentes do JWT.

Uma falha de banco de dados ou de RPC retorna 503; ela nunca se transforma em uma requisição autenticada nem em uma falsa indicação de que o usuário encerrou a sessão. Sessões ausentes, expiradas ou revogadas são rejeitadas com 401. Mantenha tokens e material de assinatura fora dos logs.

## Backends cooperantes {#cooperating-backends}

`SessionAuthorityService` de `@omnitron-dev/titan-auth/preset/session-authority` adapta a consulta para o Netron:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` exige **tanto** `service_role` quanto `sessions.resolve`. Ele retorna um snapshot mínimo de autoridade, sem credenciais bearer. O consumidor fornece um callback `sessionAuthority` que invoca esse serviço por meio do seu cliente Netron autenticado. Configure prazos máximos delimitados e descarte esse cliente junto com a aplicação. Não faça fallback para concessões desatualizadas quando o proprietário estiver indisponível.

Implante o endpoint proprietário antes dos consumidores. Para alta disponibilidade, forneça instâncias redundantes do proprietário e uma política adequada de failover de banco de dados. A consulta é somente leitura; as novas tentativas devem permanecer limitadas. Esse contrato evita manter uma segunda cópia do esquema de contas ou do motor de permissões em cada backend.

## Modo de compatibilidade com registro {#registry-compatibility-mode}

Como alternativa, forneça `sessionRedis`, com `get(key)` e uma função opcional `sessionLookup(sessionId)` para casos de ausência no registro ou indisponibilidade. A consulta retorna `userId`, `expiresAt`, `isRevoked` e, opcionalmente, `activeRefreshTokenId`. Um acerto em um registro íntegro não consulta o fallback.

O preset **nunca grava no Redis**. Uma gravação incondicional em cache após uma consulta pode ressuscitar uma sessão revogada simultaneamente. Restaure entradas apenas por meio de um adaptador serializado com a revogação. O modo de registro é tão atual quanto esse protocolo de atualização; use o modo canônico para imposição imediata do estado confirmado.

## Credenciais e expiração {#credentials-and-expiry}

Tokens humanos exigem claims de string delimitadas `sub` e `sid` e um inteiro `exp` finito e não expirado. Uma sessão humana que reivindique `service_role` é rejeitada. Tokens de serviço omitem `sid` e devem ser emitidos por meio de um fluxo de credenciais de serviço controlado separadamente. Uma conta humana não pode alcançar esse nível por meio da herança de funções.

O Netron revalida pares persistentes respaldados por token antes de chamadas, acessos a propriedades e tarefas principais. O contexto verificado é vinculado à invocação, incluindo getters e setters de propriedades. A expiração do token delimita as entradas do cache de autenticação. Uma invocação já admitida mantém seu snapshot; operações de escrita sensíveis também devem impor propriedade e autoridade atual sob os locks da respectiva transação.

| Opção | Significado |
| --- | --- |
| `expectedIssuer` | O padrão é `omnitron`; `null` desativa explicitamente a verificação de emissor |
| `sessionAuthority` | Sessão ativa e concessões em cada validação; ignora o modo de registro |
| `sessionKeyPrefix` | Namespace do registro; o padrão é `omni:session:` |
| `cacheTtl` | Obsoleto; este preset nunca armazena resultados de autenticação em cache |
| `cnfHmacSecret` | Verifica a confirmação de um token de acesso em relação ao ID ativo do refresh token |
| `roleExpander` | Hierarquia opcional de funções da aplicação |

A verificação de assinatura pode ser armazenada em cache por `IJWTService`; a autoridade em tempo real é uma decisão separada. Quando `cnf.fp` está presente no modo canônico com um segredo configurado, um ID de refresh token ativo ausente ou alterado rejeita a credencial. Valores legados de registro sem IDs de refresh token não conseguem oferecer essa garantia. Emissor e verificador devem concordar quanto ao segredo de vinculação e ao protocolo de rotação.

## Condições de sessão {#session-conditions}

`evaluateSessionPolicy` de `@omnitron-dev/access/session-policy` fornece um avaliador puro para `requireMfa`, `maxSessionDuration` absoluto em minutos e `timeWindows` com fusos horários IANA. Forneça o horário original de criação da sessão e a comprovação persistida de MFA concluído. Apenas o registro de MFA não é suficiente. Avalie em cada requisição protegida e renovação; renovar um token não deve redefinir a idade da sessão. Condições desconhecidas ou malformadas falham de forma fechada (fail closed).

Consulte [configuração de JWT](./auth.mdx), [autenticação RPC](../netron/authentication.md) e [emissão de tokens](../../auth/token-issuance.md) para ver o ciclo de vida completo ao redor.
