---
sidebar_position: 2
id: "id/titan/validation/contracts"
slug: "/id/docs/titan/validation/contracts"
title: "Kontrak"
description: "Kontrak metode — mengikat skema input + output sebagai satu deklarasi tunggal."
locale: "id"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Kontrak {#contracts}

Sebuah `Contract` membundel skema input/output per metode (beserta metadata opsional) untuk keseluruhan layanan. `@Contract` menerapkannya pada **class** layanan, memetakan setiap nama metode ke `{ input, output, … }` miliknya.

## Bentuk dasar {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

Setiap `MethodContract` dapat mendeklarasikan `input`, `output`,
`errors` (berupa `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`), dan ekstensi `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Hal yang terjadi ketika kontrak diterapkan — `ValidationMiddleware`
membungkus setiap metode yang kontraknya mendeklarasikan `input` atau `output`
(`src/validation/validation-middleware.ts`):

1. **Validasi input.** Argumen pertama di-parse terhadap `input`
   metode sebelum isi metode dijalankan. Kegagalan akan melempar
   `ValidationError` (status 422).
2. **Validasi output.** Nilai kembalian di-parse terhadap `output`
   setelah isi metode dijalankan. Kegagalan akan melempar `ValidationError`
   yang sama — validasi output berjalan melalui jalur `validateAsync`
   yang identik dengan input. Untuk metode `stream`, setiap item yang
   di-yield divalidasi terhadap `output`.
3. **Eksposur metadata.** Dekorator menyimpan kontrak di dalam metadata
   refleksi (`validation:contract`) dan menggabungkannya ke dalam
   metadata `netron:service` layanan, sehingga klien (dan konsol
   Omnitron) dapat melakukan introspeksi terhadapnya.

## Mengapa kontrak, bukan sekadar skema {#why-contracts-not-just-schemas}

Dekorator `@Validate(mc)` tingkat metode memvalidasi satu metode di tempat.
Dekorator `@Contract` tingkat class menambahkan:

- **Satu objek kontrak untuk keseluruhan layanan.** Definisikan `input`/`output`
  setiap metode dalam satu peta tunggal, impor, lalu gunakan kembali di sisi klien.
- **Validasi output di batas layanan.** Menangkap bug seperti "Saya mengembalikan
  `undefined` padahal menjanjikan `User`" sebelum nilainya keluar dari layanan.
  (Berjalan di dev maupun prod — lihat di bawah.)
- **Introspeksi format kabel (wire-format).** Karena kontrak disimpan dalam
  metadata layanan, konsol Omnitron dapat merendernya untuk layanan apa pun
  yang terdaftar.
- **Pembuatan versi (versioning).** Sebuah kontrak membawa metadata termasuk
  `version`, di samping versi layanan.
- **Skema error per status.** Peta `errors` pada `MethodContract` mengikat
  skema Zod ke setiap status HTTP yang dapat dikembalikan oleh metode tersebut.

## Pembuatan versi {#versioning}

Nilai `version` kontrak berada di dalam metadatanya, terlepas dari
versi layanan:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Kompatibilitas rollout respons (`checkResponseCompatibility`) {#response-rollout-compatibility}

Sebelum meluncurkan (rollout) atau mengembalikan (rollback) perubahan skema respons
di seluruh pembaca dan penyedia yang di-deploy secara independen, periksa urutan
rollout dengan `checkResponseCompatibility({ current, next })` dari
`@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`,
`ResponseCompatibility`):

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Setiap sampel dikloning melalui `structuredClone` sebelum validasi sehingga skema
tidak dapat memutasi fixture; skema yang menolak sampel versinya sendiri akan
langsung melempar error. Gunakan `result.rollout` dan `result.rollback` di gerbang
rilis untuk memastikan apakah pembaca atau penyedia yang harus di-deploy lebih dulu,
atau apakah suatu perubahan berstatus `blocked` dan memerlukan ekspansi multi-langkah.

## Templat kontrak bawaan {#predefined-contract-templates}

Namespace `Contracts` menyediakan bentuk-bentuk yang siap pakai:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

Untuk kontrak yang sepenuhnya kustom, tersedia juga `contractBuilder()` bergaya fluent:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Skema error per status {#per-status-error-schemas}

Sebuah `MethodContract` dapat mendeklarasikan payload error untuk setiap status
(field `errors` adalah `Record<number, ZodSchema>` — status HTTP → skema
payload):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

Skema-skema ini adalah *kontrak bertipe untuk error yang Anda kirimkan*, bukan
pencegat otomatis. Lempar error yang divalidasi kontrak dengan
`ContractError.create(contract, method, status, payload)` — ini mencari skema
untuk metode+status tersebut dan mem-parse `payload` terhadapnya, sehingga
payload error yang tidak sesuai format langsung gagal di sumbernya:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

Tipe statis dari `payload` disimpulkan dari kontrak melalui
`ContractTypes.Errors`, sehingga status yang tidak terdaftar atau payload yang
tidak cocok dengan skema akan menghasilkan error pada waktu kompilasi.

## Kapan menggunakan `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Kedua dekorator membawa **bentuk `MethodContract` yang sama** — `@Validate`
menerima satu `MethodContract` dan `@Contract` menerima peta dari objek tersebut.
Jadi pilihannya bukan tentang *fitur validasi mana* yang Anda dapatkan (keduanya
mendukung `input`, `output`, `errors`, `stream`, `options`); melainkan tentang
*di mana skema berada* dan apakah Anda menginginkan satu objek kontrak bernama,
berversi, dan dapat diintrospeksi.

| Gunakan `@Validate(mc)` (metode) saat …                         | Gunakan `@Contract(c)` (class) saat …                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------ |
| Anda ingin menganotasi satu metode di tempat                    | Anda menginginkan satu kontrak yang mencakup banyak metode         |
| Skema bersifat lokal untuk metode tersebut                      | Anda menginginkan satu objek kontrak yang dapat digunakan kembali  |
| Anda tidak memerlukan kontrak bernama/berversi                  | Kontrak bersifat stabil dan layak diberi versi                     |
| Cakupan kontrak kecil / ad hoc                                  | Klien/konsol harus mengintrospeksi seluruh API                     |

`@Validate` adalah dekorator metode per metode; `@Contract` adalah
dekorator class untuk seluruh layanan. Ketika keduanya ada, `@Validate`
tingkat metode menang untuk metode tersebut (middleware memeriksa
`validation:method` sebelum kontrak class). Alias praktis
`@ValidateInput(schema)` dan `@ValidateOutput(schema)` membungkus `@Validate`
untuk kasus input saja / output saja.

## Validasi output {#output-validation}

Ketika sebuah `MethodContract` mendeklarasikan `output`, nilai kembalian akan
divalidasi (baik di dev maupun prod). Biayanya kecil tetapi tidak nol
(~1µs per objek). Tidak ada field toggle per lingkungan bawaan pada
kontrak; kendalikan sendiri (misalnya hilangkan `output` di luar dev, atau
melalui `options`) jika hasil profiling menunjukkan hal itu berpengaruh. Validasi
output menangkap bug yang jika dibiarkan akan terkirim sebagai respons yang
tidak kompatibel pada wire format.

## Anti-pola {#anti-patterns}

- **Skema inline di setiap metode.** Definisikan skema satu kali (di dalam
  file `schemas.ts`) lalu impor. Skema inline menyebabkan ketidaksinkronan
  antara server dan klien.
- **Memvalidasi output dari setiap metode.** Khususkan skema output untuk
  metode `@Public`. Metode internal sudah bertipe oleh TypeScript;
  validasi runtime di sana hanya menjadi overhead tanpa manfaat.
