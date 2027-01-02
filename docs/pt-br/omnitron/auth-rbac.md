---
sidebar_position: 14
id: "pt-br/omnitron/auth-rbac"
slug: "/pt-br/docs/omnitron/auth-rbac"
title: "Autenticação e RBAC"
description: "Autenticação, sessões, JWT, papéis de RBAC e propagação de contexto de RLS."
locale: "pt-br"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "aa713a3b1988f117"
---

# Autenticação e RBAC {#auth-rbac}

:::info
Esta página aborda a superfície de autenticação **voltada a operadores**
(CLI, aplicação web, MCP, serviço a serviço). Para as primitivas de
autorização agnósticas de framework (gramática de permissões,
sobrescritas por usuário, condições ABAC, ponte de RLS, trilha de
auditoria), comece em [Autenticação e Autorização](../auth/index.md).
:::

O Omnitron autentica operadores humanos e identidades de máquina no plano de controle. [Acesso ao Console](./access.md) documenta o fluxo implementado de gerenciamento de contas compartilhado pela aplicação web e pela CLI. Os exemplos sobre identidade de usuário final abaixo são padrões de integração de aplicações; eles não são métodos adicionais de login no Console.

## Três superfícies de identidade {#three-identity-surfaces}

| Superfície | Fonte de confiança | Fluxo de autenticação |
| ---------- | ------------------ | --------------------- |
| CLI local | Permissão de arquivo em nível de sistema operacional (soquete Unix `0o600`) | Admin implícito — sem necessidade de JWT |
| Aplicação web / CLI remota | JWT emitido por `OmnitronAuth.signIn` | Par respaldado por token; autoridade atual verificada a cada invocação |
| Serviço a serviço (cluster, frota, sincronização) | Segredo de assinatura específico do nó acessado pela conexão SSH registrada | JWT `service_role` de curta duração em um par autenticado |

Aplicações no seu ecossistema adicionam uma **quarta** superfície — usuários finais
se autenticando em uma das suas aplicações. O padrão recomendado
(usado pela referência de produção) é:

| Sua superfície | Fonte de confiança | Fluxo de autenticação |
| -------------- | ------------------ | --------------------- |
| Chamadas HTTP / WS de usuário final | JWT emitido pela *sua* aplicação de identidade | Mesmo JWT verificado por cada aplicação no fan-out |

## Três papéis de RBAC {#three-rbac-roles}

| Papel | Herda | O que pode fazer |
| ----- | ----- | ---------------- |
| `viewer` | — | Somente leitura: listar / inspecionar / status / métricas / integridade / logs |
| `operator` | `viewer` | Viewer + ciclo de vida: iniciar / parar / reiniciar / recarregar / escalar |
| `admin` | `operator`, `viewer` | Operator + execução arbitrária, SSH, automação, shutdown / reloadConfig / secrets / setMetricsEnabled |

A ingestão de replicação e as confirmações de outbox exigem autoridade de
administrador ou de serviço. Operadores podem inspecionar diagnósticos, mas não
podem forjar evidências de persistência nem liberar registros enfileirados.

Os métodos declaram listas explícitas de papéis por meio de `VIEWER_ROLES`, `OPERATOR_ROLES` e `ADMIN_ROLES`. A hierarquia compartilhada em `@omnitron-dev/access/roles` também oferece suporte a verificações de principal em tempo real nos limites de conta e de terminal. Papéis desconhecidos não recebem concessões implícitas.

A validação de tokens humanos no master lê o papel atual da conta no PostgreSQL. Uma reivindicação de papel em um JWT antigo não pode preservar um papel rebaixado. `OmnitronAccess.describe()` deriva o catálogo da UI a partir dos decoradores dos serviços em execução e das regras de autorização do Titan. Consulte [comportamento de revogação](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Consulte [Superfície de Daemon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
para o mapa completo de papéis método a método.

## JWT compartilhado entre aplicações em fan-out {#shared-jwt-across-fan-out-apps}

Um proprietário de identidade emite tokens de usuário; cada backend verifica
sua assinatura e consulta o proprietário para obter a sessão e as concessões
atuais. A validade da assinatura por si só não estabelece a autoridade atual.
Mantenha credenciais humanas e de serviço sob controle explícito do emissor e
isole as credenciais de assinatura por limite de confiança.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Padrão de fábrica de autenticação compartilhada {#shared-auth-factory-pattern}

Use o [preset shared-session](../titan/modules/shared-session.md) fornecido
e disponibilize um adaptador `sessionAuthority(sessionId, userId)` pertencente
à aplicação. O proprietário lê seu banco de dados diretamente; outros backends
chamam o serviço protegido `SessionAuthority`. Compartilhe a fiação de
inicialização em um pacote do workspace, mantendo as definições de política
na camada Access compatível com navegador.

O modo de compatibilidade de registro oferece suporte a `sessionRedis` e
`sessionLookup`, mas nunca restaura entradas de cache automaticamente. A
restauração e a revogação de cache devem compartilhar um protocolo de
serialização. Um acerto no Redis não prova que uma revogação mais recente no
banco de dados ou uma edição de permissão tenha sido propagada.

## Autoridade da aplicação sem mecanismos de política duplicados {#application-authority-without-duplicate-policy-engines}

Mantenha três responsabilidades separadas:

- **Access** avalia chaves de permissão, hierarquia de papéis de sistema e políticas de sessão.
- **Titan / Titan Auth** validam credenciais, resolvem a autoridade atual, isolam
  o contexto de invocação e aplicam a admissão de transporte/método.
- **A aplicação** é proprietária de seus registros de conta, atribuição e recursos.
  Seu adaptador canônico lê um snapshot consistente do banco de dados e usa os
  predicados compartilhados; controles de CLI e de navegador consomem essa autoridade.

Um papel de permissão reutilizável da aplicação deve referenciar uma definição,
e não copiar suas concessões para cada conta. Mantenha a classificação de
sistema separada dessas definições: renomear um papel personalizado não deve
criar uma identidade de serviço nem um nível administrativo. Faça a união das
concessões aplicáveis, mas exija **todas** as políticas de sessão aplicáveis.
Definições atribuídas ausentes devem negar o acesso em vez de remover
restrições silenciosamente.

Serialize alterações sensíveis de atribuição com o ator atual, o alvo e as
definições de papel. Verifique o teto de delegação e confirme o registro de
auditoria na mesma [transação de banco de dados do Titan](../titan/modules/database.mdx).
Um formulário deve carregar a versão ou as atribuições que editou, de modo que
alterações concorrentes retornem um conflito em vez de sobrescrever o trabalho
de outro administrador.

A rotação de tokens de atualização, a extensão de sessão e a emissão de tokens
de acesso também pertencem a uma única transação. Uma falha na assinatura ou
no armazenamento de autoridade deve preservar a credencial de atualização
enviada. Cada componente de acesso a dados participa do contexto de transação
do Titan, que delega o comportamento de transação/savepoint ao Kysera, e não
deve iniciar uma transação independente dentro da operação. Atualize os caches
de compatibilidade após a confirmação e mantenha-os fora das decisões de
autorização.

Esses são requisitos de integração da aplicação. O preset shared-session não
cria o esquema de atribuição de papéis, o armazenamento de tokens de atualização
nem o editor de uma aplicação.

## Ativar uma atualização de autorização {#activate-an-authorization-update}

Trate o controlador, o proprietário de execução residente e os runtimes da
aplicação como artefatos separados. Uma transferência bem-sucedida de backend
atualiza o controlador; ela não substitui o código já carregado pelo
proprietário ou por uma aplicação. Inspecione cada artefato antes de declarar
uma implantação de segurança concluída. Reiniciar o proprietário exige uma
janela de manutenção da aplicação; não presuma uma atualização sem pausa do
proprietário a partir de `handoffSupported`.

Para uma autoridade de sessão compartilhada, aplique primeiro alterações de
esquema aditivas compatíveis e, em seguida, atualize a autoridade, seus
consumidores e a UI de gerenciamento de contas. Configure o endpoint da
autoridade explicitamente. Dê a clientes Netron simultâneos identidades de
roteamento exclusivas; um rótulo de diagnóstico compartilhado não é uma
identidade. Antes de iniciar um artefato, verifique se seu adaptador de
inicialização e sua aplicação resolvem o mesmo runtime do Titan.

Compare `omnitron access show --json` com **Access** no Console, mas leve em
conta suas identidades: o soquete local exclusivo do proprietário concede
autoridade administrativa local, enquanto o navegador possui o papel da conta
conectada. Verifique um viewer e um operator por meio do transporte real de
tokens, incluindo chamadas diretas a métodos negados. Ocultar um item de
navegação por si só não é uma verificação de permissão. Altere o papel da conta
de teste enquanto ela estiver conectada e verifique a revogação da sessão;
remova a conta temporária e suas sessões após a verificação.

Mantenha colunas aditivas durante a reversão de código. Depois que novas
atribuições de permissão ou restrições de sessão forem usadas, um artefato mais
antigo que as ignora não é um alvo seguro de reversão, mesmo que consiga ler o
esquema. Verifique tanto a compatibilidade dos dados quanto a semântica de
autorização antes de restaurá-lo.

## Cache de tokens {#token-cache}

O preset shared-session e o daemon do Omnitron desativam o cache de resultados
de autenticação. A verificação de assinatura pode ser armazenada em cache
independentemente. O Netron revalida pares persistentes respaldados por token
antes de cada invocação, de modo que uma alteração de papel em tempo real
alcança o portão do método sem reconectar. A expiração também limita resultados
em cache quando uma aplicação diferente ativa explicitamente o cache.

Falhas no armazenamento de autoridade continuam retornando 503. Elas não
permitem autorização obsoleta. Operações em andamento mantêm o contexto com o
qual foram admitidas; mutações críticas devem usar adicionalmente verificações
de propriedade e de autoridade em nível de transação.

## Vinculação de token via `cnf.fp` {#token-binding-via-cnffp}

A autenticação JWT padrão tem uma fraqueza: um token roubado de curta duração
funciona até expirar. **`cnf.fp` vincula o JWT a uma cadeia de atualização** —
se a cadeia for rotacionada ou revogada, o JWT torna-se inválido imediatamente,
mesmo antes da expiração.

Como funciona:

1. A aplicação de identidade emite um token de atualização e registra seu id `rtid`.
2. Ao cunhar o JWT de acesso, ela grava
   `cnf.fp = HMAC(secret, rtid)` nas reivindicações do JWT.
3. Cada backend, após verificar assinatura + sessão, também:
   a. Consulta o id do token de atualização **atualmente ativo** da sessão
      a partir do snapshot canônico de autoridade.
   b. Calcula `HMAC(secret, currentRtid)`.
   c. Se `cnf.fp` não corresponder → rejeita como 401.

Resultado: se a cadeia de atualização rotacionar (usuário fez login em outro
lugar) ou for revogada (usuário alterou a senha), o JWT para de funcionar
imediatamente sem esperar por `exp`.

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

O segredo HMAC é convencionalmente o mesmo que a chave de assinatura do JWT —
uma única superfície de rotação tratada pelo mecanismo `kid`.

## Rotação de tokens de atualização {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

Tokens de atualização são de **uso único** — usar `rtid_N` o invalida e
produz `rtid_N+1`. A reutilização de um token de atualização antigo é um forte
sinal de roubo de token.

## Verificação de JWT com múltiplas chaves (rotação sem indisponibilidade) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Ao emitir, defina `kid: 'k2025-04'` no cabeçalho do JWT. Os verificadores
escolhem a chave correspondente por `kid`. Rotacione seguindo estes passos:

1. Adicione a nova chave sob um novo `kid`.
2. Comece a assinar com o novo `kid` (em toda parte — implantação coordenada).
3. Aguarde todos os tokens da chave antiga expirarem (`exp`).
4. Remova a chave antiga de `verificationKeys`.

Zero indisponibilidade, zero desconexões forçadas.

## Propagação de contexto de RLS {#rls-context-propagation}

O gerenciador de autenticação do Netron preenche `authContext` nos metadados de
invocação; o **wrapper de invocação** mapeia isso para um escopo RLS do kysera
para que as políticas do Postgres vejam as variáveis de sessão corretas.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Uma invocação autenticada instala seu contexto de RLS ao longo da chamada. Componentes de acesso a dados configurados com o plugin RLS do Kysera leem esse contexto. Esse wrapper repassa chamadas sem contexto de autenticação diretamente às políticas de métodos públicos e de banco de dados da aplicação.

:::note{title="Um wrapper, dois lugares que o aplicam"}
`transport/http/server.ts` o aplica por requisição. Todo transporte de
soquete — WebSocket, TCP, Unix — despacha por meio de
`remote-peer.ts`, que o aplica por invocação no ramo `CALL`
e constrói um mapa de metadados com o mesmo formato, de modo que um wrapper
escrito para HTTP funciona sem alterações.

Até recentemente existia apenas a metade HTTP, e uma chamada que chegava
por WebSocket era executada **sem contexto de RLS**. Isso falhava de forma
fechada, em vez de aberta — o kysera atribui ao `SELECT` um predicado
impossível e permite que `UPDATE` / `DELETE` não afetem nenhuma linha —,
então se manifestava como uma página em tempo real que simplesmente ficava
vazia, motivo pelo qual durou tanto: a resposta errada parecia falta de dados
em vez de um erro.
:::

## Padrões de hierarquia de papéis para RBAC de usuário final {#role-hierarchy-patterns-for-end-user-rbac}

Para o sistema de papéis da própria aplicação (separado dos
papéis de operador acima), declare uma hierarquia e deixe as funções
da biblioteca cuidarem da precedência:

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Hierarquia centralizada = sem verificações ad-hoc por funcionalidade.
Visibilidade em camadas (resultados de pesquisa, visualizações de perfil) e
moderação em camadas (quem pode banir quem) se compõem a partir dessas
primitivas.

## Endpoints anônimos e serviço-a-serviço {#anonymous-and-service-to-service-endpoints}

Três formatos de autenticação por método:

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

O caminho de master para nó é implementado em `cluster/mesh-link.ts` e `cluster/slave-connector.ts`. Ele usa a conexão SSH registrada do nó para obter o segredo de assinatura desse nó, emite um JWT HS256 com emissor `omnitron` e papel `service_role` (tempo de vida padrão de cinco minutos) e, em seguida, autentica o par persistente. Cada RPC deve permitir explicitamente essa identidade. `CONTROL_PLANE_ROLES` e `CONTROL_PLANE_READ_ROLES` tornam a distinção reutilizável.

A identidade de máquina fica fora da hierarquia de papéis humanos. Ela não concede administração de conta nem SSH interativo. Não crie uma conta humana com `service_role`, não reutilize uma sessão do Console como credencial de máquina nem infira acesso de máquina a partir da posição de um papel.

## Padrão de chave de API (para integrações headless) {#api-key-pattern-for-headless-integrations}

Para agentes de CI, integrações de parceiros ou clientes baseados em script que
não devem passar pelo login interativo:

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Em seguida, no seu gerenciador de autenticação, aceite JWT ou chave de API:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

As chaves de API carregam sua própria lista de escopos — mais restrita que os papéis JWT —
de modo que uma chave comprometida abre apenas as portas que você concedeu a ela.

## Segundo fator TOTP / WebAuthn {#totp--webauthn-second-factor}

Para usuários humanos (especialmente administradores), exija um segundo fator no
login:

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / passkeys são mais fortes; mesmo formato de fluxo.

Atualmente, o Console não possui fluxo de registro nem de verificação de MFA. Os campos armazenados `totpEnabled` / `pgpEnabled` não implementam um fluxo desse tipo. `requiresMfa` não é uma opção imposta em RPCs do Titan. Uma futura barreira de segundo fator deve verificar a prova no lado do servidor, vinculá-la à sessão atual e aplicá-la no caminho compartilhado de autorização antes que uma interface possa anunciá-la.

## Recuperar uma conta pareada como proprietário da instalação {#installation-owner-recovery}

*Protocolo v1 (Omnitron 0.4.17+).* Um proprietário da instalação previamente registrado pode substituir
a senha de uma conta pareada em uma aplicação participante após perder o
acesso à aplicação. Diferentemente de alterações comuns de senha, um papel do daemon ou um socket
Unix local por si só não consegue estabelecer essa identidade.

### Comissionando uma instalação {#commissioning-owner-recovery}

1. **Crie a passkey do proprietário:** abra `/auth/owner-recovery/enroll` na
   origem HTTPS do Console para criar uma passkey ES256 com verificação de usuário e exporte
   `id`, `publicKey` (SPKI PEM) e `userHandle`. Mantenha a chave de comissionamento
   Ed25519 off-line no host de provisionamento.
2. **Assine o manifesto off-line:** defina IDs imutáveis de instalação/proprietário/sujeito,
   gerações positivas, origens HTTPS exatas, chaves públicas do controlador e do destinatário,
   o descritor da passkey exportada e `enrollmentTokenHash` (SHA-256 em minúsculas
   de um token de registro aleatório de 32 bytes em base64url entregue em privado ao proprietário):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Provisione armazenamentos duplos independentes:** crie dois arquivos regulares vazios `0600`
   de propriedade do daemon (`databasePath` e `continuityPath`) em diretórios `0700`
   separados com políticas independentes de backup e restauração. O SQLite usa um
   super-journal de reversão entre ambos os arquivos para detectar reversão de snapshot de um único armazenamento.
4. **Configure o controlador:** grave um JSON de autoridade `0600` de propriedade do daemon
   contendo `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM),
   `databasePath`, `continuityPath` e `commission` (o manifesto assinado), e
   defina `ownerRecovery.authorityFile` em `~/.omnitron/config.json` do master.
   Slaves nunca expõem o serviço de autoridade.
5. **Faça o pareamento enquanto ainda estiver autenticado:** o proprietário inicia o pareamento a partir da sua
   sessão ativa na aplicação, envia o token de registro no Console e verifica a
   passkey. `OmnitronOwnerRecovery.enroll` retorna **8 códigos de recuperação off-line
   de 128 bits de uso único** uma única vez — armazene-os separadamente do autenticador.
   A autoridade limita revisões pendentes a `64` e limita tentativas de código off-line
   a `8` a cada 5 minutos.

### Protocolo de recuperação em tempo de execução em cinco etapas {#owner-recovery-runtime-protocol}

1. **Iniciar:** o backend da aplicação chama `OmnitronOwnerRecovery@1.0.0.begin`
   sobre Netron autenticado, vinculando um digest de intenção e um prazo de 5 minutos
   a uma sessão privada de navegador com expiração.
2. **Aprovar:** na origem HTTPS registrada do controlador (`/auth/owner-recovery`),
   o proprietário verifica a asserção WebAuthn e envia um código off-line para
   `approve`, consumindo o código atomicamente e adquirindo o bloqueio do sujeito.
3. **Retornar:** o controlador libera uma continuação de uso único e curta duração
   apenas para o navegador que apresentou a prova, que faz POST de volta para o callback
   HTTPS registrado da aplicação com sua verificação de sessão do mesmo navegador.
4. **Reivindicar e aplicar:** o proprietário digita a nova senha na origem da
   aplicação; a aplicação chama `claim` para obter uma concessão separada por domínio e
   executa `ApplicationOwnerRecovery@1.replaceOwnPassword`, atualizando o verificador
   de senha, avançando a época de revogação de sessão e gravando um recibo assinado
   em uma única transação.
5. **Confirmar / reconciliar:** a aplicação entrega o recibo assinado para
   `OmnitronOwnerRecovery.acknowledge`. Se uma resposta for perdida após `claim`,
   `OmnitronOwnerRecovery.status` e `cancel` retornam autorizações assinadas de `receipt-query` /
   `fence` que a aplicação executa contra seu próprio serviço
   `ApplicationOwnerRecovery@1` (`cancel` encerra apenas operações não reivindicadas;
   tentar novamente não pode reemitir autoridade apenas a partir de um ID de operação).

[Integração com a aplicação](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protocolo de comissionamento e recuperação](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Autenticação em WebSockets {#auth-in-websockets}

A autenticação WS é verificada apenas na **requisição de upgrade**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Após o upgrade, o Netron retém a credencial de forma privada e revalida sua
autoridade antes de cada invocação. Papéis alterados chegam até a barreira do método;
credenciais revogadas ou expiradas são recusadas. As credenciais de autenticação nunca são expostas
no contexto serializado.

Para rotação de token enquanto um socket está aberto: o cliente recebe
um push `token.expiring-soon`, renova o token via HTTP e
reconecta o WS. A aplicação também pode usar uma tarefa de autenticação explicitamente habilitada;
aplicações que usam apenas cookies HTTP devem manter seu fluxo de renovação estabelecido.

## Armazenamento privado em tempo de execução {#private-runtime-storage}

Em sistemas POSIX, os diretórios de tempo de execução são selados para `0700` e os arquivos de estado, backup e
journal para `0600`. A selagem abre o destino sem seguir um symlink folha,
verifica seu tipo e proprietário, altera as permissões nesse arquivo aberto e verifica o
resultado. Arquivos com hard links compartilhados e proprietários incompatíveis são recusados. Uma falha
na alteração de permissão é uma falha da operação, não um backup inseguro bem-sucedido.

O arquivo principal deve existir. A ausência de arquivos auxiliares opcionais `-wal`/`-shm` do SQLite
é permitida; outros erros de acesso são propagados. Não use symlinks como substitutos para
arquivos privados de tempo de execução. Essas verificações são específicas do POSIX; implantações Windows precisam
de uma política de ACL equivalente apenas para o proprietário. Elas não transformam um diretório pai gravável
em uma sandbox contra um processo local privilegiado.

## Registro de auditoria {#audit-logging}

O daemon armazena eventos do plano de controle por meio do `AuditService`. Os campos de transporte atuais são `action`, `resourceType`, `resourceId` e `details`; a identidade do ator vem do contexto da requisição. Leia os eventos pela página **Audit** do Console ou via `omnitron audit`.

A criação de conta, alterações de papel e revogação de sessão gravam suas linhas de auditoria na mesma transação PostgreSQL que a mutação. Uma falha na auditoria reverte a transação. O SSH interativo exige uma gravação de auditoria bem-sucedida antes de alterações de confiança de host ou abertura de sessão; a conclusão do ciclo de vida é feita em regime de melhor esforço. Muitos caminhos operacionais mais antigos ainda usam auditoria de melhor esforço para preservar a disponibilidade. Essas garantias diferem e não devem ser apresentadas como uma política universal de auditoria fail-closed.

Tokens, senhas, chaves SSH, comandos e transcrições de terminal são excluídos dos novos detalhes de auditoria de conta/terminal. A trilha no banco de dados não é um arquivo externo à prova de adulteração; implantações que exigem essa propriedade precisam de um destino de auditoria controlado separadamente.

## Antipadrões {#anti-patterns}

- **Verificação de autenticação em rotas HTTP personalizadas mais fraca que a
  superfície RPC.** Sempre chame o mesmo predicado de acesso (`assertAccess`,
  `requireRole`) a partir de ambos os caminhos.
- **Tokens em URLs.** Aparecem em logs de proxy, histórico do navegador e
  cabeçalhos referer. Use sempre `Authorization: Bearer`.
- **Ausência de `cnf.fp` em operações de alto valor.** Um JWT de 15 min é adequado
  para APIs de leitura; para ações destrutivas, prefira token-binding para que a
  rotação invalide imediatamente.
- **Pular RLS para serviços "internos".** Chamadores internos
  carregam seu próprio AuthContext; até mesmo as consultas da própria aplicação de identidade
  se beneficiam da RLS como defesa em profundidade.
- **Chaves de API sem escopos.** Uma chave de API sem escopos é uma
  credencial com poder total disfarçada. Exija sempre uma lista de escopos.
- **Uma única chave para tudo.** Separe as chaves por integração para que a
  rotação e a revogação sejam granulares.
- **Registrar tokens em logs.** Mesmo em nível debug, JWTs nos logs permitem que
  qualquer pessoa com acesso aos logs se passe por usuários. Registre `kid` + `code`
  nas falhas, nunca o token completo.
- **`allowAnonymous: true` em um endpoint de mutação.** Seja explícito;
  a autodescoberta somente leitura é aceitável, mas qualquer coisa que altere
  estado deve exigir autenticação.

## Veja também {#see-also}

- [Daemon / Fluxo de autenticação](./daemon.md#auth-flow) — a própria autenticação do daemon
- [Acesso ao Console](./access.md) — gerenciamento de contas e permissões efetivas
- [Workspace SSH](./terminal.md) — terminais fixados e propriedade
- [Referência de serviços](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` e métodos de terminal
- [Boas práticas / Autenticação compartilhada](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — referência do módulo JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin de RLS
