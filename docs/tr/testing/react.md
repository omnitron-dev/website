---
sidebar_position: 5
id: "tr/testing/react"
slug: "/tr/docs/testing/react"
title: "React testleri"
description: "Netron çağrısı yapan React bileşenlerini test etme — TestNetronProvider kalıpları."
locale: "tr"
canonicalId: "testing/react"
canonicalSha256: "b7dbce9c0111b038"
---

# React testleri {#react-testing}

`netron-react` üzerine kurulan bileşenler RPC mock'larına; Prism bileşenleri ise bir `<PrismProvider>` sarmalayıcısına ihtiyaç duyar. Bu sayfa her ikisini de ölçeklenebilir kalıplarla ele alır.

## TestNetronProvider + çoklu backend {#testnetronprovider--multi-backend}

| Sağlayıcı | Ne zaman |
| -------- | ---- |
| **`TestNetronProvider`** (`@omnitron-dev/netron-react/test` içinden) | Tekli backend testleri |
| **`MultiBackendProvider`** (`@omnitron-dev/netron-react` içinden, mock istemci ile beslenir) | Çoklu backend testleri |

`TestNetronProvider`, RPC çağrılarını yakalayıp `mocks` içindeki hazır verileri döndüren bir `NetronReactClient` vekili oluşturur (`createTestClient` aracılığıyla).

## Tekli backend mock {#single-backend-mock}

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

İki temel parça:

- **`testConfig.mocks`** — `MockResponse` girdilerinden oluşan bir dizi (`{ service, method, response?, error?, delay? }`). Test istemcisinin `invoke` metodu `service.method` üzerinde eşleşme yapar ve hazır `response` değerini döndürür (veya `error` fırlatır).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — bileşeninizi test istemcisiyle desteklenen bir `NetronProvider` ile sarmalar.

Çağrı argümanlarına göre dallanma yapmak için **`createMockService<T>(implementations)`** (asenkron metotlar, arayüzün herhangi bir alt kümesi) ile bir servis nesnesi oluşturun ve bunu istemcinin servisi olarak enjekte edin.

## Çoklu backend mock {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Üretimdeki `<MultiBackendProvider>` bileşenini doğrudan kullanır — aynı yönlendirme sözleşmesini karşılayan bir mock çoklu backend istemcisi sağlamanız yeterlidir.

## Prism bileşenleriyle birlikte {#with-prism-components}

Prism bileşenleri tema ve snackbar barındırıcısı için bir `<PrismProvider>` gerektirir. Test sınırında bir kez sarmalayın:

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
  client.service = (() => usersMock) as never;   // inject the mock service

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

`useMutation`, istek sürerken `isLoading` (`isPending` değil) durumunu ve buna ek olarak `isSuccess` / `isError` / `data` alanlarını sunar.

## Abonelikler {#subscriptions}

`useSubscription` tarafından tüketilen akış (streaming) RPC'leri için `createMockService` ile metodu asenkron bir yinelenebilir (async iterable) döndüren bir servis oluşturun, ardından bunu istemcinin servisi olarak enjekte edin:

```tsx
import { createTestClient, createMockService } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

it('updates on stream events', async () => {
  const orders = createMockService<OrderService>({
    watchAll: async function* () {
      yield { type: 'created', orderId: '1' };
      yield { type: 'updated', orderId: '1', status: 'paid' };
    },
  });

  const client = createTestClient();
  client.service = (() => orders) as never;

  render(
    <TestProviders client={client}>
      <OrderStream />
    </TestProviders>
  );

  await screen.findByText('1: created');
  await screen.findByText('1: paid');
});
```

Üreteç (generator) her öğeyi sırayla üretir — `useSubscription` kullanan bileşenler öğeleri geldikçe görür.

## Suspense + hata sınırı {#suspense--error-boundary}

Suspense, `useQuery` üzerindeki `suspense: true` seçeneğidir (ayrı bir `useSuspenseQuery` hook'u yoktur) — devam eden veri çekme işlemini en yakın `<Suspense>` bileşenine fırlatır ve hataları en yakın hata sınırına (error boundary) iletir:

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
          {/* SuspenseUserCard calls useQuery([...], { suspense: true }) */}
          <SuspenseUserCard userId="1" />
        </Suspense>
      </ErrorBoundary>
    </TestProviders>
  );

  await waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

Suspense + hata sınırı testleri, üretim ortamının ihtiyaç duyduğu "kontrollü bozulma" (graceful degradation) akışını doğrular.

## Önbellek kontrolü {#cache-control}

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { NetronProvider } from '@omnitron-dev/netron-react';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { cache: { staleTime: 0, cacheTime: 0 } },   // disable cache
});

render(
  <NetronProvider client={client}>
    <App />
  </NetronProvider>
);
```

`staleTime: 0` ile her mount işleminde veri yeniden çekilir — önbellek sürprizleri olmadan "N kez çekildi" doğrulamaları yapmak için kullanışlıdır.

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

`@testing-library/user-event` gerçek klavye / fare girişini simüle eder — `fireEvent` yönteminden çok daha güvenilirdir.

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

Playwright E2E test paketleri `packages/prism/tests/e2e/` ve `packages/netron-browser/tests/e2e/` dizinlerinde yer alır.

## En iyi uygulamalar {#best-practices}

- **En üstte bir kez sarmalayın.** Tüm sağlayıcılarınızı (Prism + Netron mock'ları + Router) içeren bir `TestProviders` bileşeni oluşturun ve bunu yeniden kullanın.
- **Mümkün olduğunca mock iç yapıları yerine DOM üzerinden doğrulama yapın.** Her ikisi de mevcut olduğunda `screen.getByText(...)`, `expect(mock).toHaveBeenCalled()` çağrısından daha iyidir.
- **`fireEvent` değil, `userEvent` kullanın.** Gerçek giriş simülasyonu daha fazla hatayı yakalar.
- **Asenkron için `findBy`, senkron için `getBy` kullanın.** Asenkron bir etki çözümlenmeden önce `getBy` kullanmayın.
- **Davranış başına tek test.** Bir testte iki farklı amacı doğrulayan iki `expect` varsa, testi bölün.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`useService` hook'unu doğrudan mock'lamak.** `TestNetronProvider` kullanın — tüm hook sözleşmesini (loading, error, refetch vb.) korur.
- **`act()` uyarılarını görmezden gelmek.** Bu uyarılar React'in toplu güncelleme (batching) davranışının sizi şaşırttığı anlamına gelir; testi düzeltin.
- **Birim testlerinde gerçek `fetch` kullanmak.** `TestNetronProvider` kullanın.
- **Testler arasında paylaşılan mock durumu.** `beforeEach` içinde `mockClear()` çağırın veya yeniden oluşturun.

## Ayrıca bakınız {#see-also}

- [Testlere genel bakış](./index.md)
- [Testing paketi](./testing-package.md)
- [Entegrasyon kalıpları](./integration.md)
- [Netron React testleri](../frontend/netron/testing.md) — `TestNetronProvider` API'si
- [Prism'e genel bakış](../frontend/prism/index.md) — `<PrismProvider>` bağlantısı
