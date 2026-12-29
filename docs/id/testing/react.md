---
sidebar_position: 5
id: "id/testing/react"
slug: "/id/docs/testing/react"
title: "Pengujian React"
description: "Menguji komponen React yang memanggil Netron — pola TestNetronProvider."
locale: "id"
canonicalId: "testing/react"
canonicalSha256: "9749a60b5c8a57f2"
---

# Pengujian React {#react-testing}

Komponen yang dibangun di atas `netron-react` memerlukan mock RPC; komponen
Prism memerlukan `<PrismProvider>`. Halaman ini membahas keduanya dengan
pola yang dapat diskalakan.

## TestNetronProvider + multi-backend {#testnetronprovider--multi-backend}

| Provider | Kapan |
| -------- | ---- |
| **`TestNetronProvider`** (dari `@omnitron-dev/netron-react/test`) | Pengujian single-backend |
| **`MultiBackendProvider`** (dari `@omnitron-dev/netron-react`, diberi klien mock) | Pengujian multi-backend |

`TestNetronProvider` membangun pengganti `NetronReactClient`
(melalui `createTestClient`) yang mencegat pemanggilan RPC dan mengembalikan
data siap pakai dari `mocks` miliknya.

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

- **`testConfig.mocks`** — array entri `MockResponse`
  (`{ service, method, response?, error?, delay? }`). Metode
  `invoke` pada klien pengujian mencocokkan `service.method` dan mengembalikan
  `response` yang telah disiapkan (atau melempar `error`).
- **`<TestNetronProvider testConfig={{ mocks }}>`** — membungkus komponen
  Anda dengan `NetronProvider` yang didukung oleh klien pengujian. (Berikan instance
  `client` yang stabil dari `createTestClient()` saat melakukan render ulang selama pengujian;
  mengabaikan `client` akan membuat klien baru pada setiap render dan mereset state
  cache.)

Untuk membuat percabangan berdasarkan argumen pemanggilan, bangun objek layanan dengan
**`createMockService<T>(implementations)`** (metode asinkron,
subset apa pun dari antarmuka) dan teruskan ke objek tersebut dari override `client.invoke`
(`NetronReactClient` merutekan setiap pemanggilan `useService` melalui `client.invoke` dan
tidak mengekspos properti `.service`).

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
klien mock multi-backend yang memenuhi kontrak perutean yang
sama.

## Dengan komponen Prism {#with-prism-components}

Komponen Prism memerlukan `<PrismProvider>` untuk tema + host
snackbar. Bungkus sekali di batas pengujian:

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

## State loading + error {#loading--error-states}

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

`useMutation` mengekspos `isLoading` selama proses berjalan (bukan
`isPending`), ditambah `isSuccess` / `isError` / `data`.

## Subscription {#subscriptions}

`useSubscription({ event, ... })` berlangganan event WebSocket bernama melalui
`client.subscribe(event, handler)` (bukan async iterable pada metode layanan)
dan mendaftarkan listener-nya hanya setelah `connection.isConnected` bernilai `true`
(`TestNetronProvider` mengatur `autoConnect: false`). Untuk menguji komponen
subscription, buat mock `client.subscribe` pada klien pengujian yang terhubung dan pancarkan
event pengujian di dalam `act(...)`:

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

## Suspense + error boundary {#suspense--error-boundary}

Suspense adalah opsi `suspense: true` pada `useQuery` (tidak
ada hook `useSuspenseQuery` terpisah) — ini melempar fetch yang sedang
berjalan ke `<Suspense>` terdekat dan meneruskan error ke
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

Pengujian Suspense + error boundary memverifikasi jalur "degradasi yang anggun"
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

Dengan `defaults.staleTime: 0`, setiap mount akan mengambil data ulang — berguna untuk
mengasersi "diambil N kali" tanpa kejutan cache.

## Ekspor `@omnitron-dev/netron-react/test` tambahan {#additional-test-exports}

Selain `TestNetronProvider`, `createTestClient`, dan `createMockService`,
subpath `/test` mengekspor:

- `createWrapper(client?, testConfig?)` — mengembalikan pembungkus `renderHook` di sekitar `TestNetronProvider`.
- `createQueryKey(...parts)` — mengembalikan `['test', ...parts]` untuk kunci pengujian yang terisolasi (ini menambahkan awalan `'test'`, sehingga tidak cocok dengan kunci cache `[serviceName, methodName, ...args]` milik `useService`).
- `expectLoading(result)`, `expectSuccess(result)`, `expectError(result)` — asersi state hasil kueri.
- `waitForQuery(timeout?)`, `advanceTimersAndFlush(ms)`, `nextTick()` — helper timer ringan (catatan: `waitForQuery` adalah penundaan tetap alih-alih loop polling, dan `advanceTimersAndFlush` / `nextTick` menunggu `setTimeout(resolve, 0)`, jadi utamakan `waitFor` dari Testing Library dan `vi.advanceTimersByTimeAsync(ms)` dari Vitest saat `vi.useFakeTimers()` aktif).

## Pola pengujian form {#form-testing-pattern}

Untuk form yang dibangun dengan `<Field>` + `SchemaProvider`:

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

`@testing-library/user-event` mensimulasikan input keyboard / mouse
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
riwayat tanpa browser sungguhan.

## E2E dengan Playwright {#e2e-with-playwright}

Untuk pengujian berbasis browser:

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

- **Bungkus sekali di bagian teratas.** Bangun komponen `TestProviders`
  dengan semua provider Anda (Prism + mock Netron + Router) dan
  gunakan kembali.
- **Lakukan asersi melalui DOM**, bukan internal mock jika memungkinkan.
  `screen.getByText(...)` lebih baik daripada `expect(mock).toHaveBeenCalled()`
  jika keduanya tersedia.
- **`userEvent`, bukan `fireEvent`.** Simulasi input yang nyata
  menangkap lebih banyak bug.
- **`findBy` untuk asinkron**, `getBy` untuk sinkron. Jangan gunakan `getBy`
  sebelum efek asinkron selesai.
- **Satu pengujian per perilaku.** Jika satu pengujian memiliki dua `expect`
  yang mengasersi dua maksud berbeda, pisahkan.

## Anti-pattern {#anti-patterns}

- **Membuat mock `useService` secara langsung.** Gunakan `TestNetronProvider` —
  ini mempertahankan kontrak hook secara penuh (loading, error, refetch,
  dll.).
- **Peringatan `act()` diabaikan.** Peringatan tersebut berarti batching React
  mengejutkan Anda; perbaiki pengujiannya.
- **`fetch` sungguhan dalam pengujian unit.** Gunakan `TestNetronProvider`.
- **State mock bersama di seluruh pengujian.** Panggil `mockClear()` di `beforeEach`
  atau buat ulang.

## Lihat juga {#see-also}

- [Ikhtisar pengujian](./index.md)
- [Paket pengujian](./testing-package.md)
- [Pola integrasi](./integration.md)
- [Pengujian Netron React](../frontend/netron/testing.md) — API `TestNetronProvider`
- [Ikhtisar Prism](../frontend/prism/index.md) — pengkabelan `<PrismProvider>`
