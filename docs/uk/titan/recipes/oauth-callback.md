---
sidebar_position: 8
id: "uk/titan/recipes/oauth-callback"
slug: "/uk/docs/titan/recipes/oauth-callback"
title: "Зворотний виклик OAuth"
description: "Межі стану OAuth та сесії на боці застосунку навколо примітивів автентифікації Titan."
locale: "uk"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# Зворотний виклик OAuth {#oauth-callback}

Titan надає базові компоненти для перевірки JWT, підписаних токенів ресурсів, обмеження частоти запитів і зберігання даних. Він не реалізує повноцінний OAuth-клієнт або сховище одноразового стану OAuth. На цій сторінці описано межі відповідальності застосунку навколо цих примітивів: самого лише імпортування модулів недостатньо для побудови працездатного та захищеного від повторного відтворення сценарію входу.

## Загальна схема {#shape}

- Згенеруйте випадкове значення state та верифікатор PKCE; у запиті на авторизацію передавайте лише challenge.
- Прив'яжіть state до браузера або сесії, які ініціювали запит, і споживайте його атомарно з перевіркою терміну дії.
- Обміняйте код у налаштованого провайдера; перевірте токен ідентифікації за ключами та твердженнями (claims) цього провайдера.
- Створіть локальну сесію через підсистему керування сесіями застосунку та обрану політику cookie.

У `titan-cache` немає атомарного API для перевірки та споживання (compare-and-consume). Окремі виклики `get` і `delete` схильні до стану гонитви (race condition) і не прив'язують запит до браузера. Підписаний токен ресурсу має термін дії та унікальний ідентифікатор, але не має вбудованого сховища для одноразового споживання.

## Архітектура {#architecture}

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

## Налаштування {#setup}

Налаштуйте верифікатор JWT відповідно до фактичного алгоритму провайдера, URL-адреси JWKS, видавця (issuer) та аудиторії (audience). Симетричний секрет локальної сесії не є ключем перевірки зовнішнього провайдера. Не використовуйте одну конфігурацію верифікатора повторно для непов'язаних видавців або аудиторій.

Застосунок також забезпечує авторитетне сховище стану з атомарним споживанням, HTTP-маршрути й cookie, конфігурацію провайдера, обмін токенів і створення локальної сесії. Зберігайте стан у спільному сховищі, якщо зворотні виклики можуть надходити на іншу репліку. Кеш LRU може витіснити стан і не гарантує атомарного споживання між репліками.

Застосовуйте обмеження частоти запитів безпосередньо до фактичних обробників HTTP/RPC. Сама лише реєстрація `TitanRateLimitModule` не захищає неінструментовану кінцеву точку.

## Реалізація {#implementation}

Генерація PKCE реалізується в коді застосунку за допомогою криптографічних примітивів Node:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

Нижче наведено **контракт, який належить застосунку**, а не експорт із Titan:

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

Реалізуйте й протестуйте цю атомарну операцію в обраній базі даних або скрипті Redis. Обробник зворотного виклику відхиляє запит за відсутності результату ще до обміну токена. Ні послідовні виклики `get` і `delete`, ні `createSignedToken` не реалізують цей контракт.

Після обміну перевірте токен ідентифікації провайдера та специфічні для застосунку твердження (claims), перш ніж видавати локальну сесію. `JWTService.createSignedToken` підписує корисне навантаження ресурсу (`resourceId`, `resourcePath`, `operation`, необов'язковий `transform`); це не загальний API для входу або видачі сесій. Якщо застосунок використовує початкове посилання (bootstrap link), він має додатково зберігати й атомарно споживати його одноразовий дозвіл (grant). Короткий термін дії сам по собі не запобігає повторному використанню.

## Нотатки щодо взаємодії модулів {#cross-module-wiring-notes}

| Аспект | Межа відповідальності |
| --- | --- |
| Стан (state) і PKCE | Генерація на боці застосунку, прив'язка до браузера, спільний термін дії та атомарне споживання |
| JWT провайдера | `JWTService.verify` із ключами, видавцем та аудиторією конкретного провайдера; повна логіка OAuth-клієнта залишається в коді застосунку |
| Кешування стану | TTL кешу та `get`/`delete` не забезпечують одноразового використання |
| Підписаний токен ресурсу | Підпис і термін дії, а не створення сесії чи запобігання повторному відтворенню |
| Обмеження частоти запитів | Застосовується до фактичних обробників запуску та зворотного виклику |
| Сесія | Підсистема керування сесіями застосунку перевіряє ідентичність і створює або відкликає сесію |
| Токени оновлення (refresh tokens) | Зберігаються у захищеному серверному сховищі застосунку |

## Контрольний список для продакшену {#production-checklist}

- Протестуйте конкурентні зворотні виклики: лише один із них може спожити той самий стан, прив'язаний до браузера.
- Відхиляйте прострочений стан та зворотний виклик з іншого браузера або сесії, що не ініціювали запит.
- Перевіряйте токен ідентифікації обраного провайдера перед створенням локальної сесії.
- Зберігайте URI переспрямування та кінцеві точки провайдера у довіреній конфігурації застосунку.
- Перевірте маршрутизацію зворотних викликів і збереження стану між репліками та перезапусками.
- Якщо ви використовуєте одноразові початкові дозволи (bootstrap grants), протестуйте атомарне споживання та відхилення повторного використання окремо від перевірки підпису.

## Дивіться також {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT та підписані URL-адреси
- [`titan-cache`](../modules/cache.mdx) — зберігання стану
- [`titan-ratelimit`](../modules/ratelimit.mdx) — захист обох кінцевих точок
- [Стек API-сервісу](./api-service.md) — що виконується після автентифікації користувача
