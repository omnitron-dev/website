---
sidebar_position: 5
id: "id/testing/react"
slug: "/id/docs/testing/react"
title: "Pengujian React"
description: "Menguji komponen React yang memanggil Netron — pola TestNetronProvider."
locale: "id"
canonicalId: "testing/react"
canonicalSha256: "b7dbce9c0111b038"
---

# Pengujian React {#react-testing}

Komponen yang dibangun di atas `netron-react` memerlukan mock RPC; komponen Prism memerlukan `<PrismProvider>`. Halaman ini membahas keduanya dengan pola yang dapat diskalakan.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Provider | Kapan digunakan |
| -------- | --------------- |
| **`TestNetronProvider`** (dari `@omnitron-dev/netron-react/test`) | Pengujian single-backend |
| **`MultiBackendProvider`** (dari `@omnitron-dev/netron-react`, diberi klien mock) | Pengujian multi-backend |

`TestNetronProvider` membangun pengganti `NetronReactClient` (melalui `createTestClient`) yang mencegat panggilan RPC dan mengembalikan data yang telah disiapkan dari `mocks`-nya.

## Mock single-backend {#single-backend-mock}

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

Dua bagian:

- **`testConfig.mocks`** — array dari entri `MockResponse` (`{ service, method, response?, error?, delay? }`). Metode `invoke` milik klien uji mencocokkan pada `service.method` dan mengembalikan `response` yang telah disiapkan (atau melempar `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — membungkus komponen Anda dengan `NetronProvider` yang didukung oleh klien uji.

Untuk bercabang berdasarkan argumen panggilan, buat objek layanan dengan **`createMockService<T>(implementations)`** (metode asinkron, subset apa pun dari antarmuka tersebut) dan suntikkan sebagai layanan klien.

## Mock multi-backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Menggunakan `<MultiBackendProvider>` produksi secara langsung — berikan klien multi-backend mock yang memenuhi kontrak perutean yang sama.

## Dengan komponen Prism {#with-prism-components}

Komponen Prism memerlukan `<PrismProvider>` untuk tema + host snackbar. Bungkus sekali di batas pengujian:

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

Untuk pengujian yang menggunakan blok (`<DataGridBlock>`, `<AuthBlock>`, …), pembungkus ini wajib ada.

## Status loading + error {#loading--error-states}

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

## Asersi mutasi {#mutation-assertions}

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

`useMutation` mengekspos `isLoading` saat permintaan sedang berlangsung (bukan `isPending`), ditambah `isSuccess` / `isError` / `data`.

## Langganan {#subscriptions}

Untuk RPC streaming yang dikonsumsi oleh `useSubscription`, buat layanan yang metodenya mengembalikan async iterable dengan `createMockService`, lalu suntikkan sebagai layanan klien:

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

Generator menghasilkan setiap item secara berurutan — komponen yang menggunakan `useSubscription` melihatnya saat item tiba.

## Suspense + error boundary {#suspense--error-boundary}

Suspense adalah opsi `suspense: true` pada `useQuery` (tidak ada hook `useSuspenseQuery` terpisah) — opsi ini melempar fetch yang sedang berlangsung ke `<Suspense>` terdekat dan meneruskan error ke error boundary terdekat:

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

Pengujian Suspense + error boundary memverifikasi jalur "degradasi yang baik" (*graceful degradation*) yang dibutuhkan oleh lingkungan produksi.

## Kontrol cache {#cache-control}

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

Dengan `staleTime: 0`, setiap mount melakukan refetch — berguna untuk menguji asersi "diambil N kali" tanpa kejutan cache.

## Pola pengujian formulir {#form-testing-pattern}

Untuk formulir yang dibangun dengan `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` menyimulasikan input papan ketik / tetikus yang sebenarnya — jauh lebih andal daripada `fireEvent`.

## Pengujian perutean {#routing-tests}

Untuk komponen yang menggunakan `react-router-dom`:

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

`MemoryRouter` memungkinkan Anda mengatur URL awal dan memeriksa riwayat tanpa peramban sungguhan.

## E2E dengan Playwright {#e2e-with-playwright}

Untuk pengujian berbasis peramban:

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

Rangkaian pengujian E2E Playwright berada di `packages/prism/tests/e2e/` dan `packages/netron-browser/tests/e2e/`.

## Praktik terbaik {#best-practices}

- **Bungkus sekali di bagian paling atas.** Buat komponen `TestProviders` dengan semua provider Anda (Prism + mock Netron + Router) dan gunakan kembali.
- **Lakukan asersi melalui DOM**, bukan internal mock jika memungkinkan. `screen.getByText(...)` lebih unggul daripada `expect(mock).toHaveBeenCalled()` saat keduanya tersedia.
- **`userEvent`, bukan `fireEvent`.** Simulasi input nyata menangkap lebih banyak bug.
- **`findBy` untuk asinkron**, `getBy` untuk sinkron. Jangan gunakan `getBy` sebelum efek asinkron selesai.
- **Satu pengujian per perilaku.** Jika satu pengujian memiliki dua `expect` yang menguji dua maksud berbeda, pisahkan.

## Anti-pola {#anti-patterns}

- **Melakukan mock pada `useService` secara langsung.** Gunakan `TestNetronProvider` — ini menjaga kontrak hook secara penuh (loading, error, refetch, dll.).
- **Mengabaikan peringatan `act()`.** Peringatan tersebut berarti mekanisme batching React memberi hasil tak terduga; perbaiki pengujiannya.
- **`fetch` sungguhan dalam pengujian unit.** Gunakan `TestNetronProvider`.
- **State mock yang dibagi antar pengujian.** Panggil `mockClear()` di `beforeEach` atau buat ulang.

## Lihat juga {#see-also}

- [Ringkasan pengujian](./index.md)
- [Paket pengujian](./testing-package.md)
- [Pola integrasi](./integration.md)
- [Pengujian Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Ringkasan Prism](../frontend/prism/index.md) — Pengaturan `<PrismProvider>`
