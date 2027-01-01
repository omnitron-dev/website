---
sidebar_position: 10
id: "id/frontend/netron/testing"
slug: "/id/docs/frontend/netron/testing"
title: "Pengujian"
description: "TestNetronProvider, pola integrasi, dan fixture deterministik."
locale: "id"
canonicalId: "frontend/netron/testing"
canonicalSha256: "c8b484a3165e4eff"
---

# Pengujian {#testing}

netron-react menyertakan utilitas pengujian (di bawah `@omnitron-dev/netron-react/test`) yang memungkinkan Anda menjalankan komponen tanpa backend nyata.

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

Tanpa transport nyata — `TestNetronProvider` membangun klien pengujian (melalui `createTestClient`) yang `invoke`-nya dicegat oleh array `mocks`. Hook berperilaku secara identik (`useQuery`, `useMutation`, `useService`).

Setiap entri mock adalah `MockResponse`: `{ service, method, response?, error?, delay? }`. Berikan `error` agar pemanggilan yang cocok ditolak (reject), dan `delay` untuk menyimulasikan latensi.

Nuansa penting `TestNetronProvider` / `createTestClient`:
- Ketika `client` tidak disertakan, `TestNetronProvider` membuat `createTestClient(testConfig)` **baru** pada setiap render — teruskan prop `client` yang stabil setiap kali pengujian melakukan re-render dan mengharapkan state cache kueri tetap bertahan.
- Entri `service.method` duplikat dalam `mocks` akan menimpa entri sebelumnya di peta pencarian (gunakan override `client.invoke` kustom untuk respons berurutan).
- `mock.delay` tidak memperhatikan `AbortSignal`, dan `createTestClient` hanya mencegat `invoke` (bukan `subscribe`; saat melakukan mock `client.subscribe(event, handler, observer?)` secara langsung, panggil `observer?.onStatus?.({ status: 'accepted', generation: 1 })` sebelum memancarkan event).

`@omnitron-dev/netron-react/test` juga mengekspor `createWrapper(client?, testConfig?)` (wrapper `renderHook`), `createQueryKey(...parts)` (menambahkan `'test'` di awal, mengembalikan `['test', ...parts]` untuk kunci pengujian yang terisolasi), serta helper state kueri `expectLoading(result)`, `expectSuccess(result)`, dan `expectError(result)`.

## Respons mock kustom {#custom-mock-responses}

Setiap entri dalam `mocks` mengembalikan `response` **statis** untuk satu `service.method`. Untuk melakukan percabangan berdasarkan argumen, lakukan override pada `invoke` milik klien — itu adalah metode biasa. `createMockService` membangun objek implementasi metode asinkron yang dapat Anda tuju (dispatch):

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

`createMockService(implementations)` mengembalikan objek biasa berisi metode-metode asinkron. Ini **tidak** terhubung secara otomatis ke provider — arahkan pemanggilan ke objek tersebut melalui `invoke` seperti di atas (atau teruskan implementasi `vi.fn()` agar Anda dapat melakukan asersi pemanggilan).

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

`delay` per mock (atau `testConfig.defaultDelay`) memungkinkan Anda melakukan asersi terhadap state loading perantara sebelum respons selesai.

## Pengujian multi-backend {#multi-backend-tests}

Untuk aplikasi multi-backend, bangun `MultiBackendProvider` di sekitar klien multi-backend mock dalam pengaturan pengujian Anda — utilitas pengujian berfokus pada jalur klien tunggal; hook multi-backend (`useBackendService`, …) membaca dari `<MultiBackendProvider>` mana pun yang Anda sediakan.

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

`createTestClient(config?)` membangun klien; teruskan default kueri seperti `staleTime` dan `cacheTime` di bawah `config.defaults` (bukan `config.cache`, yang mengonfigurasi batas kapasitas seperti `maxEntries`, `maxConcurrent`, dan `maxQueued`). Dengan `staleTime: 0`, setiap mount akan mengambil ulang data (re-fetch) — berguna untuk melakukan asersi "diambil sebanyak N kali" tanpa kejutan caching.

## State loading + error {#loading--error-states}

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

Pasang spy pada `invoke` milik klien untuk memastikan mutasi dipanggil dengan argumen yang tepat — proxy memanggil `invoke(service, method, args)`:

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

`useMutation` mengekspos `isLoading` saat mutasi sedang berlangsung (ditambah `isSuccess` / `isError` / `data`).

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

Untuk tingkat keyakinan yang lebih tinggi, arahkan pengujian ke server dev Titan yang sedang berjalan:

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

Pilih `vi.advanceTimersByTimeAsync(ms)` saat `vi.useFakeTimers()` aktif (helper lama `advanceTimersAndFlush(ms)` dan `nextTick()` menunggu `setTimeout(..., 0)` dan akan terhenti jika `setTimeout` di-mock; demikian pula, `waitForQuery(timeout)` adalah penundaan timer tetap dan bukan helper polling, jadi gunakan `waitFor` / `findBy*` dari Testing Library untuk asersi).

## Praktik terbaik {#best-practices}

- **Mock per file pengujian**, bukan secara global. Berbagi mock di seluruh pengujian menyebabkan ketergantungan urutan.
- **Reset mock** (`vi.clearAllMocks()`) di dalam `beforeEach` jika Anda membaginya di beberapa blok `it`.
- **Asersi pemanggilan + UI**. Memanggil mock bukanlah bukti; hasil yang terlihat oleh pengguna adalah buktinya.
- **`staleTime: 0`** dalam pengujian untuk prediktabilitas.
- **Satu pengujian per perilaku**, bukan per metode. "Menampilkan loading, lalu data" + "menampilkan error saat gagal" adalah dua pengujian.
- **Pengujian integrasi** untuk jalur sukses (happy path) yang kritis; pengujian unit dengan mock untuk kasus tepi (edge cases).

## Anti-pola {#anti-patterns}

- **Melakukan mock `fetch` secara langsung.** Melewati logika klien; gunakan `TestNetronProvider`.
- **Mock usang yang dibagikan antar pengujian.** State bocor; kegagalan misterius.
- **Menguji detail implementasi.** "Memanggil `cache.set`" bersifat rapuh; "menampilkan nilai yang diperbarui" bersifat tangguh.
- **Backend nyata dalam pengujian unit.** Lambat, tidak stabil (flaky), sulit diisi data awal — cadangkan untuk rangkaian pengujian integrasi.

## Lihat juga {#see-also}

- [netron-react](./react.md) — hook yang diuji
- [Multi-backend](./multi-backend.md) — `MultiBackendProvider`
- [Caching](./caching.md) — penyetelan `staleTime` untuk pengujian
