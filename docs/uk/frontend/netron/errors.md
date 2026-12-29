---
sidebar_position: 9
id: "uk/frontend/netron/errors"
slug: "/uk/docs/frontend/netron/errors"
title: "Обробка помилок"
description: "Типізовані помилки по мережі, класифікація повторних спроб, патерни відновлення."
locale: "uk"
canonicalId: "frontend/netron/errors"
canonicalSha256: "29a9f9e65955be99"
---

# Обробка помилок {#error-handling}

Віддалені збої використовують `TitanError` і стабільний числовий `code`. Бінарний RPC може відновити зареєстрований конструктор; HTTP-клієнти не гарантують збереження початкового серверного підкласу. Розгалужуйте логіку за `code`, а не за назвою конструктора чи текстом повідомлення.

## TitanError {#titanerror}

`TitanError` і `ErrorCode` імпортуються з підшляху `/errors`, а не з кореня пакета. Корінь експортує помилки транспортного рівня (`NetronError`, `ConnectionError`, `TimeoutError`, …) — ті, які генерує сам клієнт, — тоді як `/errors` містить усе, що надійшло від сервера, включно з `ErrorCode`, фабрикою `Errors` і `toTitanError`.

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

Повний перелік `ErrorCode` повторює коди стану HTTP — дивіться [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) для отримання повного довідника.

## Контракт HTTP-помилок {#http-error-contract}

HTTP-клієнти для Node і браузера спільно використовують декодер у `netron-protocol` (`decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs`). Шляхи вузлів (peer), з'єднань і підказок на рівні окремого запиту зберігають числові коди, десяткові рядки кодів і спільні символьні коди на кшталт `FORBIDDEN`. Символьні коди, специфічні для застосунку, залишаються в `details.errorCode`; їхня числова категорія визначається зі статусу HTTP. `TitanError.responseStatus` окремо фіксує фактичний транспортний статус HTTP від зіставленого `httpStatus` (він не включається до мережевих конвертів RPC, щоб код обмеження частоти запитів усередині корисного навантаження HTTP 503 не міг маскуватися під відмову 429 до виконання). Для відповідей HTTP `429` і `503` функція `decodeHttpError` розбирає заголовок `Retry-After` через `parseRetryAfterMs` і об'єднує довше вікно в `details.retryAfter`; `retryDelayFloorMs(error)` обчислює сукупну нижню межу затримки в мілісекундах (повертаючи `Infinity` для некоректних або від'ємних значень, щоб код повторних спроб ніколи не планував негайний таймер), а `TitanError.getRetryStrategy()` відхиляє затримки, що перевищують `2_147_483_647` мс.
Некоректні коди відкочуються до категорії збою, і ніколи не стають `NaN` чи успішним статусом. `X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` та `X-Span-Id` залишаються доступними на об'єкті помилки для діагностики, включно з помилками автентифікації та обмеження частоти запитів.

Відмова в доступі залишається 403; збій центру авторизації залишається 503. Це розмежування визначає як повідомлення, показане оператору, так і рішення, яке може ухвалити агент. Не повторюйте відхилену мутацію і не трактуйте тайм-аут як доказ скасування операції. Граничний термін виконання запиту (deadline) включає читання тіла відповіді, а не лише отримання її заголовків; один запит із вичерпаним часом очікування не скасовує інший запит на тому самому з'єднанні.

## Помилки транспортного рівня {#transport-level-errors}

Помилки, які не походять із серверної системи `TitanError`:

| Клас | Коли виникає | Чи можна відновити? |
| ----- | ---- | :----------: |
| `NetworkError` | Помилка DNS, відхилене з'єднання, браузер офлайн | ✓ (часто) |
| `TimeoutError` | Запит перевищив `timeout` | ⚠ (іноді) |
| `ConnectionError` | Помилка оновлення до WS; недійсний HTTP-сертифікат | ✗ |
| `TransportError` | Загальний збій транспортного рівня | ⚠ |

Вони експортуються з кореня пакета разом з іншими класами помилок Netron (`NetronError`, `ProtocolError`, `ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`, `SerializationError`).

> Класу `CircuitOpenError` **не існує**. Коли запобіжник (circuit breaker) плинного (fluent) HTTP-інтерфейсу відкритий, він генерує `TitanError` із `code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення `"Circuit breaker is open"`) — перевіряйте код, а не клас.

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

## Помилки в `useQuery` / `useMutation` {#errors-in-usequery--usemutation}

Помилки потрапляють у властивість `error`:

```tsx
const { data, error, isError } = users.getUser.useQuery([id]);

if (isError) {
  if (error instanceof TitanError && error.code === ErrorCode.NOT_FOUND) {
    return <NotFoundCard />;
  }
  return <ErrorCard error={error} onRetry={() => refetch()} />;
}
```

Для мутацій:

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

## Серверні помилки валідації {#server-side-validation-errors}

Коли серверний декоратор `@Validate({ input: schema })` відхиляє дані, помилка містить деталі на рівні полів:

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

Зіставте їх із полями форми:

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

Помилка з'явиться під відповідним компонентом `<Field>` точно так само, як і клієнтські помилки — жодного окремого шляху в UI не потрібно.

## Класифікація повторних спроб {#retry-classification}

Механізм повторних спроб плинного HTTP-інтерфейсу (`RetryOptions` через `.retry({ ... })`) постачається зі стандартною функцією `shouldRetry`, яка класифікує збої за тим, чи запит гарантовано не досяг сервера, чи це *неоднозначний* збій, за якого запит уже міг бути оброблений. Неоднозначні збої повторюються **лише тоді, коли ви позначаєте виклик як `idempotent: true`**, тому мутація ніколи не виконується повторно без вашого відома:

| Збій | Повторюється типово? | Чому |
| ------- | :-----------------: | --- |
| Відхилене з'єднання / DNS / недоступність | ✓ | Запит гарантовано не досяг сервера |
| `429 TOO_MANY_REQUESTS` | лише якщо `idempotent` | Обробник або хук після виклику може повернути `429` після фіксації запису; враховує `Retry-After` (`retryDelayFloorMs`) |
| Скидання з'єднання / тайм-аут | лише якщо `idempotent` | Неоднозначно — запит уже міг бути оброблений |
| `5xx` (сервер) / `408` | лише якщо `idempotent` | Неоднозначно |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | лише якщо `idempotent` | Неоднозначно |
| Інші `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детермінована клієнтська помилка — повтор не допоможе |
| `TypeError` / `ReferenceError` | ✗ | Програмна помилка в коді |
| `401 UNAUTHORIZED` | особливий випадок | Middleware обробки помилок автентифікації оновлює токен і повторює виклик один раз (окремо від механізму retry) |

Транспортний `responseStatus` (якщо присутній) має пріоритет над декодованими кодами помилок під час класифікації повторних спроб, а будь-яка затримка `Retry-After`, що перевищує `maxDelay` або `2_147_483_647` мс, негайно відхиляється замість нескінченного очікування.

Власна функція `shouldRetry` повністю перевизначає це правило — рішення приймаєте ви (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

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

## Інтеграція автоматичного вимикача {#circuit-breaker-integration}

Автоматичний вимикач (circuit breaker) — це **не** middleware; він працює у складі `RetryManager` (плинний HTTP-інтерфейс), налаштованого через `CircuitBreakerOptions`:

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

Стан вимикача перевіряється **перед кожною спробою**: поки він відкритий, виклики завершуються миттєвим збоєм — `RetryManager` генерує `TitanError` із `code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення `"Circuit breaker is open"`), навіть не намагаючись виконати запит. Після спливу `cooldownTime` виконується один пробний запит; успіх закриває вимикач. Класу `CircuitOpenError` не існує — перевіряйте за кодом помилки.

## Патерни інтерфейсу для помилок {#error-ui-patterns}

### Вбудовані помилки форм (мутації) {#inline-form-errors-mutations}

`FormAlert` приймає повідомлення як **children** — пропсу `error` не існує. Ця відмінність важливіша, ніж здається на перший погляд: компонент рендериться з порожніми дочірніми елементами замість розмонтування (щоб умовний слот не спричиняв зсуву макета), і оголошує себе з атрибутами `role="alert"`, `aria-live="assertive"` та `aria-atomic="true"`. Отже, передача об'єкта помилки в неіснуючий пропс призводить до сповіщення, яке екранний зчитувач озвучує як порожнє — тиша там, де мав бути опис збою.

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

### Помилка рівня сторінки (збій запиту) {#page-level-error-query-failure}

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

### Спливне сповіщення (фоновий збій) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Використовуйте спливні сповіщення (toast) для **фонових подій** (не вдалося автозбереження, помилка вебхука); картки рівня сторінки — для основного вмісту; вбудовані сповіщення — для надсилання форм.

## Межі помилок (Error boundaries) {#error-boundaries}

Для синхронних помилок рендерингу (трапляються рідко за правильної роботи з даними):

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

Межа помилок перехоплює лише помилки **під час рендерингу** — асинхронні збої проходять стандартним шляхом через `error` у `useQuery`.

## Глобальна обробка помилок {#global-error-handling}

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

Використовуйте ощадливо — більшість помилок варто обробляти в місці виклику, де доступний повніший контекст.

## Надсилання звітів у Sentry {#reporting-to-sentry}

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

Фільтруйте зайвий шум — не надсилайте `NOT_FOUND` або `UNAUTHORIZED`, це не баги.

## Антипатерни {#anti-patterns}

- **Перехоплення загального `Error`.** Втрачає типізовану ідентичність помилки; завжди перевіряйте `instanceof TitanError`.
- **Відображення будь-якої помилки як «Щось пішло не так».** Користувачі не отримують дієвої інформації; перевіряйте `code` і маршрутизуйте реакцію відповідно.
- **Повторні спроби для `4xx`.** Це не допоможе й лише вичерпає терпіння користувача.
- **Логування повних деталей `TitanError` на клієнті.** Серверні деталі можуть містити чутливу інформацію; логуйте `code` + `message`.
- **Генерування власних класів помилок без їхньої реєстрації.** Мережевий формат зберігає лише ті класи, про які знає отримувач; для специфічних помилок застосунку розширюйте `TitanError` і переконайтеся, що обидві сторони імпортують одне й те саме визначення.
- **Відсутність UI помилки для `useQuery`.** Користувачі бачать нескінченний спінер у разі збою бекенду; завжди обробляйте `isError`.

## Найкращі практики {#best-practices}

- **Розгалужуйтеся за `code`, а не за `message`.** Повідомлення призначені для людей; коди стабільні.
- **Показуйте помилки полів поруч із відповідними полями**; помилки рівня форми — над формою; тимчасові або фонові помилки — у спливних сповіщеннях.
- **Підключайте `sentryMiddleware` один раз** для глобального звітування; нехай UI обробляється у місцях виклику.
- **Поєднуйте повторні спроби з автоматичним вимикачем.** Налаштовуйте `RetryManager` із `circuitBreaker`, щоб повторні спроби не посилювали навантаження на несправний бекенд.
- **Позначайте ідемпотентні виклики через `idempotent: true`.** Типовий механізм повторних спроб повторює неоднозначні збої (`429`, `5xx`, `408`, скидання з'єднання, тайм-аут) лише для ідемпотентних викликів — мутації залишаються захищеними.
- **Дотримуйтеся `Retry-After`** у разі `TOO_MANY_REQUESTS` — плинний `RetryManager` зчитує його автоматично; враховуйте його вручну, якщо пишете власний цикл повторних спроб.

## Див. також {#see-also}

- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — повний довідник серверних помилок
- [Клієнт для браузера / Плинний HTTP-інтерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — плинні повторні спроби та автоматичний вимикач
- [Middleware / Що не є middleware](./middleware.md#not-middleware) — чому повторні спроби, кешування й автоматичний вимикач не є middleware
- [Автентифікація / Обробка 401](./auth.md#auto-refresh-flow)
