---
sidebar_position: 2
id: "id/titan/best-practices/error-handling"
slug: "/id/docs/titan/best-practices/error-handling"
title: "Penanganan Error"
description: "Melempar error yang tepat, di tempat yang tepat, untuk pemanggil yang tepat."
locale: "id"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# Penanganan Error {#error-handling}

Tiga aturan dan beberapa pola.

## Aturan 1 — Lempar error bertipe di batas aplikasi {#rule-1--throw-typed-errors-at-the-boundary}

Setiap metode `@Public` harus melempar `TitanError` (melalui namespace
`Errors` atau subkelasnya) untuk kegagalan yang terlihat oleh klien. Melalui
HTTP, `Error` bawaan akan menjadi `500 INTERNAL_ERROR` yang buram; melalui
transport biner (WebSocket, TCP, Unix), pesan mentahnya dikirim melintasi
jaringan via msgpack ext `126`. Melempar `TitanError` memberi klien kontrak
yang konsisten dan disengaja di setiap transport.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Framework mempertahankan kode, status, dan detail melintasi jaringan.
Klien dapat memeriksa `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
dan mengambil tindakan berdasarkan error bertipe tersebut.

## Aturan 2 — Jangan menangkap apa yang tidak bisa Anda tangani {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Pemanggil kini melihat `null` karena dua alasan berbeda (tidak ada data, atau
terjadi kegagalan). Kegagalan di hulu menjadi tidak terlihat.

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

Tangkap apa yang bisa Anda tangani. Lempar ulang apa yang tidak bisa Anda tangani.

## Aturan 3 — Mode kegagalan harus eksplisit {#rule-3--failure-modes-should-be-explicit}

Metode yang dapat gagal dengan cara berbeda harus menandainya dengan nilai
`ErrorCode` yang berbeda. Pemanggil bercabang berdasarkan kode, bukan dengan
mem-parse pesan.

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

Klien memeriksa kode error (atau menggunakan
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) untuk
membedakannya.

## Pola {#patterns}

### Bungkus error pihak ketiga {#wrap-third-party-errors}

Pustaka eksternal melempar kelas error mereka sendiri. Bungkus error tersebut
di batas aplikasi agar kode Anda yang lain (dan klien Anda) melihat error
Titan:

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

### Gunakan field cause {#use-the-cause-field}

Error JavaScript modern mendukung `cause`. `Errors.internal` menerima error
asli sebagai argumen keduanya, sehingga Anda dapat merangkai kegagalan tanpa
kehilangan penyebab dasarnya:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Bedakan validasi dari error bisnis {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed:
// - Automatic Netron RPC `@Contract` (placed above `@Service`) throws `400 INVALID_ARGUMENT`
// - `@Validate({ input: InputSchema })` wrapped with `ValidationMiddleware` throws `422 ValidationError`

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Keduanya terlihat seperti "kesalahan pengguna" tetapi memiliki arti yang berbeda.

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

Catat log error di batas tempat Anda memutuskan tindakan terhadapnya —
bukan di setiap tingkat call stack.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

```typescript
// Netron HTTP middleware — logs the error and lets it propagate
// to the client.
import type { MiddlewareFunction } from '@omnitron-dev/titan/netron/transport/http';

const errorLoggingMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    return await next();
  } catch (e) {
    logger.error({
      service: ctx.serviceName,
      method:  ctx.methodName,
      err:     e,
    }, 'rpc.error');
    throw e;
  }
};
pipeline.use(errorLoggingMiddleware);
```

Catat log sekali per error. Banyak baris log per error akan mengaburkan
investigasi.

## Anti-pola (ringkasan) {#anti-patterns-consolidated}

- **`Error` generik.** Tanpa kode, tanpa status, tanpa struktur — berubah
  menjadi 500. Selalu gunakan namespace `Errors`.
- **Catch-and-swallow (tangkap dan telan).** Menyembunyikan kegagalan dan
  menimbulkan bug data salah yang senyap. Lempar ulang apa yang tidak bisa
  Anda tangani.
- **Catch-and-log-and-rethrow (tangkap, catat log, lalu lempar ulang).**
  Menggandakan keluaran log dan tidak memberi nilai tambah. Catat log di
  tingkat terluar, lempar di bagian dalam.
- **Nilai kembalian polimorfik.** `Promise<User | Error>` memaksa pemanggil
  memeriksa tipe hasilnya. Lempar error-nya; biarkan framework yang memberi
  sinyal kegagalan.
