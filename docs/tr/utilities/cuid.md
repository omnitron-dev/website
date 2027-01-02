---
sidebar_position: 3
id: "tr/utilities/cuid"
slug: "/tr/docs/utilities/cuid"
title: "cuid Kimlik Üreteci"
description: "Dağıtık sistemler için çakışmaya dayanıklı, URL güvenli benzersiz kimlikler."
locale: "tr"
canonicalId: "utilities/cuid"
canonicalSha256: "7a3d8289f3574e9e"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Hızlı, çakışmaya dayanıklı benzersiz tanımlayıcı (ID) üreteci. URL güvenli,
opak ve sıralamasızdır; koordinasyon gerektirmeden kimlik üretiminin
zorunlu olduğu dağıtık sistemler için uygundur.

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
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — özel bir uzunluk /
  parmak izi / sayaç başlangıç değeriyle kimlik üreten bir closure döndürür.
  Üretilen kimlikler `isCuid()` ile doğrulanacaksa `length` değerini `2..32`
  aralığında tutun (`32` üzerindeki değerler `isCuid()` işlevinin maksimum
  uzunluğunu aşar).

## Özellikler {#properties}

| Özellik | Değer |
| -------- | ----- |
| Uzunluk | 16 karakter (varsayılan; `createOptimizedCuid` ile yapılandırılabilir) |
| Alfabe | `[a-z0-9]` (URL güvenli, büyük/küçük harf duyarsız) |
| Zaman beslemeli | Evet — `Date.now()` + süreç başına sayaç hash işlevini besler, ancak çıktı bir SHA3-512 özetidir; doğrudan okunabilir bir zaman ön eki **değildir** |
| Çakışmaya dayanıklı | Zaman + çağrı başına tuz + monotonik sayaç + süreç başına parmak izinin hash'i |
| Tahmin edilebilir | Hayır — tuzlanmış hash çıktısı |
| Hız | Modern CPU'larda ~3M kimlik/sn |

## Biçim {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

İlk karakter rastgele bir a–z harfidir; geri kalanı ise zaman damgası,
çağrı başına tuz, monotonik sayaç ve süreç başına parmak izinin base36 tabanlı
bir SHA3-512 özetidir. Geri ayrıştırabileceğiniz doğrudan bir zaman veya sayaç
alt dizesi **yoktur** — kimlikler tamamen sıralamasızdır.

## cuid ne zaman kullanılır {#when-to-use-cuid}

- **Dağıtık birincil anahtarlar** — istemcide üretin, sunucuya gönderin;
  koordinasyon için gidiş-dönüş (round-trip) gerekmez.
- **Dışa açık kimlikler** — URL'ler için yeterince kısa, sıralama veya
  ölçek bilgisini sızdırmayacak kadar opaktır.
- **Opak, koordinasyonsuz tanımlayıcılar** — merkezi bir dağıtıcı olmadan
  ve satır sayısını ya da ekleme sırasını sızdırmadan her yerde üretilebilir.

## cuid ne zaman KULLANILMAMALIDIR {#when-not-to-use-cuid}

- **Kriptografik rastgelelik** — cuid çakışmaya dayanıklıdır ancak
  kriptografik olarak rastgele değildir. Oturum belirteçleri veya API
  anahtarları için `crypto.randomBytes` kullanın.
- **Sözlüksel olarak zamana göre sıralanabilir anahtarlar** — çıktı sıralanabilir
  bir zaman ön eki değil, tuzlanmış bir hash değeridir. cuid'e göre sıralama
  yapmak kronolojik bir sıra **vermez**. Buna ihtiyacınız varsa snowflake/ULID
  şeması kullanın.
- **Sayısal kimlikler** — cuid bir dizedir (string). Tam sayı birincil
  anahtarlara ihtiyacınız varsa snowflake tarzı bir şema kullanın.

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

### Eşgüçlülük (idempotency) anahtarları {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

İstemci bir anahtar üretir, ağ hatası durumunda aynı anahtarı kullanarak
yeniden dener — sunucu yinelenen istekleri tekilleştirir.

### Veritabanı varsayılanı {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database`, `@omnitron-dev/cuid` paketine bağımlı değildir —
yerleşik veritabanı kimlik yardımcısı, `@omnitron-dev/titan/utils` içindeki
`generateUuidV7()` ile eşleştirilen PostgreSQL `UUID_V7_DEFAULT` (`uuid_v7()`)
tanımıdır. Kısa, URL güvenli dize tanımlayıcılar istediğinizde uygulama kodunda
`cuid()` değerlerini açıkça üretin.

## Performans {#performance}

| Senaryo | İşlem Hacmi |
| -------- | ---------- |
| Tek iş parçacıklı modern CPU | ~3M kimlik/sn |
| Sıcak döngü içinde (G/Ç yok) | ~5M+ kimlik/sn |
| Süreçler arası (süreç başına sayaç sıfırlanır) | doğrusal, çekişme yok |

Üreteç, çağıran açısından durumsuzdur — çağrılar arasında kilit
çekişmesi yaşanmaz.

## Yığında kullanıldığı yerler {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — istemci tarafı korelasyon ve istek
  tanımlayıcıları (paketin `v0.4.51` sürümündeki dahili tüketicisi).
- **Uygulama kodu** — URL güvenli, insanlar tarafından paylaşılabilir kimlikler
  (36 karakterlik UUID'den daha kısadır). Sunucu tarafındaki Titan/Omnitron
  paketleri, saklanan satırlar ve dahili kimlikler için `@omnitron-dev/cuid`
  paketine bağımlı olmak yerine `@omnitron-dev/titan/utils` içindeki
  `generateUuidV7()` işlevini veya `node:crypto` UUID'lerini kullanır.

## Ayrıca bakınız {#see-also}

- [common](./common.md) — kardeş yardımcı paket (yüklemler, promise yardımcıları, …)
- [titan-database](../titan/modules/database.mdx) — veritabanı birincil anahtarları (`UUID_V7_DEFAULT` / `generateUuidV7()` kullanır)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  çakışma dayanıklılığının yeterli olmadığı durumlar için kriptografik alternatif
