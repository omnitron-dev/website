---
sidebar_position: 2
id: "tr/reference/glossary"
slug: "/tr/docs/reference/glossary"
title: "Sözlük"
description: "Yığın genelinde kullanılan tüm terimler ve çapraz referanslar."
locale: "tr"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# Sözlük {#glossary}

Yığın genelinde kullanılan terimler. Çapraz referanslıdır; ayrıntılı
sayfa için ilgili bağlantıya tıklayın.

## A {#a}

**Application** — `Application.create(module, options)` tarafından
oluşturulan kök Titan nesnesi. DI konteynerine, Netron aktarım (transport)
katmanlarına ve yaşam döngüsü kancalarına sahiptir.
→ [Application](../titan/application)

**`@Auth(opts)`** — Bir Netron RPC çağrısını rol/izin/politika
bazında kısıtlayan `@omnitron-dev/titan/decorators` kaynaklı metot dekoratörü.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` ayrıca
`@RequireAuth` / `@RequireRole` dekoratörlerini sağlar.)
→ [Netron kimlik doğrulaması](../titan/netron/authentication.md)

**`AuthenticationClient`** — Tarayıcı taraflı kimlik doğrulama durum yöneticisi
(`@omnitron-dev/netron-browser` içinden): token'ları saklar,
otomatik yeniler ve sekmeler arasında senkronize eder.
→ [netron-browser kimlik doğrulaması](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm`'in yerleşik worker havuzu ölçekleyicisi.
CPU / kuyruk derinliği / bellek kullanımına göre `instances` değerini ayarlar.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Yeniden deneme girişimleri arasındaki üstel bekleme süresi.
`computeBackoff()` paylaşılan temel işlevdir.

**`BackendPool`** — Çoklu backend RPC istemcisi; çağrıları
servis adı desenine göre farklı Netron sunucularına yönlendirir.
→ [Çoklu backend](../frontend/netron/multi-backend.md)

**Block** — Üst düzey Prism bileşeni — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism blokları](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` işlevini dışa aktaran uygulama bazlı
giriş noktası. Orkestratör, bir uygulamanın süreç topolojisini öğrenmek için
bunu içe aktarır.
→ [Yapılandırma](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` için `[service, method, args]`.
Argümanlar derin eşitlik (deep-equal) ile karşılaştırılır.

**`@Cacheable`** — Bir metodun dönüş değerini `titan-cache` içinde önbelleğe alır.

**`cuid`** — Çakışmaya dayanıklı, URL güvenli kimlik (ID) üreticisi.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Ardışık N başarısızlıktan sonra devreyi açar;
bekleme (cooldown) süresi boyunca hızlı başarısızlık (fail-fast) döndürür.
Tek bir yoklama (probe) ile yarı açık (half-open) duruma geçer.
→ [Tarayıcı istemcisi / Akıcı HTTP arayüzü](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Tek bir fork'un tüm bootstrap sürecini baştan sona
çalıştırdığı uygulama bazlı başlatma modu. **Module-worker mode** ile karşılaştırın.

**Cluster** — Lider seçimi + durum çoğaltmasına sahip Omnitron
daemon kümesi. **Fleet** kavramından farklıdır (lider seçimi yoktur).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Kısa ömürlü erişim token'ını uzun ömürlü yenileme token'ı
kimliğine HMAC ile bağlayan JWT claim'i. Yenileme zinciri döndürüldüğünde
erişim token'ını anında geçersiz kılar.

**Codegen** — Sunucu ile istemci arasındaki çeviri adımı (ör.
OpenAPI → TS, protobuf → TS). Bu yığın **sıfır** codegen kullanır.

**Container** — DI kayıt defteri; sağlayıcıları çözümler ve önbelleğe alır.
Nexus temel yapısı üzerine kuruludur.

**Container identity check** — Bir uygulamanın modülleri tarafından
içe aktarılan `Container` sınıfının fiziksel olarak daemon'daki sınıfla
aynı olmasını sağlayan başlatma (boot-time) koruması. Farklı sürümler
gizemli hatalar yerine açık bir hata üretir.

**Contextual injection** — Aynı DI token'ı için istek bağlamına göre
farklı sağlayıcıların seçilmesi (çok kiracılı, çok ortamlı yapılar).

**Contract** — TypeScript servis arayüzü. Sunucu ile istemci
arasındaki sözleşme.

## D {#d}

**Daemon** — Uzun süre çalışan Omnitron gözetim (supervisor) süreci.
Her zaman çalışır durumdadır; diğer her şey (CLI, web uygulaması) geçicidir.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript meta veri sözdizimi. `@Service`,
`@Public`, `@Inject` vb. DI + Netron gramerini yönlendirir.
→ [Dekoratör kataloğu](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` içinde ekosistemi
(uygulamalar, yığınlar, altyapı, gözetim) bildiren fonksiyon.

**`defineSystem(definition)`** — Uygulama bazlı `bootstrap.ts` içinde
süreç topolojisini (`IProcessEntry[]`) bildiren fonksiyon.

**DI** — Bağımlılık enjeksiyonu (Dependency Injection). Konteyner,
yapıcı metot veya `@Inject(token)` aracılığıyla bildirilen bağımlılıkları çözümler.

**Discovery** — Servis keşfi temel yapısı (`titan-discovery`).
Kalp atışı (heartbeat) destekli, Redis tabanlı kayıt defteri; çoklu pod uyumludur.

**DLQ** — Dead-letter queue (ölü mektup kuyruğu). Başarısız bildirimler
manuel inceleme için buraya düşer.

**DTO** — Data Transfer Object (Veri Transfer Nesnesi). Bir RPC metodu
tarafından döndürülen tipli veri yapısı.

## E {#e}

**Ecosystem** — Üst düzey proje yapılandırması (`omnitron.config.ts`).
Uygulamaları, yığınları, gözetimi ve altyapıyı listeler.

**Edge** — Kullanıcılara yakın çalışan, kısa ömürlü istekler için tasarlanmış
çalışma zamanları (Cloudflare Workers, Deno Deploy). Omnitron daemon
tarafından desteklenmez (yalnızca Node).

**Event-bus** — Servisler arası olay dağıtımı. `titan-events`
süreç içi bir veri yolu sunar; `titan-notifications` ise süreçler arası
kalıcı teslimat ekler.

## F {#f}

**Fan-out architecture** — Üretim mimarisi: JWT + Redis oturum kayıt
defterini paylaşan bir kimlik uygulaması + N adet uzmanlaşmış uygulama.

**`<Field>`** — `zodResolver` ve isteğe bağlı yerelleştirilmiş `<SchemaProvider>`
doğrulama oluşturucularıyla eşleştirilmiş, Prism'in RHF'ye bağlı form alanı
ad alanı (`Field.Text`, `Field.Select`, …).

**Fleet** — Takma adla (alias) adreslenen uzak daemon envanteri.
**Cluster** yapısından farklıdır (cluster lider seçimi ekler).

**`forFeature(...)`** — `forRoot` sonrasında ek özellik bazlı
yapılandırmalar (depolar, göstergeler, adlandırılmış istemciler) ekleyen
modül fabrikası.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Üst düzey modül fabrikası. Senkron ve asenkron yapılandırma.

**`forWorker(...)`** — Worker pod'u için `titan-notifications`'a özgü
fabrika (üretici pod'una karşılık).

## G {#g}

**Gateway** — Omnitron ile birlikte sunulan OpenResty/Lua ters proxy'si.
Yığın (stack) başına sağlanır; Lua bakım modunu destekler.

**Glossary** — Bu sayfa.

## H {#h}

**Health probe** — Servisin durumunu döndüren Canlılık/Hazırlık (Live/Ready)
kontrolü. `titan-health` göstergeleri tarafından desteklenir.

**Hook** — `IAppDefinition` / `IProcessEntry` üzerinde bildirilen
yaşam döngüsü geri çağrısı (`beforeStart`, `afterStart`, `onHealthCheck` vb.).

## I {#i}

**Infrastructure subsystem** — Omnitron'un Postgres / Redis / S3 /
özel konteynerler için bildirimsel kaynak sağlayıcısı (provisioner).
→ [Altyapı](../omnitron/infrastructure.md)

**`@Inject(token)`** — Bir parametreyi veya özelliği token tabanlı
çözümleme için işaretleyen DI dekoratörü.

**`@Injectable()`** — Bir sınıfı DI ile örneklendirilebilir olarak
işaretleyen sınıf dekoratörü.

**`IProcessEntry`** — `defineSystem` içindeki süreç bazlı belirtim.
Tam olarak bir fork'a (veya `instances > 1` ise N fork'a) dönüşür.

## J {#j}

**JWKS** — JSON Web Key Set. RS256 JWT'lerini doğrulamak için kullanılan
açık anahtarlar; URL üzerinden döndürülür (rotate edilir).

**JWT** — JSON Web Token. Varsayılan kimlik doğrulama kimlik bilgisi.

## K {#k}

**Kb** — `omnitron kb mcp` komutuna güç veren bilgi tabanı çatısı.
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` içinde gelen Kysely + eklentileri —
RLS, yumuşak silme (soft-delete), zaman damgaları, denetim (audit).

## L {#l}

**L1 / L2 cache** — İki katmanlı önbellek: L1 süreç içi (LRU/LFU),
L2 Redis içinde (kalıcı).

**Leader election** — Küme (cluster) modu için PostgreSQL kiralama (lease)
tabanlı koordinasyon (`discovery: 'postgres'`, `leaseTtlMs` varsayılan 15 sn,
`heartbeatInterval` varsayılan 2 sn).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (sağlayıcılarda `onInit`/`onDestroy`; `@Module` sınıflarında ve `Application` kancalarında `onStart`/`onStop`).

**Logger** — pino tabanlı yapılandırılmış günlük kaydedici (logger); yerleşik modül.

**Lua maintenance flag** — Redis'teki gateway düzeyinde geçiş bayrağı;
yeniden başlatma olmadan bakım sayfasıyla 503 döndürmek için değiştirilir.

**Lumen** — Belge derleyici ve yayınlama sistemi (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Lumen genel bakış](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Yapay zeka ajanlarının araçları keşfetmesi
ve çağırması için standart. Omnitron'un MCP sunucusu 62 tipli araç sunar
(51 daemon aracı + 11 KB aracı).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — İkili (binary) serileştirme formatı. Netron'un varsayılan
aktarım formatıdır; Date / Map / Set / BigInt / Error tiplerini korur.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Takılabilir çağrı bazlı kanca. Üç aşama:
is­tek öncesi (pre-request) / yanıt sonrası (post-response) / hata (error).
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Bir bileşim birimi. `@Module({...})` içeren sınıf.
Sağlayıcıları + içe aktarımları + dışa aktarımları bildirir.

**Module-worker mode** — Her `IProcessEntry` öğesinin yalnızca o sürecin
modül dosyasını içe aktaran ayrı bir fork olduğu uygulama bazlı başlatma modu.
**Classic mode** ile karşılaştırın.

## N {#n}

**Nexus** — Titan'ın kullandığı özel DI konteyneri. Sınıf token'ı
tabanlıdır; bağlamsal enjeksiyonu destekler.

**Netron** — Titan'ın RPC düzlemi. Dört aktarım katmanı üzerinden aynı `@Service`.
→ [Netron](../titan/netron)

**Node** — Bir Node.js süreci VEYA bir filo düğümü (makine).
Bağlama göre ayırt edilir.

**`NodeInfo`** — Discovery'nin düğüm bazlı meta verisi: ID, adres,
servisler, zaman damgası.

## O {#o}

**`OmnitronDaemon`** — Daemon'ın birincil RPC servisi.
32 metot: start/stop/restart/scale/inspect/watch/vb.
→ [Servis referansı](../omnitron/services-reference.md)

**Operator** — Platformu CLI / konsol / MCP aracılığıyla yöneten insan / ajan.
Ayrıca: orta düzey RBAC rolü (`viewer < operator < admin`).

**Orchestrator** — Uygulama bazlı başlatmayı yöneten daemon içi alt sistem
(bootstrap yükleyici, ts-derleyici, dosya izleyici, bağımlılık çözümleyici, …).
→ [Orkestratör](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices (iki seçim gücü) yük dengeleme. Rastgele 2
worker seçer; daha az yüklü olana gönderir. Neredeyse optimum denge sağlar.

**PaaS** — Platform-as-a-Service (Hizmet Olarak Platform). Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Metotlar üzerindeki yaşam döngüsü
dekoratörleri.

**`@Process()`** — Bir sınıfı `titan-pm` worker süreci olarak işaretler.

**`@Public()`** — Netron üzerinde bir metodu dışa açar (core);
kimlik doğrulama atlama işaretçisi (titan-auth); worker IPC işaretçisi (titan-pm).
Üç dekoratör, farklı etkiler — içe aktarma kaynağına göre ayırt edilir.

**Pillar** — Yığının en üst düzey katmanı: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Prism bileşenleri için kök sağlayıcı;
MUI temasını, snackbar'ı vb. kurar.

## Q {#q}

**Query cache** — `netron-react`'in `QueryCache` üzerine kurulu React uyumlu
önbelleği. `useQuery` / `useMutation` kancalarına güç verir.

## R {#r}

**RBAC** — Role-Based Access Control (Rol Tabanlı Erişim Kontrolü). Üç yerleşik rol:
viewer, operator, admin.

**Reconciler** — Altyapı alt sisteminin döngüsü: bildirilen servisler ile
gerçek konteynerleri karşılaştırır; oluştur / yeniden oluştur / yeniden başlat /
kaldır işlemlerini yürütür.

**RLS** — Row-Level Security (Satır Düzeyi Güvenlik). Postgres özelliği;
`titan-database`'in Kysera eklentisi SQL katmanında kiracı (tenant) izolasyonunu
zorunlu kılar.

**Route** — RPC'de: hiçbir şey (servisler URL'lere değil, metotlara sahiptir).
Web uygulamasında: react-router-dom yolu.

## S {#s}

**Sandbox** — Bağlam bazlı izole edilmiş DI kapsamı. Çok kiracılı
istek işleme için kullanılır.

**Schema-aware form** — Prism'in `<SchemaProvider>` + `<Field>`
deseni. Şema, girdi tipini, zorunluluğu ve kısıtlamaları belirler.

**Service** — `@Service('name@version')` içeren sınıf. Netron üzerinden
`@Public()` metotlarını dışa açar.

**Service descriptor** — Bir servis hakkında çalışma zamanı meta verileri:
ad, sürüm, metotlar, şemalar. `getServiceDescriptor` tarafından döndürülür.

**Session** — Kullanıcı kimlik doğrulama oturumu. ID değeri Redis'te
`omni:session:{sid}` altında saklanır; silme işlemiyle anında iptal edilir.

**Stack** — Bir projedeki adlandırılmış ortam (dev / staging / prod).
Her birinin kendi altyapı geçersiz kılmaları (override) olabilir.

**Stale-while-revalidate** — Önbellek stratejisi: eski (stale) veriyi sunarken
arka planda yeniler. Bu ada sahip `titan-cache` seçenekleri bildirilmiştir ancak
mevcut uygulaması tarafından henüz kullanılmamaktadır.

## T {#t}

**TTL** — Time-to-live (Yaşam süresi). Önbellek girdileri, oturum
kayıtları ve keşif kalp atışları için kullanılır.

**`titan-X`** — Ayrı olarak kurulabilen resmi çalışma alanı paketi (ör.
`titan-auth`, `titan-cache`).

**Topology** — Süreçler arası servis ağını kontrol eden,
süreç bazlı `expose` / `access` bildirimi.

**Transport** — İletişim protokolü (wire format). Netron dört tanesini konuşur:
HTTP, WS, TCP, Unix.

**Tutorial** — 6 adımlı rehberli anlatım.
→ [Öğretici](../tutorial)

## U {#u}

**Unix socket** — Yerel IPC mekanizması. Omnitron daemon'ının
varsayılan yönetim düzlemi (`~/.omnitron/daemon.sock`).

**Uptime bar** — Web uygulamasında düğüm başına 90 günlük yeşil/sarı/kırmızı
görselleştirme.

## V {#v}

**`@Validate({ input: schema })`** — Metot gövdesinden önce bir zod şemasını
çalıştıran dekoratör. Hatalı girdi `Errors.validation` fırlatır.

**Viewer** — En düşük RBAC rolü. Salt okunur: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log (Önden Yazmalı Günlük). Kalıcı ara belleğe alma için
`titan-telemetry-relay` tarafından kullanılır.

**Worker pool** — P2C yük dengelemeli çoklu örnekli süreç grubu;
`titan-pm` tarafından yönetilir.

## Z {#z}

**Zod** — Şema kütüphanesi. Doğrulama, yapılandırma ve sözleşme tipleri
için her yerde kullanılır. `@omnitron-dev/titan/validation` üzerinden
yeniden dışa aktarılır.

**Zero codegen** — Yığının ayırt edici özelliği: sunucu ile istemci
arasında üretilmiş kod yoktur; tek doğruluk kaynağı TypeScript
derleyicisidir.

## Ayrıca bakınız {#see-also}

- [Paket referansı](./packages.md) — her bir npm paketi
- [Mimari](../foundations/architecture.md) — neyin nereye yerleştiği
- [Karşılaştırma](../comparison.md) — alternatifler bağlamında terimler
