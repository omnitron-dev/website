---
sidebar_position: 4
id: "tr/foundations/titan-vs-omnitron"
slug: "/tr/docs/foundations/titan-vs-omnitron"
title: "Titan mı, Omnitron mu?"
description: "Titan tek başına çalışır. Omnitron ise üzerine kurulan isteğe bağlı bir üst katman platformdur."
locale: "tr"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# Titan mı, Omnitron mu? {#titan-vs-omnitron}

Bunlar **iki ayrı katmandır**. Çoğu proje **yalnızca Titan'ı**
kullanır — eksiksiz bir backend çatısıdır (framework). **Omnitron ise
isteğe bağlıdır** — birden fazla Titan uygulamasını birlikte denetleyen,
dağıtan ve işleten daha üst düzey bir platformdur.

Bu sayfa, neyi kurup neyi atlayacağınızı net biçimde bilebilmeniz
için aradaki sınırı kesin olarak çizer.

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

**Omnitron = operatör.** Birden fazla backend'i denetleyin; operatör
arayüzü (UI) / CLI / ajan yüzeyi sağlayın.

## Tek başına Titan (Omnitron olmadan) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` **kendi başına yeterli bir backend çatısıdır**.
Yalnızca Titan ve ihtiyacınız olan modüllerle eksiksiz bir prodüksiyon
servisi geliştirebilirsiniz. Daemon yok, ek çalışma zamanı yok, operatör
yüküne gerek yok — yalnızca bir Node süreci.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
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

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Şu komutla çalıştırın:

```bash
node dist/main.js
```

**Her şeye** sahip olursunuz:

| Özellik | Kaynağı |
| ------- | ------- |
| Dekoratör tabanlı DI | çekirdek Titan |
| 4 aktarım türünün tamamıyla (HTTP/WS/TCP/Unix) **sunucu tarafı Netron RPC** | çekirdek Titan (alt yol dışa aktarımları: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Sunucu tarafı kimlik doğrulama ara katmanı (JWT, RLS bağlamı, hız sınırlama) | çekirdek Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Çoklu backend sunucu tarafı yönlendirme | çekirdek Titan (`titan/netron/multi-backend`) |
| Modül sistemi | çekirdek Titan |
| Yaşam döngüsü kancaları (`onInit` / `onStart` / `onStop` / `onDestroy`) | çekirdek Titan |
| Sorunsuz kapatma (graceful shutdown) | çekirdek Titan |
| Doğrulama (validation) | çekirdek Titan + zod |
| Ağ üzerinden tipli (typed) hatalar | çekirdek Titan |
| Yapılandırılmış günlükleme (structured logging) | `LoggerModule` (yerleşik) |
| Şema ile doğrulanan yapılandırma | `ConfigModule` (yerleşik) |
| JWT kimlik doğrulama + JWKS | `titan-auth` |
| Veritabanı + RLS + migrasyonlar | `titan-database` |
| Çok katmanlı önbellek | `titan-cache` |
| Cron / aralık (interval) / zaman aşımları | `titan-scheduler` |
| k8s için sağlık yoklamaları (health probes) | `titan-health` |
| Dağıtık kilitler | `titan-lock` |
| Hız sınırlama (rate limiting) | `titan-ratelimit` |
| Worker havuzları / süreç yönetimi | `titan-pm` |
| Metrik kayıt defteri, geçmiş ve isteğe bağlı metin dışa aktarımı | `titan-metrics` |
| Bildirim kanalları ve genişletme sözleşmeleri | `titan-notifications` |
| Servis keşfi (service discovery) | `titan-discovery` |
| Süreç içi olay veri yolu (event bus) | `titan-events` |
| Sekmeler arası tarayıcı kimlik doğrulaması | `netron-browser` + `AuthenticationClient` |
| RPC için React kancaları (hooks) | `netron-react` |
| UI tasarım sistemi | `prism` |

**Bu eksiksiz bir yığındır (stack).** Herhangi bir süreç
denetleyicisi altında çalıştırın: PM2, systemd, Docker, Kubernetes,
Fly, Railway, Render — Titan yalnızca bir Node sürecidir.

## Omnitron neler ekler? {#what-omnitron-adds}

`@omnitron-dev/omnitron`, **dahili olarak Titan'ı kullanan** (kendisi de
bir Titan uygulamasıdır) ve **diğer Titan uygulamalarını denetleyen
isteğe bağlı bir üst katman platformudur**.

Titan'ın halihazırda sunduklarının **üzerine** şunları ekler:

| Yetenek | Ne işe yarar? |
| ------- | ------------- |
| **Denetim (Supervision)** | Yerleşik (resident) modda sahip (owner) uygulamaları yönetir, koruyucu (guardian) ise backend'i denetler. [Rol sınırları](../omnitron/architecture.md#component-map) |
| **Çoklu uygulama yaşam döngüsü** | `omnitron up`, bildirimsel sıralamayla (`dependsOn`) bir Titan uygulamaları filosunu başlatır |
| **75'ten fazla CLI alt komutu** | Herhangi bir uygulama için `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web konsolu (Omnitron Console)** | React + Vite + Prism arayüzü: panolar, günlükler, metrikler, izler (traces), filo görünümü, MCP — `http://localhost:9800` adresinde |
| **20'den fazla yönetim RPC servisi** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Bildirimsel altyapı** | Uygulama başına `omnitronConfig` Postgres/Redis/S3/özel daemon'ları tanımlar; uzlaştırıcı (reconciler) bunları Docker (geliştirme) veya bare-metal kancaları (prodüksiyon) üzerinden sağlar |
| **Proje + Yığın (Stack) modeli** | Birçok proje × birçok ortam (dev/staging/prod) yan yana denetlenir |
| **Küme (Cluster) modu** | Basitleştirilmiş Raft lider seçimi + durum replikasyonu ile çoklu düğüm (multi-node) |
| **Filo (Fleet)** | Uzak daemon envanteri + düğümler arası işlemler |
| **Geliştirmede anlık yeniden yükleme (hot reload)** | Dosya izleyicisi, kaydetme sırasında uygulamaları yeniden derler ve başlatır |
| **Uygulama bazlı günlük toplama** | Döndürme (rotation), saklama (retention), yapılandırılmış sorgulama — `omnitron logs api -f -g error -l warn` |
| **Kalıcı durum (Persistent state)** | Seçilen bir sürüm ve yönetimsel durdurmalar daemon yeniden başlatıldığında da korunur. [Yığın yönetimi](../omnitron/cli.md#stack-management) |
| **Şifreli gizli anahtar (secret) deposu** | Durağan veri (at-rest) şifrelemesiyle `omnitron secret set/get/list/delete` |
| **Yedekleme servisi** | Yönetilen veritabanları için `omnitron backup create/restore` |
| **Dağıtım (Deployment) iş akışları** | Kayıtlı bir yığın için [bir sürümü önizleyin ve doğrulayın](../deployment/index.md#preview-the-change) |
| **CI/CD boru hatları (pipelines)** | Birinci sınıf boru hattı tanımı + yürütme |
| **Kubernetes entegrasyonu** | Aynı CLI üzerinden `omnitron k8s pods/deploy scale` |
| **Düğüm envanteri + sağlık monitörü** | SSH tabanlı sağlık kontrolleri, 90 günlük kesintisiz çalışma (uptime) çubukları |
| **Yapay zeka ajanları için MCP sunucusu** | `omnitron kb mcp` ajanlara ~40 tipli araç sunar |
| **Bilgi tabanı (Knowledge base)** | Kod tabanında hibrit tam metin + anlamsal (semantic) arama |
| **API ağ geçidi (gateway)** | Lua bakım moduna sahip isteğe bağlı OpenResty ağ geçidi |
| **Tor gizli servisleri** | Operatör yüzeyleri için isteğe bağlı `.onion` erişimi |

Bu "eklentili Titan" değildir — çalışma zamanı alt katmanı olarak
Titan'ı *kullanan* ayrı bir platformdur.

## Omnitron'a ne zaman ihtiyacınız olur? {#when-you-need-omnitron}

Aşağıdakilerden **herhangi biri** geçerliyse Omnitron'a başvurun:

- Birlikte başlatılacak, durdurulacak ve incelenecek **≥ 2 Titan uygulaması**.
- **Çoklu ortam** — konteyner orkestrasyonu olmadan aynı sunucuda
  dev / staging / prod yığınları.
- **Çoklu düğüm filosu** — uygulamaları makineler arasında tek bir
  operatör yüzeyinden koordine etmek.
- **Web konsolu** — yalnızca CLI değil, operasyonlar için bir kullanıcı arayüzü istiyorsanız.
- **Bildirimsel altyapı** — `omnitronConfig: { database: true,
  redis: true, s3: true }` yazıp altyapı tedarikini düşünmemek.
- **Yapay zeka ajanı entegrasyonu** — ajanların platformu yönetmesi için
  `omnitron kb mcp`.
- **Operatör düzeyinde RBAC** — uygulamanızın kullanıcı kimlik
  doğrulamasının üzerinde üç rol (viewer / operator / admin).

## Ne zaman ihtiyacınız olmaz? {#when-you-dont}

Omnitron şu durumlar için **gereksiz derecede ağırdır (overkill)**:

- Tek bir makinede çalışan **tek Titan uygulaması** — `node dist/main.js`
  gayet yeterlidir.
- **Halihazırda konteynerize edilmiş ortam** — denetleyiciniz Docker Compose /
  Kubernetes / Fly ise Omnitron'un denetimi bunlarla çakışır. Titan
  uygulamalarını doğrudan konteynerlerde çalıştırın.
- **Uç (Edge) / sunucusuz (serverless)** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Omnitron daemon'u Node + Unix soketleri varsayar;
  bu çalışma zamanlarına uymaz.
- **Tek amaçlı mikroservis** — tek ekip, tek servis, tek dağıtım.
  Çatı yükü karşılığını vermez.
- **Daha küçük projeler (≤ 2 uygulama, tek ekip)** — Titan + tercih
  ettiğiniz süreç yöneticisi daha basittir.

## Geçiş yolları {#migration-paths}

### Tek başına Titan ile başlayın {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Omnitron'u sonradan ekleyin {#add-omnitron-later}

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
iş mantığı, modüller — **değişmez**. Aynı Netron uç noktaları çalışmaya
devam eder; istemciler herhangi bir değişiklik olmadan çalışmayı sürdürür.

### Omnitron'u sonradan çıkarın {#drop-omnitron-later}

Ters yönde de aynı derecede kolaydır: `omnitron up` yerine `node
dist/main.js` (orijinal `main.ts` tarzı başlatmayı kullanarak) veya
konteyner orkestratörünüzü koyun. Titan çalışmaya devam eder.

## Maliyet karşılaştırması {#cost-comparison}

| Konu | Tek başına Titan | Titan + Omnitron |
| ---- | ---------------- | ---------------- |
| Çalışma zamanında paket (bundle) boyutu | Uygulama başına yerleşik ~5–15 MB | + daemon ~50 MB |
| Başlatma (boot) süresi | Saniyeler (modüllere bağlı) | + daemon ~1–2 sn |
| Operatör öğrenme eğrisi | Titan dokümanlarını okuyun | Titan + Omnitron CLI'ı okuyun |
| Operasyon yüzeyi | Süreç yöneticisi + DB/Redis barındırma | Daemon + operasyon arayüzü |
| Geliştirme hot-reload | `tsx watch` / `nodemon` | `omnitron up` içinde yerleşik |
| Günlük toplama | stdout → log shipper | Yerleşik halka arabellek (ring buffer) + döndürme |
| Çoklu uygulama denetimi | Konteyner orkestratörünüz | Yerleşik |
| Yapılandırma yönetimi | `omnitron.config.ts` gerekmez | `omnitron.config.ts` ekosistemi tanımlar |

## Dokümantasyonun her biri için kapsadığı alanlar {#what-the-docs-cover-for-each}

| Bölüm | Katman |
| ----- | ------ |
| [Titan'a genel bakış](../titan/overview.md) | Titan çekirdeği |
| [Titan modülleri](../titan/modules) | Resmi modül paketleri — tümü Omnitron olmadan kullanılabilir |
| [Ön yüz (Frontend) / Netron](../frontend/netron) | Tarayıcı tarafı; backend ister tek başına Titan olsun ister Omnitron tarafından denetlensin çalışır |
| [Omnitron'a genel bakış](../omnitron/overview.md) | Omnitron'a özgü |
| [Omnitron CLI](../omnitron/cli.md) | 75'ten fazla komut — yalnızca Omnitron kullanıyorsanız geçerlidir |
| [Dağıtım kılavuzları](../deployment) | Her iki katman — tek başına Titan ve Omnitron tarafından denetlenen kurulum yolları |
| [Öğretici (Tutorial)](../tutorial) | Titan ile inşa eder; son adım Docker ekler (Omnitron yoktur) |

## Gerçek sayılar {#real-numbers}

Küçük bir proje (tek Titan uygulaması, tek Postgres, iki
HTTP rotası):

| Kurulum | RAM | Başlatma süresi | Yapılandırma satır sayısı |
| ------- | --- | --------------- | ------------------------- |
| Tek başına Titan, `node dist/main.js` | ~80 MB | 1.5 sn | ~15 satır (`main.ts`) |
| Titan + Omnitron daemon | ~130 MB (80 + 50 daemon) | 2.5 sn | + 20 satır (`omnitron.config.ts` + `bootstrap.ts`) |

1 uygulama için oran kötüdür. 5 uygulama için: aynı daemon, her
uygulamanın denetiminin ayrı ayrı tekrarlandığı 5 × 80 = 400 MB yerine
toplam ~150 MB.

## Özet {#tldr}

**Titan çatıdır (framework). Büyük ihtimalle ona ihtiyacınız vardır.**

**Omnitron platformdur. İhtiyaç duyana kadar büyük ihtimalle ona ihtiyacınız yoktur.**

| Elinizde ne var… | Kullanın |
| ---------------- | -------- |
| Tek bir Titan uygulaması | Tek başına Titan + süreç yöneticiniz |
| Tek depoda (repo) 2–5 Titan uygulaması | Titan + (PM2 veya Docker Compose veya Omnitron) |
| Çoklu ortam / çoklu düğüm | Omnitron |
| Operasyon arayüzü + CLI + ajanlar için MCP ihtiyacı | Omnitron |
| Uç (Edge) / sunucusuz (serverless) | Tek başına Titan (Omnitron uymaz) |
| Mümkün olan en büyük ölçek | Titan + Kubernetes (k8s içinde Omnitron isteğe bağlıdır) |

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — Titan'ın nasıl bir araya geldiği
- [İlkeler](./principles.md) — her iki katmanın arkasındaki kurallar
- [Karşılaştırma](../comparison.md) — tüm yığının alternatiflerle karşılaştırması
- [Omnitron'a genel bakış](../omnitron/overview.md) — Omnitron kullanmaya karar verdiyseniz
- [Dağıtım](../deployment) — her iki yöntemle de nasıl yayına alınacağı
