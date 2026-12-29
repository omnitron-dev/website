---
sidebar_position: 3
id: "tr/utilities/cuid"
slug: "/tr/docs/utilities/cuid"
title: "cuid Kimlik Üreticisi"
description: "Dağıtık sistemler için çakışmaya dayanıklı, URL uyumlu benzersiz kimlikler."
locale: "tr"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Hızlı ve çakışmaya dayanıklı benzersiz tanımlayıcı (ID) üreticisi. URL uyumlu, opak ve sıralanmamış yapısıyla koordinasyonsuz kimlik üretimi gerektiren dağıtık sistemler için uygundur.

`packages/cuid/src/` kaynağına göre doğrulanmıştır.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — bir kimlik üretir (varsayılan 16 karakter).
- `isCuid(id)` — düşük maliyetli geçerlilik kontrolü (ilk karakter `a-z`, geri kalanı `[a-z0-9]`, uzunluk 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — özel bir uzunluk, parmak izi veya sayaç başlangıç değeriyle kimlik üreten bir closure döndürür. Üretilen kimlikler `isCuid()` ile doğrulanacaksa `length` değerini `2..32` aralığında tutun (`32` üzerindeki değerler `isCuid()` işlevinin maksimum uzunluk sınırını aşar).

## Özellikler {#properties}

| Özellik | Değer |
| ------- | ----- |
| Uzunluk | 16 karakter (varsayılan; `createOptimizedCuid` ile yapılandırılabilir) |
| Alfabe | `[a-z0-9]` (URL uyumlu, büyük/küçük harfe duyarsız) |
| Zaman beslemeli | Evet — `Date.now()` + süreç başına sayaç hash'i besler, ancak çıktı gerçek bir zaman ön eki **değil**, SHA3-512 özetidir |
| Çakışmaya dayanıklı | Zaman + çağrı başına tuz (salt) + monoton sayaç + süreç başına parmak izi hash'i |
| Tahmin edilebilir | Hayır — tuzlanmış (salted) hash çıktısı |
| Hız | Modern CPU'larda ~3M kimlik/sn |

## Biçim {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

İlk karakter rastgele bir `a–z` harfidir; geri kalanı ise zaman damgası, çağrı başına tuz, monoton sayaç ve süreç başına parmak izinin base36 biçimindeki SHA3-512 özetidir. Geri ayrıştırabileceğiniz gerçek bir zaman veya sayaç alt dizesi **yoktur** — kimlikler tamamen sıralanmamıştır.

## cuid ne zaman kullanılmalı {#when-to-use-cuid}

- **Dağıtık birincil anahtarlar** — istemcide üretin, sunucuya gönderin; koordinasyon için gidiş-dönüş (round-trip) gerekmez.
- **Herkese açık kimlikler** — URL'ler için yeterince kısa, sıralama veya ölçek bilgisini sızdırmayacak kadar opaktır.
- **Opak, koordinasyonsuz tanımlayıcılar** — merkezi bir dağıtıcıya ihtiyaç duymadan ve satır sayısını ya da ekleme sırasını sızdırmadan her yerde üretilebilir.

## cuid ne zaman KULLANILMAMALI {#when-not-to-use-cuid}

- **Kriptografik rastgelelik** — cuid çakışmaya dayanıklıdır ancak kriptografik olarak rastgele değildir. Oturum belirteçleri (session token) veya API anahtarları için `crypto.randomBytes` kullanın.
- **Sözlüksel olarak zamana göre sıralanabilir anahtarlar** — çıktı sıralanabilir bir zaman ön eki değil, tuzlanmış bir hash'tir. cuid değerine göre sıralama yapmak kronolojik sıra **vermez**. Bunun için snowflake/ULID şeması kullanın.
- **Sayısal kimlikler** — cuid bir dizedir (string). Tam sayı birincil anahtarlara ihtiyacınız varsa snowflake tarzı bir şema kullanın.

## Örnekler {#examples}

### Varlıklar için kimlik üretme {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### İstek kimlikleri {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Idempotency anahtarları {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

İstemci bir anahtar üretir ve ağ hatasında aynı anahtarı kullanarak yeniden dener — sunucu yinelenen istekleri tekilleştirir.

### Veritabanı varsayılanı {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Çoğu repository'de kimlik sütunları varsayılan olarak cuid kullanır; ekleme işlemleri için bunları neredeyse hiçbir zaman elle üretmeniz gerekmez.

## Performans {#performance}

| Senaryo | İşlem Hacmi |
| ------- | ----------- |
| Tek iş parçacıklı modern CPU | ~3M kimlik/sn |
| Sıcak döngü içinde (G/Ç yok) | ~5M+ kimlik/sn |
| Süreçler arası (süreç başına sayaç sıfırlanır) | doğrusal, çekişme (contention) yok |

Üretici, çağıran açısından durumsuzdur (stateless) — çağrılar arasında kilit çekişmesi yaşanmaz.

## Yığında kullanıldığı yerler {#where-its-used-in-the-stack}

- **`titan-database`** — repository birincil anahtarları için varsayılan değer.
- **Omnitron** — dahili istek kimlikleri, süreç kimlikleri ve çalıştırma (run) kimlikleri.
- **`titan-pm`** — worker havuzu kimlikleri.
- **`titan-events`** — mesaj kimlikleri.

## Ayrıca bakınız {#see-also}

- [common](./common.md) — kardeş yardımcı paket (yüklemler, promise'ler, …)
- [titan-database](../titan/modules/database.mdx) — cuid için birincil kullanım alanı
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — çakışma dayanıklılığının yeterli olmadığı durumlar için kriptografik alternatif
