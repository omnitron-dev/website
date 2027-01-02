---
sidebar_position: 8
id: "pt-br/auth/token-issuance"
slug: "/pt-br/docs/auth/token-issuance"
title: "Emissão de tokens e transportes"
description: "Escolha como um token assinado chega a um cliente Netron e como o servidor o verifica nas requisições subsequentes."
locale: "pt-br"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Emissão de tokens e transportes {#token-issuance-transports}

Para onde os tokens vão após um login bem-sucedido é uma decisão de **transporte**, não
de serviço. O mesmo handler `signin` funciona quer os tokens trafeguem no
corpo da resposta para o cliente armazenar, quer em cookies `HttpOnly` que o cliente
nunca vê.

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

Para configurações de aplicação que usam `@omnitron-dev/titan-auth`, o pacote também
exporta `createOmniCookieTransport` e `createOmniCompositeCookieBearer`, cada um
retornando `{ transport, csrf, accessCookieName }` (falhando rapidamente se
`secure: false` estiver configurado em produção e aplicando automaticamente o
prefixo `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — no modo de produção
HTTPS exclusivo por host). Use `issueCookie` e `clearCookie` para cookies auxiliares
que não sejam de token, e `readRequestOrigin` para inspecionar a origem da requisição
recebida dentro dos handlers.

## Emissão {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Retorne os tokens no corpo conforme escrito acima, mesmo no modo de cookie. **O modo de
cookie os remove do corpo antes da serialização**; o modo bearer deixa o
corpo intacto. Escrever o handler uma única vez, para ambos, é o objetivo — um handler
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

O modo de cookie emite `Max-Age=0` para cada cookie registrado. O modo bearer é uma
operação nula (no-op) — o cliente limpa seu próprio armazenamento.

## Lendo um cookie de volta {#reading-a-cookie-back}

`readRequestCookie(name)` lê do **cabeçalho `Cookie` da requisição atual**
e retorna `null` quando o cabeçalho, ou esse cookie, está ausente. É a única
forma suportada para o código de serviço enxergar um valor que o cliente nunca colocou no corpo:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Essa ordem de fallback é deliberada. Um valor explícito no corpo vence para que o mesmo
handler atenda a um cliente bearer; o cookie responde por um cliente em modo de cookie
cujo corpo não carrega nada.

## Como o contexto é encontrado {#how-the-context-is-found}

Ambos os helpers usam `AsyncLocalStorage` para alcançar os metadados da requisição atual,
portanto um método `@Public` **não** precisa aceitar um argumento de contexto do framework.
O transporte HTTP abre esse escopo em torno de cada invocação de handler.

Fora desse escopo — um teste unitário chamando o helper diretamente, ou um middleware
que mantém seu próprio contexto — passe o contexto explicitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Chamar qualquer um deles sem um escopo ambiente e sem um contexto explícito **lança um erro**, nomeando
as duas saídas possíveis. Isso não falha silenciosamente sem fazer nada, o que para um logout
significaria uma sessão que o usuário acredita estar encerrada.

## Os transportes {#the-transports}

`Netron.tokenTransport` usa `BearerTokenTransport` por padrão.

| Transporte  | `usesCookies` | `extract` lê            | `issue` grava                        |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | cabeçalho `Authorization` | nada — o corpo carrega os tokens |
| `cookie`    | `true`        | o cabeçalho `Cookie`    | `Set-Cookie`, e remove os tokens do corpo |
| `composite` | `true` (quando qualquer membro usa cookies) | cookie ou bearer por requisição | seleciona **um** canal por requisição via `isBrowserRequest(req)`: requisições de navegador (`Origin` ou `Sec-Fetch-Site` presente, ou `req === undefined`) recebem apenas `Set-Cookie` de cookie com o corpo removido; clientes não-navegador (CLI, mobile, servidor-para-servidor) recebem apenas corpo bearer sem cookies |

`usesCookies` não é decorativo: **dois middlewares dependem dele** —
`createCsrfMiddleware` (verificação CSRF de envio duplo) e
`createOriginMiddleware` (verificação da lista de permissões de origem). Ambos ignoram a verificação quando é falso,
sob o raciocínio de que um cliente bearer não anexa nada automaticamente e, portanto,
não pode ser induzido a agir por uma página hostil. Um transporte que carrega cookies
sem declará-lo desativaria, portanto, ambas as proteções em silêncio.

`CompositeTokenTransport` serve para atender **navegadores por cookies e
clientes não-navegador (CLI, mobile, serviços) por bearer no mesmo endpoint** —
não para migrar uma página de navegador existente que usa bearer (requisições de navegador sempre seguem
o caminho de cookie e têm os tokens removidos do corpo da resposta). Ele reporta
`usesCookies: true` sempre que qualquer membro usa cookies, para que as proteções de CSRF e origem
permaneçam ativas.

## CSRF são duas partes, e ambas são opcionais {#csrf-is-two-pieces-and-both-are-optional}

O modo de cookie não ativa a proteção contra CSRF por si só. Duas coisas precisam ser
configuradas, e ambas vêm ausentes por padrão:

1. um gerenciador `csrf` em `CookieTokenTransport`, que faz `issue()` emitir um
   cookie CSRF (legível pelo JS do cliente, ao contrário dos cookies de autenticação) em todo
   login e renovação (refresh), e limpá-lo no logout;
2. `createCsrfMiddleware(...)` instalado no servidor, que impõe a
   verificação de envio duplo (double-submit) em RPCs protegidos.

| `csrf` do transporte | middleware | resultado |
| --- | --- | --- |
| definido | instalado | protegido |
| definido | ausente | um cookie CSRF que ninguém verifica |
| ausente | instalado | **toda requisição autenticada por cookie é rejeitada** — nenhum cookie é emitido para ser enviado, portanto a verificação sempre falha |
| ausente | ausente | **sem proteção contra CSRF**, e nada avisa sobre isso |

A terceira linha falha de forma explícita e imediata, o que é o bom caso. A quarta
é a que exige atenção: uma implantação em modo de cookie sem nenhuma das partes se comporta
perfeitamente até que alguém aponte uma página hostil para ela.

As próprias decisões do middleware adotam falha fechada (fail-closed), com dois detalhes de configuração
que você deve conectar explicitamente:

1. **Faça `accessCookieName` corresponder em produção (para ambos os middlewares CSRF e Origin):**
   tanto `createCsrfMiddleware` quanto `createOriginMiddleware` usam `'omni_access'`
   como padrão para `accessCookieName`, enquanto `createOmniCookieTransport()`
   e `createOmniCompositeCookieBearer()` prefixam o cookie como
   `'__Host-omni_access'` no modo de produção HTTPS exclusivo por host. Se
   `accessCookieName` não corresponder ao cookie que seu transporte realmente define,
   ambos os middlewares tratam cada requisição como sem cookie — **contornando silenciosamente
   tanto a imposição de CSRF quanto a de Origin**. Sempre desestruture
   `{ transport, csrf, accessCookieName }` da factory e repasse o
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
   `accessCookieName?: string` (padrão `'omni_access'`), e
   `alwaysEnforce?: boolean`; ele falha de forma fechada quando `Origin` está ausente em
   requisições de navegador autenticadas por cookie.
2. **Declare `exempt` explicitamente:** `exempt` tem padrão `[]` (nenhum método é
   isento por padrão). Liste explicitamente métodos não autenticados que emitem cookies (como
   login, renovação e logout) caso precisem aceitar requisições
   antes que um cookie CSRF exista.

Com o padrão `alwaysEnforce: false`, uma requisição cujo objeto `Request` esteja
ausente recebe um conjunto vazio de cabeçalhos (e, portanto, nenhum cookie de acesso correspondente),
de modo que segue o caminho de contorno sem cookie junto com chamadores bearer e anônimos;
defina `alwaysEnforce: true` para que um `Request` ausente falhe de forma fechada com `FORBIDDEN`
e registre `auth.csrf_violation` (com a origem e sem bytes do token). Quando um
cookie de acesso está presente (ou `alwaysEnforce: true`), a falha na verificação
lança `FORBIDDEN` e ignora apenas transportes bearer e métodos explicitamente listados em `exempt`.

## O que cada modo pressupõe do cliente {#what-each-mode-assumes-of-the-client}

O modo de cookie significa que o navegador guarda credenciais que o JavaScript não consegue ler — nenhum
token no `localStorage` para ser roubado, e nenhum token para o aplicativo anexar manualmente.
Em contrapartida, a requisição precisa de proteção contra CSRF, porque o navegador agora anexa
as credenciais por conta própria.

O modo bearer faz a troca inversa: o cliente é responsável pelo armazenamento e pelo
envio do cabeçalho, e nenhuma verificação de CSRF é necessária porque nada é anexado
automaticamente.
