---
sidebar_position: 7
id: "id/tutorial/deploy"
slug: "/id/docs/tutorial/deploy"
title: "6. Deployment"
description: "Kemas API dan portal tutorial, terapkan migrasi database, serta sajikan keduanya melalui satu origin HTTPS."
locale: "id"
canonicalId: "tutorial/deploy"
canonicalSha256: "9d844eb4fd638a6d"
---

# Langkah 6 — Deployment {#step-6-deploy}

Jalankan API dan portal pada satu host. Caddy melakukan terminasi TLS dan merutekan permintaan di bawah `/api` ke Netron. Nginx menyajikan aplikasi React statis. PostgreSQL menyimpan data aplikasi dan riwayat migrasi dalam named volume.

## Bangun API {#build-the-api}

Pertahankan manajer paket dari [langkah 1](./01-scaffold.md#create-the-monorepo). Atur `injectWorkspacePackages: true` di `pnpm-workspace.yaml`. Instal CLI migrasi sebagai dependensi runtime API agar ikut tersertakan ke dalam direktori deployment.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.45
pnpm install
```

Commit lockfile yang telah diperbarui. Di `.dockerignore`, kecualikan `.git`, `**/node_modules`, `**/dist`, `.env`, dan `**/.env*`.

`apps/api/Dockerfile` mengemas aplikasi beserta dependensi produksinya.

```dockerfile
FROM node:22-alpine AS build
WORKDIR /workspace
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY apps apps
COPY packages packages
RUN pnpm install --frozen-lockfile
RUN pnpm --filter api build && pnpm --filter api deploy --prod /out

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache tini
COPY --from=build --chown=node:node /out/ ./
USER node
ENV NODE_ENV=production
EXPOSE 3001
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
```

Buat `apps/api/omnitron.migrations.js` di sebelah `migrations/`. Atur `"files": ["dist", "migrations", "omnitron.migrations.js"]` di `apps/api/package.json` agar `pnpm deploy` menyertakan server yang telah dikompilasi, SQL, dan konfigurasi runner. Setiap file SQL memiliki nama dan checksum yang stabil. Runner mencatat penyelesaiannya di dalam database aplikasi.

```javascript
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { createPostgresMigrationDatabase, defineMigrationConfig, defineSqlMigration } from '@omnitron-dev/omnitron/migration';

const migrations = await Promise.all(['001_users', '002_auth'].map(async name =>
  defineSqlMigration(name, await readFile(new URL(`./migrations/${name}.sql`, import.meta.url), 'utf8'))));

export default defineMigrationConfig({
  name: 'platform',
  migrations,
  async connect() {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

Gunakan volume aplikasi baru untuk deployment ini. Untuk database yang sudah ada, rekonsiliasikan riwayat migrasi yang tercatat sebelum mengadopsi runner. [Adopsi database yang sudah ada](../omnitron/migrations.md#adopt-an-existing-application)

## Bangun Aplikasi Web {#build-the-webapp}

`apps/web/Dockerfile`:

```dockerfile
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.json ./
COPY apps     apps
COPY packages packages
RUN pnpm install --frozen-lockfile

ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm -F web build

FROM nginx:alpine
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

`apps/web/nginx.conf`:

```nginx
server {
  listen 80 default_server;
  root /usr/share/nginx/html;
  index index.html;

  # SPA fallback
  location / {
    try_files $uri $uri/ /index.html;
  }

  # Static-asset caching
  location /assets/ {
    try_files $uri =404;
    expires 1y;
    add_header Cache-Control "public, immutable";
  }
}
```

## docker-compose.yml {#docker-composeyml}

```yaml
services:
  api:
    build:
      context:    .
      dockerfile: apps/api/Dockerfile
    restart: unless-stopped
    environment:
      NODE_ENV:     production
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
      API_HOST:     0.0.0.0
      JWT_SECRET:   ${JWT_SECRET}
      API_LOG_LEVEL: info
    depends_on:
      postgres: { condition: service_healthy }
      migrate:  { condition: service_completed_successfully }
    healthcheck:
      test:     ['CMD', 'wget', '-qO-', 'http://localhost:3001/health']
      interval: 30s
      timeout:  10s
      retries:  3

  migrate:
    build:
      context:    .
      dockerfile: apps/api/Dockerfile
    command: ['node_modules/.bin/omnitron', 'migrate', 'up', '--config', 'omnitron.migrations.js']
    environment:
      DATABASE_URL: postgres://platform:${DB_PASS}@postgres:5432/platform
    depends_on:
      postgres: { condition: service_healthy }
    restart: 'no'

  web:
    build:
      context:    .
      dockerfile: apps/web/Dockerfile
      args:
        VITE_API_URL: https://${APP_DOMAIN}/api
    restart: unless-stopped

  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER:     platform
      POSTGRES_PASSWORD: ${DB_PASS}
      POSTGRES_DB:       platform
    volumes:
      - pg-data:/var/lib/postgresql/data
    healthcheck:
      test:     ['CMD', 'pg_isready', '-U', 'platform']
      interval: 10s
      timeout:  5s
      retries:  5

  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    environment:
      APP_DOMAIN: ${APP_DOMAIN:?set APP_DOMAIN}
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy-data:/data
      - caddy-config:/config
    depends_on:
      - api
      - web

volumes:
  pg-data:
  caddy-data:
  caddy-config:
```

## Caddyfile (TLS disediakan otomatis) {#caddyfile-tls-auto-provisioned}

```caddyfile
{$APP_DOMAIN} {
  encode gzip
  handle_path /api/* {
    reverse_proxy api:3001
  }
  handle {
    reverse_proxy web:80
  }
}
```

## .env (diabaikan oleh git) {#env-gitignored}

Atur `APP_DOMAIN`, `DB_PASS`, dan `JWT_SECRET` pada host deployment. Hasilkan setiap secret secara terpisah dengan `openssl rand -hex 32`. File `.env` Compose menyimpan nilai literal. Lindungi file tersebut dengan mode `0600` dan pertahankan nilai yang sama saat memulai ulang stack.

## Proses Deploy {#deploy-script}

Dari revisi aplikasi yang sudah di-checkout pada host target, validasi file Compose, bangun, dan jalankan layanan-layanan tersebut. Tugas migrasinya harus berhasil sebelum API dimulai.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Untuk rilis yang dikelola secara terpusat pada node yang terdaftar, Omnitron dapat membangun aplikasi yang di-pin, mentransfer artefak yang terverifikasi, dan mencatat tanda terima startup. [Deploy rilis yang memenuhi syarat](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Arahkan domain pada `APP_DOMAIN` ke host ini dan izinkan koneksi masuk pada port 80 dan 443. Caddy memperoleh dan memperbarui sertifikat menggunakan volume data yang dipertahankan.

## Verifikasi {#verify}

Ganti nama host contoh dengan domain yang Anda konfigurasi. Periksa kesiapan HTTP, masuk melalui portal, ambil daftar pengguna, lalu keluar. Gunakan akun pengujian khusus untuk panduan ini.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

Pemeriksaan sesi dari [langkah 3](./03-auth.md#verify) menguji endpoint Netron yang sama di bawah path publik `/api`.

## Pembaruan {#updates}

Tinjau checksum migrasi baru dan uji kandidat pada salinan sementara. Pertahankan revisi aplikasi yang saat ini terpasang. Terapkan kandidat dengan nama proyek Compose, secret, dan named volume yang sama, lalu ulangi pemeriksaan kesehatan dan sesi. Kontainer API tunggal akan memutus permintaan secara singkat saat Compose menggantinya. Ketika penulisan baru tidak kompatibel dengan aplikasi sebelumnya, gunakan koreksi maju atau build pemulihan yang kompatibel.

## Pencadangan {#backups}

Ambil dump PostgreSQL berformat kustom sebelum melakukan perubahan skema. Gunakan tujuan privat pada penyimpanan yang terpisah dari volume aplikasi. Pulihkan ke database terpisah dan jalankan pemeriksaan aplikasi di sana.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Pemantauan {#monitoring}

- **Kesiapan.** Pantau endpoint publik `/api/health` dan pemeriksaan kesehatan kontainer API.
- **Log.** Periksa peristiwa startup dan aplikasi terbaru dengan `docker compose logs --tail 100 api migrate`.
- **Metrik.** Titan Metrics mencatat pengukuran aplikasi. Untuk mengekspos format teksnya ke scraper, daftarkan dan otorisasi rute HTTP yang memanggil `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## Apa yang telah Anda deploy {#what-youve-shipped}

Portal memanggil Netron melalui satu origin HTTPS. API membaca PostgreSQL, memvalidasi sesi, dan menerapkan persyaratan peran. Migrasi database beserta riwayatnya tetap terjaga meskipun kontainer aplikasi diganti.

## Langkah selanjutnya {#where-to-go-from-here}

- [Jalankan proses aplikasi di bawah pengawasan](../omnitron/overview.md)
- [Periksa proyek di Console](../omnitron/console.md)
- [Operasikan armada node](../omnitron/cluster.md)
- [Periksa kesiapan produksi](../deployment/production-readiness.md)

## Commit {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Selamat {#congratulations}

Anda telah menguji API yang sama dari sebuah layanan, browser, dan portal yang telah di-deploy. [Referensi](../intro.md) menautkan ke kontrak di balik setiap langkah.
