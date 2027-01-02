---
sidebar_position: 1
id: "id/titan/validation/overview"
slug: "/id/docs/titan/validation/overview"
title: "Validasi"
description: "Validasi input berbasis skema pada batas layanan."
locale: "id"
canonicalId: "titan/validation/overview"
canonicalSha256: "1b2435235b6d89b9"
---

# Validasi {#validation}

Tugas sebuah layanan adalah memercayai inputnya. Untuk itu, kerangka kerja
perlu mengetahui *bentuk* yang seharusnya dimiliki input tersebut. Sistem
validasi Titan menggunakan skema Zod pada batas layanan —
deklaratif, cepat, dan aman secara tipe.

## Apa yang divalidasi Titan {#what-titan-validates}

Secara default, **hanya apa yang Anda minta**. Titan tidak memvalidasi
setiap parameter secara otomatis — hal itu akan memaksa setiap metode
memiliki skema meskipun sistem tipe sudah memberikan jaminan tersebut
kepada Anda.

Di mana validasi sepadan diterapkan:

| Batas                                                                      | Validasi |
| -------------------------------------------------------------------------- | -------- |
| Metode `@Public` yang dipanggil dari klien Netron                          | Ya       |
| Metode internal yang dipanggil dari `@Service` lain dalam proses yang sama | Opsional |
| Helper privat di dalam sebuah kelas                                        | Tidak    |
| Parameter konstruktor                                                      | Tidak    |

Aturan umumnya: lakukan validasi pada *batas kepercayaan* (*trust boundaries*).
Metode `@Public` adalah batas kepercayaan kanonik; apa pun yang melintasi
jaringan tidak dapat dipercaya sampai diurai terhadap sebuah skema.

## Contoh minimal {#the-minimal-example}

Pengiriman RPC Netron otomatis memvalidasi **skema `input` yang dideklarasikan
melalui `@Contract(...)` tingkat kelas** yang ditempatkan **di atas**
`@Service(...)` (atau diteruskan sebagai `@Service({ name, version, contract })`):

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Ketika validasi input `@Contract` otomatis gagal pada panggilan RPC Netron,
isi metode tidak dijalankan dan Netron melempar `TitanError` dengan kode
`INVALID_ARGUMENT` (`400`, dengan detail field hanya disertakan ketika
`NODE_ENV === 'development'` untuk menghindari pengungkapan skema).

### `@Validate` tingkat metode dan `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Dekorator metode `@Validate({ input?, output?, options? })`,
`@ValidateInput(schema, options?)`, dan `@ValidateOutput(schema, options?)`
mencatat metadata validasi pada metode, tetapi **pengiriman RPC Netron tidak
memanggil `ValidationMiddleware` secara otomatis pada `v0.4.48`**. Untuk
menerapkan `@Validate`, `@ValidateInput`, `@ValidateOutput`, atau validasi
`output` / `stream` kontrak (yang melempar `ValidationError`, status `422`),
buat instance `new ValidationMiddleware(new ValidationEngine())` dari
`@omnitron-dev/titan/validation` dan panggil `applyToInstance(instance)` /
`wrapService(instance, contract)` (atau `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
untuk metode yang hanya menggunakan `@Validate`):

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## Bagaimana validasi berjalan {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Untuk pengiriman RPC Netron otomatis:

1. Transport menerima byte.
2. msgpack mendekode menjadi daftar argumen panggilan.
3. Netron mencari entri `@Contract` tingkat kelas untuk metode tersebut
   (`validateMethodInput`) dan mengurai argumen pertama terhadap `contract.input`.
4. Jika berhasil: nilai yang telah diurai diteruskan ke isi metode.
5. Jika gagal: Netron melempar `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`).
   Isi metode tidak dijalankan.

Jika Anda juga ingin dekorator `@Validate`, skema `output`, atau validasi
potongan `stream` ikut berjalan, bungkus layanan dengan
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(atau `wrapService(instance, contract)` / `wrapMethod(...)`) — pembungkus
tersebut melakukan validasi sebelum/sesudah isi metode dan melempar
`ValidationError` (`422`). `ValidationEngine` menyimpan validator terkompilasi
dalam cache secara tanpa syarat setelah penggunaan pertama.

## Apa yang dapat Anda ekspresikan {#what-you-can-express}

Zod memberi Anda perangkat lengkap:

- Tipe primitif (`string`, `number`, `boolean`, `date`).
- Tipe komposit (`object`, `array`, `tuple`, `union`, `intersection`).
- Penyempurnaan (`min`, `max`, `regex`, `email`, predikat kustom).
- Transformasi (`trim`, `toLowerCase`, pemetaan kustom).
- Discriminated union (`z.discriminatedUnion`).
- Skema rekursif (`z.lazy`).
- Branded types (`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

Tipe TypeScript `z.infer<typeof OrderSchema>` adalah tipe yang dilihat
oleh isi metode Anda.

## Opsi hasil validasi {#validation-result-options}

Perilaku dikendalikan oleh `options` milik kontrak (`ValidationOptions`).
Field `mode` menentukan bagaimana key yang tidak dikenal diperlakukan:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Field `ValidationOptions` aktif lainnya mencakup `abortEarly`, `coerce`, dan
`errorFormat` (`'simple' | 'detailed'`). Pada `v0.4.48`, `cacheValidators`,
`lazyCompilation`, dan `errorMap` per panggilan ada pada tipe tetapi bersifat
no-op saat runtime — validator terkompilasi di-cache secara tanpa syarat, dan
error map kustom harus didaftarkan secara global dengan `z.setErrorMap(...)`.
Default pasti untuk key yang tidak dikenal bergantung pada skema (`z.object`
biasa menghapus key yang tidak dikenal kecuali `.strict()` / `.passthrough()`
diterapkan); untuk API produksi, pastikan Anda menetapkannya secara eksplisit.

## Bacaan lanjutan {#read-on}

| Halaman                                           | Kapan dibaca                                    |
| ------------------------------------------------- | ----------------------------------------------- |
| [Kontrak](./contracts.md)                         | Skema input + output per metode sebagai kontrak |
| [Penanganan Error](./error-handling.md)         | Apa yang dilihat klien ketika validasi gagal    |
