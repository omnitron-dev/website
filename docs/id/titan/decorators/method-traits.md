---
sidebar_position: 3
id: "id/titan/decorators/method-traits"
slug: "/id/docs/titan/decorators/method-traits"
title: "Trait Metode"
description: "Menyusun dekorator pada satu metode — urutan, semantik, dan tumpukan umum."
locale: "id"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Trait Metode {#method-traits}

"Trait metode" adalah *cross-cutting concern* yang diterapkan melalui dekorator.
Sebagian besar metode memiliki satu trait atau tidak sama sekali; beberapa metode menumpuk beberapa trait sekaligus.

## Dua cara untuk mengekspresikan hal yang sama {#two-ways-to-express-the-same-thing}

`@Public(options)` menerima metadata yang sama dengan yang ditetapkan secara terpisah oleh `@Auth`, `@RateLimit`, dan
`@Cache` (tidak ada dekorator `@Audit`; `audit` dan
`prefetch` hanya ada sebagai kunci metadata di dalam `@Public(options)`).

> **Catatan penegakan runtime:** Netron menegakkan `@Auth` / `@Public({ auth })`,
> `transports`, `readonly`, dan `holds` selama dispatch. `@RateLimit`, `@Cache`,
> `audit`, dan `prefetch` dari `@omnitron-dev/titan/decorators` hanya menyimpan
> metadata Reflect — Netron **tidak** menegakkan pembatasan laju atau caching respons
> dari dekorator tersebut. Tegakkan pembatasan laju melalui `TransportRequestLimiter`, middleware HTTP,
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

Pilih satu gaya per proyek. Gaya inline lebih ringkas; gaya tersusun dibaca dari atas ke bawah
dan mudah dikelompokkan.

## Aturan urutan (saat menyusun dekorator) {#the-order-rule-when-composing}

Dekorator metadata (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
hanya memanggil `Reflect.defineMetadata(...)` — mengubah urutannya **tidak** mengubah
urutan eksekusi saat pemanggilan, yang dikendalikan oleh pipeline permintaan tetap milik Netron
(admisi transport → autentikasi/otorisasi → validasi input `@Contract` tingkat kelas → pemanggilan metode). Ingat bahwa `@Validate` hanya berjalan saat dibungkus melalui
`new ValidationMiddleware(new ValidationEngine())`; untuk validasi input RPC Netron otomatis,
pasang `@Contract` tingkat kelas di atas `@Service`.

Interceptor pembungkus (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated`, dan dekorator `createMethodInterceptor` kustom)
mengganti `descriptor.value`: TypeScript menerapkan dekorator dari bawah ke atas, sehingga
pembungkus terluar berjalan **pertama** saat masuk ke pemanggilan dan **terakhir** saat kembali.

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

- Tegakkan anggaran laju per transport/per klien dengan `TransportRequestLimiter` atau
  `@omnitron-dev/titan-ratelimit`.
- Auth menegakkan scope yang diperlukan sebelum handler dijalankan.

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
yang berlaku pada batas RPC.

## Menggabungkan dekorator siklus hidup {#combining-lifecycle-decorators}

`@PostConstruct` dan `@PreDestroy` menandai metode untuk fase siklus hidup.
Keduanya **tidak** ditumpuk dengan trait metode — metode yang ditandai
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

Jika Anda memerlukan trait yang tidak dicakup oleh bawaan, tulis sendiri:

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

Interceptor kustom ditumpuk dari dalam ke luar bersama dekorator bawaan.

## Tingkat kelas vs tingkat metode {#class-level-vs-method-level}

`@Auth`, `@RateLimit`, dan `@Cache` adalah **hanya dekorator metode** — menerapkannya
pada kelas akan menggagalkan kompilasi TypeScript dan menulis metadata yang tidak pernah
diperiksa oleh pembaca metode Netron. Default tingkat layanan berada pada `@Service(...)`
(misalnya `transports` atau `contract`) atau di middleware Netron, sedangkan
otorisasi per metode diletakkan langsung pada setiap metode `@Public()`.

> **Tipe opsi transport berbeda:** `@Service({ transports })` menerima
> **instans** `ITransport[]` (memberikan string akan melempar `BadRequest` pada saat
> dekorasi kelas), sedangkan `@Public({ transports })` menerima nama transport
> `string[]`.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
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
- **Mengandalkan `@RateLimit` / `@Cache` yang hanya berupa metadata untuk penegakan.**
  Keduanya tidak dieksekusi saat runtime di Netron; gunakan `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` dan `@omnitron-dev/titan-cache` sebagai gantinya.
- **Mengasumsikan urutan deklarasi dekorator mengubah urutan pipeline Netron.**
  Dekorator metadata (`@Public`, `@Auth`, `@Validate`) tidak membungkus metode;
  hanya pembungkus `createMethodInterceptor` yang bertumpuk sesuai urutan.
- **Berbagi `@Memoize` per instans di antara prinsipal yang terautentikasi.**
  `@Memoize` membuat kunci hanya berdasarkan argumen yang diserialisasi — jangan pernah menggunakannya pada metode
  yang hasilnya bervariasi menurut identitas pemanggil tanpa menyertakan prinsipal di dalam
  kuncinya.

→ Kembali ke [Dekorator](./index.md).
