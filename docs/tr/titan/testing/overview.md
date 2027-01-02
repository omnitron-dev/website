---
sidebar_position: 1
id: "tr/titan/testing/overview"
slug: "/tr/docs/titan/testing/overview"
title: "Test Etme"
description: "Birim, entegrasyon, uçtan uca — ölçeklenen kalıplar."
locale: "tr"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Test Etme {#testing}

Titan, her biri farklı bir amaca sahip üç katmanda test edilecek şekilde
tasarlanmıştır:

| Katman      | Neyi test eder                                                     | Hız           |
| ----------- | ------------------------------------------------------------------ | ------------- |
| Birim       | Mock bağımlılıklarla tek bir sınıf                                 | <1 ms / test  |
| Entegrasyon | Container üzerinden birkaç sınıf, gerçek sahte (fake) yapılar      | 10 ms / test  |
| Uçtan uca   | Gerçek bir aktarım katmanı ve gerçek arka uç üzerinden tüm uygulama | 100 ms / test |

Piramit: çok sayıda birim testi, daha az entegrasyon testi, daha da az uçtan uca (e2e) test.

Bu sayfa başlangıç noktasıdır. Ayrıntılar için:

- [DI Geçersiz Kılmaları](./di-overrides.md) — container üzerinden
  mock'lama kalıpları.
- [Entegrasyon](./integration.md) — kısmi uygulama başlatmaları, gerçek
  ConfigModule ve LoggerModule, geri kalan her şey için sahte (fake) yapılar.

## Birim test kalıbı {#the-unit-test-pattern}

Bir `@Service` yalnızca bir sınıftır. Onu bir sınıf gibi test edin:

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

Container yok, uygulama yok, Netron yok. Yalnızca sınıf ve
bağımlılıkları.

Bu, **iş mantığı** testleri için doğru düzeydir. Mikrosaniyeler içinde
çalışırlar. Binlercesine sahip olabilirsiniz.

## Container ne zaman kullanılmalı {#when-to-use-the-container}

Şu durumlarda container'ı (ve gerçek bir `Application` örneğini) kullanın:

- **Bağlantıları (wiring)** test ediyorsanız — bu modül gerçekten doğru
  sağlayıcıları dışa aktarıyor mu?
- **Yaşam döngüsünü** test ediyorsanız — `onInit` metodum veritabanı
  bağlandıktan sonra mı çalışıyor?
- **Dekoratörleri** test ediyorsanız — (`@omnitron-dev/titan-cache` içindeki)
  `@Cacheable` bir önbellek isabetinde (hit) gerçekten kısa devre yapıyor mu?

Bunların tümü için [DI Geçersiz Kılmaları](./di-overrides.md) ve
[Entegrasyon](./integration.md) sayfalarına bakın.

## Ne zaman uçtan uca test yapılmalı {#when-to-go-end-to-end}

Uçtan uca testler gerçek bir `Application` başlatır, gerçek bir aktarım
katmanı bağlar ve bunu istemci görevi gören ikinci bir `Netron` ile
yönlendirir. Bunları ölçülü kullanın — birim testlerin kaçırdığı
iletim biçimi (wire-format) ve aktarım hatalarını yakalarlar ancak yavaştırlar.

(`@omnitron-dev/netron-browser` içindeki `NetronClient`, *tarayıcı*
istemcisidir. Aynı sunucuya karşı çalışır ancak bir Node testinin buna
ihtiyacı yoktur ve fazladan bağımlılık eklemek zorunda kalır.)

Kalıp:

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

Hata ayıklamadan önce bilmeye değer iki ayrıntı:

- **`transportServers.get('http')!.port`** bağlanan porttur —
  `port: 0` ile işletim sisteminin seçtiği port olur. Sunucunun bir de
  `address` özelliği vardır ancak bu, `net.Server` tarzı bir `address()`
  metodu değil **host bilgisini tutan bir string** değeridir; çağırmak
  hata fırlatır.
- **Kayıt sırası kritik öneme sahiptir.** `app.start()` Netron'u
  başlatır; bu nedenle sonradan kaydedilen bir aktarım katmanı asla
  bağlanmaz ve `netron.start()`, `Netron already started` bildirir.

## Doğru oran {#the-right-ratio}

Tipik bir Titan servisi şu dağılıma sahip olur:

- **%80 birim testi** — hızlı, odaklı, yalnızca iş mantığına yönelik.
- **%15 entegrasyon testi** — bağlantılar, yaşam döngüsü, modül
  bileşimi.
- **%5 e2e testi** — ağ üzerinden mutlu yol (happy path) senaryoları.

Tek bir servis için çok fazla entegrasyon testi yazdığınızı fark ederseniz,
servis gereğinden fazla iş yapıyor demektir. Onu bölün.

[Entegrasyon testleri](./integration.md) sahte altyapıyla gerçek bir `Application` başlatır ve servisleri container üzerinden çalıştırır.
