---
sidebar_position: 8
id: "uk/auth/token-issuance"
slug: "/uk/docs/auth/token-issuance"
title: "Видача токенів і транспорти"
description: "Оберіть, як підписаний токен потрапляє до клієнта Netron і як сервер перевіряє його під час наступних запитів."
locale: "uk"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Видача токенів і транспорти {#token-issuance-transports}

Куди потрапляють токени після успішного входу — це рішення **транспорту**, а не
сервісу. Один і той самий обробник `signin` працює незалежно від того, чи
передаються токени в тілі відповіді для збереження на стороні клієнта, чи в
`HttpOnly` cookie, яких клієнт ніколи не бачить.

Код сервісу визначає, *що* саме видавати; налаштований `ITokenTransport` вирішує,
*як* це доставляється клієнту.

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

Для конфігурацій застосунків, які використовують `@omnitron-dev/titan-auth`,
пакет також експортує `createOmniCookieTransport` і
`createOmniCompositeCookieBearer`. Кожна з цих функцій повертає
`{ transport, csrf, accessCookieName }` (негайно завершуючися помилкою, якщо в
production налаштовано `secure: false`, та автоматично додаючи префікс
`__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — у режимі production
із прив'язкою лише до хоста через HTTPS). Використовуйте `issueCookie` та
`clearCookie` для допоміжних cookie, не пов'язаних із токенами, а
`readRequestOrigin` — для перевірки походження (`origin`) вхідного запиту
всередині обробників.

## Видача {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Повертайте токени в тілі відповіді, як показано вище, навіть у режимі cookie.
**Режим cookie видаляє їх із тіла перед серіалізацією**; режим bearer залишає
тіло без змін. У цьому й полягає суть написання єдиного обробника для обох
режимів: обробник, який не повертає токени в тілі, не можна перемкнути на
bearer, а обробник без `issueTokens` не можна перемкнути на cookie.

`issueTokens` є ідемпотентною: перемагає останній виклик у межах запиту.

## Очищення {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Режим cookie надсилає `Max-Age=0` для кожного зареєстрованого cookie. У режимі
bearer ця операція нічого не робить — клієнт самостійно очищує власне сховище.

## Зворотне зчитування cookie {#reading-a-cookie-back}

`readRequestCookie(name)` зчитує значення із **заголовка `Cookie` поточного
запиту** та повертає `null`, якщо сам заголовок або відповідний cookie
відсутній. Це єдиний підтримуваний спосіб для коду сервісу отримати значення,
яке клієнт не передавав у тілі запиту:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Такий порядок резервного зчитування зроблено навмисно. Явне значення в тілі має
пріоритет, щоб той самий обробник обслуговував bearer-клієнта; натомість cookie
використовується для клієнта в режимі cookie, тіло запиту якого порожнє.

## Як визначається контекст {#how-the-context-is-found}

Обидва помічники використовують `AsyncLocalStorage` для доступу до метаданих
поточного запиту, тому метод із `@Public` **не** зобов'язаний приймати аргумент
контексту фреймворку. HTTP-транспорт відкриває цей контекст навколо кожного
виклику обробника.

Поза таким контекстом — наприклад, у модульному тесті, що напряму викликає
помічник, або в проміжному ПЗ (middleware), яке зберігає власний контекст —
передавайте контекст явно:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Виклик будь-якого з цих помічників без активного контексту й без явно
переданого контексту **викидає виняток**, вказуючи на обидва способи вирішення.
Він не ігнорує виклик мовчки, адже у випадку виходу з системи це призвело б до
того, що користувач вважатиме сесію закритою, хоча вона залишиться активною.

## Транспорти {#the-transports}

`Netron.tokenTransport` за замовчуванням використовує `BearerTokenTransport`.

| Транспорт   | `usesCookies` | `extract` зчитує        | `issue` записує                      |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | заголовок `Authorization` | нічого — токени передаються в тілі |
| `cookie`    | `true`        | заголовок `Cookie`      | `Set-Cookie` та видаляє токени з тіла |
| `composite` | `true` (коли хоча б один учасник використовує cookie) | cookie або bearer залежно від запиту | обирає **один** канал для кожного запиту через `isBrowserRequest(req)`: браузерні запити (наявний `Origin` або `Sec-Fetch-Site`, або `req === undefined`) отримують лише cookie `Set-Cookie` з видаленням токенів із тіла; небраузерні клієнти (CLI, мобільні застосунки, міжсерверна взаємодія) отримують лише bearer у тілі без cookie |

`usesCookies` — це не просто декоративна властивість: **від неї залежать два
проміжні обробники (middleware)** — `createCsrfMiddleware` (перевірка CSRF за
схемою double-submit) і `createOriginMiddleware` (перевірка за списком
дозволених джерел `origin`). Обидва пропускають перевірку, коли вона дорівнює
`false`, виходячи з того, що bearer-клієнт нічого не додає до запиту
автоматично, а отже ворожа сторінка не може змусити його виконати дію. Тому
транспорт, який передає cookie без відповідного оголошення, мовчки вимкнув би
обидва рівні захисту.

`CompositeTokenTransport` призначений для обслуговування **браузерів через cookie
та небраузерних клієнтів (CLI, мобільні застосунки, сервіси) через bearer на
одній і тій самій кінцевій точці** — а не для міграції наявної браузерної
сторінки з bearer (браузерні запити завжди йдуть гілкою cookie, а токени
видаляються з тіла відповіді). Він повертає `usesCookies: true`, щойно хоча б
один із його учасників використовує cookie, завдяки чому захист від CSRF і
перевірка origin залишаються активними.

## CSRF складається з двох частин, і обидві необов'язкові {#csrf-is-two-pieces-and-both-are-optional}

Режим cookie сам по собі не вмикає захист від CSRF. Потрібно налаштувати дві
речі, і за замовчуванням жодна з них не увімкнена:

1. менеджер `csrf` у `CookieTokenTransport`, завдяки якому `issue()` видає
   CSRF-cookie (доступний для клієнтського JS, на відміну від cookie
   автентифікації) під час кожного входу й оновлення токена та очищує його під
   час виходу;
2. `createCsrfMiddleware(...)`, встановлений на сервері, який забезпечує
   перевірку double-submit для захищених RPC.

| `csrf` транспорту | middleware | результат |
| --- | --- | --- |
| задано | встановлено | захищено |
| задано | відсутній | видається CSRF-cookie, який ніхто не перевіряє |
| відсутній | встановлено | **кожен запит із cookie-автентифікацією відхиляється** — cookie ніколи не видається для надсилання, тому перевірка завжди завершується невдачею |
| відсутній | відсутній | **захисту від CSRF немає**, і ніщо про це не попереджає |

Третій рядок призводить до негайної та явної помилки, що є добрим сценарієм. На
четвертий варто звернути особливу увагу: розгортання в режимі cookie без жодної
з цих частин працює бездоганно, доки хтось не спрямує на нього ворожу сторінку.

Рішення самого middleware працюють за принципом fail-closed (відмова за
замовчуванням), проте є дві деталі конфігурації, які ви повинні налаштувати
явно:

1. **Узгодьте `accessCookieName` у production (як для CSRF, так і для Origin middleware):**
   і `createCsrfMiddleware`, і `createOriginMiddleware` за замовчуванням
   використовують `accessCookieName` зі значенням `'omni_access'`, тоді як
   `createOmniCookieTransport()` і `createOmniCompositeCookieBearer()` додають
   префікс до імені cookie — `'__Host-omni_access'` — у режимі production через
   HTTPS із прив'язкою лише до хоста. Якщо `accessCookieName` не збігається з
   тим cookie, який фактично встановлює ваш транспорт, обидва middleware
   вважатимуть кожен запит таким, що не містить cookie — **мовчки обходячи
   перевірки як CSRF, так і Origin**. Завжди деструктуруйте
   `{ transport, csrf, accessCookieName }` з фабрики та передавайте той самий
   `accessCookieName` в обидва middleware:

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

   `createOriginMiddleware` приймає `OriginMiddlewareOptions`:
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (за замовчуванням `'omni_access'`) та
   `alwaysEnforce?: boolean`; він блокує запит за принципом fail-closed, якщо у
   браузерних запитах із cookie-автентифікацією відсутній заголовок `Origin`.
2. **Явно вкажіть `exempt`:** за замовчуванням `exempt` дорівнює `[]` (жоден
   метод не звільняється від перевірки автоматично). Явно перелічіть
   неавтентифіковані методи, що видають cookie (наприклад, вхід, оновлення
   токена та вихід), якщо вони повинні приймати запити ще до появи CSRF-cookie.

Запит, у якого відсутній об'єкт `Request`, отримує порожній набір заголовків
замість обходу перевірки; у разі провалу перевірки викидається помилка
`FORBIDDEN` і записується подія журналу `auth.csrf_violation` із зазначенням
`origin` та без байтів токена. Перевірка пропускається лише для
bearer-транспортів, методів, явно вказаних у `exempt`, а також запитів без
відповідного cookie доступу (клієнти bearer або анонімні виклики).

## Що кожен режим очікує від клієнта {#what-each-mode-assumes-of-the-client}

Режим cookie означає, що браузер зберігає облікові дані, які JavaScript не може
прочитати — у `localStorage` немає токена, який можна викрасти, і застосунку
не потрібно додавати токен вручну. Натомість запит потребує захисту від CSRF,
оскільки тепер браузер додає облікові дані самостійно.

Режим bearer — це зворотний компроміс: клієнт відповідає за зберігання токена
та надсилання заголовка, і перевірка CSRF не потрібна, оскільки нічого не
додається автоматично.
