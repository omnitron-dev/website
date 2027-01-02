---
sidebar_position: 2
id: "tr/reference/glossary"
slug: "/tr/docs/reference/glossary"
title: "Sözlük"
description: "Yığın genelinde kullanılan tüm terimler, çapraz referanslarıyla birlikte."
locale: "tr"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# Sözlük {#glossary}

Yığın genelinde kullanılan terimler. Çapraz referanslıdır; daha kapsamlı sayfalara gitmek için bağlantılara tıklayın.

## A {#a}

**Application** — `Application.create(module, options)` ile oluşturulan kök Titan nesnesi. DI konteynerinin, Netron aktarım katmanlarının ve yaşam döngüsü kancalarının sahibidir.
→ [Application](../titan/application)

**`@Auth(opts)`** — Bir Netron RPC çağrısını rol/izin/ilke temelinde kısıtlayan, `@omnitron-dev/titan/decorators` paketinden gelen metot dekoratörü.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` ayrı `@RequireAuth` / `@RequireRole` dekoratörleri sağlar.)
→ [Netron kimlik doğrulaması](../titan/netron/authentication.md)

**`AuthenticationClient`** — Tarayıcı tarafı kimlik doğrulama durum yöneticisi (`@omnitron-dev/netron-browser` paketinden): token'ları saklar, otomatik yeniler, sekmeler arasında senkronize eder.
→ [netron-browser kimlik doğrulama](../frontend/netron/auth.md)

**Otomatik ölçekleyici (Autoscaler)** — `titan-pm`'in yerleşik worker havuzu ölçekleyicisi. CPU / kuyruk derinliği / bellek değerlerine göre `instances` sayısını ayarlar.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Geri çekilme (Backoff)** — Yeniden deneme girişimleri arasındaki üstel gecikme. `computeBackoff()`, paylaşılan temel ilkedir.

**`BackendPool`** — `MultiBackendClient` (`createMultiBackendClient`) tarafından tembel (lazy) backend başlatma, sağlık/boşaltma (draining) durumu ve yaşam döngüsü yönetimi için kullanılan temel bağlantı havuzu yöneticisi (`MultiBackendClient`, `ServiceRouter` aracılığıyla servis adı desenine göre çağrıları Netron sunucularına yönlendirir).
→ [Çoklu backend](../frontend/netron/multi-backend.md)

**Blok (Block)** — Üst düzey Prism bileşeni — `AuthBlock` (`AuthBlock.Login`, `AuthBlock.Register`, vb.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism blokları](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` işlevini dışa aktaran uygulama bazlı giriş noktası. Orkestratör, bir uygulamanın süreç topolojisini öğrenmek için bunu içe aktarır.
→ [Yapılandırma](../omnitron/configuration.md)

## C {#c}

**Önbellek anahtarı (Cache key)** — `useQuery` için `[service, method, args]`. Argümanlar derin eşitlik (deep-equal) ile karşılaştırılır.

**`@Cacheable`** — Bir metodun dönüş değerini `titan-cache` içinde önbelleğe alır (memoise).

**`cuid`** — Çakışmaya dayanıklı, URL güvenli kimlik (ID) üreticisi.
→ [cuid](../utilities/cuid.md)

**Devre kesici (Circuit breaker)** — Ardışık N başarısızlıktan sonra devreye girer; bekleme (cooldown) süresi boyunca hızlı başarısız olur (fail-fast). Tek bir yoklama (probe) ile yarı açık (half-open) duruma geçer.
→ [Tarayıcı istemcisi / Akıcı HTTP arayüzü](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Klasik mod (Classic mode)** — `bootstrap` / `defineSystem()` olmadan tek bir bağımsız betiği çatallayan (fork) eski uygulama bazlı başlatma modu (`mode: 'classic'`, `entry.script`). `defineSystem()` yükleyip süreç bazlı ve havuzlanmış worker'ları denetleyen **bootstrap modu** (`mode: 'bootstrap'`, `entry.bootstrap`) ile karşılaştırın.

**Küme (Cluster)** — Lider seçimi + durum replikasyonuna sahip Omnitron daemon kümesi. **Filodan (fleet)** farklıdır (lider seçimi yoktur).
→ [Küme + Filo](../omnitron/cluster.md)

**`cnf.fp`** — Kısa ömürlü erişim token'ını HMAC aracılığıyla uzun ömürlü yenileme token kimliğine bağlayan JWT talebi (claim). Yenileme zinciri döndürüldüğünde (rotate) erişim token'ını anında geçersiz kılar.

**Kod üretimi (Codegen)** — Sunucu ile istemci arasındaki çeviri adımı (ör. OpenAPI → TS, protobuf → TS). Bu yığın **sıfır** kod üretimi kullanır.

**Konteyner (Container)** — DI kayıt defteri; sağlayıcıları çözümler ve önbelleğe alır. Nexus temel ilkesi üzerine kuruludur.

**Konteyner kimlik kontrolü (Container identity check)** — Bir uygulamanın modülleri tarafından içe aktarılan `Container` sınıfının fiziksel olarak daemon'ın sınıfıyla aynı olduğundan emin olan başlatma zamanı koruması. Farklı sürümler gizemli bir hata yerine açık bir hataya yol açar.

**Bağlamsal enjeksiyon (Contextual injection)** — Aynı DI belirteci (token), istek bağlamına göre farklı sağlayıcılar seçilir (çok kiracılı, çok ortamlı).

**Sözleşme (Contract)** — TypeScript servis arayüzü. Sunucu ile istemci arasındaki sözleşme.

## D {#d}

**Daemon** — Uzun ömürlü Omnitron gözetmen (supervisor) süreci. Her zaman açıktır; diğer her şey (CLI, web uygulaması) geçicidir.
→ [Daemon](../omnitron/daemon.md)

**Dekoratör (Decorator)** — TypeScript meta veri sözdizimi. `@Service`, `@Public`, `@Inject`, vb. DI + Netron dilbilgisini yönlendirir.
→ [Dekoratörler kataloğu](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` içinde ekosistemi (uygulamalar, yığınlar, altyapı, gözetim) bildiren işlev.

**`defineSystem(definition)`** — Uygulama bazlı `bootstrap.ts` içinde süreç topolojisini (`IProcessEntry[]`) bildiren işlev.

**DI** — Bağımlılık enjeksiyonu (Dependency injection). Konteyner, yapıcı (constructor) veya `@Inject(token)` aracılığıyla bildirilen bağımlılıkları çözümler.

**Keşif (Discovery)** — Servis keşfi temel ilkesi (`titan-discovery`). Kalp atışlı (heartbeat) Redis destekli kayıt defteri; çoklu pod uyumludur.

**DLQ** — Ölü mektup kuyruğu (Dead-letter queue). Başarısız bildirimler manuel inceleme için buraya düşer.

**DTO** — Veri Aktarım Nesnesi (Data Transfer Object). Bir RPC metodu tarafından döndürülen tipli veri yapısı.

## E {#e}

**Ekosistem (Ecosystem)** — Üst düzey proje yapılandırması (`omnitron.config.ts`). Uygulamaları, yığınları, gözetimi ve altyapıyı listeler.

**Edge** — Kullanıcılara yakın, kısa ömürlü istekler için tasarlanmış çalışma zamanları (Cloudflare Workers, Deno Deploy). Omnitron daemon tarafından desteklenmez (yalnızca Node).

**Olay veriyolu (Event-bus)** — Servisler arası olay dağıtımı. `titan-events` süreç içi bir veriyolu sunar; `titan-notifications` süreçler arası kalıcı teslimat ekler.

## F {#f}

**Yelpaze mimarisi (Fan-out architecture)** — Üretim yapısı: JWT + Redis oturum kayıt defterini paylaşan bir kimlik uygulaması + N uzmanlaşmış uygulama.

**`<Field>`** — `zodResolver` ve isteğe bağlı `<SchemaProvider>` yerelleştirilmiş doğrulama oluşturucularıyla eşleştirilmiş, Prism'in RHF'ye bağlı form alanı ad alanı (`Field.Text`, `Field.Select`, …).

**Filo (Fleet)** — Takma adla adreslenen uzak daemon envanteri. **Kümeden (cluster)** farklıdır (küme lider seçimi ekler).

**`forFeature(...)`** — `forRoot` sonrasında özellik bazlı ek yapılandırma (depolar, göstergeler, adlandırılmış istemciler) ekleyen modül fabrikası.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — Üst düzey modül fabrikası. Senkron ve asenkron yapılandırma.

**`forWorker(...)`** — Worker pod'u için (üretici pod'a karşı) `titan-notifications`'a özel fabrika.

## G {#g}

**Gateway (Ağ Geçidi)** — Omnitron ile birlikte sunulan OpenResty/Lua ters proxy'si. Yığın başına sağlanır; Lua bakım modunu destekler.

**Sözlük (Glossary)** — Bu sayfa.

## H {#h}

**Sağlık yoklaması (Health probe)** — Servisin durumunu döndüren Canlılık/Hazırlık (Live/Ready) kontrolü. `titan-health` göstergeleri tarafından desteklenir.

**Kanca (Hook)** — `IAppDefinition` / `IProcessEntry` üzerinde bildirilen yaşam döngüsü geri çağrısı (`beforeStart`, `afterStart`, `onHealthCheck`, vb.).

## I {#i}

**Altyapı alt sistemi (Infrastructure subsystem)** — Omnitron'un Postgres / Redis / S3 / özel konteynerler için bildirimsel sağlayıcısı.
→ [Altyapı](../omnitron/infrastructure.md)

**`@Inject(token)`** — Belirteç (token) tabanlı çözümleme için bir parametreyi veya özelliği işaretleyen DI dekoratörü.

**`@Injectable()`** — Bir sınıfı DI ile örneklenebilir olarak işaretleyen sınıf dekoratörü.

**`IProcessEntry`** — `defineSystem` içindeki süreç bazlı belirtim. Tam olarak bir çatala (fork) dönüşür (veya `instances > 1` ise N adet).

## J {#j}

**JWKS** — JSON Web Key Set. RS256 JWT'lerini doğrulamak için kullanılan açık anahtarlar; URL ile döndürülür.

**JWT** — JSON Web Token. Varsayılan kimlik doğrulama kimlik bilgisi.

## K {#k}

**Kb** — `omnitron kb mcp` komutuna güç veren bilgi tabanı (knowledge-base) çerçevesi.
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` içinde gelen Kysely + eklentiler — RLS, geçici silme (soft-delete), zaman damgaları, denetim.

## L {#l}

**L1 / L2 önbellek** — İki katmanlı önbellek: L1 süreç içi (LRU/LFU), L2 Redis içinde (kalıcı).

**Lider seçimi (Leader election)** — Küme modu için PostgreSQL kiralama (lease) tabanlı koordinasyon (`discovery: 'postgres'`, `leaseTtlMs` varsayılan 15 sn, `heartbeatInterval` varsayılan 2 sn).

**Yaşam döngüsü (Lifecycle)** — `onInit` → `onStart` → `onStop` → `onDestroy` (sağlayıcılarda `onInit`/`onDestroy`; `@Module` sınıflarında ve `Application` kancalarında `onStart`/`onStop`).

**Logger** — pino tabanlı yapılandırılmış günlükleyici; yerleşik modül.

**Lua bakım bayrağı (Lua maintenance flag)** — Redis'teki ağ geçidi düzeyinde anahtar; yeniden başlatma olmadan bakım sayfasıyla 503 döndürmek için değiştirilir.

**Lumen** — Belge derleyicisi ve yayınlama sistemi (`@omnitron-dev/lumen`, `lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Lumen genel bakış](../lumen/overview.md)

## M {#m}

**MCP** — Model Bağlam Protokolü (Model Context Protocol). Yapay zeka ajanlarının araçları keşfetmesi ve çağırması için standart. Omnitron'un MCP sunucusu 62 tipli araç sunar (51 daemon aracı + 11 KB aracı).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — İkili serileştirme formatı. Netron'un varsayılan aktarım (wire) formatıdır; Date / Map / Set / BigInt / Error tiplerini korur.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Takılabilir çağrı bazlı kanca. Üç aşamalıdır: istek öncesi / yanıt sonrası / hata.
→ [Middleware](../frontend/netron/middleware.md)

**Modül (Module)** — Bir bileşim birimi. `@Module({...})` ile işaretlenmiş sınıf. Sağlayıcıları + içe aktarımları + dışa aktarımları bildirir.

**Modül-worker modu (Module-worker mode)** — Her `IProcessEntry`'nin yalnızca o sürecin modül dosyasını içe aktaran ayrı bir çatal (fork) olduğu uygulama bazlı başlatma modu. **Klasik mod** ile karşılaştırın.

## N {#n}

**Nexus** — Titan'ın kullandığı özel DI konteyneri. Sınıf belirteci (class-token) tabanlıdır; bağlamsal enjeksiyonu destekler.

**Netron** — Titan'ın RPC düzlemi. Aynı `@Service`, dört aktarım katmanı üzerinden çalışır. → [Netron](../titan/netron)

**Node (Düğüm)** — Bir Node.js süreci VEYA bir filo düğümü (makine). Bağlama göre ayırt edilir.

**`NodeInfo`** — Keşif mekanizmasının düğüm bazlı meta verisi: ID, adres, servisler, zaman damgası.

## O {#o}

**`OmnitronDaemon`** — Daemon'ın birincil RPC servisi. 32 metot: start/stop/restart/scale/inspect/watch/vb.
→ [Servisler referansı](../omnitron/services-reference.md)

**Operatör (Operator)** — Platformu CLI / konsol / MCP üzerinden yöneten insan / ajan. Ayrıca: orta düzey RBAC rolü (`viewer < operator < admin`).

**Orkestratör (Orchestrator)** — Daemon içinde uygulama bazlı başlatmayı yöneten alt sistem (bootstrap yükleyicisi, ts-compiler, dosya izleyicisi, bağımlılık çözümleyici, …).
→ [Orkestratör](../omnitron/orchestrator.md)

## P {#p}

**P2C** — İki seçenek gücü (Power-of-two-choices) yük dengeleme. Rastgele 2 worker seçer; daha az yüklü olana gönderir. Neredeyse optimal denge sağlar.

**PaaS** — Hizmet Olarak Platform (Platform-as-a-Service). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Metotlar üzerindeki yaşam döngüsü dekoratörleri.

**`@Process()`** — Bir sınıfı `titan-pm` worker süreci olarak işaretler.

**`@Public()`** — Bir metodu Netron üzerinde dışa açar (core); kimlik doğrulama atlama işaretçisi (titan-auth); worker IPC işaretçisi (titan-pm). Üç farklı dekoratör, farklı etkiler — içe aktarma yoluna göre ayırt edilir.

**Sütun (Pillar)** — Yığının en üst düzey katmanı: Titan, Netron, Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Prism bileşenleri için kök sağlayıcı; MUI temasını, snackbar'ı vb. kurar.

## Q {#q}

**Sorgu önbelleği (Query cache)** — netron-react'in QueryCache üzerine kurulu React duyarlı önbelleği. `useQuery` / `useMutation`'ı destekler.

## R {#r}

**RBAC** — Rol Tabanlı Erişim Kontrolü (Role-Based Access Control). Üç yerleşik rol: viewer, operator, admin.

**Uzlaştırıcı (Reconciler)** — Altyapı alt sisteminin döngüsü: bildirilen servisler vs gerçek konteynerler; oluştur / yeniden oluştur / yeniden başlat / kaldır.

**RLS** — Satır Düzeyinde Güvenlik (Row-Level Security). Postgres özelliği; `titan-database`'in Kysera eklentisi SQL katmanında kiracı izolasyonunu zorunlu kılar.

**Rota (Route)** — RPC'de: hiçbir şey (servisler URL'lere değil metotlara sahiptir). Web uygulamasında: react-router-dom yolu.

## S {#s}

**Sandbox (Korumalı alan)** — Bağlam bazlı izole DI kapsamı. Çok kiracılı istek işleme için kullanılır.

**Şema duyarlı form (Schema-aware form)** — Prism'in `<SchemaProvider>` + `<Field>` deseni. Şema; girdi türünü, zorunluluğu ve kısıtlamaları belirler.

**Servis (Service)** — `@Service('name@version')` ile işaretlenmiş sınıf. Netron üzerinden `@Public()` metotları dışa açar.

**Servis tanımlayıcısı (Service descriptor)** — Bir servis hakkında çalışma zamanı meta verileri: ad, sürüm, metotlar, şemalar. `getServiceDescriptor` tarafından döndürülür.

**Oturum (Session)** — Kullanıcı kimlik doğrulama oturumu. `@omnitron-dev/titan-auth/preset/shared-session` kullanan Titan uygulamalarında, oturum kimlikleri Redis'te `omni:session:{sid}` altında saklanır ve silme yoluyla anında iptal edilir; Omnitron Console/daemon insan oturumları PostgreSQL'de (`omnitron_sessions`) saklanır.

**Yığın (Stack)** — Bir projedeki adlandırılmış ortam (dev / staging / prod). Her birinin kendi altyapı geçersiz kılmaları olabilir.

**Yeniden doğrularken eskiyi sun (Stale-while-revalidate)** — Önbellek stratejisi: eski (stale) veriyi sun ve arka planda yenile. `titan-cache`'in bu addaki seçenekleri tanımlanmıştır ancak mevcut uygulaması tarafından kullanılmamaktadır.

## T {#t}

**TTL** — Yaşam süresi (Time-to-live). Önbellek girdileri, oturum kayıtları ve keşif kalp atışları için kullanılır.

**`titan-X`** — Ayrı olarak kurulabilen resmi çalışma alanı (workspace) paketi (ör. `titan-auth`, `titan-cache`).

**Topoloji (Topology)** — Süreçler arası servis ağını (service mesh) kontrol eden süreç bazlı `expose` / `access` bildirimi.

**Aktarım (Transport)** — İletişim katmanı/formatı. Netron dört aktarım konuşur: HTTP, WS, TCP, Unix.

**Eğitim (Tutorial)** — 6 adımlı rehber.
→ [Eğitim](../tutorial)

## U {#u}

**Unix socket** — Yerel IPC mekanizması. Omnitron daemon'ın
varsayılan yönetim düzlemi (`~/.omnitron/daemon.sock`).

**Uptime bar** — Web uygulamasında düğüm başına 90 günlük
yeşil/sarı/kırmızı çalışma süresi görselleştirmesi.

## V {#v}

**`@Validate({ input: schema })`** — `ValidationMiddleware` tarafından
kullanılan Zod doğrulama üstverisini (metadata) ekleyen metot dekoratörü
(`@omnitron-dev/titan/validation` içinden `ValidationError` fırlatır).
Otomatik Netron aktarım (wire) doğrulaması sınıf düzeyinde `@Contract(...)`
kullanır ve `TitanError` (`ErrorCode.INVALID_ARGUMENT`) fırlatır.

**Viewer** — En düşük yetkili RBAC rolü. Salt okunur: listeleme /
inceleme / durum / metrikler / sağlık / loglar.

## W {#w}

**WAL** — Write-Ahead Log. `titan-telemetry-relay` tarafından
kalıcı arabellekleme (durable buffering) için kullanılır.

**Worker pool** — P2C yük dengelemeli çoklu örnek süreç grubu;
`titan-pm` tarafından yönetilir.

## Z {#z}

**Zod** — Şema kütüphanesi. Doğrulama, yapılandırma ve sözleşme
tipleri için her yerde kullanılır. `@omnitron-dev/titan/validation`
üzerinden yeniden dışa aktarılır.

**Zero codegen** — Yığının imza niteliğindeki özelliği: sunucu ve
istemci arasında üretilmiş kod yoktur; tek doğruluk kaynağı
TypeScript derleyicisidir.

## Ayrıca bakın {#see-also}

- [Paket referansı](./packages.md) — her npm paketi
- [Mimari](../foundations/architecture.md) — neyin nerede yer aldığı
- [Karşılaştırma](../comparison.md) — alternatifler bağlamında terimler
