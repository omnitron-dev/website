---
sidebar_position: 5
id: "id/titan/di/multi-injection"
slug: "/id/docs/titan/di/multi-injection"
title: "Multi-injeksi"
description: "Satu token, banyak penyedia — pola kanonis untuk plugin, validator, dan rantai middleware."
locale: "id"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Multi-injeksi {#multi-injection}

Multi-injeksi adalah satu token dengan banyak penyedia. Melakukan resolusi pada token tersebut akan mengembalikan array yang berisi semuanya. Ini adalah fondasi bagi setiap pola plugin atau registri di Titan.

## Pola dasar {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

Konsumen menyuntikkan array tersebut:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Array tersebut berisi setiap penyedia yang didaftarkan pada `VALIDATORS`, sesuai urutan pendaftarannya. Validator baru di modul baru dapat langsung masuk tanpa mengubah konsumen.

> Titan juga menyediakan dekorator khusus `@InjectAll(token)`
> (`@omnitron-dev/titan`) yang secara eksplisit melakukan resolusi *semua* penyedia
> yang terikat pada sebuah token ke dalam array — gunakan dekorator ini saat
> Anda ingin maksudnya terlihat jelas tanpa ambigu di lokasi injeksi.

## Mengapa ini penting {#why-this-matters}

Alternatifnya — registri yang dikelola oleh konsumen — mengikat erat konsumen
dan kontributor. Menambahkan validator baru berarti harus mengedit konsumen.
Dengan multi-injeksi, konsumen bergantung pada sebuah token; kontributor
bergantung pada token tersebut. Keduanya tidak pernah bertemu langsung.

Ini adalah inti dari setiap titik ekstensi di Titan:

- **Indikator kesehatan** — modul berkontribusi, agregator
  mengonsumsi.
- **Middleware DI** — modul berkontribusi, kontainer mengonsumsi.
- **Middleware RPC Netron** — modul berkontribusi, Netron mengonsumsi.
- **Tugas fase siklus hidup** — modul berkontribusi, koordinator
  mengonsumsi.
- **Penangan event kustom** — modul berkontribusi, bus mengonsumsi.

Semuanya menggunakan multi-injeksi di baliknya.

## Multi-token lintas modul {#cross-module-multi-tokens}

Multi-token dapat dikomposisikan lintas modul. Jika modul A mendaftarkan dua
penyedia dan modul B mendaftarkan satu penyedia, konsumen yang mengimpor keduanya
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

Akumulasi ini merupakan komposisi runtime dari `imports`. Hapus
`ExtraValidatorsModule` dari modul root, dan `SignupService` hanya akan melihat
validator inti — tanpa perlu mengubah kode lainnya.

## Urutan {#order}

Penyedia didaftarkan sesuai urutan ditemukannya modul mereka, yang
mengikuti graf `imports`. Di dalam sebuah modul, pendaftaran mengikuti
urutan pada `providers`. Hasilnya bersifat deterministik namun terikat pada
urutan impor, jadi jika urutan penting (misalnya rantai middleware),
buatlah secara eksplisit:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Array kosong opsional {#optional-empty-arrays}

Jika tidak ada penyedia yang terdaftar, resolusi multi-token mengembalikan array
kosong — bukan `undefined`, dan tidak melempar error. Artinya konsumen dapat menulis
kode yang menangani kasus tanpa kontributor secara alami:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Mencampur multi dan tunggal {#mixing-multi-and-single}

Sebuah token bersifat multi atau tunggal. Anda tidak dapat mendaftarkan satu penyedia
tanpa `multi: true` dan penyedia lain dengan `multi: true` pada token yang sama —
kerangka kerja akan melempar error saat waktu pendaftaran.

Jika Anda membutuhkan pola "yang pertama menang", gunakan token tunggal biasa
ditambah `useExisting` untuk membuat alias ke implementasi yang dipilih. Jika Anda membutuhkan pola "semuanya", gunakan multi.

## Contoh nyata — indikator kesehatan {#a-real-example--health-indicators}

Modul ekosistem `titan-health` menggunakan multi-injeksi sehingga modul
mana pun dapat menyumbangkan indikator tanpa mengubah konsumen:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Menambahkan `PaymentsModule` ke modul root akan menambahkan indikator ke
agregator kesehatan. Menghapus modul akan menghapus indikator tersebut.
Tidak ada perubahan kode lainnya.

Nama dan bentuk token yang persis dimiliki oleh `titan-health`; pola
yang ditunjukkan di atas adalah resep multi-injeksi secara umum.

## Anti-pola {#anti-patterns}

- **Lupa `multi: true`.** Tanpanya, pendaftaran kedua akan
  menimpa yang pertama. Gejalanya: hanya satu penyedia yang muncul di dalam
  array.
- **Memutasi array hasil resolusi.** Kontainer tidak melakukan penyalinan
  defensif. Memutasi array berarti memutasi hasil resolusi yang di-cache. Perlakukan
  array hasil resolusi sebagai baca-saja (*read-only*).
- **Perilaku bergantung urutan tanpa pengurutan eksplisit.** Jika konsumen
  Anda mengasumsikan urutan tertentu, enkodekan urutan tersebut di dalam
  penyedia itu sendiri (field `priority`, langkah pengurutan) — jangan bergantung
  pada kebetulan urutan impor.
