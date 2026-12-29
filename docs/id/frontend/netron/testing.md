---
sidebar_position: 10
id: "id/frontend/netron/testing"
slug: "/id/docs/frontend/netron/testing"
title: "Pengujian"
description: "TestNetronProvider, pola integrasi, dan fixture deterministik."
locale: "id"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# Pengujian {#testing}

`netron-react` menyediakan utilitas pengujian (di bawah `@omnitron-dev/netron-react/test`) yang memungkinkan Anda menjalankan komponen tanpa backend nyata.

## `TestNetronProvider` {#testnetronprovider}

```tsx
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { render, screen } from '@testing-library/react';

render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'users', method: 'getUser', response: { id: '1', email: 'a@b.c' } },
        { service: 'users', method: 'list',    response: [{ id: '1', email: 'a@b.c' }] },
      ],
    }}
  >
    <UserCard userId="1" />
  </TestNetronProvider>
);

await screen.findByText('a@b.c');
```

Tanpa transport nyata — `TestNetronProvider` membangun klien pengujian (melalui `createTestClient`) yang metode `invoke`-nya diintersepsi oleh array `mocks`. Hook berperilaku identik (`useQuery`, `useMutation`, `useService`).

Setiap entri mock adalah `MockResponse`: `{ service, method, response?, error?, delay? }`. Berikan `error` untuk membuat pemanggilan yang cocok ditolak, dan `delay` untuk menyimulasikan latensi.

Nuansa penting `TestNetronProvider` / `createTestClient`:
- Saat `client` tidak disertakan, `TestNetronProvider` membuat `createTestClient(testConfig)` **baru** pada setiap render — berikan prop `client` yang stabil setiap kali pengujian melakukan re-render dan mengharapkan state cache query tetap bertahan.
- Entri `service.method` yang duplikat di dalam `mocks` akan menimpa entri sebelumnya di peta pencarian (gunakan override `client.invoke` kustom untuk respons berurutan).
- `mock.delay` tidak mengamati `AbortSignal`, dan `createTestClient` hanya mengintersepsi `invoke` (bukan `subscribe`).

`@omnitron-dev/netron-react/test` juga mengekspor `createWrapper(client?, testConfig?)` (pembungkus `renderHook`), `createQueryKey(...parts)` (menambahkan `'test'` di depan dan mengembalikan `['test', ...parts]` untuk key pengujian yang terisolasi), serta helper status query `expectLoading(result)`, `expectSuccess(result)`, dan `expectError(result)`.

## Respons mock kustom {#custom-mock-responses}

Setiap entri dalam `mocks` mengembalikan `response` **statis** untuk satu `service.method`. Untuk bercabang berdasarkan argumen, lakukan override pada `invoke` milik klien — ini adalah metode biasa. `createMockService` membangun objek implementasi metode asinkron yang dapat Anda teruskan pemanggilannya:

```tsx
import { createTestClient, createMockService, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

const usersMock = createMockService<UserService>({
  getUser: async (id: string) => {
    if (id === 'missing') {
      throw new TitanError({ code: ErrorCode.NOT_FOUND, message: 'not found' });
    }
    return { id, email: `${id}@example.com` };
  },
});

const client = createTestClient();
// Dispatch every call to the mock service object:
client.invoke = (async (_service, method, args) =>
  (usersMock as Record<string, (...a: unknown[]) => Promise<unknown>>)[method](...args)
) as typeof client.invoke;

render(
  <TestNetronProvider client={client}>
    <UserCard userId="missing" />
  </TestNetronProvider>
);
```

`createMockService(implementations)` mengembalikan objek biasa berisi metode asinkron. Objek ini **tidak** terhubung secara otomatis ke provider — teruskan pemanggilan ke objek tersebut melalui `invoke` seperti di atas (atau berikan implementasi `vi.fn()` agar Anda dapat melakukan asersi pemanggilan).

## Latensi mock {#mock-latency}

```tsx
render(
  <TestNetronProvider
    testConfig={{
      mocks: [
        { service: 'orders', method: 'getOrder', response: order, delay: 100 },
      ],
    }}
  >
    <OrderCard orderId="1" />
  </TestNetronProvider>
);
```

`delay` per-mock (atau `testConfig.defaultDelay`) memungkinkan Anda menguji status loading perantara sebelum respons selesai.

## Pengujian multi-backend {#multi-backend-tests}

Untuk aplikasi multi-backend, bangun `MultiBackendProvider` di sekitar klien multi-backend mock dalam penyiapan pengujian Anda — utilitas pengujian berfokus pada jalur klien tunggal; hook multi-backend (`useBackendService`, …) membaca dari `<MultiBackendProvider>` mana pun yang Anda sediakan.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Lihat [Multi-backend](./multi-backend.md) untuk API `MultiBackendProvider` produksi yang harus dipenuhi oleh klien mock.

## Kontrol cache dalam pengujian {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` membangun klien; berikan default query seperti `staleTime` dan `cacheTime` di bawah `config.defaults` (bukan `config.cache`, yang mengonfigurasi batas kapasitas seperti `maxEntries`, `maxConcurrent`, dan `maxQueued`). Dengan `staleTime: 0`, setiap mount akan mengambil data ulang — berguna untuk menguji asersi "diambil N kali" tanpa kejutan caching.

## Status loading + error {#loading--error-states}

```tsx
import { render, screen } from '@testing-library/react';
import { TestNetronProvider } from '@omnitron-dev/netron-react/test';
import { TitanError, ErrorCode } from '@omnitron-dev/netron-browser/errors';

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

it('shows error on failure', async () => {
  render(
    <TestNetronProvider
      testConfig={{
        mocks: [{
          service: 'users',
          method:  'getUser',
          error:   new TitanError({ code: ErrorCode.NOT_FOUND }),
        }],
      }}
    >
      <UserCard userId="1" />
    </TestNetronProvider>
  );

  await screen.findByText(/not found/i);
});
```

## Asersi mutasi {#mutation-assertions}

Pasang spy pada `invoke` milik klien untuk memastikan mutasi dipicu dengan argumen yang tepat — proxy memanggil `invoke(service, method, args)`:

```tsx
it('calls invite on submit', async () => {
  const user   = userEvent.setup();
  const client = createTestClient({
    mocks: [{ service: 'users', method: 'invite', response: { id: 'new', email: 'x@y.z' } }],
  });
  const invokeSpy = vi.spyOn(client, 'invoke');

  render(
    <TestNetronProvider client={client}>
      <InviteForm />
    </TestNetronProvider>
  );

  await user.type(screen.getByLabelText('Email'), 'x@y.z');
  await user.click(screen.getByRole('button', { name: 'Invite' }));

  await waitFor(() => {
    expect(invokeSpy).toHaveBeenCalledWith('users', 'invite', ['x@y.z'], expect.anything());
  });
});
```

`useMutation` mengekspos `isLoading` selama mutasi sedang berlangsung (serta `isSuccess` / `isError` / `data`).

## Pengujian Suspense + error boundary {#suspense--error-boundary-tests}

Suspense adalah opsi `suspense: true` pada `useQuery` — opsi ini membuat hook melempar fetch yang sedang berlangsung ke `<Suspense>` terdekat, dan meneruskan error ke error boundary terdekat:

```tsx
it('falls back to error boundary on render error', () => {
  render(
    <TestNetronProvider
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
    </TestNetronProvider>
  );

  return waitFor(() => expect(screen.getByText('caught')).toBeInTheDocument());
});
```

## Pengujian integrasi terhadap backend nyata {#integration-tests-against-a-real-backend}

Untuk keyakinan yang lebih tinggi, arahkan pengujian ke server pengembangan Titan yang sedang berjalan:

```tsx
import { NetronReactClient, NetronProvider } from '@omnitron-dev/netron-react';

const realClient = new NetronReactClient({
  url:       process.env.TEST_API_URL ?? 'http://localhost:3001',
  transport: 'http',
});

beforeAll(async () => {
  await realClient.connect();
  // Seed test data via direct RPC
  await realClient.invoke('test-utils', 'reset', []);
});

afterAll(() => realClient.disconnect());

it('full flow', async () => {
  render(<NetronProvider client={realClient}><SignInForm /></NetronProvider>);
  // ...
});
```

Jalankan bersama stack `test` milik daemon omnitron:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Jam deterministik {#deterministic-clock}

Untuk perilaku yang sensitif terhadap waktu (`refetchInterval`, percobaan ulang, debounce):

```tsx
import { render, screen } from '@testing-library/react';
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

vi.useFakeTimers();

const client = createTestClient({ /* ... */ });
render(<TestNetronProvider client={client}><Polling /></TestNetronProvider>);

await vi.waitFor(() => expect(screen.getByText('initial')).toBeInTheDocument());

// Use Vitest's async timer advancement under fake timers — the package helper
// `advanceTimersAndFlush` awaits a real `setTimeout(resolve, 0)`, which stalls
// when `setTimeout` itself is faked.
await vi.advanceTimersByTimeAsync(30_000);

await vi.waitFor(() => expect(screen.getByText('refreshed')).toBeInTheDocument());

vi.useRealTimers();
```

Utamakan `vi.advanceTimersByTimeAsync(ms)` saat `vi.useFakeTimers()` aktif (helper lama `advanceTimersAndFlush(ms)` dan `nextTick()` menunggu `setTimeout(..., 0)` dan akan macet jika `setTimeout` di-mock; demikian pula, `waitForQuery(timeout)` adalah penundaan timer tetap alih-alih helper polling, jadi gunakan `waitFor` / `findBy*` dari Testing Library untuk asersi).

## Praktik terbaik {#best-practices}

- **Mock per file pengujian**, bukan secara global. Berbagi mock antar pengujian menyebabkan ketergantungan urutan.
- **Reset mock** (`vi.clearAllMocks()`) di dalam `beforeEach` jika Anda membaginya di beberapa blok `it`.
- **Lakukan asersi pemanggilan + UI**. Memanggil mock saja bukan bukti; hasil yang terlihat oleh pengguna adalah buktinya.
- **`staleTime: 0`** dalam pengujian agar hasilnya dapat diprediksi.
- **Satu pengujian per perilaku**, bukan per metode. "Menampilkan loading, lalu data" + "menampilkan error saat gagal" adalah dua pengujian terpisah.
- **Pengujian integrasi** untuk happy path yang krusial; pengujian unit dengan mock untuk kasus tepi (edge cases).

## Anti-pola {#anti-patterns}

- **Melakukan mock pada `fetch` secara langsung.** Ini melewati logika klien; gunakan `TestNetronProvider`.
- **Mock usang yang dibagikan antar pengujian.** Kebocoran state; kegagalan misterius.
- **Menguji detail implementasi.** "Memanggil `cache.set`" itu rapuh; "menampilkan nilai yang diperbarui" jauh lebih tangguh.
- **Backend nyata dalam pengujian unit.** Lambat, tidak stabil (flaky), sulit diisi data awal — simpan untuk rangkaian pengujian integrasi.

## Lihat juga {#see-also}

- [netron-react](./react.md) — hook yang diuji
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Caching](./caching.md) — penyetelan `staleTime` untuk pengujian
