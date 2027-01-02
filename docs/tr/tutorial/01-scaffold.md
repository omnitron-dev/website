---
sidebar_position: 2
id: "tr/tutorial/scaffold"
slug: "/tr/docs/tutorial/scaffold"
title: "1. İskelet Oluşturma"
description: "Boş klasör → çalışan monorepo → \"merhaba dünya\" Titan uygulaması."
locale: "tr"
canonicalId: "tutorial/scaffold"
canonicalSha256: "5595f5c3a6c04b26"
---

# Adım 1 — İskelet Oluşturma {#step-1-scaffold}

Başlamadan önce [paket erişimini kontrol edin](../getting-started/package-registry.md#access). Aşağıda oluşturacağınız çalışma alanı dosyasına [kayıt defteri eşlemesini](../getting-started/package-registry.md#pnpm) ekleyin.

Bu adımın sonunda: boş bir klasör, merhaba diyen bir Titan uygulamasına sahip bir pnpm çalışma alanına dönüşür.

## Monorepo oluşturun {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

pnpm çalışma alanını başlatın:

```bash
pnpm init
```

Oluşturulan `package.json` dosyasını düzenleyin:

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.31.0",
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

(`>=22.18.0`, Titan `>=22`, `netron-react` / `@omnitron-dev/testing` `>=22.12.0` ve `@omnitron-dev/omnitron` `>=22.14.0` genelindeki minimum Node.js motor gereksinimlerini karşılar; bkz. [Kurulum ön koşulları](../getting-started/installation.md#prerequisites).)

`pnpm-workspace.yaml` dosyasını oluşturun:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Kök dizinde bir `tsconfig.json` oluşturun:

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

Dekoratör bayrakları Titan için zorunludur.

## İlk uygulamayı oluşturun {#create-the-first-app}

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
    "@omnitron-dev/titan": "0.4.47"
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

## İlk Titan uygulaması {#the-first-titan-app}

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

Kurun + çalıştırın:

```bash
cd ../..
pnpm install
pnpm dev
```

Şunu görmelisiniz:

```
api ready on http://127.0.0.1:3001
```

Geliştirme komutu, Node'u başlatmadan önce dekoratörleri üstverileriyle (metadata) birlikte derler. İkinci bir terminalde, düzenlemeleri yeniden derlemek için `pnpm -F api exec tsc6 --watch` komutunu çalıştırın; üretilen JavaScript değiştiğinde Node yeniden başlar.

## Doğrulayın {#verify}

Başka bir terminalde, çalışma alanı kökünden:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.47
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

Çıktı:

```text
Hello, World!
```

Servis imzası uçtan uca aktarıldı: sunucudaki `hello(name: string): Promise<string>` metodu, `:3001` portuna erişebilen her yerden çağrılabilir.

## Az önce ne oldu {#what-just-happened}

Başlatma dizisinin dört açık sorumluluğu vardır:

| Satırınız | Tetiklediği şey |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | Sınıfı `greetings@1.0.0` ile tanımlanan bir Netron RPC servisi olarak kaydetti |
| `@Public()` | Metodu ağ üzerinden erişilebilir hale getirdi (varsayılan: anonim erişime izinli) |
| `@Module({providers: [...]})` | Sınıfı DI konteynerine kaydetti |
| `Application.create` → aktarımları kaydet → `app.start()` | Modül grafiğini oluşturur, ardından yaşam döngüsü kancalarını başlatır ve kayıtlı dinleyiciyi açar |

Bu kurulum şunları sağlar:
- Açık bir servis kimliğine sahip RPC
- [Kaydedilen çağrılardaki](../getting-started/quickstart.md#inside-the-call) gibi JSON yüklerine sahip HTTP istekleri
- ✓ DI konteyneri
- ✓ Yaşam döngüsü yönetimi
- ✓ Zarif kapanma (graceful shutdown) bağlantıları

## Değişiklikleri işleyin (Commit) {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Sorun giderme {#troubleshooting}

| Belirti | Çözüm |
| ------- | --- |
| `Cannot use import statement outside a module` | `apps/api/package.json` içinde `"type": "module"` olduğundan emin olun |
| `Decorators are not valid here` | `tsconfig.json` içinde `experimentalDecorators` + `emitDecoratorMetadata` ayarlarını kontrol edin |
| `EADDRINUSE :::3001` | 3001 portunda başka bir işlem çalışıyor; sunucu ve istemcide boş bir port seçin |
| `@Service` üzerinde TypeScript hataları | `pnpm install` komutunu tekrar çalıştırın; `@omnitron-dev/titan` paketinin çözümlendiğinden emin olun |
