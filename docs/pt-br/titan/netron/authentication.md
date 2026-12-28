---
sidebar_position: 4
id: "pt-br/titan/netron/authentication"
slug: "/pt-br/docs/titan/netron/authentication"
title: "Autenticação"
description: "Referência de AuthenticationManager, AuthorizationManager, BuiltInPolicies e AuthConfig."
locale: "pt-br"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Autenticação {#authentication}

:::info
Esta página é a referência da camada Netron para `AuthConfig`,
PolicyEngine e a biblioteca `BuiltInPolicies`. Para a
superfície de autorização ponta a ponta (gramática de permissões,
sobrescritas por usuário, ponte RLS, auditoria), comece em
[Autenticação e Autorização](../../auth/index.md). Para
os decoradores de fachada de mais alto nível que compilam para o
formato `@Auth({policies})` abaixo, consulte [Permissões →
Escopos](../../auth/permissions.md#scopes).
:::

A Netron separa a **autenticação** (quem é o chamador?) da
**autorização** (este chamador tem permissão para fazer isso?). Dois
gerenciadores, um mecanismo de políticas compartilhado, políticas componíveis.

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
| `AuthenticationManager`  | Validar credenciais e produzir um contexto de autenticação  |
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

O HTTP e os transportes persistentes da Netron usam a mesma decisão de autorização:
ACLs de serviço registradas, depois requisitos declarados do método e, por fim, `authDefaultDeny` opcional. A ausência de um gerenciador de autenticação ou autorização nunca desativa
um método explicitamente protegido. Configure os provedores de identidade e de políticas necessários;
requisições sem autoridade suficiente são recusadas antes da execução do método.

Com `authDefaultDeny: true`, um método publicado precisa de uma ACL ou de uma
declaração explícita de autorização. Um `@Public()` isolado indica exposição, não permissão. Declare
o acesso anônimo intencional explicitamente. Uma instância de serviço indisponível ou metadados de
autorização ausentes produzem um erro de serviço indisponível em vez de ignorar
as verificações. O pipeline HTTP exige o logger do peer durante a configuração para que verificações com
falha tenham o caminho normal de diagnóstico.

A seleção do serviço ocorre antes da autorização. A identidade exata do serviço publicado
é usada para avaliação de ACL e políticas, incluindo chamadas HTTP em lote. Selecionar uma versão
nunca avalia as permissões de outra versão.

## Encaminhamento por meio de um gateway {#forwarding-through-a-gateway}

Publicar uma `Interface` remota em outro endpoint Netron cria um limite de
delegação. Registre uma ACL de `AuthorizationManager` para o serviço ou método
encaminhado nesse gateway. A Netron verifica o chamador real de entrada em relação a essa
ACL antes de encaminhar; as credenciais upstream do gateway não concedem acesso
aos seus clientes. ACLs ausentes recusam a requisição, incluindo requisições anônimas
e isenções de autenticação HTTP. A revogação de ACL aplica-se às chamadas subsequentes
e às operações de propriedade em conexões existentes.

O serviço upstream ainda aplica suas próprias proteções. Definições carregam restrições
de transporte, não políticas de autorização executáveis; portanto, o gateway deve declarar
sua própria política de delegação. Chamadas locais confiáveis por meio de uma interface mantêm seu
contrato em processo. Prefira concessões estreitas por método e versões explícitas de serviço.

## Contexto de autenticação {#auth-context}

Toda chamada autenticada carrega um contexto de autenticação com:

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

É com base nisso que as políticas de `AuthConfig` fazem a correspondência. (`userId`, `roles`
e `permissions` são obrigatórios; `scopes` é opcional.)

## `@Auth(config)` — configurando um método {#authconfig--configuring-a-method}

`AuthConfig` (de `@omnitron-dev/titan/decorators`):

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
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
registrar no mecanismo de políticas:

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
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
Observe que **não há** `context.args` (use `context.method?.args`) e
**não há** hook de DI no contexto — capture por closure as dependências de que sua
política precisa. Dentro de qualquer método de serviço `@Public()`, leia os metadados verificados
de autenticação e requisição da invocação atual usando
`getCurrentInvocationContext()` de `@omnitron-dev/titan/netron`.

## Registro de auditoria, sessões, verificações de origem e autenticação WebSocket {#audit-sessions-origin-and-ws-auth}

Além do mecanismo de políticas, `@omnitron-dev/titan/netron/auth` e
`@omnitron-dev/titan/netron/transport/websocket` exportam blocos de construção de segurança
complementares:

| Exportação | Ponto de entrada | Função |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Registro estruturado de auditoria de autenticação/RPC com destinos em arquivo ou em memória |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Rastreamento de sessão no lado do servidor e verificações de revogação |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Verificação exata de `Origin` para requisições de navegador autenticadas por cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Aceitar cookies somente HTTP ou tokens `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Autenticar handshakes de upgrade e revalidar credenciais WS por invocação |

## Nível de classe vs. nível de método {#class-level-vs-method-level}

Ambos funcionam; o nível de método sobrescreve o nível de classe para aquele método:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

Use as flags `inherit` / `override` em `AuthConfig` para controlar
a semântica de combinação em casos granulares.

## Instale a autoridade HTTP antes de escutar {#install-http-authority-before-listening}

Configure a autenticação nativa e a segurança de cookies antes de iniciar o transporte
HTTP. Não acesse o pipeline de middleware privado de um transporte a partir de um hook
`afterStart`: o socket já pode estar aceitando requisições nesse ponto.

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

O servidor HTTP instala essas barreiras durante a vinculação do peer, antes de `listen`, tanto
para invocações simples quanto em lote. A configuração da segurança HTTP após a inicialização
do transporte é rejeitada. Isentar um login inicial do CSRF de envio duplo não
o isenta da barreira de Origin.

`httpSecurity.authenticateEndpoint` controla o endpoint integrado `/netron/authenticate`.
O padrão é `'enabled'` para clientes existentes. Aplicações com seu próprio
serviço nativo de login devem defini-lo como `'disabled'`: a rota integrada passa a
retornar 404 sem executar o provedor de credenciais nem retornar um contexto de autenticação.
Quando habilitado, ele aplica a política de Origin configurada mesmo quando nenhum cookie é enviado.
A lista de isenção de CSRF de RPC não isenta esse endpoint da validação de Origin.

O transporte HTTP do Node rejeita corpos de requisição declarados ou transmitidos acima de
`maxRequestSize` com HTTP 413 antes de invocar um serviço. A rejeição não deve escapar
do callback de requisição do Node nem encerrar o servidor. A desconexão de um cliente também cancela
um fluxo de resposta pendente, inclusive quando a resposta fica pronta após a
conexão já ter sido fechada.

O validador de tokens consegue consultar uma sessão opaca diretamente no banco de dados; um JWT
não é obrigatório. Desative o cache de tokens de autenticação caso a revogação de papéis ou sessões
precise surtir efeito já na próxima requisição sem um mecanismo explícito de invalidação
de cache. Transições de estado sensíveis devem reverificar a titularidade da sessão dentro
da mesma transação que altera a credencial.

`issueTokens` e `clearTokens` publicam cookies por meio do escopo nativo da requisição.
Nunca aceite metadados de emissão de tokens ou `authContext` de um cliente. O transporte HTTP
reconstitui a autoridade a partir da credencial verificada. Um serviço que usa
`withAuthRLSContext` pode ler o escopo atual do servidor por meio de
`getCurrentRLSAuthContext()`; invocações anônimas devem receber seu próprio escopo
vazio em vez de herdar um ator envolvente.

## Falha de verificação versus falha de serviço {#verification-failure-versus-service-failure}

Uma credencial rejeitada e um verificador de credenciais indisponível têm significados
diferentes. Retorne o resultado comum de credencial inválida para um token que o
verificador checou com sucesso e recusou. Lance `AuthenticationUnavailableError`
para uma falha de banco de dados, provedor de identidade ou infraestrutura de verificação equivalente.
O timeout de autenticação nativa usa o mesmo resultado de indisponibilidade.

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

Um verificador indisponível retorna HTTP 503 com código de erro estável
`authentication_unavailable`; ele não executa um manipulador anônimo nem limpa
cookies. Essa distinção é preservada em requisições únicas e em lotes sequenciais
e paralelos. Ela permite que um editor retenha seu rascunho durante uma interrupção sem
conceder autoridade a partir de uma identidade em cache no navegador. A resposta pública omite o
erro subjacente do banco de dados ou provedor.

## Semântica de falhas {#failure-semantics}

O caminho de aplicação de regras da Netron lança um `TitanError` simples carregando um
**código** de erro (não as subclasses `AuthError`/`PermissionError`):

| Falha                                 | Exceção lançada                              | Código / Status              |
| ------------------------------------- | -------------------------------------------- | ---------------------------- |
| Sem credenciais                       | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Token inválido                        | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Autenticado, mas política negada      | `TitanError`                                 | `FORBIDDEN` / 403            |

Faça a distinção pelo **código**, não pela classe — por exemplo,
`err.code === ErrorCode.UNAUTHORIZED` vs. `ErrorCode.FORBIDDEN` (ou o
status HTTP 401/403). As classes `AuthError` / `PermissionError` existem
no módulo de erros (ambas estendem `HttpError`, que estende
`TitanError`), mas a camada de autenticação não as instancia, portanto
`instanceof AuthError` não corresponderá a um erro de autenticação lançado.

## Antipadrões {#anti-patterns}

- **Verificações de autenticação no corpo dos métodos.** Anula o propósito do framework de políticas.
  Use `@Auth(...)`. Verificações inline duplicam a política e se distanciam
  do restante da base de código.
- **Um único superescopo (`'admin'`).** Um modelo de escopo plano entra em colapso
  conforme cresce. Prefira escopos hierárquicos (`orders:*`,
  `orders:read`, `orders:write`) para conceder o menor privilégio.
- **Autenticação como única verificação.** A autenticação diz *quem* pode chamar. Ela não
  diz *se a entrada é válida* nem *se o recurso está
  no estado correto*. Combine com `@Validate` e verificações de domínio.
