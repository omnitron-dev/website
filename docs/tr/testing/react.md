---
sidebar_position: 5
id: "tr/testing/react"
slug: "/tr/docs/testing/react"
title: "React testi"
description: "Netron çağıran React bileşenlerinin test edilmesi — TestNetronProvider desenleri."
locale: "tr"
canonicalId: "testing/react"
canonicalSha256: "a4ff8bd964eb8404"
---

# React testi {#react-testing}

`netron-react` üzerine kurulu bileşenler RPC mock'larına, Prism
bileşenleri ise bir `<PrismProvider>` sarmalayıcısına ihtiyaç duyar. Bu sayfa,
her ikisini de ölçeklenebilir desenlerle ele alır.

## TestNetronProvider + çoklu arka uç {#testnetronprovider--multi-backend}

| Sağlayıcı | Ne zaman |
| --------- | -------- |
| **`TestNetronProvider`** (`@omnitron-dev/netron-react/test` içinden) | Tek arka uçlu testler |
| **`MultiBackendProvider`** (`@omnitron-dev/netron-react` içinden, sahte bir istemci ile beslenir) | Çoklu arka uçlu testler |

`TestNetronProvider`, RPC çağrılarını yakalayan ve `mocks` içindeki
hazır verileri döndüren bir `NetronReactClient` ikamesi oluşturur
(`createTestClient` aracılığıyla).

## Tek arka uçlu sahte istemci {#single-backend-mock}

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { UserCard } from './UserCard.js';

describe('UserCard', () => {
  it('renders user email', async () => {
    render(
      <TestNetronProvider
        testConfig={{
          mocks: [
            { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
          ],
        }}
      >
        <UserCard userId="1" />
      </TestNetronProvider>
    );

    await screen.findByText('a@b.c');
  });
});
```

İki parça:

- **`testConfig.mocks`** — `MockResponse` girdilerinden oluşan bir dizi
  (`{ service, method, response?, error?, delay? }`). Test istemcisinin
  `invoke` yöntemi `service.method` üzerinde eşleştirme yapar ve hazır
  `response` değerini döndürür (veya `error` fırlatır).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — bileşeninizi
  test istemcisiyle desteklenen bir `NetronProvider` ile sarmalar. (Bir test
  boyunca yeniden render ederken `createTestClient()` üzerinden kararlı bir
  `client` örneği geçirin; `client` parametresinin atlanması her render'da
  yeni bir istemci oluşturur ve önbellek durumunu sıfırlar.)

Çağrı argümanlarına göre dallanmak için **`createMockService<T>(implementations)`**
ile bir servis nesnesi oluşturun (asenkron yöntemler, arayüzün herhangi bir
alt kümesi) ve bir `client.invoke` geçersiz kılması üzerinden ona yönlendirin
(`NetronReactClient`, her `useService` çağrısını `client.invoke` üzerinden
yönlendirir ve bir `.service` özelliği sunmaz).

## Çoklu arka uçlu sahte istemci {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Doğrudan üretim ortamındaki `<MultiBackendProvider>` bileşenini kullanır —
aynı yönlendirme sözleşmesini karşılayan sahte bir çoklu arka uç istemcisi
sağlayın.

## Prism bileşenleriyle kullanım {#with-prism-components}

Prism bileşenleri, tema ve snackbar barındırıcısı için bir `<PrismProvider>`
gerektirir. Test sınırında bir kez sarmalayın:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

import { TestNetronProvider, type TestClientConfig }
  from '@omnitron-dev/netron-react/test';
import type { NetronReactClient } from '@omnitron-dev/netron-react';

function TestProviders({ children, testConfig, client }: {
  children: React.ReactNode;
  testConfig?: TestClientConfig;
  client?: NetronReactClient;
}) {
  return (
    <PrismProvider defaultSettings={{ mode: 'light' }}>
      <TestNetronProvider client={client} testConfig={testConfig}>
        {children}
      </TestNetronProvider>
    </PrismProvider>
  );
}

// In a test:
render(
  <TestProviders testConfig={{ mocks: [{ service: 'users', method: 'list', response: users }] }}>
    <UsersPage />
  </TestProviders>
);
```

Blokları (`<DataGridBlock>`, `<AuthBlock>`, …) kullanan testler için
bu sarmalayıcı zorunludur.

## Yükleme ve hata durumları {#loading--error-states}

```tsx
it('shows skeleton while loading', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', response: user, delay: 100 }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  expect(screen.getByTestId('skeleton')).toBeInTheDocument();
  await screen.findByText('a@b.c');
  expect(screen.queryByTestId('skeleton')).not.toBeInTheDocument();
});

it('shows error on NOT_FOUND', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' }),
        }],
      }}
    >
      <UserCard userId="missing" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## Mutasyon doğrulamaları {#mutation-assertions}

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const invite = vi.fn(async () => ({ id: 'new', email: 'x@y.z' }));
  const usersMock = createMockService<UserService>({ invite });

  const client = createTestClient();
  client.invoke = (async (_service, method, args) =>
    (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
  ) as typeof client.invoke;

  render(
    <TestProviders client={client}>
      <InviteForm />
    </TestProviders>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invite).toHaveBeenCalledWith({ email: 'x@y.z' });
  });
});
```

`useMutation`, istek devam ederken `isLoading` (`isPending` değil),
ayrıca `isSuccess` / `isError` / `data` alanlarını sunar.

## Abonelikler {#subscriptions}

`useSubscription({ event, ... })`, adlandırılmış WebSocket olaylarına
`client.subscribe(event, handler, observer?)` aracılığıyla abone olur (bir
servis yöntemindeki async iterable üzerinden değil) ve dinleyicisini yalnızca
`connection.isConnected` değeri `true` olduğunda kaydeder
(`TestNetronProvider`, `autoConnect: false` olarak ayarlar).
`useSubscription` yükleri yalnızca sunucu onayından sonra yayınladığından,
sahte bir `client.subscribe` isteğe bağlı 3. `observer` argümanını kabul
etmeli ve `act(...)` içinde olayları yaymadan önce
`observer?.onStatus?.({ status: 'accepted', generation: 1 })` çağrısını
yapmalıdır:

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { act, render, screen } from '@testing-library/react';

it('updates on subscription events', async () => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const client = createTestClient();

  vi.spyOn(client, 'getConnectionState').mockReturnValue({
    state: 'connected',
    isConnected: true,
    isConnecting: false,
    isDisconnected: false,
    reconnectAttempts: 0,
  });
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler, observer) => {
    handlers.set(event, handler);
    observer?.onStatus?.({ status: 'accepted', generation: 1 });
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.([{ type: 'created', orderId: '1' }]);
    handlers.get('orders.updated')?.([{ type: 'updated', orderId: '1', status: 'paid' }]);
  });

  await screen.findByText('1: paid');
});
```

## Suspense + hata sınırı {#suspense--error-boundary}

Suspense, `useQuery` üzerindeki `suspense: true` seçeneğidir (ayrı bir
`useSuspenseQuery` hook'u yoktur) — devam eden isteği en yakın `<Suspense>`
sınırına fırlatır ve hataları en yakın hata sınırına iletir:

```tsx
it('catches render error via boundary', async () => {
  render(
    <TestProviders
      testConfig={{
        mocks: [{ service: 'users', method: 'getUser', error: new Error('boom') }],
      }}
    >
      <ErrorBoundary fallback={() => <div>caught</div>}>
        <Suspense fallback={<div>loading</div>}>
          {/* SuspenseUserCard calls useQuery({ queryKey: [...], queryFn, suspense: true }) or users.getUser.useQuery([userId], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Suspense + hata sınırı testleri, üretimin ihtiyaç duyduğu "zarif
bozulma" (graceful degradation) yolunu doğrular.

## Önbellek kontrolü {#cache-control}

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { NetronProvider } from '@omnitron-dev/netron-react';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache via `defaults`
});

render(
  <NetronProvider client={client}>
    <App />
  </NetronProvider>
);
```

`defaults.staleTime: 0` ile her mount işleminde yeniden veri çekilir —
önbellek sürprizleri olmadan "N kez çekildi" doğrulamaları yapmak için
kullanışlıdır.

## Ek `@omnitron-dev/netron-react/test` dışa aktarımları {#additional-test-exports}

`TestNetronProvider`, `createTestClient` ve `createMockService` yanında,
`/test` alt yolu şunları da dışa aktarır:

- `createWrapper(client?, testConfig?)` — `TestNetronProvider` etrafında bir `renderHook` sarmalayıcısı döndürür.
- `createQueryKey(...parts)` — izole test anahtarları için `['test', ...parts]` döndürür (başına `'test'` eklediği için `useService`'in `[serviceName, methodName, ...args]` önbellek anahtarlarıyla eşleşmez).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — sorgu sonucu durumu doğrulamaları.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — hafif zamanlayıcı yardımcıları (not: `waitForQuery` bir yoklama döngüsü yerine sabit bir gecikmedir ve `advanceTimersAndFlush` / `nextTick` ise `setTimeout(resolve, 0)` bekler; bu nedenle `vi.useFakeTimers()` etkin olduğunda Testing Library'nin `waitFor` ve Vitest'in `vi.advanceTimersByTimeAsync(ms)` yöntemlerini tercih edin).

## Form test deseni {#form-testing-pattern}

`<Field>` + `SchemaProvider` ile oluşturulan formlar için:

```tsx
import { userEvent } from '@testing-library/user-event';

it('validates email on blur', async () => {
  const user = userEvent.setup();

  render(<TestProviders><SignInForm /></TestProviders>);

  const email = screen.getByLabelText('Email');
  await user.type(email, 'not-an-email');
  await user.tab();                              // blur

  await screen.findByText(/invalid email/i);
});

it('submits on Enter', async () => {
  const onSubmit = vi.fn();
  render(<TestProviders><SignInForm onSubmit={onSubmit} /></TestProviders>);

  await userEvent.type(screen.getByLabelText('Email'),    'a@b.c');
  await userEvent.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');

  await waitFor(() => {
    expect(onSubmit).toHaveBeenCalledWith({ email: 'a@b.c', password: 'correct-horse' });
  });
});
```

`@testing-library/user-event` gerçek klavye / fare girdilerini simüle
eder — `fireEvent` kullanımından çok daha güvenilirdir.

## Yönlendirme testleri {#routing-tests}

`react-router-dom` kullanan bileşenler için:

```tsx
import { MemoryRouter } from 'react-router-dom';

render(
  <MemoryRouter initialEntries={['/users/u_42']}>
    <TestProviders testConfig={{ mocks: [{ service: 'users', method: 'getUser', response: user }] }}>
      <Routes>
        <Route path="/users/:id" element={<UserPage />} />
      </Routes>
    </TestProviders>
  </MemoryRouter>
);
```

`MemoryRouter`, gerçek bir tarayıcı olmadan başlangıç URL'sini ayarlamanızı
ve geçmişi incelemenizi sağlar.

## Playwright ile uçtan uca (E2E) testler {#e2e-with-playwright}

Tarayıcı tabanlı testler için:

```typescript
// e2e/sign-in.spec.ts
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('http://localhost:5173');
});

test('signs in', async ({ page }) => {
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Playwright E2E paketleri `packages/prism/tests/e2e/` ve `packages/netron-browser/tests/e2e/` konumlarında bulunur.

## En iyi uygulamalar {#best-practices}

- **En üstte bir kez sarmalayın.** Tüm sağlayıcılarınızı (Prism +
  Netron mock'ları + Router) içeren bir `TestProviders` bileşeni
  oluşturun ve onu yeniden kullanın.
- **Mümkün olduğunda mock iç detayları yerine DOM üzerinden doğrulayın.**
  Her ikisi de mevcut olduğunda `screen.getByText(...)`,
  `expect(mock).toHaveBeenCalled()` ifadesinden daha iyidir.
- **`fireEvent` değil, `userEvent` kullanın.** Gerçek girdi simülasyonu
  daha fazla hatayı yakalar.
- **Asenkron işlemler için `findBy`, senkron işlemler için `getBy` kullanın.**
  Asenkron bir etki çözümlenmeden önce `getBy` kullanmayın.
- **Her testte tek bir davranış.** Bir testte iki farklı niyeti doğrulayan
  iki `expect` varsa, testi bölün.

## Kaçınılması gereken desenler {#anti-patterns}

- **`useService` hook'unu doğrudan mock'lamak.** `TestNetronProvider`
  kullanın — tam hook sözleşmesini (yükleme, hata, yeniden çekme vb.)
  korur.
- **`act()` uyarılarını görmezden gelmek.** Bunlar React'in toplu
  güncellemelerinin (batching) sizi şaşırttığı anlamına gelir; testi düzeltin.
- **Birim testlerinde gerçek `fetch` kullanmak.** `TestNetronProvider` kullanın.
- **Testler arasında paylaşılan mock durumu.** `beforeEach` içinde
  `mockClear()` çağırın veya yeniden oluşturun.

## Ayrıca bakınız {#see-also}

- [Test genel bakışı](./index.md)
- [Test paketi](./testing-package.md)
- [Entegrasyon desenleri](./integration.md)
- [Netron React testi](../frontend/netron/testing.md) — `TestNetronProvider` API
- [Prism genel bakışı](../frontend/prism/index.md) — `<PrismProvider>` bağlantısı
