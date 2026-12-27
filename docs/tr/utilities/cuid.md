---
sidebar_position: 3
id: "tr/utilities/cuid"
slug: "/tr/docs/utilities/cuid"
title: "cuid Kimlik Üreteci"
description: "Dağıtık sistemler için çakışmaya dayanıklı, URL güvenli benzersiz kimlikler."
locale: "tr"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Hızlı ve çakışmaya dayanıklı benzersiz kimlik üreteci. URL güvenlidir,
monotonik olarak sıralanabilir ve koordinasyon gerektirmeden kimlik
üretiminin şart olduğu dağıtık sistemler için uygundur.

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

- `cuid()` — bir kimlik üretir (varsayılan olarak 16 karakter).
- `isCuid(id)` — düşük maliyetli geçerlilik kontrolü yapar (ilk karakter `a-z`, kalanı `[a-z0-9]`, uzunluk 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — özel bir
  uzunluk, parmak izi veya sayaç başlangıç değeriyle kimlik üreten bir closure döndürür.

## Özellikler {#properties}

| Özellik | Değer |
| ------- | ----- |
| Uzunluk | 16 karakter (varsayılan; `createOptimizedCuid` ile yapılandırılabilir) |
| Alfabe | `[a-z0-9]` (URL güvenli, büyük/küçük harf duyarsız) |
| Zaman beslemeli | Evet — `Date.now()` ve süreç başına bir sayaç özet fonksiyonunu besler, ancak çıktı bir SHA3-512 özetidir; doğrudan bir zaman ön eki **değildir** |
| Çakışmaya dayanıklı | Zaman + çağrı başına tuz + monotonik sayaç + süreç başına parmak izi özeti |
| Tahmin edilebilir | Hayır — tuzlanmış özet çıktısı |
| Hız | Modern CPU'larda saniyede ~3M kimlik |

## Biçim {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

İlk karakter rastgele bir `a–z` harfidir; geri kalanı ise zaman damgası,
çağrı başına tuz, monotonik sayaç ve süreç başına parmak izinin base36
tabanındaki SHA3-512 özetidir. Geriye dönük ayrıştırabileceğiniz doğrudan bir
zaman/sayaç alt dizesi **yoktur** — sıralanabilirlik leksikal değil, yaklaşıktır.

## cuid ne zaman kullanılmalı {#when-to-use-cuid}

- **Dağıtık birincil anahtarlar** — istemcide üretin, sunucuya gönderin;
  koordinasyon için gidiş-dönüş (round-trip) gerekmez.
- **Herkese açık kimlikler** — URL'ler için yeterince kısa, sıralama veya
  ölçek bilgisini sızdırmayacak kadar opaktır.
- **Opak, koordinasyonsuz tanımlayıcılar** — merkezi bir dağıtıcı olmadan
  ve satır sayılarını ya da ekleme sırasını sızdırmadan her yerde kimlik üretin.

## cuid ne zaman KULLANILMAMALI {#when-not-to-use-cuid}

- **Kriptografik rastgelelik** — cuid çakışmaya dayanıklıdır ancak
  kriptografik açıdan rastgele değildir. Oturum belirteçleri veya API anahtarları
  için `crypto.randomBytes` kullanın.
- **Leksikal olarak zamana göre sıralanabilir anahtarlar** — çıktı sıralanabilir bir
  zaman ön eki değil, tuzlanmış bir özettir. cuid'e göre sıralama kronolojik
  sıra **vermez**. Buna ihtiyacınız varsa snowflake/ULID şeması kullanın.
- **Sayısal kimlikler** — cuid bir dizedir. Tam sayı birincil anahtarlara
  ihtiyacınız varsa snowflake tarzı bir şema kullanın.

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

İstemci bir anahtar üretir, ağ hatası durumunda aynı anahtarla yeniden
dener — sunucu yinelenen istekleri tekilleştirir.

### Veritabanı varsayılanı {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Çoğu repository kimlik sütunları için varsayılan olarak cuid kullanır;
ekleme işlemleri için bunları neredeyse hiçbir zaman elle üretmezsiniz.

## Performans {#performance}

| Senaryo | İşlem hacmi |
| ------- | ----------- |
| Tek iş parçacıklı modern CPU | Saniyede ~3M kimlik |
| Sıcak döngü içinde (G/Ç olmadan) | Saniyede ~5M+ kimlik |
| Süreçler arası (süreç başına sayaç sıfırlanır) | doğrusal, çekişmesiz |

Üreteç, çağıran açısından durumsuzdur — çağrılar arasında kilit
çekişmesi yaşanmaz.

## Yığında kullanıldığı yerler {#where-its-used-in-the-stack}

- **`titan-database`** — repository birincil anahtarları için varsayılan değer.
- **Omnitron** — dahili istek kimlikleri, süreç kimlikleri, çalıştırma kimlikleri.
- **`titan-pm`** — worker havuzu kimlikleri.
- **`titan-events`** — mesaj kimlikleri.

## Ayrıca bakınız {#see-also}

- [common](./common.md) — kardeş yardımcı paket (yüklemler, promise'ler, …)
- [titan-database](../titan/modules/database.mdx) — cuid için birincil kullanım alanı
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  çakışma dayanıklılığının yeterli olmadığı durumlar için kriptografik alternatif
