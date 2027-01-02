---
sidebar_position: 5
id: "id/titan/di/multi-injection"
slug: "/id/docs/titan/di/multi-injection"
title: "Multi-injeksi"
description: "Satu token, banyak provider — pola kanonis untuk plugin, validator, dan rantai middleware."
locale: "id"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Multi-injeksi {#multi-injection}

Multi-injeksi adalah satu token dengan banyak provider. Me-resolve token tersebut
akan mengembalikan array berisi semuanya. Ini adalah fondasi bagi setiap pola
plugin atau registri di Titan.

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
sedangkan `ProviderWithToken` mengetik properti alias sebagai `useToken`.)

Konsumen menginjeksi array tersebut dengan `@InjectAll` (atau `@InjectMany`) dari
`@omnitron-dev/titan/decorators` — **bukan** `@Inject`, yang hanya me-resolve
provider pertama:

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

Array tersebut berisi setiap provider yang terdaftar pada `VALIDATORS`,
sesuai urutan pendaftarannya. Pendaftaran multi-provider non-transien
menerima kunci cache `Symbol` privat sehingga beberapa provider pada token yang sama
(atau di seluruh container leluhur) tidak pernah bertabrakan di `instances` atau
`scopedInstances`; `resolveAll` dan `resolveMany` memberi container anak
kepemilikan atas resource scoped/request yang diwarisi sambil tetap menjaga singleton
pada container yang mendaftarkannya. Validator baru di modul baru
langsung masuk tanpa mengubah konsumen.

> **Gunakan `@InjectAll` / `resolveAll` — bukan `@Inject` / `resolve`:**
> `@InjectAll(token)` dan `@InjectMany(token)` diekspor dari
> `@omnitron-dev/titan/decorators` (bukan dari root `@omnitron-dev/titan`).
> Secara terprogram, panggil `container.resolveAll(VALIDATORS)` —
> `container.resolve(VALIDATORS)` biasa hanya me-resolve **provider pertama** yang
> terdaftar. Saat mendaftar secara terprogram pada token non-multi, teruskan
> `{ multi: true }` sebagai argumen ketiga ke `container.register(token, provider, { multi: true })`
> (atau buat token dengan `createMultiToken<T>(name)`).

## Mengapa ini penting {#why-this-matters}

Alternatifnya — sebuah registri yang dikelola oleh konsumen — mengikat erat
konsumen dan kontributor. Menambahkan validator baru berarti mengedit konsumen.
Dengan multi-injeksi, konsumen bergantung pada sebuah token; kontributor
bergantung pada token tersebut. Keduanya tidak pernah bertemu langsung.

Pola ini cocok untuk titik ekstensibilitas milik aplikasi di mana
beberapa modul fitur menyumbangkan implementasi tanpa mengedit
layanan konsumen:

- **Validator input/domain** — modul fitur mendaftarkan aturan,
  layanan aplikasi menjalankan semuanya.
- **Hook plugin atau audit sink** — modul menyumbangkan observer,
  dispatcher menyebarkan ke setiap handler yang terdaftar.
- **Formatter laporan/ekspor** — modul menyumbangkan formatter
  yang dikunci berdasarkan format output, eksportir mengumpulkannya melalui `@InjectAll`.

(Subsistem bawaan Titan seperti `titan-health`, middleware RPC Netron,
dan handler event menggunakan opsi modul eksplisit atau
API dekorator/registri, bukan token multi-injeksi DI.)

## Multi-token lintas modul {#cross-module-multi-tokens}

Multi-token dapat disusun lintas modul. Jika modul A mendaftarkan dua
provider dan modul B mendaftarkan satu provider, konsumen yang mengimpor keduanya
mendapatkan ketiganya:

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
`ExtraValidatorsModule` dari root, maka `SignupService` hanya melihat
validator inti — tidak ada perubahan kode lain yang diperlukan.

## Urutan {#order}

Provider didaftarkan sesuai urutan modulnya ditemukan, yang
mengikuti graf `imports`. Di dalam sebuah modul, pendaftaran mengikuti
urutan di `providers`. Hasilnya deterministik tetapi terikat pada
urutan impor, jadi jika urutan menjadi penting (rantai middleware, misalnya),
buatlah secara eksplisit:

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

Saat tidak ada provider yang terdaftar pada `VALIDATORS`, `container.resolveAll(VALIDATORS)`
mengembalikan array kosong `[]` (sedangkan `container.resolve(VALIDATORS)` melempar
`DependencyNotFoundError`). Selalu gunakan `resolveAll` / `@InjectAll` agar kasus
tanpa kontributor berjalan dengan rapi:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mencampur multi dan tunggal {#mixing-multi-and-single}

Mendaftarkan provider `multi: true` pada token yang sudah memiliki pendaftaran
tunggal akan mengubah pendaftaran token tersebut menjadi daftar multi-provider
yang berisi baik provider asli maupun yang baru (tidak melempar error).
Mendaftarkan provider tunggal *kedua* tanpa `multi: true` (dan tanpa
`{ override: true }`) akan melempar `DuplicateRegistrationError`. Jaga setiap token
agar tetap konsisten sebagai tunggal atau multi (`createMultiToken<T>`) untuk menghindari ambiguitas.

## Contoh nyata — registri plugin aplikasi / audit {#a-real-example--health-indicators}

Misalkan aplikasi Anda memungkinkan modul domain independen menyumbangkan
plugin audit-sink atau ekspor tanpa memodifikasi layanan pusat
(catatan: `titan-health` mendaftarkan indikator secara eksplisit melalui
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`,
atau `healthService.registerIndicator(...)`, bukan melalui multi-token DI):

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

Menambahkan `BillingAuditModule` ke modul root akan menyumbangkan
`BillingAuditSink` ke layanan mana pun yang menginjeksi `@InjectAll(AUDIT_SINKS)`.
Menghapus modul tersebut akan menghapus sink tanpa perubahan pada konsumen.

## Anti-pola {#anti-patterns}

- **Lupa `multi: true`.** Tanpa `multi: true` (atau `createMultiToken`
  dengan `{ multi: true }` eksplisit pada `container.register`), pendaftaran
  kedua melempar `DuplicateRegistrationError` kecuali `{ override: true }`
  diteruskan.
- **Menggunakan `@Inject` / `container.resolve` pada multi-token.** Keduanya hanya
  mengembalikan provider pertama (dan `resolve` melempar error saat kosong); selalu gunakan
  `@InjectAll` (dari `@omnitron-dev/titan/decorators`) dan `container.resolveAll`.
- **Perilaku bergantung urutan tanpa pengurutan eksplisit.** `resolveAll` mengembalikan
  array baru pada setiap pemanggilan, yang diurutkan berdasarkan pendaftaran. Jika konsumen Anda
  mengasumsikan urutan tertentu, kodekan urutan tersebut di dalam provider itu sendiri (field `priority`,
  langkah pengurutan) — jangan bergantung pada kebetulan urutan impor.
