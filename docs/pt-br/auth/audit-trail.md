---
sidebar_position: 5
id: "pt-br/auth/audit-trail"
slug: "/pt-br/docs/auth/audit-trail"
title: "Trilha de Auditoria"
description: "Proposta de design para registrar quem autorizou uma ação da aplicação e como rastreá-la até um registro de auditoria."
locale: "pt-br"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# Trilha de Auditoria {#audit-trail}

:::caution{title="RFC de design"}
A disciplina estruturada de `audit_logs` + ator extraído do JWT descrita aqui faz parte da stack de autenticação planejada. Atualmente, o Omnitron emite a atividade do operador apenas no log do daemon; a tabela de auditoria tipada e os helpers abaixo são designs de referência.
:::

Toda mutação relevante para autorização é gravada na tabela `audit_logs` da plataforma. A trilha é o substrato de responsabilização da plataforma — sem ela, a reconstrução pós-incidente é impossível em uma plataforma fechada e anônima.

## Formato {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

Duas invariantes que a plataforma protege mecanicamente:

1. **`actorId` é sempre obtido a partir do JWT verificado**
   (helper `actorId()` em `@yourorg/auth-utils`). Ele NUNCA é
   lido de um DTO de requisição. Isso elimina a classe de bugs de
   falsificação de ator (forjar o DTO para colocar o nome de outra
   pessoa na sua ação).
2. **A tabela `audit_logs` está na camada STRICT de RLS**
   (`requireContext: true, allowUnfilteredQueries: false`).
   Um `sql\`SELECT …\`` bruto sem um contexto autenticado
   recusa retornar linhas — os únicos gravadores legítimos são
   caminhos de código da camada de serviço executando sob um JWT real ou a
   válvula de escape `'system'` (migrações, workers).

## O que é registrado {#what-gets-logged}

| Superfície                                    | Prefixo da ação                          |
|-----------------------------------------------|------------------------------------------|
| Suspensão / banimento / alteração de papel de usuário | `admin.user.statusChanged`, `admin.user.roleChanged` |
| CRUD de papéis (plataforma)                   | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| Sobrescritas de permissão de plataforma por usuário | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| Sobrescritas de permissão de organização por funcionário | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| Transferência forçada de propriedade de organização (recuperação administrativa) | `admin.org.ownership.forceTransferred` |
| Ciclo de vida da organização (aprovar / suspender / banir / verificar) | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| Moderação de loja                             | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| Disputas                                      | `dispute.moderatorAssigned`, `dispute.resolved` |
| Autenticação (ações privilegiadas em um usuário) | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

Todo método RPC do lado administrativo que altera um recurso privilegiado
grava diretamente via `AuditLogRepository.log()` ou
delega para um serviço que o faça (os serviços por permissão
em [Sobrescritas por usuário](./overrides.md) são o modelo
canônico).

## Invariante de recuperação + captura de ator {#recovery--actor-capture-invariant}

A superfície de recuperação administrativa
(`OrganizationsService.forceTransferOwnership`) exige que o
operador forneça um `reason` (mínimo de 8 caracteres) e
o captura no log de auditoria junto com o
ID do administrador que realiza a recuperação:

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

O mesmo padrão se aplica a outras ações de recuperação; o
motivo é imposto no nível do schema Zod do RPC para que nunca
se torne opcional por convenção.

## Superfície de leitura {#read-surface}

A interface administrativa lê os dados por meio do serviço RPC `Audit`:

- `/admin/audit` — feed global, filtrável por `action`,
  `targetType`, `targetId` e intervalo de datas.
- Abas de auditoria por usuário/por organização — mesma consulta, com escopo restrito à
  entidade.

O próprio caminho de leitura é protegido por `admin.audit.view` e
duplamente protegido pela política STRICT de RLS em `audit_logs`:

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`@kysera/rls` `deny(op, condition)` bloqueia quando a condição é
verdadeira; chamado sem condição, ele **sempre** nega. Combinado
com `skipFor: ['system']`, operações de gravação são recusadas para
todos os papéis exceto `'system'`, de modo que registros de auditoria só podem ser
gravados pelo caminho autorizado da camada de serviço — nunca por meio de um
INSERT bruto emitido pelo cliente.

## Ocultação de dados sensíveis {#redaction}

Objetos `details` de formato livre são gravados como estão. Duas regras:

1. **Nunca inclua senhas, segredos ou tokens.** O
   formato convencional é `{ field: 'password', changed: true }`
   — registre que o campo foi alterado, não o seu valor.
2. **Para campos de texto livre** (por exemplo, `reason`), o valor
   permanece exatamente como o operador o digitou. O log de auditoria é interno
   aos administradores da plataforma.

Uma varredura de ocultação em registros históricos é um
job em lote separado — consulte o checklist de segurança para ver o procedimento.

## Veja também {#see-also}

- [Permissões](./permissions.md) — `admin.audit.view` e o
  registro em que ela se encontra.
- [Ponte RLS](./rls-bridge.md) — garantias da camada STRICT em
  `audit_logs`.
- [Modelo mental](./mental-model.md) — como a auditoria conecta as quatro
  camadas.
