---
sidebar_position: 2
id: "id/titan/validation/contracts"
slug: "/id/docs/titan/validation/contracts"
title: "Kontrak"
description: "Kontrak metode — mengikat skema input + output sebagai satu deklarasi tunggal."
locale: "id"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Kontrak {#contracts}

Sebuah `Contract` membundel skema input/output per metode (ditambah metadata opsional) untuk keseluruhan layanan. `@Contract` menerapkannya pada **kelas** layanan, memetakan setiap nama metode ke `{ input, output, … }` miliknya.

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

Setiap `MethodContract` dapat mendeklarasikan `input`, `output`, `errors` (sebuah `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`), dan ekstensi `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Apa yang terjadi ketika kontrak diterapkan — `ValidationMiddleware` membungkus setiap metode yang kontraknya mendeklarasikan `input` atau `output` (`src/validation/validation-middleware.ts`):

1. **Validasi input.** Argumen pertama di-parse terhadap `input` metode sebelum isi metode dijalankan. Kegagalan akan melempar `ValidationError` (status 422).
2. **Validasi output.** Nilai kembalian di-parse terhadap `output` setelah isi metode dijalankan. Kegagalan melempar `ValidationError` yang sama — validasi output berjalan melalui jalur `validateAsync` yang identik dengan input. Untuk metode `stream`, setiap item yang dihasilkan (yielded) divalidasi terhadap `output`.
3. **Eksposur metadata.** Dekorator menyimpan kontrak di metadata refleksi (`validation:contract`) dan menggabungkannya ke metadata `netron:service` milik layanan, sehingga klien (dan konsol Omnitron) dapat melakukan introspeksi terhadapnya.

## Mengapa kontrak, bukan sekadar skema {#why-contracts-not-just-schemas}

`@Validate(mc)` tingkat metode memvalidasi satu metode di tempat. `@Contract` tingkat kelas menambahkan:

- **Satu objek kontrak untuk seluruh layanan.** Definisikan `input`/`output` setiap metode dalam satu peta tunggal, impor, dan gunakan kembali di sisi klien.
- **Validasi output di batas layanan.** Menangkap bug seperti "Saya mengembalikan `undefined` padahal menjanjikan `User`" sebelum nilai tersebut meninggalkan layanan. (Berjalan di dev maupun prod — lihat di bawah.)
- **Introspeksi format wire.** Karena kontrak disimpan di metadata layanan, konsol Omnitron dapat merendernya untuk layanan terdaftar mana pun.
- **Pembuatan versi.** Kontrak membawa metadata termasuk `version`, berdampingan dengan versi layanan.
- **Skema error per status.** Peta `errors` milik `MethodContract` mengikat skema Zod ke setiap status HTTP yang dapat dikembalikan oleh metode tersebut.

## Pembuatan versi {#versioning}

`version` milik kontrak berada di metadatanya, independen dari versi layanan:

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

## Templat kontrak bawaan {#predefined-contract-templates}

Namespace `Contracts` menyediakan bentuk-bentuk siap pakai:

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

Untuk kontrak yang sepenuhnya kustom, tersedia juga `contractBuilder()` yang fluent: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Skema error per status {#per-status-error-schemas}

Sebuah `MethodContract` dapat mendeklarasikan payload error untuk setiap status (field `errors` bertipe `Record<number, ZodSchema>` — status HTTP → skema payload):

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

Skema-skema ini adalah *kontrak bertipe untuk error yang Anda kirimkan*, bukan interceptor otomatis. Lempar error yang divalidasi kontrak dengan `ContractError.create(contract, method, status, payload)` — fungsi ini mencari skema untuk metode+status tersebut dan mem-parse `payload` terhadapnya, sehingga payload error yang tidak valid langsung gagal di sumbernya:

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

Tipe statis dari `payload` disimpulkan dari kontrak melalui `ContractTypes.Errors`, sehingga status yang tidak terdaftar atau payload yang tidak sesuai dengan skema akan menjadi error pada waktu kompilasi.

## Kapan menggunakan `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Kedua dekorator membawa **bentuk `MethodContract` yang sama** — `@Validate` menerima satu `MethodContract` dan `@Contract` menerima peta dari kontrak-kontrak tersebut. Jadi pilihannya bukan tentang *fitur validasi mana* yang Anda dapatkan (keduanya mendukung `input`, `output`, `errors`, `stream`, `options`); melainkan tentang *di mana skema berada* dan apakah Anda menginginkan satu objek kontrak tunggal yang bernama, berversi, dan dapat diintrospeksi.

| Gunakan `@Validate(mc)` (metode) saat …              | Gunakan `@Contract(c)` (kelas) saat …                         |
| ---------------------------------------------------- | ------------------------------------------------------------- |
| Anda ingin menganotasi satu metode di tempat         | Anda ingin satu kontrak mencakup banyak metode                |
| Skema bersifat lokal untuk metode tersebut           | Anda ingin satu objek kontrak tunggal yang dapat dipakai ulang |
| Anda tidak memerlukan kontrak bernama/berversi       | Kontrak sudah stabil dan layak diberi versi                   |
| Permukaan kontrak kecil / ad hoc                     | Klien/konsol perlu mengintrospeksi seluruh API                |

`@Validate` adalah dekorator metode per metode; `@Contract` adalah dekorator kelas untuk seluruh layanan. Ketika keduanya ada, `@Validate` tingkat metode menang untuk metode tersebut (middleware memeriksa `validation:method` sebelum kontrak kelas). Alias praktis `@ValidateInput(schema)` dan `@ValidateOutput(schema)` membungkus `@Validate` untuk kasus khusus input saja / output saja.

## Validasi output {#output-validation}

Ketika sebuah `MethodContract` mendeklarasikan `output`, nilai kembalian akan divalidasi (baik di dev maupun prod). Biayanya kecil tetapi bukan nol (~1µs per objek). Tidak ada field pengalih per lingkungan bawaan pada kontrak; kendalikan sendiri (misalnya hilangkan `output` di luar dev, atau melalui `options`) jika hasil profiling menunjukkan hal itu berpengaruh. Validasi output menangkap bug yang jika tidak demikian akan terkirim sebagai respons yang tidak kompatibel pada level wire.

## Anti-pola {#anti-patterns}

- **Skema inline di setiap metode.** Definisikan skema sekali (di file `schemas.ts`) lalu impor. Skema inline menyebabkan penyimpangan antara server dan klien.
- **Memvalidasi output dari setiap metode.** Simpan skema output hanya untuk metode `@Public`. Metode internal sudah diketik oleh TypeScript; validasi runtime di sana hanya menjadi overhead tanpa manfaat.
