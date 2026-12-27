---
sidebar_position: 8
id: "id/auth/token-issuance"
slug: "/id/docs/auth/token-issuance"
title: "Penerbitan token & transport"
description: "Pilih cara token yang ditandatangani menjangkau klien Netron dan cara server memverifikasinya pada permintaan berikutnya."
locale: "id"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Penerbitan token & transport {#token-issuance-transports}

Tujuan ke mana token dikirim setelah proses masuk berhasil adalah keputusan **transport**, bukan
keputusan layanan. Handler `signin` yang sama tetap bekerja baik saat token dikirimkan melalui
body respons untuk disimpan oleh klien, maupun melalui cookie `HttpOnly` yang tidak pernah
dilihat oleh klien.

Kode layanan menentukan *apa* yang diterbitkan; `ITokenTransport` yang dikonfigurasi memutuskan
*bagaimana* token tersebut mencapai klien.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## Penerbitan {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Kembalikan token di dalam body seperti yang tertulis di atas, bahkan dalam mode cookie. **Mode
cookie akan menghapusnya dari body sebelum serialisasi**; mode bearer membiarkan body
tetap utuh. Menulis handler sekali untuk kedua mode itulah intinya — handler yang
menghilangkannya dari body tidak dapat dialihkan ke bearer, dan handler yang melewatkan `issueTokens`
tidak dapat dialihkan ke cookie.

`issueTokens` bersifat idempoten: pemanggilan terakhir dalam suatu permintaan yang akan berlaku.

## Penghapusan {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Mode cookie mengirimkan `Max-Age=0` untuk setiap cookie yang terdaftar. Mode bearer tidak melakukan
apa pun (no-op) — klien menghapus penyimpanannya sendiri.

## Membaca kembali cookie {#reading-a-cookie-back}

`readRequestCookie(name)` membaca dari **header `Cookie` permintaan saat ini**
dan mengembalikan `null` apabila header tersebut, atau cookie tersebut, tidak ada. Ini adalah satu-satunya
cara yang didukung bagi kode layanan untuk melihat nilai yang tidak pernah diletakkan klien di dalam body:

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Urutan fallback tersebut disengaja. Nilai body eksplisit diprioritaskan agar handler yang sama
dapat melayani klien bearer; sementara cookie digunakan untuk klien mode cookie
yang body-nya tidak membawa nilai apa pun.

## Cara konteks ditemukan {#how-the-context-is-found}

Kedua helper menggunakan `AsyncLocalStorage` untuk mengakses metadata permintaan saat ini,
sehingga metode `@Public` **tidak** perlu menerima argumen konteks framework.
Transport HTTP membuka frame tersebut di sekitar setiap pemanggilan handler.

Di luar frame semacam itu — seperti unit test yang memanggil helper secara langsung, atau middleware
yang memegang konteksnya sendiri — teruskan konteks secara eksplisit:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Memanggil salah satu fungsi tanpa frame ambien dan tanpa konteks eksplisit akan **melempar error**, dengan menyebutkan
kedua cara penanganannya. Fungsi ini tidak diam-diam mengabaikannya, karena pada proses keluar (sign-out) hal itu dapat
berarti sesi yang diyakini pengguna telah ditutup ternyata masih aktif.

## Jenis transport {#the-transports}

`Netron.tokenTransport` secara default menggunakan `BearerTokenTransport`.

| Transport   | `usesCookies`      | `extract` membaca      | `issue` menulis                          |
| ----------- | ------------------ | ---------------------- | ---------------------------------------- |
| `bearer`    | `false`            | header `Authorization` | tidak ada — body membawa token           |
| `cookie`    | `true`             | header `Cookie`        | `Set-Cookie`, dan menghapusnya dari body |
| `composite` | jika salah satunya | keduanya, berurutan    | mendelegasikan                           |

`usesCookies` bukan sekadar hiasan: **dua middleware bergantung padanya** — pemeriksaan
double-submit CSRF dan pemeriksaan origin. Keduanya dilewati saat nilainya false, dengan
pertimbangan bahwa klien bearer tidak melampirkan apa pun secara otomatis sehingga tidak dapat
dipaksa bertindak oleh halaman berbahaya. Oleh karena itu, transport yang membawa cookie tanpa
mendeklarasikannya akan menonaktifkan kedua perlindungan tersebut secara diam-diam.

`composite` hadir untuk keperluan migrasi: menerima keduanya selama klien berpindah, lalu menghapus
salah satunya. Transport ini melaporkan `usesCookies` bernilai true jika ada anggotanya yang bernilai demikian, sehingga pemeriksaan CSRF tetap
aktif selama seluruh masa transisi, bukan hanya untuk separuh klien yang membutuhkannya.

## CSRF terdiri dari dua bagian, dan keduanya bersifat opsional {#csrf-is-two-pieces-and-both-are-optional}

Mode cookie tidak mengaktifkan perlindungan CSRF dengan sendirinya. Ada dua hal yang harus
dikonfigurasi, dan keduanya secara default tidak ada:

1. pengelola `csrf` pada `CookieTokenTransport`, yang membuat `issue()` mengirimkan
   cookie CSRF (dapat dibaca oleh JS klien, tidak seperti cookie autentikasi) pada setiap
   proses masuk dan pembaruan token (refresh), serta menghapusnya saat keluar;
2. `createCsrfMiddleware(...)` yang terpasang di server, yang memberlakukan
   double-submit pada RPC yang dilindungi.

| `csrf` transport | middleware | hasil |
| --- | --- | --- |
| diatur | terpasang | terlindungi |
| diatur | tidak ada | cookie CSRF yang tidak diperiksa siapa pun |
| tidak ada | terpasang | **setiap permintaan terautentikasi cookie ditolak** — tidak ada cookie yang pernah diterbitkan untuk dikirimkan, sehingga verifikasi selalu gagal |
| tidak ada | tidak ada | **tidak ada perlindungan CSRF**, dan tidak ada peringatan mengenai hal tersebut |

Baris ketiga gagal secara langsung dan jelas, yang merupakan kondisi baik. Baris keempat
adalah hal yang perlu diwaspadai: deployment mode cookie tanpa kedua bagian tersebut berjalan
sempurna sampai seseorang mengarahkan halaman berbahaya ke arahnya.

Semua keputusan middleware itu sendiri bersifat fail-closed. Permintaan yang objek `Request`-nya
tidak ada akan mendapatkan himpunan header kosong alih-alih dilewatkan begitu saja; kegagalan verifikasi
melempar `FORBIDDEN` dan mencatat log `auth.csrf_violation` bersama origin-nya tanpa
menyertakan byte token. Middleware hanya melewati kondisi di mana CSRF tidak dapat berlaku: transport bearer, daftar
pengecualian (masuk, refresh, keluar — pemanggilan yang belum memiliki cookie),
dan permintaan yang tiba tanpa cookie akses sama sekali, yang merupakan permintaan bearer atau
anonim.

## Asumsi setiap mode terhadap klien {#what-each-mode-assumes-of-the-client}

Mode cookie berarti browser menyimpan kredensial yang tidak dapat dibaca oleh JavaScript — tidak ada
token di `localStorage` yang dapat dicuri, dan tidak ada token yang harus dilampirkan secara manual oleh aplikasi.
Sebagai gantinya, permintaan memerlukan perlindungan CSRF, karena browser kini melampirkan
kredensial secara otomatis.

Mode bearer adalah kebalikannya: klien bertanggung jawab atas penyimpanan dan pengiriman
header, dan pemeriksaan CSRF tidak diperlukan karena tidak ada kredensial yang dilampirkan
secara otomatis.
