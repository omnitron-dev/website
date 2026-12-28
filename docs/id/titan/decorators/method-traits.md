---
sidebar_position: 3
id: "id/titan/decorators/method-traits"
slug: "/id/docs/titan/decorators/method-traits"
title: "Trait Metode"
description: "Menyusun dekorator pada satu metode — urutan, semantik, tumpukan umum."
locale: "id"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# Trait Metode {#method-traits}

"Trait metode" adalah perhatian lintas-aspek (*cross-cutting concern*) yang diterapkan melalui dekorator.
Sebagian besar metode hanya memiliki satu trait atau tidak sama sekali; beberapa metode menumpuk beberapa trait sekaligus.

## Dua cara untuk menyatakan hal yang sama {#two-ways-to-express-the-same-thing}

`@Public(options)` menerima metadata yang sama dengan yang ditetapkan oleh `@Auth`, `@RateLimit`, dan
`@Cache` secara terpisah (tidak ada dekorator `@Audit`; `audit` dan
`prefetch` hanya ada sebagai kunci metadata di dalam `@Public(options)`).

> **Catatan penegakan runtime:** Netron menegakkan `@Auth` / `@Public({ auth })`,
> `transports`, `readonly`, dan `holds` selama pengiriman (*dispatch*). `@RateLimit`, `@Cache`,
> `audit`, dan `prefetch` dari `@omnitron-dev/titan/decorators` hanya menyimpan
> metadata Reflect — Netron **tidak** menegakkan batas laju (*rate limit*) atau caching respons
> dari dekorator tersebut. Tegakkan batas laju melalui `TransportRequestLimiter`, middleware HTTP,
> atau `@omnitron-dev/titan-ratelimit`, dan gunakan `@omnitron-dev/titan-cache` untuk
> caching bersama.

### Inline (dekorator tunggal): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Tersusun (dekorator bertumpuk): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Pilih satu gaya per proyek. Gaya inline lebih ringkas; gaya tersusun lebih mudah dibaca dari atas ke bawah
dan dikelompokkan.

## Aturan urutan (saat menyusun) {#the-order-rule-when-composing}

Dekorator metadata (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
hanya memanggil `Reflect.defineMetadata(...)` — mengubah urutannya **tidak** mengubah
urutan eksekusi saat pemanggilan, yang dikendalikan oleh pipeline permintaan tetap
milik Netron (penerimaan transport → autentikasi/otorisasi → validasi →
pemanggilan metode).

Interceptor pembungkus (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated`, dan dekorator `createMethodInterceptor` kustom)
menggantikan `descriptor.value`: TypeScript menerapkan dekorator dari bawah ke atas, sehingga
pembungkus terluar berjalan **pertama** saat masuk pemanggilan dan **terakhir** saat kembali.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Tumpukan umum {#common-stacks}

### Endpoint baca publik {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Endpoint tulis terautentikasi {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Tegakkan anggaran laju transport/per-klien dengan `TransportRequestLimiter` atau
  `@omnitron-dev/titan-ratelimit`.
- Auth menegakkan cakupan (*scope*) yang diperlukan sebelum handler dijalankan.

### Endpoint khusus admin {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Tanpa batas laju — operasi admin dilakukan secara sengaja dan jarang.
Tanpa cache — operasi admin harus selalu dijalankan.

### Metode internal (bukan RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Metode internal menggunakan `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (semuanya
diekspor dari `@omnitron-dev/titan/decorators`) — bukan `@Public` atau `@Auth`,
yang hanya berlaku di batas RPC.

## Menggabungkan dekorator siklus hidup {#combining-lifecycle-decorators}

`@PostConstruct` dan `@PreDestroy` menandai metode untuk fase siklus hidup.
Keduanya **tidak** bertumpuk dengan trait metode — metode yang ditandai
dieksekusi selama siklus hidup, bukan sebagai pembungkus untuk pemanggilan reguler.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Jika Anda memerlukan memoisasi dalam pekerjaan siklus hidup, ekstrak helper
yang dimemoisasi:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Trait kustom melalui `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Jika Anda memerlukan trait yang tidak tercakup oleh bawaan, tulis trait Anda sendiri:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Penggunaan:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Interceptor kustom bertumpuk dari dalam ke luar bersama dekorator bawaan.

## Tingkat kelas vs tingkat metode {#class-level-vs-method-level}

`@Auth`, `@RateLimit`, dan `@Cache` adalah **dekorator metode saja** — menerapkannya
pada kelas akan menggagalkan kompilasi TypeScript dan menulis metadata yang tidak pernah
diperiksa oleh pembaca metode Netron. Pengaturan default tingkat layanan ditempatkan pada `@Service(...)`
(misalnya `transports`) atau di middleware Netron, sedangkan otorisasi per metode
langsung ditempatkan pada setiap metode `@Public()`:

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Anti-pola {#anti-patterns}

- **Menerapkan `@Auth` atau `@RateLimit` pada kelas.** Keduanya adalah dekorator
  khusus metode; letakkan `@Auth` pada setiap metode `@Public()` yang dilindungi.
- **Mengandalkan `@RateLimit` / `@Cache` yang hanya berisi metadata untuk penegakan.**
  Keduanya tidak dieksekusi saat runtime di Netron; gunakan `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` dan `@omnitron-dev/titan-cache` sebagai gantinya.
- **Mengasumsikan urutan deklarasi dekorator mengatur ulang pipeline Netron.**
  Dekorator metadata (`@Public`, `@Auth`, `@Validate`) tidak membungkus metode;
  hanya pembungkus `createMethodInterceptor` yang bertumpuk berdasarkan urutan.
- **Berbagi `@Memoize` per-instans di antara principal yang terautentikasi.**
  `@Memoize` hanya menggunakan argumen yang diserialisasi sebagai kunci — jangan pernah menggunakannya pada metode
  yang hasilnya bervariasi berdasarkan identitas pemanggil tanpa menyertakan principal di dalam
  kuncinya.

→ Kembali ke [Dekorator](./index.md).
