---
sidebar_position: 1
id: "tr/testing/index"
slug: "/tr/docs/testing"
title: "Genel Bakış"
description: "Bu yığın üzerine inşa edilen uygulamalar nasıl test edilir — birim, entegrasyon, çalışma zamanları arası, E2E."
locale: "tr"
canonicalId: "testing/index"
canonicalSha256: "2c441cd0d97d1988"
---

# Test Etme {#testing}

Bu yığında test yazmaya yönelik pragmatik bir kılavuz. Tek bir sınıfın birim
testlerinden, gerçek bir Netron istemcisi üzerinden gerçek bir React
uygulamasını süren E2E testlerine kadar dört seviyeyi kapsar.

## Piramit {#the-pyramid}

```mermaid
flowchart TB
  E2E[E2E — Playwright<br/>real browser, real daemon, real DB]
  Integration[Integration — Vitest<br/>real Application, in-memory infra]
  Module[Module — Vitest<br/>real DI container, mocked deps]
  Unit[Unit — Vitest<br/>plain classes, no DI]

  Unit --> Module --> Integration --> E2E

  style Unit fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  style Module fill:#fff8e1,stroke:#fb8c00,color:#e65100
  style Integration fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  style E2E fill:#fce4ec,stroke:#d81b60,color:#880e4f
```

| Seviye | Kapsam | Araç | Hız | Ne zaman |
| ----- | ---- | ---- | ----- | ---- |
| **Birim** | Tek sınıf / fonksiyon | Vitest | μs–ms | Saf mantık |
| **Modül** | DI grafiği + mock'lar | Vitest + `Container` / `createTestModule` | ms | Servis etkileşimi |
| **Entegrasyon** | Gerçek uygulama, bellek içi altyapı | Vitest + Titan test araçları | Onlarca ms | Modüller arası akış |
| **E2E** | Gerçek daemon, gerçek istemci | Vitest / Playwright | Saniyeler | Tam sistem |

## Araçlar {#tooling}

| Paket | Rol |
| ------- | ---- |
| [`vitest`](https://vitest.dev/) | Test çalıştırıcısı. Yerel ESM, TypeScript, hızlı. |
| [`@omnitron-dev/testing`](./testing-package.md) | Çalışma zamanları arası yardımcılar + asenkron ilkeller + Titan'a özgü test tutkalı |
| [`@playwright/test`](https://playwright.dev/) | E2E tarayıcı otomasyonu. Web uygulaması tarafından kullanılır. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | Netron çağrısı yapan React bileşenleri için `TestNetronProvider` |
| Test fikstürü veritabanları | Gerçek uygulama migrasyonlarına sahip özel PostgreSQL veritabanları; hiçbir zaman çalışan daemon veritabanı değil |

Omnitron SQL entegrasyon paketleri, test PostgreSQL sunucusunda paket başına bir
veritabanı oluşturur ve tamamlandıktan sonra bu veritabanını siler. Tam çalışma
alanı çalıştırması için test servislerinin yönetimi `pnpm test:ci` komutuna
aittir. Eksik bir test sunucusu bir gerekçe ile atlandı (skip) olarak raporlanır;
bu durum SQL davranışının başarılı olduğuna dair bir kanıt değildir.

## Neyin nerede bulunduğu {#what-lives-where}

- **Birim + modül testleri** kodun hemen yanında bulunur: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Entegrasyon testleri** `<package>/test/` veya `<app>/test/` dizininde bulunur.
- **E2E testleri** `<app>/e2e/` dizininde bulunur (konvansiyon gereği Playwright).
- **Performans + yük** testleri `<package>/benchmark/` dizininde bulunur.

## Dört sayfa {#the-four-pages}

| Sayfa | Kapsamı |
| ---- | -------------- |
| [Testing paketi referansı](./testing-package.md) | `@omnitron-dev/testing` API'si — asenkron yardımcılar, çalışma zamanı bağdaştırıcıları, mock ilkelleri |
| [Entegrasyon desenleri](./integration.md) | `createTestModule`, `Application.create()`, bellek içi DB, sahte saatler, veritabanı temizliği |
| [Çalışma zamanları arası test](./cross-runtime.md) | Aynı test kaynağının Node + Bun + Deno üzerinde çalıştırılması |
| [React bileşeni testi](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, hata sınırları |

Ayrıca modül bazlı test referansı:
[Titan / Test Etme / Modüller](../titan/testing/modules.md) —
o sayfada ele alınan modüller için mock tarifleri.

## Hızlı referans — seviye başına bir test {#quick-reference--one-test-per-level}

### Birim {#unit}

```typescript
import { describe, it, expect } from 'vitest';
import { calculateInvoiceTotal } from './invoice.js';

describe('calculateInvoiceTotal', () => {
  it('sums line items with tax', () => {
    expect(calculateInvoiceTotal([
      { qty: 2, price: '10.00', taxRate: 0.08 },
      { qty: 1, price: '5.00',  taxRate: 0.08 },
    ])).toBe('27.00');
  });
});
```

DI yok, asenkronluk yok, mock yok — yalnızca fonksiyonlar ve
beklentileri.

### Modül {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container } from '@omnitron-dev/titan/nexus';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('reads from the repo', async () => {
    const container = new Container();
    const fakeRepo  = { findById: vi.fn().mockResolvedValue(MOCK_USER) };

    // Container.register takes the token separately — the { provide, … }
    // form is for a module's `providers` array, not for this call.
    container.register(UserRepo, { useValue: fakeRepo });
    container.register(UsersService);          // a bare class is its own token

    const service = await container.resolveAsync(UsersService);
    const user    = await service.findById('u_42');

    expect(user).toEqual(MOCK_USER);
    expect(fakeRepo.findById).toHaveBeenCalledWith('u_42');
  });
});
```

DI konteyneri gerçektir; bağımlılıklar ise geçersiz kılma (override)
mekanizması aracılığıyla mock'lanır.

### Entegrasyon {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = new Application({
      disableGracefulShutdown: true,
      processHandlers:         false,
    });
    await app.registerModule(AppModule);
    app.register(MAILER_TOKEN, { useClass: FakeMailer }, { override: true });
    await app.start();

    try {
      const users  = app.container.resolve(UsersService);
      const mailer = app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await app.stop();
    }
  });
});
```

Gerçek `Application`, gerçek DI, gerçek modüller arası akış — yalnızca en
dıştaki entegrasyon (e-posta gönderici) taklit edilir (`app.resolve()` senkrondur;
asenkron factory sağlayıcıları için `await app.resolveAsync()` kullanın).

### E2E {#e2e}

```typescript
// e2e/sign-in.spec.ts (Playwright)
import { test, expect } from '@playwright/test';

test('user signs in', async ({ page }) => {
  await page.goto('http://localhost:5173');
  await page.getByLabel('Email').fill('a@b.c');
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
  await expect(page.getByText('a@b.c')).toBeVisible();
});
```

Gerçek daemon, gerçek React uygulaması, gerçek tarayıcı. En yavaş katmandır;
ölçülü çalıştırın.

## Modül bazlı mock'lama {#per-module-mocking}

17 bağımsız Titan modülünün her biri için mock oluşturmanın en düşük maliyetli
yolu [Titan / Test Etme / Modüller](../titan/testing/modules.md) sayfasındadır.
Bazı hızlı bağlantılar:

| Modül | Desen |
| ------ | ------- |
| `ConfigModule` | `get: () => ...` içeren `useValue` ConfigService |
| `LoggerModule` | `@omnitron-dev/titan/module/logger` içinden `createNullLogger()` |
| `TitanDatabaseModule` | Bellek içi SQLite veya işlem geri alma (transaction-rollback) destekli Postgres |
| `TitanCacheModule` | Yalnızca bellek içi L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | Hazır claim'ler döndüren `useValue` JWT servisi |
| `TitanMetricsModule` | `'memory'` depolama; `recordTyped` casusu (spy) üzerinden doğrulama yapın |
| `TitanHealthModule` | `'healthy'` döndüren tek bir gösterge |

Her modül, kendi sayfasında bir "En küçük mock" kod parçacığı sunar.

## En iyi uygulamalar {#best-practices}

- **Davranışı kanıtlayan en düşük seviyede test edin.** Aynı doğrulama için bir
  birim testi modül testinden, modül testi de entegrasyon testinden
  üstündür — hem de 1000× hızda.
- **Davranışsal amaç başına bir doğrulama.** Birden fazla `expect` sorun
  değildir; ancak tek testte birden fazla amaç bulunması hataların okunmasını
  zorlaştırır.
- **Modül testleri için gerçek DI kullanın.** Konteyneri mock'lamak, üretimde
  karşınıza çıkacak bağlama (wiring) hatalarını gizler.
- **Entegrasyon testleri için gerçek Application kullanın.** Yaşam döngüsünü
  mock'lamak sıralama hatalarını gizler.
- **DB testleri için işlem geri alma (transaction-rollback) kullanın.** Daha hızlı
  ve izoledir. Temizlik için basmakalıp (boilerplate) kod gerektirmez.
- **`SIGINT`/`SIGTERM` sinyal işleyicisi kurulumunu atlamak için** test `Application.create`
  çağrısında **`processHandlers: false`** (isteğe bağlı olarak `disableGracefulShutdown: true` ile birlikte)
  kullanın.
- **Testleri paralel çalıştırın.** Vitest bunu varsayılan olarak yapar — testleri
  bağımsız tutun (paylaşılan modül durumu yok, paylaşılan DB satırları yok).

## Anti-desenler {#anti-patterns}

- **Framework'ü mock'lamak.** `Application` veya `Container` yapılarını
  mock'lamak, kendi kodunuzu değil mock'u test ettiğiniz anlamına
  gelir.
- **Asenkron işlemler için beklemek (sleep).** Vitest sahte zamanlayıcılarını
  veya `await someEvent` kullanın — `await delay(100)` tutarsız (flaky) test fabrikasıdır.
- **Yalnızca uçtan uca (E2E) test yazmak.** E2E entegrasyon hatalarını yakalar
  ancak geliştirme döngüsünü yavaşlatır. Doğrulamaları piramidin alt katmanlarına itin.
- **`dist/` yanında test dosyaları bulundurmak.** Testler kaynak koddan
  çalıştırılmalıdır; derlenmiş testler zamanla kayar (drift).

## Ayrıca bakınız {#see-also}

- [Testing paketi referansı](./testing-package.md) — `@omnitron-dev/testing` API'si
- [Titan / Test Etme](../titan/testing/overview.md) — framework düzeyinde kılavuz
- [Titan / Test Etme / Modüller](../titan/testing/modules.md) — modül bazlı mock tarifleri
- [Netron React testi](../frontend/netron/testing.md) — `TestNetronProvider`
