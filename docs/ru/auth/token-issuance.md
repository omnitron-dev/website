---
sidebar_position: 8
id: "ru/auth/token-issuance"
slug: "/ru/docs/auth/token-issuance"
title: "Выдача токенов и транспорты"
description: "Выберите, как подписанный токен попадает к клиенту Netron и как сервер проверяет его при последующих запросах."
locale: "ru"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Выдача токенов и транспорты {#token-issuance-transports}

То, куда направляются токены после успешного входа, — это решение уровня
**транспорта**, а не сервиса. Один и тот же обработчик `signin` работает
независимо от того, передаются ли токены в теле ответа для хранения на стороне
клиента или в `HttpOnly`-куках, которые клиент никогда не видит.

Код сервиса указывает, *что* нужно выдать; настроенный `ITokenTransport` решает,
*как* это доставляется клиенту.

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

Для конфигураций приложений, использующих `@omnitron-dev/titan-auth`, пакет также
экспортирует `createOmniCookieTransport` и `createOmniCompositeCookieBearer`.
Каждая из этих функций возвращает `{ transport, csrf, accessCookieName }`
(немедленно завершаясь с ошибкой, если в production задано `secure: false`, и
автоматически применяя префикс `__Host-` — `__Host-omni_access` /
`__Host-omni_refresh` — в production-режиме HTTPS только для одного хоста).
Используйте `issueCookie` и `clearCookie` для вспомогательных кук, не
содержащих токены, а `readRequestOrigin` — для проверки origin входящего
запроса внутри обработчиков.

## Выдача {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Возвращайте токены в теле ответа, как показано выше, даже в режиме кук.
**Режим кук удаляет их из тела перед сериализацией**; режим bearer оставляет
тело без изменений. В этом и состоит смысл написания обработчика один раз для
обоих режимов: обработчик, который не возвращает их в теле, нельзя переключить
на bearer, а тот, который не вызывает `issueTokens`, нельзя переключить на куки.

Функция `issueTokens` идемпотентна: побеждает последний вызов в рамках запроса.

## Очистка {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Режим кук выставляет `Max-Age=0` для каждой зарегистрированной куки. Режим
bearer ничего не делает — клиент очищает своё хранилище самостоятельно.

## Чтение куки обратно {#reading-a-cookie-back}

Функция `readRequestCookie(name)` читает значение из **заголовка `Cookie`
текущего запроса** и возвращает `null`, если заголовок или указанная кука
отсутствуют. Это единственный поддерживаемый способ для кода сервиса получить
значение, которое клиент не передавал в теле запроса:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Такой порядок резервного выбора выбран намеренно. Явное значение в теле запроса
имеет приоритет, чтобы один и тот же обработчик обслуживал bearer-клиента; кука
используется для клиента в режиме кук, тело запроса которого пусто.

## Как находится контекст {#how-the-context-is-found}

Оба вспомогательных метода используют `AsyncLocalStorage` для доступа к
метаданным текущего запроса, поэтому методу с `@Public` **не** обязательно
принимать аргумент контекста фреймворка. HTTP-транспорт открывает этот контекст
вокруг каждого вызова обработчика.

Вне такого контекста — например, в модульном тесте, вызывающем хелпер напрямую,
или в middleware со своим собственным контекстом — передавайте контекст явно:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Вызов любой из этих функций без внешнего контекста и без явно переданного
аргумента **выбрасывает исключение** с указанием двух способов решения. Они не
бездействуют молча, ведь при выходе из системы это означало бы сессию, которую
пользователь считает закрытой.

## Транспорты {#the-transports}

По умолчанию `Netron.tokenTransport` использует `BearerTokenTransport`.

| Транспорт   | `usesCookies` | `extract` читает        | `issue` записывает                   |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | заголовок `Authorization` | ничего — токены передаются в теле ответа |
| `cookie`    | `true`        | заголовок `Cookie`      | `Set-Cookie` и удаляет токены из тела ответа |
| `composite` | `true` (когда хотя бы один участник использует куки) | куку или bearer для каждого запроса | выбирает **один** канал для каждого запроса через `isBrowserRequest(req)`: браузерные запросы (при наличии `Origin` или `Sec-Fetch-Site`, либо при `req === undefined`) получают только куку `Set-Cookie` с очищенным телом; небраузерные клиенты (CLI, мобильные приложения, server-to-server) получают только тело bearer без кук |

Свойство `usesCookies` — не просто декорация: **на нём завязаны два
middleware** — `createCsrfMiddleware` (проверка двойной отправки CSRF) и
`createOriginMiddleware` (проверка списка разрешённых origin). Оба пропускают
проверку, если оно равно `false`, исходя из того, что bearer-клиент ничего не
прикрепляет автоматически и поэтому враждебная страница не сможет заставить его
выполнить действие. Таким образом, транспорт, передающий куки без объявления
этого свойства, молча отключил бы обе защиты.

Транспорт `CompositeTokenTransport` предназначен для обслуживания **браузеров
через куки и небраузерных клиентов (CLI, мобильных приложений, сервисов) через
bearer на одном и том же эндпоинте** — а не для миграции существующей
браузерной страницы с bearer (браузерные запросы всегда идут по ветке кук, а
токены удаляются из тела ответа). Он возвращает `usesCookies: true`, если хотя
бы один из его транспортов использует куки, чтобы защита от CSRF и проверка
origin оставались активными.

## CSRF состоит из двух частей, и обе необязательны {#csrf-is-two-pieces-and-both-are-optional}

Режим кук сам по себе не включает защиту от CSRF. Необходимо настроить два
компонента, и оба по умолчанию отсутствуют:

1. менеджер `csrf` в `CookieTokenTransport`, благодаря которому `issue()` выдаёт
   CSRF-куку (доступную клиентскому JS, в отличие от кук аутентификации) при
   каждом входе и обновлении токена и очищает её при выходе;
2. `createCsrfMiddleware(...)`, установленный на сервере, который проверяет
   двойную отправку для защищённых RPC.

| `csrf` в транспорте | middleware | результат |
| --- | --- | --- |
| задан | установлен | защищено |
| задан | отсутствует | CSRF-кука, которую никто не проверяет |
| отсутствует | установлен | **каждый запрос с аутентификацией по кукам отклоняется** — кука для отправки никогда не выдаётся, поэтому проверка всегда завершается ошибкой |
| отсутствует | отсутствует | **нет защиты от CSRF**, и ничто об этом не предупреждает |

Третья строка завершается с явной ошибкой и сразу — это хороший сценарий. За
четвёртой нужно следить особенно внимательно: развёртывание в режиме кук без
обоих компонентов ведёт себя безупречно, пока кто-нибудь не направит на него
враждебную страницу.

Собственные решения middleware работают по принципу fail-closed, но есть две
детали конфигурации, которые вы должны связать явно:

1. **Согласуйте `accessCookieName` в production (для обоих middleware — CSRF и Origin):**
   и `createCsrfMiddleware`, и `createOriginMiddleware` по умолчанию используют
   `accessCookieName` со значением `'omni_access'`, тогда как
   `createOmniCookieTransport()` и `createOmniCompositeCookieBearer()` добавляют
   к куке префикс `'__Host-omni_access'` в production-режиме HTTPS только для
   одного хоста. Если `accessCookieName` не совпадает с кукой, которую
   фактически устанавливает ваш транспорт, оба middleware считают каждый
   запрос не содержащим кук — **молча обходя проверки как CSRF, так и Origin**.
   Всегда извлекайте `{ transport, csrf, accessCookieName }` деструктуризацией
   из фабрики и передавайте один и тот же `accessCookieName` в оба middleware:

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

   `createOriginMiddleware` принимает `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (по умолчанию `'omni_access'`) и
   `alwaysEnforce?: boolean`; при отсутствии заголовка `Origin` в браузерных
   запросах с аутентификацией по кукам проверка завершается отказом (fail-closed).
2. **Объявляйте `exempt` явно:** по умолчанию `exempt` равен `[]` (ни один метод
   не исключён по умолчанию). Явно перечислите неаутентифицированные методы,
   выдающие куки (например, вход, обновление токена и выход), если они должны
   принимать запросы до появления CSRF-куки.

При значении по умолчанию `alwaysEnforce: false` запрос без объекта `Request`
получает пустой набор заголовков (и, следовательно, не имеет совпадающей
access-куки), поэтому он идёт по пути обхода без кук наравне с bearer- и
анонимными клиентами; установите `alwaysEnforce: true`, чтобы отсутствие
`Request` завершалось отказом с ошибкой `FORBIDDEN` и записью события
`auth.csrf_violation` в лог (с указанием origin и без байтов токена). Когда
access-кука присутствует (или задано `alwaysEnforce: true`), ошибка проверки
выбрасывает `FORBIDDEN`, а проверка пропускается только для bearer-транспортов
и методов, явно указанных в `exempt`.

## Что каждый режим предполагает от клиента {#what-each-mode-assumes-of-the-client}

Режим кук означает, что браузер хранит учётные данные, недоступные для чтения
из JavaScript — в `localStorage` нет токена, который можно украсть, и
приложению не нужно прикреплять токен вручную. Взамен запросам требуется защита
от CSRF, поскольку браузер теперь прикрепляет учётные данные самостоятельно.

Режим bearer — это обратный компромисс: клиент отвечает за хранение и отправку
заголовка, а проверка CSRF не требуется, поскольку ничего не прикрепляется
автоматически.
