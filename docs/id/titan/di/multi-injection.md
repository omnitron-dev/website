---
sidebar_position: 5
id: "id/titan/di/multi-injection"
slug: "/id/docs/titan/di/multi-injection"
title: "Multi-injeksi"
description: "Satu token, banyak provider — pola kanonik untuk plugin, validator, dan rantai middleware."
locale: "id"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Multi-injeksi {#multi-injection}

Multi-injeksi adalah satu token dengan banyak provider. Me-resolve token tersebut akan mengembalikan sebuah array berisi semua provider tersebut. Ini adalah fondasi bagi setiap pola plugin atau registri di Titan.

## Pola dasar {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(`useExisting` juga diterima saat runtime melalui `defineExisting` / `@Module`,
sedangkan `ProviderWithToken` mengetikkan properti alias sebagai `useToken`.)

Konsumen menyuntikkan array tersebut dengan `@InjectAll` (atau `@InjectMany`) dari
`@omnitron-dev/titan/decorators` — **bukan** `@Inject`, yang hanya me-resolve
provider pertama:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Array tersebut berisi setiap provider yang terdaftar pada `VALIDATORS`,
sesuai urutan pendaftarannya. Pendaftaran multi-provider non-transient
menerima kunci cache `Symbol` privat sehingga beberapa provider pada token yang sama
(atau di seluruh container leluhur) tidak pernah bertabrakan di `instances` atau
`scopedInstances`; `resolveAll` dan `resolveMany` memberikan kepemilikan kepada child container
atas resource scoped/request yang diwariskan sambil tetap menyimpan singleton di
container yang mendaftarkannya. Validator baru di modul baru
dapat langsung masuk tanpa mengubah konsumen.

> **Gunakan `@InjectAll` / `resolveAll` — bukan `@Inject` / `resolve`:**
> `@InjectAll(token)` dan `@InjectMany(token)` diekspor dari
> `@omnitron-dev/titan/decorators` (bukan dari root `@omnitron-dev/titan`).
> Secara terprogram, panggil `container.resolveAll(VALIDATORS)` —
> `container.resolve(VALIDATORS)` biasa hanya me-resolve provider **pertama** yang
> terdaftar. Saat mendaftarkan secara terprogram pada token non-multi, teruskan
> `{ multi: true }` sebagai argumen ketiga ke `container.register(token, provider, { multi: true })`
> (atau buat token dengan `createMultiToken<T>(name)`).

## Mengapa ini penting {#why-this-matters}

Alternatifnya — registri yang dikelola oleh konsumen — mengikat erat konsumen
dan kontributor. Menambahkan validator baru berarti harus mengedit konsumen.
Dengan multi-injeksi, konsumen bergantung pada sebuah token; kontributor
bergantung pada token tersebut. Keduanya tidak pernah bertemu langsung.

Ini adalah inti dari setiap titik ekstensibilitas di Titan:

- **Indikator kesehatan (health indicators)** — modul berkontribusi, agregator
  mengonsumsi.
- **Middleware DI** — modul berkontribusi, container mengonsumsi.
- **Middleware Netron RPC** — modul berkontribusi, Netron mengonsumsi.
- **Tugas fase siklus hidup (lifecycle phase tasks)** — modul berkontribusi, koordinator
  mengonsumsi.
- **Penangan event kustom (custom event handlers)** — modul berkontribusi, bus mengonsumsi.

Semuanya menggunakan multi-injeksi di balik layar.

## Multi-token lintas modul {#cross-module-multi-tokens}

Multi-token dapat dikomposisikan di seluruh modul. Jika modul A mendaftarkan dua
provider dan modul B mendaftarkan satu provider, konsumen yang mengimpor keduanya
akan mendapatkan ketiganya:

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

Akumulasi tersebut merupakan komposisi runtime dari `imports`. Hapus
`ExtraValidatorsModule` dari root, maka `SignupService` hanya akan melihat
validator inti — tidak ada perubahan kode lain yang diperlukan.

## Urutan {#order}

Provider didaftarkan sesuai urutan modulnya ditemukan, yang
mengikuti graf `imports`. Di dalam sebuah modul, pendaftaran mengikuti
urutan di `providers`. Hasilnya bersifat deterministik tetapi terikat pada
urutan impor, jadi jika urutan menjadi hal yang penting (misalnya pada rantai middleware),
buatlah urutan tersebut secara eksplisit:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Array kosong opsional {#optional-empty-arrays}

Ketika tidak ada provider yang terdaftar pada `VALIDATORS`, `container.resolveAll(VALIDATORS)`
mengembalikan array kosong `[]` (sedangkan `container.resolve(VALIDATORS)` melempar
`DependencyNotFoundError`). Selalu gunakan `resolveAll` / `@InjectAll` agar
kasus tanpa kontributor tetap berjalan dengan bersih:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mencampur multi dan tunggal {#mixing-multi-and-single}

Mendaftarkan provider `multi: true` pada token yang sudah memiliki pendaftaran
tunggal akan mengonversi pendaftaran token tersebut menjadi daftar multi-provider
yang berisi provider asli dan provider baru (tidak melempar error).
Mendaftarkan provider tunggal *kedua* tanpa `multi: true` (dan tanpa
`{ override: true }`) akan melempar `DuplicateRegistrationError`. Jaga agar setiap token
tetap konsisten sebagai tunggal atau multi (`createMultiToken<T>`) untuk menghindari ambiguitas.

## Contoh nyata — indikator kesehatan {#a-real-example--health-indicators}

Modul ekosistem `titan-health` menggunakan multi-injeksi sehingga modul
mana pun dapat menyumbangkan indikator tanpa mengubah konsumen:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Menambahkan `PaymentsModule` ke modul root akan menambahkan indikator ke
agregator kesehatan. Menghapus modul tersebut akan menghapus indikatornya.
Tidak ada perubahan kode lainnya.

Nama dan bentuk token yang persis dimiliki oleh `titan-health`;
pola yang ditunjukkan di atas adalah resep umum multi-injeksi.

## Anti-pola {#anti-patterns}

- **Melupakan `multi: true`.** Tanpa `multi: true` (atau `createMultiToken`
  dengan `{ multi: true }` eksplisit pada `container.register`), pendaftaran
  kedua akan melempar `DuplicateRegistrationError` kecuali `{ override: true }`
  diteruskan.
- **Menggunakan `@Inject` / `container.resolve` pada multi-token.** Keduanya hanya
  mengembalikan provider pertama (dan `resolve` melempar error saat kosong); selalu gunakan
  `@InjectAll` (dari `@omnitron-dev/titan/decorators`) dan `container.resolveAll`.
- **Perilaku yang bergantung pada urutan tanpa pengurutan eksplisit.** `resolveAll` mengembalikan
  array baru pada setiap pemanggilan, yang diurutkan berdasarkan pendaftaran. Jika konsumen Anda mengasumsikan
  urutan tertentu, kodekan urutan tersebut di dalam provider itu sendiri (field `priority`,
  langkah pengurutan) — jangan bergantung pada kebetulan urutan impor.
