---
sidebar_position: 8
id: "id/auth/token-issuance"
slug: "/id/docs/auth/token-issuance"
title: "Penerbitan token & transport"
description: "Pilih cara token yang telah ditandatangani menjangkau klien Netron dan cara server memverifikasinya pada permintaan berikutnya."
locale: "id"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Penerbitan token & transport {#token-issuance-transports}

Ke mana token pergi setelah proses masuk berhasil adalah keputusan **transport**,
bukan keputusan layanan. Handler `signin` yang sama tetap bekerja baik saat token
dikirim di body respons untuk disimpan oleh klien, maupun saat dikirim dalam
cookie `HttpOnly` yang tidak pernah dilihat klien.

Kode layanan menentukan *apa* yang diterbitkan; `ITokenTransport` yang
dikonfigurasi menentukan *bagaimana* token tersebut menjangkau klien.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

Untuk pengaturan aplikasi yang menggunakan `@omnitron-dev/titan-auth`, paket
tersebut juga mengekspor `createOmniCookieTransport` dan
`createOmniCompositeCookieBearer` (yang gagal cepat jika `secure: false`
dikonfigurasi di produksi dan secara otomatis menerapkan prefiks `__Host-` —
`__Host-omni_access` / `__Host-omni_refresh` — dalam mode produksi HTTPS khusus
host). Gunakan `issueCookie` dan `clearCookie` untuk cookie tambahan non-token,
serta `readRequestOrigin` untuk memeriksa origin permintaan masuk di dalam
handler.

## Penerbitan {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Kembalikan token di dalam body seperti tertulis di atas, bahkan dalam mode
cookie. **Mode cookie menghapusnya dari body sebelum serialisasi**; mode bearer
membiarkan body tetap utuh. Menulis handler sekali saja untuk kedua mode adalah
tujuan utamanya — handler yang menghilangkannya tidak dapat dialihkan ke
bearer, dan handler yang menghilangkan `issueTokens` tidak dapat dialihkan ke
cookie.

`issueTokens` bersifat idempoten: pemanggilan terakhir dalam suatu permintaan
yang berlaku.

## Penghapusan {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Mode cookie mengeluarkan `Max-Age=0` untuk setiap cookie yang terdaftar. Mode
bearer tidak melakukan apa pun (no-op) — klien membersihkan penyimpanannya
sendiri.

## Membaca kembali cookie {#reading-a-cookie-back}

`readRequestCookie(name)` membaca dari **header `Cookie` permintaan saat ini**
dan mengembalikan `null` ketika header tersebut, atau cookie tersebut, tidak
ada. Ini adalah satu-satunya cara yang didukung bagi kode layanan untuk melihat
nilai yang tidak pernah dimasukkan klien ke dalam body:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Urutan fallback tersebut disengaja. Nilai body eksplisit diprioritaskan agar
handler yang sama dapat melayani klien bearer; cookie menjawab untuk klien mode
cookie yang body-nya tidak membawa apa pun.

## Bagaimana konteks ditemukan {#how-the-context-is-found}

Kedua helper menggunakan `AsyncLocalStorage` untuk menjangkau metadata
permintaan saat ini, sehingga metode `@Public` **tidak** harus menerima argumen
konteks framework. Transport HTTP membuka frame tersebut di sekitar setiap
pemanggilan handler.

Di luar frame seperti itu — misalnya unit test yang memanggil helper secara
langsung, atau middleware yang memegang konteksnya sendiri — teruskan konteks
secara eksplisit:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Memanggil salah satunya tanpa ambient frame dan tanpa konteks eksplisit akan
**melempar galat (throw)**, yang menyebutkan dua cara keluar tersebut. Ini
tidak diam-diam melakukan apa pun, yang pada proses keluar (sign-out) akan
berarti sesi yang diyakini pengguna telah tertutup sebenarnya masih aktif.

## Berbagai transport {#the-transports}

`Netron.tokenTransport` secara default menggunakan `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` membaca       | `issue` menulis                      |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | header `Authorization`  | tidak ada — body membawa token tersebut |
| `cookie`    | `true`        | header `Cookie`         | `Set-Cookie`, dan menghapus token dari body |
| `composite` | `true` (ketika ada anggota yang menggunakan cookie) | cookie atau bearer per permintaan | memilih **satu** saluran per permintaan melalui `isBrowserRequest(req)`: permintaan browser (`Origin` atau `Sec-Fetch-Site` ada, atau `req === undefined`) hanya mendapat cookie `Set-Cookie` dengan body yang dibersihkan; klien non-browser (CLI, mobile, server-to-server) hanya mendapat body bearer tanpa cookie |

`usesCookies` bukan sekadar dekorasi: **dua middleware bergantung padanya** —
`createCsrfMiddleware` (pemeriksaan double-submit CSRF) dan
`createOriginMiddleware` (pemeriksaan daftar izin origin). Keduanya melewati
pemeriksaan saat nilainya `false`, dengan alasan bahwa klien bearer tidak
melampirkan apa pun secara otomatis sehingga tidak dapat dipaksa bertindak oleh
halaman berbahaya. Oleh karena itu, transport yang membawa cookie tanpa
mendeklarasikannya akan menonaktifkan kedua perlindungan tersebut secara
diam-diam.

`CompositeTokenTransport` ditujukan untuk melayani **browser melalui cookie dan
klien non-browser (CLI, mobile, layanan) melalui bearer pada endpoint yang
sama** — bukan untuk memigrasikan halaman bearer browser yang sudah ada
(permintaan browser selalu mengambil cabang cookie dan tokennya dihapus dari
body respons). Ia melaporkan `usesCookies: true` setiap kali ada anggota yang
menggunakan cookie agar perlindungan CSRF dan origin tetap aktif.

## CSRF terdiri dari dua bagian, dan keduanya opsional {#csrf-is-two-pieces-and-both-are-optional}

Mode cookie tidak mengaktifkan perlindungan CSRF dengan sendirinya. Dua hal
harus dikonfigurasi, dan masing-masing secara default tidak ada:

1. pengelola `csrf` pada `CookieTokenTransport`, yang membuat `issue()`
   mengeluarkan cookie CSRF (dapat dibaca oleh JS klien, tidak seperti cookie
   autentikasi) pada setiap proses masuk dan refresh, serta menghapusnya saat
   keluar;
2. `createCsrfMiddleware(...)` yang terpasang di server, yang memberlakukan
   double-submit pada RPC yang dilindungi.

| `csrf` transport | middleware | hasil |
| --- | --- | --- |
| diatur | terpasang | terlindungi |
| diatur | tidak ada | cookie CSRF yang tidak diperiksa siapa pun |
| tidak ada | terpasang | **setiap permintaan terautentikasi cookie ditolak** — tidak ada cookie yang pernah diterbitkan untuk dikirimkan, sehingga verifikasi selalu gagal |
| tidak ada | tidak ada | **tidak ada perlindungan CSRF**, dan tidak ada yang memberi tahu |

Baris ketiga gagal secara jelas dan langsung, yang merupakan kasus baik. Baris
keempat adalah yang perlu diwaspadai: deployment mode cookie tanpa kedua bagian
tersebut tampak berjalan sempurna sampai seseorang mengarahkan halaman
berbahaya ke sana.

Keputusan middleware itu sendiri bersifat fail-closed, dengan dua detail
konfigurasi yang harus Anda hubungkan secara eksplisit:

1. **Cocokkan `accessCookieName` di produksi:** `createCsrfMiddleware` secara
   default menyetel `accessCookieName` ke `'omni_access'`, sedangkan
   `createOmniCookieTransport()` memberi prefiks cookie sebagai
   `'__Host-omni_access'` dalam mode produksi HTTPS khusus host. Jika
   `accessCookieName` tidak cocok dengan cookie yang benar-benar disetel oleh
   transport Anda, `hasAccessCookie` dievaluasi menjadi `false` dan middleware
   memperlakukan setiap permintaan seolah tanpa cookie — **secara diam-diam
   melewati CSRF pada setiap permintaan**. Selalu teruskan nama cookie akses
   yang persis sama dari transport ke dalam
   `createCsrfMiddleware({ accessCookieName, ... })`.
2. **Deklarasikan `exempt` secara eksplisit:** `exempt` secara default adalah
   `[]` (tidak ada metode yang dikecualikan secara default). Daftarkan metode
   penerbit cookie yang tidak terautentikasi (seperti masuk, refresh, dan
   keluar) secara eksplisit jika metode tersebut harus menerima permintaan
   sebelum cookie CSRF ada.

Permintaan yang objek `Request`-nya hilang akan mendapatkan set header kosong
alih-alih dilewati; kegagalan verifikasi melempar `FORBIDDEN` dan mencatat
`auth.csrf_violation` beserta origin dan tanpa byte token. Pemeriksaan hanya
dilewati untuk transport bearer, metode `exempt` eksplisit, dan permintaan yang
datang tanpa cookie akses yang cocok (pemanggil bearer atau anonim).

## Apa yang diasumsikan setiap mode dari klien {#what-each-mode-assumes-of-the-client}

Mode cookie berarti browser menyimpan kredensial yang tidak dapat dibaca oleh
JavaScript — tidak ada token di `localStorage` yang bisa dicuri, dan tidak ada
token yang perlu dilampirkan aplikasi secara manual. Sebagai gantinya, permintaan
memerlukan perlindungan CSRF, karena browser kini melampirkan kredensial dengan
sendirinya.

Mode bearer adalah kebalikannya: klien bertanggung jawab atas penyimpanan dan
pengiriman header, serta tidak diperlukan pemeriksaan CSRF karena tidak ada yang
dilampirkan secara otomatis.
