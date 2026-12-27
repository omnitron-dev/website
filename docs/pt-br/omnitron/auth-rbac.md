---
sidebar_position: 14
id: "pt-br/omnitron/auth-rbac"
slug: "/pt-br/docs/omnitron/auth-rbac"
title: "Autenticação e RBAC"
description: "Autenticação, sessões, JWT, papéis RBAC e propagação de contexto RLS."
locale: "pt-br"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "b0f1ee78095de57d"
---

# Autenticação e RBAC {#auth-rbac}

:::info
Esta página aborda a superfície de autenticação **voltada para operadores**
(CLI, webapp, MCP, serviço para serviço). Para as primitivas de
autorização agnósticas a framework (gramática de permissões,
sobrescritas por usuário, condições ABAC, ponte RLS, trilha de
auditoria), comece por [Autenticação e Autorização](../auth/index.md).
:::

O Omnitron autentica operadores humanos e identidades de máquina no plano de controle. [Acesso ao Console](./access.md) documenta o fluxo de gerenciamento de contas implementado e compartilhado entre o webapp e a CLI. Os exemplos sobre identidade de usuário final abaixo são padrões de integração de aplicação; eles não são métodos adicionais de login no Console.

## Três superfícies de identidade {#three-identity-surfaces}

| Superfície | Fonte de confiança | Fluxo de autenticação |
| ---------- | ------------------ | --------------------- |
| CLI local | Permissão de arquivo no nível do SO (socket Unix `0o600`) | Admin implícito — nenhum JWT é necessário |
| Webapp / CLI remota | JWT emitido por `OmnitronAuth.signIn` | Peer baseado em token; autoridade atual verificada a cada invocação |
| Serviço para serviço (cluster, frota, sincronização) | Segredo de assinatura específico do nó alcançado pela conexão SSH registrada | JWT `service_role` de curta duração em um peer autenticado |

As aplicações no seu ecossistema adicionam uma **quarta** superfície — usuários
finais autenticando-se em uma das suas aplicações. O padrão recomendado
(usado pela referência de produção) é:

| Sua superfície | Fonte de confiança | Fluxo de autenticação |
| -------------- | ------------------ | --------------------- |
| Chamadas HTTP / WS de usuário final | JWT emitido pela *sua* aplicação de identidade | Mesmo JWT verificado por todas as aplicações no fan-out |

## Três papéis RBAC {#three-rbac-roles}

| Papel | Herda | O que pode fazer |
| ----- | ----- | ---------------- |
| `viewer` | — | Somente leitura: list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + ciclo de vida: start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + execução arbitrária, SSH, automação, shutdown / reloadConfig / secrets / setMetricsEnabled |

A ingestão de replicação e as confirmações de outbox exigem autoridade de
administrador ou de serviço. Operadores podem inspecionar diagnósticos, mas não
podem forjar evidências de persistência nem liberar registros na fila.

Os métodos declaram listas explícitas de papéis por meio de `VIEWER_ROLES`, `OPERATOR_ROLES` e `ADMIN_ROLES`. A hierarquia compartilhada em `@omnitron-dev/access/roles` também oferece suporte a verificações de principal em tempo real nos limites de conta e terminal. Papéis desconhecidos não recebem concessões implícitas.

A validação de tokens humanos no master lê o papel atual da conta no PostgreSQL. Uma claim de papel antiga no JWT não pode preservar um papel rebaixado. `OmnitronAccess.describe()` deriva o catálogo da UI a partir dos decorators dos serviços em execução e das regras de autorização do Titan. Consulte [comportamento de revogação](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: VIEWER_ROLES } })   // ['admin','operator','viewer']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Consulte [Superfície Daemon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
para ver o mapa completo de papéis método por método.

## JWT compartilhado entre aplicações em fan-out {#shared-jwt-across-fan-out-apps}

Um único proprietário de identidade emite os tokens de usuário; cada backend
verifica a assinatura e consulta o proprietário para obter a sessão e as
concessões atuais. A validade da assinatura por si só não estabelece a
autoridade atual. Mantenha credenciais humanas e de serviço sob controle
explícito do emissor e isole as credenciais de assinatura por limite de confiança.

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

## Padrão de factory de autenticação compartilhada {#shared-auth-factory-pattern}

Use o [preset shared-session](../titan/modules/shared-session.md) incluído
e forneça um adaptador `sessionAuthority(sessionId, userId)` pertencente à
aplicação. O proprietário lê seu banco de dados diretamente; os demais backends
chamam o serviço protegido `SessionAuthority`. Compartilhe a fiação de
bootstrap em um único pacote do workspace, mantendo as definições de política
na camada Access segura para navegador.

O modo de compatibilidade de registro oferece suporte a `sessionRedis` e
`sessionLookup`, mas nunca restaura entradas de cache automaticamente. A
restauração e a revogação de cache devem compartilhar um protocolo de
serialização. Um acerto no Redis não comprova que uma revogação mais recente no
banco de dados ou uma edição de permissão tenha sido propagada.

## Autoridade da aplicação sem motores de política duplicados {#application-authority-without-duplicate-policy-engines}

Mantenha três responsabilidades separadas:

- **Access** avalia chaves de permissão, hierarquia de papéis do sistema e políticas de sessão.
- **Titan / Titan Auth** validam credenciais, resolvem a autoridade atual, isolam o contexto de invocação e aplicam a admissão de transporte/método.
- **A aplicação** é dona dos seus registros de conta, atribuição e recursos. Seu adaptador canônico lê um snapshot consistente do banco de dados e usa os predicados compartilhados; os controles de CLI e navegador consomem essa autoridade.

Um papel de permissão reutilizável da aplicação deve referenciar uma definição,
em vez de copiar suas concessões para cada conta. Mantenha o nível de sistema
separado dessas definições: renomear um papel personalizado não deve criar uma
identidade de serviço nem um nível administrativo. Faça a união das concessões
aplicáveis, mas exija **todas** as políticas de sessão aplicáveis. Definições
atribuídas ausentes devem negar o acesso, em vez de remover restrições
silenciosamente.

Serialize alterações sensíveis de atribuição com o ator atual, o alvo e as
definições de papel. Verifique o teto de delegação e confirme o registro de
auditoria na mesma [transação de banco de dados do Titan](../titan/modules/database.mdx).
Um formulário deve carregar a versão ou as atribuições que editou, para que
alterações concorrentes retornem um conflito em vez de sobrescrever o trabalho
de outro administrador.

A rotação de refresh token, a extensão de sessão e a emissão de token de acesso
também pertencem a uma única transação. Uma falha na assinatura ou no
armazenamento de autoridade deve preservar a credencial de renovação fornecida.
Cada repositório integra-se ao contexto de transação do Titan, que delega o
comportamento de transação e savepoint ao Kysera; eles não devem iniciar uma
transação independente dentro da operação. Atualize os caches de compatibilidade
após o commit e mantenha-os fora das decisões de autorização.

Esses são requisitos de integração da aplicação. O preset shared-session não
cria o esquema de atribuição de papéis, o armazenamento de refresh tokens nem o
editor de uma aplicação.

## Ativar uma atualização de autorização {#activate-an-authorization-update}

Trate o controlador, o proprietário de execução residente e os runtimes da
aplicação como artefatos separados. Um handoff de backend bem-sucedido atualiza
o controlador; ele não substitui o código já carregado pelo proprietário nem por
uma aplicação. Inspecione cada artefato antes de declarar uma implantação de
segurança concluída. Reiniciar o proprietário exige uma janela de manutenção da
aplicação; não infira uma atualização do proprietário sem pausas a partir de
`handoffSupported`.

Para uma autoridade de sessão compartilhada, aplique primeiro as alterações
aditivas compatíveis de esquema e, em seguida, atualize a autoridade, seus
consumidores e a UI de gerenciamento de contas. Configure o endpoint da
autoridade explicitamente. Atribua identidades de roteamento exclusivas a
clientes Netron simultâneos; um rótulo de diagnóstico compartilhado não é uma
identidade. Antes de iniciar um artefato, verifique se o adaptador de bootstrap
e a aplicação resolvem o mesmo runtime do Titan.

Compare `omnitron access show --json` com **Access** no Console, mas considere
suas identidades: o socket local exclusivo do proprietário concede autoridade
administrativa local, enquanto o navegador possui o papel da conta conectada.
Verifique um viewer e um operator pelo transporte real de tokens, incluindo
chamadas diretas a métodos negados. Ocultar um item de navegação por si só não é
uma verificação de permissão. Altere o papel da conta de teste enquanto ela
estiver conectada e verifique a revogação da sessão; remova a conta temporária e
suas sessões após a verificação.

Mantenha colunas aditivas durante o rollback de código. Depois que novas
atribuições de permissão ou restrições de sessão forem utilizadas, um artefato
mais antigo que as ignore não é um alvo seguro de rollback, mesmo que consiga
ler o esquema. Verifique tanto a compatibilidade de dados quanto a semântica de
autorização antes de restaurá-lo.

## Cache de tokens {#token-cache}

O preset shared-session e o daemon do Omnitron desabilitam o cache de
resultados de autenticação. A verificação de assinatura pode ser armazenada em
cache de forma independente. O Netron revalida peers persistentes baseados em
token antes de cada invocação, portanto uma alteração de papel em tempo real
chega ao portão do método sem reconexão. A expiração também limita os resultados
em cache quando uma aplicação diferente habilita o cache explicitamente.

Falhas no armazenamento de autoridade continuam retornando 503. Elas não permitem
autorização obsoleta. Operações em andamento mantêm o contexto com o qual foram
admitidas; mutações críticas devem usar adicionalmente verificações de
propriedade e autoridade no nível da transação.

## Vinculação de token via `cnf.fp` {#token-binding-via-cnffp}

A autenticação JWT padrão tem uma fraqueza: um token roubado de curta duração
funciona até expirar. **`cnf.fp` vincula o JWT a uma cadeia de atualização** —
se a cadeia sofrer rotação ou for revogada, o JWT torna-se inválido
imediatamente, mesmo antes da expiração.

Como funciona:

1. A aplicação de identidade emite um refresh token e registra seu id `rtid`.
2. Ao gerar o JWT de acesso, ela grava
   `cnf.fp = HMAC(secret, rtid)` nas claims do JWT.
3. Cada backend, após verificar a assinatura e a sessão, também:
   a. Consulta o id de refresh token **atualmente ativo** da sessão
      no snapshot canônico de autoridade.
   b. Calcula `HMAC(secret, currentRtid)`.
   c. Se `cnf.fp` não corresponder → rejeita com 401.

Resultado: se a cadeia de atualização sofrer rotação (usuário entrou em outro
lugar) ou for revogada (usuário alterou a senha), o JWT para de funcionar
imediatamente sem aguardar o `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Por convenção, o segredo HMAC é o mesmo que a chave de assinatura do JWT — uma
única superfície de rotação tratada pelo mecanismo de `kid`.

## Rotação de refresh token {#refresh-token-rotation}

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

Os refresh tokens são de **uso único** — usar `rtid_N` o invalida e produz
`rtid_N+1`. A reutilização de um refresh token antigo é um forte sinal de roubo
de token.

## Verificação de JWT com múltiplas chaves (rotação sem inatividade) {#multi-key-jwt-verification-rotation-without-downtime}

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

Ao emitir, defina `kid: 'k2025-04'` no cabeçalho do JWT. Os verificadores
selecionam a chave correspondente pelo `kid`. Faça a rotação assim:

1. Adicione a nova chave sob um novo `kid`.
2. Comece a assinar com o novo `kid` (em todos os lugares — deploy coordenado).
3. Aguarde todos os tokens da chave antiga expirarem (`exp`).
4. Remova a chave antiga de `verificationKeys`.

Zero tempo de inatividade, zero desconexões forçadas.

## Propagação de contexto RLS {#rls-context-propagation}

O gerenciador de autenticação do Netron preenche `authContext` nos metadados de
invocação; o **wrapper de invocação** mapeia isso para um escopo RLS do kysera
para que as políticas do Postgres enxerguem as variáveis de sessão corretas.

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

Uma invocação autenticada instala seu contexto RLS durante toda a chamada. Repositórios configurados com o plugin RLS do Kysera leem esse contexto. Esse wrapper encaminha chamadas sem contexto de autenticação diretamente para os métodos públicos da aplicação e para as políticas do banco de dados.

:::note{title="Um wrapper, dois lugares que o aplicam"}
`transport/http/server.ts` o aplica por requisição. Todo transporte
baseado em socket — WebSocket, TCP, Unix — faz o despacho por meio de
`remote-peer.ts`, que o aplica por invocação no ramo `CALL` e constrói
um mapa de metadados com o mesmo formato, de modo que um wrapper
escrito para HTTP funciona sem alterações.

Até recentemente só existia a metade HTTP, e uma chamada que chegava
via WebSocket era executada **sem contexto RLS**. Isso falhava fechado
em vez de aberto — o kysera atribui ao `SELECT` um predicado impossível
e faz `UPDATE` / `DELETE` não afetarem nenhuma linha — então o problema
aparecia como uma página em tempo real simplesmente vazia, motivo pelo
qual passou despercebido: a resposta errada parecia ausência de dados,
não um erro.
:::

## Padrões de hierarquia de papéis para RBAC de usuário final {#role-hierarchy-patterns-for-end-user-rbac}

Para o sistema de papéis próprio da sua aplicação (separado dos papéis de
operador acima), declare uma hierarquia e deixe que as funções da biblioteca
cuidem da precedência:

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
Visibilidade em camadas (resultados de busca, visualização de perfis) e
moderação em camadas (quem pode banir quem) são compostas a partir dessas
primitivas.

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

O caminho de master para nó é implementado em `cluster/mesh-link.ts` e `cluster/slave-connector.ts`. Ele usa a conexão SSH registrada do nó para obter o segredo de assinatura desse nó, emite um JWT HS256 com emissor `omnitron` e papel `service_role` (tempo de vida padrão de cinco minutos) e, em seguida, autentica o par persistente. Cada RPC deve permitir explicitamente essa identidade. `CONTROL_PLANE_ROLES` e `CONTROL_PLANE_READ_ROLES` tornam essa distinção reutilizável.

A identidade de máquina fica fora da hierarquia de papéis humanos. Ela não concede administração de contas nem SSH interativo. Não crie uma conta humana com `service_role`, não reutilize uma sessão do Console como credencial de máquina nem infira acesso de máquina a partir do nível de um papel.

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

As chaves de API carregam sua própria lista de escopos — mais restrita que os papéis de JWT —
para que uma chave comprometida só abra as portas que você concedeu a ela.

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

WebAuthn / passkeys são mais fortes; o formato do fluxo é o mesmo.

Atualmente, o Console não possui fluxo de cadastro nem de verificação de MFA. Os campos armazenados `totpEnabled` / `pgpEnabled` não implementam um fluxo desse tipo. `requiresMfa` não é uma opção aplicada pelo RPC do Titan. Uma futura barreira de segundo fator deve verificar a prova no lado do servidor, vinculá-la à sessão atual e aplicá-la no caminho de autorização compartilhado antes que uma UI possa anunciá-la.

## Recuperar uma conta pareada como proprietário da instalação {#installation-owner-recovery}

Antes que o acesso seja perdido, comissione a instalação, pareie a conta da aplicação e cadastre o proprietário no Console. Mantenha os códigos de recuperação offline separados da passkey. A recuperação fica disponível para aquela instalação e conta pareada específicas.

Durante a recuperação, o proprietário revisa a conta e a operação no Console e confirma com a passkey e um código não utilizado. A aplicação recebe a senha substituta, revoga as sessões existentes da conta e registra o resultado na mesma transação. Após uma resposta perdida, réplicas da aplicação podem ler o recibo assinado da operação original. O cancelamento deve levar em conta uma alteração que a aplicação já tenha confirmado. [Integração da aplicação](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protocolo de comissionamento e recuperação](https://github.com/omnitron-dev/omni/blob/v0.4.17/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Autenticação em WebSockets {#auth-in-websockets}

A autenticação em WS é verificada apenas na **requisição de upgrade**:

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Após o upgrade, o Netron retém a credencial de forma privada e revalida sua
autoridade antes de cada invocação. Papéis alterados chegam à verificação do método; credenciais
revogadas ou expiradas são recusadas. Credenciais de autenticação nunca são expostas
no contexto serializado.

Para rotação de token enquanto um socket está aberto: o cliente recebe
um push `token.expiring-soon`, renova o token via HTTP e
reconecta o WS. A aplicação também pode usar uma tarefa de autenticação habilitada explicitamente;
aplicações que usam apenas cookies HTTP devem manter seu fluxo estabelecido de renovação.

## Armazenamento privado de runtime {#private-runtime-storage}

Em sistemas POSIX, os diretórios de runtime são selados em `0700` e os arquivos de estado, backup e
journal em `0600`. O selamento abre o destino sem seguir um symlink folha,
verifica seu tipo e proprietário, altera as permissões nesse arquivo aberto e verifica o
resultado. Arquivos compartilhados com hard links e proprietários incompatíveis são recusados. Uma falha na
alteração de permissão é uma falha da operação, não um backup inseguro bem-sucedido.

O arquivo principal deve existir. Arquivos complementares opcionais do SQLite `-wal`/`-shm` ausentes são
permitidos; outros erros de acesso são propagados. Não use symlinks como substitutos para
arquivos privados de runtime. Essas verificações são específicas do POSIX; implantações no Windows precisam de
uma política de ACL equivalente restrita ao proprietário. Elas não transformam um diretório pai gravável
em um sandbox contra um processo local privilegiado.

## Registro de auditoria {#audit-logging}

O daemon armazena eventos do plano de controle por meio do `AuditService`. Os campos atuais transmitidos são `action`, `resourceType`, `resourceId` e `details`; a identidade do ator vem do contexto da requisição. Leia os eventos pela página **Audit** do Console ou por `omnitron audit`.

A criação de contas, alterações de papel e revogação de sessões gravam suas linhas de auditoria na mesma transação PostgreSQL da mutação. Uma falha na auditoria reverte tudo. O SSH interativo exige uma gravação de auditoria bem-sucedida antes de alterações na confiança do host ou abertura de sessão; a conclusão do ciclo de vida é de melhor esforço. Muitos caminhos operacionais mais antigos ainda usam auditoria de melhor esforço para preservar a disponibilidade. Essas garantias diferem e não devem ser apresentadas como uma política universal de auditoria fail-closed.

Tokens, senhas, chaves SSH, comandos e transcrições de terminal são excluídos dos novos detalhes de auditoria de conta/terminal. A trilha no banco de dados não é um arquivo externo à prova de adulteração; implantações que exigem essa propriedade precisam de um destino de auditoria controlado separadamente.

## Antipadrões {#anti-patterns}

- **Verificação de autenticação em rotas HTTP personalizadas mais fraca do que na
  superfície RPC.** Sempre chame o mesmo predicado de acesso (`assertAccess`,
  `requireRole`) a partir de ambos os caminhos.
- **Tokens em URLs.** Aparecem em logs de proxy, histórico do navegador e
  cabeçalhos referer. Sempre use `Authorization: Bearer`.
- **Ausência de `cnf.fp` em operações de alto valor.** Um JWT de 15 minutos funciona bem
  para APIs de leitura; para ações destrutivas, prefira vinculação de token para que
  a rotação o invalide imediatamente.
- **Ignorar RLS para serviços "internos".** Chamadores internos
  carregam seu próprio AuthContext; até mesmo as consultas da própria aplicação de identidade
  se beneficiam do RLS como defesa em profundidade.
- **Chaves de API sem escopos.** Uma chave de API sem escopo é uma
  credencial com poder total disfarçada. Sempre exija uma lista de escopos.
- **Uma única chave para tudo.** Separe as chaves por integração para que
  a rotação e a revogação sejam granulares.
- **Registrar tokens em log.** Mesmo em nível de debug, JWTs em logs permitem
  que qualquer pessoa com acesso aos logs se passe por usuários. Registre `kid` + `code`
  em falhas, nunca o token completo.
- **`allowAnonymous: true` em um endpoint que realiza mutações.** Seja explícito;
  autodescoberta somente leitura é aceitável, mas qualquer coisa que grave
  estado deve exigir autenticação.

## Veja também {#see-also}

- [Daemon / Fluxo de autenticação](./daemon.md#auth-flow) — a autenticação própria do daemon
- [Acesso ao Console](./access.md) — gerenciamento de contas e permissões efetivas
- [Workspace SSH](./terminal.md) — terminais fixados e propriedade
- [Referência de serviços](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` e métodos de terminal
- [Boas práticas / Autenticação compartilhada](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — referência do módulo JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
