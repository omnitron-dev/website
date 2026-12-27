---
sidebar_position: 2
id: "id/getting-started/quickstart"
slug: "/id/docs/getting-started/quickstart"
title: "Panduan Cepat"
description: "Kompilasi layanan Titan, kaitkan transport HTTP, dan panggil dari klien bertipe."
locale: "id"
canonicalId: "getting-started/quickstart"
canonicalSha256: "174707079b24c189"
---

# Layanan pertama Anda {#your-first-service}

Jalankan dua proses Node di laptop Anda. Satu proses mendengarkan pada `127.0.0.1:3000`.
Proses lainnya memanggil `signals.read()` dan seharusnya mencetak `{ status: 'online' }`.

Anda memerlukan **Node.js 22+**, npm, dan dua terminal. [Registri mengizinkan pembacaan publik](./package-registry.md#access).
Contoh ini berjalan tanpa basis data, Docker, maupun supervisor.

## Di balik pemanggilan {#inside-the-call}

Klien mengirim permintaan `POST` ke `/netron/invoke`. Kedua pemanggilan di bawah ini mencapai
server yang sama. Ganti versi untuk membandingkan balasan yang tercatat dari SDK
0.4.41. Halaman ini tidak mengirim permintaan apa pun ke mesin Anda.

<RequestTrace hydrate="visible" locale="id" />

Dengan `signals@1.0.0`, server mengembalikan HTTP 200 dan klien menghasilkan
`{ status: 'online' }`. Jika Anda meminta `signals@2.0.0`, server
mengembalikan HTTP 404. Nama metode valid pada kedua pemanggilan. Versi layanan
menentukan apakah permintaan mencapai metode tersebut.

## 1. Buat proyek {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.41 @omnitron-dev/netron-browser@0.4.41
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Simpan `package-lock.json` bersama URL registri proyek. Untuk workspace yang sudah ada,
periksa [perutean cakupan](./package-registry.md#project). Buat `tsconfig.json` di direktori root proyek.

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

Kompilator yang disematkan menyediakan `tsc6` dan menghasilkan metadata dekorator yang digunakan Titan.
Penghapusan tipe TypeScript bawaan Node tidak mengompilasi dekorator tersebut.

## 2. Deklarasikan layanan {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service` memberi layanan identitas jaringan. `@Public()` mengekspos
metode kepada pemanggil RPC. Contoh ini tidak memiliki autentikasi dan tidak menerima
argumen apa pun; contoh ini ditujukan untuk dijalankan di mesin lokal Anda.

## 3. Daftarkan modul dan transport {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

Daftarkan transport **sebelum** `app.start()`. Pendaftaran menyimpan konfigurasi
server; proses startup membuka listener dan mengekspos instans layanan.
Aplikasi memasang handler graceful shutdown secara default.

Kompilasi dan jalankan:

```bash
npm exec -- tsc6
node dist/main.js
```

Biarkan terminal ini tetap berjalan. Pesan kesiapan muncul setelah startup
selesai. Hentikan proses dengan Ctrl+C jika sudah selesai.

## 4. Lakukan pemanggilan bertipe {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

Di terminal kedua, dari direktori proyek yang sama:

```bash
npm exec -- tsc6
node dist/client.js
```

Output yang diharapkan:

```text
{ status: 'online' }
```

Klien hanya mengimpor **tipe** layanan. Implementasi backend tetap berada di server.

Untuk mereproduksi galat 404, ubah hanya string klien menjadi `signals@2.0.0`,
kompilasi ulang, lalu jalankan klien. Server seharusnya tetap aktif. Kembalikan ke
versi semula dan jalankan ulang klien untuk memverifikasi pemulihan. Hentikan server
di terminal pertama dengan Ctrl+C.

## Jika terjadi kegagalan {#if-it-fails}

| Gejala | Pemeriksaan |
| --- | --- |
| Akses paket ditolak | [Periksa URL registri dan aturan cakupan](./package-registry.md#troubleshooting) sebelum mencoba lagi. |
| `EADDRINUSE` | Proses lain menggunakan port 3000. Pilih port yang tersedia di kedua file. |
| Koneksi ditolak | Jalankan server terlebih dahulu dan pastikan pesan kesiapannya muncul. |
| Layanan tidak ditemukan | Cocokkan `signals@1.0.0` secara persis dan daftarkan kelas sebagai provider. |
| Galat kompilasi dekorator | Gunakan konfigurasi di atas dan kompilasi dengan `tsc6`. |
| `Netron is unavailable` | Biarkan modul inti Titan tetap aktif untuk contoh ini. |

## Kembangkan layanan {#extend-the-service}

Tambahkan [validasi](../titan/validation/overview.md) sebelum menerima input yang tidak terpercaya
dan [autentikasi](../titan/netron/authentication.md) sebelum mengekspos
metode yang dilindungi. Tipe saja tidak menegakkan kedua batasan tersebut.

Lanjutkan ke [siklus hidup aplikasi](../titan/application/index.md),
[referensi transport](../titan/netron/transports.md), atau
[binding React](../frontend/netron/react.md).
