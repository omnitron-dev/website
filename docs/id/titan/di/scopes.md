---
sidebar_position: 3
id: "id/titan/di/scopes"
slug: "/id/docs/titan/di/scopes"
title: "Cakupan"
description: "Transient, Singleton, Scoped, Request — bagaimana Nexus menentukan kapan harus menggunakan kembali sebuah instance."
locale: "id"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# Cakupan {#scopes}

Cakupan (scope) adalah jawaban kontainer atas pertanyaan "kapan saya harus membuat instance baru?"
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

| Cakupan       | Instance baru per …                                | Digunakan untuk                                      |
| ------------- | -------------------------------------------------- | ---------------------------------------------------- |
| `Singleton`   | Kontainer (satu untuk seluruh aplikasi)            | Layanan stateless, infrastruktur (logger, pool db)   |
| `Transient`   | Pemanggilan `resolve()` (setiap kali)              | Value object ringan, builder                         |
| `Scoped`      | Cakupan child container                            | State per fitur, factory yang sadar-request          |
| `Request`     | Cakupan request                                    | Data per request — pengguna saat ini, id request     |

`Singleton` adalah bawaannya.

## Singleton {#singleton}

Satu instance selama masa hidup kontainer. Kontainer menyimpan hasil
`resolve()` pertama dalam cache dan mengembalikannya pada setiap
pemanggilan berikutnya.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Gunakan untuk**: layanan stateless, layanan yang menyimpan
infrastruktur bersama (pool, client, registry), layanan dengan konstruksi
yang mahal.

**Hindari untuk**: layanan yang menyimpan state per request (pengguna saat ini,
handle transaksi). Gunakan `Request` sebagai gantinya.

## Transient {#transient}

Sebuah instance baru setiap kali kontainer menyelesaikan token.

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
kalkulator berumur pendek) di mana instansiasi bersifat murah.

**Hindari untuk**: layanan yang mengalokasikan sumber daya (handle berkas,
soket, cache besar). Setiap instance akan bocor kecuali dibuang (dispose) secara eksplisit.

## Scoped {#scoped}

Satu instance per cakupan child container. Digunakan untuk mengisolasi state bagi suatu
fitur atau bagi handler request.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Dalam kode Titan sehari-hari, `Scoped` tumpang tindih dengan enkapsulasi
tingkat modul; Anda biasanya dapat mencapai isolasi yang sama dengan
mendeklarasikan provider di dalam modul yang memiliki cakupan tersebut dan tidak
mengekspornya.

## Request {#request}

Satu instance per cakupan request. Kontainer membuat cakupan anak (child scope)
per request (biasanya per panggilan Netron); provider dalam cakupan `Request`
hidup persis selama cakupan tersebut berlangsung.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Gunakan untuk**:
- Menyimpan pengguna saat ini (diatur oleh middleware autentikasi, dibaca oleh
  logika bisnis).
- Membawa konteks trace antar-handler dalam satu request.
- Handle transaksi per request di modul DB.

**Hindari untuk**: infrastruktur bersama. Pool basis data bercakupan `Request`
akan membuat koneksi baru per request — persis hal yang sebenarnya ingin
dicegah oleh pool tersebut.

## Mencampur cakupan — aturan "lebih sempit ke lebih luas" {#mixing-scopes--the-narrower-into-wider-rule}

Provider dengan cakupan yang lebih luas **seharusnya tidak** bergantung pada provider
dengan cakupan yang lebih sempit (misalnya, singleton yang menyuntikkan objek bercakupan request):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Mengapa: sebuah singleton hidup sepanjang aplikasi berjalan. Jika ia menangkap
objek bercakupan request, objek tersebut akan hidup melampaui cakupannya dan
request berikutnya akan melihat data yang usang.

> **Catatan penegakan:** Meskipun `ScopeMismatchError` diekspor dari
> `@omnitron-dev/titan/nexus`, kontainer saat ini **tidak** mendeteksi atau
> melemparnya saat runtime ketika sebuah singleton bergantung pada provider bercakupan request.
> Tegakkan batasan ini melalui tinjauan kode dan pengujian.

Solusinya: suntikkan *factory* yang menyelesaikan cakupan yang lebih sempit sesuai
kebutuhan, atau gunakan `@Lazy` (lihat [Token](./tokens.md)).

## Masa hidup berdasarkan cakupan {#lifetime-by-scope}

| Cakupan       | Dibuat                        | Dibuang (Disposed)                                  |
| ------------- | ----------------------------- | --------------------------------------------------- |
| `Singleton`   | Resolve pertama               | `container.dispose()`                               |
| `Transient`   | Setiap resolve                | Tidak pernah (tanggung jawab pemanggil)             |
| `Scoped`      | Resolve pertama dalam cakupan | Saat pembuangan child-scope                         |
| `Request`     | Resolve pertama dalam request | Akhir request                                       |

Instance `Transient` tidak dilacak oleh kontainer. Jika instance tersebut
memegang sumber daya, pemanggil harus membuangnya sendiri.

## Anti-pola {#anti-patterns}

- **`Singleton` untuk state per request.** Kesalahan yang mudah terjadi; biasanya
  diperbaiki dengan membungkus state tersebut ke dalam layanan yang menyuntikkan
  konteks bercakupan `Request`.
- **`Transient` untuk layanan pemegang sumber daya.** Setiap instance
  akan bocor. Gunakan `Singleton` atau pooling eksplisit.
- **`Request` untuk kalkulator stateless.** Boros — membuat instance
  baru per request tanpa manfaat tambahan.
