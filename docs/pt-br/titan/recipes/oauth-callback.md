---
sidebar_position: 8
id: "pt-br/titan/recipes/oauth-callback"
slug: "/pt-br/docs/titan/recipes/oauth-callback"
title: "Callback OAuth"
description: "Fronteiras de estado OAuth e sessão sob responsabilidade da aplicação em torno das primitivas de autenticação do Titan."
locale: "pt-br"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# Callback OAuth {#oauth-callback}

O Titan fornece verificação de JWT, tokens de recursos assinados, limitação de taxa
e blocos fundamentais de armazenamento. Ele não implementa um cliente OAuth completo
nem um armazenamento de estado OAuth de uso único. Esta página descreve as fronteiras
da aplicação necessárias em torno dessas primitivas; importar os módulos por si só
não estabelece um fluxo de login funcional ou protegido contra replay.

## Formato {#shape}

- Gere um estado aleatório e um verificador PKCE; envie apenas o challenge na solicitação de autorização.
- Vincule o estado ao navegador/sessão iniciador e consuma-o atomicamente com uma verificação de expiração.
- Troque o código no provedor configurado; valide o token de identidade em relação às chaves e claims desse provedor.
- Crie a sessão local por meio da autoridade de sessão e da política de cookies escolhida pela aplicação.

O `titan-cache` não possui uma API atômica de comparação e consumo. Chamadas
separadas de `get` e `delete` podem gerar condições de corrida e não vinculam a
solicitação a um navegador. Um token de recurso assinado possui uma expiração e
um ID exclusivo, mas não tem um armazenamento integrado de consumo único.

## Arquitetura {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Configuração {#setup}

Configure um verificador de JWT para o algoritmo real, a URL do JWKS, o emissor
e a audiência do provedor. Um segredo simétrico de sessão local não é a chave de
verificação do provedor externo. Não reutilize uma única configuração de verificador
para emissores ou audiências não relacionados.

A aplicação também fornece um armazenamento de estado autoritativo com consumo
atômico, rotas/cookies HTTP, configuração do provedor, troca de tokens e criação
de sessão local. Persista o estado em armazenamento compartilhado quando os callbacks
puderem chegar a outra réplica. Um cache LRU pode descartar o estado e não oferece
garantia de consumo entre réplicas.

Aplique os limites de taxa aos handlers HTTP/RPC reais. Registrar o
`TitanRateLimitModule` por si só não protege um endpoint não instrumentado.

## Implementação {#implementation}

A geração de PKCE é código da aplicação usando as primitivas de criptografia do Node:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

O seguinte é um **contrato de responsabilidade da aplicação**, não uma exportação do Titan:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Implemente e teste essa operação atômica no banco de dados ou script Redis escolhido.
O callback rejeita um resultado ausente antes da troca de tokens. Nem `get` seguido
de `delete` nem `createSignedToken` implementam esse contrato.

Após a troca, verifique o token de identidade do provedor e as claims específicas da
aplicação antes de emitir uma sessão local. `JWTService.createSignedToken` assina um
payload de recurso (`resourceId`, `resourcePath`, `operation`, `transform` opcional);
ele não é uma API geral de emissão de login/sessão. Se uma aplicação optar por um link
de bootstrap, ela deve adicionalmente armazenar e consumir atomicamente essa concessão
de uso único. Uma expiração curta por si só não impede a reutilização.

## Notas de integração entre módulos {#cross-module-wiring-notes}

| Aspecto | Fronteira |
| --- | --- |
| Estado e PKCE | Geração pela aplicação, vinculação ao navegador, expiração compartilhada e consumo atômico |
| JWT do provedor | `JWTService.verify` com chaves/emissor/audiência específicos do provedor; o comportamento completo de cliente OAuth continua sendo código da aplicação |
| Cache de estado | O TTL do cache e `get`/`delete` não garantem uso único |
| Token de recurso assinado | Assinatura e expiração, não criação de sessão ou prevenção contra replay |
| Limitação de taxa | Aplique aos handlers reais de início e callback |
| Sessão | A autoridade da aplicação valida a identidade e cria/revoga sua sessão |
| Tokens de atualização | Mantenha no armazenamento protegido do lado do servidor da aplicação |

## Lista de verificação para produção {#production-checklist}

- Teste callbacks concorrentes: apenas um pode consumir o mesmo estado vinculado ao navegador.
- Rejeite estado expirado e um callback proveniente de um navegador/sessão iniciador diferente.
- Verifique o token de identidade do provedor escolhido antes de criar a sessão local.
- Mantenha a URI de redirecionamento e os endpoints do provedor em configuração confiável da aplicação.
- Verifique o roteamento de callbacks e o armazenamento de estado entre réplicas e reinicializações.
- Se usar concessões de bootstrap, teste o consumo atômico e a rejeição de replay separadamente da verificação de assinatura.

## Veja também {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + URLs assinadas
- [`titan-cache`](../modules/cache.mdx) — armazenamento de estado
- [`titan-ratelimit`](../modules/ratelimit.mdx) — proteja ambos os endpoints
- [Pilha de serviços da API](./api-service.md) — o que é executado após a autenticação do usuário
