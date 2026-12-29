---
sidebar_position: 2
id: "id/tutorial/scaffold"
slug: "/id/docs/tutorial/scaffold"
title: "1. Kerangka Proyek"
description: "Folder kosong → monorepo yang berfungsi → aplikasi Titan \"hello world\"."
locale: "id"
canonicalId: "tutorial/scaffold"
canonicalSha256: "cbdb379171ae39a4"
---

# Langkah 1 — Kerangka Proyek {#step-1-scaffold}

[Periksa akses paket](../getting-started/package-registry.md#access) sebelum memulai. Sertakan [pemetaan registri](../getting-started/package-registry.md#pnpm) dalam file workspace yang Anda buat di bawah ini.

Pada akhir langkah ini: folder kosong berubah menjadi workspace pnpm dengan satu aplikasi Titan yang menyapa halo.

## Membuat monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Inisialisasi workspace pnpm:

```bash
pnpm init
```

Edit `package.json` yang dihasilkan:

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.16.1",
  "private": true,
  "type":    "module",
  "scripts": {
    "dev":      "pnpm -F api dev",
    "build":    "pnpm -r build",
    "test":     "pnpm -r test"
  },
  "engines": { "node": ">=22.18.0" }
}
```

Buat `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Buat `tsconfig.json` di root:

```json
{
  "compilerOptions": {
    "target":                       "ES2022",
    "module":                       "ESNext",
    "moduleResolution":             "bundler",
    "strict":                       true,
    "esModuleInterop":              true,
    "skipLibCheck":                 true,
    "isolatedModules":              true,
    "experimentalDecorators":       true,
    "emitDecoratorMetadata":        true,
    "useDefineForClassFields":      false,
    "lib":                          ["ES2022"],
    "types":                        ["node"],
    "resolveJsonModule":            true,
    "allowImportingTsExtensions":   false
  }
}
```

Flag decorator wajib digunakan untuk Titan.

## Membuat aplikasi pertama {#create-the-first-app}

```bash
mkdir -p apps/api/src
cd apps/api
```

`apps/api/package.json`:

```json
{
  "name":    "api",
  "private": true,
  "type":    "module",
  "main":    "dist/main.js",
  "scripts": {
    "dev":   "pnpm build && node --watch dist/main.js",
    "build": "tsc6 -p tsconfig.json",
    "start": "node dist/main.js"
  },
  "dependencies": {
    "@omnitron-dev/titan": "0.4.43"
  },
  "devDependencies": {
    "@types/node": "26.6.6",
    "@typescript/typescript6": "6.0.2"
  }
}
```

`apps/api/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir":  "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*.ts"]
}
```

## Aplikasi Titan pertama {#the-first-titan-app}

`apps/api/src/main.ts`:

```typescript
import { Application, Module, Service } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { Public } from '@omnitron-dev/titan/decorators';

// 1. A trivial service.
@Service('greetings@1.0.0')
class GreetingsService {
  @Public()
  async hello(name: string): Promise<string> {
    return `Hello, ${name}!`;
  }
}

// 2. Wire it in a module.
@Module({ providers: [GreetingsService] })
class AppModule {}

// 3. Boot.
const app = await Application.create(AppModule);
if (!app.netron) throw new Error('Netron is unavailable');
app.netron.registerTransport('http', () => new HttpTransport());
app.netron.registerTransportServer('http', {
  name: 'api',
  options: { port: 3001, host: '127.0.0.1' },
});
await app.start();
console.log('api ready on http://127.0.0.1:3001');

// Application installs graceful shutdown handlers by default.
```

Instal + jalankan:

```bash
cd ../..
pnpm install
pnpm dev
```

Anda akan melihat:

```
api ready on http://127.0.0.1:3001
```

Perintah pengembangan mengompilasi decorator beserta metadatanya sebelum menjalankan Node. Di terminal kedua, jalankan `pnpm -F api exec tsc6 --watch` untuk mengompilasi ulang perubahan; Node akan dimulai ulang saat JavaScript yang dihasilkan berubah.

## Verifikasi {#verify}

Di terminal lain, dari root workspace:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.43
node --input-type=module <<'JS'
import { createClient } from '@omnitron-dev/netron-browser';
const client = createClient({ url: 'http://127.0.0.1:3001' });
try {
  await client.connect();
  console.log(await client.invoke('greetings@1.0.0', 'hello', ['World']));
} finally {
  await client.disconnect();
}
JS
```

Keluaran:

```text
Hello, World!
```

Signature layanan mengalir dengan baik: `hello(name: string): Promise<string>` di server dapat dipanggil dari mana saja yang dapat menjangkau `:3001`.

## Apa yang baru saja terjadi {#what-just-happened}

Urutan startup memiliki empat tanggung jawab eksplisit:

| Baris Anda | Apa yang dipicu |
| ---------- | --------------- |
| `@Service('greetings@1.0.0')` | Mendaftarkan kelas sebagai layanan Netron RPC yang diidentifikasi oleh `greetings@1.0.0` |
| `@Public()` | Mengekspos metode melalui jaringan (default: mengizinkan akses anonim) |
| `@Module({providers: [...]})` | Mendaftarkan kelas ke container DI |
| `Application.create` → daftarkan transport → `app.start()` | Membuat graf modul, lalu memulai hook siklus hidup dan membuka listener yang terdaftar |

Pengaturan ini menyediakan:
- RPC dengan identitas layanan yang eksplisit
- Permintaan HTTP dengan payload JSON, seperti pada [panggilan yang direkam](../getting-started/quickstart.md#inside-the-call)
- ✓ Container DI
- ✓ Manajemen siklus hidup
- ✓ Pengaturan graceful shutdown

## Lakukan commit {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Pemecahan masalah {#troubleshooting}

| Gejala | Solusi |
| ------ | ------ |
| `Cannot use import statement outside a module` | Pastikan `"type": "module"` ada di `apps/api/package.json` |
| `Decorators are not valid here` | Periksa `experimentalDecorators` + `emitDecoratorMetadata` di `tsconfig.json` |
| `EADDRINUSE :::3001` | Ada proses lain di 3001; pilih port yang kosong di server dan klien |
| Error TypeScript pada `@Service` | Jalankan `pnpm install` lagi; pastikan `@omnitron-dev/titan` berhasil di-resolve |
