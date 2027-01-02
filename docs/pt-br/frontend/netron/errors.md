---
sidebar_position: 9
id: "pt-br/frontend/netron/errors"
slug: "/pt-br/docs/frontend/netron/errors"
title: "Tratamento de erros"
description: "Erros tipados pela rede, classificação de novas tentativas e padrões de recuperação."
locale: "pt-br"
canonicalId: "frontend/netron/errors"
canonicalSha256: "7906363a7db07ca6"
---

# Tratamento de erros {#error-handling}

Os formatos de erro remotos diferem entre o `HttpClient` padrão do navegador e os transportes binários/peer:

- **O `HttpClient` padrão** (`createClient({ transport: 'http' })`, `NetronReactClient({ transport: 'http' })`, `MultiBackendClient` HTTP) lança um `Error` simples que corresponde à interface `HttpRefusalError` (`{ status?, code?, details?, retryAfterMs? }`, exportada apenas como **tipo**, não como uma classe em tempo de execução) para rejeições do servidor, com `code` como string (a string de status HTTP, como `'404'`, ou `details.errorCode` de negócio). Timeouts e falhas de fetch lançam um `Error` simples com `code: 'TIMEOUT'` ou `code: 'NETWORK_ERROR'`.
- **O `WebSocketClient` binário** e os transportes de nível mais baixo **`HttpRemotePeer` / `HttpConnection`** reconstroem instâncias de `TitanError` (carregando `ErrorCode` numérico) e lançam `NetworkError` / `TimeoutError`.

Faça a ramificação pelo status HTTP (`errorStatus(e)` de `@omnitron-dev/netron-browser/middleware`) ou verifique `code` em vez de assumir `instanceof TitanError` em clientes HTTP.

## TitanError e `errorStatus` {#titanerror}

`TitanError` e `ErrorCode` vêm do subcaminho `/errors`, e não
da raiz do pacote. A raiz exporta os erros da camada de transporte
(`NetronError`, `ConnectionError`, `TimeoutError`, …) usados por
`WebSocketClient` e `HttpRemotePeer`, enquanto `/errors` contém
`TitanError`, `ErrorCode`, a factory `Errors` e `toTitanError`.

O uso de `errorStatus(e)` funciona de maneira idêntica tanto no `HttpClient`
(`HttpRefusalError`) quanto no `WebSocketClient` / `HttpRemotePeer` (`TitanError`):

```typescript
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';
import type { HttpRefusalError } from '@omnitron-dev/netron-browser/client';

try {
  await users.findById('missing');
} catch (e) {
  const details = (e as HttpRefusalError)?.details as { errors?: unknown[] } | undefined;

  switch (errorStatus(e)) {
    case ErrorCode.NOT_FOUND:           return null;
    case ErrorCode.UNAUTHORIZED:        return reauth();
    case ErrorCode.FORBIDDEN:           return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS:   return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:    return showFieldErrors(details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:     return showTimeout();
    default:                            throw e;
  }
}
```

O enum completo `ErrorCode` espelha os códigos de status HTTP — consulte
[Titan / Catálogo de erros](../../titan/modules/errors-catalog.mdx)
para obter a referência completa.

## Contrato de erros HTTP {#http-error-contract}

Os clientes HTTP de Node e navegador compartilham o decodificador em `netron-protocol`
(`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Os caminhos de peer,
conexão e hint por requisição preservam códigos numéricos, strings de código decimal
e códigos simbólicos compartilhados, como `FORBIDDEN`. Símbolos específicos da aplicação permanecem
em `details.errorCode`; sua categoria numérica vem do status HTTP.
`TitanError.responseStatus` registra o status de transporte HTTP real separadamente
do `httpStatus` mapeado (ele é omitido dos envelopes RPC pela rede para que um
código de rate limit dentro de um payload HTTP 503 não possa se passar por uma recusa
429 pré-execução). Em respostas HTTP `429` e `503`, `decodeHttpError` analisa
`Retry-After` via `parseRetryAfterMs` e mescla a janela mais longa em
`details.retryAfter`; `retryDelayFloorMs(error)` calcula o piso combinado em milissegundos
(retornando `Infinity` em valores malformados ou negativos para que os chamadores de retry nunca
agendem um temporizador imediato), e `TitanError.getRetryStrategy()` recusa atrasos
acima de `2_147_483_647` ms. O `HttpClient` também exporta a interface TypeScript `HttpRefusalError` (de
`@omnitron-dev/netron-browser` e `/client`), representando rejeições de `Error` simples,
incluindo recusas HTTP `429`/`503` não correlacionadas do gateway
(`{ success: false, error }` sem `id`/`data`/`result`) com `retryAfterMs` opcional,
enquanto rejeita estritamente envelopes RPC mistos com
`InvalidResponseError`.
Códigos malformados recaem em uma categoria de falha, nunca em `NaN` ou em um status de sucesso.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` e `X-Span-Id` permanecem disponíveis no
erro para diagnóstico, incluindo em falhas de autenticação e rate limit.

Uma recusa de permissão continua sendo 403; uma indisponibilidade da autoridade continua sendo 503. Essa distinção
controla tanto a mensagem exibida ao operador quanto a decisão que um agente pode tomar.
Não repita uma mutação negada nem interprete um timeout como prova de cancelamento.
O prazo da requisição inclui a leitura do corpo, não apenas o recebimento dos cabeçalhos;
uma requisição expirada não cancela outra requisição na mesma conexão.

## Erros na camada de transporte {#transport-level-errors}

Erros que não vêm do sistema `TitanError` do servidor:

| Classe | Quando | Recuperável? |
| ------ | ------ | :----------: |
| `NetworkError` | Falha de DNS, conexão recusada, navegador offline | ✓ (frequentemente) |
| `TimeoutError` | A requisição excedeu `timeout` | ⚠ (às vezes) |
| `ConnectionError` | Falha no upgrade de WS; certificado HTTP inválido | ✗ |
| `TransportError` | Falha genérica na camada de transporte | ⚠ |

Eles são exportados da raiz do pacote junto com as outras
classes de erro do Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> **Não** existe uma classe `CircuitOpenError`. Quando o circuit breaker
> da interface HTTP fluente está aberto, ele lança um `TitanError`
> com `code: ErrorCode.SERVICE_UNAVAILABLE` (mensagem
> `"Circuit breaker is open"`) — verifique o código, não uma classe.

```typescript
import { NetworkError, TimeoutError } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

try {
  await users.findById(id);
} catch (e) {
  const code = (e as { code?: unknown })?.code;
  if (e instanceof NetworkError || code === 'NETWORK_ERROR') {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError || code === 'TIMEOUT') {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface) or 503 outage:
  if (errorStatus(e) === ErrorCode.SERVICE_UNAVAILABLE) {
    return showServiceUnavailable();
  }
  throw e;
}
```

## Erros em `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Os erros chegam em `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (errorStatus(error) === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Para mutações:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    const fieldErrors = (error as HttpRefusalError)?.details?.errors as
      | Array<{ path: string; message: string }>
      | undefined;
    if (errorStatus(error) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
      for (const fieldErr of fieldErrors) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Erros de validação no servidor {#server-side-validation-errors}

Quando um serviço envolvido por `ValidationMiddleware` rejeita com `ValidationError`
(`422`), o erro traz detalhes por campo em `details.errors` (observe que
a validação de entrada integrada `@Contract` do Netron sem `ValidationMiddleware`
retorna `400 INVALID_ARGUMENT` com uma mensagem mínima — consulte
[Titan / Validação](../../titan/validation/overview.md)):

```typescript
{
  code: ErrorCode.VALIDATION_ERROR,
  message: 'Validation failed',
  details: {
    errors: [
      { path: 'email',    message: 'Invalid email format',  expected: 'email', received: 'foo' },
      { path: 'password', message: 'Must be ≥ 8 characters' },
    ],
  },
}
```

Mapeie-os para os campos do formulário:

```tsx
catch (e) {
  const fieldErrors = (e as HttpRefusalError)?.details?.errors as
    | Array<{ path: string; message: string }>
    | undefined;
  if (errorStatus(e) === ErrorCode.VALIDATION_ERROR && fieldErrors) {
    for (const err of fieldErrors) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

O erro aparece abaixo do `<Field>` correspondente exatamente como
erros do lado do cliente — sem caminho de UI especial.

## Classificação de novas tentativas {#retry-classification}

O recurso de nova tentativa (retry) da interface HTTP fluente (`RetryOptions`, via
`.retry({ ... })`) traz um `shouldRetry` padrão que classifica as
falhas conforme a requisição comprovadamente nunca tenha chegado ao
servidor versus uma falha *ambígua* na qual ela pode ter sido
processada. Falhas ambíguas são repetidas **apenas quando você marca
a chamada com `idempotent: true`**, para que uma mutação nunca seja
reexecutada silenciosamente:

| Falha | Repetida por padrão? | Por quê |
| ----- | :------------------: | ------- |
| Conexão recusada / DNS / inacessível | ✓ | A requisição comprovadamente nunca chegou ao servidor |
| `429 TOO_MANY_REQUESTS` | apenas se `idempotent` | Um handler ou hook pós-invocação pode retornar `429` após confirmar uma gravação; respeita `Retry-After` (`retryDelayFloorMs`) |
| Conexão redefinida / timeout | apenas se `idempotent` | Ambígua — pode ter sido processada |
| `5xx` (servidor) / `408` | apenas se `idempotent` | Ambígua |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | apenas se `idempotent` | Ambígua |
| Outros `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Erro determinístico do cliente — não vai mudar |
| `TypeError` / `ReferenceError` | ✗ | Bug de programação |
| `401 UNAUTHORIZED` | especial | Um middleware de erro de autenticação atualiza o token e reinvoca uma vez (separado do retry) |

O `responseStatus` de transporte (quando presente) tem precedência sobre códigos de erro
decodificados ao classificar novas tentativas, e qualquer atraso de `Retry-After` que exceda `maxDelay`
ou `2_147_483_647` ms é rejeitado imediatamente em vez de esperar indefinidamente.

Um `shouldRetry` personalizado substitui o controle padrão por completo — você assume a
decisão (assinatura `(error, attempt) => boolean | Promise<boolean>`):

```typescript
const users = await peer.queryFluentInterface<UserService>('users@1.0.0');

await users
  .retry({
    attempts: 3,
    shouldRetry: (error, attempt) => {
      // Cap retries on timeout (it may have succeeded server-side):
      if (error instanceof TimeoutError && attempt >= 2) return false;
      // Retry network failures and 5xx:
      return error instanceof NetworkError ||
             (error instanceof TitanError && error.code >= 500);
    },
  })
  .findById(id);
```

## Integração com circuit breaker {#circuit-breaker-integration}

O circuit breaker **não** é um middleware — ele vive em um
`RetryManager` (a interface HTTP fluente) configurado com
`CircuitBreakerOptions`:

```typescript
import { RetryManager } from '@omnitron-dev/netron-browser';

const retryManager = new RetryManager({
  circuitBreaker: {
    threshold:    5,         // open after 5 failures…
    windowTime:   10_000,    // …within a 10s window
    cooldownTime: 30_000,    // try half-open after 30s
  },
});

peer.setRetryManager(retryManager);

const users = await peer.queryFluentInterface<UserService>('users@1.0.0');
await users.retry({ attempts: 3 }).findById(id);
```

O disjuntor é verificado **antes de `execute()` começar** (novas tentativas em voo
verificam `circuitRevision` para detectar se outra chamada desarmou
o disjuntor): enquanto ele está aberto, as chamadas falham rapidamente — o
`RetryManager` lança um `TitanError` com
`code: ErrorCode.SERVICE_UNAVAILABLE` (mensagem `"Circuit breaker
is open"`) sem tentar a requisição. Após `cooldownTime`,
o disjuntor entra em `half-open` e fecha após
`successThreshold` sucessos consecutivos de sondagem (padrão `3`).
Não existe uma classe `CircuitOpenError` — faça a verificação pelo código.

## Padrões de UI para erros {#error-ui-patterns}

### Erros inline em formulários (mutações) {#inline-form-errors-mutations}

`FormAlert` recebe a mensagem como **children** — não existe
prop `error`. A distinção importa mais do que parece: o
componente é renderizado com children vazios em vez de ser desmontado (para que
um slot condicional não cause deslocamento de layout), e ele se anuncia
com `role="alert"`, `aria-live="assertive"` e
`aria-atomic="true"`. Passar o objeto de erro para uma prop que
não existe, portanto, produz um alerta que um leitor de tela
anuncia como vazio — silêncio onde a falha deveria estar.

```tsx
<form>
  {form.formState.errors.root && (
    <FormAlert title="Couldn't sign in">
      {form.formState.errors.root.message}
    </FormAlert>
  )}
  <Field name="email" />
  <Field name="password" />
</form>
```

### Erro em nível de página (falha de consulta) {#page-level-error-query-failure}

```tsx
if (errorStatus(error) === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    title="Something broke"
    description={error.message}
    action={<Button onClick={() => refetch()}>Try again</Button>}
  />;
}
```

### Toast (falha em segundo plano) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof Error ? error.message : 'unknown'}`);
  },
});
```

Use toasts para **eventos em segundo plano** (falha no salvamento automático, erro em
webhook); cartões em nível de página para conteúdo principal; alertas inline
para envios de formulário.

## Limites de erro (Error boundaries) {#error-boundaries}

Para erros síncronos de renderização (raros com a busca de dados adequada):

```tsx
import Button from '@mui/material/Button';
import { EmptyContent, ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) => (
    <EmptyContent
      title="Something broke"
      description={error.message}
      action={<Button onClick={resetErrorBoundary}>Reload section</Button>}
    />
  )}
  onError={(error, info) => recordRenderFailure(error, info)}
>
  <SuspectComponent />
</ErrorBoundary>
```

O boundary captura apenas erros em **tempo de renderização** — falhas assíncronas
passam pelo fluxo padrão de `error` do `useQuery`.

## Tratamento global de erros {#global-error-handling}

`NetronClient` e `HttpClient` não expõem um listener `.on('error', ...)`
(e `WebSocketClient` / `NetronReactClient` emitem `'error'` apenas para erros de conexão
de socket sem contexto RPC). Para observar falhas de RPC globalmente em
todas as chamadas, registre um handler de `MiddlewareStage.ERROR` (ou
`createAuthErrorMiddleware` para tratamento de 401/403/429):

```typescript
import { MiddlewareStage, type MiddlewareFunction } from '@omnitron-dev/netron-browser';
import { ErrorCode } from '@omnitron-dev/netron-browser/errors';
import { errorStatus } from '@omnitron-dev/netron-browser/middleware';

const globalErrorObserver: MiddlewareFunction = async (ctx, next) => {
  if (errorStatus(ctx.error) === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
  } else if (ctx.error) {
    reportToSentry(ctx.error, { service: ctx.service, method: ctx.method });
  }
  await next();
};

client.use(globalErrorObserver, { name: 'global-errors', priority: 150 }, MiddlewareStage.ERROR);
```

Use com moderação — a maioria dos erros deve ser tratada no local da chamada,
onde o contexto é mais rico.

## Envio de erros para o Sentry {#reporting-to-sentry}

```typescript
import {
  type MiddlewareFunction,
  MiddlewareStage,
} from '@omnitron-dev/netron-browser';

const sentryMiddleware: MiddlewareFunction = async (ctx, next) => {
  Sentry.withScope((scope) => {
    scope.setTag('rpc.service', ctx.service);
    scope.setTag('rpc.method',  ctx.method);
    scope.setContext('rpc',     { args: ctx.args });
    Sentry.captureException(ctx.error);   // populated in the error stage
  });
  await next();        // re-throw
};

// Register on the error stage:
client.use(sentryMiddleware, { name: 'sentry', priority: 200 }, MiddlewareStage.ERROR);
```

Filtre o ruído — não reporte `NOT_FOUND` nem `UNAUTHORIZED`,
eles não são bugs.

## Antipadrões {#anti-patterns}

- **Capturar `Error` genericamente sem inspecionar status/código.** Use `errorStatus(e)` (ou verifique `e instanceof TitanError` em transportes binários/peer e `(e as HttpRefusalError).status` no `HttpClient`) para que 401/403/404/422/503 sejam roteados com precisão.
- **Mapear todo erro para "Algo deu errado".** Os usuários ficam
  sem informações acionáveis; verifique `code` e roteie adequadamente.
- **Repetir chamadas em `4xx`.** Não vai ajudar; só esgota toda a paciência
  do usuário.
- **Registrar detalhes completos de `TitanError` no cliente.** Detalhes
  do servidor podem ser sensíveis; registre `code` + `message`.
- **Lançar classes de erro personalizadas sem registrá-las.**
  O formato de rede preserva apenas classes que o receptor conhece;
  para erros específicos da aplicação, estenda `TitanError` e garanta que ambos
  os lados importem a mesma definição.
- **Não ter UI de erro para `useQuery`.** Os usuários veem um spinner infinito
  quando há falha no backend; sempre trate `isError`.

## Boas práticas {#best-practices}

- **Decida com base em `code`, não em `message`.** Mensagens são
  legíveis para humanos; códigos são estáveis.
- **Mostre erros de campo ao lado dos campos**; erros de formulário
  acima do formulário; erros transitórios/em segundo plano em toasts.
- **Conecte `sentryMiddleware` uma única vez** para envio global; deixe os
  locais de chamada cuidarem da UI.
- **Combine novas tentativas com circuit breaker.** Configure o
  `RetryManager` com `circuitBreaker` para que as novas tentativas não amplifiquem
  a carga de falhas em um backend com problemas.
- **Marque chamadas idempotentes com `idempotent: true`.** O retry
  fluente padrão só repete falhas ambíguas (`429`, `5xx`, `408`,
  reset, timeout) para chamadas idempotentes — mutações permanecem seguras.
- **Respeite `Retry-After`** em `TOO_MANY_REQUESTS` — o `RetryManager`
  fluente lê esse cabeçalho automaticamente; faça isso manualmente se você
  escrever seu próprio loop de novas tentativas.

## Veja também {#see-also}

- [Titan / Catálogo de erros](../../titan/modules/errors-catalog.mdx) — referência completa de erros do lado do servidor
- [Cliente de navegador / Interface HTTP fluente](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — novas tentativas fluentes e circuit breaking
- [Middleware / O que não é middleware](./middleware.md#not-middleware) — por que retry/cache/circuit-breaking não são middlewares
- [Autenticação / Tratamento de 401](./auth.md#auto-refresh-flow)
