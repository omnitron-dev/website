---
sidebar_position: 2
id: "tr/reference/glossary"
slug: "/tr/docs/reference/glossary"
title: "Sözlük"
description: "Yığın genelinde kullanılan her terim ve çapraz referansları."
locale: "tr"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# Sözlük {#glossary}

Yığın genelinde kullanılan terimler. Çapraz referanslıdır; daha
ayrıntılı sayfaya gitmek için tıklayın.

## A {#a}

**Application** — `Application.create(module, options)` ile
oluşturulan kök Titan nesnesi. DI konteynerinin, Netron
taşıyıcılarının (transports) ve yaşam döngüsü kancalarının sahibidir.
→ [Application](../titan/application)

**`@Auth(opts)`** — Bir RPC çağrısını role göre kısıtlayan `titan-auth`
metot decorator'ı. `@Auth({roles: ['admin']})`.
→ [Auth decorator'ları](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — Tarayıcı tarafı kimlik doğrulama durum
yöneticisi (`@omnitron-dev/netron-browser/auth` içinden): belirteçleri
(token) saklar, otomatik yeniler, sekmeler arasında senkronize eder.
→ [netron-browser kimlik doğrulama](../frontend/netron/auth.md)

**Autoscaler (Otomatik Ölçekleyici)** — `titan-pm`'in yerleşik işçi
havuzu ölçekleyicisi. CPU / kuyruk derinliği / bellek değerlerine göre
`instances` sayısını ayarlar.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff (Geri Çekilme)** — Yeniden deneme girişimleri arasındaki
üstel bekleme süresi. `computeBackoff()` paylaşılan temel yapıdır.

**`BackendPool`** — Çoklu arka uç RPC istemcisi; çağrıları servis adı
desenine göre farklı Netron sunucularına yönlendirir.
→ [Çoklu arka uç](../frontend/netron/multi-backend.md)

**Block** — Üst düzey Prism bileşeni — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism blokları](../frontend/prism/blocks.md)

**Bootstrap** — `defineSystem({...})` işlevini dışa aktaran uygulama
bazlı giriş noktası. Orkestratör bir uygulamanın süreç topolojisini
öğrenmek için bunu içe aktarır.
→ [Yapılandırma](../omnitron/configuration.md)

## C {#c}

**Cache key (Önbellek anahtarı)** — `useQuery` için
`[service, method, args]`. Argümanlar derin eşitlik (deep-equal)
ile karşılaştırılır.

**`@Cacheable`** — Bir metodun dönüş değerini `titan-cache` içinde
önbelleğe alır (memoise).

**`cuid`** — Çakışmaya dayanıklı, URL güvenli kimlik (ID) üreticisi.
→ [cuid](../utilities/cuid.md)

**Circuit breaker (Devre kesici)** — Ardışık N hatadan sonra devreyi
açar; soğuma süresi boyunca hızlı başarısız olur (fail-fast). Tek
bir yoklama (probe) ile yarı açık duruma geçer.
→ [Tarayıcı istemcisi / Akıcı HTTP arayüzü](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode (Klasik mod)** — Tek bir fork'un tüm bootstrap
sürecini baştan sona çalıştırdığı uygulama bazlı başlatma modu.
**Module-worker mode** ile karşılaştırın.

**Cluster (Küme)** — Lider seçimi + durum çoğaltması içeren Omnitron
daemon'ları kümesi. **Fleet**'ten farklıdır (seçim yoktur).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Kısa ömürlü bir erişim belirtecini (access token) HMAC
aracılığıyla uzun ömürlü bir yenileme belirteci (refresh token)
kimliğine bağlayan JWT talebi (claim). Yenileme zinciri döndürüldüğünde
erişim belirtecini anında geçersiz kılar.

**Codegen** — Sunucu ile istemci arasındaki çeviri adımı (ör.
OpenAPI → TS, protobuf → TS). Bu yığın **sıfır** codegen kullanır.

**Container** — DI kayıt defteri; sağlayıcıları (providers) çözümler
ve önbelleğe alır. Nexus temel yapısı üzerine kuruludur.

**Container identity check (Konteyner kimlik kontrolü)** — Bir
uygulamanın modülleri tarafından içe aktarılan `Container` sınıfının
fiziksel olarak daemon'ınkiyle aynı sınıf olduğunu doğrulayan başlatma
zamanı koruması. Farklı sürümler gizemli hatalar yerine açık bir hata
üretir.

**Contextual injection (Bağlamsal enjeksiyon)** — Aynı DI belirteci
(token), istek bağlamına göre seçilen farklı sağlayıcılar (çok
kiracılı, çok ortamlı).

**Contract (Sözleşme)** — TypeScript servis arayüzü. Sunucu ile
istemci arasındaki sözleşme.

## D {#d}

**Daemon** — Uzun süre çalışan Omnitron denetleyici süreci. Her zaman
açıktır; diğer her şey (CLI, web uygulaması) geçicidir.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript üstveri (metadata) sözdizimi. `@Service`,
`@Public`, `@Inject` vb. DI + Netron dilbilgisini yönlendirir.
→ [Decorator kataloğu](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — `omnitron.config.ts` içinde ekosistemi
(uygulamalar, yığınlar, altyapı, denetim) bildiren fonksiyon.

**`defineSystem(definition)`** — Uygulama bazlı `bootstrap.ts` içinde
süreç topolojisini (`IProcessEntry[]`) bildiren fonksiyon.

**DI** — Bağımlılık enjeksiyonu (Dependency injection). Konteyner,
constructor veya `@Inject(token)` ile bildirilen bağımlılıkları
çözümler.

**Discovery** — Servis keşfi temel yapısı (`titan-discovery`). Nabız
sinyallerine (heartbeats) sahip Redis destekli kayıt defteri; çoklu
pod farkındalığına sahiptir.

**DLQ** — Ölü mektup kuyruğu (Dead-letter queue). Başarısız
bildirimler manuel inceleme için buraya düşer.

**DTO** — Veri Aktarım Nesnesi (Data Transfer Object). Bir RPC metodu
tarafından döndürülen tipli veri yapısı.

## E {#e}

**Ecosystem (Ekosistem)** — En üst düzey proje yapılandırması
(`omnitron.config.ts`). Uygulamaları, yığınları, denetimi ve
altyapıyı listeler.

**Edge** — Kullanıcılara yakın kısa ömürlü istekler için tasarlanmış
çalışma zamanları (Cloudflare Workers, Deno Deploy). Omnitron daemon
tarafından desteklenmez (yalnızca Node).

**Event-bus (Olay veri yolu)** — Servisler arası olay dağıtımı.
`titan-events` süreç içi bir veri yolu sunar; `titan-notifications`
süreçler arası kalıcı teslimat ekler.

## F {#f}

**Fan-out architecture (Fan-out mimarisi)** — Üretim yapısı: JWT +
Redis oturum kayıt defterini paylaşan bir kimlik uygulaması + N
uzmanlaşmış uygulama.

**`@Field`** — Prism'in şema farkında form alanı. Tür / zorunluluk /
kısıtlamalar için `<SchemaProvider>` içindeki zod şemasını okur.

**Fleet (Filo)** — Takma adla adreslenen uzak daemon envanteri.
**Cluster**'dan ayrıdır (cluster lider seçimi ekler).

**`forFeature(...)`** — `forRoot` sonrasında özellik bazlı ek
yapılandırma (depolar, göstergeler, adlandırılmış istemciler) ekleyen
modül fabrikası.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — En
üst düzey modül fabrikası. Senkron ve asenkron yapılandırma.

**`forWorker(...)`** — İşçi pod'u (üretici pod'a karşılık) için
`titan-notifications`'a özgü fabrika.

## G {#g}

**Gateway** — Omnitron ile birlikte gelen OpenResty/Lua ters vekil
sunucusu. Yığın başına sağlanır; Lua bakım modunu destekler.

**Glossary (Sözlük)** — Bu sayfa.

## H {#h}

**Health probe (Sağlık yoklaması)** — Servisin durumunu döndüren
Live/Ready kontrolü. `titan-health` göstergeleri tarafından
desteklenir.

**Hook (Kanca)** — `IAppDefinition` / `IProcessEntry` üzerinde
bildirilen yaşam döngüsü geri çağrısı (`beforeStart`, `afterStart`,
`onHealthCheck` vb.).

## I {#i}

**Infrastructure subsystem (Altyapı alt sistemi)** — Omnitron'un
Postgres / Redis / S3 / özel konteynerler için bildirimsel sağlayıcısı.
→ [Altyapı](../omnitron/infrastructure.md)

**`@Inject(token)`** — Belirteç (token) tabanlı çözümleme için bir
parametreyi veya özelliği işaretleyen DI decorator'ı.

**`@Injectable()`** — Bir sınıfı DI tarafından örneklenebilir olarak
işaretleyen sınıf decorator'ı.

**`IProcessEntry`** — `defineSystem` içindeki süreç bazlı belirtim.
Tam olarak bir fork (veya `instances > 1` ise N fork) haline gelir.

## J {#j}

**JWKS** — JSON Web Key Set. RS256 JWT'lerini doğrulamak için
kullanılan genel anahtarlar; URL aracılığıyla döndürülür (rotate).

**JWT** — JSON Web Token. Varsayılan kimlik doğrulama bilgisi.

## K {#k}

**Kb** — `omnitron kb mcp`'ye güç veren bilgi tabanı çerçevesi.
→ [kb](../utilities/kb.md)

**Kysera** — `titan-database` içinde gelen Kysely + eklentiler — RLS,
yumuşak silme (soft-delete), zaman damgaları, denetim (audit).

## L {#l}

**L1 / L2 cache** — İki katmanlı önbellek: L1 süreç içi (LRU/LFU),
L2 Redis içinde (kalıcı).

**Leader election (Lider seçimi)** — Küme modu için basitleştirilmiş
Raft türevi. 5–15 sn seçim zaman aşımı, 2 sn nabız sinyali
(heartbeat).

**Lifecycle (Yaşam döngüsü)** — Bağımlılık sırasıyla tetiklenen
`onInit` → `onStart` → `onStop` → `onDestroy`.

**Logger** — pino tabanlı yapılandırılmış günlükçü; yerleşik modül.

**Lua maintenance flag (Lua bakım bayrağı)** — Redis'teki ağ geçidi
düzeyinde anahtar; yeniden başlatma olmadan bakım sayfasıyla 503
döndürmek için değiştirilir.

## M {#m}

**MCP** — Model Context Protocol. Yapay zeka ajanlarının araçları
keşfetmesi ve çağırması için standart. Omnitron'un MCP sunucusu ~40
araç sunar.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — İkili serileştirme biçimi. Netron'un varsayılan
aktarım biçimidir; Date / Map / Set / BigInt / Error türlerini korur.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Takılabilir çağrı bazlı kanca. Üç aşama:
istek öncesi / yanıt sonrası / hata.
→ [Middleware](../frontend/netron/middleware.md)

**Module (Modül)** — Bir bileşim birimi. `@Module({...})` içeren
sınıf. Sağlayıcıları + içe aktarmaları + dışa aktarmaları bildirir.

**Module-worker mode** — Her `IProcessEntry`'nin yalnızca o sürecin
modül dosyasını içe aktaran ayrı bir fork olduğu uygulama bazlı
başlatma modu. **Classic mode** ile karşılaştırın.

## N {#n}

**Nexus** — Titan'ın kullandığı özel DI konteyneri. Sınıf belirteci
tabanlıdır; bağlamsal enjeksiyonu destekler.

**Netron** — Titan'ın RPC düzlemi. Dört taşıyıcı üzerinde aynı
`@Service`. → [Netron](../titan/netron)

**Node** — Bir Node.js süreci VEYA bir filo düğümü (makine). Bağlama
göre ayırt edilir.

**`NodeInfo`** — Discovery'nin düğüm bazlı üstverisi: kimlik, adres,
servisler, zaman damgası.

## O {#o}

**`OmnitronDaemon`** — Daemon'ın birincil RPC servisi. 26 metot:
start/stop/restart/scale/inspect vb.

**Operator** — Platformu CLI / konsol / MCP üzerinden yöneten insan /
ajan. Ayrıca: orta düzey RBAC rolü (`viewer < operator < admin`).

**Orchestrator** — Daemon içinde uygulama bazlı başlatmayı yöneten
alt sistem (bootstrap yükleyici, ts-compiler, dosya izleyici,
bağımlılık çözümleyici, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — İki seçenek gücü (Power-of-two-choices) yük dengeleme.
Rastgele 2 işçi seçer; daha az yüklü olana yönlendirir. Neredeyse
optimum denge sağlar.

**PaaS** — Hizmet Olarak Platform (Platform-as-a-Service). Fly.io /
Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Metotlar üzerindeki yaşam
döngüsü decorator'ları.

**`@Process()`** — Bir sınıfı `titan-pm` işçi süreci olarak
işaretler.

**`@Public()`** — Bir metodu Netron üzerinde dışa açar (core); kimlik
doğrulama atlama işaretçisi (titan-auth); işçi IPC işaretçisi
(titan-pm). Üç decorator, farklı etkiler — içe aktarma ile ayırt
edilir.

**Pillar (Temel Katman)** — Yığının en üst düzey katmanı: Titan,
Netron, Prism, Omnitron.

**`<PrismProvider>`** — Prism bileşenleri için kök sağlayıcı; MUI
temasını, snackbar'ı vb. kurar.

## Q {#q}

**Query cache (Sorgu önbelleği)** — `netron-react`'ın `QueryCache`
üzerine kurulu React farkında önbelleği. `useQuery` / `useMutation`'a
güç verir.

## R {#r}

**RBAC** — Rol Tabanlı Erişim Kontrolü (Role-Based Access Control).
Üç yerleşik rol: viewer, operator, admin.

**Reconciler (Uzlaştırıcı)** — Altyapı alt sisteminin döngüsü:
bildirilen servisler vs gerçek konteynerler; oluştur / yeniden
oluştur / yeniden başlat / kaldır.

**RLS** — Satır Düzeyi Güvenlik (Row-Level Security). Postgres
özelliği; `titan-database`'in Kysera eklentisi SQL katmanında kiracı
izolasyonunu zorunlu kılar.

**Route** — RPC'de: hiçbir şey (URL'lere değil, metotlara sahip
servisler vardır). Web uygulamasında: react-router-dom yolu.

## S {#s}

**Sandbox** — Bağlam bazlı izole edilmiş DI kapsamı. Çok kiracılı
istek işleme için kullanılır.

**Schema-aware form (Şema farkında form)** — Prism'in
`<SchemaProvider>` + `<Field>` deseni. Şema; girdi türünü,
zorunluluğu ve kısıtlamaları belirler.

**Service** — `@Service('name@version')` içeren sınıf. `@Public()`
metotlarını Netron üzerinden dışa açar.

**Service descriptor** — Bir servis hakkındaki çalışma zamanı
üstverisi: ad, sürüm, metotlar, şemalar. `getServiceDescriptor`
tarafından döndürülür.

**Session (Oturum)** — Kullanıcı kimlik doğrulama oturumu. Kimlik
Redis'te `omni:session:{sid}` altında saklanır; silme yoluyla anında
iptal edilir.

**Stack (Yığın)** — Bir projedeki adlandırılmış ortam (dev / staging /
prod). Her birinin kendi altyapı geçersiz kılmaları (overrides)
olabilir.

**Stale-while-revalidate** — Önbellek stratejisi: bayat veriyi sun ve
arka planda yenile. Bu ada sahip `titan-cache` seçenekleri
bildirilmiştir ancak mevcut uygulaması tarafından kullanılmamaktadır.

## T {#t}

**TTL** — Yaşam süresi (Time-to-live). Önbellek girdileri, oturum
kayıtları ve keşif nabız sinyalleri için kullanılır.

**`titan-X`** — Ayrı olarak kurulabilen resmi çalışma alanı paketi
(ör. `titan-auth`, `titan-cache`).

**Topology (Topoloji)** — Süreçler arası servis ağını (service mesh)
kontrol eden süreç bazlı `expose` / `access` bildirimi.

**Transport (Taşıyıcı)** — Aktarım (wire) biçimi. Netron dört tane
konuşur: HTTP, WS, TCP, Unix.

**Tutorial (Eğitim)** — 6 adımlı adım adım rehber.
→ [Eğitim](../tutorial)

## U {#u}

**Unix socket** — Yerel IPC mekanizması. Omnitron daemon'ının
varsayılan yönetim düzlemi (`~/.omnitron/daemon.sock`).

**Uptime bar (Çalışma süresi çubuğu)** — Web uygulamasında düğüm
başına 90 günlük yeşil/sarı/kırmızı görselleştirme.

## V {#v}

**`@Validate({ input: schema })`** — Metot gövdesinden önce bir zod
şemasını çalıştıran decorator. Hatalı girdi `Errors.validation`
fırlatır.

**Viewer** — En düşük RBAC rolü. Salt okunur: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Önden Yazmalı Günlük (Write-Ahead Log). Kalıcı ara belleğe
alma için `titan-telemetry-relay` tarafından kullanılır.

**Worker pool (İşçi havuzu)** — P2C yük dengelemeye sahip çok örnekli
süreç grubu; `titan-pm` tarafından yönetilir.

## Z {#z}

**Zod** — Şema kütüphanesi. Doğrulama, yapılandırma ve sözleşme
tipleri için her yerde kullanılır. `@omnitron-dev/titan/validation`
içinden yeniden dışa aktarılır.

**Zero codegen (Sıfır codegen)** — Yığının imza özelliği: sunucu ile
istemci arasında üretilmiş kod yoktur; tek doğruluk kaynağı TypeScript
derleyicisidir.

## Ayrıca bakınız {#see-also}

- [Paketler referansı](./packages.md) — her npm paketi
- [Mimari](../foundations/architecture.md) — ne nereye uyar
- [Karşılaştırma](../comparison.md) — alternatifler bağlamında terimler
