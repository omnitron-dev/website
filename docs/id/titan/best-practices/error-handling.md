---
sidebar_position: 2
id: "id/titan/best-practices/error-handling"
slug: "/id/docs/titan/best-practices/error-handling"
title: "Penanganan Error"
description: "Melempar error yang tepat, di tempat yang tepat, untuk pemanggil yang tepat."
locale: "id"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Penanganan Error {#error-handling}

Tiga aturan dan beberapa pola.

## Aturan 1 — Lempar error bertipe di batas layanan {#rule-1--throw-typed-errors-at-the-boundary}

Setiap metode `@Public` harus melempar `TitanError` (melalui namespace `Errors` atau subkelasnya) untuk kegagalan yang terlihat oleh klien. `Error` bawaan menjadi `INTERNAL_ERROR` (status 500) — klien Anda hanya melihat error server yang tidak jelas.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Framework ini mempertahankan kode, status, dan detail melalui wire. Klien dapat melakukan `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` dan bertindak berdasarkan error bertipe tersebut.

## Aturan 2 — Jangan tangkap apa yang tidak bisa Anda tangani {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Pemanggil kini melihat `null` karena dua alasan berbeda (tidak ada data, atau terjadi kegagalan). Kegagalan di hulu menjadi tidak terlihat.

Lebih baik:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Atau, jika Anda memerlukan fallback:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

try {
  return await this.upstream.fetch();
} catch (e) {
  if (isOperationalError(e)) {
    this.logger.warn({ err: e }, 'upstream unavailable, using cache');
    return await this.cache.get();
  }
  throw e;
}
```

Tangkap apa yang dapat Anda tangani. Lempar ulang apa yang tidak bisa Anda tangani.

## Aturan 3 — Mode kegagalan harus eksplisit {#rule-3--failure-modes-should-be-explicit}

Metode yang dapat gagal dengan cara berbeda harus menandainya dengan nilai `ErrorCode` yang berbeda. Pemanggil bercabang berdasarkan kode tersebut, bukan dengan mengurai pesan error.

```typescript
import { Errors, DomainError, defineDomainCodes } from '@omnitron-dev/titan/errors';

const BillingCodes = defineDomainCodes('BILLING', {
  INSUFFICIENT_FUNDS: { status: 409, message: 'Insufficient funds' },
  ACCOUNT_FROZEN:     { status: 403, message: 'Account frozen'    },
});

class BillingAccounts {
  constructor(private readonly repo: AccountRepository) {}

  @Public()
  async transfer(from: string, to: string, amount: number) {
    const fromAcct = await this.repo.find(from);
    if (!fromAcct) throw Errors.notFound('account', from);

    const toAcct = await this.repo.find(to);
    if (!toAcct) throw Errors.notFound('account', to);

    if (fromAcct.balance < amount) {
      throw new DomainError({
        domainCode: BillingCodes.INSUFFICIENT_FUNDS,
        httpStatus: 409,
        message:    'Insufficient funds',
        details:    { available: fromAcct.balance, required: amount },
      });
    }

    if (fromAcct.frozen) {
      throw new DomainError({
        domainCode: BillingCodes.ACCOUNT_FROZEN,
        httpStatus: 403,
        message:    'Account frozen',
        details:    { accountId: from },
      });
    }

    return this.repo.transfer(from, to, amount);
  }
}
```

Klien memeriksa kode error (atau menggunakan `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) untuk membedakannya.

## Pola {#patterns}

### Bungkus error pihak ketiga {#wrap-third-party-errors}

Pustaka eksternal melempar kelas error miliknya sendiri. Bungkus error tersebut di batas layanan agar sisa kode Anda (dan klien Anda) melihat error Titan:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

async findById(id: string) {
  try {
    return await this.db.users.findOne({ id });
  } catch (e) {
    if (e instanceof MongoNetworkError) {
      throw Errors.unavailable('database', String(e));
    }
    throw e;          // unknown — let the framework wrap as INTERNAL_ERROR
  }
}
```

### Gunakan bidang cause {#use-the-cause-field}

Error JavaScript modern mendukung `cause`. `Errors.internal` menerima error asli sebagai argumen keduanya, sehingga Anda dapat merangkai kegagalan tanpa kehilangan penyebab dasarnya:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Bedakan error validasi dari error bisnis {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed (422).
@Validate({ input: InputSchema })    // throws via the framework

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Keduanya terlihat seperti "kesalahan pengguna", tetapi memiliki arti yang berbeda.

### Pusatkan error domain {#centralise-domain-errors}

Definisi error per modul mengurangi pengulangan:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Lempar dari mana saja:

```typescript
throw usersErrors.notFound(id);
```

## Mencatat log error {#logging-errors}

Catat error di batas tempat Anda memutuskan tindakan yang harus dilakukan terhadapnya — bukan di setiap tingkat call stack.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}

// Middleware / interceptor — logs the error and lets it propagate
// to the client.
class ErrorLoggingInterceptor {
  async handle(ctx, next) {
    try {
      return await next();
    } catch (e) {
      this.logger.error({
        service: ctx.service,
        method:  ctx.method,
        err:     e,
      }, 'rpc.error');
      throw e;
    }
  }
}
```

Catat satu kali per error. Beberapa baris log untuk satu error mengaburkan proses investigasi.

## Anti-pola (ringkasan) {#anti-patterns-consolidated}

- **`Error` generik.** Tidak ada kode, tidak ada status, tidak ada struktur — menjadi status 500. Selalu gunakan namespace `Errors`.
- **Tangkap-dan-telan.** Menyembunyikan kegagalan dan menghasilkan bug data salah secara diam-diam. Lempar ulang apa yang tidak dapat Anda tangani.
- **Tangkap-lalu-log-lalu-lempar-ulang.** Menggandakan output log dan tidak memberi nilai tambah. Catat log di tingkat paling luar, lempar di bagian dalam.
- **Nilai kembali polimorfik.** `Promise<User | Error>` memaksa pemanggil memeriksa tipe hasil. Lempar error-nya; biarkan framework menandakan kegagalan.
