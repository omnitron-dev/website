---
sidebar_position: 1
id: "tr/testing/index"
slug: "/tr/docs/testing"
title: "Genel Bakış"
description: "Bu yığın üzerine inşa edilen uygulamaların nasıl test edileceği — birim, entegrasyon, çalışma zamanları arası ve E2E."
locale: "tr"
canonicalId: "testing/index"
canonicalSha256: "8d5b0b104198c7a5"
---

# Test Etme {#testing}

Bu yığın üzerinde test yazmaya yönelik pragmatik bir rehber. Tek bir sınıfın
birim testlerinden gerçek bir Netron istemcisi aracılığıyla gerçek bir React
uygulamasını çalıştıran E2E testlerine kadar dört seviyeyi kapsar.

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

| Seviye | Ne test edilir | Araç | Hız | Ne zaman |
| ------ | -------------- | ---- | --- | -------- |
| **Birim** | Tek sınıf / fonksiyon | Vitest | μs–ms | Saf mantık |
| **Modül** | DI grafiği + mock'lar | Vitest + `Container` / `createTestModule` | ms | Servis etkileşimi |
| **Entegrasyon** | Gerçek uygulama, bellek içi altyapı | Vitest + Titan test araçları | Onlarca ms | Modüller arası akış |
| **E2E** | Gerçek daemon, gerçek istemci | Vitest / Playwright | saniyeler | Tüm sistem |

## Araçlar {#tooling}

| Paket | Rolü |
| ----- | ---- |
| [`vitest`](https://vitest.dev/) | Test çalıştırıcı. Yerleşik ESM, TypeScript, hızlı. |
| [`@omnitron-dev/testing`](./testing-package.md) | Çalışma zamanları arası yardımcılar + asenkron ilkeller + Titan'a özgü test bağlayıcıları |
| [`@playwright/test`](https://playwright.dev/) | E2E tarayıcı otomasyonu. Web uygulaması tarafından kullanılır. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | Netron çağrısı yapan React bileşenleri için `TestNetronProvider` |
| Test fikstürü veritabanları | Gerçek uygulama migrasyonlarına sahip özel PostgreSQL veritabanları; hiçbir zaman çalışan daemon veritabanı değildir |

Omnitron SQL entegrasyon test paketleri, test PostgreSQL sunucusunda her paket
için bir veritabanı oluşturur ve tamamlandığında siler. Tüm çalışma alanı
çalıştırması için test servislerini `pnpm test:ci` yönetir. Eksik bir test
sunucusu bir gerekçeyle atlandı (skip) olarak raporlanır; bu durum SQL
davranışının geçtiğine dair bir kanıt değildir.

## Neyin nerede yer aldığı {#what-lives-where}

- **Birim + modül testleri** kodun yanında bulunur: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Entegrasyon testleri** `<package>/test/` veya `<app>/test/` içinde bulunur.
- **E2E testleri** `<app>/e2e/` içinde bulunur (varsayılan olarak Playwright).
- **Performans + yük** testleri `<package>/benchmark/` içinde bulunur.

## Dört sayfa {#the-four-pages}

| Sayfa | Neleri kapsar |
| ----- | ------------- |
| [Test paketi referansı](./testing-package.md) | `@omnitron-dev/testing` API'si — asenkron yardımcılar, çalışma zamanı bağdaştırıcıları, mock ilkelleri |
| [Entegrasyon kalıpları](./integration.md) | `createTestModule` + `createApplication()`, bellek içi DB, sahte saatler (fake clocks), veritabanı temizliği |
| [Çalışma zamanları arası test](./cross-runtime.md) | Aynı test kaynağının Node + Bun + Deno üzerinde çalıştırılması |
| [React bileşeni testi](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, hata sınırları (error boundaries) |

Ayrıca modül başına test referansı:
[Titan / Test Etme / Modüller](../titan/testing/modules.md) —
o sayfada ele alınan modüller için mock tarifleri.

## Hızlı başvuru — her seviye için bir test {#quick-reference--one-test-per-level}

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

DI yok, asenkronluk yok, mock yok — yalnızca fonksiyonlar ve bunların
beklentileri.

### Modül {#module}

```typescript
import { describe, it, expect, vi } from 'vitest';
import { Container, Scope } from '@omnitron-dev/titan/nexus';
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

DI kapsayıcısı gerçektir; bağımlılıklar ise geçersiz kılma (override)
mekanizması üzerinden mock'lanır.

### Entegrasyon {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { createTestModule } from '@omnitron-dev/testing/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    // Application.create() has no `overrides` option — use createTestModule()
    // with `providers` overrides and build the Application from it.
    const mod = createTestModule({
      modules:   [new AppModule()],
      providers: [[MAILER_TOKEN, { useClass: FakeMailer }]],
    });
    const app = await mod.createApplication();
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

      await users.invite({ email: 'a@b.c', tier: 'pro' });

      expect(mailer.sent).toEqual([
        { to: 'a@b.c', template: 'welcome', data: { tier: 'pro' } },
      ]);
    } finally {
      await mod.cleanup();
    }
  });
});
```

Gerçek `Application`, gerçek DI, gerçek modüller arası akış — yalnızca en
dıştaki entegrasyon (posta gönderici / mailer) taklit edilir.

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
ölçülü şekilde çalıştırın.

## Modül bazında mock oluşturma {#per-module-mocking}

17 bağımsız Titan modülünün her biri için mock oluşturmanın en zahmetsiz yolu
[Titan / Test Etme / Modüller](../titan/testing/modules.md) sayfasındadır.
Bazı hızlı bağlantılar:

| Modül | Kalıp |
| ----- | ----- |
| `ConfigModule` | `get: () => ...` içeren `useValue` ConfigService |
| `LoggerModule` | `@omnitron-dev/titan/module/logger` içinden `createNullLogger()` |
| `TitanDatabaseModule` | Bellek içi SQLite veya işlem geri alma (transaction-rollback) destekli Postgres |
| `TitanCacheModule` | Yalnızca bellek içi L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | Hazır talepler (claims) döndüren `useValue` JWT servisi |
| `TitanMetricsModule` | `'memory'` depolama; `recordTyped` spy üzerinden doğrulama |
| `TitanHealthModule` | `'healthy'` döndüren tek bir gösterge |

Her modül, kendi sayfasında bir "En küçük mock" kod parçacığı sunar.

## En iyi uygulamalar {#best-practices}

- **Davranışı kanıtlayan en düşük seviyede test edin.** Aynı doğrulama için
  birim testi modül testinden, modül testi de entegrasyon testinden üstündür
  — 1000× hızda.
- **Davranışsal niyet başına tek doğrulama.** Birden fazla `expect`
  sorun değildir; ancak test başına birden fazla niyet bulunması hataları
  okumayı zorlaştırır.
- **Modül testlerinde gerçek DI kullanın.** Kapsayıcıyı mock'lamak,
  üretim ortamında ortaya çıkacak bağlama (wiring) hatalarını gizler.
- **Entegrasyon testlerinde gerçek Application kullanın.** Yaşam döngüsünü
  mock'lamak sıralama hatalarını gizler.
- **DB testleri için işlem geri alma (transaction-rollback) kullanın.** Daha
  hızlı ve izoledir. Temizlik için basmakalıp kod gerektirmez.
- **Sinyal işleyicisi kurulumunu atlamak için** test `Application.create`
  çağrısında **`disableGracefulShutdown: true`** kullanın.
- **Testleri paralel çalıştırın.** Vitest bunu varsayılan olarak yapar —
  testleri bağımsız tutun (paylaşılan modül durumu yok, paylaşılan DB satırı yok).

## Anti-pattern'ler {#anti-patterns}

- **Çerçeveyi mock'lamak.** `Application` veya `Container` bileşenlerini
  mock'lamak, kendi kodunuzu değil mock'u test ettiğiniz anlamına gelir.
- **Asenkron işlemler için uyutmak (sleep).** Vitest sahte zamanlayıcılarını
  veya `await someEvent` kullanın — `await delay(100)` tutarsız (flaky) testler
  üretir.
- **Yalnızca uçtan uca (E2E) test yazmak.** E2E entegrasyon hatalarını yakalar
  ancak geliştirme döngüsünü yavaşlatır. Doğrulamaları piramidin alt
  katmanlarına itin.
- **`dist/` yanında test dosyaları bulundurmak.** Testler kaynak koddan
  çalıştırılmalıdır; derlenmiş testler zamanla kayar (drift).

## Ayrıca bakınız {#see-also}

- [Test paketi referansı](./testing-package.md) — `@omnitron-dev/testing` API'si
- [Titan / Test Etme](../titan/testing/overview.md) — çerçeve düzeyinde rehber
- [Titan / Test Etme / Modüller](../titan/testing/modules.md) — modül başına mock tarifleri
- [Netron React testi](../frontend/netron/testing.md) — `TestNetronProvider`
