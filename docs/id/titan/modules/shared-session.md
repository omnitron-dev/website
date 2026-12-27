---
id: "id/titan/modules/shared-session"
slug: "/id/docs/titan/modules/shared-session"
title: "Autentikasi sesi bersama"
description: "Otoritas sesi langsung, pencabutan, dan pemberian hak akses yang konsisten di seluruh backend."
locale: "id"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Autentikasi sesi bersama {#shared-session-authentication}

`createSharedSessionAuthManager` memverifikasi JWT melalui `IJWTService` dan mengikat
kredensial manusia ke sesi langsung (live session). Aplikasi memiliki proses masuk (sign-in), persistensi,
kosakata peran, dan pembuatan sesi. Titan memiliki validasi klaim dan penegakan
transport. [Access](../../auth/access-policy.md) menyediakan aturan kebijakan murni.

## Otoritas kanonis {#canonical-authority}

Gunakan mode ini saat permintaan berikutnya harus mencerminkan perubahan yang telah di-commit pada sesi,
akun, atau izin peran. Kembalikan sesi dan hak akses dari satu snapshot yang
konsisten; jangan merekonstruksi otoritas dari array izin JWT yang di-cache.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` mengembalikan `undefined` untuk prinsipal yang tidak ada atau
telah dicabut, atau sebuah rekaman dengan `userId`, `expiresAt`, `isRevoked`, `roles`,
dan `permissions`. Rekaman tersebut dapat menyertakan `activeRefreshTokenId`. Penangguhan akun,
bukti MFA, dan kondisi peran termasuk dalam pencarian (lookup) milik aplikasi ini.
Preset memvalidasi respons dan menolak ketidaksesuaian antara subjek dan pemilik.
Peran dan izin saat ini menggantikan klaim JWT yang sesuai.

Kegagalan basis data atau RPC mengembalikan 503; kegagalan tersebut tidak pernah menjadi permintaan yang terautentikasi
atau pernyataan palsu bahwa pengguna telah keluar. Sesi yang hilang, kedaluwarsa, atau dicabut
ditolak sebagai 401. Jauhkan token dan materi penandatanganan dari log.

## Backend yang bekerja sama {#cooperating-backends}

`SessionAuthorityService` dari
`@omnitron-dev/titan-auth/preset/session-authority` mengadaptasi pencarian ke Netron:

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` memerlukan **kedua**
`service_role` dan `sessions.resolve`. Layanan ini mengembalikan snapshot otoritas minimal,
tanpa kredensial pembawa (bearer credentials). Konsumen menyediakan callback `sessionAuthority`
yang memanggil layanan ini melalui klien Netron terautentikasinya. Konfigurasikan
batas waktu yang terikat (bounded deadlines) dan buang klien tersebut bersama aplikasi. Jangan melakukan fallback
ke hak akses kedaluwarsa saat pemilik tidak tersedia.

Deploy endpoint pemilik sebelum konsumen. Untuk ketersediaan tinggi, sediakan
instans pemilik yang redundan dan kebijakan failover basis data yang sesuai.
Pencarian bersifat baca-saja (read-only); percobaan ulang harus tetap dibatasi. Kontrak ini menghindari
salinan kedua skema akun atau mesin izin di setiap backend.

## Mode kompatibilitas registri {#registry-compatibility-mode}

Sebagai alternatif, sediakan `sessionRedis`, dengan `get(key)` dan `sessionLookup(sessionId)`
opsional untuk cache miss atau gangguan registri. Pencarian mengembalikan
`userId`, `expiresAt`, `isRevoked`, dan secara opsional `activeRefreshTokenId`.
Hit registri yang sehat tidak berkonsultasi dengan fallback.

Preset **tidak pernah menulis ke Redis**. Penulisan cache tanpa syarat setelah pencarian
dapat membangkitkan kembali sesi yang dicabut secara bersamaan. Pulihkan entri hanya melalui
adapter yang diserialisasikan dengan pencabutan. Mode registri hanya seaktual
protokol pembaruan tersebut; gunakan mode kanonis untuk penegakan status ter-commit secara langsung.

## Kredensial dan masa berlaku {#credentials-and-expiry}

Token manusia memerlukan klaim string `sub` dan `sid` yang dibatasi serta bilangan bulat `exp`
yang terbatas dan belum kedaluwarsa. Sesi manusia yang mengklaim `service_role` ditolak.
Token layanan menghilangkan `sid` dan harus diterbitkan melalui alur kredensial layanan
yang dikendalikan secara terpisah. Pewarisan peran tidak dapat mempromosikan manusia ke tingkat tersebut.

Netron memvalidasi ulang peer persisten yang didukung token sebelum pemanggilan, akses properti,
dan tugas inti. Konteks yang diperiksa terikat pada pemanggilan, termasuk
getter dan setter properti. Masa berlaku token membatasi entri cache autentikasi.
Pemanggilan yang sudah diterima mempertahankan snapshot-nya; penulisan sensitif juga harus
menegakkan kepemilikan dan otoritas saat ini di bawah kunci transaksinya.

| Opsi | Arti |
| --- | --- |
| `expectedIssuer` | Default ke `omnitron`; `null` secara eksplisit menonaktifkan pemeriksaan penerbit |
| `sessionAuthority` | Sesi dan hak akses langsung pada setiap validasi; melewati mode registri |
| `sessionKeyPrefix` | Namespace registri; default ke `omni:session:` |
| `cacheTtl` | Tidak digunakan lagi (deprecated); preset ini tidak pernah men-cache hasil autentikasi |
| `cnfHmacSecret` | Memeriksa konfirmasi token akses terhadap ID refresh-token aktif |
| `roleExpander` | Hierarki peran aplikasi opsional |

Verifikasi tanda tangan dapat di-cache oleh `IJWTService`; otoritas langsung adalah
keputusan terpisah. Saat `cnf.fp` ada dalam mode kanonis dengan rahasia yang dikonfigurasi,
ID refresh-token aktif yang hilang atau berubah akan menolak kredensial.
Nilai registri lama tanpa ID refresh-token tidak dapat memberikan jaminan tersebut.
Penerbit dan verifikator harus menyepakati rahasia pengikatan dan protokol rotasi.

## Kondisi sesi {#session-conditions}

`evaluateSessionPolicy` dari `@omnitron-dev/access/session-policy` menyediakan
evaluator murni untuk `requireMfa`, `maxSessionDuration` absolut dalam menit, dan
`timeWindows` dengan zona waktu IANA. Sediakan waktu pembuatan sesi asli dan
bukti tersimpan bahwa MFA telah selesai. Pendaftaran saja tidak cukup. Evaluasi pada
setiap permintaan terproteksi dan pembaruan; memperbarui token tidak boleh mengatur ulang usia sesi.
Kondisi yang tidak dikenal atau cacat gagal tertutup (fail closed).

Lihat [konfigurasi JWT](./auth.mdx), [autentikasi RPC](../netron/authentication.md),
dan [penerbitan token](../../auth/token-issuance.md) untuk siklus hidup di sekitarnya.
