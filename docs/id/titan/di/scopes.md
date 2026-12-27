---
sidebar_position: 3
id: "id/titan/di/scopes"
slug: "/id/docs/titan/di/scopes"
title: "Cakupan"
description: "Transient, Singleton, Scoped, Request — cara Nexus menentukan kapan harus menggunakan kembali sebuah instance."
locale: "id"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# Cakupan {#scopes}

Cakupan adalah jawaban container atas pertanyaan "kapan saya membuat instance baru?"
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

| Cakupan | Instance baru per … | Gunakan untuk |
| ------- | ------------------- | ------------- |
| `Singleton` | Container (satu untuk seluruh aplikasi) | Layanan stateless, infrastruktur (logger, pool basis data) |
| `Transient` | Pemanggilan `resolve()` (setiap kali) | Objek nilai ringan, builder |
| `Scoped` | Cakupan child container | State per fitur, factory yang sadar permintaan |
| `Request` | Cakupan permintaan | Data per permintaan — pengguna saat ini, ID permintaan |

`Singleton` digunakan secara default.

## Singleton {#singleton}

Satu instance selama masa hidup container. Container menyimpan cache
hasil dari `resolve()` pertama dan mengembalikannya pada setiap
pemanggilan berikutnya.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Gunakan untuk**: layanan stateless, layanan yang menyimpan
infrastruktur bersama (pool, client, registry), layanan dengan proses
konstruksi yang mahal.

**Hindari untuk**: layanan yang menyimpan state per permintaan (pengguna
saat ini, handle transaksi). Gunakan `Request` sebagai gantinya.

## Transient {#transient}

Instance baru setiap kali container melakukan resolve pada token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Gunakan untuk**: objek nilai ringan (builder, formatter,
kalkulator berumur pendek) yang instansiasinya murah.

**Hindari untuk**: layanan yang mengalokasikan sumber daya (handle berkas,
socket, cache berukuran besar). Setiap instance akan bocor kecuali jika
dibuang (dispose) secara eksplisit.

## Scoped {#scoped}

Satu instance per cakupan child container. Digunakan untuk mengisolasi state
untuk sebuah fitur atau untuk handler permintaan.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Dalam kode Titan sehari-hari, `Scoped` tumpang tindih dengan enkapsulasi
tingkat modul; Anda biasanya dapat mencapai isolasi yang sama dengan
mendeklarasikan provider di dalam modul yang memiliki cakupan tersebut dan
tidak mengekspornya.

## Request {#request}

Satu instance per cakupan permintaan. Container membuat child scope
untuk setiap permintaan (biasanya per panggilan Netron); provider dalam cakupan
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
- Membawa konteks trace antar-handler dalam satu permintaan.
- Handle transaksi per permintaan di dalam modul basis data.

**Hindari untuk**: infrastruktur bersama. Pool basis data bercakupan `Request`
akan membuat koneksi baru pada setiap permintaan — hal yang justru ingin
dicegah oleh pool tersebut.

## Mencampur cakupan — aturan "sempit ke luas" {#mixing-scopes--the-narrower-into-wider-rule}

Provider dengan cakupan yang lebih luas **tidak boleh** bergantung pada provider
dengan cakupan yang lebih sempit. Hal ini menyebabkan `ScopeMismatchError`:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

Mengapa: singleton hidup selama seluruh aplikasi berjalan. Jika ia menangkap
objek bercakupan request, objek tersebut akan hidup melampaui cakupannya.
Permintaan berikutnya akan melihat data yang usang.

Perbaikannya: injeksikan *factory* yang melakukan resolve cakupan yang lebih sempit
sesuai kebutuhan, atau gunakan `Lazy` (lihat [Token](./tokens.md)).

## Masa hidup berdasarkan cakupan {#lifetime-by-scope}

| Cakupan | Dibuat | Dibuang (Dispose) |
| ------- | ------ | ----------------- |
| `Singleton` | Resolve pertama | `container.dispose()` |
| `Transient` | Setiap resolve | Tidak pernah (tanggung jawab pemanggil) |
| `Scoped` | Resolve pertama dalam cakupan | Pembuangan child-scope |
| `Request` | Resolve pertama dalam permintaan | Akhir permintaan |

Instance `Transient` tidak dilacak oleh container. Jika instance tersebut
menyimpan sumber daya, pemanggil harus membuangnya (dispose).

## Anti-pola {#anti-patterns}

- **`Singleton` untuk state per permintaan.** Kesalahan yang mudah terjadi;
  biasanya diperbaiki dengan membungkus state tersebut dalam layanan yang
  menginjeksikan konteks bercakupan `Request`.
- **`Transient` untuk layanan penyimpan sumber daya.** Setiap instance
  akan bocor. Gunakan `Singleton` atau pooling secara eksplisit.
- **`Request` untuk kalkulator stateless.** Boros — membuat instance baru
  pada setiap permintaan, tanpa keuntungan apa pun.
