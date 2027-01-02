---
sidebar_position: 2
id: "id/titan/validation/contracts"
slug: "/id/docs/titan/validation/contracts"
title: "Kontrak"
description: "Kontrak metode — mengikat skema input + output sebagai satu deklarasi tunggal."
locale: "id"
canonicalId: "titan/validation/contracts"
canonicalSha256: "3c9150a5d77daef2"
---

# Kontrak {#contracts}

`Contract` menggabungkan skema input/output per metode (beserta metadata opsional) untuk seluruh layanan. `@Contract` menerapkannya ke **class** layanan, memetakan setiap nama metode ke `{ input, output, … }` miliknya.

## Bentuk dasar {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="Urutan decorator berpengaruh pada WebSocket / TCP / Unix"}
TypeScript mengeksekusi decorator class dari bawah ke atas, dan `@Contract` hanya bergabung ke metadata `'netron:service'` jika `'netron:service'` sudah ada. Menempatkan `@Contract(...)` **di bawah** `@Service(...)` membuat `@Service` menimpa `'netron:service'` dengan `contract: undefined`: HTTP tetap dapat jatuh kembali ke `'validation:contract'`, tetapi WebSocket, TCP, dan Unix (`RemotePeer`) hanya membaca `stub.definition.meta` dan akan melewati validasi secara diam-diam. Selalu tempatkan `@Contract(...)` **di atas** `@Service(...)` atau teruskan `@Service({ name, version, contract })`.
:::

Setiap `MethodContract` dapat mendeklarasikan `input`, `output`, `errors` (berupa `Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`), serta ekstensi `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Penegakan saat runtime terbagi ke dua lapisan di `v0.4.51`:

1. **Validasi input RPC Netron otomatis (`validateMethodInput`).** Pada setiap panggilan RPC HTTP, WebSocket, TCP, dan Unix yang masuk, Netron mem-parse argumen pertama terhadap skema `input` metode sebelum memanggil handler. Kegagalan akan melempar `TitanError` dengan `ErrorCode.INVALID_ARGUMENT` (status `400`, dengan `details.fields` disertakan hanya ketika `NODE_ENV === 'development'`). Netron **tidak** menjalankan validasi `output` atau `stream` secara otomatis.
2. **Penegakan `ValidationMiddleware` penuh (`applyToInstance` / `wrapService`).** Membungkus instance layanan dengan `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (atau `wrapService(instance, UsersContract)`) dari `@omnitron-dev/titan/validation` menegakkan validasi `input`, `output`, dan chunk `stream` (dan `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` menegakkan decorator `@Validate` di tingkat metode), dengan melempar `ValidationError` (status `422`) saat gagal.
3. **Eksposur metadata sisi server.** `@Contract` menyimpan kontrak di `validation:contract` dan menggabungkannya ke `netron:service` untuk dispatch sisi server dan pembuatan HTTP OpenAPI. Karena skema Zod tidak dapat diserialisasi dengan msgpack, `publicServiceMetadata` secara eksplisit menghapus `contract` sebelum mengirimkan definisi layanan melalui jalur biner Netron.

## Mengapa kontrak, bukan sekadar skema {#why-contracts-not-just-schemas}

`@Validate(mc)` di tingkat metode mencatat metadata untuk `ValidationMiddleware` pada satu metode di tempat. `@Contract` di tingkat class menambahkan:

- **Validasi input RPC Netron otomatis.** Terhubung langsung ke dispatch HTTP, WebSocket, TCP, dan Unix tanpa membungkus instance secara manual.
- **Satu objek kontrak untuk seluruh layanan.** Definisikan `input`/`output` setiap metode dalam satu map tunggal, impor, lalu gunakan ulang di klien.
- **Validasi output opsional dengan `ValidationMiddleware`.** Ketika dibungkus melalui `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (atau `wrapService(instance, contract)`), ini menangkap bug seperti "Saya mengembalikan `undefined` padahal menjanjikan `User`" sebelum nilai keluar dari layanan.
- **Metadata OpenAPI & introspeksi sisi server.** Disimpan pada definisi layanan di sisi server (dihapus dari definisi jalur biner Netron karena skema Zod tidak dapat diserialisasi dengan msgpack).
- **Pembuatan versi.** Sebuah kontrak membawa metadata termasuk `version`, berdampingan dengan versi layanan.
- **Skema error per status.** Map `errors` pada `MethodContract` mengikat skema Zod ke setiap status HTTP yang dapat dikembalikan oleh metode.

## Pembuatan versi {#versioning}

`version` milik kontrak berada di dalam metadatanya, terpisah dari versi layanan:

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

Sebelum melakukan rollout atau rollback perubahan skema respons di antara reader dan provider yang di-deploy secara independen, periksa urutan rollout dengan `checkResponseCompatibility({ current, next })` dari `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`):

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

Setiap sampel dikloning melalui `structuredClone` sebelum validasi sehingga skema tidak dapat memutasi fixture; skema yang menolak sampel versinya sendiri akan langsung melempar error. Gunakan `result.rollout` dan `result.rollback` pada release gate untuk memastikan apakah reader atau provider harus di-deploy lebih dahulu, atau apakah perubahan berstatus `blocked` dan memerlukan ekspansi multi-langkah.

## Template kontrak bawaan {#predefined-contract-templates}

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

`MethodContract` dapat mendeklarasikan payload error untuk setiap status (field `errors` bertipe `Record<number, ZodSchema>` — status HTTP → skema payload):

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

Skema ini adalah *kontrak bertipe untuk error yang Anda kirimkan*, bukan interceptor otomatis. Lempar error yang divalidasi kontrak dengan `ContractError.create(contract, method, status, payload)` — fungsi ini mencari skema untuk metode+status tersebut dan mem-parse `payload` terhadapnya, sehingga payload error yang tidak sesuai format langsung gagal di sumbernya:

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

Tipe statis `payload` diinferensikan dari kontrak melalui `ContractTypes.Errors`, sehingga status yang tidak terdaftar atau payload yang tidak cocok dengan skema menjadi error saat kompilasi.

## Kapan menggunakan `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Kedua decorator membawa **bentuk `MethodContract` yang sama** — `@Validate` menerima satu `MethodContract` dan `@Contract` menerima map dari kontrak metode tersebut. Namun di `v0.4.51`, hanya **`@Contract`** di tingkat class yang ditegakkan secara otomatis oleh dispatch RPC Netron (hanya untuk `input`); **`@Validate`**, `@ValidateInput`, `@ValidateOutput` di tingkat metode, serta pemeriksaan `output`/`stream` memerlukan pembungkusan dengan `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).

| Gunakan `@Validate(mc)` (metode) ketika …               | Gunakan `@Contract(c)` (class) ketika …               |
| ------------------------------------------------------- | ----------------------------------------------------- |
| Anda membungkus layanan dengan `ValidationMiddleware`   | Anda menginginkan validasi input RPC Netron otomatis  |
| Anda ingin menganotasi satu metode di tempat            | Anda menginginkan satu kontrak yang mencakup banyak metode |
| Skema bersifat lokal untuk metode tersebut              | Anda menginginkan satu kontrak versi tunggal yang dapat digunakan ulang |
| Anda juga memerlukan validasi `output` atau `stream`    | Anda menginginkan metadata HTTP OpenAPI sisi server   |

`@Validate` adalah decorator metode per metode; `@Contract` adalah decorator class untuk seluruh layanan. Ketika `ValidationMiddleware` berjalan dan keduanya ada, `@Validate` di tingkat metode menang untuk metode tersebut (middleware memeriksa `validation:method` sebelum kontrak class). Alias praktis `@ValidateInput(schema)` dan `@ValidateOutput(schema)` membungkus `@Validate` untuk kasus input-saja / output-saja.

## Validasi output {#output-validation}

Ketika `MethodContract` mendeklarasikan `output` **dan** layanan dibungkus dengan `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (atau `wrapService(instance, contract)`), nilai kembalian akan divalidasi (baik di dev maupun prod; dispatch RPC Netron sendiri hanya memvalidasi `input`). Biayanya kecil namun bukan nol (~1µs per objek). Tidak ada field toggle per lingkungan bawaan pada kontrak; batasi sendiri (misalnya hilangkan `output` di luar dev, atau melalui `options`) jika hasil profiling menunjukkan hal tersebut berpengaruh. Validasi output menangkap bug yang jika dibiarkan akan terkirim sebagai respons yang tidak kompatibel pada jalur transmisi.

## Anti-pola {#anti-patterns}

- **Skema inline di setiap metode.** Definisikan skema sekali saja (di file `schemas.ts`) lalu impor. Skema inline menyebabkan penyimpangan (drift) antara server dan klien.
- **Memvalidasi output dari setiap metode.** Khususkan skema output untuk metode `@Public`. Metode internal sudah diketik oleh TypeScript; validasi runtime di sana hanya menambah overhead tanpa manfaat.
