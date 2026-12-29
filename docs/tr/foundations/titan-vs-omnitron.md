---
sidebar_position: 4
id: "tr/foundations/titan-vs-omnitron"
slug: "/tr/docs/foundations/titan-vs-omnitron"
title: "Titan ve Omnitron"
description: "Titan tek başına çalışır. Omnitron ise bunun üzerine inşa edilen isteğe bağlı bir üst katman platformudur."
locale: "tr"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan ve Omnitron {#titan-vs-omnitron}

Bunlar **iki ayrı katmandır**. Projelerin çoğu yalnızca **Titan'ı**
kullanır — eksiksiz bir backend çatısıdır. **Omnitron ise
isteğe bağlıdır** — birden fazla Titan uygulamasını birlikte
denetleyen, dağıtan ve işleten bir üst katman platformudur.

Bu sayfa sınırı net bir şekilde çizer; böylece neleri kurmanız
ve neleri atlamanız gerektiğini bilirsiniz.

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

**Titan = çalışma zamanı (runtime).** Bir backend geliştirin, RPC sunun, çalıştırın.

**Omnitron = operatör.** Birden fazla backend'i denetleyin;
operatör arayüzünü / CLI'ı / ajan yüzeyini sağlayın.

## Tek başına Titan (Omnitron olmadan) {#titan-alone-no-omnitron}

`@omnitron-dev/titan`, **kendi kendine yeten bir backend çatısıdır**.
Yalnızca Titan + ihtiyacınız olan modüllerle eksiksiz bir üretim
servisi geliştirebilirsiniz. Arka plan servisi (daemon) yok, ek çalışma
zamanı yok, operatör yükü yok — yalnızca bir Node süreci.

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
| Sunucu tarafı kimlik doğrulama ara yazılımı (JWT, RLS bağlamı, hız sınırlama) | çekirdek Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Çoklu backend sunucu tarafı yönlendirme | çekirdek Titan (`titan/netron/multi-backend`) |
| Modül sistemi | çekirdek Titan |
| Yaşam döngüsü kancaları (`onInit` / `onStart` / `onStop` / `onDestroy`) | çekirdek Titan |
| Kontrollü kapatma (graceful shutdown) | çekirdek Titan |
| Doğrulama (validation) | çekirdek Titan + zod |
| Ağ üzerinden tiplenmiş hatalar | çekirdek Titan |
| Yapılandırılmış günlükleme (structured logging) | `LoggerModule` (yerleşik) |
| Şema ile doğrulanan yapılandırma | `ConfigModule` (yerleşik) |
| JWT kimlik doğrulama + JWKS | `titan-auth` |
| Veritabanı + RLS + migrasyonlar | `titan-database` |
| Çok katmanlı önbellek | `titan-cache` |
| Cron / aralık / zaman aşımları | `titan-scheduler` |
| k8s için sağlık yoklamaları (health probes) | `titan-health` |
| Dağıtık kilitler | `titan-lock` |
| Hız sınırlama (rate limiting) | `titan-ratelimit` |
| Worker havuzları / süreç yönetimi | `titan-pm` |
| Metrik kayıt defteri, geçmiş ve isteğe bağlı metin dışa aktarımı | `titan-metrics` |
| Bildirim kanalları ve uzantı sözleşmeleri | `titan-notifications` |
| Servis keşfi | `titan-discovery` |
| Süreç içi olay veri yolu (event bus) | `titan-events` |
| Yönetilen Redis istemcisi | `titan-redis` |
| Yerel ve S3 nesne depolama | `titan-storage` |
| SMTP e-posta gönderici ve SQL outbox | `titan-mailer` |
| Doküman servisleri ve MCP bağdaştırıcısı | `titan-lumen` |
| WAL destekli telemetri aktarıcısı | `titan-telemetry-relay` |
| Sekmeler arası tarayıcı kimlik doğrulaması | `netron-browser` + `AuthenticationClient` |
| RPC için React kancaları | `netron-react` |
| Arayüz tasarım sistemi | `prism` |

**Bu eksiksiz bir yığındır.** İstediğiniz süreç denetleyicisi
altında çalıştırın: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render — Titan yalnızca bir Node sürecidir.

## Omnitron neler ekler {#what-omnitron-adds}

`@omnitron-dev/omnitron`, **dahili olarak Titan'ı kullanan**
(kendisi de bir Titan uygulamasıdır) ve **diğer Titan uygulamalarını
denetleyen** **isteğe bağlı bir üst katman platformudur**.

Titan'ın size halihazırda sunduklarının **üzerine** şunları ekler:

| Yetenek | Ne yapar |
| ------- | -------- |
| **Denetim (Supervision)** | Yerleşik (resident) modda owner uygulamaları yönetir, guardian ise backend'i denetler. [Rol sınırları](../omnitron/architecture.md#component-map) |
| **Çoklu uygulama yaşam döngüsü** | `omnitron up`, bildirimsel sıralama (`dependsOn`) ile bir Titan uygulamaları filosunu başlatır |
| **75+ CLI alt komutu** | Herhangi bir uygulama için `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web konsolu (Omnitron Console)** | React + Vite + Prism arayüzü: panolar, günlükler, metrikler, izler (traces), filo görünümü, MCP — `http://localhost:9800` adresinde |
| **20+ yönetim RPC servisi** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Bildirimsel altyapı** | Uygulama başına `omnitronConfig` Postgres/Redis/S3/özel daemon'ları bildirir; mutabakatçı (reconciler) bunları Docker (geliştirme) veya bare-metal kancaları (üretim) üzerinden sağlar |
| **Proje + Yığın (Stack) modeli** | Yan yana denetlenen çok sayıda proje × çok sayıda ortam (dev/staging/prod) |
| **Küme (Cluster) modu** | PostgreSQL kira (lease) tabanlı lider seçimi (`leaseTtlMs` 15 sn, `heartbeatInterval` 2 sn) + durum replikasyonu ile çoklu düğüm |
| **Filo (Fleet)** | Uzak daemon envanteri + düğümler arası işlemler |
| **Geliştirmede anında yeniden yükleme (hot reload)** | Dosya izleyicisi kaydetme anında uygulamaları yeniden derler + yeniden başlatır |
| **Uygulama bazında günlük toplama** | Döndürme, saklama, yapılandırılmış sorgulama — `omnitron logs api -f -g error -l warn` |
| **Kalıcı durum** | Seçilen bir sürüm ve yönetimsel durdurmalar daemon yeniden başlatılsa bile korunur. [Yığın yönetimi](../omnitron/cli.md#stack-management) |
| **Şifreli gizli bilgi deposu** | Bekleme anında şifrelemeyle `omnitron secret set/get/list/delete` |
| **Yedekleme servisi** | Yönetilen veritabanları için `omnitron backup create/restore` |
| **Dağıtım iş akışları** | Kayıtlı bir yığın için [bir sürümü önizleyin ve doğrulayın](../deployment/index.md#preview-the-change) |
| **CI/CD işlem hatları (pipelines)** | Birinci sınıf işlem hattı tanımı + yürütme |
| **Kubernetes entegrasyonu** | Aynı CLI üzerinden `omnitron k8s pods/deploy scale` |
| **Düğüm envanteri + sağlık izleyici** | SSH tabanlı sağlık kontrolleri, 90 günlük çalışma süresi çubukları |
| **Yapay zeka ajanları için MCP sunucusu** | `omnitron kb mcp`, ajanlara 60 tiplenmiş araç (49 daemon aracı + 11 KB aracı) sunar |
| **Bilgi tabanı (Knowledge base)** | Kod tabanında hibrit tam metin + anlamsal arama |
| **API ağ geçidi** | Lua bakım moduna sahip isteğe bağlı OpenResty ağ geçidi |
| **Tor gizli servisleri** | Operatör yüzeyleri için isteğe bağlı `.onion` erişimi |

"Ekstraları olan Titan" değildir — yalnızca çalışma zamanı alt
katmanı olarak Titan'ı *kullanan* ayrı bir platformdur.

## Omnitron'a ne zaman ihtiyacınız vardır {#when-you-need-omnitron}

Aşağıdakilerden **herhangi biri** geçerliyse Omnitron'a başvurun:

- Birlikte başlatılacak, durdurulacak ve incelenecek **≥ 2 Titan uygulaması**.
- **Çoklu ortam** — konteyner orkestrasyonu olmadan aynı sunucuda
  dev / staging / prod yığınları.
- **Çoklu düğüm filosu** — tek bir operatör yüzeyinden makineler
  arasındaki uygulamaları koordine etme.
- **Web konsolu** — yalnızca bir CLI değil, operasyonlar için bir arayüz istediğinizde.
- **Bildirimsel altyapı** — `omnitronConfig: { database: true,
  redis: true, s3: true }` yazıp kaynak sağlamayı unutmak.
- **Yapay zeka ajanı entegrasyonu** — ajanların platformu yönetmesi
  için `omnitron kb mcp`.
- **Operatör düzeyinde RBAC** — uygulamanızın kullanıcı kimlik
  doğrulamasının üzerinde üç rol (viewer / operator / admin).

## Ne zaman ihtiyacınız yoktur {#when-you-dont}

Omnitron şunlar için **gereğinden fazladır**:

- Tek bir makinede çalışan **tek Titan uygulaması** — `node dist/main.js`
  yeterlidir.
- **Halihazırda konteynerize edilmiş sistemler** — denetleyiciniz Docker Compose /
  Kubernetes / Fly ise Omnitron'un denetimi bununla çakışır.
  Titan uygulamalarını doğrudan konteynerlerde çalıştırın.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Omnitron daemon'ı Node + Unix soketlerini varsayar;
  bu çalışma zamanlarına uymaz.
- **Tek amaçlı mikroservis** — tek ekip, tek servis, tek
  dağıtım. Çatı yükü karşılığını vermez.
- **Daha küçük projeler (≤ 2 uygulama, tek ekip)** — Titan + tercih
  ettiğiniz süreç yöneticisi daha basittir.

## Geçiş yolları {#migration-paths}

### Tek başına Titan ile başlayın {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Omnitron'u daha sonra ekleyin {#add-omnitron-later}

Aynı Titan uygulaması Omnitron altında **hiçbir değişiklik yapılmadan çalışır**.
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

Titan uygulamasının kaynak kodu — `@Service`, `@Module`, `@Public`,
iş mantığı, modüller — **değişmez**. Aynı Netron uç noktaları çalışır;
istemciler hiçbir değişiklik olmadan çalışmaya devam eder.

### Omnitron'u daha sonra bırakın {#drop-omnitron-later}

Tersi yönde de aynı derecede kolaydır: `omnitron up` yerine `node
dist/main.js` (orijinal `main.ts` tarzı başlatmayı kullanarak) veya
konteyner orkestratörünüzü koyun. Titan çalışmaya devam eder.

## Maliyet karşılaştırması {#cost-comparison}

| Kriter | Tek başına Titan | Titan + Omnitron |
| ------ | ---------------- | ---------------- |
| Çalışma zamanında paket boyutu | Uygulama başına ~5–15 MB yerleşik bellek | + daemon ~50 MB |
| Başlatma süresi | Saniyeler (modüllere bağlı) | + daemon ~1–2 sn |
| Operatör öğrenme eğrisi | Titan dokümanlarını okuyun | Titan + Omnitron CLI dokümanlarını okuyun |
| Operasyon yüzeyi | Süreç yöneticisi + DB/Redis barındırma | Daemon + operasyon arayüzü |
| Geliştirmede hot-reload | `tsx watch` / `nodemon` | `omnitron up` içinde yerleşik |
| Günlük toplama | stdout → günlük aktarıcı | Yerleşik halka arabellek + döndürme |
| Çoklu uygulama denetimi | Konteyner orkestratörünüz | Yerleşik |
| Yapılandırma yönetimi | `omnitron.config.ts` gerekmez | `omnitron.config.ts` ekosistemi tanımlar |

## Dokümanların her biri için kapsadıkları {#what-the-docs-cover-for-each}

| Bölüm | Katman |
| ----- | ------ |
| [Titan genel bakış](../titan/overview.md) | Titan çekirdeği |
| [Titan modülleri](../titan/modules) | Resmi modül paketleri — tümü Omnitron olmadan kullanılabilir |
| [Frontend / Netron](../frontend/netron) | Tarayıcı tarafı; backend ister tek başına Titan ister Omnitron denetimli olsun çalışır |
| [Omnitron genel bakış](../omnitron/overview.md) | Omnitron'a özgü |
| [Omnitron CLI](../omnitron/cli.md) | 75+ komut — yalnızca Omnitron kullanıyorsanız geçerlidir |
| [Dağıtım kılavuzları](../deployment) | Her iki katman — tek başına Titan ve Omnitron denetimli kurulum yolları |
| [Öğretici](../tutorial) | Titan ile geliştirir; son adımda Docker Compose ile dağıtır ve tek başına migrasyonlar için `@omnitron-dev/omnitron/migration` kullanır (Omnitron daemon'ı olmadan) |

## Gerçek sayılar {#real-numbers}

Küçük bir proje için örnek temel değerler (tek Titan uygulaması, tek Postgres,
iki HTTP rotası — boyutlandırma yapmadan önce kendi iş yükünüzü ve donanımınızı ölçün):

| Kurulum | Yaklaşık RAM | Yaklaşık başlatma süresi | Yapılandırma satır sayısı |
| ------- | ------------ | ------------------------ | ------------------------- |
| Tek başına Titan, `node dist/main.js` | ~80 MB | ~1,5 sn | ~15 satır (`main.ts`) |
| Titan + Omnitron daemon | ~130 MB (uygulama + daemon) | ~2,5 sn | + 20 satır (`omnitron.config.ts` + `bootstrap.ts`) |

Tek bir uygulama için daemon yükü fark edilir düzeydedir; aynı sunucudaki
birden fazla uygulamada ise servis başına denetimi çoğaltmak yerine
tek bir daemon tüm uygulamaları birlikte denetler.

## Özet {#tldr}

**Titan çatıdır. Muhtemelen ona ihtiyacınız var.**

**Omnitron platformdur. İhtiyacınız olana kadar muhtemelen ona ihtiyacınız yoktur.**

| Durumunuz… | Kullanın |
| ---------- | -------- |
| Tek bir Titan uygulaması | Tek başına Titan + süreç yöneticiniz |
| Tek depoda 2–5 Titan uygulaması | Titan + (PM2 veya Docker Compose veya Omnitron) |
| Çoklu ortam / çoklu düğüm | Omnitron |
| Operasyon arayüzü + CLI + ajanlar için MCP ihtiyacı | Omnitron |
| Edge / serverless | Tek başına Titan (Omnitron uymaz) |
| Mümkün olan en büyük ölçek | Titan + Kubernetes (k8s içinde Omnitron isteğe bağlıdır) |

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — Titan nasıl bir araya gelir
- [İlkeler](./principles.md) — her iki katmanın arkasındaki kurallar
- [Karşılaştırma](../comparison.md) — tüm yığının alternatiflerle karşılaştırması
- [Omnitron genel bakış](../omnitron/overview.md) — Omnitron'u istediğinize karar verdiyseniz
- [Dağıtım](../deployment) — her iki yolla da nasıl yayınlanır
