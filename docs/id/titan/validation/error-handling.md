---
sidebar_position: 3
id: "id/titan/validation/error-handling"
slug: "/id/docs/titan/validation/error-handling"
title: "Penanganan Error Validasi"
description: "Apa yang dilihat klien saat validasi gagal — dan cara membentuknya."
locale: "id"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Penanganan Error Validasi {#validation-error-handling}

Saat validasi gagal, framework akan melempar `ValidationError`. Klien
menerima kelas yang sama dengan payload yang sama melalui jaringan.
Halaman ini membahas isi error tersebut dan cara menyesuaikan bentuknya
untuk klien.

## Bentuk error default {#default-error-shape}

`ValidationError` kanonis (dari `@omnitron-dev/titan/errors`)
memperluas `TitanError`, sehingga membawa `code` / `httpStatus` / `details`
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
> `statusCode` bernilai `422`, serta `toJSON()` menghasilkan `{ code, message,
> errors }`. Keduanya mengekspos masalah di bawah array `errors`, bukan
> `fields`.

Kode status `422` mengikuti konvensi REST untuk "valid secara sintaksis tetapi
salah secara semantik". Untuk permintaan yang gagal di-parse sama sekali (msgpack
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

Error ini dipertahankan di seluruh jaringan — Netron melakukan serialisasi
`TitanError` dan menghidrasi ulang sebagai kelas yang sama (hierarkinya
dibagikan melalui `@omnitron-dev/netron-protocol`), sehingga `code`, `httpStatus`,
dan `details` tetap utuh.

:::caution{title="Jebakan dua kelas in-process"}
Saat menangkap error validasi secara **in-process** (di luar deserialisasi jaringan
Netron), `ValidationEngine`, `@Validate`, dan `@Contract` melempar
`ValidationError` ringan dari `@omnitron-dev/titan/validation` — **bukan**
subkelas `TitanError` dari `@omnitron-dev/titan/errors`. Menguji
`e instanceof ValidationError` terhadap kelas `/errors` akan mengembalikan `false`
secara in-process; impor `ValidationError` yang sesuai dari
`@omnitron-dev/titan/validation` atau periksa
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Error field terstruktur {#structured-field-errors}

Setiap entri dalam `validationErrors` (dicerminkan di `details.errors`):

| Field      | Tipe       | Arti                                                      |
| ---------- | ---------- | --------------------------------------------------------- |
| `path`     | `string`   | Path bertitik menuju field yang bermasalah (`'address.zip'`) |
| `message`  | `string`   | Pesan yang dapat dibaca manusia (dari Zod atau override)  |
| `code`     | `string`   | Kode masalah Zod (`invalid_format`, `too_small`)          |
| `expected` | `unknown?` | Nilai yang diharapkan (jika berlaku)                      |
| `received` | `unknown?` | Nilai yang diterima (jika berlaku)                        |

`path` dibentuk dengan menggabungkan path masalah Zod menggunakan `.` — sehingga
field bersarang terbaca seperti `'address.zip'`. Formulir frontend dapat menggunakannya secara langsung:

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

`ValidationError` kanonis memiliki metode pembantu untuk format
umum dan kueri per field:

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

- **`ValidationError`** — input tidak sesuai dengan skema. Status
  422. Klien harus memperbaiki input.
- **Error konflik / domain** — input sesuai dengan skema tetapi
  tidak dapat diterapkan (email sudah digunakan, pesanan sudah dikirim).
  Status 409, dilempar melalui `Errors.conflict(...)` (`TitanError` dengan
  `ErrorCode.CONFLICT`) atau `DomainError`. Klien harus mencoba lagi dengan
  input yang berbeda atau menampilkan pesan domain.

Gunakan yang tepat. Melempar `ValidationError` untuk "email sudah
digunakan" memberi tahu klien "email Anda salah format", yang tidak tepat.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Anti-pola {#anti-patterns}

- **Menangkap `ValidationError` lalu melemparnya kembali sebagai `Error`.** Menghapus
  detail terstruktur; klien hanya melihat 500 yang tidak jelas.
- **Melakukan validasi secara manual di dalam body metode.** Menghilangkan
  keuntungan performa validator yang dikompilasi sebelumnya dan menduplikasi
  skema. Gunakan `@Validate` atau `@Contract`.
- **Mengembalikan error validasi sebagai nilai sukses.** Respons 200
  dengan array `errors` memaksa klien memeriksa status HTTP sekaligus
  body-nya. Lempar error tersebut; biarkan framework yang memberi sinyal kegagalan.

→ Kembali ke [Ikhtisar Validasi](./overview.md).

## Unggahan HTTP yang ditolak {#rejected-http-uploads}

Transpor HTTP Node bawaan mengembalikan `413` yang berkorelasi sebelum memanggil
layanan ketika panjang yang dideklarasikan atau body yang di-stream melebihi
`maxRequestSize`. Transpor ini membuang sisa input tanpa menyimpan chunk-nya.
Menutup socket segera setelah mengirim penolakan dapat mereset unggahan
yang masih berlangsung, menyebabkan klien melihat `EPIPE` atau `ECONNRESET` alih-alih
hasil HTTP. Oleh karena itu, transpor membiarkan arah respons dan permintaan
selesai sebelum penutupan yang diminta dilakukan.

Unggahan yang ditolak tetap dibatasi oleh `requestTimeout`; jika eksekusi permintaan biasa
secara eksplisit menonaktifkan timeout tersebut, default normal 30 detik
tetap membatasi pembuangan body yang ditolak. Klien yang tidak pernah menyelesaikan
unggahan tidak dapat membuat permintaan yang ditolak tersebut tetap hidup tanpa batas waktu. Batas admisi
dan validasi layanan tetap berdiri sendiri.
