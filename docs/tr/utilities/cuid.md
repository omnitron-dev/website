---
sidebar_position: 3
id: "tr/utilities/cuid"
slug: "/tr/docs/utilities/cuid"
title: "cuid Kimlik Üreticisi"
description: "Dağıtık sistemler için çakışmaya dirençli, URL uyumlu benzersiz kimlikler."
locale: "tr"
canonicalId: "utilities/cuid"
canonicalSha256: "00246b8f431e4548"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Hızlı ve çakışmaya dirençli benzersiz kimlik üreticisi. URL uyumlu,
opak ve sırasızdır; koordinasyonsuz kimlik üretiminin gerektiği dağıtık
sistemler için uygundur.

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
- `isCuid(id)` — düşük maliyetli geçerlilik denetimi (ilk karakter `a-z`, geri kalanı `[a-z0-9]`, uzunluk 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — özel bir
  uzunluk / parmak izi / sayaç başlangıcı ile kimlik üreten bir closure
  döndürür. Üretilen kimlikler `isCuid()` ile doğrulanacaksa `length` değerini
  `2..32` aralığında tutun (`32` üzerindeki değerler `isCuid()` işlevinin
  maksimum uzunluğunu aşar).

## Özellikler {#properties}

| Özellik | Değer |
| ------- | ----- |
| Uzunluk | 16 karakter (varsayılan; `createOptimizedCuid` ile yapılandırılabilir) |
| Alfabe | `[a-z0-9]` (URL uyumlu, büyük/küçük harfe duyarsız) |
| Zaman tohumlu | Evet — `Date.now()` + süreç başına sayaç hash'i besler, ancak çıktı bir SHA3-512 özetidir; **doğrudan** bir zaman ön eki değildir |
| Çakışmaya dirençli | Zaman + çağrı başına tuz (salt) + monotonik sayaç + süreç başına parmak izi hash'i |
| Öngörülebilir | Hayır — tuzlanmış hash çıktısı |
| Hız | Modern CPU'larda ~3M kimlik/sn |

## Biçim {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

İlk karakter rastgele bir `a–z` harfidir; geri kalanı zaman damgası, çağrı
başına tuz, monotonik sayaç ve süreç başına parmak izinin base36
SHA3-512 özetidir. Geri ayrıştırabileceğiniz **doğrudan** bir zaman/sayaç alt
dizesi yoktur — kimlikler tamamen sırasızdır.

## cuid ne zaman kullanılmalı {#when-to-use-cuid}

- **Dağıtık birincil anahtarlar** — istemcide üretin, sunucuya gönderin;
  koordinasyon gidiş-dönüşü gerekmez.
- **Dışa açık kimlikler** — URL'ler için yeterince kısa, sıralama veya
  ölçek bilgisini sızdırmayacak kadar opaktır.
- **Opak, koordinasyonsuz tanımlayıcılar** — merkezi bir dağıtıcı olmadan ve
  satır sayısını veya ekleme sırasını sızdırmadan her yerde üretebilirsiniz.

## cuid ne zaman KULLANILMAMALI {#when-not-to-use-cuid}

- **Kriptografik rastgelelik** — cuid çakışmaya dirençlidir ancak
  kriptografik olarak rastgele değildir. Oturum belirteçleri / API anahtarları
  için `crypto.randomBytes` kullanın.
- **Sözlüksel olarak zamana göre sıralanabilir anahtarlar** — çıktı tuzlanmış
  bir hash'tir, sıralanabilir bir zaman ön eki değildir. cuid'e göre sıralamak
  kronolojik sıra **vermez**. Buna ihtiyacınız varsa snowflake/ULID şeması
  kullanın.
- **Sayısal kimlikler** — cuid bir dizedir. Tamsayı birincil anahtarlara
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

### İdempotans anahtarları {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

İstemci bir anahtar üretir ve ağ hatasında aynı anahtarla yeniden dener —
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

Çoğu depo (repository) kimlik sütunlarını varsayılan olarak cuid ile
doldurur; ekleme işlemleri için neredeyse hiç manuel üretim yapmanız gerekmez.

## Performans {#performance}

| Senaryo | İşlem Hacmi |
| ------- | ----------- |
| Tek iş parçacıklı modern CPU | ~3M kimlik/sn |
| Sıcak döngü içinde (G/Ç yok) | ~5M+ kimlik/sn |
| Süreçler arası (süreç başına sayaç sıfırlanır) | doğrusal, çekişmesiz |

Üretici, çağıran açısından durumsuzdur — çağrılar arasında kilit çekişmesi
yoktur.

## Yığında kullanıldığı yerler {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — istemci tarafı korelasyon ve istek
  tanımlayıcıları (`v0.4.47` sürümünde paketin dahili tüketicisi).
- **Uygulama kodu** — URL uyumlu, insanlar tarafından paylaşılabilir kimlikler
  (36 karakterlik bir UUID'den daha kısa). Sunucu tarafındaki Titan/Omnitron
  paketleri, `@omnitron-dev/cuid` paketine bağımlı olmak yerine saklanan
  satırlar ve dahili kimlikler için `@omnitron-dev/titan/utils` içindeki
  `generateUuidV7()` işlevini veya `node:crypto` UUID'lerini kullanır.

## Ayrıca bakınız {#see-also}

- [common](./common.md) — kardeş yardımcı araç (predikatlar, promise'ler, …)
- [titan-database](../titan/modules/database.mdx) — cuid için birincil kullanım senaryosu
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  çakışma direncinin yeterli olmadığı durumlar için kriptografik alternatif
