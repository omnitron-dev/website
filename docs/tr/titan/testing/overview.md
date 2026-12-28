---
sidebar_position: 1
id: "tr/titan/testing/overview"
slug: "/tr/docs/titan/testing/overview"
title: "Test Etme"
description: "Birim, entegrasyon, uçtan uca — ölçeklenebilir örüntüler."
locale: "tr"
canonicalId: "titan/testing/overview"
canonicalSha256: "f0078e4972846d42"
---

# Test Etme {#testing}

Titan, her birinin ayrı bir amacı olan üç katmanda test edilmek üzere tasarlanmıştır:

| Katman       | Neyi test eder                                          | Hız            |
| ------------ | ------------------------------------------------------- | -------------- |
| Birim        | Bağımlılıkları mock'lanmış tek bir sınıf                | <1 ms / test   |
| Entegrasyon  | Container üzerinden birkaç sınıf, gerçek sahte bileşenler| 10 ms / test   |
| Uçtan uca    | Gerçek bir transport ve gerçek arka uç ile tüm uygulama | 100 ms / test  |

Piramit: çok sayıda birim testi, daha az entegrasyon testi, daha da az e2e testi.

Bu sayfa giriş noktasıdır. Ayrıntılar için:

- [DI Geçersiz Kılmaları](./di-overrides.md) — container üzerinden mock'lama örüntüleri.
- [Entegrasyon](./integration.md) — kısmi uygulama başlatmaları, gerçek ConfigModule ve LoggerModule, geri kalan her şey sahte.

## Birim testi örüntüsü {#the-unit-test-pattern}

Bir `@Service` yalnızca bir sınıftır. Onu da normal bir sınıf gibi test edin:

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

Container yok, uygulama yok, Netron yok. Yalnızca sınıf ve bağımlılıkları.

Bu, **iş mantığı** testleri için doğru seviyedir. Mikrosaniyeler içinde çalışırlar. Binlercesine sahip olabilirsiniz.

## Container ne zaman kullanılmalı {#when-to-use-the-container}

Container'ı (ve gerçek bir `Application`'ı) şu durumlarda kullanın:

- **Bağlamayı (wiring)** test ediyorsanız — bu modül gerçekten doğru sağlayıcıları dışa aktarıyor mu?
- **Yaşam döngüsünü** test ediyorsanız — `onInit` kancam veritabanı bağlandıktan sonra mı çalışıyor?
- **Dekoratörleri** test ediyorsanız — `@Cache` bir önbellek isabetinde (hit) gerçekten kısa devre yapıyor mu?

Bunların tümü için [DI Geçersiz Kılmaları](./di-overrides.md) ve [Entegrasyon](./integration.md) sayfalarına bakın.

## Ne zaman uçtan uca (end-to-end) test yazılmalı {#when-to-go-end-to-end}

Uçtan uca testler gerçek bir `Application` başlatır, gerçek bir transport bağlar ve onu istemci olarak davranan ikinci bir `Netron` ile sürer. Bunları ölçülü kullanın — birim testlerinin kaçırdığı ağ formatı (wire-format) ve transport hatalarını yakalarlar, ancak yavaştırlar.

(`@omnitron-dev/netron-browser` paketindeki `NetronClient`, *tarayıcı* istemcisidir. Aynı sunucuya karşı çalışır, ancak bir Node testinin buna ihtiyacı yoktur ve fazladan bir bağımlılık eklemesi gerekir.)

Örüntü:

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

Hata ayıklamaya başlamadan önce bilmeye değer iki ayrıntı:

- **`transportServers.get('http')!.port`** bağlanan porttur — `port: 0` kullanıldığında işletim sisteminin seçtiği port budur. Sunucunun ayrıca bir `address` özelliği vardır, ancak bu `net.Server` tarzı bir `address()` metodu değil, **host bilgisini tutan bir string'dir**; onu fonksiyon gibi çağırmak hata fırlatır.
- **Kayıt sırası kritiktir.** `app.start()` çağrısı Netron'u başlatır, dolayısıyla sonradan kaydedilen bir transport asla bağlanmaz ve `netron.start()` çağrısı `Netron already started` hatasını bildirir.

## Doğru oran {#the-right-ratio}

Tipik bir Titan servisi genellikle şu dağılıma sahip olur:

- **%80 birim testi** — hızlı, odaklı, yalnızca iş mantığına yönelik.
- **%15 entegrasyon testi** — bağlama (wiring), yaşam döngüsü, modül bileşimi.
- **%5 e2e testi** — ağ üzerinden ana akışlar (happy path).

Kendinizi tek bir servis için çok fazla entegrasyon testi yazarken buluyorsanız, servis çok fazla iş yapıyor demektir. Onu bölün.

[Entegrasyon testleri](./integration.md), çalışan bir uygulamayı gerçek bir transport üzerinden sınar.
