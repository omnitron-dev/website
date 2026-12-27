---
sidebar_position: 1
id: "tr/testing/index"
slug: "/tr/docs/testing"
title: "Genel Bakış"
description: "Bu yığın üzerinde geliştirilen uygulamalar nasıl test edilir — birim, entegrasyon, çapraz çalışma zamanı, E2E."
locale: "tr"
canonicalId: "testing/index"
canonicalSha256: "e24eb187db85056f"
---

# Test Etme {#testing}

Bu yığın üzerinde test yazmaya yönelik pragmatik bir rehber. Tek bir sınıfın birim testlerinden, gerçek bir React uygulamasını gerçek bir Netron istemcisi üzerinden süren E2E testlerine kadar dört düzeyi kapsar.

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

| Düzey | Ne | Araç | Hız | Ne zaman |
| ----- | -- | ---- | --- | -------- |
| **Birim** | Tek sınıf / fonksiyon | Vitest | μs–ms | Saf mantık |
| **Modül** | DI grafiği + mock'lar | Vitest + `Application.create({ overrides })` | ms | Servis etkileşimi |
| **Entegrasyon** | Gerçek uygulama, bellek içi altyapı | Vitest + Titan test araçları | Onlarca ms | Modüller arası akış |
| **E2E** | Gerçek daemon, gerçek istemci | Vitest / Playwright | saniyeler | Tüm sistem |

## Araçlar {#tooling}

| Paket | Rol |
| ----- | --- |
| [`vitest`](https://vitest.dev/) | Test çalıştırıcı. Yerleşik ESM, TypeScript, hızlı. |
| [`@omnitron-dev/testing`](./testing-package.md) | Çapraz çalışma zamanı yardımcıları + async temel yapıları + Titan'a özgü test tutkalı |
| [`@playwright/test`](https://playwright.dev/) | E2E tarayıcı otomasyonu. Web uygulaması tarafından kullanılır. |
| [`@omnitron-dev/netron-react/test`](../frontend/netron/testing.md) | Netron çağrısı yapan React bileşenleri için `TestNetronProvider` |
| Test fikstürü veritabanları | Gerçek uygulama migrasyonlarına sahip özel PostgreSQL veritabanları; hiçbir zaman çalışan daemon veritabanı değildir |

Omnitron SQL entegrasyon paketleri, test PostgreSQL sunucusu üzerinde her paket için bir veritabanı oluşturur ve tamamlandıktan sonra kaldırır. Tam çalışma alanı çalıştırması için test servislerinin yönetimi `pnpm test:ci` komutuna aittir. Eksik bir test sunucusu bir gerekçeyle atlandı (skip) olarak raporlanır; bu, SQL davranışının geçtiğinin kanıtı değildir.

## Neyin nerede yer aldığı {#what-lives-where}

- **Birim + modül testleri** kodun yanında yer alır: `src/foo.ts` +
  `src/__tests__/foo.test.ts`.
- **Entegrasyon testleri** `<package>/test/` veya `<app>/test/` dizininde yer alır.
- **E2E testleri** `<app>/e2e/` dizininde yer alır (teamül gereği Playwright).
- **Performans + yük** testleri `<package>/benchmark/` dizininde yer alır.

## Dört sayfa {#the-four-pages}

| Sayfa | Kapsadığı konular |
| ----- | ----------------- |
| [Test paketi başvurusu](./testing-package.md) | `@omnitron-dev/testing` API'si — async yardımcıları, çalışma zamanı bağdaştırıcıları, mock temel yapıları |
| [Entegrasyon desenleri](./integration.md) | `Application.create({ overrides })`, bellek içi DB, sahte saatler, transaction geri alma (rollback) |
| [Çapraz çalışma zamanı testleri](./cross-runtime.md) | Node + Bun + Deno üzerinde çalışan aynı test kaynağı |
| [React bileşen testleri](./react.md) | `TestNetronProvider`, `createMockService`, Suspense, hata sınırları |

Ayrıca modül bazında test başvurusu:
[Titan / Test / Modüller](../titan/testing/modules.md) —
bu sayfada ele alınan modüller için mock tarifleri.

## Hızlı başvuru — her düzey için bir test {#quick-reference--one-test-per-level}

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

DI yok, async yok, mock yok — yalnızca fonksiyonlar ve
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

DI konteyneri gerçektir; bağımlılıklar ise override mekanizması
aracılığıyla mock'lanır.

### Entegrasyon {#integration}

```typescript
import { describe, it, expect } from 'vitest';
import { Application } from '@omnitron-dev/titan';
import { AppModule } from './app.module.js';
import { FakeMailer } from './test/fakes.js';
import { MAILER_TOKEN } from './tokens.js';

describe('user invite flow', () => {
  it('creates a user and queues a welcome email', async () => {
    const app = await Application.create({
      modules:   [AppModule],
      overrides: [{ provide: MAILER_TOKEN, useClass: FakeMailer }],
      disableGracefulShutdown: true,
    });
    await app.start();

    try {
      const users  = await app.resolve(UsersService);
      const mailer = await app.resolve(MAILER_TOKEN) as FakeMailer;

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

Gerçek `Application`, gerçek DI, gerçek modüller arası akış — yalnızca
en dıştaki entegrasyon (posta gönderici) taklit edilir.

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

## Modül bazında mock'lama {#per-module-mocking}

14 Titan modülünün her biri için mock oluşturmanın en ucuz yolu
[Titan / Test / Modüller](../titan/testing/modules.md) sayfasındadır.
Bazı hızlı bağlantılar:

| Modül | Desen |
| ----- | ----- |
| `ConfigModule` | `get: () => ...` içeren `useValue` ConfigService |
| `LoggerModule` | `@omnitron-dev/titan/module/logger` içinden `createNullLogger()` |
| `TitanDatabaseModule` | Bellek içi SQLite veya transaction geri almalı (rollback) Postgres |
| `TitanCacheModule` | Yalnızca bellek içi L1 |
| `TitanRedisModule` | `ioredis-mock` |
| `TitanAuthModule` | Hazır claim'ler döndüren `useValue` JWT servisi |
| `TitanMetricsModule` | `'memory'` depolaması; `recordTyped` spy'ı üzerinden doğrulayın |
| `TitanHealthModule` | `'healthy'` döndüren tek bir gösterge |

Her modül kendi sayfasında bir "En küçük mock" kod parçacığı sunar.

## En iyi uygulamalar {#best-practices}

- **Davranışı kanıtlayan en düşük düzeyde test edin.** Aynı
  doğrulama için bir birim testi bir modül testinden, o da bir
  entegrasyon testinden iyidir — 1000× daha hızlıdır.
- **Davranışsal niyet başına bir doğrulama.** Birden fazla `expect`
  sorun değildir; test başına birden fazla niyet olması başarısızlıkların okunmasını zorlaştırır.
- **Modül testleri için gerçek DI kullanın.** Konteyneri mock'lamak,
  üretimde karşınıza çıkacak bağlama (wiring) hatalarını gizler.
- **Entegrasyon testleri için gerçek Application kullanın.** Yaşam döngüsünü
  mock'lamak sıralama hatalarını gizler.
- **DB testleri için transaction geri alma (rollback) kullanın.** Daha hızlı ve izoledir.
  Temizlik için basmakalıp kod gerektirmez.
- **Testlerde `Application.create` üzerinde `disableGracefulShutdown: true` kullanın**;
  böylece sinyal işleyici kurulumu atlanır.
- **Testleri paralel çalıştırın.** Vitest bunu varsayılan olarak yapar —
  testleri bağımsız tutun (paylaşılan modül durumu yok, paylaşılan DB satırları yok).

## Anti-pattern'ler {#anti-patterns}

- **Çerçeveyi (framework) mock'lamak.** `Application` veya
  `Container`'ı mock'lamak, kendi kodunuzu değil mock'u test ettiğiniz
  anlamına gelir.
- **Async için uyutmak (sleep).** Vitest sahte zamanlayıcılarını (fake timers) veya
  `await someEvent` kullanın — `await delay(100)` tutarsız (flaky) test fabrikasıdır.
- **Yalnızca uçtan uca (E2E) test yazmak.** E2E entegrasyon hatalarını yakalar ancak
  geliştirme döngüsünü yavaşlatır. Doğrulamaları piramidin alt katmanlarına itin.
- **`dist/` yanında test dosyaları bulundurmak.** Testler kaynak
  koddan çalıştırılmalıdır; derlenmiş testler kaymaya (drift) uğrar.

## Ayrıca bakınız {#see-also}

- [Test paketi başvurusu](./testing-package.md) — `@omnitron-dev/testing` API'si
- [Titan / Test](../titan/testing/overview.md) — çerçeve düzeyinde rehber
- [Titan / Test / Modüller](../titan/testing/modules.md) — modül bazında mock tarifleri
- [Netron React testleri](../frontend/netron/testing.md) — `TestNetronProvider`
