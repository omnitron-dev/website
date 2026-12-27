---
sidebar_position: 2
id: "tr/titan/best-practices/error-handling"
slug: "/tr/docs/titan/best-practices/error-handling"
title: "Hata Yönetimi"
description: "Doğru hatayı, doğru yerde ve doğru çağıran için fırlatma."
locale: "tr"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Hata Yönetimi {#error-handling}

Üç kural ve çeşitli desenler.

## Kural 1 — Sınırda tipli hatalar fırlatın {#rule-1--throw-typed-errors-at-the-boundary}

Her `@Public` metot, istemci tarafından görülebilen hatalar için (`Errors`
ad alanı veya alt sınıfları aracılığıyla) bir `TitanError` fırlatmalıdır.
Yerleşik `Error`, bir `INTERNAL_ERROR` (durum 500) hâline gelir —
istemciniz opak bir sunucu hatası görür.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Çatı, hata kodunu, durumunu ve ayrıntıları aktarım boyunca korur.
İstemciler `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
kontrolü yapabilir ve tipli hataya göre işlem yürütebilir.

## Kural 2 — Ele alamayacağınız hatayı yakalamayın {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Çağıran artık iki farklı nedenle (veri yok veya bir hata oluştu)
`null` görür. Üst akış hatası görünmez hâle gelir.

Daha iyisi:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Ya da bir yedek değere ihtiyacınız varsa:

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

Ele alabildiğinizi yakalayın. Ele alamadığınızı yeniden fırlatın.

## Kural 3 — Hata modları açık olmalıdır {#rule-3--failure-modes-should-be-explicit}

Farklı şekillerde başarısız olabilen bir metot, bunları farklı
`ErrorCode` değerleriyle bildirmelidir. Çağıranlar mesajı ayrıştırarak
değil, hata koduna göre dallanır.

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

İstemci ayırt etmek için hata kodunu kontrol eder (veya
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')` kullanır).

## Desenler {#patterns}

### Üçüncü taraf hataları sarmalayın {#wrap-third-party-errors}

Harici kütüphaneler kendi hata sınıflarını fırlatır. Kodunuzun geri
kalanının (ve istemcilerinizin) Titan hatalarını görmesi için bunları
sınırda sarmalayın:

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

### `cause` alanını kullanın {#use-the-cause-field}

Modern JavaScript hataları `cause` alanını destekler. `Errors.internal`,
ikinci argüman olarak özgün hatayı alır; böylece altta yatan nedeni
kaybetmeden hataları zincirleyebilirsiniz:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Doğrulama hatalarını iş mantığı hatalarından ayırın {#differentiate-validation-from-business-errors}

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

İkisi de "kullanıcı hatası" gibi görünür ancak farklı anlamlara gelir.

### Alan hatalarını merkezileştirin {#centralise-domain-errors}

Modül bazlı hata tanımları tekrarı azaltır:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Her yerden fırlatın:

```typescript
throw usersErrors.notFound(id);
```

## Hataları günlükleme {#logging-errors}

Hataları çağrı yığınının her seviyesinde değil, onlarla ne yapacağınıza
karar verdiğiniz sınırda günlükleyin.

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

Hata başına bir kez günlük kaydı oluşturun. Hata başına birden fazla
günlük satırı incelemeyi bulanıklaştırır.

## Karşıt desenler (özet) {#anti-patterns-consolidated}

- **Genel `Error`.** Kodu, durumu, yapısı yoktur — 500'e dönüşür. Her
  zaman `Errors` ad alanını kullanın.
- **Yakala-ve-yut.** Hatayı gizler ve sessiz yanlış veri hatalarına yol
  açar. Ele alamadığınızı yeniden fırlatın.
- **Yakala-günlükle-ve-yeniden-fırlat.** Günlük çıktısını iki katına
  çıkarır ve değer katmaz. En dış katmanda günlükleyin, içeride fırlatın.
- **Çok biçimli dönüşler.** `Promise<User | Error>` çağıranları sonuç
  üzerinde tip kontrolü yapmaya zorlar. Hatayı fırlatın; başarısızlığı
  çatının bildirmesine izin verin.
