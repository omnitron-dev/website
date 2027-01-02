---
sidebar_position: 14
id: "pt-br/omnitron/auth-rbac"
slug: "/pt-br/docs/omnitron/auth-rbac"
title: "Autenticação e RBAC"
description: "Autenticação, sessões, JWT, papéis RBAC e propagação de contexto RLS."
locale: "pt-br"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "49734acffb6ae169"
---

# Autenticação e RBAC {#auth-rbac}

:::info
Esta página aborda a superfície de autenticação **voltada a operadores**
(CLI, webapp, MCP, serviço para serviço). Para as primitivas de autorização
independentes de framework (gramática de permissões,
sobrescritas por usuário, condições ABAC, ponte RLS, trilha de
auditoria), comece por [Autenticação e Autorização](../auth/index.md).
:::

O Omnitron autentica operadores humanos e identidades de máquina no plano de controle. [Acesso ao Console](./access.md) documenta o fluxo implementado de gerenciamento de contas compartilhado pela webapp e pela CLI. Os exemplos sobre identidade de usuário final abaixo são padrões de integração para aplicações; eles não são métodos adicionais de login no Console.

## Três superfícies de identidade {#three-identity-surfaces}

| Superfície | Fonte de confiança | Fluxo de autenticação |
| ---------- | ------------------ | --------------------- |
| CLI local | Permissão de arquivo do sistema operacional (socket Unix `0o600`) | Administrador implícito — nenhum JWT é necessário |
| Webapp / CLI remota | JWT emitido por `OmnitronAuth.signIn` | Peer autenticado por token; a autoridade atual é verificada em cada invocação |
| Serviço para serviço (cluster, frota, sincronização) | Segredo de assinatura específico do nó obtido pela conexão SSH registrada | JWT `service_role` de curta duração em um peer autenticado |

As aplicações do seu ecossistema adicionam uma **quarta** superfície — usuários finais
se autenticando em uma das suas aplicações. O padrão recomendado
(usado pela referência de produção) é:

| Sua superfície | Fonte de confiança | Fluxo de autenticação |
| -------------- | ------------------ | --------------------- |
| Chamadas HTTP / WS de usuário final | JWT emitido pelo *seu* app de identidade | O mesmo JWT é verificado por cada app no fan-out |

## Três papéis RBAC {#three-rbac-roles}

| Papel | Herda | O que pode fazer |
| ----- | ----- | ---------------- |
| `viewer` | — | Somente leitura: listar / inspecionar / status / métricas / integridade / logs |
| `operator` | `viewer` | Viewer + ciclo de vida: iniciar / parar / reiniciar / recarregar / escalar |
| `admin` | `operator`, `viewer` | Operator + execução arbitrária, SSH, automação, shutdown / reloadConfig / segredos / setMetricsEnabled |

A ingestão de replicação e as confirmações de outbox exigem autoridade de
administrador ou de serviço. Operadores podem inspecionar diagnósticos, mas não
podem forjar evidências de persistência nem liberar registros enfileirados.

Os métodos declaram listas explícitas de papéis por meio de `VIEWER_ROLES`, `OPERATOR_ROLES` e `ADMIN_ROLES`. A hierarquia compartilhada em `@omnitron-dev/access/roles` também oferece suporte a verificações de principal em tempo real nos limites de conta e de terminal. Papéis desconhecidos não recebem permissões implícitas.

A validação de tokens humanos no nó principal lê o papel atual da conta no PostgreSQL. Uma reivindicação de papel antiga no JWT não pode preservar um papel rebaixado. `OmnitronAccess.describe()` deriva o catálogo da interface a partir dos decoradores dos serviços em execução e das regras de autorização do Titan. Consulte o [comportamento de revogação](./access.md#change-roles-and-revoke-sessions).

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

## JWT compartilhado entre aplicações fan-out {#shared-jwt-across-fan-out-apps}

Um único proprietário de identidade emite os tokens de usuário; cada backend verifica
sua assinatura e consulta o proprietário para obter a sessão e as permissões atuais.
A validade da assinatura por si só não estabelece a autoridade atual. Mantenha
credenciais humanas e de serviço sob controle explícito do emissor e isole as
credenciais de assinatura por limite de confiança.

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

Use o [preset de sessão compartilhada](../titan/modules/shared-session.md) incluído
e disponibilize um adaptador `sessionAuthority(sessionId, userId)` pertencente à aplicação.
O proprietário lê seu banco de dados diretamente; os demais backends chamam o serviço
protegido `SessionAuthority`. Compartilhe a configuração de bootstrap em um único pacote
do workspace, mantendo as definições de política na camada Access segura para navegador.

O modo de compatibilidade do registro suporta `sessionRedis` e `sessionLookup`, mas
nunca restaura entradas de cache automaticamente. A restauração e a revogação de cache
precisam compartilhar um protocolo de serialização. Um acerto no Redis não comprova que
uma revogação mais recente no banco de dados ou uma alteração de permissão foi propagada.

## Autoridade da aplicação sem motores de política duplicados {#application-authority-without-duplicate-policy-engines}

Mantenha três responsabilidades separadas:

- **Access** avalia chaves de permissão, hierarquia de papéis do sistema e políticas de sessão.
- **Titan / Titan Auth** validam credenciais, resolvem a autoridade atual, isolam
  o contexto de invocação e aplicam a admissão de transporte e de método.
- **A aplicação** é dona dos seus registros de conta, atribuição e recurso. Seu
  adaptador canônico lê um snapshot consistente do banco de dados e usa os predicados
  compartilhados; os controles de CLI e navegador consomem essa autoridade.

Um papel de permissão reutilizável da aplicação deve referenciar uma definição, em vez
de copiar suas concessões para cada conta. Mantenha a hierarquia do sistema separada
dessas definições: renomear um papel personalizado não deve criar uma identidade de
serviço nem um nível administrativo. Faça a união das concessões aplicáveis, mas exija
**todas** as políticas de sessão aplicáveis. Definições atribuídas ausentes devem negar
o acesso em vez de remover restrições silenciosamente.

Serialize alterações de atribuição sensíveis com os registros atuais de ator, alvo e
definições de papel. Verifique o teto de delegação e confirme o registro de auditoria na
mesma [transação de banco de dados do Titan](../titan/modules/database.mdx). Um formulário
deve carregar a versão ou as atribuições que editou, para que alterações concorrentes
retornem um conflito em vez de sobrescrever o trabalho de outro administrador.

A rotação de token de renovação, a extensão da sessão e a emissão do token de acesso
também pertencem a uma única transação. Uma falha na assinatura ou no armazenamento de
autoridade deve manter intacta a credencial de renovação enviada. Cada repositório integra
o contexto transacional do Titan, que delega o comportamento de transação/savepoint ao
Kysera; nenhum deles deve iniciar uma transação independente dentro da operação.
Atualize os caches de compatibilidade após o commit e mantenha-os fora das decisões de
autorização.

Esses são requisitos de integração da aplicação. O preset de sessão compartilhada não
cria o esquema de atribuição de papéis, o armazenamento de tokens de renovação nem o
editor de uma aplicação.

## Ativar uma atualização de autorização {#activate-an-authorization-update}

Trate o controlador, o proprietário de execução residente e os runtimes das aplicações
como artefatos separados. Uma transferência bem-sucedida do backend atualiza o controlador;
ela não substitui o código já carregado pelo proprietário ou por uma aplicação. Inspecione
cada artefato antes de declarar concluída uma implantação de segurança. Reiniciar o
proprietário exige uma janela de manutenção da aplicação; não presuma uma atualização sem
pausa do proprietário a partir de `handoffSupported`.

Para uma autoridade de sessão compartilhada, aplique primeiro alterações aditivas
compatíveis no esquema, depois atualize a autoridade, seus consumidores e a interface de
gerenciamento de contas. Configure explicitamente o endpoint da autoridade. Atribua
identidades de roteamento exclusivas a clientes Netron simultâneos; um rótulo de
diagnóstico compartilhado não é uma identidade. Antes de iniciar um artefato, verifique
se o adaptador de bootstrap e a aplicação resolvem o mesmo runtime do Titan.

Compare `omnitron access show --json` com **Access** no Console, mas leve em conta as
identidades de cada um: o socket local exclusivo do proprietário concede autoridade
administrativa local, enquanto o navegador usa o papel da conta conectada. Verifique um
viewer e um operator pelo transporte real de token, incluindo chamadas diretas a métodos
negados. Ocultar um item de navegação por si só não é uma verificação de permissão. Altere
o papel da conta de teste enquanto ela estiver conectada e confirme a revogação da sessão;
remova a conta temporária e suas sessões após o teste.

Mantenha as colunas aditivas durante um rollback de código. Depois que novas atribuições
de permissão ou restrições de sessão forem utilizadas, um artefato mais antigo que as
ignora não é um alvo seguro de rollback, mesmo que consiga ler o esquema. Verifique tanto
a compatibilidade dos dados quanto a semântica de autorização antes de restaurá-lo.

## Cache de tokens {#token-cache}

O preset de sessão compartilhada e o daemon do Omnitron desabilitam o cache de resultados
de autenticação. A verificação de assinatura pode ser armazenada em cache de forma
independente. O Netron revalida peers persistentes autenticados por token antes de cada
invocação, de modo que uma alteração de papel em tempo real chega ao controle de acesso
do método sem necessidade de reconexão. A expiração também limita os resultados em cache
quando uma outra aplicação habilita explicitamente o cache.

Falhas no armazenamento de autoridade continuam retornando 503. Elas não permitem
autorização obsoleta. Operações em andamento mantêm o contexto com o qual foram
admitidas; mutações críticas devem usar adicionalmente verificações de propriedade e
autoridade no nível da transação.

## Vinculação de token via `cnf.fp` {#token-binding-via-cnffp}

A autenticação JWT padrão tem uma fraqueza: um token roubado de curta duração
funciona até expirar. **`cnf.fp` vincula o JWT a uma cadeia de renovação** — se
a cadeia girar ou for revogada, o JWT torna-se inválido imediatamente, mesmo antes
da expiração.

Como funciona:

1. O app de identidade emite um token de renovação e registra seu id `rtid`.
2. Ao gerar o JWT de acesso, ele grava
   `cnf.fp = HMAC(secret, rtid)` nas reivindicações do JWT.
3. Cada backend, após verificar a assinatura e a sessão, também:
   a. Consulta o id do token de renovação **atualmente ativo** da sessão
      no snapshot canônico de autoridade.
   b. Calcula `HMAC(secret, currentRtid)`.
   c. Se `cnf.fp` não corresponder → rejeita com 401.

Resultado: se a cadeia de renovação girar (o usuário fez login em outro lugar)
ou for revogada (o usuário alterou a senha), o JWT para imediatamente de
funcionar sem aguardar `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

O segredo HMAC é convencionalmente o mesmo que a chave de assinatura do JWT —
uma única superfície de rotação tratada pelo mecanismo `kid`.

## Rotação de token de renovação {#refresh-token-rotation}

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

Tokens de renovação são de **uso único** — usar `rtid_N` o invalida
e produz `rtid_N+1`. A reutilização de um token de renovação antigo é um
forte indício de roubo de token.

## Verificação JWT com múltiplas chaves (rotação sem downtime) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Ao emitir, defina `kid: 'k2025-04'` no cabeçalho JWT. Os verificadores
selecionam a chave correspondente por `kid`. Para fazer a rotação:

1. Adicione a nova chave sob um novo `kid`.
2. Comece a assinar com o novo `kid` (em todos os lugares — implantação coordenada).
3. Aguarde a expiração de todos os tokens assinados com a chave antiga (`exp`).
4. Remova a chave antiga de `verificationKeys`.

Zero downtime e nenhum logout forçado.

## Propagação de contexto RLS {#rls-context-propagation}

O gerenciador de autenticação do Netron preenche `authContext` nos metadados de
invocação; o **wrapper de invocação** mapeia esse valor para um escopo RLS do
kysera para que as políticas do Postgres vejam as variáveis de sessão corretas.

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

Uma invocação autenticada instala seu contexto RLS durante a chamada. Repositórios configurados com o plugin RLS do Kysera leem esse contexto. Esse wrapper encaminha chamadas sem contexto de autenticação diretamente para as políticas de método público e de banco de dados da aplicação.

:::note{title="Um wrapper, dois lugares que o aplicam"}
`transport/http/server.ts` o aplica por requisição. Todo transporte de socket —
WebSocket, TCP, Unix — faz o dispatch por meio de `remote-peer.ts`, que o aplica
por invocação no ramo `CALL` e monta um mapa de metadados com o mesmo formato, de
modo que um wrapper escrito para HTTP funciona sem alterações.

Até recentemente existia apenas a metade HTTP, e uma chamada chegando por
WebSocket era executada **sem contexto RLS**. Isso falhava de forma fechada
(fail-closed) em vez de aberta (fail-open) — o kysera atribui a `SELECT` um
predicado impossível e faz com que `UPDATE` / `DELETE` não afetem nenhuma linha —
então o problema aparecia como uma página em tempo real simplesmente vazia, motivo
pelo qual passou despercebido por tanto tempo: a resposta errada parecia ausência
de dados em vez de um erro.
:::

## Padrões de hierarquia de papéis para RBAC de usuário final {#role-hierarchy-patterns-for-end-user-rbac}

Para o sistema de papéis da própria aplicação (separado dos papéis de operador
acima), declare uma hierarquia e deixe as funções da biblioteca cuidarem da
precedência:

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

Hierarquia centralizada = sem verificações ad-hoc por funcionalidade. Visibilidade
em níveis (resultados de pesquisa, visualizações de perfil) e moderação em níveis
(quem pode banir quem) são compostas a partir dessas primitivas.

## Endpoints anônimos e serviço a serviço {#anonymous-and-service-to-service-endpoints}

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

O caminho de master para nó é implementado em `cluster/mesh-link.ts` e `cluster/slave-connector.ts`. Ele usa a conexão SSH registrada do nó para obter o segredo de assinatura daquele nó, emite um JWT HS256 com emissor `omnitron` e papel `service_role` (tempo de vida padrão de cinco minutos) e, em seguida, autentica o peer persistente. Cada RPC deve permitir explicitamente essa identidade. `CONTROL_PLANE_ROLES` e `CONTROL_PLANE_READ_ROLES` tornam essa distinção reutilizável.

A identidade de máquina fica fora da hierarquia de papéis humanos. Ela não concede administração de contas nem SSH interativo. Não crie uma conta humana com `service_role`, não reutilize uma sessão do Console como credencial de máquina e não infira acesso de máquina a partir da hierarquia de um papel.

## Padrão de chave de API (para integrações headless) {#api-key-pattern-for-headless-integrations}

Para agentes de CI, integrações de parceiros ou clientes automatizados por script que não devem passar por login interativo:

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

Em seguida, no seu gerenciador de autenticação, aceite tanto JWT quanto chave de API:

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

As chaves de API carregam sua própria lista de escopos — mais restrita do que os papéis JWT — para que uma chave comprometida abra apenas as portas que você concedeu a ela.

## Segundo fator TOTP / WebAuthn {#totp--webauthn-second-factor}

Para usuários humanos (especialmente administradores), exija um segundo fator no login:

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

WebAuthn / passkeys são mais fortes; o formato do fluxo é o mesmo.

Atualmente, o Console não possui fluxo de cadastro ou verificação de MFA. Os campos armazenados `totpEnabled` / `pgpEnabled` não implementam um fluxo desse tipo. `requiresMfa` não é uma opção RPC aplicada pelo Titan. Uma futura barreira de segundo fator deve verificar a prova no lado do servidor, vinculá-la à sessão atual e impô-la no caminho compartilhado de autorização antes que uma interface possa anunciá-la.

## Recuperar uma conta pareada como proprietário da instalação {#installation-owner-recovery}

*Protocolo v1 (Omnitron 0.4.17+).* Um único proprietário da instalação previamente cadastrado pode substituir a senha de uma conta pareada em uma aplicação participante após perder o acesso à aplicação. Diferentemente das alterações comuns de senha, um papel de daemon ou um socket Unix local, por si só, não consegue estabelecer essa identidade.

### Comissionamento de uma instalação {#commissioning-owner-recovery}

1. **Crie a passkey do proprietário:** abra `/auth/owner-recovery/enroll` na origem HTTPS do Console para criar uma passkey ES256 com verificação de usuário e exportar `id`, `publicKey` (SPKI PEM) e `userHandle`. Mantenha a chave offline Ed25519 de comissionamento no host de provisionamento.
2. **Assine o manifesto offline:** defina os IDs imutáveis de instalação/proprietário/sujeito, gerações positivas, origens HTTPS exatas, chaves públicas do controlador e do destinatário, o descritor exportado da passkey e `enrollmentTokenHash` (SHA-256 em minúsculas de um token de cadastro aleatório de 32 bytes em base64url entregue de forma privada ao proprietário):

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Provisione dois armazenamentos independentes:** crie dois arquivos regulares vazios com permissão `0600` pertencentes ao daemon (`databasePath` e `continuityPath`) em diretórios `0700` separados com políticas independentes de backup e restauração. O SQLite usa um super-journal de rollback entre os dois arquivos para detectar a reversão por snapshot de um único armazenamento.
4. **Configure o controlador:** grave um arquivo JSON de autoridade pertencente ao daemon com permissão `0600` contendo `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` e `commission` (o manifesto assinado), e defina `ownerRecovery.authorityFile` no `~/.omnitron/config.json` do master. Os slaves nunca expõem o serviço de autoridade.
5. **Faça o pareamento enquanto ainda estiver autenticado:** o proprietário inicia o pareamento a partir de sua sessão ativa na aplicação, envia o token de cadastro no Console e verifica a passkey. `OmnitronOwnerRecovery.enroll` retorna **8 códigos offline de recuperação de 128 bits de uso único** uma única vez — armazene-os separadamente do autenticador. A autoridade limita as revisões pendentes a `64` e restringe as tentativas de código offline a `8` a cada 5 minutos.

### Protocolo de recuperação em tempo de execução em cinco etapas {#owner-recovery-runtime-protocol}

1. **Iniciar:** o backend da aplicação chama `OmnitronOwnerRecovery@1.0.0.begin` via Netron autenticado, vinculando um resumo (digest) da intenção e um prazo de 5 minutos a uma sessão privada do navegador com expiração.
2. **Aprovar:** na origem HTTPS cadastrada do controlador (`/auth/owner-recovery`), o proprietário verifica a asserção WebAuthn e envia um código offline para `approve`, consumindo o código e adquirindo o bloqueio do sujeito de forma atômica.
3. **Retornar:** o controlador libera uma continuação de curta duração e uso único apenas para o navegador que apresentou a prova, que a envia de volta ao callback HTTPS registrado da aplicação com a verificação de sessão do mesmo navegador.
4. **Reivindicar e aplicar:** o proprietário informa a nova senha na origem da aplicação; a aplicação chama `claim` para obter uma concessão com separação de domínio e executa `ApplicationOwnerRecovery@1.replaceOwnPassword`, atualizando o verificador de senha, avançando a época de revogação de sessões e gravando um recibo assinado em uma única transação.
5. **Confirmar / reconciliar:** a aplicação entrega o recibo assinado a `OmnitronOwnerRecovery.acknowledge`. Se uma resposta for perdida após `claim`, `OmnitronOwnerRecovery.status` e `cancel` retornam autorizações assinadas do tipo `receipt-query` / `fence`, que a aplicação executa contra o seu próprio serviço `ApplicationOwnerRecovery@1` (`cancel` apenas encerra operações não reivindicadas; repetir a tentativa não permite reemitir autoridade apenas a partir de um ID de operação).

[Integração de aplicações](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protocolo de comissionamento e recuperação](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Autenticação em WebSockets {#auth-in-websockets}

A autenticação de WS é verificada apenas na **requisição de upgrade**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Após o upgrade, o Netron mantém a credencial de forma privada e revalida sua autoridade antes de cada invocação. Papéis alterados chegam à barreira do método; credenciais revogadas ou expiradas são recusadas. As credenciais de autenticação nunca são expostas no contexto serializado.

Para rotação de token enquanto um socket estiver aberto: o cliente recebe um push `token.expiring-soon`, renova o token via HTTP e reconecta o WS. A aplicação também pode usar uma tarefa de autenticação explicitamente habilitada; aplicações que usam apenas cookies HTTP devem manter seu fluxo de renovação estabelecido.

## Armazenamento privado em tempo de execução {#private-runtime-storage}

Em sistemas POSIX, os diretórios de tempo de execução são selados com permissão `0700` e os arquivos de estado, backup e journal com permissão `0600`. A selagem abre o destino sem seguir um link simbólico folha, verifica seu tipo e proprietário, altera as permissões nesse arquivo aberto e verifica o resultado. Arquivos compartilhados com hard links e proprietários incompatíveis são recusados. Uma falha na alteração de permissão é uma falha da operação, não um backup inseguro bem-sucedido.

O arquivo principal deve existir. A ausência dos arquivos auxiliares opcionais `-wal`/`-shm` do SQLite é permitida; outros erros de acesso são propagados. Não use links simbólicos como substitutos de arquivos privados em tempo de execução. Essas verificações são específicas do POSIX; implantações no Windows precisam de uma política de ACL equivalente restrita ao proprietário. Elas não transformam um diretório pai gravável em um sandbox contra um processo local privilegiado.

## Registro de auditoria {#audit-logging}

O daemon armazena eventos do plano de controle por meio de `AuditService`. Os campos atuais na transmissão são `action`, `resourceType`, `resourceId` e `details`; a identidade do ator vem do contexto da requisição. Consulte os eventos pela página **Auditoria** do Console ou com `omnitron audit`.

A criação de contas, alterações de papel e revogação de sessões gravam seus registros de auditoria na mesma transação PostgreSQL que a mutação. Uma falha na auditoria reverte essas operações. O SSH interativo exige uma gravação de auditoria bem-sucedida antes de alterações de confiança de host ou da abertura de sessão; a conclusão do ciclo de vida é feita no modelo de melhor esforço (best effort). Muitos caminhos operacionais mais antigos ainda usam auditoria de melhor esforço para preservar a disponibilidade. Essas garantias são diferentes e não devem ser apresentadas como uma política universal de auditoria fail-closed.

Tokens, senhas, chaves SSH, comandos e transcrições de terminal são excluídos dos novos detalhes de auditoria de conta/terminal. A trilha no banco de dados não é um arquivo externo à prova de adulteração; implantações que exigem essa propriedade precisam de um destino de auditoria controlado separadamente.

## Antipadrões {#anti-patterns}

- **Verificação de autenticação em rotas HTTP personalizadas mais fraca do que na superfície RPC.** Sempre chame o mesmo predicado de acesso (`assertAccess`, `requireRole`) em ambos os caminhos.
- **Tokens em URLs.** Aparecem em logs de proxy, histórico do navegador e cabeçalhos Referer. Use sempre `Authorization: Bearer`.
- **Ausência de `cnf.fp` em operações de alto valor.** Um JWT de 15 minutos funciona bem para APIs de leitura; para ações destrutivas, prefira vinculação de token (token-binding) para que a rotação o invalide imediatamente.
- **Ignorar RLS em serviços "internos".** Chamadores internos carregam seu próprio AuthContext; até mesmo as consultas da própria aplicação de identidade se beneficiam do RLS como defesa em profundidade.
- **Chaves de API sem escopos.** Uma chave de API sem escopo é uma credencial com poder total disfarçada. Exija sempre uma lista de escopos.
- **Uma chave para tudo.** Separe as chaves por integração para que a rotação e a revogação sejam granulares.
- **Registrar tokens em logs.** Mesmo no nível de depuração (debug), JWTs em logs permitem que qualquer pessoa com acesso aos logs se passe por usuários. Em falhas, registre `kid` + `code`, nunca o token completo.
- **`allowAnonymous: true` em um endpoint de mutação.** Seja explícito; a autodescoberta somente leitura é aceitável, mas qualquer operação que grave estado deve exigir autenticação.

## Veja também {#see-also}

- [Daemon / Fluxo de autenticação](./daemon.md#auth-flow) — a autenticação própria do daemon
- [Acesso ao Console](./access.md) — gerenciamento de contas e permissões efetivas
- [Espaço de trabalho SSH](./terminal.md) — terminais fixados e propriedade
- [Referência de serviços](./services-reference.md) — métodos de `OmnitronAuth`, `OmnitronAccess` e de terminal
- [Boas práticas / Autenticação compartilhada](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — referência do módulo JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin de RLS
