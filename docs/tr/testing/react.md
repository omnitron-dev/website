---
sidebar_position: 5
id: "tr/testing/react"
slug: "/tr/docs/testing/react"
title: "React testi"
description: "Netron çağıran React bileşenlerini test etme — TestNetronProvider kalıpları."
locale: "tr"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# React testi {#react-testing}

`netron-react` üzerine kurulu bileşenler için RPC mock'ları gerekir; Prism bileşenleri ise bir `<PrismProvider>` gerektirir. Bu sayfa, her ikisini de ölçeklenebilir kalıplarla ele alır.

## TestNetronProvider + çoklu arka uç {#testnetronprovider--multi-backend}

| Sağlayıcı | Ne zaman |
| --------- | -------- |
| **`TestNetronProvider`** (`@omnitron-dev/netron-react/test` içinden) | Tek arka uçlu testler |
| **`MultiBackendProvider`** (`@omnitron-dev/netron-react` içinden, mock istemci ile beslenir) | Çok arka uçlu testler |

`TestNetronProvider`, RPC çağrılarını yakalayan ve `mocks` içindeki hazır verileri döndüren bir `NetronReactClient` muadili (`createTestClient` aracılığıyla) oluşturur.

## Tek arka uçlu mock {#single-backend-mock}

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

- **`testConfig.mocks`** — `MockResponse` girdilerinden oluşan bir dizi (`{ service, method, response?, error?, delay? }`). Test istemcisinin `invoke` metodu `service.method` üzerinde eşleşme yapar ve hazır `response` değerini döndürür (veya `error` fırlatır).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — bileşeninizi test istemcisiyle desteklenen bir `NetronProvider` ile sarmalar. (Bir test boyunca yeniden render ederken `createTestClient()` üzerinden kararlı bir `client` örneği geçirin; `client` belirtilmemesi her render'da yeni bir istemci oluşturur ve önbellek durumunu sıfırlar.)

Çağrı argümanlarına göre dallanmak için **`createMockService<T>(implementations)`** ile bir servis nesnesi oluşturun (asenkron metotlar, arayüzün herhangi bir alt kümesi) ve bir `client.invoke` geçersiz kılmasından buraya yönlendirin (`NetronReactClient`, her `useService` çağrısını `client.invoke` üzerinden yönlendirir ve bir `.service` özelliği sunmaz).

## Çok arka uçlu mock {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Doğrudan üretim `<MultiBackendProvider>` bileşenini kullanır — aynı yönlendirme sözleşmesini karşılayan bir mock çok arka uçlu istemci sağlayın.

## Prism bileşenleri ile {#with-prism-components}

Prism bileşenleri, tema + snackbar barındırıcısı için bir `<PrismProvider>` gerektirir. Test sınırında bir kez sarmalayın:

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

Blokları (`<DataGridBlock>`, `<AuthBlock>`, …) kullanan testler için bu sarmalayıcı zorunludur.

## Yükleme + hata durumları {#loading--error-states}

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

`useMutation`, istek sürerken `isLoading` (`isPending` değil) değerini ve ayrıca `isSuccess` / `isError` / `data` alanlarını sunar.

## Abonelikler {#subscriptions}

`useSubscription({ event, ... })`, adlandırılmış WebSocket olaylarına `client.subscribe(event, handler)` aracılığıyla abone olur (bir servis metodunda asenkron yinelenebilir değil) ve dinleyicisini yalnızca `connection.isConnected` değeri `true` olduğunda kaydeder (`TestNetronProvider`, `autoConnect: false` olarak ayarlar). Bir abonelik bileşenini test etmek için bağlı bir test istemcisinde `client.subscribe` metodunu mock'layın ve test olaylarını `act(...)` içinde yayınlayın:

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
  vi.spyOn(client, 'subscribe').mockImplementation((event, handler) => {
    handlers.set(event, handler);
    return () => { handlers.delete(event); };
  });

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  act(() => {
    handlers.get('orders.updated')?.({ type: 'created', orderId: '1' });
    handlers.get('orders.updated')?.({ type: 'updated', orderId: '1', status: 'paid' });
  });

  await screen.findByText('1: paid');
});
```

## Suspense + hata sınırı {#suspense--error-boundary}

Suspense, `useQuery` üzerindeki `suspense: true` seçeneğidir (ayrı bir `useSuspenseQuery` hook'u yoktur) — devam eden getirme işlemini en yakın `<Suspense>` bileşenine fırlatır ve hataları en yakın hata sınırına (error boundary) iletir:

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

Suspense + hata sınırı testleri, üretimin ihtiyaç duyduğu "zarif bozulma" (graceful degradation) yolunu doğrular.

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

`defaults.staleTime: 0` ile her mount işleminde yeniden veri çekilir — önbellek sürprizleri olmadan "N kez çekildi" doğrulaması yapmak için kullanışlıdır.

## Ek `@omnitron-dev/netron-react/test` dışa aktarımları {#additional-test-exports}

`TestNetronProvider`, `createTestClient` ve `createMockService` dışında `/test` alt yolu şunları da dışa aktarır:

- `createWrapper(client?, testConfig?)` — `TestNetronProvider` etrafında bir `renderHook` sarmalayıcısı döndürür.
- `createQueryKey(...parts)` — izole test anahtarları için `['test', ...parts]` döndürür (başına `'test'` eklediği için `useService`'in `[serviceName, methodName, ...args]` önbellek anahtarlarıyla eşleşmez).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — sorgu sonucu durum doğrulamaları.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — hafif zamanlayıcı yardımcıları (not: `waitForQuery` bir yoklama döngüsü yerine sabit bir gecikmedir ve `advanceTimersAndFlush` / `nextTick`, `setTimeout(resolve, 0)` bekler; bu nedenle `vi.useFakeTimers()` etkinken Testing Library'nin `waitFor` ve Vitest'in `vi.advanceTimersByTimeAsync(ms)` fonksiyonlarını tercih edin).

## Form test kalıbı {#form-testing-pattern}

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

`@testing-library/user-event` gerçek klavye / fare girdisini simüle eder — `fireEvent`'ten çok daha güvenilirdir.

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

`MemoryRouter`, gerçek bir tarayıcı olmadan başlangıç URL'sini ayarlamanıza ve geçmişi incelemenize olanak tanır.

## Playwright ile E2E {#e2e-with-playwright}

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

Playwright E2E paketleri `packages/prism/tests/e2e/` ve `packages/netron-browser/tests/e2e/` dizinlerinde bulunur.

## En iyi uygulamalar {#best-practices}

- **En üstte bir kez sarmalayın.** Tüm sağlayıcılarınızı (Prism + Netron mock'ları + Router) içeren bir `TestProviders` bileşeni oluşturun ve bunu yeniden kullanın.
- **Mümkün olduğunda mock iç ayrıntıları yerine DOM üzerinden doğrulama yapın.** Her ikisi de mevcut olduğunda `screen.getByText(...)`, `expect(mock).toHaveBeenCalled()` çağrısından daha iyidir.
- **`fireEvent` değil, `userEvent`.** Gerçek girdi simülasyonu daha fazla hatayı yakalar.
- **Asenkron için `findBy`, senkron için `getBy`.** Asenkron bir etki çözümlenmeden önce `getBy` kullanmayın.
- **Davranış başına bir test.** Bir testte iki farklı amacı doğrulayan iki `expect` varsa onu bölün.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`useService`'i doğrudan mock'lamak.** `TestNetronProvider` kullanın — tam hook sözleşmesini (yükleme, hata, yeniden çekme vb.) korur.
- **Görmezden gelinen `act()` uyarıları.** React'in toplu güncellemesinin (batching) sizi şaşırttığı anlamına gelir; testi düzeltin.
- **Birim testlerinde gerçek `fetch`.** `TestNetronProvider` kullanın.
- **Testler arasında paylaşılan mock durumu.** `beforeEach` içinde `mockClear()` çağırın veya yeniden oluşturun.

## Ayrıca bakınız {#see-also}

- [Test genel bakışı](./index.md)
- [Test paketi](./testing-package.md)
- [Entegrasyon kalıpları](./integration.md)
- [Netron React testi](../frontend/netron/testing.md) — `TestNetronProvider` API'si
- [Prism genel bakışı](../frontend/prism/index.md) — `<PrismProvider>` bağlantısı
