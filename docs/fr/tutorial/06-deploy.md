---
sidebar_position: 7
id: "fr/tutorial/deploy"
slug: "/fr/docs/tutorial/deploy"
title: "6. Déploiement"
description: "Empaquetez l'API et le portail du tutoriel, appliquez les migrations de base de données et servez les deux depuis une même origine HTTPS."
locale: "fr"
canonicalId: "tutorial/deploy"
canonicalSha256: "bc8f66debbbfd85c"
---

# Étape 6 — Déployer {#step-6-deploy}

Exécutez l'API et le portail sur un même hôte. Caddy assure la terminaison TLS et route les requêtes sous `/api` vers Netron. Nginx sert l'application React statique. PostgreSQL conserve les données applicatives ainsi que l'historique des migrations dans un volume nommé.

## Compiler l'API {#build-the-api}

Conservez le gestionnaire de paquets de [l'étape 1](./01-scaffold.md#create-the-monorepo). Définissez `injectWorkspacePackages: true` dans `pnpm-workspace.yaml`. Installez la CLI de migration en tant que dépendance d'exécution de l'API afin qu'elle soit incluse dans le répertoire de déploiement.

```bash
pnpm --dir apps/api add --save-exact @omnitron-dev/omnitron@0.4.41
pnpm install
```

Effectuez un commit du fichier de verrouillage mis à jour. Dans `.dockerignore`, excluez `.git`, `**/node_modules`, `**/dist`, `.env` et `**/.env*`.

`apps/api/Dockerfile` empaquette l'application avec ses dépendances de production.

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

Créez `apps/api/omnitron.migrations.js` à côté de `migrations/`. Définissez `"files": ["dist", "migrations", "omnitron.migrations.js"]` dans `apps/api/package.json` afin que `pnpm deploy` inclue le serveur compilé, les fichiers SQL et la configuration du moteur de migration. Chaque fichier SQL possède un nom et une somme de contrôle stables. Le moteur enregistre sa réussite dans la base de données applicative.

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

Utilisez un volume applicatif vierge pour ce déploiement. Pour une base de données existante, réconciliez son historique de migrations enregistré avant d'adopter le moteur. [Adopter une base de données existante](../omnitron/migrations.md#adopt-an-existing-application)

## Compiler l'application web {#build-the-webapp}

`apps/web/Dockerfile` :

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

`apps/web/nginx.conf` :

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

## Caddyfile (TLS approvisionné automatiquement) {#caddyfile-tls-auto-provisioned}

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

## .env (ignoré par Git) {#env-gitignored}

Définissez `APP_DOMAIN`, `DB_PASS` et `JWT_SECRET` sur l'hôte de déploiement. Générez chaque secret séparément avec `openssl rand -hex 32`. Un fichier `.env` Compose contient des valeurs littérales. Protégez-le avec les droits `0600` et conservez les mêmes valeurs lors du redémarrage de la pile.

## Déployer {#deploy-script}

À partir de la révision applicative extraite sur l'hôte cible, validez le fichier Compose, compilez et démarrez les services. Sa tâche de migration doit réussir avant le démarrage de l'API.

```bash
docker compose config --quiet
docker compose up -d --build
docker compose ps --all
docker compose logs migrate
```

Pour les versions gérées de manière centralisée sur des nœuds enregistrés, Omnitron peut compiler une application épinglée, transférer des artefacts vérifiés et enregistrer des reçus de démarrage. [Déployer une version qualifiée](../omnitron/releases.md#deploy-a-qualified-release)

## DNS {#dns}

Faites pointer le domaine configuré dans `APP_DOMAIN` vers cet hôte et autorisez les connexions entrantes sur les ports 80 et 443. Caddy obtient et renouvelle le certificat en utilisant son volume de données persistant.

## Vérifier {#verify}

Remplacez le nom d'hôte d'exemple par votre domaine configuré. Vérifiez la disponibilité HTTP, connectez-vous via le portail, récupérez la liste des utilisateurs et déconnectez-vous. Utilisez un compte de test dédié pour ce parcours.

```bash
curl --fail https://app.example.com/api/health
docker compose run --rm migrate node_modules/.bin/omnitron migrate verify --config omnitron.migrations.js
```

Les vérifications de session de [l'étape 3](./03-auth.md#verify) sollicitent les mêmes points de terminaison Netron sous le chemin public `/api`.

## Mises à jour {#updates}

Passez en revue les nouvelles sommes de contrôle des migrations et testez la version candidate sur une copie jetable. Conservez la révision applicative actuellement déployée. Appliquez la version candidate avec le même nom de projet Compose, les mêmes secrets et les mêmes volumes nommés, puis répétez les vérifications de santé et de session. Un conteneur d'API unique interrompt brièvement les requêtes pendant que Compose le remplace. Lorsque de nouvelles écritures sont incompatibles avec l'application précédente, utilisez une correction en avant ou une version de récupération compatible.

## Sauvegardes {#backups}

Réalisez une sauvegarde PostgreSQL au format personnalisé avant toute modification de schéma. Utilisez une destination privée sur un stockage indépendant du volume applicatif. Restaurez-la dans une base de données distincte et exécutez-y les vérifications applicatives.

```bash
umask 077
docker compose exec -T postgres pg_dump -U platform -Fc platform > platform-before-update.dump
docker compose exec -T postgres pg_restore --list < platform-before-update.dump
```

## Supervision {#monitoring}

- **Disponibilité.** Surveillez le point de terminaison public `/api/health` ainsi que le contrôle de santé du conteneur de l'API.
- **Journaux.** Inspectez les événements récents de démarrage et d'application avec `docker compose logs --tail 100 api migrate`.
- **Métriques.** Titan Metrics enregistre les mesures applicatives. Pour exposer son format texte à un collecteur, enregistrez et autorisez une route HTTP qui appelle `getPrometheusText()`. [Titan Metrics](../titan/modules/metrics.mdx)

## Ce que vous avez déployé {#what-youve-shipped}

Le portail appelle Netron via une origine HTTPS unique. L'API lit PostgreSQL, valide la session et applique les exigences de rôle. Les migrations de base de données et leur historique survivent au remplacement des conteneurs applicatifs.

## Pour aller plus loin {#where-to-go-from-here}

- [Exécuter les processus applicatifs sous supervision](../omnitron/overview.md)
- [Inspecter un projet dans Console](../omnitron/console.md)
- [Exploiter une flotte de nœuds](../omnitron/cluster.md)
- [Vérifier la préparation à la production](../deployment/production-readiness.md)

## Enregistrer un commit {#commit}

```bash
git add .
git commit -m "step 6: docker deploy + caddy TLS"
git tag v0.1.0
```

## Félicitations {#congratulations}

Vous avez exercé la même API depuis un service, un navigateur et un portail déployé. La [référence](../intro.md) renvoie vers les contrats qui sous-tendent chaque étape.
