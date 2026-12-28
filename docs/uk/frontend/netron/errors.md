---
sidebar_position: 9
id: "uk/frontend/netron/errors"
slug: "/uk/docs/frontend/netron/errors"
title: "Обробка помилок"
description: "Типізовані помилки по мережі, класифікація повторних спроб, патерни відновлення."
locale: "uk"
canonicalId: "frontend/netron/errors"
canonicalSha256: "ebaf3bbaf26bf607"
---

# Обробка помилок {#error-handling}

Віддалені збої використовують `TitanError` і стабільний числовий `code`. Бінарний RPC може
відновлювати зареєстрований конструктор; HTTP-клієнти не гарантують збереження початкового
серверного підкласу. Розгалужуйте логіку за `code`, а не за назвою конструктора чи текстом повідомлення.

## TitanError {#titanerror}

`TitanError` і `ErrorCode` походять із підшляху `/errors`, а не
з кореня пакета. Корінь експортує помилки транспортного рівня
(`NetronError`, `ConnectionError`, `TimeoutError`, …) — ті, що
виникають на стороні самого клієнта, — тоді як `/errors` містить те, що
надіслав сервер, зокрема `ErrorCode`, фабрику `Errors` і
`toTitanError`.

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

Повний enum `ErrorCode` відповідає кодам стану HTTP — дивіться
[Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx)
для повного довідника.

## Контракт HTTP-помилок {#http-error-contract}

HTTP-клієнти для Node і браузера спільно використовують декодер у `netron-protocol`. Шляхи вузла,
з'єднання та підказок на рівні окремого запиту зберігають числові коди, десяткові рядкові коди
та спільні символьні коди, як-от `FORBIDDEN`. Символи, специфічні для застосунку, залишаються
в `details.errorCode`; їхня числова категорія визначається за статусом HTTP.
Некоректно сформовані коди зводяться до категорії збою — ніколи не до `NaN` або статусу успіху.
`X-Request-Id`, `X-Correlation-Id`, `X-Trace-Id` і `X-Span-Id` залишаються доступними на
об'єкті помилки для діагностики, включно зі збоями автентифікації та обмеження частоти запитів.

Відмова в доступі залишається 403; недоступність центру авторизації залишається 503. Це розрізнення
визначає як повідомлення, яке бачить оператор, так і рішення, яке може ухвалити агент.
Не повторюйте відхилену мутацію і не трактуйте таймаут як підтвердження скасування.
Кінцевий термін запиту включає читання тіла відповіді, а не лише отримання її заголовків;
один запит, термін якого сплив, не скасовує інший запит на тому самому з'єднанні.

## Помилки транспортного рівня {#transport-level-errors}

Помилки, які не надходять із серверної системи `TitanError`:

| Клас | Коли виникає | Чи можна відновити? |
| ----- | ---- | :----------: |
| `NetworkError` | Збій DNS, відмова у з'єднанні, браузер офлайн | ✓ (часто) |
| `TimeoutError` | Запит перевищив `timeout` | ⚠ (іноді) |
| `ConnectionError` | Помилка оновлення до WS; недійсний HTTP-сертифікат | ✗ |
| `TransportError` | Загальний збій транспортного рівня | ⚠ |

Вони експортуються з кореня пакета разом з іншими
класами помилок Netron (`NetronError`, `ProtocolError`,
`ServiceError`, `MethodNotFoundError`, `InvalidArgumentsError`,
`SerializationError`).

> Класу `CircuitOpenError` **не існує**. Коли автоматичний вимикач (circuit breaker)
> плинного HTTP-інтерфейсу відкритий, він викидає `TitanError`
> із `code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення
> `"Circuit breaker is open"`) — перевіряйте код, а не клас.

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

Коли серверний декоратор `@Validate({ input: schema })` відхиляє дані, помилка
містить деталі на рівні полів:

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

Помилка з'являється під відповідним `<Field>` точно так само, як і
клієнтські помилки — жодного окремого шляху в інтерфейсі не потрібно.

## Класифікація повторних спроб {#retry-classification}

Механізм повторних спроб плинного HTTP-інтерфейсу (`RetryOptions`, через
`.retry({ ... })`) постачається зі стандартним `shouldRetry`, який класифікує
збої за тим, чи запит гарантовано не дійшов до сервера,
чи стався *неоднозначний* збій, за якого він міг бути
оброблений. Неоднозначні збої повторюються **лише тоді, коли ви позначаєте
виклик як `idempotent: true`**, тому мутація ніколи не буде тихо
виконана повторно:

| Збій | Повторюється за замовчуванням? | Чому |
| ------- | :-----------------: | --- |
| Відмова у з'єднанні / DNS / недосяжність | ✓ | Запит гарантовано не дійшов до сервера |
| `429 TOO_MANY_REQUESTS` | ✓ | Сервер відхилив без обробки; враховує `Retry-After` |
| Скидання з'єднання / таймаут | лише якщо `idempotent` | Неоднозначно — міг бути оброблений |
| `5xx` (сервер) / `408` | лише якщо `idempotent` | Неоднозначно |
| `SERVICE_UNAVAILABLE` / `REQUEST_TIMEOUT` / `INTERNAL_ERROR` | лише якщо `idempotent` | Неоднозначно |
| Інші `4xx` (`400`/`403`/`404`/`409`/`422`) | ✗ | Детермінована клієнтська помилка — результат не зміниться |
| `TypeError` / `ReferenceError` | ✗ | Помилка в коді |
| `401 UNAUTHORIZED` | особливий випадок | Middleware помилки автентифікації оновлює токен і повторює виклик один раз (окремо від retry) |

Власна функція `shouldRetry` повністю перевизначає це правило — рішення повністю
за вами (сигнатура `(error, attempt) => boolean | Promise<boolean>`):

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

## Інтеграція автоматичного вимикача (circuit breaker) {#circuit-breaker-integration}

Автоматичний вимикач (circuit breaker) — це **не** middleware; він живе в
`RetryManager` (плинний HTTP-інтерфейс), налаштованому за допомогою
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
await users.retry({ attempts: 3 }).api.findById(id);
```

Вимикач перевіряється **перед кожною спробою**: поки він відкритий,
виклики завершуються збоєм миттєво — `RetryManager` викидає `TitanError` із
`code: ErrorCode.SERVICE_UNAVAILABLE` (повідомлення `"Circuit breaker
is open"`), навіть не намагаючись виконати запит. Після `cooldownTime`
виконується одна пробна спроба; успіх закриває вимикач. Класу
`CircuitOpenError` не існує — перевіряйте за кодом.

## Патерни інтерфейсу для помилок {#error-ui-patterns}

### Вбудовані помилки форм (мутації) {#inline-form-errors-mutations}

`FormAlert` приймає повідомлення як **children** — пропа
`error` не існує. Це розрізнення важливіше, ніж здається:
компонент рендериться з порожнім `children`, а не розмонтовується (тож
умовний слот не спричиняє зсуву макета), і оголошує
себе за допомогою `role="alert"`, `aria-live="assertive"` та
`aria-atomic="true"`. Відповідно, передавання об'єкта помилки в неіснуючий проп
створює сповіщення, яке зчитувач екрана
оголошує як порожнє — тиша там, де мав би бути опис збою.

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

### Сповіщення toast (фоновий збій) {#toast-background-failure}

```tsx
const save = useMutation({
  onError: (error) => {
    toast.error(`Save failed: ${error instanceof TitanError ? error.message : 'unknown'}`);
  },
});
```

Використовуйте toast для **фонових подій** (не вдалося автозбереження, помилка
вебхука); картки рівня сторінки — для основного вмісту; вбудовані сповіщення —
для надсилання форм.

## Межі помилок (Error boundaries) {#error-boundaries}

Для синхронних помилок рендерингу (рідкісних за правильного отримання даних):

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

Межа перехоплює лише помилки **під час рендерингу** — асинхронні збої
проходять через стандартний потік `error` у `useQuery`.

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

Використовуйте помірно — більшість помилок варто обробляти в місці виклику,
де доступно більше контексту.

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

Фільтруйте шум — не надсилайте `NOT_FOUND` чи `UNAUTHORIZED`,
це не баги.

## Антипатерни {#anti-patterns}

- **Загальне перехоплення `Error`.** Втрачається типізована ідентичність;
  завжди перевіряйте `instanceof TitanError`.
- **Зведення кожної помилки до «Щось пішло не так».** Користувачі не отримують
  дієвої інформації; перевіряйте `code` і спрямовуйте обробку відповідно.
- **Повторні спроби при `4xx`.** Це не допоможе й лише виведе
  користувача з терпіння.
- **Логування повних деталей `TitanError` на клієнті.** Серверні
  деталі можуть містити чутливі дані; логуйте `code` + `message`.
- **Викидання власних класів помилок без їхньої реєстрації.**
  Мережевий формат зберігає лише ті класи, про які знає отримувач;
  для специфічних для застосунку помилок розширюйте `TitanError` і переконайтеся, що обидві
  сторони імпортують те саме визначення.
- **Відсутність UI помилки для `useQuery`.** Користувачі бачитимуть нескінченний спінер
  у разі збою бекенду; завжди обробляйте `isError`.

## Найкращі практики {#best-practices}

- **Розгалужуйтеся за `code`, а не за `message`.** Повідомлення призначені
  для людей; коди є стабільними.
- **Показуйте помилки рівня поля поруч із полями**; помилки рівня
  форми — над формою; тимчасові/фонові помилки — у toast-сповіщеннях.
- **Підключіть `sentryMiddleware` один раз** для глобальної звітності; нехай
  місця викликів відповідають за інтерфейс.
- **Поєднуйте повторні спроби з автоматичним вимикачем.** Налаштовуйте
  `RetryManager` із `circuitBreaker`, щоб повторні спроби не підсилювали
  навантаження збоями на несправний бекенд.
- **Позначайте ідемпотентні виклики `idempotent: true`.** Стандартний
  плинний механізм повторює неоднозначні збої (5xx / скидання /
  таймаут) лише для ідемпотентних викликів — мутації залишаються захищеними.
- **Дотримуйтеся `Retry-After`** при `TOO_MANY_REQUESTS` — плинний
  `RetryManager` зчитує його автоматично; враховуйте його вручну, якщо
  пишете власний цикл повторних спроб.

## Дивіться також {#see-also}

- [Titan / Каталог помилок](../../titan/modules/errors-catalog.mdx) — повний довідник серверних помилок
- [Браузерний клієнт / Плинний HTTP-інтерфейс](./browser.md#fluent-http-interface--caching-retry-circuit-breaking) — плинні повторні спроби й автоматичний вимикач
- [Middleware / Не middleware](./middleware.md#not-middleware) — чому retry, кешування й circuit breaking не є middleware
- [Автентифікація / Обробка 401](./auth.md#auto-refresh-flow)
