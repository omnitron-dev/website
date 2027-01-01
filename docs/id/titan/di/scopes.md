---
sidebar_position: 3
id: "id/titan/di/scopes"
slug: "/id/docs/titan/di/scopes"
title: "Cakupan"
description: "Transient, Singleton, Scoped, Request — bagaimana Nexus menentukan kapan harus menggunakan kembali sebuah instance."
locale: "id"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Cakupan {#scopes}

Cakupan (scope) adalah jawaban container untuk pertanyaan "kapan saya harus membuat instance baru?"
Nexus memiliki empat cakupan:

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Cakupan       | Instance baru per …                                | Digunakan untuk                                  |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton`   | Container (satu untuk seluruh aplikasi)            | Layanan stateless, infrastruktur (logger, pool DB) |
| `Transient`   | Pemanggilan `resolve()` (setiap kali)              | Value object ringan, builder                     |
| `Scoped`      | Cakupan child container                            | State per fitur, factory yang sadar-request      |
| `Request`     | Cakupan request                                    | Data per request — pengguna saat ini, ID request |

`Singleton` adalah nilai bawaan. Prioritas cakupan adalah `scope` provider eksplisit >
metadata dekorator kelas > opsi registrasi (`useValue` selalu mengembalikan nilai yang
diberikan). Resolusi asinkron yang berjalan bersamaan mempartisi promise yang sedang berlangsung berdasarkan
`(scopeId, registration)` sehingga cakupan yang berbeda tidak pernah berbagi promise yang tertunda.

## Singleton {#singleton}

Satu instance selama masa hidup container. Container menyimpan hasil
dari `resolve()` pertama di cache dan mengembalikannya pada setiap
pemanggilan berikutnya.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Gunakan untuk**: layanan stateless, layanan yang menyimpan
infrastruktur bersama (pool, klien, registri), layanan dengan proses
konstruksi yang mahal.

**Hindari untuk**: layanan yang menyimpan state per request (pengguna saat ini,
handle transaksi). Gunakan `Request` sebagai gantinya.

## Transient {#transient}

Instance baru dibuat setiap kali container me-resolve token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Gunakan untuk**: value object ringan (builder, formatter,
kalkulator berumur pendek) yang proses instansiasinya murah.

**Hindari untuk**: layanan yang mengalokasikan sumber daya (handle berkas,
soket, cache besar). Setiap instance akan mengalami kebocoran (leak) kecuali dibuang (dispose) secara eksplisit.

## Scoped {#scoped}

Satu instance per cakupan child container. Digunakan untuk mengisolasi state bagi suatu
fitur atau bagi suatu handler request.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Dalam kode Titan sehari-hari, `Scoped` tumpang tindih dengan enkapsulasi tingkat
modul; Anda biasanya dapat mencapai isolasi yang sama dengan mendeklarasikan
provider di modul yang memiliki cakupan tersebut dan tidak mengekspornya.

## Request {#request}

Satu instance per cakupan request. Container membuat child scope
per request (biasanya per panggilan Netron); provider dalam cakupan
`Request` hidup tepat selama cakupan tersebut berlangsung.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Gunakan untuk**:
- Menyimpan pengguna saat ini (diatur oleh middleware autentikasi, dibaca oleh
  logika bisnis).
- Membawa konteks trace lintas handler dalam satu request.
- Handle transaksi per request di dalam modul DB.

**Hindari untuk**: infrastruktur bersama. Pool database bercakupan `Request`
akan membuat koneksi baru pada setiap request — persis hal yang
seharusnya dicegah oleh pool.

## Mencampur cakupan — aturan "lebih sempit ke lebih luas" {#mixing-scopes--the-narrower-into-wider-rule}

Provider bercakupan lebih luas **sebaiknya tidak** bergantung pada provider bercakupan
lebih sempit (misalnya, singleton menginjeksi objek bercakupan request):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Mengapa: singleton hidup selama seluruh aplikasi berjalan. Jika ia menangkap
objek bercakupan request, objek tersebut hidup melampaui cakupannya dan
request berikutnya akan melihat data yang usang.

> **Catatan penegakan:** Meskipun `ScopeMismatchError` diekspor dari
> `@omnitron-dev/titan/nexus`, container saat ini **tidak** mendeteksi atau
> melemparkannya pada saat runtime ketika singleton bergantung pada provider bercakupan request.
> Tegakkan batasan ini melalui tinjauan kode dan pengujian.

Solusinya: injeksikan sebuah *factory* yang me-resolve cakupan lebih sempit saat
dibutuhkan, atau gunakan `@Lazy` (lihat [Token](./tokens.md)).

## Siklus hidup berdasarkan cakupan {#lifetime-by-scope}

| Cakupan       | Dibuat                        | Dibuang (Disposed)                                  |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | Resolve pertama               | `container.dispose()`                               |
| `Transient`   | Setiap resolve                | Tidak pernah (tanggung jawab pemanggil)             |
| `Scoped`      | Resolve pertama dalam cakupan | Saat pembuangan child-scope                         |
| `Request`     | Resolve pertama dalam request | Akhir request                                       |

Instance `Transient` tidak dilacak oleh container. Jika instance tersebut
menyimpan sumber daya, pemanggil harus membuangnya (dispose) sendiri.

## Anti-pola {#anti-patterns}

- **`Singleton` untuk state per request.** Kesalahan yang mudah terjadi; biasanya
  diperbaiki dengan membungkus state tersebut dalam layanan yang menginjeksi
  konteks bercakupan `Request`.
- **`Transient` untuk layanan penyimpan sumber daya.** Setiap instance
  mengalami kebocoran. Gunakan `Singleton` atau pooling eksplisit.
- **`Request` untuk kalkulator stateless.** Boros — instance baru
  dibuat per request, tanpa keuntungan apa pun.
