---
sidebar_position: 8
id: "id/titan/recipes/oauth-callback"
slug: "/id/docs/titan/recipes/oauth-callback"
title: "Callback OAuth"
description: "Batasan state OAuth dan sesi yang dikelola aplikasi di sekitar primitif autentikasi Titan."
locale: "id"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# Callback OAuth {#oauth-callback}

Titan menyediakan blok penyusun verifikasi JWT, token sumber daya bertanda tangan, pembatasan laju (rate limiting), dan penyimpanan. Titan tidak mengimplementasikan klien OAuth lengkap atau penyimpanan state OAuth sekali pakai. Halaman ini menjelaskan batasan aplikasi yang diperlukan di sekitar primitif tersebut; mengimpor modul saja tidak membentuk alur login yang berfungsi atau aman dari serangan replay.

## Bentuk alur {#shape}

- Hasilkan state acak dan verifier PKCE; kirimkan hanya challenge dalam permintaan otorisasi.
- Ikatkan state ke browser/sesi yang menginisiasi dan konsumsi secara atomik dengan pemeriksaan kedaluwarsa.
- Tukarkan kode di penyedia yang dikonfigurasi; validasikan token identitas terhadap kunci dan klaim penyedia tersebut.
- Buat sesi lokal melalui otoritas sesi aplikasi dan kebijakan cookie yang dipilih.

`titan-cache` tidak memiliki API compare-and-consume atomik. Pemanggilan `get` dan `delete` secara terpisah dapat mengalami race condition dan tidak mengikat permintaan ke browser. Token sumber daya bertanda tangan memiliki masa kedaluwarsa dan ID unik, tetapi tidak memiliki penyimpanan konsumsi sekali pakai bawaan.

## Arsitektur {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Pengaturan {#setup}

Konfigurasikan pemverifikasi JWT untuk algoritme aktual, URL JWKS, issuer, dan audience milik penyedia. Rahasia sesi lokal simetris bukanlah kunci verifikasi milik penyedia eksternal. Jangan gunakan ulang satu konfigurasi pemverifikasi untuk issuer atau audience yang tidak terkait.

Aplikasi juga menyediakan penyimpanan state otoritatif dengan konsumsi atomik, rute/cookie HTTP, konfigurasi penyedia, penukaran token, dan pembuatan sesi lokal. Simpan state secara persisten di penyimpanan bersama ketika callback dapat mencapai replika lain. Cache LRU dapat mengeluarkan state dan tidak memiliki jaminan konsumsi lintas replika.

Terapkan pembatasan laju ke handler HTTP/RPC yang sebenarnya. Mendaftarkan `TitanRateLimitModule` saja tidak melindungi endpoint yang tidak diinstrumentasi.

## Implementasi {#implementation}

Pembuatan PKCE adalah kode aplikasi yang menggunakan primitif kripto Node:

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

Berikut ini adalah **kontrak milik aplikasi**, bukan ekspor dari Titan:

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Implementasikan dan uji operasi atomik tersebut di basis data atau skrip Redis yang dipilih. Callback menolak hasil yang hilang sebelum penukaran token. Baik `get` yang diikuti `delete` maupun `createSignedToken` tidak mengimplementasikan kontrak ini.

Setelah penukaran, verifikasi token identitas penyedia dan klaim khusus aplikasi sebelum menerbitkan sesi lokal. `JWTService.createSignedToken` menandatangani payload sumber daya (`resourceId`, `resourcePath`, `operation`, opsional `transform`); ini bukan API penerbitan login/sesi umum. Jika aplikasi memilih tautan bootstrap, aplikasi tersebut juga harus menyimpan dan mengonsumsi secara atomik grant sekali pakainya. Masa kedaluwarsa yang singkat saja tidak mencegah penggunaan ulang.

## Catatan pengkabelan lintas modul {#cross-module-wiring-notes}

| Aspek | Batasan |
| --- | --- |
| State dan PKCE | Pembuatan oleh aplikasi, pengikatan browser, kedaluwarsa bersama, dan konsumsi atomik |
| JWT penyedia | `JWTService.verify` dengan kunci/issuer/audience khusus penyedia; perilaku klien OAuth lengkap tetap menjadi kode aplikasi |
| Caching state | TTL cache dan `get`/`delete` tidak menjamin penggunaan tunggal |
| Token sumber daya bertanda tangan | Tanda tangan dan kedaluwarsa, bukan pembuatan sesi atau pencegahan replay |
| Pembatasan laju | Terapkan ke handler start dan callback yang sebenarnya |
| Sesi | Otoritas aplikasi memvalidasi identitas serta membuat/mencabut sesinya |
| Refresh token | Simpan di penyimpanan sisi server aplikasi yang terlindungi |

## Daftar periksa produksi {#production-checklist}

- Uji callback secara bersamaan: hanya satu yang dapat mengonsumsi state yang terikat browser yang sama.
- Tolak state yang kedaluwarsa dan callback dari browser/sesi inisiator yang berbeda.
- Verifikasi token identitas penyedia yang dipilih sebelum membuat sesi lokal.
- Simpan URI pengalihan dan endpoint penyedia di dalam konfigurasi aplikasi tepercaya.
- Verifikasi perutean callback dan penyimpanan state di seluruh replika dan restart.
- Jika menggunakan grant bootstrap, uji konsumsi atomik dan penolakan replay secara terpisah dari verifikasi tanda tangan.

## Lihat juga {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT + URL bertanda tangan
- [`titan-cache`](../modules/cache.mdx) — penyimpanan state
- [`titan-ratelimit`](../modules/ratelimit.mdx) — lindungi kedua endpoint
- [Tumpukan layanan API](./api-service.md) — apa yang berjalan setelah pengguna diautentikasi
