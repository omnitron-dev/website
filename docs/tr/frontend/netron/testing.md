---
sidebar_position: 10
id: "tr/frontend/netron/testing"
slug: "/tr/docs/frontend/netron/testing"
title: "Test Etme"
description: "TestNetronProvider, entegrasyon örüntüleri ve deterministik test düzenekleri."
locale: "tr"
canonicalId: "frontend/netron/testing"
canonicalSha256: "23f559c95b0d2b2c"
---

# Test Etme {#testing}

netron-react, bileşenlerinizi gerçek bir arka uç (backend) olmadan çalıştırmanızı sağlayan test araçları (`@omnitron-dev/netron-react/test` altında) sunar.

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

Gerçek bir aktarım katmanı (transport) yoktur — `TestNetronProvider`, `invoke` çağrıları `mocks` dizisi tarafından yakalanan bir test istemcisi (`createTestClient` aracılığıyla) oluşturur. Hook'lar (`useQuery`, `useMutation`, `useService`) birebir aynı şekilde çalışır.

Her bir mock girdisi bir `MockResponse` nesnesidir: `{ service, method, response?, error?, delay? }`. Eşleşen çağrının reddedilmesini (reject) sağlamak için `error`, gecikme simüle etmek için ise `delay` sağlayın.

`TestNetronProvider` / `createTestClient` ile ilgili önemli ayrıntılar:
- `client` belirtilmediğinde `TestNetronProvider`, her render işleminde **yeni** bir `createTestClient(testConfig)` oluşturur — test yeniden render edildiğinde sorgu önbelleği durumunun korunmasını bekliyorsanız kararlı bir `client` prop'u geçin.
- `mocks` içindeki yinelenen `service.method` girdileri, arama haritasındaki (lookup map) önceki girdilerin üzerine yazar (sıralı yanıtlar için özel bir `client.invoke` geçersiz kılma yöntemi kullanın).
- `mock.delay`, `AbortSignal` sinyalini dikkate almaz ve `createTestClient` yalnızca `invoke` çağrılarını yakalar (`subscribe` çağrılarını yakalamaz).

`@omnitron-dev/netron-react/test` ayrıca `createWrapper(client?, testConfig?)` (bir `renderHook` sarmalayıcısı), `createQueryKey(...parts)` (yalıtılmış test anahtarları için `'test'` ön ekini ekleyerek `['test', ...parts]` döndürür) ve sorgu durumu yardımcıları olan `expectLoading(result)`, `expectSuccess(result)` ile `expectError(result)` fonksiyonlarını dışa aktarır.

## Özel mock yanıtları {#custom-mock-responses}

`mocks` içindeki her girdi, tek bir `service.method` için **statik** bir `response` döndürür. Argümanlara göre dallanma yapmak için istemcinin `invoke` metodunu geçersiz kılın — bu düz bir metottur. `createMockService`, yönlendirme yapabileceğiniz asenkron metot uygulamalarından oluşan bir nesne oluşturur:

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

`createMockService(implementations)` asenkron metotlardan oluşan düz bir nesne döndürür. Sağlayıcıya otomatik olarak **bağlanmaz** — yukarıdaki gibi `invoke` üzerinden yönlendirin (veya çağrıları doğrulayabilmek için `vi.fn()` uygulamaları geçin).

## Mock gecikmesi {#mock-latency}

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

Mock başına tanımlanan bir `delay` (veya `testConfig.defaultDelay`), yanıt sonuçlanmadan önce ara yükleme (loading) durumlarını doğrulamanızı sağlar.

## Çoklu arka uç testleri {#multi-backend-tests}

Çoklu arka uç uygulamaları için test kurulumunuzda bir mock çoklu arka uç istemcisi etrafında `MultiBackendProvider` oluşturun — test araçları tek istemcili yola odaklanır; çoklu arka uç hook'ları (`useBackendService`, …) sağladığınız `<MultiBackendProvider>` üzerinden okuma yapar.

```tsx
import { MultiBackendProvider } from '@omnitron-dev/netron-react';

render(
  <MultiBackendProvider client={mockMultiBackendClient} autoConnect={false}>
    <Dashboard />
  </MultiBackendProvider>
);
```

Mock istemcinin karşılaması gereken üretim `MultiBackendProvider` API'si için [Çoklu arka uç](./multi-backend.md) sayfasına bakın.

## Testlerde önbellek kontrolü {#cache-control-in-tests}

```tsx
import { createTestClient, TestNetronProvider }
  from '@omnitron-dev/netron-react/test';

const client = createTestClient({
  mocks:  [{ service: 'users', method: 'getUser', response: user }],
  config: { defaults: { staleTime: 0, cacheTime: 0 } },   // disable cache for predictability
});

render(<TestNetronProvider client={client}><App /></TestNetronProvider>);
```

`createTestClient(config?)` istemciyi oluşturur; `staleTime` ve `cacheTime` gibi sorgu varsayılanlarını `config.defaults` altında geçin (`maxEntries`, `maxConcurrent` ve `maxQueued` gibi kapasite sınırlarını yapılandıran `config.cache` altında değil). `staleTime: 0` ile her mount işleminde yeniden veri çekilir — bu, önbellekleme sürprizleri olmadan "N kez çekildi" doğrulaması yapmak için kullanışlıdır.

## Yükleme ve hata durumları {#loading--error-states}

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

## Mutasyon doğrulamaları {#mutation-assertions}

Bir mutasyonun doğru argümanlarla tetiklendiğini doğrulamak için istemcinin `invoke` metodunu izleyin (spy) — proxy `invoke(service, method, args)` çağrısını yapar:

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

`useMutation`, mutasyon devam ederken `isLoading` değerini (ayrıca `isSuccess` / `isError` / `data` alanlarını) sunar.

## Suspense + hata sınırı testleri {#suspense--error-boundary-tests}

Suspense, `useQuery` üzerindeki `suspense: true` seçeneğidir — hook'un devam eden veri çekme işlemini en yakın `<Suspense>` bileşenine fırlatmasını ve hataları en yakın hata sınırına (error boundary) iletmesini sağlar:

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

## Gerçek bir arka uca karşı entegrasyon testleri {#integration-tests-against-a-real-backend}

Daha yüksek güvenilirlik için testleri çalışan bir Titan geliştirme sunucusuna yönlendirin:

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

Omnitron daemon'ının `test` yığınıyla birlikte çalıştırın:

```bash
omnitron stack start my-project test
pnpm test:integration
omnitron stack stop my-project test
```

## Deterministik saat {#deterministic-clock}

Zamana duyarlı davranışlar için (`refetchInterval`, yeniden denemeler, debounce):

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

`vi.useFakeTimers()` etkin olduğunda `vi.advanceTimersByTimeAsync(ms)` kullanmayı tercih edin (eski `advanceTimersAndFlush(ms)` ve `nextTick()` yardımcıları `setTimeout(..., 0)` bekler ve `setTimeout` mock'landığında takılır; benzer şekilde `waitForQuery(timeout)` bir yoklama (polling) yardımcısı değil sabit bir zamanlayıcı gecikmesidir, bu nedenle doğrulamalar için Testing Library'nin `waitFor` / `findBy*` fonksiyonlarını kullanın).

## En iyi uygulamalar {#best-practices}

- **Global olarak değil, test dosyası başına mock tanımlayın.** Mock'ları testler arasında paylaşmak sıralama bağımlılıklarına yol açar.
- `it` blokları arasında paylaşıyorsanız `beforeEach` içinde **mock'ları sıfırlayın** (`vi.clearAllMocks()`).
- **Çağrıları + kullanıcı arayüzünü doğrulayın.** Mock'un çağrılmış olması tek başına kanıt değildir; asıl kanıt kullanıcının gördüğü sonuçtur.
- Öngörülebilirlik için testlerde **`staleTime: 0`** kullanın.
- Metot başına değil, **davranış başına bir test** yazın. "Önce yüklemeyi, sonra veriyi gösterir" + "hata durumunda hatayı gösterir" iki ayrı testtir.
- Kritik mutlu yol (happy path) için **entegrasyon testleri**; uç durumlar (edge cases) için mock'lu birim testler kullanın.

## Anti-örüntüler {#anti-patterns}

- **Doğrudan `fetch` fonksiyonunu mock'lamak.** İstemci mantığını atlar; bunun yerine `TestNetronProvider` kullanın.
- **Testler arasında paylaşılan bayat mock'lar.** Durum sızıntısına ve gizemli hatalara neden olur.
- **Uygulama ayrıntılarını test etmek.** "`cache.set` çağrılır" kırılgandır; "güncellenmiş değer gösterilir" sağlamdır.
- **Birim testlerde gerçek arka uç kullanmak.** Yavaş, kararsız ve başlangıç verisi hazırlaması zordur — bunu entegrasyon test paketine ayırın.

## Ayrıca bakınız {#see-also}

- [netron-react](./react.md) — test edilen hook'lar
- [Çoklu arka uç](./multi-backend.md) — `MultiBackendProvider`
- [Önbellekleme](./caching.md) — testler için `staleTime` ince ayarı
