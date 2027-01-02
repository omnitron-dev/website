---
sidebar_position: 2
id: "tr/reference/glossary"
slug: "/tr/docs/reference/glossary"
title: "Sözlük"
description: "Yığın genelinde kullanılan tüm terimler ve çapraz referansları."
locale: "tr"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# Sözlük {#glossary}

Yığın genelinde kullanılan terimler. Çapraz referanslıdır; daha ayrıntılı
sayfaya gitmek için tıklayın.

## A {#a}

**Application** — `Application.create(module, options)` ile oluşturulan
kök Titan nesnesi. DI konteynerine, Netron aktarım katmanlarına (transport)
ve yaşam döngüsü kancalarına (hook) sahiptir.
→ [Application](../titan/application)

**`@Auth(opts)`** — `@omnitron-dev/titan/decorators` paketinden gelen ve
bir Netron RPC çağrısını rol/izin/ilke (policy) temelinde kısıtlayan
metot dekoratörü. `@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth`
ayrıca `@RequireAuth` / `@RequireRole` dekoratörleri sağlar.)
→ [Netron kimlik doğrulaması](../titan/netron/authentication.md)

**`AuthenticationClient`** — Tarayıcı tarafı kimlik doğrulama durum
yöneticisi (`@omnitron-dev/netron-browser` paketinden): token'ları saklar,
otomatik yeniler, sekmeler arasında senkronize eder.
→ [netron-browser kimlik doğrulaması](../frontend/netron/auth.md)

**Autoscaler** — `titan-pm`'in yerleşik worker havuzu ölçekleyicisi.
CPU / kuyruk derinliği / bellek kullanımına göre `instances` değerini ayarlar.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Yeniden deneme girişimleri arasındaki üstel gecikme.
`computeBackoff()` paylaşılan temel ilkedir.

**`BackendPool`** — Gecikmeli (lazy) backend başlatma, sağlık/boşaltma
(draining) durumu ve yaşam döngüsü için `MultiBackendClient`
(`createMultiBackendClient`) tarafından kullanılan temel bağlantı havuzu
yöneticisi (`MultiBackendClient`, `ServiceRouter` aracılığıyla servis adı
desenine göre çağrıları Netron sunucularına yönlendirir).
→ [Çoklu backend](../frontend/netron/multi-backend.md)

**Block** — Üst düzey Prism bileşeni — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, vb.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism blokları](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` ifadesini dışa aktaran uygulama
başına giriş noktası. Orkestratör, bir uygulamanın süreç topolojisini
öğrenmek için bunu içe aktarır.
→ [Yapılandırma](../omnitron/configuration.md)

## C {#c}

**Cache key** — `useQuery` için `[service, method, args]` önbellek anahtarı.
Argümanlar derin eşitlik (deep-equal) ile karşılaştırılır.

**`@Cacheable`** — Bir metodun dönüş değerini `titan-cache` içinde önbelleğe
alır (memoise).

**`cuid`** — Çakışmaya dayanıklı, URL güvenli kimlik (ID) üreticisi.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Ardışık N hatadan sonra devreyi açar; bekleme
(cooldown) süresi boyunca hızlı hata verir (fail-fast). Tek bir yoklama
(probe) ile yarı açık duruma geçer.
→ [Tarayıcı istemcisi / Akıcı HTTP arayüzü](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — `bootstrap` / `defineSystem()` olmadan tek bir
bağımsız betiği çatallayan (fork) eski uygulama başlatma modu
(`mode: 'classic'`, `entry.script`). `defineSystem()` yükleyip süreç
başına ve havuzlanmış worker'ları denetleyen **bootstrap mode**
(`mode: 'bootstrap'`, `entry.bootstrap`) ile karşılaştırın.

**Cluster** — Lider seçimi (leader election) ve durum replikasyonu
içeren Omnitron daemon kümesi. **Fleet** kavramından farklıdır (seçim
yoktur).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Kısa ömürlü bir erişim (access) token'ını HMAC aracılığıyla
uzun ömürlü bir yenileme (refresh) token kimliğine bağlayan JWT talebi
(claim). Yenileme zinciri döndürüldüğünde (rotate) erişim token'ını anında
geçersiz kılar.

**Codegen** — Sunucu ile istemci arasındaki çeviri adımı (ör. OpenAPI → TS,
protobuf → TS). Bu yığın **sıfır** codegen kullanır.

**Container** — DI kayıt defteri; sağlayıcıları (provider) çözümler ve
önbelleğe alır. Nexus temel ilkesi üzerine kuruludur.

**Container identity check** — Bir uygulamanın modülleri tarafından içe
aktarılan `Container` sınıfının fiziksel olarak daemon'ınkiyle aynı sınıf
olduğunu doğrulayan başlatma zamanı koruması. Farklı sürümler gizemli
hatalar yerine açık bir hata üretir.

**Contextual injection** — Aynı DI token'ı, istek bağlamına göre seçilen
farklı sağlayıcılar (çok kiracılı, çok ortamlı).

**Contract** — TypeScript servis arayüzü. Sunucu ile istemci arasındaki
sözleşme.

## D {#d}

**Daemon** — Uzun süre çalışan Omnitron gözetmen (supervisor) süreci.
Her zaman açıktır; diğer her şey (CLI, web uygulaması) geçicidir.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript meta veri sözdizimi. `@Service`, `@Public`,
`@Inject`, vb. DI + Netron gramerini yönlendirir.
→ [Dekoratör kataloğu](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Ekosistemi (uygulamalar, yığınlar,
altyapı, gözetim) bildiren `omnitron.config.ts` içindeki fonksiyon.

**`defineSystem(definition)`** — Süreç topolojisini (`IProcessEntry[]`)
bildiren uygulama başına `bootstrap.ts` içindeki fonksiyon.

**DI** — Dependency injection (Bağımlılık enjeksiyonu). Konteyner,
yapıcı metot (constructor) veya `@Inject(token)` ile bildirilen
bağımlılıkları çözümler.

**Discovery** — Servis keşfi temel ilkesi (`titan-discovery`).
Heartbeat mekanizmalı, Redis destekli kayıt defteri; çoklu pod (multi-pod)
uyumludur.

**DLQ** — Dead-letter queue (Ölü mektup kuyruğu). Başarısız bildirimler
manuel inceleme için buraya düşer.

**DTO** — Data Transfer Object (Veri Aktarım Nesnesi). Bir RPC metodu
tarafından döndürülen tipli veri yapısı.

## E {#e}

**Ecosystem** — Üst düzey proje yapılandırması (`omnitron.config.ts`).
Uygulamaları, yığınları (stack), gözetimi (supervision) ve altyapıyı listeler.

**Edge** — Kullanıcılara yakın kısa ömürlü istekler için tasarlanmış
çalışma zamanları (Cloudflare Workers, Deno Deploy). Omnitron daemon
tarafından desteklenmez (yalnızca Node).

**Event-bus** — Servisler arası olay dağıtımı. `titan-events` süreç içi
bir veri yolu (bus) sunar; `titan-notifications` süreçler arası kalıcı
teslimat ekler.

## F {#f}

**Fan-out architecture** — Üretim yapısı: bir kimlik (identity)
uygulaması + JWT ve Redis oturum kayıt defterini paylaşan N adet uzman
uygulama.

**`<Field>`** — Prism'in RHF'ye bağlı form alanı ad alanı (`Field.Text`,
`Field.Select`, …); `zodResolver` ve isteğe bağlı `<SchemaProvider>`
yerelleştirilmiş doğrulama oluşturucularıyla birlikte kullanılır.

**Fleet** — Takma adla (alias) adreslenen uzak daemon envanteri.
(Lider seçimi ekleyen) **cluster** yapısından ayrıdır.

**`forFeature(...)`** — `forRoot` sonrasında özellik başına ek
yapılandırma (repo'lar, göstergeler, adlandırılmış istemciler) ekleyen
modül fabrikası.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Üst düzey modül fabrikası. Senkron ve asenkron yapılandırma.

**`forWorker(...)`** — Worker pod'una yönelik (`producer` pod'unun
aksine) `titan-notifications`'a özgü fabrika.

## G {#g}

**Gateway** — Omnitron ile birlikte gelen OpenResty/Lua ters proxy'si
(reverse proxy). Yığın başına sağlanır; Lua bakım modunu destekler.

**Glossary** — Bu sayfa.

## H {#h}

**Health probe** — Servisin durumunu döndüren Canlılık/Hazırlık
(Live/Ready) kontrolü. `titan-health` göstergeleriyle çalışır.

**Hook** — `IAppDefinition` / `IProcessEntry` üzerinde bildirilen yaşam
döngüsü geri çağrısı (`beforeStart`, `afterStart`, `onHealthCheck`, vb.).

## I {#i}

**Infrastructure subsystem** — Omnitron'un Postgres / Redis / S3 / özel
konteynerler için bildirimsel (declarative) sağlayıcısı.
→ [Altyapı](../omnitron/infrastructure.md)

**`@Inject(token)`** — Bir parametreyi veya özelliği token tabanlı
çözümleme için işaretleyen DI dekoratörü.

**`@Injectable()`** — Bir sınıfı DI tarafından örneklenebilir
(instantiable) olarak işaretleyen sınıf dekoratörü.

**`IProcessEntry`** — `defineSystem` içindeki süreç başına belirtim.
Tam olarak bir çatal (fork) oluşturur (veya `instances > 1` ise N adet).

## J {#j}

**JWKS** — JSON Web Key Set. RS256 JWT'leri doğrulamak için kullanılan
açık anahtarlar; URL üzerinden döndürülür (rotate).

**JWT** — JSON Web Token. Varsayılan kimlik doğrulama bilgisi.

## K {#k}

**Kb** — `omnitron kb mcp` komutuna güç veren bilgi tabanı
(knowledge-base) çerçevesi.
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` içinde gelen Kysely + eklentiler — RLS,
yumuşak silme (soft-delete), zaman damgaları, denetim (audit).

## L {#l}

**L1 / L2 cache** — İki katmanlı önbellek: L1 süreç içi (LRU/LFU),
L2 Redis üzerinde (kalıcı).

**Leader election** — Küme (cluster) modu için PostgreSQL kiralama
(lease) tabanlı koordinasyon (`discovery: 'postgres'`, `leaseTtlMs`
varsayılan 15 sn, `heartbeatInterval` varsayılan 2 sn).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (sağlayıcılar
üzerinde `onInit`/`onDestroy`; `@Module` sınıfları ve `Application`
kancaları üzerinde `onStart`/`onStop`).

**Logger** — pino tabanlı yapılandırılmış günlükleyici (logger); yerleşik
modül.

**Lua maintenance flag** — Redis'teki gateway düzeyinde anahtar (toggle);
yeniden başlatma olmadan bakım sayfasıyla 503 döndürmek için etkinleştirilir.

**Lumen** — Belge derleyici ve yayınlama sistemi (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Lumen genel bakış](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Yapay zekâ ajanlarının araçları
keşfetmesi ve çağırması için standart. Omnitron'un MCP sunucusu 62 tipli
araç sunar (51 daemon aracı + 11 KB aracı).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — İkili (binary) serileştirme formatı. Netron'un varsayılan
iletme (wire) formatıdır; Date / Map / Set / BigInt / Error türlerini korur.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Takılabilir çağrı başına kanca. Üç aşama:
istek öncesi (pre-request) / yanıt sonrası (post-response) / hata (error).
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Bir bileşim (composition) birimi. `@Module({...})` ile
işaretlenmiş sınıf. Sağlayıcıları (providers), içe aktarmaları (imports)
ve dışa aktarmaları (exports) bildirir.

**Module-worker mode** — Her bir `IProcessEntry`'nin yalnızca o sürecin
modül dosyasını içe aktaran ayrı bir çatal (fork) olduğu uygulama başına
başlatma modu. **Classic mode** ile karşılaştırın.

## N {#n}

**Nexus** — Titan'ın kullandığı özel DI konteyneri. Sınıf token'ı
tabanlıdır; bağlamsal enjeksiyonu (contextual injection) destekler.

**Netron** — Titan'ın RPC katmanı. Aynı `@Service` dört aktarım katmanı
(transport) üzerinden sunulur. → [Netron](../titan/netron)

**Node** — Bir Node.js süreci VEYA bir filo (fleet) düğümü (makine).
Bağlama göre ayırt edilir.

**`NodeInfo`** — Keşif (discovery) modülünün düğüm başına meta verileri:
kimlik (ID), adres, servisler, zaman damgası.

## O {#o}

**`OmnitronDaemon`** — Daemon'ın birincil RPC servisi. 32 metot:
start/stop/restart/scale/inspect/watch/vb.
→ [Servis referansı](../omnitron/services-reference.md)

**Operator** — Platformu CLI / konsol / MCP üzerinden yöneten insan /
ajan. Ayrıca: orta düzey RBAC rolü (`viewer < operator < admin`).

**Orchestrator** — Daemon içinde uygulama başına başlatmayı yöneten alt
sistem (bootstrap yükleyici, ts-compiler, dosya izleyici, bağımlılık
çözümleyici, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices (iki seçim gücü) yük dengeleme. Rastgele
2 worker seçer; daha az yüklü olana yönlendirir. Optimuma yakın denge sağlar.

**PaaS** — Hizmet Olarak Platform (Platform-as-a-Service). Fly.io /
Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Metotlar üzerindeki yaşam
döngüsü dekoratörleri.

**`@Process()`** — Bir sınıfı `titan-pm` worker süreci olarak işaretler.

**`@Public()`** — Bir metodu Netron üzerinde dışa açar (core); kimlik
doğrulama atlama işaretçisi (titan-auth); worker IPC işaretçisi (titan-pm).
Üç dekoratör, farklı etkiler — içe aktarma (import) yoluna göre ayırt edilir.

**Pillar** — Yığının üst düzey katmanı: Titan, Netron, Prism, Lumen,
Omnitron.

**`<PrismProvider>`** — Prism bileşenleri için kök sağlayıcı; MUI
temasını, snackbar'ı vb. ayarlar.

## Q {#q}

**Query cache** — netron-react'ın `QueryCache` üzerine kurulu React
farkındalıklı önbelleği. `useQuery` / `useMutation` kancalarını çalıştırır.

## R {#r}

**RBAC** — Role-Based Access Control (Rol Tabanlı Erişim Kontrolü). Üç
yerleşik rol: viewer, operator, admin.

**Reconciler** — Altyapı alt sisteminin döngüsü: bildirilen servisler ile
gerçek konteynerleri karşılaştırır; oluşturur / yeniden oluşturur /
yeniden başlatır / kaldırır.

**RLS** — Row-Level Security (Satır Düzeyi Güvenlik). Postgres özelliği;
`titan-database`'in Kysera eklentisi SQL katmanında kiracı (tenant)
yalıtımını zorunlu kılar.

**Route** — RPC'de: hiçbir şey (servisler URL'lere değil metotlara
sahiptir). Web uygulamasında: react-router-dom yolu.

## S {#s}

**Sandbox** — Bağlam başına yalıtılmış DI kapsamı. Çok kiracılı istek
işleme için kullanılır.

**Schema-aware form** — Prism'in `<SchemaProvider>` + `<Field>` deseni.
Şema; girdi türünü, zorunluluğu ve kısıtlamaları belirler.

**Service** — `@Service('name@version')` ile işaretlenmiş sınıf.
`@Public()` metotlarını Netron üzerinden dışa açar.

**Service descriptor** — Bir servis hakkındaki çalışma zamanı meta
verileri: ad, sürüm, metotlar, şemalar. `getServiceDescriptor` tarafından
döndürülür.

**Session** — Kullanıcı kimlik doğrulama oturumu. `@omnitron-dev/titan-auth/preset/shared-session`
kullanan Titan uygulamalarında, oturum kimlikleri silme yoluyla anında
iptal (revocation) sağlanacak şekilde Redis'te `omni:session:{sid}` altında
saklanır; Omnitron Console/daemon insan oturumları ise PostgreSQL'de
(`omnitron_sessions`) saklanır.

**Stack** — Bir projedeki adlandırılmış ortam (dev / staging / prod).
Her birinin kendi altyapı geçersiz kılmaları (override) olabilir.

**Stale-while-revalidate** — Önbellek stratejisi: bayat (stale) veriyi
sunarken arka planda yeniler. `titan-cache` içindeki bu addaki seçenekler
bildirilmiştir ancak mevcut uygulama tarafından kullanılmamaktadır.

## T {#t}

**TTL** — Time-to-live (Yaşam süresi). Önbellek girişleri, oturum
kayıtları ve keşif (discovery) heartbeat'leri için kullanılır.

**`titan-X`** — Ayrı olarak kurulabilen resmi çalışma alanı paketi (ör.
`titan-auth`, `titan-cache`).

**Topology** — Süreçler arası servis ağını (mesh) kontrol eden, süreç
başına `expose` / `access` bildirimi.

**Transport** — İletim formatı. Netron dört protokol konuşur: HTTP, WS,
TCP, Unix.

**Tutorial** — 6 adımlı rehber.
→ [Rehber](../tutorial)

## U {#u}

**Unix socket** — Yerel IPC mekanizması. Omnitron daemon'ının
varsayılan yönetim düzlemi (`~/.omnitron/daemon.sock`).

**Uptime bar** — Web uygulamasında düğüm başına 90 günlük
yeşil/sarı/kırmızı görselleştirme.

## V {#v}

**`@Validate({ input: schema })`** — Metot gövdesinden önce bir Zod
şeması çalıştıran dekoratör. Geçersiz girdi `Errors.validation` fırlatır.

**Viewer** — En düşük RBAC rolü. Salt okunur: listeleme / inceleme /
durum / metrikler / sağlık / loglar.

## W {#w}

**WAL** — Write-Ahead Log (Önden Yazmalı Günlük). Kalıcı ara belleğe
alma için `titan-telemetry-relay` tarafından kullanılır.

**Worker pool** — P2C yük dengelemeye sahip çoklu örnek süreç grubu;
`titan-pm` tarafından yönetilir.

## Z {#z}

**Zod** — Şema kütüphanesi. Doğrulama, yapılandırma ve sözleşme
tipleri için baştan sona kullanılır. `@omnitron-dev/titan/validation`
üzerinden yeniden dışa aktarılır.

**Zero codegen** — Yığının ayırt edici özelliği: sunucu ve istemci
arasında üretilmiş kod yoktur; tek doğruluk kaynağı TypeScript
derleyicisidir.

## Ayrıca bakınız {#see-also}

- [Paketler referansı](./packages.md) — tüm npm paketleri
- [Mimari](../foundations/architecture.md) — neyin nereye oturduğu
- [Karşılaştırma](../comparison.md) — alternatifler bağlamında terimler
