---
sidebar_position: 8
id: "id/auth/token-issuance"
slug: "/id/docs/auth/token-issuance"
title: "Penerbitan token & transport"
description: "Pilih cara token yang telah ditandatangani menjangkau klien Netron dan cara server memverifikasinya pada permintaan berikutnya."
locale: "id"
canonicalId: "auth/token-issuance"
canonicalSha256: "a59c08b76f487a0a"
---

# Penerbitan token & transport {#token-issuance-transports}

Ke mana token dikirim setelah proses masuk berhasil adalah keputusan **transport**, bukan keputusan layanan. Handler `signin` yang sama dapat bekerja baik ketika token dikirim melalui isi respons untuk disimpan oleh klien, maupun melalui cookie `HttpOnly` yang tidak pernah terlihat oleh klien.

Kode layanan menentukan *apa* yang diterbitkan; `ITokenTransport` yang dikonfigurasi menentukan *bagaimana* token tersebut menjangkau klien.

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

Untuk penyiapan aplikasi yang menggunakan `@omnitron-dev/titan-auth`, paket ini juga mengekspor `createOmniCookieTransport` dan `createOmniCompositeCookieBearer`, yang masing-masing mengembalikan `{ transport, csrf, accessCookieName }` (gagal cepat jika `secure: false` dikonfigurasi di produksi dan secara otomatis menerapkan prefiks `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — pada mode produksi HTTPS khusus host). Gunakan `issueCookie` dan `clearCookie` untuk cookie tambahan non-token, serta `readRequestOrigin` untuk memeriksa origin permintaan masuk di dalam handler.

## Penerbitan {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Kembalikan token di dalam isi respons seperti tertulis di atas, bahkan dalam mode cookie. **Mode cookie akan menghapusnya dari isi respons sebelum serialisasi**; mode bearer membiarkan isi respons tetap utuh. Menulis handler satu kali untuk kedua mode itulah intinya — handler yang tidak menyertakannya tidak dapat dialihkan ke bearer, dan handler yang tidak memanggil `issueTokens` tidak dapat dialihkan ke cookie.

`issueTokens` bersifat idempoten: pemanggilan terakhir dalam satu permintaan yang akan berlaku.

## Penghapusan {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Mode cookie mengeluarkan `Max-Age=0` untuk setiap cookie yang terdaftar. Mode bearer tidak melakukan apa pun (no-op) — klien menghapus penyimpanannya sendiri.

## Membaca kembali cookie {#reading-a-cookie-back}

`readRequestCookie(name)` membaca dari **header `Cookie` permintaan saat ini** dan mengembalikan `null` apabila header tersebut, atau cookie yang dimaksud, tidak ada. Ini adalah satu-satunya cara yang didukung bagi kode layanan untuk melihat nilai yang tidak pernah dimasukkan klien ke dalam isi permintaan:

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Urutan fallback tersebut disengaja. Nilai eksplisit pada isi permintaan menjadi prioritas sehingga handler yang sama dapat melayani klien bearer; sementara cookie digunakan untuk klien mode cookie yang isi permintaannya tidak membawa apa pun.

## Bagaimana konteks ditemukan {#how-the-context-is-found}

Kedua helper menggunakan `AsyncLocalStorage` untuk mengakses metadata permintaan saat ini, sehingga metode `@Public` **tidak** harus menerima argumen konteks framework. Transport HTTP membuka frame tersebut di sekitar setiap pemanggilan handler.

Di luar frame semacam itu — misalnya unit test yang memanggil helper secara langsung, atau middleware yang menyimpan konteksnya sendiri — teruskan konteks secara eksplisit:

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Memanggil salah satunya tanpa frame ambient dan tanpa konteks eksplisit akan **melempar error**, dengan menyebutkan dua cara penyelesaiannya. Keduanya tidak diam saja tanpa melakukan apa pun, karena untuk proses keluar hal itu akan berarti sesi yang diyakini pengguna telah ditutup ternyata masih aktif.

## Jenis transport {#the-transports}

`Netron.tokenTransport` secara default menggunakan `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` membaca       | `issue` menulis                      |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | header `Authorization`  | tidak ada — isi respons membawa token |
| `cookie`    | `true`        | header `Cookie`         | `Set-Cookie`, dan menghapus token dari isi respons |
| `composite` | `true` (ketika salah satu anggota menggunakan cookie) | cookie atau bearer per permintaan | memilih **satu** saluran per permintaan melalui `isBrowserRequest(req)`: permintaan browser (`Origin` atau `Sec-Fetch-Site` ada, atau `req === undefined`) hanya mendapatkan `Set-Cookie` cookie dengan isi respons yang dibersihkan; klien non-browser (CLI, mobile, server-to-server) hanya mendapatkan isi respons bearer tanpa cookie |

`usesCookies` bukan sekadar hiasan: **dua middleware bergantung padanya** — `createCsrfMiddleware` (pemeriksaan double-submit CSRF) dan `createOriginMiddleware` (pemeriksaan daftar izin origin). Keduanya melewati pemeriksaan saat nilainya false, dengan alasan bahwa klien bearer tidak melampirkan apa pun secara otomatis sehingga tidak dapat dipaksa bertindak oleh halaman berbahaya. Oleh karena itu, transport yang membawa cookie tanpa mendeklarasikannya akan menonaktifkan kedua perlindungan tersebut secara diam-diam.

`CompositeTokenTransport` ditujukan untuk melayani **browser melalui cookie dan klien non-browser (CLI, mobile, layanan) melalui bearer pada endpoint yang sama** — bukan untuk memigrasikan halaman bearer browser yang sudah ada (permintaan browser selalu mengambil cabang cookie dan tokennya dihapus dari isi respons). Transport ini melaporkan `usesCookies: true` setiap kali ada anggota yang menggunakan cookie sehingga perlindungan CSRF dan origin tetap aktif.

## CSRF terdiri dari dua bagian, dan keduanya opsional {#csrf-is-two-pieces-and-both-are-optional}

Mode cookie tidak mengaktifkan perlindungan CSRF secara otomatis. Dua hal harus dikonfigurasi, dan masing-masing secara default tidak ada:

1. manajer `csrf` pada `CookieTokenTransport`, yang membuat `issue()` mengeluarkan cookie CSRF (dapat dibaca oleh JS klien, tidak seperti cookie autentikasi) pada setiap proses masuk dan penyegaran, serta menghapusnya saat keluar;
2. `createCsrfMiddleware(...)` yang dipasang pada server, yang memberlakukan double-submit pada RPC yang dilindungi.

| `csrf` transport | middleware | hasil |
| --- | --- | --- |
| diatur | terpasang | terlindungi |
| diatur | tidak ada | cookie CSRF yang tidak diperiksa siapa pun |
| tidak ada | terpasang | **setiap permintaan terautentikasi cookie ditolak** — tidak ada cookie yang pernah diterbitkan untuk dikirimkan, sehingga verifikasi selalu gagal |
| tidak ada | tidak ada | **tidak ada perlindungan CSRF**, dan tidak ada peringatan apa pun |

Baris ketiga gagal secara jelas dan langsung, yang merupakan kondisi yang baik. Baris keempat adalah hal yang perlu diwaspadai: penerapan mode cookie tanpa kedua bagian tersebut akan tampak berjalan sempurna hingga seseorang mengarahkan halaman berbahaya ke sana.

Keputusan middleware itu sendiri bersifat fail-closed, dengan dua detail konfigurasi yang harus Anda hubungkan secara eksplisit:

1. **Cocokkan `accessCookieName` di produksi (untuk middleware CSRF maupun Origin):**
   baik `createCsrfMiddleware` maupun `createOriginMiddleware` secara default menetapkan `accessCookieName` ke `'omni_access'`, sedangkan `createOmniCookieTransport()` dan `createOmniCompositeCookieBearer()` memberi prefiks cookie sebagai `'__Host-omni_access'` dalam mode produksi HTTPS khusus host. Jika `accessCookieName` tidak cocok dengan cookie yang benar-benar ditetapkan oleh transport Anda, kedua middleware akan memperlakukan setiap permintaan seolah tanpa cookie — **melewati penegakan CSRF dan Origin secara diam-diam**. Selalu lakukan destrukturisasi `{ transport, csrf, accessCookieName }` dari factory dan teruskan `accessCookieName` yang sama ke kedua middleware:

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

   `createOriginMiddleware` menerima `OriginMiddlewareOptions`: `allowedOrigins: true | string[]`, `exempt?: string[]`, `accessCookieName?: string` (default `'omni_access'`), dan `alwaysEnforce?: boolean`; middleware ini gagal secara tertutup (fail-closed) ketika `Origin` tidak ada pada permintaan browser yang terautentikasi cookie.
2. **Deklarasikan `exempt` secara eksplisit:** `exempt` secara default bernilai `[]` (tidak ada metode yang dikecualikan secara default). Daftarkan metode penerbit cookie yang tidak terautentikasi (seperti masuk, penyegaran, dan keluar) secara eksplisit jika metode tersebut harus menerima permintaan sebelum cookie CSRF tersedia.

Dengan nilai default `alwaysEnforce: false`, permintaan yang tidak memiliki objek `Request` akan menerima kumpulan header kosong (dan karenanya tidak memiliki cookie akses yang cocok), sehingga permintaan tersebut mengambil jalur pintas non-cookie bersama pemanggil bearer dan anonim; atur `alwaysEnforce: true` agar `Request` yang hilang gagal secara tertutup dengan `FORBIDDEN` dan mencatat `auth.csrf_violation` (bersama origin dan tanpa byte token). Ketika cookie akses ada (atau `alwaysEnforce: true`), kegagalan verifikasi akan melempar `FORBIDDEN` dan hanya melewati transport bearer serta metode yang secara eksplisit berada dalam `exempt`.

## Apa yang diasumsikan setiap mode dari klien {#what-each-mode-assumes-of-the-client}

Mode cookie berarti browser menyimpan kredensial yang tidak dapat dibaca oleh JavaScript — tidak ada token di `localStorage` untuk dicuri, dan tidak ada token yang perlu dilampirkan secara manual oleh aplikasi. Sebagai gantinya, permintaan memerlukan perlindungan CSRF karena browser kini melampirkan kredensial secara otomatis.

Mode bearer adalah kebalikannya: klien bertanggung jawab atas penyimpanan dan pengiriman header, dan tidak diperlukan pemeriksaan CSRF karena tidak ada yang dilampirkan secara otomatis.
