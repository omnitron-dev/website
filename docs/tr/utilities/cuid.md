---
sidebar_position: 3
id: "tr/utilities/cuid"
slug: "/tr/docs/utilities/cuid"
title: "cuid Kimlik Üreticisi"
description: "Dağıtık sistemler için çakışmaya dayanıklı, URL uyumlu benzersiz kimlikler (ID)."
locale: "tr"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Hızlı, çakışmaya dayanıklı benzersiz tanımlayıcı (ID) üreticisi. URL uyumlu,
opak ve sıralamasızdır; koordinasyon gerektirmeyen ID üretiminin şart olduğu
dağıtık sistemler için uygundur.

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

- `cuid()` — bir ID üretir (varsayılan 16 karakter).
- `isCuid(id)` — düşük maliyetli geçerlilik kontrolü (ilk karakter `a-z`, geri kalanı `[a-z0-9]`, uzunluk 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — özel bir
  uzunluk / parmak izi / sayaç başlangıç değeri (seed) ile ID üreten bir closure döndürür.

## Özellikler {#properties}

| Özellik | Değer |
| ------- | ----- |
| Uzunluk | 16 karakter (varsayılan; `createOptimizedCuid` üzerinden yapılandırılabilir) |
| Alfabe | `[a-z0-9]` (URL uyumlu, büyük/küçük harf duyarsız) |
| Zaman tohumlu | Evet — `Date.now()` + süreç başına bir sayaç hash'i besler, ancak çıktı birebir zaman ön eki **değil**, bir SHA3-512 özetidir |
| Çakışmaya dayanıklı | Zaman + çağrı başına tuz (salt) + monotonik sayaç + süreç başına parmak izi hash'i |
| Tahmin edilebilir | Hayır — tuzlanmış hash çıktısı |
| Hız | Modern CPU'larda saniyede ~3M ID |

## Biçim {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

İlk karakter rastgele bir `a–z` harfidir; geri kalanı zaman damgası, çağrı başına
tuz, monotonik sayaç ve süreç başına parmak izinin base36 formatındaki SHA3-512
özetidir. Geriye dönük ayrıştırabileceğiniz birebir bir zaman/sayaç alt dizesi
**yoktur** — ID'ler tamamen sıralamasızdır.

## cuid ne zaman kullanılmalı {#when-to-use-cuid}

- **Dağıtık birincil anahtarlar (primary keys)** — istemcide üretin, sunucuya
  gönderin, koordinasyon için gidiş-dönüş (round-trip) gerekmez.
- **Dışa açık ID'ler** — URL'ler için yeterince kısa, sıralama veya ölçek
  bilgisini sızdırmayacak kadar opaktır.
- **Opak, koordinasyonsuz tanımlayıcılar** — merkezi bir dağıtıcı olmadan ve
  satır sayılarını veya ekleme sırasını sızdırmadan her yerde üretilebilir.

## cuid ne zaman KULLANILMAMALI {#when-not-to-use-cuid}

- **Kriptografik rastgelelik** — cuid çakışmaya dayanıklıdır ancak kriptografik
  olarak rastgele değildir. Oturum belirteçleri / API anahtarları için
  `crypto.randomBytes` kullanın.
- **Sözlüksel olarak zamana göre sıralanabilir anahtarlar** — çıktı sıralanabilir
  bir zaman ön eki değil, tuzlanmış bir hash'tir. cuid'e göre sıralama yapmak
  kronolojik sıra **vermez**. Buna ihtiyacınız varsa snowflake/ULID şeması kullanın.
- **Sayısal ID'ler** — cuid bir dizedir (string). Tam sayı birincil anahtarlara
  ihtiyacınız varsa snowflake tarzı bir şema kullanın.

## Örnekler {#examples}

### Varlıklar için ID oluşturma {#generate-ids-for-entities}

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

### İstek ID'leri {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### İdempotans anahtarları {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

İstemci bir anahtar üretir, ağ hatasında aynı anahtarı kullanarak yeniden dener —
sunucu yinelenen istekleri tekilleştirir.

### Veritabanı varsayılanı {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Çoğu depo (repository) ID sütunlarını varsayılan olarak cuid ile doldurur; ekleme
işlemleri için bunları neredeyse hiçbir zaman manuel olarak üretmezsiniz.

## Performans {#performance}

| Senaryo | İşlem Hacmi (Throughput) |
| ------- | ------------------------ |
| Tek iş parçacıklı modern CPU | ~3M ID/sn |
| Sıcak döngü içinde (I/O yok) | ~5M+ ID/sn |
| Süreçler arası (süreç başına sayaç sıfırlanır) | doğrusal, çekişme (contention) yok |

Üretici, çağıran açısından durumsuzdur (stateless) — çağrılar arasında kilit
çekişmesi yaşanmaz.

## Yığında kullanıldığı yerler {#where-its-used-in-the-stack}

- **`titan-database`** — depo birincil anahtarları için varsayılan değer.
- **Omnitron** — dahili istek ID'leri, süreç ID'leri, çalıştırma (run) ID'leri.
- **`titan-pm`** — worker havuzu ID'leri.
- **`titan-events`** — mesaj ID'leri.

## Ayrıca bakınız {#see-also}

- [common](./common.md) — kardeş yardımcı araç (koşul fonksiyonları, promise'ler, …)
- [titan-database](../titan/modules/database.mdx) — cuid için birincil kullanım alanı
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  çakışma dayanıklılığının yeterli olmadığı durumlar için kriptografik alternatif
