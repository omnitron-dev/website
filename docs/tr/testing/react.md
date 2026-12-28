---
sidebar_position: 5
id: "tr/testing/react"
slug: "/tr/docs/testing/react"
title: "React testleri"
description: "Netron çağrısı yapan React bileşenlerinin test edilmesi — TestNetronProvider kalıpları."
locale: "tr"
canonicalId: "testing/react"
canonicalSha256: "4ed7376f317035a1"
---

# React testleri {#react-testing}

`netron-react` üzerine kurulu bileşenler RPC mock'larına; Prism
bileşenleri ise bir `<PrismProvider>` sarmalayıcısına ihtiyaç duyar. Bu sayfa her ikisini de
ölçeklenebilen kalıplarla ele alır.

## TestNetronProvider + çoklu backend {#testnetronprovider--multi-backend}

| Sağlayıcı | Ne zaman |
| -------- | ---- |
| **`TestNetronProvider`** (`@omnitron-dev/netron-react/test` içinden) | Tek backend testleri |
| **`MultiBackendProvider`** (`@omnitron-dev/netron-react` içinden, bir mock istemci ile beslenir) | Çoklu backend testleri |

`TestNetronProvider`, RPC çağrılarını yakalayıp `mocks` içindeki hazır verileri döndüren bir `NetronReactClient` muadili
(`createTestClient` aracılığıyla) oluşturur.

## Tek backend mock {#single-backend-mock}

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
  (`{ service, method, response?, error?, delay? }`). Test
  istemcisinin `invoke` yöntemi `service.method` üzerinde eşleştirme yapar ve
  hazır `response` değerini döndürür (veya `error` fırlatır).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — bileşeninizi
  test istemcisiyle desteklenen bir `NetronProvider` ile sarmalar.

Çağrı argümanlarına göre dallanmak için **`createMockService<T>(implementations)`** ile
bir servis nesnesi oluşturun (asenkron metotlar, arayüzün herhangi bir alt kümesi)
ve bunu istemcinin servisi olarak enjekte edin.

## Çoklu backend mock {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Doğrudan üretim ortamındaki `<MultiBackendProvider>` bileşenini kullanır — aynı yönlendirme
sözleşmesini karşılayan bir mock çoklu backend istemcisi sağlayın.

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

`useMutation`, istek sürerken `isLoading` (`isPending` değil)
özelliğinin yanı sıra `isSuccess` / `isError` / `data` alanlarını sunar.

## Abonelikler {#subscriptions}

`useSubscription` tarafından tüketilen akış (streaming) RPC'leri için, `createMockService` ile
metodu bir asenkron yinelenebilir (async iterable) döndüren bir servis oluşturun
ve bunu istemcinin servisi olarak enjekte edin:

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

Üreteç her öğeyi sırayla üretir — `useSubscription` kullanan
bileşenler öğeleri geldikçe görür.

## Suspense + hata sınırı {#suspense--error-boundary}

Suspense, `useQuery` üzerindeki `suspense: true` seçeneğidir (ayrı bir
`useSuspenseQuery` hook'u yoktur) — devam eden getirme işlemini en yakın `<Suspense>`
bileşenine fırlatır ve hataları en yakın hata sınırına (error boundary) iletir:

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

Suspense + hata sınırı testleri, üretim ortamının ihtiyaç duyduğu
"kademeli bozulma" (graceful degradation) yolunu doğrular.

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

`defaults.staleTime: 0` ile her mount işleminde yeniden getirme yapılır — önbellek
sürprizleri olmadan "N kez getirildi" doğrulamaları yapmak için kullanışlıdır.

## Ek `@omnitron-dev/netron-react/test` dışa aktarımları {#additional-test-exports}

`TestNetronProvider`, `createTestClient` ve `createMockService` dışında `/test`
alt yolu şunları da dışa aktarır:

- `createWrapper(client?, testConfig?)` — `TestNetronProvider` etrafında bir `renderHook` sarmalayıcısı döndürür.
- `createQueryKey(service, method, ...args)` — önbellek doğrulamaları için normalize edilmiş sorgu anahtarları oluşturur.
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — sorgu sonucu durumu doğrulamaları.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — hafif zamanlayıcı yardımcıları (not: `waitForQuery` bir yoklama döngüsü değil sabit bir gecikmedir ve `advanceTimersAndFlush` / `nextTick` `setTimeout(resolve, 0)` bekler; bu nedenle `vi.useFakeTimers()` etkinken Testing Library'nin `waitFor` ve Vitest'in `vi.advanceTimersByTimeAsync(ms)` yöntemlerini tercih edin).

## Form test kalıbı {#form-testing-pattern}

`<Field>` + `SchemaProvider` ile oluşturulmuş formlar için:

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

`@testing-library/user-event` gerçek klavye / fare girdisini
simüle eder — `fireEvent` yönteminden çok daha güvenilirdir.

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

`MemoryRouter`, gerçek bir tarayıcı olmadan başlangıç URL'sini ayarlamanıza ve
geçmişi incelemenize olanak tanır.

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

Playwright E2E paketleri `packages/prism/tests/e2e/` ve `packages/netron-browser/tests/e2e/` konumlarında bulunur.

## En iyi uygulamalar {#best-practices}

- **En üstte bir kez sarmalayın.** Tüm sağlayıcılarınızı (Prism + Netron mock'ları + Router)
  içeren bir `TestProviders` bileşeni oluşturun ve bunu yeniden kullanın.
- **Mümkün olduğunca mock iç ayrıntıları yerine DOM üzerinden doğrulama yapın.**
  Her ikisi de mevcut olduğunda `screen.getByText(...)`, `expect(mock).toHaveBeenCalled()`
  ifadesinden daha iyidir.
- **`fireEvent` değil, `userEvent` kullanın.** Gerçek girdi simülasyonu
  daha fazla hatayı yakalar.
- **Asenkron işlemler için `findBy`, senkron işlemler için `getBy`.** Bir asenkron
  etki tamamlanmadan `getBy` kullanmayın.
- **Davranış başına bir test.** Bir testte iki farklı niyeti doğrulayan iki `expect`
  varsa, testi bölün.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`useService` hook'unu doğrudan mock'lamak.** `TestNetronProvider` kullanın —
  tam hook sözleşmesini (yükleme, hata, yeniden getirme vb.) korur.
- **`act()` uyarılarını görmezden gelmek.** Bu uyarılar React'in toplu
  güncellemesinin (batching) sizi şaşırttığı anlamına gelir; testi düzeltin.
- **Birim testlerinde gerçek `fetch` kullanmak.** `TestNetronProvider` kullanın.
- **Testler arasında paylaşılan mock durumu.** `beforeEach` içinde `mockClear()`
  çağırın veya yeniden oluşturun.

## Ayrıca bakınız {#see-also}

- [Testlere genel bakış](./index.md)
- [Testing paketi](./testing-package.md)
- [Entegrasyon kalıpları](./integration.md)
- [Netron React testleri](../frontend/netron/testing.md) — `TestNetronProvider` API'si
- [Prism'e genel bakış](../frontend/prism/index.md) — `<PrismProvider>` bağlantısı
