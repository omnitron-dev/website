---
sidebar_position: 8
id: "pt-br/auth/token-issuance"
slug: "/pt-br/docs/auth/token-issuance"
title: "Emissão de tokens e transportes"
description: "Escolha como um token assinado chega a um cliente Netron e como o servidor o verifica em requisições subsequentes."
locale: "pt-br"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Emissão de tokens e transportes {#token-issuance-transports}

O destino dos tokens após um login bem-sucedido é uma decisão de **transporte**, não
de serviço. O mesmo handler `signin` funciona independentemente de os tokens trafegarem no
corpo da resposta para o cliente armazenar, ou em cookies `HttpOnly` que o cliente
nunca vê.

O código de serviço diz *o que* emitir; o `ITokenTransport` configurado decide
*como* isso chega ao cliente.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

Para configurações de aplicação que usam `@omnitron-dev/titan-auth`, o pacote também
exporta `createOmniCookieTransport` e `createOmniCompositeCookieBearer`, cada um
retornando `{ transport, csrf, accessCookieName }` (falhando imediatamente se
`secure: false` estiver configurado em produção e aplicando automaticamente o
prefixo `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — no modo de produção
HTTPS restrito ao host). Use `issueCookie` e `clearCookie` para cookies auxiliares
que não são tokens, e `readRequestOrigin` para inspecionar a origem da requisição recebida
dentro dos handlers.

## Emissão {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Retorne os tokens no corpo conforme escrito acima, mesmo no modo cookie. **O modo
cookie os remove do corpo antes da serialização**; o modo bearer mantém o
corpo intacto. Escrever o handler uma única vez para ambos os modos é o objetivo — um handler
que os omite não pode ser alternado para bearer, e um que omite `issueTokens`
não pode ser alternado para cookies.

`issueTokens` é idempotente: a última chamada em uma requisição prevalece.

## Limpeza {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

O modo cookie emite `Max-Age=0` para cada cookie registrado. O modo bearer não
realiza nenhuma operação — o cliente limpa seu próprio armazenamento.

## Lendo um cookie de volta {#reading-a-cookie-back}

`readRequestCookie(name)` lê do **cabeçalho `Cookie` da requisição atual**
e retorna `null` quando o cabeçalho, ou esse cookie, está ausente. É a única
forma suportada para o código de serviço acessar um valor que o cliente nunca colocou no corpo:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Essa ordem de fallback é intencional. Um valor explícito no corpo tem prioridade para que o mesmo
handler atenda a um cliente bearer; o cookie responde por um cliente em modo cookie
cujo corpo não transporta nada.

## Como o contexto é encontrado {#how-the-context-is-found}

Ambos os helpers usam `AsyncLocalStorage` para acessar os metadados da requisição atual,
portanto um método `@Public` **não** precisa aceitar um argumento de contexto do framework.
O transporte HTTP abre esse escopo em torno de cada invocação de handler.

Fora desse escopo — como em um teste unitário chamando o helper diretamente, ou um middleware
mantendo seu próprio contexto — passe o contexto explicitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Chamar qualquer um dos dois sem um escopo ambiente e sem um contexto explícito **lança uma exceção**,
indicando as duas soluções possíveis. Ele não deixa de fazer nada silenciosamente, o que, no caso
de um logout, resultaria em uma sessão que o usuário acredita estar encerrada.

## Os transportes {#the-transports}

`Netron.tokenTransport` usa `BearerTokenTransport` por padrão.

| Transporte  | `usesCookies` | `extract` lê            | `issue` escreve                      |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | cabeçalho `Authorization` | nada — o corpo transporta os tokens |
| `cookie`    | `true`        | o cabeçalho `Cookie`    | `Set-Cookie`, e remove do corpo      |
| `composite` | `true` (quando qualquer membro usa cookies) | cookie ou bearer por requisição | seleciona **um** canal por requisição via `isBrowserRequest(req)`: requisições de navegador (`Origin` ou `Sec-Fetch-Site` presente, ou `req === undefined`) recebem apenas `Set-Cookie` com o corpo removido; clientes que não são navegadores (CLI, mobile, servidor para servidor) recebem apenas o corpo bearer sem cookies |

`usesCookies` não é apenas decorativo: **dois middlewares dependem dele** —
`createCsrfMiddleware` (verificação CSRF double-submit) e
`createOriginMiddleware` (verificação da lista de origens permitidas). Ambos são ignorados quando o valor é falso,
com base no princípio de que um cliente bearer não anexa nada automaticamente e, portanto,
não pode ser induzido a agir por uma página hostil. Um transporte que transporta cookies
sem declarar isso desativaria silenciosamente ambas as proteções.

`CompositeTokenTransport` serve para atender **navegadores via cookies e
clientes que não são navegadores (CLI, mobile, serviços) via bearer no mesmo endpoint** —
não para migrar uma página de navegador existente baseada em bearer (requisições de navegador sempre
seguem o fluxo de cookies e têm os tokens removidos do corpo da resposta). Ele reporta
`usesCookies: true` sempre que qualquer membro usa cookies, mantendo ativas as proteções de CSRF e de origem.

## CSRF tem duas partes, e ambas são opcionais {#csrf-is-two-pieces-and-both-are-optional}

O modo cookie não ativa a proteção contra CSRF por si só. Duas coisas precisam ser
configuradas, e ambas vêm desativadas por padrão:

1. um gerenciador `csrf` em `CookieTokenTransport`, que faz `issue()` emitir um
   cookie CSRF (legível pelo JS do cliente, ao contrário dos cookies de autenticação) em cada
   login e atualização de token, e limpá-lo no logout;
2. `createCsrfMiddleware(...)` instalado no servidor, que impõe a validação
   double-submit nos RPCs protegidos.

| `csrf` do transporte | middleware | resultado |
| --- | --- | --- |
| configurado | instalado | protegido |
| configurado | ausente | um cookie CSRF que ninguém verifica |
| ausente | instalado | **toda requisição autenticada por cookie é rejeitada** — nenhum cookie é emitido para ser enviado, então a verificação sempre falha |
| ausente | ausente | **sem proteção CSRF**, e nada avisa sobre isso |

A terceira linha falha de forma explícita e imediata, o que é o melhor cenário. A quarta
é a que exige atenção: uma implantação em modo cookie sem nenhuma das duas partes funciona
perfeitamente até que alguém direcione uma página hostil contra ela.

As decisões do próprio middleware são fail-closed (bloqueiam por padrão em caso de falha), com dois detalhes de configuração
que você deve conectar explicitamente:

1. **Corresponda `accessCookieName` em produção (tanto para o middleware de CSRF quanto para o de Origin):**
   tanto `createCsrfMiddleware` quanto `createOriginMiddleware` usam `'omni_access'`
   como valor padrão para `accessCookieName`, enquanto `createOmniCookieTransport()`
   e `createOmniCompositeCookieBearer()` adicionam o prefixo `'__Host-omni_access'`
   no modo de produção HTTPS restrito ao host. Se `accessCookieName` não corresponder
   ao cookie que seu transporte realmente define, ambos os middlewares tratarão todas as requisições
   como sem cookie — **ignorando silenciosamente tanto a verificação de CSRF quanto a de Origin**.
   Sempre desestruture `{ transport, csrf, accessCookieName }` da factory e repasse o
   mesmo `accessCookieName` para ambos os middlewares:

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` aceita `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (padrão `'omni_access'`) e
   `alwaysEnforce?: boolean`; ele falha de forma fechada (fail-closed) quando `Origin` está ausente em
   requisições de navegador autenticadas por cookie.
2. **Declare `exempt` explicitamente:** `exempt` tem `[]` como padrão (nenhum método é
   isento por padrão). Liste explicitamente os métodos não autenticados que emitem cookies (como
   login, atualização de token e logout) caso precisem aceitar requisições
   antes da existência de um cookie CSRF.

Uma requisição cujo objeto `Request` esteja ausente recebe um conjunto de cabeçalhos vazio em vez
de um contorno de segurança; a falha na verificação lança `FORBIDDEN` e registra
`auth.csrf_violation` com a origem e sem nenhum byte de token. Ele ignora apenas transportes
bearer, métodos explicitamente listados em `exempt` e requisições que chegam sem um cookie de acesso
correspondente (chamadores bearer ou anônimos).

## O que cada modo assume sobre o cliente {#what-each-mode-assumes-of-the-client}

O modo cookie significa que o navegador armazena credenciais que o JavaScript não consegue ler — nenhum
token em `localStorage` para ser roubado e nenhum token para a aplicação anexar manualmente.
Em contrapartida, a requisição precisa de proteção CSRF, porque agora o navegador anexa
as credenciais por conta própria.

O modo bearer é a troca inversa: o cliente é responsável pelo armazenamento e pelo
envio do cabeçalho, e nenhuma verificação CSRF é necessária porque nada é anexado
automaticamente.
