---
sidebar_position: 3
id: "id/titan/decorators/method-traits"
slug: "/id/docs/titan/decorators/method-traits"
title: "Trait Metode"
description: "Menyusun dekorator pada satu metode — urutan, semantik, dan tumpukan umum."
locale: "id"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Trait Metode {#method-traits}

"Trait metode" adalah concern lintas aspek (*cross-cutting concern*) yang diterapkan melalui dekorator.
Sebagian besar metode hanya memiliki satu trait atau tidak sama sekali; beberapa metode menumpuk beberapa trait sekaligus.

## Dua cara untuk menyatakan hal yang sama {#two-ways-to-express-the-same-thing}

`@Public(options)` menerima konfigurasi yang sama seperti yang diatur oleh `@Auth`,
`@RateLimit`, `@Cache`, dan `@Audit` secara terpisah. Kedua gaya tersebut
setara.

### Sebaris (dekorator tunggal): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Tersusun (dekorator bertumpuk): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Pilih satu gaya per proyek. Gaya sebaris lebih ringkas; gaya tersusun terbaca dari atas ke bawah
dan mudah dikelompokkan.

## Aturan urutan (saat menyusun) {#the-order-rule-when-composing}

Dekorator dievaluasi dari **luar ke dalam** (*outside-in*) saat deklarasi; lalu dieksekusi
dari **dalam ke luar** (*inside-out*) saat pemanggilan.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` berjalan pertama, lalu `@RateLimit`, lalu `@Auth`, lalu `@Public`
menyelesaikan dispatch. Urutan saat runtime sangat penting untuk tumpukan seperti
"validasi sebelum pembatasan laju" agar permintaan yang cacat tidak menghabiskan kuota
rate limit.

## Tumpukan umum {#common-stacks}

### Endpoint baca publik {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Cache di posisi terluar — cache hit melewati semua hal lainnya.
- Pembatasan laju (*rate-limit*) sebelum validasi.

### Endpoint tulis terautentikasi {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Pembatasan laju berlaku untuk *semua* pemanggil (baik terautentikasi maupun tidak).
- Auth menerapkan suatu scope.

### Endpoint khusus admin {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Tanpa batas laju — operasi admin bersifat terencana dan jarang dilakukan.
Tanpa cache — operasi admin harus selalu dijalankan.

### Metode internal (bukan RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Metode internal menggunakan `@Retry`, `@Memoize`, `@Timeout` (dari
`/decorators/utility.ts`), dan lain-lain — tetapi tidak menggunakan `@Public`, `@Auth`, atau
`@RateLimit`, yang hanya masuk akal di tepi jaringan (*network edge*).

## Menggabungkan dekorator siklus hidup {#combining-lifecycle-decorators}

`@PostConstruct` dan `@PreDestroy` menandai metode untuk fase siklus hidup.
Keduanya **tidak** bertumpuk dengan trait metode — metode yang ditandai
dieksekusi selama siklus hidup berlangsung, bukan sebagai pembungkus untuk pemanggilan reguler.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Jika Anda memerlukan memoisasi dalam pekerjaan siklus hidup, ekstrak helper yang dimemoisasi
tersebut:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Trait kustom melalui `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Jika Anda membutuhkan trait yang tidak disediakan oleh bawaan, buatlah sendiri:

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

Banyak trait juga mendukung penerapan di tingkat kelas — mereka berlaku untuk
setiap metode `@Public` di kelas tersebut:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

Dekorator tingkat metode **menimpa** dekorator tingkat kelas untuk metode
tersebut.

## Anti-pola {#anti-patterns}

- **Cache di luar metode yang dijaga autentikasi.** Cache hit melewati pemeriksaan
  autentikasi — siapa saja yang dapat memanaskan cache dapat membaca isinya. Letakkan
  `@Auth` di luar `@Cache`, atau lakukan cache per pengguna dengan `keyGenerator`
  yang menyertakan identitas pengguna.
- **Pembatasan laju di dalam autentikasi.** Penyalahguna yang tidak terautentikasi menghantam
  backend autentikasi Anda dengan laju penuh. Batasi laju *sebelum* autentikasi (atau terapkan
  pembatasan laju di tingkat kelas agar mencakup semua metode).
- **Validasi setelah pembatasan laju pada endpoint murah.** Permintaan yang cacat
  sebaiknya ditolak sebelum menghabiskan kuota batas laju —
  `@Validate` seharusnya berada di dalam (dieksekusi lebih dulu).
- **Menumpuk dekorator serupa.** `@Cache` dan `@Memoize` secara bersamaan
  akan melakukan cache pada pemanggilan yang sama dua kali. Pilih salah satu — `@Cache` untuk bersama (*shared*),
  `@Memoize` untuk per instans (*per-instance*).

→ Kembali ke [Dekorator](./index.md).
