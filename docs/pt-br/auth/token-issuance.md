---
sidebar_position: 8
id: "pt-br/auth/token-issuance"
slug: "/pt-br/docs/auth/token-issuance"
title: "Emissão de tokens e transportes"
description: "Escolha como um token assinado chega a um cliente Netron e como o servidor o verifica nas requisições seguintes."
locale: "pt-br"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Emissão de tokens e transportes {#token-issuance-transports}

O destino dos tokens após um login bem-sucedido é uma decisão de **transporte**,
não de serviço. O mesmo handler `signin` funciona independentemente de os tokens
trafegarem no corpo da resposta para o cliente armazenar ou em cookies `HttpOnly`
que o cliente nunca vê.

O código de serviço define *o que* emitir; o `ITokenTransport` configurado decide
*como* isso chega ao cliente.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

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
cookie os remove do corpo antes da serialização**; o modo bearer mantém o corpo
intacto. Escrever o handler uma única vez, para ambos os modos, é justamente o
objetivo — um handler que os omite não pode ser alternado para bearer, e um que
omite `issueTokens` não pode ser alternado para cookies.

`issueTokens` é idempotente: a última chamada em uma requisição prevalece.

## Limpeza {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

O modo cookie emite `Max-Age=0` para cada cookie registrado. O modo bearer não faz
nada — o cliente limpa seu próprio armazenamento.

## Lendo um cookie de volta {#reading-a-cookie-back}

`readRequestCookie(name)` lê do **cabeçalho `Cookie` da requisição atual** e
retorna `null` quando o cabeçalho, ou esse cookie, está ausente. É a única
maneira compatível para a lógica de serviço obter um dado não incluído pelo
cliente no corpo:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Essa ordem de fallback é intencional. Um valor explícito no corpo tem prioridade
para que o mesmo handler atenda a um cliente bearer; o cookie responde por um
cliente em modo cookie cujo corpo não traz nada.

## Como o contexto é encontrado {#how-the-context-is-found}

Ambos os helpers usam `AsyncLocalStorage` para acessar os metadados da requisição
atual, de modo que um método `@Public` **não** precisa aceitar um argumento de
contexto do framework. O transporte HTTP abre esse quadro em torno de cada
invocação de handler.

Fora de um quadro desse tipo — um teste unitário chamando o helper diretamente ou
um middleware mantendo seu próprio contexto — passe o contexto explicitamente:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Chamar qualquer um deles sem um quadro ambiente e sem contexto explícito **lança
uma exceção**, nomeando as duas saídas. Ele não deixa de fazer nada
silenciosamente, o que, para um sign-out, significaria uma sessão que o usuário
acredita estar encerrada.

## Os transportes {#the-transports}

`Netron.tokenTransport` tem como padrão `BearerTokenTransport`.

| Transporte  | `usesCookies` | `extract` lê              | `issue` escreve                        |
| ----------- | ------------- | ------------------------- | -------------------------------------- |
| `bearer`    | `false`       | cabeçalho `Authorization` | nada — o corpo transporta os tokens    |
| `cookie`    | `true`        | o cabeçalho `Cookie`      | `Set-Cookie`, e remove do corpo        |
| `composite` | se algum usar | ambos, em ordem           | delega                                 |

`usesCookies` não é decorativo: **dois middlewares dependem dele** — a verificação
de double-submit de CSRF e a verificação de origem. Ambos pulam a checagem quando
ele é falso, partindo do princípio de que um cliente bearer não anexa nada
automaticamente e, portanto, não pode ser levado a agir por uma página hostil.
Um transporte que carregue cookies sem declarar isso desativaria ambas as
proteções silenciosamente.

`composite` existe para migrações: aceita ambos enquanto os clientes migram e,
depois, descarta um. Ele reporta `usesCookies` como verdadeiro se qualquer membro
o fizer, de modo que a verificação de CSRF permaneça ativa durante toda a janela,
em vez de apenas para a metade que precisa dela.

## CSRF tem duas partes, e ambas são opcionais {#csrf-is-two-pieces-and-both-are-optional}

O modo cookie não ativa a proteção contra CSRF por conta própria. Duas coisas
precisam ser configuradas, e cada uma vem ausente por padrão:

1. um gerenciador `csrf` em `CookieTokenTransport`, que faz `issue()` emitir um
   cookie CSRF (legível pelo JS do cliente, diferentemente dos cookies de
   autenticação) a cada sign-in e refresh, e limpá-lo no sign-out;
2. `createCsrfMiddleware(...)` instalado no servidor, que impõe double-submit
   nas RPCs protegidas.

| `csrf` do transporte | middleware | resultado |
| --- | --- | --- |
| definido | instalado | protegido |
| definido | ausente | um cookie CSRF que ninguém verifica |
| ausente | instalado | **toda requisição autenticada por cookie é rejeitada** — nenhum cookie é emitido para ser enviado, então a verificação sempre falha |
| ausente | ausente | **nenhuma proteção contra CSRF**, e nada avisa sobre isso |

A terceira linha falha de forma explícita e imediata, o que é o bom cenário. A
quarta é a que exige atenção: uma implantação em modo cookie sem nenhuma das
duas partes funciona perfeitamente até alguém apontar uma página hostil para
ela.

As próprias decisões do middleware são todas fail-closed. Uma requisição cujo
objeto `Request` esteja ausente recebe um conjunto vazio de cabeçalhos em vez de
um bypass; uma falha de verificação lança `FORBIDDEN` e registra
`auth.csrf_violation` com a origem, mas sem bytes do token. Ele só pula a
verificação onde o CSRF não pode se aplicar: transportes bearer, a lista de
isenção (sign-in, refresh, sign-out — as chamadas que ainda não têm cookie) e
requisições que chegam sem nenhum cookie de acesso, que são bearer ou anônimas.

## O que cada modo assume do cliente {#what-each-mode-assumes-of-the-client}

O modo cookie significa que o navegador guarda credenciais que o JavaScript não
consegue ler — nenhum token no `localStorage` para ser roubado e nenhum token
para a aplicação anexar manualmente. Em troca, a requisição precisa de proteção
contra CSRF, porque o navegador agora anexa as credenciais por conta própria.

O modo bearer é a troca inversa: o cliente é responsável pelo armazenamento e pelo
envio do cabeçalho, e nenhuma verificação de CSRF é necessária porque nada é
anexado automaticamente.
