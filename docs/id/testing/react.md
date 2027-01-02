---
sidebar_position: 5
id: "id/testing/react"
slug: "/id/docs/testing/react"
title: "Pengujian React"
description: "Menguji komponen React yang memanggil Netron — pola TestNetronProvider."
locale: "id"
canonicalId: "testing/react"
canonicalSha256: "62635b61b63e3dfe"
---

# Pengujian React {#react-testing}

Komponen yang dibangun di atas `netron-react` memerlukan mock RPC; komponen
Prism memerlukan `<PrismProvider>`. Halaman ini membahas keduanya dengan
pola yang dapat diskalakan.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Provider | Kapan digunakan |
| -------- | --------------- |
| **`TestNetronProvider`** (dari `@omnitron-dev/netron-react/test`) | Pengujian single-backend |
| **`MultiBackendProvider`** (dari `@omnitron-dev/netron-react`, diberi mock client) | Pengujian multi-backend |

`TestNetronProvider` membangun pengganti `NetronReactClient`
(melalui `createTestClient`) yang mencegat panggilan RPC dan mengembalikan
data tiruan dari `mocks` miliknya.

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

Dua bagian utama:

- **`testConfig.mocks`** — array berisi entri `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Metode `invoke`
  pada test client mencocokkan berdasarkan `service.method` dan mengembalikan
  `response` tiruan (atau melempar `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — membungkus komponen
  Anda dengan `NetronProvider` yang didukung oleh test client. (Berikan instance
  `client` yang stabil dari `createTestClient()` saat melakukan render ulang di dalam
  pengujian; mengabaikan `client` akan membuat client baru di setiap render dan
  mengatur ulang state cache.)

Untuk membuat percabangan berdasarkan argumen panggilan, bangun objek layanan dengan
**`createMockService<T>(implementations)`** (metode asinkron, subset apa pun
dari antarmuka) dan arahkan panggilan ke sana dari override `client.invoke`
(`NetronReactClient` juga mengekspos `client.service<T>()` untuk panggilan langsung,
sedangkan `useService()` merutekan setiap panggilan melalui `client.invoke` alih-alih
memanggil `client.service()`).

## Mock multi-backend {#multi-backend-mock}

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Menggunakan `<MultiBackendProvider>` produksi secara langsung — berikan
mock multi-backend client yang memenuhi kontrak perutean yang sama.

## Dengan komponen Prism {#with-prism-components}

Komponen Prism memerlukan `<PrismProvider>` untuk tema dan host
snackbar. Bungkus satu kali pada batas pengujian:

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

Untuk pengujian yang menggunakan blok (`<DataGridBlock>`, `<AuthBlock>`, …),
pembungkus ini bersifat wajib.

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

`useMutation` mengekspos `isLoading` saat permintaan sedang berlangsung (bukan
`isPending`), beserta `isSuccess` / `isError` / `data`.

## Langganan {#subscriptions}

`useSubscription({ event, ... })` berlangganan event WebSocket bernama melalui
`client.subscribe(event, handler, observer?)` (bukan async iterable pada
metode layanan) dan hanya mendaftarkan listener-nya setelah `connection.isConnected`
bernilai `true` (`TestNetronProvider` mengatur `autoConnect: false`). Karena
`useSubscription` hanya memublikasikan payload setelah konfirmasi server, mock
`client.subscribe` harus menerima argumen ke-3 opsional `observer` dan memanggil
`observer?.onStatus?.({ status: 'accepted', generation: 1 })` sebelum memancarkan
event di dalam `act(...)`:

```tsx
import { createTestClient } from '@omnitron-dev/netron-react/test';
import { act, render, screen } from '@testing-library/react';

it('updates on subscription events', async () => {
  const handlers = new Map<string, (payload: unknown) => void>();
  const client = createTestClient();

  vi.spyOn(client, 'getConnectionState').mockReturnValue('connected');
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

## Suspense + error boundary {#suspense--error-boundary}

Suspense menggunakan opsi `suspense: true` pada `useQuery` (tidak ada
hook `useSuspenseQuery` yang terpisah) — opsi ini melempar fetch yang sedang
berlangsung ke `<Suspense>` terdekat dan meneruskan error ke
error boundary terdekat:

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

Pengujian Suspense + error boundary memverifikasi jalur "graceful degradation"
yang dibutuhkan di produksi.

## Kontrol cache {#cache-control}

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

Dengan `defaults.staleTime: 0`, setiap mount akan mengambil ulang data — berguna untuk
memastikan asersi "diambil N kali" tanpa kejutan dari cache.

## Ekspor tambahan `@omnitron-dev/netron-react/test` {#additional-test-exports}

Selain `TestNetronProvider`, `createTestClient`, dan `createMockService`, subpath
`/test` juga mengekspor:

- `createWrapper(client?, testConfig?)` — mengembalikan pembungkus `renderHook` di sekitar `TestNetronProvider`.
- `createQueryKey(...parts)` — mengembalikan `['test', ...parts]` untuk key pengujian yang terisolasi (fungsi ini menambahkan `'test'` di awal, sehingga tidak cocok dengan key cache `[serviceName, methodName, ...args]` milik `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — asersi status hasil query.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — helper timer ringan (catatan: `waitForQuery` adalah jeda tetap alih-alih loop polling, dan `advanceTimersAndFlush` / `nextTick` menunggu `setTimeout(resolve, 0)`, jadi utamakan `waitFor` dari Testing Library dan `vi.advanceTimersByTimeAsync(ms)` dari Vitest saat `vi.useFakeTimers()` aktif).

## Pola pengujian formulir {#form-testing-pattern}

Untuk formulir yang dibuat dengan `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` menyimulasikan input keyboard / mouse
yang nyata — jauh lebih andal daripada `fireEvent`.

## Pengujian routing {#routing-tests}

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

`MemoryRouter` memungkinkan Anda mengatur URL awal dan memeriksa
riwayat navigasi tanpa browser sungguhan.

## E2E dengan Playwright {#e2e-with-playwright}

Untuk pengujian yang dijalankan di browser:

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

Suite E2E Playwright berada di `packages/prism/tests/e2e/` dan `packages/netron-browser/tests/e2e/`.

## Praktik terbaik {#best-practices}

- **Bungkus satu kali di bagian paling atas.** Buat komponen `TestProviders`
  berisi semua provider Anda (Prism + mock Netron + Router) dan
  gunakan kembali.
- **Lakukan asersi melalui DOM**, bukan internal mock jika memungkinkan.
  `screen.getByText(...)` lebih baik daripada `expect(mock).toHaveBeenCalled()`
  ketika keduanya tersedia.
- **`userEvent`, bukan `fireEvent`.** Simulasi input nyata
  menangkap lebih banyak bug.
- **`findBy` untuk asinkron**, `getBy` untuk sinkron. Jangan gunakan `getBy`
  sebelum efek asinkron selesai.
- **Satu pengujian per perilaku.** Jika sebuah pengujian memiliki dua `expect`
  yang menguji dua tujuan berbeda, pisahkan pengujian tersebut.

## Anti-pola {#anti-patterns}

- **Melakukan mock `useService` secara langsung.** Gunakan `TestNetronProvider` —
  ini mempertahankan kontrak hook secara penuh (loading, error, refetch,
  dll.).
- **Peringatan `act()` yang diabaikan.** Peringatan tersebut berarti batching React
  bekerja di luar dugaan Anda; perbaiki pengujiannya.
- **`fetch` sungguhan dalam unit test.** Gunakan `TestNetronProvider`.
- **State mock bersama antar pengujian.** Panggil `mockClear()` di `beforeEach`
  atau buat ulang.

## Lihat juga {#see-also}

- [Ringkasan pengujian](./index.md)
- [Paket pengujian](./testing-package.md)
- [Pola integrasi](./integration.md)
- [Pengujian Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Ringkasan Prism](../frontend/prism/index.md) — Pengkabelan `<PrismProvider>`
