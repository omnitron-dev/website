---
sidebar_position: 7
id: "tr/tutorial/deploy"
slug: "/tr/docs/tutorial/deploy"
title: "6. Dağıtım"
description: "Öğretici API'yi ve portalı paketleyin, veritabanı geçişlerini uygulayın ve her ikisini de tek bir HTTPS kaynağı üzerinden sunun."
locale: "tr"
canonicalId: "tutorial/deploy"
canonicalSha256: "8b539b34c03cfc73"
---

# Adım 6 — Dağıtım {#step-6-deploy}

API'yi ve portalı tek bir ana makinede çalıştırın. Caddy, TLS'i sonlandırır ve `/api` altındaki istekleri Netron'a yönlendirir. Nginx statik React uygulamasını sunar. PostgreSQL, uygulama verilerini ve geçiş geçmişini adlandırılmış bir birimde saklar.

## API'yi Derleyin {#build-the-api}

[1. adımdaki](./01-scaffold.md#create-the-monorepo) paket yöneticisini koruyun.
`pnpm-workspace.yaml` dosyasında `injectWorkspacePackages: true` ayarını yapın. Dağıtım dizinine ulaşabilmesi için geçiş CLI'ını API'nin çalışma zamanı bağımlılığı olarak kurun.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.39
pnpm install
```

Güncellenmiş kilit dosyasını (lockfile) commit'leyin. `.dockerignore` dosyasında `.git`,
`**/node_modules`, `**/dist`, `.env` ve `**/.env*` yollarını hariç tutun.

`apps/api/Dockerfile`, uygulamayı üretim bağımlılıklarıyla birlikte paketler.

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

`migrations/` dizininin yanına `apps/api/omnitron.migrations.js` dosyasını oluşturun. `pnpm deploy` komutunun derlenmiş sunucuyu, SQL dosyalarını ve çalıştırıcı yapılandırmasını dahil etmesi için `apps/api/package.json` içinde `"files": ["dist", "migrations", "omnitron.migrations.js"]` ayarını yapın. Her SQL dosyasının sabit bir adı ve sağlama toplamı (checksum) vardır. Çalıştırıcı, işlemin tamamlandığını uygulama veritabanına kaydeder.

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

Bu dağıtım için yeni bir uygulama birimi kullanın. Mevcut bir veritabanı için çalıştırıcıyı benimsemeden önce kayıtlı geçiş geçmişini uzlaştırın. [Mevcut bir veritabanını uyarlayın](../omnitron/migrations.md#adopt-an-existing-application)

## Web Uygulamasını Derleyin {#build-the-webapp}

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

## Caddyfile (Otomatik TLS sağlama) {#caddyfile-tls-auto-provisioned}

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

## .env (git tarafından yoksayılan) {#env-gitignored}

Dağıtım ana makinesinde `APP_DOMAIN`, `DB_PASS` ve `JWT_SECRET` değişkenlerini ayarlayın. Her bir gizli anahtarı `openssl rand -hex 32` komutuyla ayrı ayrı oluşturun. Bir Compose `.env` dosyası sabit (literal) değerler içerir. Dosyayı `0600` izin moduyla koruyun ve yığını yeniden başlatırken aynı değerleri muhafaza edin.

## Dağıtım {#deploy-script}

Hedef ana makinede checkout edilmiş uygulama revizyonundan Compose dosyasını doğrulayın, servisleri derleyin ve başlatın. API başlamadan önce geçiş görevi başarıyla tamamlanmalıdır.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Kayıtlı düğümlerde merkezi olarak yönetilen sürümler için Omnitron, sabitlenmiş bir uygulama derleyebilir, doğrulanmış yapıtları aktarabilir ve başlangıç makbuzlarını kaydedebilir. [Nitelikli bir sürüm dağıtın](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

`APP_DOMAIN` içindeki alan adını bu ana makineye yönlendirin ve 80 ile 443 numaralı bağlantı noktalarında gelen bağlantılara izin verin. Caddy, korunan veri birimini kullanarak sertifikayı alır ve yeniler.

## Doğrulama {#verify}

Örnek ana bilgisayar adını yapılandırdığınız alan adıyla değiştirin. HTTP hazırlık durumunu kontrol edin, portal üzerinden oturum açın, kullanıcı listesini getirin ve oturumu kapatın. Bu adım adım kılavuz için özel bir test hesabı kullanın.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

[3. adımdaki](./03-auth.md#verify) oturum kontrolleri, herkese açık `/api` yolu altındaki aynı Netron uç noktalarını sınar.

## Güncellemeler {#updates}

Yeni geçiş sağlama toplamlarını (checksum) gözden geçirin ve adayı tek kullanımlık bir kopya üzerinde test edin. Halihazırda dağıtılmış olan uygulama revizyonunu saklayın. Adayı aynı Compose proje adı, gizli anahtarlar ve adlandırılmış birimlerle uygulayın, ardından sağlık ve oturum kontrollerini tekrarlayın. Compose tek bir API konteynerini değiştirirken istekler kısa süreliğine kesintiye uğrar. Yeni yazma işlemleri önceki uygulamayla uyumsuz olduğunda ileriye dönük bir düzeltme veya uyumlu bir kurtarma derlemesi kullanın.

## Yedeklemeler {#backups}

Şema değişikliklerinden önce PostgreSQL özel biçimli (custom-format) bir döküm (dump) alın. Uygulama biriminden bağımsız bir depolama alanında özel bir hedef kullanın. Dökümü ayrı bir veritabanına geri yükleyin ve uygulama kontrollerini orada çalıştırın.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## İzleme {#monitoring}

- **Hazırlık durumu.** Herkese açık `/api/health` uç noktasını ve API konteynerinin sağlık kontrolünü izleyin.
- **Günlükler.** Son başlangıç ve uygulama olaylarını `docker compose logs --tail 100 api migrate` komutuyla inceleyin.
- **Metrikler.** Titan Metrics uygulama ölçümlerini kaydeder. Metin biçimini bir toplayıcıya (scraper) sunmak için `getPrometheusText()` işlevini çağıran bir HTTP rotası kaydedin ve yetkilendirin. [Titan Metrics](../titan/modules/metrics.mdx)

## Neleri Dağıttınız {#what-youve-shipped}

Portal, tek bir HTTPS kaynağı üzerinden Netron'u çağırır. API, PostgreSQL'i okur, oturumu doğrular ve rol gereksinimlerini uygular. Veritabanı geçişleri ve geçmişleri, uygulama konteynerleri değiştirildiğinde de korunur.

## Sonraki Adımlar {#where-to-go-from-here}

- [Uygulama süreçlerini gözetim altında çalıştırın](../omnitron/overview.md)
- [Bir projeyi Console'da inceleyin](../omnitron/console.md)
- [Düğüm filosunu yönetin](../omnitron/cluster.md)
- [Üretime hazırlık durumunu kontrol edin](../deployment/production-readiness.md)

## Commit {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Tebrikler {#congratulations}

Aynı API'yi bir servisten, bir tarayıcıdan ve dağıtılmış bir portaldan çalıştırmış oldunuz. [Referans](../intro.md) sayfası her adımın arkasındaki sözleşmelere bağlantı verir.
