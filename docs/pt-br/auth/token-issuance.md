---
sidebar_position: 8
id: "pt-br/auth/token-issuance"
slug: "/pt-br/docs/auth/token-issuance"
title: "Emissão de tokens e transportes"
description: "Escolha como um token assinado chega a um cliente Netron e como o servidor o verifica nas requisições seguintes."
locale: "pt-br"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Emissão de tokens e transportes {#token-issuance-transports}

Para onde os tokens vão após um login bem-sucedido é uma decisão de
**transporte**, não de serviço. O mesmo handler `signin` funciona quer os
tokens trafeguem no corpo da resposta para o cliente armazenar, quer em cookies
`HttpOnly` que o cliente nunca vê.

O código do serviço diz *o que* emitir; o `ITokenTransport` configurado decide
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

Para configurações de aplicação que usam `@omnitron-dev/titan-auth`, o pacote
também exporta `createOmniCookieTransport` e `createOmniCompositeCookieBearer`
(que falham imediatamente se `secure: false` estiver configurado em produção e
aplicam automaticamente o prefixo `__Host-` — `__Host-omni_access` /
`__Host-omni_refresh` — no modo de produção HTTPS exclusivo do host). Use
`issueCookie` e `clearCookie` para cookies auxiliares que não sejam de token, e
`readRequestOrigin` para inspecionar a origem da requisição recebida dentro
dos handlers.

## Emissão {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Retorne os tokens no corpo conforme escrito acima, mesmo no modo cookie. **O
modo cookie os remove do corpo antes da serialização**; o modo bearer mantém o
corpo intacto. Escrever o handler uma única vez, para ambos os modos, é
justamente o objetivo — um handler que os omite não pode ser alternado para
bearer, e um que omite `issueTokens` não pode ser alternado para cookies.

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
faz nada (no-op) — o cliente limpa seu próprio armazenamento.

## Lendo um cookie de volta {#reading-a-cookie-back}

`readRequestCookie(name)` lê a partir do **cabeçalho `Cookie` da requisição
atual** e retorna `null` quando o cabeçalho, ou esse cookie, está ausente. É a
única forma suportada para o código do serviço consultar um dado que não foi
incluído no corpo pelo cliente:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Essa ordem de fallback é proposital. Um valor explícito no corpo prevalece para
que o mesmo handler atenda a um cliente bearer; o cookie responde por um
cliente em modo cookie cujo corpo não traz nada.

## Como o contexto é encontrado {#how-the-context-is-found}

Ambos os helpers usam `AsyncLocalStorage` para acessar os metadados da
requisição atual, de modo que um método `@Public` **não** precisa aceitar um
argumento de contexto do framework. O transporte HTTP abre esse escopo ao
redor de cada invocação de handler.

Fora desse escopo — como em um teste unitário chamando o helper diretamente, ou
em um middleware mantendo seu próprio contexto — passe o contexto
explicitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Chamar qualquer um deles sem um escopo ambiente e sem um contexto explícito
**lança um erro**, indicando as duas alternativas. Ele não deixa de agir
silenciosamente, o que, no caso de um encerramento de sessão, significaria uma
sessão que o usuário acredita estar fechada.

## Os transportes {#the-transports}

`Netron.tokenTransport` usa `BearerTokenTransport` por padrão.

| Transporte  | `usesCookies` | `extract` lê            | `issue` grava                        |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | Cabeçalho `Authorization` | nada — o corpo transporta os tokens |
| `cookie`    | `true`        | o cabeçalho `Cookie`    | `Set-Cookie`, e remove os tokens do corpo |
| `composite` | `true` (quando qualquer membro usa cookies) | cookie ou bearer por requisição | seleciona **um** canal por requisição via `isBrowserRequest(req)`: requisições de navegador (`Origin` ou `Sec-Fetch-Site` presente, ou `req === undefined`) recebem apenas `Set-Cookie` de cookie com os tokens removidos do corpo; clientes que não são navegadores (CLI, mobile, servidor-para-servidor) recebem apenas o corpo bearer sem cookies |

`usesCookies` não é enfeite: **dois middlewares dependem disso** —
`createCsrfMiddleware` (verificação de double-submit de CSRF) e
`createOriginMiddleware` (verificação de lista de origens permitidas). Ambos
ignoram a verificação quando o valor é falso, partindo do princípio de que um
cliente bearer não anexa nada automaticamente e, portanto, não pode ser
induzido a agir por uma página hostil. Um transporte que trafega cookies sem
declarar isso desativaria ambas as proteções silenciosamente.

`CompositeTokenTransport` serve para atender **navegadores via cookies e
clientes não-navegadores (CLI, mobile, serviços) via bearer no mesmo endpoint**
— não para migrar uma página de navegador que já usa bearer (requisições de
navegador sempre seguem o ramo de cookie e têm os tokens removidos do corpo da
resposta). Ele reporta `usesCookies: true` sempre que qualquer membro usa
cookies, mantendo ativas as proteções de CSRF e de origem.

## CSRF são duas partes, e ambas são opcionais {#csrf-is-two-pieces-and-both-are-optional}

O modo cookie não ativa a proteção contra CSRF por si só. Duas coisas precisam
ser configuradas, e cada uma vem desabilitada por padrão:

1. um gerenciador `csrf` em `CookieTokenTransport`, que faz `issue()` emitir um
   cookie CSRF (legível pelo JS do cliente, diferentemente dos cookies de
   autenticação) em cada login e atualização de token, e limpá-lo ao encerrar a
   sessão;
2. `createCsrfMiddleware(...)` instalado no servidor, que exige double-submit
   nos RPCs protegidos.

| `csrf` do transporte | middleware | resultado |
| --- | --- | --- |
| configurado | instalado | protegido |
| configurado | ausente | um cookie CSRF que ninguém verifica |
| ausente | instalado | **toda requisição autenticada por cookie é rejeitada** — nenhum cookie é emitido para ser enviado, então a verificação sempre falha |
| ausente | ausente | **sem proteção contra CSRF**, e nada avisa sobre isso |

A terceira linha falha de forma explícita e imediata, o que é o bom cenário. A
quarta é a que exige atenção: uma implantação em modo cookie sem nenhuma das
partes se comporta perfeitamente até que alguém aponte uma página hostil para
ela.

As próprias decisões do middleware são fail-closed (falha fechada), com dois
detalhes de configuração que você deve conectar explicitamente:

1. **Corresponda `accessCookieName` em produção:** `createCsrfMiddleware` define
   `accessCookieName` como `'omni_access'` por padrão, ao passo que
   `createOmniCookieTransport()` adiciona o prefixo `'__Host-omni_access'` ao
   cookie no modo de produção HTTPS exclusivo do host. Se `accessCookieName`
   não corresponder ao cookie que seu transporte realmente define,
   `hasAccessCookie` é avaliado como `false` e o middleware trata toda
   requisição como sem cookie — **ignorando silenciosamente o CSRF em toda
   requisição**. Sempre passe o nome exato do cookie de acesso do transporte
   para `createCsrfMiddleware({ accessCookieName, ... })`.
2. **Declare `exempt` explicitamente:** `exempt` tem padrão `[]` (nenhum
   método é isento por padrão). Liste explicitamente os métodos não
   autenticados que emitem cookies (como login, atualização de token e
   encerramento de sessão) se eles precisarem aceitar requisições antes que
   exista um cookie CSRF.

Uma requisição cujo objeto `Request` esteja ausente recebe um conjunto vazio de
cabeçalhos em vez de um contorno na verificação; a falha na verificação lança
`FORBIDDEN` e registra `auth.csrf_violation` com a origem e sem nenhum byte de
token. Ela ignora apenas transportes bearer, métodos explicitamente listados
em `exempt` e requisições que chegam sem um cookie de acesso correspondente
(chamadores bearer ou anônimos).

## O que cada modo assume sobre o cliente {#what-each-mode-assumes-of-the-client}

O modo cookie significa que o navegador guarda credenciais que o JavaScript não
consegue ler — nenhum token em `localStorage` para roubar, e nenhum token para
a aplicação anexar manualmente. Em contrapartida, a requisição precisa de
proteção contra CSRF, porque o navegador passa a anexar as credenciais por
conta própria.

O modo bearer é a troca inversa: o cliente é responsável pelo armazenamento e
pelo envio do cabeçalho, e nenhuma verificação de CSRF é necessária porque nada
é anexado automaticamente.
