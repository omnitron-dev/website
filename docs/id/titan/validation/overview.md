---
sidebar_position: 1
id: "id/titan/validation/overview"
slug: "/id/docs/titan/validation/overview"
title: "Validasi"
description: "Validasi input berbasis skema pada batas layanan."
locale: "id"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Validasi {#validation}

Tugas sebuah layanan adalah memercayai inputnya. Untuk melakukan hal itu,
framework perlu mengetahui *bentuk* yang seharusnya dimiliki input tersebut.
Sistem validasi Titan menggunakan skema Zod pada batas layanan —
deklaratif, cepat, dan aman secara tipe.

## Apa yang divalidasi Titan {#what-titan-validates}

Secara default, **hanya apa yang Anda minta**. Titan tidak memvalidasi
setiap parameter secara otomatis — hal itu akan memaksa setiap metode
memiliki skema bahkan ketika sistem tipe sudah memberi Anda jaminan tersebut.

Di mana validasi sepadan diterapkan:

| Batas                                                                     | Validasi |
| ------------------------------------------------------------------------- | -------- |
| Metode `@Public` yang dipanggil dari klien Netron                         | Ya       |
| Metode internal yang dipanggil dari `@Service` lain dalam proses yang sama | Opsional |
| Helper privat di dalam kelas                                              | Tidak    |
| Parameter konstruktor                                                     | Tidak    |

Aturan umumnya: lakukan validasi pada *batas kepercayaan*. Metode `@Public`
adalah batas kepercayaan kanonis; apa pun yang melintasi jaringan tidak dapat
dipercaya sampai berhasil diurai terhadap sebuah skema.

## Contoh minimal {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` memvalidasi **argumen pertama** metode terhadap
`input`. Singkatan `@ValidateInput(schema, options?)` dan
`@ValidateOutput(schema, options?)` tersedia untuk kasus-kasus umum.

Isi fungsi `create` hanya dijalankan jika input lolos validasi. Jika
tidak, pemanggil menerima `ValidationError` bertipe dengan pesan kesalahan
tingkat bidang dari skema.

## Cara kerja validasi {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Validasi terjadi **sebelum** isi metode dijalankan, sebagai bagian dari
pengiriman panggilan Netron:

1. Transport menerima byte.
2. msgpack mendekodekannya menjadi objek argumen panggilan.
3. `@Validate({ input })` (atau `@Contract` tingkat kelas) menjalankan
   skema terhadap argumen pertama metode.
4. Jika berhasil: nilai yang telah diurai (dan mungkin ditransformasikan)
   menggantikan input mentah. Isi metode dijalankan dengan nilai yang sudah tepercaya.
5. Jika gagal: `ValidationError` dikirim kembali ke klien. Isi
   metode tidak dijalankan.

Skema **dikompilasi sebelumnya** saat waktu dekorator, bukan pada setiap panggilan.
Overhead validasi per panggilan berada dalam hitungan mikrodetik untuk skema pada umumnya.

## Apa yang dapat Anda ekspresikan {#what-you-can-express}

Zod memberi Anda perangkat lengkap:

- Tipe primitif (`string`, `number`, `boolean`, `date`).
- Tipe komposit (`object`, `array`, `tuple`, `union`, `intersection`).
- Refinement (`min`, `max`, `regex`, `email`, predikat kustom).
- Transformasi (`trim`, `toLowerCase`, pemetaan kustom).
- Discriminated union (`z.discriminatedUnion`).
- Skema rekursif (`z.lazy`).
- Branded type (`.brand<'UserId'>`).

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

Tipe TypeScript `z.infer<typeof OrderSchema>` adalah tipe yang
dilihat oleh isi metode Anda.

## Opsi hasil validasi {#validation-result-options}

Perilaku dikontrol oleh `options` milik kontrak
(`ValidationOptions`). Bidang `mode` menentukan bagaimana kunci yang tidak
dikenal diperlakukan:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

`ValidationOptions` lainnya meliputi `abortEarly`, `coerce`,
`errorFormat` (`'simple' | 'detailed'`), `errorMap`, dan
`cacheValidators`. Nilai default pastinya bergantung pada skema (`z.object`
biasa akan membuang kunci yang tidak dikenal kecuali `.strict()`/`.passthrough()`
diterapkan); untuk API produksi, nyatakan secara eksplisit.

## Baca lebih lanjut {#read-on}

| Halaman                                           | Kapan dibaca                                      |
| ------------------------------------------------- | ------------------------------------------------- |
| [Kontrak](./contracts.md)                         | Skema input + output per metode sebagai kontrak   |
| [Penanganan Kesalahan](./error-handling.md)       | Apa yang dilihat klien ketika validasi gagal      |
