---
sidebar_position: 3
id: "id/titan/validation/error-handling"
slug: "/id/docs/titan/validation/error-handling"
title: "Penanganan Error Validasi"
description: "Apa yang dilihat klien saat validasi gagal — dan cara membentuk responsnya."
locale: "id"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Penanganan Error Validasi {#validation-error-handling}

Kegagalan validasi menghasilkan salah satu dari dua bentuk error bergantung pada lapisan mana yang berjalan:

- **Validasi input `@Contract` RPC Netron otomatis (`validateMethodInput`)**
  melempar `TitanError` dengan `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'`, dan `details.fields` diisi **hanya**
  ketika `NODE_ENV === 'development'` (detail minimal di lingkungan produksi
  mencegah pengungkapan skema).
- **`ValidationEngine` / `ValidationMiddleware` (yang secara eksplisit membungkus `@Validate`
  atau `@Contract`)** melempar `ValidationError` (status `422`) dengan error
  per bidang yang terstruktur.

Halaman ini membahas kedua bentuk error tersebut serta cara menyesuaikan pesan
validasi yang ditampilkan kepada klien.

## Bentuk error bawaan {#default-error-shape}

### Kegagalan `@Contract` RPC Netron otomatis (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Ketika dispatcher RPC bawaan Netron menolak argumen `input` `@Contract` yang
tidak valid, klien menerima `TitanError` (`400`) alih-alih `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `ValidationError` (`422`) dari `@omnitron-dev/titan/errors` dan `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

`ValidationError` kanonis (dari `@omnitron-dev/titan/errors`) merupakan
turunan dari `TitanError`, sehingga membawa `code` / `httpStatus` / `details`
seperti error lainnya. Masalah validasi tersimpan di `details.errors`, dan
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

> `ValidationError` ringan dari `@omnitron-dev/titan/validation` (yang
> digunakan oleh `ValidationEngine`) berbeda: di sana, `code` berupa string
> `'VALIDATION_ERROR'` dan `statusCode` bernilai `422`, serta `toJSON()`
> miliknya menghasilkan `{ code, message, errors }`. Keduanya mengekspos
> daftar masalah di bawah array `errors`, bukan `fields`.

Kode status `422` mengikuti konvensi REST untuk "valid secara sintaksis tetapi
salah secara semantik". Untuk permintaan yang gagal di-parse sama sekali
(msgpack rusak, layanan tidak dikenal), framework menggunakan `400`.

## Di sisi klien {#on-the-client-side}

Periksa baik `ValidationError` (`422`, ketika layanan Anda melempar
`ValidationError` kanonis atau membungkus dengan `ValidationMiddleware`)
maupun `ErrorCode.INVALID_ARGUMENT` (`400`, ketika pemeriksaan input
`@Contract` otomatis milik Netron menolak panggilan):

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Ketika suatu layanan melempar `ValidationError` kanonis dari
`@omnitron-dev/titan/errors` (atau `TitanError` dari pemeriksaan `@Contract`
otomatis Netron), Netron melakukan serialisasi `TitanError` dan merehidrasinya
pada peer biner (serta memetakannya ke status HTTP + body JSON pada HTTP),
dengan mempertahankan `code`, `httpStatus`, dan `details`.

:::caution{title="Jebakan kelas ganda in-process"}
Saat menangkap error validasi secara **in-process** dari `ValidationEngine` atau
`ValidationMiddleware` (yang membungkus `@Validate` / `@Contract`), objek yang
dilempar adalah `ValidationError` ringan dari `@omnitron-dev/titan/validation` —
**bukan** subkelas `TitanError` dari `@omnitron-dev/titan/errors`. Menguji
`e instanceof ValidationError` terhadap kelas dari `/errors` akan mengembalikan
`false` secara in-process; impor `ValidationError` yang sesuai dari
`@omnitron-dev/titan/validation` atau periksa
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Error bidang terstruktur {#structured-field-errors}

Setiap entri dalam `validationErrors` (dicerminkan pada `details.errors`):

| Bidang     | Tipe       | Arti                                                           |
| ---------- | ---------- | -------------------------------------------------------------- |
| `path`     | `string`   | Path bertitik menuju bidang yang bermasalah (`'address.zip'`)  |
| `message`  | `string`   | Pesan yang mudah dibaca manusia (dari Zod atau override)       |
| `code`     | `string`   | Kode masalah Zod (`invalid_format`, `too_small`)               |
| `expected` | `unknown?` | Nilai yang diharapkan (jika berlaku)                           |
| `received` | `unknown?` | Nilai yang diterima (jika berlaku)                             |

`path` dibangun dengan menggabungkan path masalah Zod menggunakan `.` —
sehingga bidang bersarang terbaca seperti `'address.zip'`. Form frontend
dapat menggunakannya secara langsung:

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

Pesan per bidang melalui Zod:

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

`ValidationError` kanonis memiliki metode bantu untuk format umum dan kueri
per bidang:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` juga merupakan hal yang tepat untuk
dimasukkan ke dalam body respons API.)

## Error validasi vs error domain {#validation-vs-domain-errors}

Dua kategori error yang mudah tertukar:

- **`ValidationError`** — input tidak sesuai dengan skema. Status 422.
  Klien harus memperbaiki input.
- **Error konflik / domain** — input sesuai dengan skema tetapi tidak dapat
  diterapkan (email sudah digunakan, pesanan sudah dikirim). Status 409,
  dilempar melalui `Errors.conflict(...)` (sebuah `TitanError` dengan
  `ErrorCode.CONFLICT`) atau `DomainError`. Klien harus mencoba lagi dengan
  input berbeda atau menampilkan pesan domain.

Gunakan yang tepat. Melempar `ValidationError` untuk "email sudah digunakan"
memberi tahu klien "format email Anda salah", yang merupakan informasi keliru.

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

- **Menangkap `ValidationError` lalu melemparnya kembali sebagai `Error`.**
  Ini menghilangkan detail terstruktur; klien hanya melihat 500 yang tidak
  informatif.
- **Melakukan validasi secara manual di dalam body metode.** Ini menghilangkan
  keunggulan performa validator yang sudah dikompilasi sebelumnya dan
  menduplikasi skema. Gunakan `@Validate` atau `@Contract`.
- **Mengembalikan error validasi sebagai nilai sukses.** Respons 200 dengan
  array `errors` memaksa klien memeriksa status HTTP sekaligus body respons.
  Lempar error tersebut; biarkan framework yang menandakan kegagalan.

→ Kembali ke [Ikhtisar Validasi](./overview.md).

## Unggahan HTTP yang ditolak {#rejected-http-uploads}

Transport HTTP Node native mengembalikan `413` yang berkorelasi sebelum
memanggil layanan ketika panjang yang dideklarasikan maupun body yang di-stream
melebihi `maxRequestSize`. Transport tersebut membuang sisa input tanpa
menyimpan chunk-nya. Menutup socket segera setelah mengirim penolakan dapat
mereset unggahan yang masih berlangsung, menyebabkan klien melihat `EPIPE` atau
`ECONNRESET` alih-alih hasil HTTP. Oleh karena itu, transport membiarkan arah
respons dan permintaan selesai sebelum penutupan yang diminta dilakukan.

Unggahan yang ditolak tetap dibatasi oleh `requestTimeout`; jika eksekusi
permintaan biasa secara eksplisit menonaktifkan timeout tersebut, batas default
normal 30 detik tetap membatasi pembuangan body yang ditolak. Klien yang tidak
pernah menyelesaikan unggahan tidak dapat membiarkan permintaan yang ditolak
tersebut tetap hidup tanpa batas waktu. Batas admisi dan validasi layanan tetap
independen.
