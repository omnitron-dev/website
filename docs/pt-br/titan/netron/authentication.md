---
sidebar_position: 4
id: "pt-br/titan/netron/authentication"
slug: "/pt-br/docs/titan/netron/authentication"
title: "Autenticação"
description: "Gerenciamento de autenticação e autorização com AuthenticationManager, AuthorizationManager, BuiltInPolicies e AuthConfig."
locale: "pt-br"
canonicalId: "titan/netron/authentication"
canonicalSha256: "f4d49c82155319ec"
---

# Autenticação {#authentication}

:::info
Esta página é a referência da camada Netron para `AuthConfig`,
PolicyEngine e a biblioteca `BuiltInPolicies`. Para a superfície de
autorização ponta a ponta (gramática de permissões, substituições por
usuário, ponte RLS, auditoria), comece em
[Autenticação e Autorização](../../auth/index.md). Para os decoradores
de fachada de mais alto nível que compilam para o formato
`@Auth({policies})` abaixo, veja [Permissões →
Escopos](../../auth/permissions.md#scopes).
:::

O Netron separa a **autenticação** (quem é o chamador?) da
**autorização** (este chamador tem permissão para fazer isso?). Dois
gerenciadores, um motor de políticas compartilhado, políticas componíveis.

Caminho de importação:

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Os dois gerenciadores {#the-two-managers}

| Gerenciador              | Função                                                      |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Validar credenciais, produzir um contexto de autenticação   |
| `AuthorizationManager`   | Avaliar políticas em relação ao contexto de autenticação    |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

Na inicialização da aplicação, passe os gerenciadores de autenticação e autorização para `netron.configureAuth`. O [tutorial de sessão](../../tutorial/03-auth.md#wire-the-module) conecta o preset de sessão compartilhada ao PostgreSQL e anexa ambos os gerenciadores antes que o listener HTTP seja iniciado.

## Uma única decisão de invocação entre transportes {#one-invocation-decision-across-transports}

O HTTP e os transportes persistentes do Netron usam a mesma decisão de autorização:
ACLs de serviço registradas, depois requisitos declarados do método e, em seguida,
`authDefaultDeny` opcional. Um gerenciador de autenticação ou autorização ausente
nunca desativa um método explicitamente protegido. Configure os provedores de
identidade e de políticas necessários; requisições sem autoridade suficiente são
recusadas antes da execução do método.

Com `authDefaultDeny: true`, um método publicado precisa de uma ACL ou de uma
declaração explícita de autorização. Um `@Public()` isolado indica exposição, não
permissão. Declare o acesso anônimo intencional explicitamente. Uma instância de
serviço indisponível ou metadados de autorização ausentes produzem um erro de
serviço indisponível em vez de ignorar as verificações. O pipeline HTTP exige o
logger do peer durante a configuração para que verificações com falha tenham o
caminho de diagnóstico normal.

A seleção do serviço ocorre antes da autorização. A identidade exata do serviço
publicado é usada para a avaliação de ACL e de políticas, incluindo chamadas HTTP
em lote. Selecionar uma versão nunca avalia as permissões de outra versão.

## Encaminhamento por meio de um gateway {#forwarding-through-a-gateway}

Publicar uma `Interface` remota em outro endpoint do Netron cria um limite de
delegação. Registre uma ACL do `AuthorizationManager` para o serviço ou método
encaminhado nesse gateway. O Netron verifica o chamador real de entrada contra essa
ACL antes de encaminhar; as credenciais upstream do gateway não concedem acesso
aos seus clientes. ACLs ausentes recusam a requisição, incluindo requisições
anônimas e isenções de autenticação HTTP. A revogação de ACL se aplica às chamadas
subsequentes e às operações de propriedade em conexões existentes.

O serviço upstream ainda aplica suas próprias proteções. As definições carregam
restrições de transporte, não políticas de autorização executáveis, portanto o
gateway deve declarar sua própria política de delegação. Chamadas locais
confiáveis por meio de uma interface mantêm seu contrato em processo. Prefira
concessões restritas por método e versões explícitas de serviço.

## Contexto de autenticação {#auth-context}

Toda chamada autenticada carrega um contexto de autenticação com:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  claims?:      Record<string, unknown>; // optional token claims
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

É com isso que as políticas de `AuthConfig` fazem correspondência. (`userId`,
`roles` e `permissions` são obrigatórios; `scopes`, `claims`, `token` e
`metadata` são opcionais.)

## `@Auth(config)` — configurando um método {#authconfig--configuring-a-method}

`AuthConfig` (de `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // declared on type; not evaluated at runtime in v0.4.46
  override?:     boolean;      // declared on type; not evaluated at runtime in v0.4.46
}
```

Uso:

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

A mesma configuração também é aceita inline por meio de `@Public`:

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Escolha um estilo por projeto.

## `BuiltInPolicies` — definições de políticas reutilizáveis {#builtinpolicies--reusable-policy-definitions}

O namespace `BuiltInPolicies` produz definições de políticas que você pode
registrar no motor de políticas:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // 21 built-in helpers in v0.4.46: requireAuth, requireAnyPermission,
  // requirePermissionPattern, requireScope, requireAnyScope,
  // requireResourceOwner, requireTenantIsolation, requireAttribute,
  // requireEnvironment, requireFeatureFlag, requireIP, requireIPRange,
  // blockIP, requireTimeWindow, requireBusinessHours, rateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Referencie pelo nome em `AuthConfig`:

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

O nome da política segue a convenção mostrada no helper
(`role:admin`, `role:any:admin,support`, etc.) — o registro
define o nome com base na lógica do helper.

## Políticas personalizadas {#custom-policies}

Uma política é uma `PolicyDefinition`:

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

O contexto passado para `evaluate` é um `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Observe que **não** há `context.args` (use `context.method?.args`) e
**não** há hook de DI no contexto — capture por closure as dependências de que
sua política precisa. Dentro de qualquer método de serviço `@Public()`, leia a
autenticação verificada e os metadados da requisição da invocação atual via
`getCurrentInvocationContext()` de `@omnitron-dev/titan/netron`.

## Registro de auditoria, sessões, verificações de origem e autenticação WebSocket {#audit-sessions-origin-and-ws-auth}

Além do motor de políticas, `@omnitron-dev/titan/netron/auth` e
`@omnitron-dev/titan/netron/transport/websocket` exportam blocos de construção de
segurança complementares:

| Exportação | Ponto de entrada | Papel |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Registro estruturado de auditoria de autenticação/RPC com destinos em arquivo ou em memória |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Rastreamento de sessão no lado do servidor e verificações de revogação |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verificação exata de `Origin` para requisições de navegador autenticadas por cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Aceitar cookies somente HTTP ou tokens `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Autenticar handshakes de upgrade e revalidar credenciais de WS por invocação |
| `Netron.setTransportAuthContext(transportName, context)` | `@omnitron-dev/titan/netron` | Vincular um `AuthContext` ambiente fixo a um transporte local confiável (por exemplo, um socket Unix `0600`) |
| `@RequireRlsContext`, `@RequireUser`, `@RequireTenant`, `@RequireRole`, `@RequirePermission`, `@RequireAdmin`, `@RlsProtected`, `RlsGuardError`, `withSystemRLSContext`, `mapAuthToRLSContext`, `mapAuthToRLSAuthContext` | `@omnitron-dev/titan/netron/auth` & `@omnitron-dev/titan/module/rls` | Decoradores de proteção RLS e mapeadores de contexto de autenticação para RLS |

## ACLs no nível do serviço vs `@Auth` no nível do método {#class-level-vs-method-level}

:::warning{title="`@Auth` é apenas no nível do método na `v0.4.46`"}
**Não** coloque `@Auth(...)` em uma declaração de classe `@Service`: `@Auth` é
tipado como um decorador de método, e o autorizador do Netron inspeciona apenas
os metadados `METHOD_AUTH` no nível do método (ele nunca lê `@Auth` no nível da
classe nem `AuthConfig.inherit` / `override`).
:::

Para impor uma política padrão em todos os métodos de um serviço enquanto
substitui métodos individuais, registre uma ACL de serviço no
`AuthorizationManager` (usando `__override: true` em uma ACL de método para
substituir o padrão do serviço) e habilite `authDefaultDeny: true` em
`NetronOptions` — via `new Netron(logger, { authDefaultDeny: true })` ou
`Application.create({ config: { netron: { authDefaultDeny: true } } })`
(observe: `netron.configureAuth(...)` aceita apenas
`{ tokenTransport?, allowedOrigins?, httpSecurity? }` e não aceita
`authDefaultDeny`). Para verificações de ACL autônomas fora do `Netron`, passe
`{ authDefaultDeny: true }` diretamente para
`new AuthorizationManager(logger, { authDefaultDeny: true })` (exigindo uma ACL
correspondente antes do bypass de superadministrador; o `AuthorizationManager`
autônomo não inspeciona decoradores de método):

```typescript
authorizationManager.registerServiceACL('orders@1.0.0', {
  scopes: ['orders:*'],
  methods: {
    listPublic: { allowAnonymous: true, __override: true },
    deleteAll:  { roles: ['admin'],     __override: true },
  },
});

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  async list() { /* covered by service ACL */ }

  @Public()
  @Auth({ allowAnonymous: true })
  async listPublic() { /* explicit anonymous */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* requires admin role */ }
}
```

## Instale a autoridade HTTP antes de escutar {#install-http-authority-before-listening}

Configure a autenticação nativa e a segurança de cookies antes de iniciar o
transporte HTTP. Não acesse o pipeline privado de middleware de um transporte a
partir de um hook `afterStart`: o socket já pode aceitar requisições nesse ponto.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

O servidor HTTP instala essas barreiras durante a vinculação do peer, antes de
`listen`, tanto para invocações únicas quanto em lote. A configuração de segurança
HTTP após a inicialização do transporte é rejeitada. Isentar um login inicial de
CSRF com envio duplo (double-submit) não o isenta da barreira de Origin.

`httpSecurity.authenticateEndpoint` controla o endpoint integrado
`/netron/authenticate`. O padrão é `'enabled'` para clientes existentes.
Aplicações com seu próprio serviço de login nativo devem defini-lo como
`'disabled'`: a rota integrada passa então a retornar 404 sem executar o provedor
de credenciais nem retornar um contexto de autenticação. Quando habilitado, ele
impõe a política de Origin configurada mesmo quando nenhum cookie é enviado. A
lista de isenção de CSRF de RPC não isenta este endpoint da validação de Origin.

O transporte HTTP do Node rejeita corpos de requisição declarados ou transmitidos
por streaming acima de `maxRequestSize` com HTTP 413 antes de invocar um serviço.
A rejeição não deve escapar do callback de requisição do Node nem encerrar o
servidor. A desconexão de um cliente também cancela um stream de resposta
pendente, inclusive quando a resposta fica pronta depois que a conexão já foi
fechada.

O verificador de credenciais consegue validar uma sessão opaca consultando um
banco de dados; um JWT não é obrigatório. `AuthenticationManager` faz cache de
tokens verificados por padrão (TTL de `60_000` ms, `10_000` entradas), realiza
cópia rasa de `AuthContext` por admissão (`bindToken`) para que dois tokens ou
dispositivos que compartilham um mesmo principal permaneçam independentes em
`contextTokens`, passa `{ transport, serviceName, methodName }` resolvidos pelo
servidor para `validateToken(token, target)` em tokens de serviço com escopo de
método e retorna `AuthenticationUnavailableError` (HTTP `503`) se uma
invalidação de cache ocorrer em condição de corrida com uma verificação em
andamento. Após revogar uma sessão na origem, invalide o cache local em
**todas** as instâncias que atendem requisições (`netron.revokeToken` /
`netron.revokeUserSessions`, confirmando a alteração na origem antes de
invalidar) — ou desative o cache de tokens de autenticação se a revogação precisar
entrar em vigor na próxima invocação HTTP ou WebSocket ativa sem invalidação
entre instâncias. Transições de estado sensíveis devem reverificar a titularidade
da sessão dentro da mesma transação que altera a credencial.

`issueTokens` e `clearTokens` publicam cookies por meio do escopo nativo da
requisição. Nunca aceite metadados de emissão de token nem `authContext` de um
cliente. O transporte HTTP reconstrói a autoridade a partir da credencial
verificada. Um serviço que usa `withAuthRLSContext` pode ler o escopo atual do
servidor por meio de `getCurrentRLSAuthContext()`; invocações anônimas devem
receber seu próprio escopo vazio em vez de herdar um ator envolvente.

## Falha de verificação versus falha de serviço {#verification-failure-versus-service-failure}

Uma credencial rejeitada e um verificador de credenciais indisponível têm
significados diferentes. Retorne o resultado comum de credencial inválida para um
token que o verificador conferiu e recusou com sucesso. Lance
`AuthenticationUnavailableError` para uma falha de banco de dados, provedor de
identidade ou infraestrutura de verificação equivalente. O timeout nativo de
autenticação usa o mesmo resultado de indisponibilidade.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Um verificador indisponível retorna HTTP 503 com o código de erro estável
`authentication_unavailable`; ele não executa um manipulador anônimo nem limpa
cookies. Essa distinção é preservada em requisições únicas e em lotes sequenciais
e paralelos. Ela permite que um editor retenha seu rascunho durante uma
interrupção sem conceder autoridade a partir de uma identidade em cache do
navegador. A resposta pública omite o erro subjacente do banco de dados ou do
provedor.

## Semântica de falhas {#failure-semantics}

O fluxo de aplicação de políticas do Netron lança um `TitanError` simples carregando um
**código** de erro (não as subclasses `AuthError`/`PermissionError`):

| Falha                                | Lançado                                      | Código / Status              |
| ------------------------------------ | -------------------------------------------- | ---------------------------- |
| Sem credenciais                      | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token inválido                       | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Autenticado, mas política negada     | `TitanError`                                 | `FORBIDDEN` / 403            |

Diferencie pelo **código**, não pela classe — por exemplo,
`err.code === ErrorCode.UNAUTHORIZED` vs. `ErrorCode.FORBIDDEN` (ou pelo
status HTTP 401/403). As classes `AuthError` / `PermissionError` de fato
existem no módulo de erros (ambas estendem `HttpError`, que estende
`TitanError`), mas a camada de autenticação não as instancia; portanto,
`instanceof AuthError` não corresponderá a um erro de autenticação lançado.

## Antipadrões {#anti-patterns}

- **Verificações de autenticação no corpo dos métodos.** Anula o propósito do framework de políticas.
  Use `@Auth(...)`. Verificações inline duplicam a política e divergem
  do restante da base de código.
- **Superescopo único (`'admin'`).** Um modelo de escopo plano colapsa
  conforme o sistema cresce. Prefira escopos hierárquicos (`orders:*`,
  `orders:read`, `orders:write`) para poder conceder o menor privilégio.
- **Autenticação como única verificação.** A autenticação diz *quem* pode chamar. Ela
  não diz *se a entrada é válida* nem *se o recurso está
  no estado correto*. Combine com `@Validate` e verificações de domínio.
