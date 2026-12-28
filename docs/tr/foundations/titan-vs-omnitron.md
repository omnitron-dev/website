---
sidebar_position: 4
id: "tr/foundations/titan-vs-omnitron"
slug: "/tr/docs/foundations/titan-vs-omnitron"
title: "Titan ve Omnitron"
description: "Titan tek başına çalışır. Omnitron ise üzerine inşa edilmiş, isteğe bağlı üst düzey bir platformdur."
locale: "tr"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan ve Omnitron {#titan-vs-omnitron}

Bunlar **iki ayrı katmandır**. Çoğu proje **yalnızca Titan** kullanır — eksiksiz bir backend framework'üdür. **Omnitron isteğe bağlıdır** — birçok Titan uygulamasını birlikte denetleyen, dağıtan ve işleten daha üst düzey bir platformdur.

Bu sayfa sınırı net bir şekilde çizer; böylece neyi kurmanız ve neyi atlamanız gerektiğini bilirsiniz.

## İlk bakışta {#at-a-glance}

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

**Omnitron = operatör.** Birden fazla backend'i denetleyin; operatör arayüzü (UI) / CLI / ajan yüzeyi sağlayın.

## Tek başına Titan (Omnitron olmadan) {#titan-alone-no-omnitron}

`@omnitron-dev/titan`, **kendi kendine yeten bir backend framework'üdür**. Yalnızca Titan ve ihtiyacınız olan modüllerle eksiksiz bir üretim servisi oluşturabilirsiniz. Daemon yok, ek çalışma zamanı yok, operatör yükü yok — yalnızca bir Node süreci.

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
process.on('SIGTERM', () => app.stop());
```

Şununla çalıştırın:

```bash
node dist/main.js
```

**Her şeye** sahip olursunuz:

| Özellik | Nereden geliyor |
| ------- | --------------- |
| Dekoratör tabanlı DI | çekirdek Titan |
| Tüm 4 aktarım katmanıyla (HTTP/WS/TCP/Unix) **sunucu tarafı Netron RPC** | çekirdek Titan (alt yol export'ları: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Sunucu tarafı kimlik doğrulama ara katmanı (JWT, RLS bağlamı, hız sınırlama) | çekirdek Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Çoklu backend sunucu tarafı yönlendirme (routing) | çekirdek Titan (`titan/netron/multi-backend`) |
| Modül sistemi | çekirdek Titan |
| Yaşam döngüsü kancaları (`onInit` / `onStart` / `onStop` / `onDestroy`) | çekirdek Titan |
| Kontrollü kapanma (graceful shutdown) | çekirdek Titan |
| Doğrulama (validation) | çekirdek Titan + zod |
| Ağ üzerinden tipli hatalar | çekirdek Titan |
| Yapılandırılmış günlükleme (structured logging) | `LoggerModule` (yerleşik) |
| Şema doğrulamalı yapılandırma | `ConfigModule` (yerleşik) |
| JWT kimlik doğrulama + JWKS | `titan-auth` |
| Veritabanı + RLS + migrasyonlar | `titan-database` |
| Çok katmanlı önbellek (cache) | `titan-cache` |
| Cron / aralık (interval) / zaman aşımları | `titan-scheduler` |
| k8s için sağlık yoklamaları (health probes) | `titan-health` |
| Dağıtık kilitler (distributed locks) | `titan-lock` |
| Hız sınırlama (rate limiting) | `titan-ratelimit` |
| İşçi havuzları (worker pools) / süreç yönetimi | `titan-pm` |
| Metrik kayıt defteri, geçmiş ve isteğe bağlı metin dışa aktarımı | `titan-metrics` |
| Bildirim kanalları ve genişletme sözleşmeleri | `titan-notifications` |
| Servis keşfi (service discovery) | `titan-discovery` |
| Süreç içi olay veriyolu (in-process event bus) | `titan-events` |
| Sekmeler arası tarayıcı kimlik doğrulama | `netron-browser` + `AuthenticationClient` |
| RPC için React hook'ları | `netron-react` |
| UI tasarım sistemi | `prism` |

**Bu eksiksiz bir yığındır (stack).** Herhangi bir süreç denetleyicisi altında çalıştırın: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan yalnızca bir Node sürecidir.

## Omnitron neler ekler {#what-omnitron-adds}

`@omnitron-dev/omnitron`, **dahili olarak Titan'ı kullanan** (kendisi de bir Titan uygulamasıdır) ve **diğer Titan uygulamalarını denetleyen** **isteğe bağlı daha üst düzey bir platformdur**.

Titan'ın size halihazırda sunduklarının **üzerine** şunları ekler:

| Yetenek | Ne yapar |
| ------- | -------- |
| **Denetim (Supervision)** | Yerleşik (resident) modda owner uygulamaları yönetir ve guardian backend'i denetler. [Rol sınırları](../omnitron/architecture.md#component-map) |
| **Çoklu uygulama yaşam döngüsü** | `omnitron up`, bildirimsel sıralama (`dependsOn`) ile bir Titan uygulama filosunu başlatır |
| **75'ten fazla CLI alt komutu** | Herhangi bir uygulama için `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` |
| **Web konsolu (Omnitron Console)** | React + Vite + Prism arayüzü: panolar, günlükler, metrikler, izler (traces), filo görünümü, MCP — `http://localhost:9800` adresinde |
| **20'den fazla yönetim RPC servisi** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Bildirimsel altyapı** | Uygulama başına `omnitronConfig`, Postgres/Redis/S3/özel-daemon'ları bildirir; mutabakatçı (reconciler) Docker (geliştirme) veya bare-metal kancaları (üretim) üzerinden tedarik eder |
| **Proje + Yığın (Stack) modeli** | Yan yana denetlenen çok sayıda proje × çok sayıda ortam (dev/staging/prod) |
| **Küme (Cluster) modu** | Basitleştirilmiş Raft lider seçimi + durum çoğaltma (state replication) ile çoklu düğüm (multi-node) |
| **Filo (Fleet)** | Uzak daemon envanteri + düğümler arası işlemler |
| **Geliştirme ortamında sıcak yeniden yükleme (hot reload)** | Dosya izleyici kaydetme anında uygulamaları yeniden derler + yeniden başlatır |
| **Uygulama bazında günlük toplama** | Döndürme (rotation), saklama (retention), yapılandırılmış sorgu — `omnitron logs api -f -g error -l warn` |
| **Kalıcı durum (Persistent state)** | Seçilen bir sürüm (release) ve yönetimsel durdurmalar daemon yeniden başlatıldığında korunur. [Stack yönetimi](../omnitron/cli.md#stack-management) |
| **Şifreli gizli anahtar (secret) deposu** | Durağan veri şifrelemesi (at-rest encryption) ile `omnitron secret set/get/list/delete` |
| **Yedekleme servisi** | Yönetilen veritabanları için `omnitron backup create/restore` |
| **Dağıtım iş akışları** | Kayıtlı bir stack için [bir sürümü önizleyin ve doğrulayın](../deployment/index.md#preview-the-change) |
| **CI/CD işlem hatları (pipelines)** | Birinci sınıf pipeline tanımı + çalıştırma |
| **Kubernetes entegrasyonu** | Aynı CLI üzerinden `omnitron k8s pods/deploy scale` |
| **Düğüm (Node) envanteri + sağlık izleyicisi** | SSH tabanlı sağlık kontrolleri, 90 günlük çalışma süresi (uptime) çubukları |
| **Yapay zeka ajanları için MCP sunucusu** | `omnitron kb mcp`, ajanlara 62 tipli araç (51 daemon aracı + 11 KB aracı) sunar |
| **Bilgi tabanı (Knowledge base)** | Kod tabanında hibrit tam metin + anlamsal (semantic) arama |
| **API ağ geçidi (gateway)** | Lua bakım modu ile isteğe bağlı OpenResty ağ geçidi |
| **Tor gizli servisleri** | Operatör yüzeyleri için isteğe bağlı `.onion` yayını |

Bu "ekstraları olan Titan" değildir — çalışma zamanı alt katmanı olarak Titan'ı *kullanan* ayrı bir platformdur.

## Omnitron'a ne zaman ihtiyaç duyarsınız {#when-you-need-omnitron}

Şunlardan **herhangi biri** geçerli olduğunda Omnitron'u tercih edin:

- Birlikte başlatılacak, durdurulacak ve incelenecek **≥ 2 Titan uygulaması**.
- **Çoklu ortam** — konteyner orkestrasyonu olmadan aynı ana makinede dev / staging / prod yığınları (stacks).
- **Çoklu düğüm filosu** — makineler arasındaki uygulamaları tek bir operatör yüzeyinden koordine etme.
- **Web konsolu** — yalnızca CLI değil, operasyonlar için bir kullanıcı arayüzü istiyorsanız.
- **Bildirimsel altyapı** — `omnitronConfig: { database: true, redis: true, s3: true }` yazıp kaynak sağlamayı (provisioning) unutmak istiyorsanız.
- **Yapay zeka ajanı entegrasyonu** — ajanların platformu yönetmesi için `omnitron kb mcp`.
- **Operatör düzeyinde RBAC** — uygulamanızın kullanıcı kimlik doğrulamasının üzerinde üç rol (viewer / operator / admin).

## Ne zaman ihtiyaç duymazsınız {#when-you-dont}

Omnitron şunlar için **gereksiz derecede kapsamlıdır (overkill)**:

- Tek bir makinede çalışan **tek Titan uygulaması** — `node dist/main.js` yeterlidir.
- **Halihazırda konteynerize edilmiş sistemler** — denetleyiciniz Docker Compose / Kubernetes / Fly ise, Omnitron'un denetimi bunlarla çakışır. Titan uygulamalarını doğrudan konteynerlerde çalıştırın.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Omnitron daemon'u Node + Unix soketleri varsayar; bu çalışma zamanlarına uymaz.
- **Tek amaçlı mikroservis** — tek ekip, tek servis, tek dağıtım. Platform yükü karşılığını vermez.
- **Küçük projeler (≤ 2 uygulama, tek ekip)** — Titan + tercih ettiğiniz süreç yöneticisi daha basittir.

## Geçiş yolları {#migration-paths}

### Tek başına Titan ile başlayın {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Omnitron'u daha sonra ekleyin {#add-omnitron-later}

Aynı Titan uygulaması Omnitron altında **değişiklik yapılmadan çalışır**. Yalnızca ekosistem yapılandırmasını ekleyin:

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

Titan uygulamasının kaynak kodu — `@Service`, `@Module`, `@Public`, iş mantığı, modüller — **değişmez**. Aynı Netron uç noktaları çalışır; istemciler değişiklik gerektirmeden çalışmaya devam eder.

### Omnitron'u daha sonra çıkarın {#drop-omnitron-later}

Ters yönde de aynı derecede kolaydır: `omnitron up` yerine `node dist/main.js` (orijinal `main.ts` tarzı başlatma kullanarak) veya konteyner orkestratörünüzü kullanın. Titan çalışmaya devam eder.

## Maliyet karşılaştırması {#cost-comparison}

| Kriter | Tek başına Titan | Titan + Omnitron |
| ------ | ---------------- | ---------------- |
| Çalışma zamanında paket boyutu | Uygulama başına ~5–15 MB yerleşik bellek | + daemon ~50 MB |
| Başlatma süresi | Saniyeler (modüllere bağlı) | + daemon ~1–2 sn |
| Operatör öğrenme eğrisi | Titan dokümanlarını okuyun | Titan + Omnitron CLI dokümanlarını okuyun |
| Operasyon yüzeyi | Süreç yöneticisi + DB/Redis barındırma | Daemon + operasyon arayüzü |
| Geliştirme sıcak yeniden yükleme (hot-reload) | `tsx watch` / `nodemon` | `omnitron up` içinde yerleşik |
| Günlük toplama | stdout → günlük aktarıcı (log shipper) | Yerleşik halka arabellek (ring buffer) + döndürme |
| Çoklu uygulama denetimi | Konteyner orkestratörünüz | Yerleşik |
| Yapılandırma yönetimi | `omnitron.config.ts` gerekmez | `omnitron.config.ts` ekosistemi tanımlar |

## Dokümantasyon her biri için neleri kapsıyor {#what-the-docs-cover-for-each}

| Bölüm | Katman |
| ----- | ------ |
| [Titan'a genel bakış](../titan/overview.md) | Titan çekirdeği |
| [Titan modülleri](../titan/modules) | Resmi modül paketleri — tümü Omnitron olmadan kullanılabilir |
| [Frontend / Netron](../frontend/netron) | Tarayıcı tarafı; backend ister tek başına Titan ister Omnitron tarafından denetleniyor olsun çalışır |
| [Omnitron'a genel bakış](../omnitron/overview.md) | Omnitron'a özgü |
| [Omnitron CLI](../omnitron/cli.md) | 75'ten fazla komut — yalnızca Omnitron kullanıyorsanız ilgilidir |
| [Dağıtım rehberleri](../deployment) | Her iki katman — tek başına Titan ve Omnitron tarafından denetlenen kurulum yolları |
| [Eğitim (Tutorial)](../tutorial) | Titan ile geliştirir; son adım Docker ekler (Omnitron yok) |

## Gerçek sayılar {#real-numbers}

Küçük bir proje (bir Titan uygulaması, tek Postgres, iki HTTP rotası):

| Kurulum | RAM | Başlatma süresi | Yapılandırma satırları |
| ------- | --- | --------------- | ---------------------- |
| Tek başına Titan, `node dist/main.js` | ~80 MB | 1,5 sn | ~15 satır (`main.ts`) |
| Titan + Omnitron daemon | ~130 MB (80 + 50 daemon) | 2,5 sn | + 20 satır (`omnitron.config.ts` + `bootstrap.ts`) |

1 uygulama için: oran kötüdür. 5 uygulama için: aynı daemon, her uygulamanın denetimi çoğaltılsaydı oluşacak 5 × 80 = 400 MB yerine toplam ~150 MB.

## Özet {#tldr}

**Titan framework'tür. Muhtemelen ona ihtiyacınız var.**

**Omnitron platformdur. Muhtemelen ihtiyacınız yok — ta ki ihtiyacınız olana kadar.**

| Elinizde şu varsa… | Kullanın |
| ------------------ | -------- |
| Tek bir Titan uygulaması | Tek başına Titan + süreç yöneticiniz |
| Tek bir repoda 2–5 Titan uygulaması | Titan + (PM2 veya Docker Compose veya Omnitron) |
| Çoklu ortam / çoklu düğüm | Omnitron |
| Operasyon arayüzü + CLI + ajanlar için MCP gereksinimi | Omnitron |
| Edge / serverless | Tek başına Titan (Omnitron uymaz) |
| Mümkün olan en büyük ölçek | Titan + Kubernetes (k8s içinde Omnitron isteğe bağlı) |

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — Titan nasıl bir araya getirilir
- [İlkeler](./principles.md) — her iki katmanın arkasındaki kurallar
- [Karşılaştırma](../comparison.md) — tüm yığının alternatiflerle karşılaştırması
- [Omnitron'a genel bakış](../omnitron/overview.md) — Omnitron'u istediğinize karar verdiyseniz
- [Dağıtım](../deployment) — her iki şekilde de nasıl yayınlanır
