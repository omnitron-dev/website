---
sidebar_position: 8
id: "uk/auth/token-issuance"
slug: "/uk/docs/auth/token-issuance"
title: "Випуск токенів та транспорти"
description: "Оберіть, як підписаний токен доставляється клієнту Netron і як сервер перевіряє його під час подальших запитів."
locale: "uk"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Випуск токенів та транспорти {#token-issuance-transports}

Куди потрапляють токени після успішного входу — це рішення на рівні **транспорту**, а не сервісу. Один і той самий обробник `signin` працює однаково незалежно від того, чи передаються токени в тілі відповіді для збереження клієнтом, чи в `HttpOnly` cookie, яких клієнт ніколи не бачить.

Код сервісу визначає, *що* випустити; налаштований `ITokenTransport` вирішує, *як* це доставляється клієнту.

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

Для застосунків, що використовують `@omnitron-dev/titan-auth`, пакет також експортує `createOmniCookieTransport` та `createOmniCompositeCookieBearer`, кожна з яких повертає `{ transport, csrf, accessCookieName }` (з негайним збоєм, якщо в production налаштовано `secure: false`, та автоматичним додаванням префікса `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — у production-режимі HTTPS лише для одного хоста). Використовуйте `issueCookie` та `clearCookie` для допоміжних cookie, що не є токенами, а `readRequestOrigin` — для перевірки джерела вхідного запиту всередині обробників.

## Випуск {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Повертайте токени в тілі відповіді так, як написано вище, навіть у режимі cookie. **Режим cookie видаляє їх із тіла перед серіалізацією**; режим bearer залишає тіло без змін. Написати обробник один раз для обох режимів — у цьому й полягає ідея: обробник, який їх не повертає, не можна перемкнути на bearer, а той, що не викликає `issueTokens`, не можна перемкнути на cookie.

Функція `issueTokens` є ідемпотентною: перемагає останній виклик у межах запиту.

## Очищення {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Режим cookie додає `Max-Age=0` для кожного зареєстрованого cookie. Режим bearer не виконує жодних дій — клієнт очищує своє сховище самостійно.

## Зворотне зчитування cookie {#reading-a-cookie-back}

`readRequestCookie(name)` зчитує значення із **заголовка `Cookie` поточного запиту** та повертає `null`, коли заголовок або конкретний cookie відсутній. Це єдиний підтримуваний спосіб для коду сервісу отримати значення, яке клієнт не передав у тілі:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Такий порядок резервного зчитування є навмисним. Явне значення в тілі має пріоритет, щоб той самий обробник обслуговував клієнта bearer; cookie використовується для клієнта в режимі cookie, тіло запиту якого не містить даних.

## Як визначається контекст {#how-the-context-is-found}

Обидва помічники використовують `AsyncLocalStorage` для доступу до метаданих поточного запиту, тому методу з декоратором `@Public` **не** потрібно приймати аргумент контексту фреймворку. HTTP-транспорт відкриває цей фрейм навколо кожного виклику обробника.

Поза таким фреймом — у модульному тесті, що викликає помічник напряму, або в middleware, який зберігає власний контекст — передавайте контекст явно:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Виклик будь-якої з цих функцій без навколишнього фрейму та без явного контексту **викидає виняток**, називаючи обидва способи розв'язання проблеми. Вони не ігнорують ситуацію мовчки, адже у випадку виходу із системи це означало б сесію, яку користувач вважав би закритою.

## Транспорти {#the-transports}

`Netron.tokenTransport` за замовчуванням використовує `BearerTokenTransport`.

| Транспорт   | `usesCookies` | `extract` читає         | `issue` записує                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | заголовок `Authorization` | нічого — токени передаються в тілі |
| `cookie`    | `true`        | заголовок `Cookie`      | `Set-Cookie`, і видаляє токени з тіла |
| `composite` | `true` (коли будь-який учасник використовує cookie) | cookie або bearer для кожного запиту | обирає **один** канал на запит через `isBrowserRequest(req)`: браузерні запити (наявні `Origin` або `Sec-Fetch-Site`, або `req === undefined`) отримують лише cookie `Set-Cookie` із видаленням із тіла; небраузерні клієнти (CLI, мобільні застосунки, міжсерверна взаємодія) отримують лише тіло bearer без cookie |

`usesCookies` — це не просто декоративна властивість: **від неї залежать два middleware** — `createCsrfMiddleware` (перевірка CSRF за схемою double-submit) та `createOriginMiddleware` (перевірка списку дозволених джерел). Обидва пропускають перевірку, коли значення `false`, виходячи з того, що клієнт bearer нічого не прикріплює автоматично, а отже зловмисна сторінка не може змусити його виконати дію. Тому транспорт, який передає cookie, не оголошуючи цього, мовчки вимкнув би обидва захисти.

`CompositeTokenTransport` призначений для обслуговування **браузерів через cookie та небраузерних клієнтів (CLI, мобільних застосунків, сервісів) через bearer на одній кінцевій точці** — не для міграції наявної браузерної сторінки з bearer (браузерні запити завжди йдуть гілкою cookie і мають токени, видалені з тіла відповіді). Він повертає `usesCookies: true`, коли будь-який учасник використовує cookie, щоб захисти CSRF та походження залишалися активними.

## CSRF складається з двох частин, і обидві є необов’язковими {#csrf-is-two-pieces-and-both-are-optional}

Режим cookie не вмикає захист від CSRF сам по собі. Потрібно налаштувати дві речі, і кожна з них за замовчуванням відсутня:

1. менеджер `csrf` у `CookieTokenTransport`, який змушує `issue()` видавати CSRF cookie (доступний для читання клієнтським JS, на відміну від cookie автентифікації) під час кожного входу та оновлення, а також очищувати його під час виходу;
2. `createCsrfMiddleware(...)`, встановлений на сервері, який забезпечує перевірку double-submit на захищених RPC.

| `csrf` транспорту | middleware | результат |
| --- | --- | --- |
| задано | встановлено | захищено |
| задано | відсутній | CSRF cookie, який ніхто не перевіряє |
| відсутній | встановлено | **кожен запит з автентифікацією через cookie відхиляється** — cookie ніколи не видається для надсилання, тому перевірка завжди завершується невдачею |
| відсутній | відсутній | **захист від CSRF відсутній**, і ніщо про це не повідомляє |

Третій рядок призводить до гучної та негайної відмови, що є хорошим варіантом. Четвертий — це те, за чим варто стежити: розгортання в режимі cookie без жодної з цих частин працює бездоганно, доки хтось не спрямує на нього зловмисну сторінку.

Рішення самого middleware працюють за принципом fail-closed (відмова за замовчуванням), і є дві деталі конфігурації, які ви повинні підключити явно:

1. **Узгоджуйте `accessCookieName` у production (для обох middleware — CSRF та Origin):**
   і `createCsrfMiddleware`, і `createOriginMiddleware` за замовчуванням використовують `'omni_access'` для `accessCookieName`, тоді як `createOmniCookieTransport()` та `createOmniCompositeCookieBearer()` додають префікс до cookie у вигляді `'__Host-omni_access'` у production-режимі HTTPS лише для одного хоста. Якщо `accessCookieName` не збігається з cookie, який фактично встановлює ваш транспорт, обидва middleware трактують кожен запит як такий, що не містить cookie — **мовчки обходячи перевірки і CSRF, і Origin**. Завжди деструктуруйте `{ transport, csrf, accessCookieName }` із фабрики та передавайте те саме значення `accessCookieName` в обидва middleware:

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

   `createOriginMiddleware` приймає `OriginMiddlewareOptions`: `allowedOrigins: true | string[]`, `exempt?: string[]`, `accessCookieName?: string` (за замовчуванням `'omni_access'`), та `alwaysEnforce?: boolean`; він працює за принципом fail-closed, коли заголовок `Origin` відсутній у браузерних запитах з автентифікацією через cookie.
2. **Оголошуйте `exempt` явно:** `exempt` за замовчуванням дорівнює `[]` (жоден метод не звільнено від перевірки за замовчуванням). Явно перелічіть неавтентифіковані методи, що видають cookie (такі як вхід, оновлення та вихід), якщо вони мають приймати запити ще до існування CSRF cookie.

Зі значенням за замовчуванням `alwaysEnforce: false` запит, у якому відсутній об’єкт `Request`, отримує порожній набір заголовків (і, відповідно, не має відповідного cookie доступу), тому він іде шляхом обходу без cookie разом із клієнтами bearer та анонімними викликами; встановіть `alwaysEnforce: true`, щоб відсутній `Request` завершувався відмовою з помилкою `FORBIDDEN` та записував подію `auth.csrf_violation` у журнал (із зазначенням походження та без байтів токена). Коли cookie доступу наявний (або `alwaysEnforce: true`), невдала перевірка викидає `FORBIDDEN` і пропускає лише транспорти bearer та методи, явно перелічені в `exempt`.

## Що кожен режим очікує від клієнта {#what-each-mode-assumes-of-the-client}

Режим cookie означає, що браузер зберігає облікові дані, які JavaScript не може прочитати — у `localStorage` немає токена, який можна викрасти, і застосунку не потрібно додавати токен вручну. Натомість запит потребує захисту від CSRF, оскільки браузер тепер додає облікові дані самостійно.

Режим bearer є зворотним компромісом: клієнт відповідає за зберігання та надсилання заголовка, а перевірка CSRF не потрібна, оскільки нічого не додається автоматично.
