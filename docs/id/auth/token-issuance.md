---
sidebar_position: 8
id: "id/auth/token-issuance"
slug: "/id/docs/auth/token-issuance"
title: "Penerbitan token & transport"
description: "Pilih bagaimana token yang telah ditandatangani dikirim ke klien Netron dan bagaimana server memverifikasinya pada permintaan berikutnya."
locale: "id"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Penerbitan token & transport {#token-issuance-transports}

Ke mana token dikirim setelah proses masuk berhasil adalah keputusan **transport**, bukan keputusan layanan. Handler `signin` yang sama tetap berfungsi baik ketika token dikirim di dalam isi respons untuk disimpan oleh klien, maupun di dalam cookie `HttpOnly` yang tidak pernah dilihat oleh klien.

Kode layanan menentukan *apa* yang diterbitkan; `ITokenTransport` yang dikonfigurasi menentukan *bagaimana* token tersebut mencapai klien.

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

Untuk penyiapan aplikasi yang menggunakan `@omnitron-dev/titan-auth`, paket tersebut juga mengekspor `createOmniCookieTransport` dan `createOmniCompositeCookieBearer`, yang masing-masing mengembalikan `{ transport, csrf, accessCookieName }` (gagal dengan cepat jika `secure: false` dikonfigurasi di produksi dan secara otomatis menerapkan prefiks `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — dalam mode produksi HTTPS khusus host). Gunakan `issueCookie` dan `clearCookie` untuk cookie pendukung non-token, serta `readRequestOrigin` untuk memeriksa origin permintaan masuk di dalam handler.

## Penerbitan {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Kembalikan token di dalam isi respons seperti yang tertulis di atas, bahkan dalam mode cookie. **Mode cookie akan menghapusnya dari isi respons sebelum serialisasi**; mode bearer membiarkan isi respons tetap utuh. Menulis handler satu kali untuk kedua mode adalah tujuan utamanya — handler yang menghilangkannya tidak dapat dialihkan ke bearer, dan handler yang tidak memanggil `issueTokens` tidak dapat dialihkan ke cookie.

`issueTokens` bersifat idempoten: panggilan terakhir dalam satu permintaan yang berlaku.

## Penghapusan {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Mode cookie mengirimkan `Max-Age=0` untuk setiap cookie yang terdaftar. Mode bearer tidak melakukan apa pun (no-op) — klien menghapus penyimpanannya sendiri.

## Membaca kembali cookie {#reading-a-cookie-back}

`readRequestCookie(name)` membaca dari **header `Cookie` permintaan saat ini** dan mengembalikan `null` jika header tersebut atau cookie yang dimaksud tidak ada. Ini adalah satu-satunya cara yang didukung bagi kode layanan untuk melihat nilai yang tidak pernah dimasukkan klien ke dalam isi permintaan:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Urutan fallback tersebut memang disengaja. Nilai eksplisit pada isi permintaan diutamakan agar handler yang sama dapat melayani klien bearer; sementara cookie digunakan untuk klien mode cookie yang isi permintaannya tidak membawa nilai tersebut.

## Bagaimana konteks ditemukan {#how-the-context-is-found}

Kedua helper tersebut menggunakan `AsyncLocalStorage` untuk mengakses metadata permintaan saat ini, sehingga metode `@Public` **tidak** perlu menerima argumen konteks kerangka kerja. Transport HTTP membuka frame tersebut di sekitar setiap pemanggilan handler.

Di luar frame tersebut — misalnya unit test yang memanggil helper secara langsung, atau middleware yang memegang konteksnya sendiri — teruskan konteks secara eksplisit:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Memanggil salah satu dari keduanya tanpa frame ambien dan tanpa konteks eksplisit akan **melempar galat**, dengan menyebutkan dua cara penyelesaiannya. Perilaku ini tidak diam-diam mengabaikan panggilan, karena pada proses keluar (sign-out) hal itu akan meninggalkan sesi yang dianggap pengguna sudah ditutup.

## Berbagai transport {#the-transports}

`Netron.tokenTransport` secara bawaan menggunakan `BearerTokenTransport`.

| Transport | `usesCookies` | `extract` membaca | `issue` menulis |
| --- | --- | --- | --- |
| `bearer` | `false` | header `Authorization` | tidak ada — isi respons membawa token |
| `cookie` | `true` | header `Cookie` | `Set-Cookie`, dan menghapus token dari isi respons |
| `composite` | `true` (jika ada anggota yang menggunakan cookie) | cookie atau bearer per permintaan | memilih **satu** saluran per permintaan melalui `isBrowserRequest(req)`: permintaan browser (`Origin` atau `Sec-Fetch-Site` ada, atau `req === undefined`) hanya menerima cookie `Set-Cookie` dengan isi respons yang dibersihkan; klien non-browser (CLI, seluler, server-ke-server) hanya menerima isi respons bearer tanpa cookie |

`usesCookies` bukan sekadar hiasan: **dua middleware bergantung padanya** — `createCsrfMiddleware` (pemeriksaan double-submit CSRF) dan `createOriginMiddleware` (pemeriksaan daftar izin origin). Keduanya melewati pemeriksaan jika nilainya `false`, dengan alasan bahwa klien bearer tidak melampirkan apa pun secara otomatis sehingga tidak dapat dipicu oleh halaman berbahaya. Oleh karena itu, transport yang membawa cookie tanpa mendeklarasikannya akan menonaktifkan kedua perlindungan tersebut secara diam-diam.

`CompositeTokenTransport` ditujukan untuk melayani **browser melalui cookie dan klien non-browser (CLI, seluler, layanan) melalui bearer pada endpoint yang sama** — bukan untuk memigrasikan halaman bearer browser yang sudah ada (permintaan browser selalu mengambil cabang cookie dan tokennya dihapus dari isi respons). Transport ini melaporkan `usesCookies: true` setiap kali ada anggota yang menggunakan cookie sehingga perlindungan CSRF dan origin tetap aktif.

## CSRF terdiri dari dua bagian, dan keduanya bersifat opsional {#csrf-is-two-pieces-and-both-are-optional}

Mode cookie tidak mengaktifkan perlindungan CSRF secara otomatis. Dua hal harus dikonfigurasi, dan masing-masing secara bawaan tidak aktif:

1. pengelola `csrf` pada `CookieTokenTransport`, yang membuat `issue()` mengeluarkan cookie CSRF (dapat dibaca oleh JS klien, tidak seperti cookie autentikasi) pada setiap proses masuk dan pembaruan token (refresh), serta menghapusnya saat keluar;
2. `createCsrfMiddleware(...)` yang dipasang di server, yang memberlakukan validasi double-submit pada RPC yang dilindungi.

| `csrf` transport | middleware | hasil |
| --- | --- | --- |
| dikonfigurasi | terpasang | terlindungi |
| dikonfigurasi | tidak ada | cookie CSRF tidak pernah diperiksa oleh siapa pun |
| tidak ada | terpasang | **setiap permintaan terautentikasi cookie ditolak** — tidak ada cookie yang pernah diterbitkan untuk dikirimkan, sehingga verifikasi selalu gagal |
| tidak ada | tidak ada | **tidak ada perlindungan CSRF**, dan tidak ada peringatan apa pun |

Baris ketiga gagal secara langsung dan jelas, yang merupakan kondisi yang baik. Baris keempat adalah hal yang harus diwaspadai: deployment mode cookie tanpa kedua bagian tersebut akan berjalan dengan sempurna sampai seseorang mengarahkan halaman berbahaya kepadanya.

Keputusan middleware itu sendiri bersifat fail-closed, dengan dua detail konfigurasi yang harus Anda hubungkan secara eksplisit:

1. **Cocokkan `accessCookieName` di produksi (untuk middleware CSRF dan Origin):**
   baik `createCsrfMiddleware` maupun `createOriginMiddleware` menggunakan nilai bawaan `accessCookieName` berupa `'omni_access'`, sedangkan `createOmniCookieTransport()` dan `createOmniCompositeCookieBearer()` memberi prefiks pada cookie sebagai `'__Host-omni_access'` dalam mode produksi HTTPS khusus host. Jika `accessCookieName` tidak cocok dengan cookie yang benar-benar diatur oleh transport Anda, kedua middleware akan menganggap setiap permintaan tidak memiliki cookie — **melewati penegakan CSRF dan Origin secara diam-diam**. Selalu lakukan destrukturisasi `{ transport, csrf, accessCookieName }` dari factory dan teruskan `accessCookieName` yang sama ke kedua middleware:

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` menerima `OriginMiddlewareOptions`: `allowedOrigins: true | string[]`, `exempt?: string[]`, `accessCookieName?: string` (bawaan `'omni_access'`), dan `alwaysEnforce?: boolean`; middleware ini gagal secara tertutup (fail-closed) ketika `Origin` tidak ada pada permintaan browser yang terautentikasi cookie.
2. **Deklarasikan `exempt` secara eksplisit:** `exempt` secara bawaan bernilai `[]` (tidak ada metode yang dikecualikan secara bawaan). Daftarkan metode penerbit cookie yang tidak terautentikasi (seperti masuk, refresh, dan keluar) secara eksplisit jika metode tersebut harus menerima permintaan sebelum cookie CSRF ada.

Permintaan yang tidak memiliki objek `Request` akan mendapatkan set header kosong alih-alih dilewati begitu saja; kegagalan verifikasi akan melempar `FORBIDDEN` dan mencatat log `auth.csrf_violation` beserta origin-nya tanpa menyertakan byte token apa pun. Pemeriksaan hanya dilewati untuk transport bearer, metode `exempt` yang dideklarasikan secara eksplisit, dan permintaan yang datang tanpa cookie akses yang cocok (pemanggil bearer atau anonim).

## Asumsi setiap mode terhadap klien {#what-each-mode-assumes-of-the-client}

Mode cookie berarti browser menyimpan kredensial yang tidak dapat dibaca oleh JavaScript — tidak ada token di `localStorage` yang dapat dicuri, dan tidak ada token yang perlu dilampirkan secara manual oleh aplikasi. Sebagai gantinya, permintaan memerlukan perlindungan CSRF, karena kini browser melampirkan kredensial secara otomatis.

Mode bearer merupakan kebalikannya: klien bertanggung jawab atas penyimpanan dan pengiriman header, dan tidak ada pemeriksaan CSRF yang diperlukan karena tidak ada yang dilampirkan secara otomatis.
