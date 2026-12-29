---
sidebar_position: 9
id: "pt-br/frontend/netron/errors"
slug: "/pt-br/docs/frontend/netron/errors"
title: "Tratamento de erros"
description: "Erros tipados na comunicação, classificação de novas tentativas e padrões de recuperação."
locale: "pt-br"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Tratamento de erros {#error-handling}

Falhas remotas usam `TitanError` e um `code` numérico estável. O RPC binário pode restaurar um construtor registrado; clientes HTTP não garantem a subclasse original do servidor. Faça o tratamento ramificando por `code`, não pelo nome do construtor ou pela mensagem.

## TitanError {#titanerror}

`TitanError` e `ErrorCode` vêm do subcaminho `/errors`, e não da raiz do pacote. A raiz exporta os erros em nível de transporte (`NetronError`, `ConnectionError`, `TimeoutError`, …) — aqueles lançados pelo próprio cliente — enquanto `/errors` traz o que o servidor enviou, incluindo `ErrorCode`, a factory `Errors` e `toTitanError`.

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (!(e instanceof TitanError)) throw e;

  switch (e.code) {
    case ErrorCode.NOT_FOUND:         return null;
    case ErrorCode.UNAUTHORIZED:      return reauth();
    case ErrorCode.FORBIDDEN:         return showAccessDenied();
    case ErrorCode.TOO_MANY_REQUESTS: return scheduleRetry(e);
    case ErrorCode.VALIDATION_ERROR:  return showFieldErrors(e.details?.errors);
    case ErrorCode.SERVICE_UNAVAILABLE: return showOutage();
    case ErrorCode.REQUEST_TIMEOUT:   return showTimeout();
    default:                          throw e;
  }
}
```

O enum `ErrorCode` completo espelha os códigos de status HTTP — consulte [Titan / Catálogo de erros](../../titan/modules/errors-catalog.mdx) para a referência completa.

## Contrato de erro HTTP {#http-error-contract}

Clientes HTTP em Node e no navegador compartilham o decodificador em `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Caminhos de peer, de conexão e de dicas por requisição preservam códigos numéricos, strings de código decimais e códigos simbólicos compartilhados, como `FORBIDDEN`. Símbolos específicos da aplicação permanecem em `details.errorCode`; sua categoria numérica vem do status HTTP.
`TitanError.responseStatus` registra o status real do transporte HTTP separadamente do `httpStatus` mapeado (ele é omitido dos envelopes de comunicação RPC para que um código de limite de taxa dentro de um payload HTTP 503 não possa se passar por uma recusa 429 pré-execução). Em respostas HTTP `429` e `503`, `decodeHttpError` analisa `Retry-After` via `parseRetryAfterMs` e mescla a janela maior em `details.retryAfter`; `retryDelayFloorMs(error)` calcula o piso combinado em milissegundos (retornando `Infinity` em valores malformados ou negativos para que chamadores com nova tentativa nunca agendem um temporizador imediato), e `TitanError.getRetryStrategy()` recusa atrasos acima de `2_147_483_647` ms.
Códigos malformados recorrem a uma categoria de falha, nunca a `NaN` ou a um status de sucesso.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` e `X-Span-Id` permanecem disponíveis no erro para diagnósticos, incluindo falhas de autenticação e de limite de taxa.

Uma recusa de permissão continua sendo 403; uma indisponibilidade da autoridade continua sendo 503. Essa distinção controla tanto a mensagem exibida a um operador quanto a decisão que um agente pode tomar.
Não repita uma mutação negada nem interprete um timeout como prova de cancelamento.
O prazo limite da requisição inclui a leitura do corpo, não apenas o recebimento de seus cabeçalhos; uma requisição expirada não cancela outra requisição na mesma conexão.

## Erros em nível de transporte {#transport-level-errors}

Erros que não vêm do sistema `TitanError` do servidor:

| Classe | Quando | Recuperável? |
| ----- | ---- | :----------: |
| `NetworkError` | Falha de DNS, conexão recusada, navegador offline | ✓ (frequentemente) |
| `TimeoutError` | A requisição excedeu `timeout` | ⚠ (às vezes) |
| `ConnectionError` | Falha no upgrade de WS; certificado HTTP inválido | ✗ |
| `TransportError` | Falha genérica na camada de transporte | ⚠ |

Essas classes são exportadas da raiz do pacote junto com as outras classes de erro do Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> **Não existe** uma classe `CircuitOpenError`. Quando o circuit breaker da interface HTTP fluente está aberto, ele lança um `TitanError` com `code: ErrorCode.SERVICE_UNAVAILABLE` (mensagem `"Circuit breaker is open"`) — verifique o código, não uma classe.

```typescript
import { NetworkError, TimeoutError, ConnectionError }
  from '@omnitron-dev/netron-browser';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

try {
  await users.findById(id);
} catch (e) {
  if (e instanceof NetworkError) {
    return showOfflineBanner();
  }
  if (e instanceof TimeoutError) {
    return showSlowNetworkWarning();
  }
  // Circuit breaker open (fluent HTTP interface):
  if (e instanceof TitanError && e.code === ErrorCode.SERVICE_UNAVAILABLE) {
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
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Para mutations:

```tsx
const invite = users.invite.useMutation({
  onError: (error) => {
    if (error instanceof TitanError && error.code === ErrorCode.VALIDATION_ERROR) {
      for (const fieldErr of error.details?.errors ?? []) {
        form.setError(fieldErr.path, { type: 'server', message: fieldErr.message });
      }
    } else {
      toast.error('Could not send invite');
    }
  },
});
```

## Erros de validação no servidor {#server-side-validation-errors}

Quando o `@Validate({ input: schema })` do servidor rejeita a entrada, o erro traz detalhes por campo:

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

Mapeie esses erros para os campos do formulário:

```tsx
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.VALIDATION_ERROR) {
    for (const err of e.details?.errors ?? []) {
      form.setError(err.path as any, { type: 'server', message: err.message });
    }
    return;
  }
  form.setError('root', { message: 'Something went wrong' });
}
```

O erro aparece sob o `<Field>` correspondente exatamente como nos erros do lado do cliente — sem nenhum fluxo especial de UI.

## Classificação de novas tentativas {#retry-classification}

O mecanismo de nova tentativa da interface HTTP fluente (`RetryOptions`, via `.retry({ ... })`) traz uma função `shouldRetry` padrão que classifica as falhas conforme a requisição comprovadamente nunca tenha chegado ao servidor ou seja uma falha *ambígua* em que ela pode ter sido processada. Falhas ambíguas são repetidas **apenas quando você marca a chamada com `idempotent: true`**, garantindo que uma mutação nunca seja reexecutada silenciosamente:

| Falha | Repetida por padrão? | Motivo |
| ------- | :-----------------: | --- |
| Conexão recusada / DNS / inacessível | ✓ | A requisição comprovadamente nunca chegou ao servidor |
| `429 TOO_MANY_REQUESTS` | apenas se `idempotent` | Um handler ou hook pós-invocação pode retornar `429` após confirmar uma escrita; respeita `Retry-After` (`retryDelayFloorMs`) |
| Conexão reiniciada / timeout | apenas se `idempotent` | Ambíguo — pode ter sido processada |
| `5xx` (servidor) / `408` | apenas se `idempotent` | Ambíguo |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | apenas se `idempotent` | Ambíguo |
| Outros `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Erro determinístico do cliente — não vai mudar |
| `TypeError` / `ReferenceError` | ✗ | Erro de programação |
| `401 UNAUTHORIZED` | especial | Um middleware de erro de autenticação atualiza o token e invoca novamente uma vez (separado do retry) |

O `responseStatus` de transporte (quando presente) tem precedência sobre os códigos de erro decodificados ao classificar novas tentativas, e qualquer atraso de `Retry-After` que exceda `maxDelay` ou `2_147_483_647` ms rejeita imediatamente em vez de esperar indefinidamente.

Uma função `shouldRetry` personalizada substitui completamente esse critério — você assume o controle da decisão (assinatura `(error, attempt) => boolean | Promise<boolean>`):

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
  .api.findById(id);
```

## Integração com circuit breaker {#circuit-breaker-integration}

O circuit breaker **não** é um middleware — ele reside em um `RetryManager` (a interface HTTP fluente) configurado com `CircuitBreakerOptions`:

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
await users.retry({ attempts: 3 }).api.findById(id);
```

O disjuntor é verificado **antes de cada tentativa**: enquanto estiver aberto, as chamadas falham rapidamente — o `RetryManager` lança um `TitanError` com `code: ErrorCode.SERVICE_UNAVAILABLE` (mensagem `"Circuit breaker is open"`) sem tentar enviar a requisição. Após `cooldownTime`, uma sonda é executada; o sucesso fecha o disjuntor. Não existe uma classe `CircuitOpenError` — faça a verificação pelo código.

## Padrões de UI para erros {#error-ui-patterns}

### Erros inline em formulários (mutations) {#inline-form-errors-mutations}

`FormAlert` recebe a mensagem como **children** — não existe uma prop `error`. Essa distinção importa mais do que parece: o componente renderiza com children vazios em vez de ser desmontado (para que um slot condicional não cause deslocamento de layout) e se anuncia com `role="alert"`, `aria-live="assertive"` e `aria-atomic="true"`. Passar o objeto de erro para uma prop inexistente, portanto, produz um alerta que um leitor de tela anuncia como vazio — silêncio onde a falha deveria estar.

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

### Erro em nível de página (falha de query) {#page-level-error-query-failure}

```tsx
if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
  return <EmptyContent
    illustration="error-404"
    title="Not found"
    description="The thing you're looking for doesn't exist."
    action={<Button onClick={() => navigate('/')}>Home</Button>}
  />;
}

if (error) {
  return <EmptyContent
    illustration="error-500"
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
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Toasts para **eventos em segundo plano** (falha no salvamento automático, erro em webhook); cards em nível de página para conteúdo principal; alertas inline para envios de formulário.

## Limites de erro (Error boundaries) {#error-boundaries}

Para erros síncronos de renderização (raros com busca de dados adequada):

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

A boundary captura apenas erros em **tempo de renderização** — falhas assíncronas passam pelo fluxo padrão de `error` do `useQuery`.

## Tratamento global de erros {#global-error-handling}

```typescript
client.on('error', (error, ctx) => {
  if (error instanceof TitanError && error.code === ErrorCode.UNAUTHORIZED) {
    auth.clearAuth();
    navigate('/sign-in');
    return;
  }
  reportToSentry(error, { service: ctx.service, method: ctx.method });
});
```

Use com moderação — a maioria dos erros deve ser tratada no local da chamada, onde o contexto é mais rico.

## Relato de erros ao Sentry {#reporting-to-sentry}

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

Filtre ruídos — não envie `NOT_FOUND` nem `UNAUTHORIZED`, pois não são bugs.

## Antipadrões {#anti-patterns}

- **Capturar `Error` genericamente.** Perde a identidade tipada; sempre verifique `instanceof TitanError`.
- **Mapear todo erro para "Algo deu errado".** Os usuários ficam sem informações acionáveis; verifique `code` e direcione adequadamente.
- **Tentar novamente em `4xx`.** Não vai ajudar; só esgota a paciência do usuário.
- **Registrar todos os detalhes de `TitanError` no cliente.** Detalhes do servidor podem ser sensíveis; registre apenas `code` + `message`.
- **Lançar classes de erro personalizadas sem registrá-las.** O formato de comunicação só preserva classes que o receptor conhece; para erros específicos da aplicação, estenda `TitanError` e garanta que ambos os lados importem a mesma definição.
- **Ficar sem UI de erro para `useQuery`.** Os usuários veem um spinner infinito em caso de falha no backend; sempre trate `isError`.

## Boas práticas {#best-practices}

- **Use `switch` em `code`, não em `message`.** Mensagens são legíveis para humanos; códigos são estáveis.
- **Exiba erros de campo ao lado dos campos**; erros no nível do formulário acima do formulário; erros transitórios ou em segundo plano em toasts.
- **Configure `sentryMiddleware` uma única vez** para relato global; deixe os locais de chamada cuidarem da UI.
- **Combine novas tentativas com circuit breaker.** Configure o `RetryManager` com `circuitBreaker` para que as novas tentativas não amplifiquem a carga de falhas em um backend sobrecarregado.
- **Marque chamadas idempotentes com `idempotent: true`.** O retry fluente padrão só repete falhas ambíguas (`429`, `5xx`, `408`, reset, timeout) para chamadas idempotentes — mutações continuam seguras.
- **Respeite `Retry-After`** em `TOO_MANY_REQUESTS` — o `RetryManager` fluente lê isso automaticamente; faça o mesmo manualmente se você escrever seu próprio loop de novas tentativas.

## Veja também {#see-also}

- [Titan / Catálogo de erros](../../titan/modules/errors-catalog.mdx) — referência completa de erros do lado do servidor
- [Cliente de navegador / Interface HTTP fluente](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — novas tentativas fluentes e circuit breaking
- [Middleware / Não é middleware](./middleware.md#not-middleware) — por que retry/cache/circuit-breaking não são middleware
- [Autenticação / Tratamento de 401](./auth.md#auto-refresh-flow)
