---
sidebar_position: 2
id: "tr/reference/glossary"
slug: "/tr/docs/reference/glossary"
title: "Sözlük"
description: "Yığın genelinde kullanılan tüm terimler ve çapraz referanslar."
locale: "tr"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# Sözlük {#glossary}

Yığın genelinde kullanılan terimler. Çapraz referanslıdır; daha ayrıntılı sayfaya gitmek için bağlantılara tıklayın.

## A {#a}

**Application** — `Application.create(module, options)` ile oluşturulan kök Titan nesnesi. DI konteynerinin, Netron aktarımlarının (transports) ve yaşam döngüsü kancalarının (lifecycle hooks) sahibidir.
→ [Application](../titan/application)

**`@Auth(opts)`** — `@omnitron-dev/titan/decorators` paketinden gelen ve bir Netron RPC çağrısını rol/izin/politika bazında sınırlandıran metot dekoratörü. `@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` ayrı `@RequireAuth` / `@RequireRole` dekoratörlerini sağlar.)
→ [Netron kimlik doğrulama](../titan/netron/authentication.md)

**`AuthenticationClient`** — Tarayıcı tarafı kimlik doğrulama durumu yöneticisi (`@omnitron-dev/netron-browser` içinden): token'ları saklar, otomatik yeniler ve sekmeler arasında senkronize eder.
→ [netron-browser kimlik doğrulama](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm`'in yerleşik işçi havuzu (worker-pool) ölçekleyicisi. CPU / kuyruk derinliği / bellek değerlerine göre `instances` sayısını ayarlar.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Yeniden deneme girişimleri arasındaki üstel bekleme süresi. `computeBackoff()` ortak temel yapıdır.

**`BackendPool`** — Çoklu arka uç (multi-backend) RPC istemcisi; çağrıları servis adı desenine göre farklı Netron sunucularına yönlendirir.
→ [Çoklu arka uç](../frontend/netron/multi-backend.md)

**Block** — Üst düzey Prism bileşeni — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism blokları](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` ifadesini dışa aktaran uygulama bazlı giriş noktası. Orkestratör, bir uygulamanın süreç topolojisini öğrenmek için bunu içe aktarır.
→ [Yapılandırma](../omnitron/configuration.md)

## C {#c}

**Önbellek anahtarı (Cache key)** — `useQuery` için `[service, method, args]`. Argümanlar derin eşitlik (deep-equal) ile karşılaştırılır.

**`@Cacheable`** — Bir metodun dönüş değerini `titan-cache` içinde önbelleğe alır (memoize).

**`cuid`** — Çakışmaya dayanıklı, URL güvenli kimlik (ID) üreticisi.
→ [cuid](../utilities/cuid.md)

**Devre kesici (Circuit breaker)** — Ardışık N hatadan sonra devreyi açar; soğuma (cooldown) süresi boyunca hızlı hata verir (fail-fast). Tek bir yoklama (probe) ile yarı açık duruma geçer.
→ [Tarayıcı istemcisi / Akıcı HTTP arayüzü](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Klasik mod (Classic mode)** — Tek bir alt sürecin (fork) tüm bootstrap işlemini uçtan uca çalıştırdığı uygulama bazlı başlatma modu. **Modül-işçi modu (module-worker mode)** ile karşılaştırın.

**Küme (Cluster)** — Lider seçimi ve durum replikasyonuna sahip Omnitron daemon kümesi. **Filodan (fleet)** farklıdır (seçim yoktur).
→ [Küme + Filo](../omnitron/cluster.md)

**`cnf.fp`** — Kısa ömürlü erişim (access) token'ını HMAC aracılığıyla uzun ömürlü yenileme (refresh) token kimliğine bağlayan JWT talebi (claim). Yenileme zinciri döndürüldüğünde erişim token'ını anında geçersiz kılar.

**Codegen (Kod üretimi)** — Sunucu ile istemci arasındaki dönüştürme adımı (ör. OpenAPI → TS, protobuf → TS). Bu yığın **sıfır** codegen kullanır.

**Container** — DI kayıt defteri; sağlayıcıları (provider) çözer ve önbelleğe alır. Nexus temel yapısı üzerine kurulmuştur.

**Container kimlik kontrolü** — Bir uygulamanın modülleri tarafından içe aktarılan `Container` sınıfının fiziksel olarak daemon'daki sınıfla aynı olmasını sağlayan başlangıç zamanı koruması. Farklı sürümler gizemli arızalar yerine açık bir hataya yol açar.

**Bağlamsal enjeksiyon (Contextual injection)** — Aynı DI token'ı, istek bağlamına göre farklı seçilen sağlayıcılar (çok kiracılı, çoklu ortam).

**Sözleşme (Contract)** — TypeScript servis arayüzü. Sunucu ile istemci arasındaki sözleşme.

## D {#d}

**Daemon** — Uzun süre çalışan Omnitron denetleyici (supervisor) süreci. Her zaman açıktır; diğer her şey (CLI, web uygulaması) geçicidir.
→ [Daemon](../omnitron/daemon.md)

**Dekoratör (Decorator)** — TypeScript üstveri (metadata) sözdizimi. `@Service`, `@Public`, `@Inject` vb. DI + Netron dilbilgisini yönlendirir.
→ [Dekoratör kataloğu](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` içinde ekosistemi (uygulamalar, yığınlar, altyapı, denetim) tanımlayan fonksiyon.

**`defineSystem(definition)`** — Uygulama bazlı `bootstrap.ts` içinde süreç topolojisini (`IProcessEntry[]`) tanımlayan fonksiyon.

**DI** — Bağımlılık enjeksiyonu (Dependency injection). Container, constructor veya `@Inject(token)` aracılığıyla bildirilen bağımlılıkları çözer.

**Keşif (Discovery)** — Servis keşfi temel yapısı (`titan-discovery`). Nabız sinyallerine (heartbeat) sahip Redis destekli kayıt defteri; çoklu pod farkındalığına sahiptir.

**DLQ** — Ölü mektup kuyruğu (Dead-letter queue). Başarısız bildirimler manuel inceleme için buraya düşer.

**DTO** — Veri Aktarım Nesnesi (Data Transfer Object). Bir RPC metodu tarafından döndürülen tiplenmiş veri yapısı.

## E {#e}

**Ekosistem (Ecosystem)** — Üst düzey proje yapılandırması (`omnitron.config.ts`). Uygulamaları, yığınları, denetimi ve altyapıyı listeler.

**Edge** — Kullanıcılara yakın kısa ömürlü istekler için tasarlanmış çalışma zamanları (Cloudflare Workers, Deno Deploy). Omnitron daemon tarafından desteklenmez (yalnızca Node).

**Olay veriyolu (Event-bus)** — Servisler arası olay dağıtımı. `titan-events` süreç içi bir veriyolu sunar; `titan-notifications` süreçler arası kalıcı teslimat ekler.

## F {#f}

**Fan-out mimarisi** — Üretim yapısı: JWT ve Redis oturum kayıt defterini paylaşan bir kimlik uygulaması + N uzman uygulama.

**`<Field>`** — Prism'in RHF'ye bağlı form alanı ad alanı (`Field.Text`, `Field.Select`, …); `zodResolver` ve isteğe bağlı yerelleştirilmiş `<SchemaProvider>` doğrulama oluşturucuları ile eşleştirilir.

**Filo (Fleet)** — Takma adla (alias) adreslenen uzak daemon envanteri. **Kümeden (cluster)** ayrıdır (küme lider seçimi ekler).

**`forFeature(...)`** — `forRoot` sonrasında özellik bazlı ek yapılandırmalar (repolar, göstergeler, adlandırılmış istemciler) ekleyen modül fabrikası.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — Üst düzey modül fabrikası. Senkron ve asenkron yapılandırma.

**`forWorker(...)`** — İşçi (worker) pod'u için (üretici pod'a karşılık) `titan-notifications`'a özgü fabrika.

## G {#g}

**Gateway** — Omnitron ile birlikte gelen OpenResty/Lua ters vekil sunucusu (reverse proxy). Yığın bazında sağlanır; Lua bakım modunu destekler.

**Sözlük (Glossary)** — Bu sayfa.

## H {#h}

**Sağlık yoklaması (Health probe)** — Servisin durumunu döndüren Canlılık/Hazırlık (Live/Ready) kontrolü. `titan-health` göstergeleri tarafından desteklenir.

**Kanca (Hook)** — `IAppDefinition` / `IProcessEntry` üzerinde tanımlanan yaşam döngüsü geri çağrısı (`beforeStart`, `afterStart`, `onHealthCheck` vb.).

## I {#i}

**Altyapı alt sistemi (Infrastructure subsystem)** — Omnitron'un Postgres / Redis / S3 / özel konteynerler için bildirimsel (declarative) kaynak sağlayıcısı.
→ [Altyapı](../omnitron/infrastructure.md)

**`@Inject(token)`** — Bir parametreyi veya özelliği token tabanlı çözümleme için işaretleyen DI dekoratörü.

**`@Injectable()`** — Bir sınıfı DI ile örneklendirilebilir olarak işaretleyen sınıf dekoratörü.

**`IProcessEntry`** — `defineSystem` içindeki süreç bazlı belirtim. Tam olarak bir alt sürece (fork) dönüşür (veya `instances > 1` ise N adet).

## J {#j}

**JWKS** — JSON Web Key Set. RS256 JWT'lerini doğrulamak için kullanılan açık anahtarlar; URL üzerinden döndürülür.

**JWT** — JSON Web Token. Varsayılan kimlik doğrulama bilgisi.

## K {#k}

**Kb** — `omnitron kb mcp` komutuna güç veren bilgi tabanı (knowledge-base) çerçevesi.
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` içinde gelen Kysely + eklentileri — RLS, yumuşak silme (soft-delete), zaman damgaları, denetim (audit).

## L {#l}

**L1 / L2 önbellek** — İki katmanlı önbellek: L1 süreç içi (LRU/LFU), L2 Redis içinde (kalıcı).

**Lider seçimi (Leader election)** — Küme modu için PostgreSQL kiralama (lease) tabanlı koordinasyon (`discovery: 'postgres'`, `leaseTtlMs` varsayılan 15 sn, `heartbeatInterval` varsayılan 2 sn).

**Yaşam döngüsü (Lifecycle)** — `onInit` → `onStart` → `onStop` → `onDestroy` (sağlayıcılarda `onInit`/`onDestroy`; `@Module` sınıflarında ve `Application` kancalarında `onStart`/`onStop`).

**Logger** — pino tabanlı yapılandırılmış günlükleyici (logger); yerleşik modül.

**Lua bakım bayrağı (Lua maintenance flag)** — Redis'te gateway düzeyinde anahtar; yeniden başlatma olmadan bakım sayfasıyla birlikte 503 döndürmek için değiştirilir.

**Lumen** — Belge derleyici ve yayınlama sistemi (`@omnitron-dev/lumen`, `lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Lumen genel bakış](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Yapay zeka ajanlarının araçları keşfetmesi ve çağırması için standart. Omnitron'un MCP sunucusu 60 tiplenmiş araç sunar (49 daemon aracı + 11 KB aracı).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — İkili (binary) serileştirme formatı. Netron'un varsayılan ağ (wire) formatıdır; Date / Map / Set / BigInt / Error tiplerini korur.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Takılabilir çağrı bazlı kanca. Üç aşamalıdır: istek öncesi (pre-request) / yanıt sonrası (post-response) / hata (error).
→ [Middleware](../frontend/netron/middleware.md)

**Modül (Module)** — Bir bileşim birimi. `@Module({...})` dekoratörlü sınıf. Sağlayıcıları (providers), içe aktarmaları (imports) ve dışa aktarmaları (exports) bildirir.

**Modül-işçi modu (Module-worker mode)** — Her `IProcessEntry` öğesinin yalnızca o sürecin modül dosyasını içe aktaran ayrı bir alt süreç (fork) olduğu uygulama bazlı başlatma modu. **Klasik mod (classic mode)** ile karşılaştırın.

## N {#n}

**Nexus** — Titan'ın kullandığı özel DI konteyneri. Sınıf-token tabanlıdır; bağlamsal enjeksiyonu destekler.

**Netron** — Titan'ın RPC katmanı. Dört aktarım protokolü üzerinden aynı `@Service`. → [Netron](../titan/netron)

**Node (Düğüm)** — Bir Node.js süreci VEYA bir filo düğümü (makine). Bağlama göre ayırt edilir.

**`NodeInfo`** — Discovery'nin düğüm bazlı üstverisi: kimlik (ID), adres, servisler, zaman damgası.

## O {#o}

**`OmnitronDaemon`** — Daemon'ın birincil RPC servisi. 32 metot: start/stop/restart/scale/inspect/watch/vb.
→ [Servisler referansı](../omnitron/services-reference.md)

**Operatör (Operator)** — Platformu CLI / konsol / MCP aracılığıyla yöneten insan / ajan. Ayrıca: orta düzey RBAC rolü (`viewer < operator < admin`).

**Orkestratör (Orchestrator)** — Daemon içinde uygulama bazlı başlatmayı yöneten alt sistem (bootstrap yükleyicisi, ts-compiler, dosya izleyici, bağımlılık çözücü, …).
→ [Orkestratör](../omnitron/orchestrator.md)

## P {#p}

**P2C** — İki seçim gücü (Power-of-two-choices) yük dengeleme. Rastgele 2 işçi seçer; daha az yüklü olana yönlendirir. Neredeyse optimum denge sağlar.

**PaaS** — Hizmet Olarak Platform (Platform-as-a-Service). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Metotlar üzerindeki yaşam döngüsü dekoratörleri.

**`@Process()`** — Bir sınıfı `titan-pm` işçi süreci olarak işaretler.

**`@Public()`** — Bir metodu Netron üzerinde dışa açar (core); kimlik doğrulama atlama işaretçisi (titan-auth); işçi IPC işaretçisi (titan-pm). Üç dekoratör, farklı etkiler — içe aktarma (import) kaynağına göre ayırt edilir.

**Temel Katman (Pillar)** — Yığının en üst düzey katmanı: Titan, Netron, Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Prism bileşenleri için kök sağlayıcı; MUI temasını, snackbar'ı vb. kurar.

## Q {#q}

**Sorgu önbelleği (Query cache)** — netron-react'in QueryCache üzerine kurulu React farkındalıklı önbelleği. `useQuery` / `useMutation` kancalarına güç verir.

## R {#r}

**RBAC** — Rol Tabanlı Erişim Kontrolü (Role-Based Access Control). Üç yerleşik rol: viewer, operator, admin.

**Uzlaştırıcı (Reconciler)** — Altyapı alt sisteminin döngüsü: bildirilen servisler ile mevcut konteynerleri karşılaştırır; oluşturur / yeniden oluşturur / yeniden başlatır / kaldırır.

**RLS** — Satır Düzeyinde Güvenlik (Row-Level Security). Postgres özelliği; `titan-database`'in Kysera eklentisi kiracı yalıtımını SQL katmanında uygular.

**Route (Rota)** — RPC'de: karşılığı yoktur (servisler URL'lere değil metotlara sahiptir). Web uygulamasında: react-router-dom yolu.

## S {#s}

**Sandbox** — Bağlam bazlı yalıtılmış DI kapsamı. Çok kiracılı istek işleme için kullanılır.

**Şema farkındalıklı form (Schema-aware form)** — Prism'in `<SchemaProvider>` + `<Field>` deseni. Şema; girdi türünü, zorunluluk durumunu ve kısıtlamaları belirler.

**Servis (Service)** — `@Service('name@version')` dekoratörüne sahip sınıf. Netron üzerinden `@Public()` metotlarını dışa açar.

**Servis tanımlayıcısı (Service descriptor)** — Bir servis hakkındaki çalışma zamanı üstverisi: ad, sürüm, metotlar, şemalar. `getServiceDescriptor` tarafından döndürülür.

**Oturum (Session)** — Kullanıcı kimlik doğrulama oturumu. Kimliği Redis'te `omni:session:{sid}` altında saklanır; silme işlemiyle anında iptal edilir.

**Yığın (Stack)** — Bir projedeki adlandırılmış ortam (dev / staging / prod). Her birinin kendi altyapı geçersiz kılmaları olabilir.

**Stale-while-revalidate** — Önbellek stratejisi: bayatlamış veriyi sun ve arka planda yenile. Bu addaki `titan-cache` seçenekleri tanımlanmıştır ancak mevcut uygulaması tarafından kullanılmamaktadır.

## T {#t}

**TTL** — Yaşam süresi (Time-to-live). Önbellek girişleri, oturum kayıtları ve keşif nabız sinyalleri için kullanılır.

**`titan-X`** — Ayrı olarak kurulabilen resmi çalışma alanı paketi (ör. `titan-auth`, `titan-cache`).

**Topoloji (Topology)** — Süreçler arası servis ağını (service mesh) kontrol eden süreç bazlı `expose` / `access` bildirimi.

**Aktarım (Transport)** — İletişim protokolü/formatı. Netron dört tanesini konuşur: HTTP, WS, TCP, Unix.

**Eğitim (Tutorial)** — 6 adımlı rehberli anlatım.
→ [Eğitim](../tutorial)

## U {#u}

**Unix soketi (Unix socket)** — Yerel IPC mekanizması. Omnitron daemon'ın varsayılan yönetim düzlemi (`~/.omnitron/daemon.sock`).

**Çalışma süresi çubuğu (Uptime bar)** — Web uygulamasında düğüm başına 90 günlük yeşil/sarı/kırmızı görselleştirme.

## V {#v}

**`@Validate({ input: schema })`** — Metot gövdesinden önce bir zod şeması çalıştıran dekoratör. Geçersiz girdi `Errors.validation` hatası fırlatır.

**İzleyici (Viewer)** — En düşük RBAC rolü. Salt okunur: listeleme / inceleme / durum / metrikler / sağlık / günlükler.

## W {#w}

**WAL** — Write-Ahead Log (İleri Yazmalı Günlük). Kalıcı ara belleğe alma
için `titan-telemetry-relay` tarafından kullanılır.

**Worker pool** — P2C yük dengelemeli çoklu örnek süreç grubu;
`titan-pm` tarafından yönetilir.

## Z {#z}

**Zod** — Şema kütüphanesi. Doğrulama, yapılandırma ve sözleşme
türleri için her yerde kullanılır. `@omnitron-dev/titan/validation`
üzerinden yeniden dışa aktarılır.

**Zero codegen** — Yığının ayırt edici özelliği: sunucu ile
istemci arasında üretilmiş kod bulunmaz; tek doğruluk kaynağı
TypeScript derleyicisidir.

## Ayrıca bakınız {#see-also}

- [Paket referansı](./packages.md) — her bir npm paketi
- [Mimari](../foundations/architecture.md) — neyin nereye oturduğu
- [Karşılaştırma](../comparison.md) — alternatifler bağlamında terimler
