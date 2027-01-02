---
sidebar_position: 4
id: "tr/foundations/titan-vs-omnitron"
slug: "/tr/docs/foundations/titan-vs-omnitron"
title: "Titan ve Omnitron"
description: "Titan tek başına çalışır. Omnitron ise üzerine inşa edilmiş, isteğe bağlı üst düzey bir platformdur."
locale: "tr"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# Titan ve Omnitron {#titan-vs-omnitron}

Bunlar **iki ayrı katmandır**. Çoğu proje **yalnızca Titan'ı**
kullanır — eksiksiz bir backend çatısıdır. **Omnitron ise
isteğe bağlıdır** — birden fazla Titan uygulamasını birlikte
denetleyen, dağıtan ve işleten üst düzey bir platformdur.

Bu sayfa, neyi kurmanız ve neyi atlamanız gerektiğini net
biçimde bilmeniz için sınırı kesin olarak çizer.

## Bir bakışta {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = çalışma zamanı.** Bir backend geliştirin, RPC dışa açın, çalıştırın.

**Omnitron = operatör.** Birden fazla backend'i denetleyin,
operatör arayüzü / CLI / ajan yüzeyi sağlayın.

## Yalnızca Titan (Omnitron olmadan) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` **kendi kendine yeten bir backend çatısıdır**.
Yalnızca Titan ve ihtiyacınız olan modüllerle eksiksiz bir üretim
servisi geliştirebilirsiniz. Daemon yok, ek çalışma zamanı yok,
operatör yükü yok — sadece bir Node süreci.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Şununla çalıştırın:

```bash
node dist/main.js
```

**Her şeye** sahip olursunuz:

| Özellik | Kaynağı |
| ------- | ------- |
| Dekoratör tabanlı DI | çekirdek Titan |
| Tüm 4 aktarım katmanıyla (HTTP/WS/TCP/Unix) **sunucu tarafı Netron RPC** | çekirdek Titan (alt yol dışa aktarımları: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Sunucu tarafı kimlik doğrulama ara katmanı (JWT, RLS bağlamı, hız sınırlama) | çekirdek Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Çoklu backend sunucu tarafı yönlendirme | çekirdek Titan (`titan/netron/multi-backend`) |
| Modül sistemi | çekirdek Titan |
| Yaşam döngüsü kancaları (`onInit` / `onStart` / `onStop` / `onDestroy`) | çekirdek Titan |
| Zarif kapatma (graceful shutdown) | çekirdek Titan |
| Doğrulama | çekirdek Titan + zod |
| Ağ üzerinden tipli hatalar | çekirdek Titan |
| Yapılandırılmış günlükleme | `LoggerModule` (yerleşik) |
| Şema doğrulamalı yapılandırma | `ConfigModule` (yerleşik) |
| JWT kimlik doğrulama + JWKS | `titan-auth` |
| Veritabanı + RLS + migrasyonlar | `titan-database` |
| Çok katmanlı önbellek | `titan-cache` |
| Cron / aralık / zaman aşımları | `titan-scheduler` |
| k8s için sağlık yoklamaları | `titan-health` |
| Dağıtık kilitler | `titan-lock` |
| Hız sınırlama | `titan-ratelimit` |
| İşçi havuzları / süreç yönetimi | `titan-pm` |
| Metrik kaydı, geçmiş ve isteğe bağlı metin dışa aktarımı | `titan-metrics` |
| Bildirim kanalları ve eklenti sözleşmeleri | `titan-notifications` |
| Servis keşfi | `titan-discovery` |
| Süreç içi olay veriyolu | `titan-events` |
| Yönetilen Redis istemcisi | `titan-redis` |
| Yerel ve S3 nesne depolama | `titan-storage` |
| SMTP posta göndericisi ve SQL outbox | `titan-mailer` |
| Belge servisleri ve MCP adaptörü | `titan-lumen` |
| WAL destekli telemetri aktarıcısı | `titan-telemetry-relay` |
| Sekmeler arası tarayıcı kimlik doğrulaması | `netron-browser` + `AuthenticationClient` |
| RPC için React kancaları | `netron-react` |
| Arayüz tasarım sistemi | `prism` |

**Bu eksiksiz bir yığındır.** Herhangi bir süreç denetleyicisi
altında çalıştırın: PM2, systemd, Docker, Kubernetes, Fly,
Railway, Render — Titan yalnızca bir Node sürecidir.

## Omnitron ne ekler {#what-omnitron-adds}

`@omnitron-dev/omnitron`, **dahili olarak Titan'ı kullanan**
(kendisi de bir Titan uygulamasıdır) ve **diğer Titan uygulamalarını
denetleyen** **isteğe bağlı üst düzey bir platformdur**.

Titan'ın halihazırda sunduklarının **üzerine** şunları ekler:

| Yetenek | Ne yapar |
| ------- | -------- |
| **Denetim** | Yerleşik (resident) modda sahip (owner) uygulamaları yönetir, koruyucu (guardian) ise backend'i denetler. [Rol sınırları](../omnitron/architecture.md#component-map) |
| **Çoklu uygulama yaşam döngüsü** | `omnitron up`, bildirimsel sıralamayla (`dependsOn`) bir Titan uygulamaları filosunu başlatır |
| **75+ CLI alt komutu** | Herhangi bir uygulama için `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web konsolu (Omnitron Console)** | React + Vite + Prism arayüzü: panolar, günlükler, metrikler, izler, filo görünümü, Agent Studio, akışlar, dağıtımlar, yedeklemeler — `http://localhost:9800` adresinde |
| **20+ yönetim RPC servisi** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Bildirimsel altyapı** | Uygulama başına `omnitronConfig`, Postgres/Redis/S3/özel-daemon'ları bildirir; mutabık (reconciler) bunları Docker (dev) veya bare-metal kancaları (prod) üzerinden sağlar |
| **Proje + Yığın modeli** | Çok sayıda proje × çok sayıda ortam (dev/staging/prod) yan yana denetlenir |
| **Küme modu** | PostgreSQL kiralama (lease) tabanlı lider seçimi (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + durum çoğaltması ile çoklu düğüm |
| **Filo** | Uzak daemon envanteri + düğümler arası işlemler |
| **Geliştirmede anlık yeniden yükleme** | Dosya izleyici kaydetme sırasında uygulamaları yeniden derler + yeniden başlatır |
| **Uygulama başına günlük toplama** | Döndürme, saklama süresi, yapılandırılmış sorgu — `omnitron logs api -f -g error -l warn` |
| **Kalıcı durum** | Seçili bir sürüm ve yönetimsel durdurmalar daemon yeniden başlatmasını atlatır. [Yığın yönetimi](../omnitron/cli.md#stack-management) |
| **Şifreli gizli bilgi deposu** | Bekleme anında şifreleme ile `omnitron secret set/get/list/delete` |
| **Yedekleme servisi** | Yönetilen veritabanları için `omnitron backup create/restore` |
| **Dağıtım iş akışları** | Kayıtlı bir yığın için [bir sürümü önizleyin ve doğrulayın](../deployment/index.md#preview-the-change) |
| **CI/CD boru hatları** | Birinci sınıf boru hattı tanımı + yürütmesi |
| **Kubernetes entegrasyonu** | Aynı CLI üzerinden `omnitron k8s pods/deploy scale` |
| **Düğüm envanteri + sağlık izleyicisi** | SSH tabanlı sağlık kontrolleri, 90 günlük çalışma süresi çubukları |
| **Yapay zeka ajanları için MCP sunucusu** | `omnitron kb mcp` ajanlara 62 tipli araç (51 daemon aracı + 11 KB aracı) sunar |
| **Bilgi tabanı** | Kod tabanında hibrit tam metin + anlamsal arama |
| **API ağ geçidi** | Lua bakım moduna sahip isteğe bağlı OpenResty ağ geçidi |
| **Tor gizli servisleri** | Operatör yüzeyleri için isteğe bağlı `.onion` erişimi |

Bu "eklentili Titan" değildir — tesadüfen çalışma zamanı alt
katmanı olarak Titan'ı *kullanan* ayrı bir platformdur.

## Omnitron'a ne zaman ihtiyacınız olur {#when-you-need-omnitron}

Aşağıdakilerden **herhangi biri** geçerliyse Omnitron'a başvurun:

- Birlikte başlatılacak, durdurulacak ve incelenecek **≥ 2 Titan uygulaması**.
- **Çoklu ortam** — konteyner orkestrasyonu olmadan aynı ana
  makinede dev / staging / prod yığınları.
- **Çoklu düğüm filosu** — makineler genelindeki uygulamaları tek
  bir operatör yüzeyinden koordine etmek.
- **Web konsolu** — yalnızca CLI değil, operasyonlar için bir arayüz istiyorsanız.
- **Bildirimsel altyapı** — `omnitronConfig: { database: true,
  redis: true, s3: true }` yazıp altyapı sağlamayı unutmak.
- **Yapay zeka ajanı entegrasyonu** — ajanların platformu
  yönetmesi için `omnitron kb mcp`.
- **Operatör düzeyinde RBAC** — uygulamanızın kullanıcı kimlik
  doğrulamasının üzerinde üç rol (viewer / operator / admin).

## Ne zaman ihtiyacınız olmaz {#when-you-dont}

Omnitron şunlar için **gereksiz derecede ağırdır**:

- Tek bir makinede çalışan **tek Titan uygulaması** — `node dist/main.js`
  yeterlidir.
- **Halihazırda konteynerleştirilmiş** — denetleyiciniz Docker Compose /
  Kubernetes / Fly ise, Omnitron'un denetimi bununla çakışır. Titan
  uygulamalarını doğrudan konteynerlerde çalıştırın.
- **Uç (edge) / sunucusuz** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Omnitron daemon'u Node + Unix soketleri varsayar;
  bu çalışma zamanlarına uymaz.
- **Tek amaçlı mikroservis** — bir ekip, bir servis, bir dağıtım.
  Çatı yükü kendini amorti etmez.
- **Daha küçük projeler (≤ 2 uygulama, tek ekip)** — Titan + tercih
  ettiğiniz süreç yöneticisi daha basittir.

## Geçiş yolları {#migration-paths}

### Yalnızca Titan ile başlayın {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Omnitron'u daha sonra ekleyin {#add-omnitron-later}

Aynı Titan uygulaması Omnitron altında **değiştirilmeden çalışır**.
Yalnızca ekosistem yapılandırmasını ekleyin:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

`main.ts` dosyasını `bootstrap.ts` dosyasına dönüştürün:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Çalıştırın:

```bash
omnitron up                      # starts daemon + api
```

Titan uygulamasının kaynağı — `@Service`, `@Module`, `@Public`,
iş mantığı, modüller — **değişmez**. Aynı Netron uç noktaları
çalışır; istemciler değişiklik olmadan çalışmaya devam eder.

### Omnitron'u daha sonra çıkarın {#drop-omnitron-later}

Tersi de aynı ölçüde kolaydır: `omnitron up` yerine `node
dist/main.js` (orijinal `main.ts` tarzı başlatmayı kullanarak)
veya konteyner orkestratörünüzü kullanın. Titan çalışmaya devam eder.

## Maliyet karşılaştırması {#cost-comparison}

| Kriter | Yalnızca Titan | Titan + Omnitron |
| ------ | -------------- | ---------------- |
| Çalışma zamanında paket boyutu | Uygulama başına yerleşik ~5–15 MB | + daemon ~50 MB |
| Başlatma süresi | Saniyeler (modüllere bağlı) | + daemon ~1–2 s |
| Operatör öğrenme eğrisi | Titan belgelerini okuyun | Titan + Omnitron CLI'yi okuyun |
| Operasyon yüzeyi | Süreç yöneticisi + DB/Redis barındırma | Daemon + operasyon arayüzü |
| Geliştirmede anlık yeniden yükleme | `tsx watch` / `nodemon` | `omnitron up` içine yerleşik |
| Günlük toplama | stdout → günlük aktarıcısı | Yerleşik halka arabellek + döndürme |
| Çoklu uygulama denetimi | Konteyner orkestratörünüz | Yerleşik |
| Yapılandırma yönetimi | `omnitron.config.ts` gerekmez | `omnitron.config.ts` ekosistemi bildirir |

## Belgelerin her biri için kapsadıkları {#what-the-docs-cover-for-each}

| Bölüm | Katman |
| ----- | ------ |
| [Titan genel bakışı](../titan/overview.md) | Titan çekirdeği |
| [Titan modülleri](../titan/modules) | Resmi modül paketleri — hepsi Omnitron olmadan kullanılabilir |
| [Ön yüz / Netron](../frontend/netron) | Tarayıcı tarafı; backend ister yalnızca Titan ister Omnitron denetimli olsun çalışır |
| [Omnitron genel bakışı](../omnitron/overview.md) | Omnitron'a özgü |
| [Omnitron CLI](../omnitron/cli.md) | 75+ komut — yalnızca Omnitron kullanıyorsanız geçerlidir |
| [Dağıtım kılavuzları](../deployment) | Her iki katman — yalnızca Titan ve Omnitron denetimli kurulum yolları |
| [Eğitim](../tutorial) | Titan ile geliştirir; son adım Docker Compose ile dağıtım yapar ve tek başına migrasyonlar için `@omnitron-dev/omnitron/migration` kullanır (Omnitron daemon'u olmadan) |

## Gerçek sayılar {#real-numbers}

Küçük bir proje için açıklayıcı temel ölçüt (tek Titan uygulaması, tek Postgres,
iki HTTP rotası — boyutlandırma yapmadan önce kendi iş yükünüzü ve donanımınızı ölçün):

| Kurulum | Yaklaşık RAM | Yaklaşık başlatma süresi | Yapılandırma satırları |
| ------- | ------------ | ------------------------ | --------------------- |
| Yalnızca Titan, `node dist/main.js` | ~80 MB | ~1.5 s | ~15 satır (`main.ts`) |
| Titan + Omnitron daemon | ~130 MB (uygulama + daemon) | ~2.5 s | + 20 satır (`omnitron.config.ts` + `bootstrap.ts`) |

Tek bir uygulama için daemon yükü fark edilir düzeydedir; tek bir ana makinedeki
birden fazla uygulamada ise tek bir daemon, servis başına denetimi çoğaltmak
yerine her uygulamayı birlikte denetler.

## Özet {#tldr}

**Titan çatıdır. Muhtemelen ona ihtiyacınız vardır.**

**Omnitron platformdur. Muhtemelen ona ihtiyacınız yoktur — ta ki olana kadar.**

| Elinizdeki… | Kullanın |
| ----------- | -------- |
| Tek Titan uygulaması | Yalnızca Titan + süreç yöneticiniz |
| Tek repoda 2–5 Titan uygulaması | Titan + (PM2 veya Docker Compose veya Omnitron) |
| Çoklu ortam / çoklu düğüm | Omnitron |
| Operasyon arayüzü + CLI + ajanlar için MCP gerekiyor | Omnitron |
| Uç (edge) / sunucusuz | Yalnızca Titan (Omnitron uymaz) |
| Mümkün olan en büyük ölçek | Titan + Kubernetes (k8s içinde Omnitron isteğe bağlı) |

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — Titan'ın nasıl bir araya geldiği
- [İlkeler](./principles.md) — her iki katmanın arkasındaki kurallar
- [Karşılaştırma](../comparison.md) — tüm yığının alternatiflerle karşılaştırması
- [Omnitron genel bakışı](../omnitron/overview.md) — Omnitron istediğinize karar verdiyseniz
- [Dağıtım](../deployment) — her iki yolla da nasıl yayınlanacağı
