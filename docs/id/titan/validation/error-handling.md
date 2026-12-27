---
sidebar_position: 3
id: "id/titan/validation/error-handling"
slug: "/id/docs/titan/validation/error-handling"
title: "Penanganan Error Validasi"
description: "Apa yang dilihat klien saat validasi gagal — dan cara membentuknya."
locale: "id"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Penanganan Error Validasi {#validation-error-handling}

Saat validasi gagal, framework akan melempar `ValidationError`.
Klien menerima kelas yang sama dengan payload yang sama melalui jaringan.
Halaman ini membahas isi dari error tersebut dan cara menyesuaikan
bentuk yang diterima klien.

## Bentuk error default {#default-error-shape}

`ValidationError` kanonis (dari `@omnitron-dev/titan/errors`)
mewarisi `TitanError`, sehingga membawa `code` / `httpStatus` / `details`
seperti error lainnya. Masalah validasi berada di dalam `details.errors`, dan
lokasi setiap masalah berupa **`path` string bertitik**:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> `ValidationError` ringan dari
> `@omnitron-dev/titan/validation` (yang digunakan oleh `ValidationEngine`)
> berbeda: di sana, `code` berupa string `'VALIDATION_ERROR'` dan
> `statusCode` bernilai `422`, serta `toJSON()` miliknya menghasilkan `{ code, message,
> errors }`. Keduanya mengekspos daftar masalah di bawah array `errors`, bukan
> `fields`.

Kode status `422` mengikuti konvensi REST untuk "valid secara sintaks tetapi
salah secara semantik". Untuk request yang gagal di-parse sama sekali (msgpack
rusak, layanan tidak dikenal), framework menggunakan `400`.

## Di sisi klien {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

Error tersebut dipertahankan saat melintasi jaringan — Netron melakukan serialisasi
`TitanError` dan menghidrasi ulang sebagai kelas yang sama (hierarkinya
dibagikan melalui `@omnitron-dev/netron-protocol`), sehingga `code`, `httpStatus`,
dan `details` tetap utuh.

## Error field terstruktur {#structured-field-errors}

Setiap entri dalam `validationErrors` (dicerminkan di `details.errors`):

| Field      | Tipe       | Arti                                                     |
| ---------- | ---------- | -------------------------------------------------------- |
| `path`     | `string`   | Path bertitik ke field yang bermasalah (`'address.zip'`) |
| `message`  | `string`   | Pesan yang mudah dibaca manusia (dari Zod atau override) |
| `code`     | `string`   | Kode masalah Zod (`invalid_format`, `too_small`)         |
| `expected` | `unknown?` | Apa yang diharapkan (bila berlaku)                       |
| `received` | `unknown?` | Apa yang diterima (bila berlaku)                         |

`path` dibangun dengan menggabungkan path masalah Zod menggunakan `.` — sehingga
field bersarang terbaca seperti `'address.zip'`. Form frontend dapat menggunakannya secara langsung:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Menyesuaikan pesan {#customising-messages}

Pesan per field melalui Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Atau secara global melalui error map kustom:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## Menerjemahkan ke format klien {#translating-to-client-formats}

`ValidationError` kanonis memiliki metode helper untuk format umum
dan kueri per field:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` juga merupakan pilihan yang tepat untuk
dimasukkan ke dalam body respons API.)

## Error validasi vs error domain {#validation-vs-domain-errors}

Dua kategori error yang mudah tertukar:

- **`ValidationError`** — input tidak cocok dengan skema. Status
  422. Klien harus memperbaiki input.
- **Error konflik / domain** — input cocok dengan skema tetapi
  tidak dapat diterapkan (email sudah digunakan, pesanan sudah dikirim).
  Status 409, dilempar melalui `Errors.conflict(...)` (sebuah `TitanError` dengan
  `ErrorCode.CONFLICT`) atau `DomainError`. Klien harus mencoba lagi dengan
  input yang berbeda atau menampilkan pesan domain.

Gunakan yang tepat. Melempar `ValidationError` untuk "email sudah
digunakan" memberi tahu klien "email Anda salah format", yang merupakan informasi yang keliru.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Anti-pattern {#anti-patterns}

- **Menangkap `ValidationError` lalu melempar ulang sebagai `Error`.** Ini
  menghilangkan detail terstruktur; klien hanya melihat 500 yang tidak jelas.
- **Memvalidasi di dalam body metode secara manual.** Ini meniadakan
  keunggulan performa validator yang telah dikompilasi sebelumnya dan menduplikasi
  skema. Gunakan `@Validate` atau `@Contract`.
- **Mengembalikan error validasi sebagai nilai sukses.** Respons 200
  dengan array `errors` memaksa klien memeriksa status HTTP
  sekaligus body-nya. Lempar error-nya; biarkan framework memberi sinyal kegagalan.

→ Kembali ke [Ikhtisar Validasi](./overview.md).

## Upload HTTP yang ditolak {#rejected-http-uploads}

Transport HTTP Node native mengembalikan `413` yang berkorelasi sebelum memanggil
layanan ketika panjang yang dideklarasikan atau body yang di-stream melebihi
`maxRequestSize`. Transport tersebut membuang sisa input tanpa menyimpan chunk-nya.
Menutup socket segera setelah mengirim penolakan dapat mereset upload
yang masih berlangsung, sehingga menyebabkan klien melihat `EPIPE` atau `ECONNRESET` alih-alih
hasil HTTP. Oleh karena itu, transport membiarkan arah respons dan request
selesai terlebih dahulu sebelum penutupan yang diminta dilakukan.

Upload yang ditolak tetap dibatasi oleh `requestTimeout`; jika eksekusi request
biasa secara eksplisit menonaktifkan timeout tersebut, default normal 30 detik
tetap membatasi pembuangan body yang ditolak. Klien yang tidak pernah menyelesaikan
upload tidak dapat mempertahankan request yang ditolak itu tetap hidup tanpa batas waktu. Batas admisi
dan validasi layanan tetap independen.
