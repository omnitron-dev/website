---
sidebar_position: 15
id: "tr/omnitron/mcp"
slug: "/tr/docs/omnitron/mcp"
title: "MCP + Bilgi Tabanı"
description: "Model Context Protocol üzerinden yapay zekâ ajanı entegrasyonu — kb + yönetim araçları."
locale: "tr"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + bilgi tabanı {#mcp-knowledge-base}

Omnitron, yapay zekâ ajanlarına (Claude, IDE asistanları, CI botları,
kod inceleme ajanları) **iki yüzey** sunan bir Model Context Protocol
sunucusuyla birlikte gelir:

1. **Bilgi tabanı** — kod tabanı genelinde anlamsal + tam metin
   aramanın yanı sıra API yüzeylerine, modüllere, örüntülere ve
   tuzaklara (gotchas) yapılandırılmış erişim.
2. **Yönetim düzlemi** — uygulanan MCP araç kataloğu üzerinden
   uygulamalar, altyapı, izleme, gizli bilgiler (secrets), yedeklemeler,
   dağıtımlar ve pipeline'lar. Yalnızca CLI'ya özgü işlemler yalnızca
   CLI'da kalır.

`apps/omnitron/src/mcp/` ve `apps/omnitron/src/commands/kb.ts`
dosyalarına göre doğrulanmıştır.

Mevcut stdio yönetim sunucusu, daemon sahibinin yönetici Unix soketi üzerinden bağlanır. Yalnızca güvenilir bir yerel ajan ana bilgisayarı (host) için uygundur. Bu ana bilgisayarda görünür araçları filtrelemek sunucu taraflı yetkilendirme devri (delegation) değildir. Çok kullanıcılı bir Console içine ajan yerleştirmeden önce [Ajanlar ve yetkilendirilmiş işlemler](./agents.md) belgesine bakın.

## Sunucuyu başlatma {#starting-the-server}

```bash
omnitron kb mcp
```

Hepsi bu kadar. Sunucu stdio (MCP iletişim formatı) üzerinde çalışır ve
istemci akışı kapatana kadar çalışmaya devam eder. Ajan ana bilgisayar
yapılandırması genellikle bunu şu şekilde bağlar:

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

Kesin yapılandırma ana bilgisayara göre değişiklik gösterir (Claude
Desktop, IDE eklentileri, özel ajanlar).

## Ajanın gördükleri {#what-the-agent-sees}

Mevcut olanlara göre koşullu olarak kaydedilen iki yüzey:

| Araç grubu | Gereksinim | Kullanılamadığında |
| ---------- | -------- | ---------------- |
| `kb.*` | KB indekslenmiş (`omnitron kb index`) | "Önce `omnitron kb index` çalıştırın" |
| `apps.*` | Daemon çalışıyor | "Daemon'ı başlatmak için `omnitron up` çalıştırın" |
| `infra.*` | Daemon çalışıyor | (aynı) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon çalışıyor | (aynı) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon çalışıyor | (aynı) |

Bir bağımlılık kullanılamadığında, ilgili araç adları **UNAVAILABLE** taslakları (stubs) olarak görünür kalır. Bunlardan birini çağırmak, daemon'ın nasıl başlatılacağını veya KB'nin nasıl indeksleneceğini açıklayan bir hata döndürür. Eksik veriler başarılı bir boş sonuç olarak sunulmaz.

## KB araçları {#kb-tools}

| Araç | Amaç |
| ---- | ------- |
| `kb.query` | Kod bilgisi üzerinde anlamsal + tam metin hibrit arama. Açık uçlu sorular. |
| `kb.get_api` | Bir sınıf / arayüz / türün API yüzeyi — imzalar, dekoratörler, üyeler, kalıtım |
| `kb.get_module` | Modül bilgisi: genel bakış, spesifikasyonlar, bağımlılıklar, bağımlılar, tuzaklar (gotchas) |
| `kb.repo_map` | Sıkıştırılmış mimari haritası (2-5K token). **Yön bulmak için buradan başlayın.** |
| `kb.get_pattern` | Kod örneğiyle birlikte adlandırılmış bir geliştirme örüntüsü |
| `kb.list_patterns` | Mevcut tüm örüntüler |
| `kb.get_gotchas` | Bilinen tuzaklar ve kritik uyarılar (aşina olunmayan kodu değiştirmeden önce mutlaka incelenmelidir) |
| `kb.search_symbols` | Ad veya türe göre sınıf / arayüz / tür arama |
| `kb.dependencies` | Bir modül için bağımlılık grafiği — bağımlı olduğu modüller + ona bağımlı olanlar |
| `kb.index` | Ajandan (artımlı veya tam) yeniden indeksleme tetikleme |
| `kb.status` | İndeks sağlığı ve girdi sayıları |

Ajanlar değişiklik yapmadan önce genellikle `kb.repo_map` (yön bulma) ile
başlar, ardından `kb.query` (bulma) ve sonrasında `kb.get_api` (imza
doğrulama) araçlarını kullanır.

## Yönetim araçları — apps {#management-tools--apps}

| Araç | Etki |
| ---- | ------ |
| `apps.list` | Yönetilen uygulamaların envanteri |
| `apps.start` | Bir uygulamayı adına göre başlat |
| `apps.stop` | Bir uygulamayı durdur (kontrollü + isteğe bağlı zorla) |
| `apps.restart` | Durdur + başlat |
| `apps.status` | Daemon geneli genel bakış |
| `apps.logs` | Günlükleri izle (satır sayısı + seviye + grep) |
| `apps.scale` | `name` içindeki açık `process` havuzunu yeniden başlatmaya kadar `count` örneğe yeniden boyutlandır |
| `apps.inspect` | Bir uygulama için derinlemesine tanılama |

`apps.scale` üç alanın tamamını gerektirir: `name`, `process` ve pozitif
bir tam sayı olan `count`. Yalnızca mevcut tanımlı bir havuzu değiştirir;
klasik uygulamalar ve singleton'lar bunu reddeder. Döndürülen
`ProcessInfoDto.processes` alanı, seçilen havuzun gözlemlenen boyutunu
içerir. Yapılandırma değişmeden kalır, yeniden başlatma başlangıç
boyutunu geri yükler ve otomatik ölçeklendirme daha sonra bunu
ayarlayabilir. Mevcut sahibin `processPoolResize@1` desteğine sahip olması
gerekir; yalnızca arka uç güncellemesi bu sahibi yükseltmez. Bir RPC
sonucu bilinmiyorsa, yeniden denemeden önce süreci inceleyin.

## Yönetim araçları — infra {#management-tools--infra}

| Araç | Etki |
| ---- | ------ |
| `infra.status` | Tam altyapı durumu: konteynerler, imajlar, portlar, sağlık |
| `infra.containers` | Yönetilen konteyner envanteri |
| `infra.connection` | Mantıksal bir servis için çözümlenmiş ana bilgisayar / port / kimlik bilgileri |
| `infra.start` / `infra.stop` | Yönetilen bir konteyneri başlat veya durdur |
| `infra.logs` | Bir konteynerin günlüklerini izle |
| `infra.log_stats` | Günlük alım sayaçları (depolanan, düşürülen, arabelleğe alınan) |

> `infra.psql` veya `infra.redis` mevcut değildir. Her ikisi de burada
> listelenmişti ve ikisi de var olmayan RPC'leri çağırıyordu; rastgele
> bir SQL ifadesi veya Redis komutu çalıştıran bir servis yoktur ve
> ajanın konuştuğu herkesin erişebileceği böyle bir servis eklemek,
> doldurulacak bir boşluktan ziyade bir operatör kararıdır. Etki alanının
> komutu yazan kişiyle sınırlı olduğu ana bilgisayarda
> `omnitron infra psql` kullanın.
>
> Sağlama (`infra.up` / `infra.down`) işlemleri de benzer şekilde
> yalnızca CLI'ya özgüdür: tüm bir yığın (stack) için konteynerleri
> başlatır ve durdurur; bu da varsayılan olarak bir ajana devredilecek
> bir yetki değildir.

## Yönetim araçları — monitoring {#management-tools--monitoring}

| Araç | Etki |
| ---- | ------ |
| `monitoring.snapshot` | Sınırlı metrikler, uyarı özeti ve alım kaybı kanıtı; kısmi kaynaklar açıkça belirtilir |
| `metrics.series` | Açık uygulama/metrik adları ve sınırlı bir geçmiş zaman penceresi |
| `alerts.active` | Tetiklenen en fazla 100 uyarıyı onaylamadan oku |
| `health.check` | Bir uygulama için etkin yoklamalar veya `app` belirtilmediğinde tüm platform için |
| `metrics.get` | Toplu metrik anlık görüntüsü |
| `metrics.app` | Uygulama bazlı metrikler |
| `logs.query` | Depolanan günlükler. Tam metin filtresi `search` parametresidir; `limit` / `offset` ile sayfalayın |
| `logs.tail` | En son girdiler, en eskiden yeniye — gerçek zamanlıya yakın izleme için yoklayın (poll) |
| `logs.stats` | Kesin depolanmış kayıt sayıları; büyük bir arşivi tarayabileceğinden sık yoklamadan kaçının |

## Yönetim araçları — control plane {#management-tools--control-plane}

| Araç | Etki |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Stack yaşam döngüsü |
| `project.list` / `project.scan` / `project.apps` | Proje kayıt defteri |
| `secret.list` / `secret.get` / `secret.set` | Gizli bilgi (secret) yönetimi |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Veritabanı yedekleme |
| `deploy.history` | Saklanan eski uygulama işlemi kayıtları; açık bir `release` ile `stack.start` üzerinden dağıtım yapın |
| `fleet.status` / `fleet.summary` | Filo düğümleri ve sayıları |
| `k8s.pods` / `k8s.scale` | Kubernetes pod'ları + ölçeklendirme |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Yönetici Xec otomasyonu; `pipeline.run` ve `pipeline.prepare` incelenen tanımdan `expectedRevision` gerektirir |

Kasıtlı olarak sunulmayan araçlar: `stack.create` (stack oluşturma
`omnitron stack create` ile yapılır ve yanlış yapıldığında altyapıyı
sahipsiz bırakır), `deploy.build`, `cluster.status`, `fleet.health` ve
iki `webapp.*` aracı — konsol, arkasında bir servis olmadan yerel olarak
Docker çalıştıran bir CLI komutuyla yönetilir.

Canlı katalog olarak kayıtlı `tools/list` yanıtını kullanın. Bu yanıt, bu süreç için kullanılabilir olan daemon ve KB servislerine bağlıdır. Tiplenmiş işleyiciler (typed handlers), her CLI komutunun bir servis uç noktasına sahip olduğunu varsaymak yerine mevcut RPC yöntemlerini çağırır.

Sınırlar, yetki ve iptal davranışları için [sınırlı izleme kanıtları](./observability.md#bounded-queries-and-agent-evidence) ve [Xec otomasyonu](./automation.md) belgelerine bakın.

## KB indeks yaşam döngüsü {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

İndeks `~/.omnitron/kb.db` (SurrealKV) konumunda yer alır. Şema:

- **Semboller (Symbols)** — sınıflar, arayüzler, türler, fonksiyonlar, enum'lar
- **Modüller (Modules)** — genel bakış, bağımlılıklar ve tuzaklarıyla birlikte paketler
- **Örüntüler (Patterns)** — standart geliştirme tarifleri
- **Tuzaklar (Gotchas)** — modül başına bilinen sorunlar ve tuzaklar
- **Belgeler (Docs)** — sembollerle birlikte indekslenen uzun biçimli markdown dosyaları

Hibrit arama şunları birleştirir:
- Adlar + belgeler üzerinde tam metin BM25
- "Açık uçlu soru" tarzı sorgular için (mevcut olduğunda) anlamsal gömüler (embeddings)

Her iki indeks de `omnitron kb index` sırasında güncellenir.

## Bir monorepo için indeksleme stratejisi {#indexing-strategy-for-a-monorepo}

Yeniden indeksleme varsayılan olarak artımlıdır (manifest önbellekli); bu
nedenle bir dizi düzenlemeden sonra yalın bir `omnitron kb index`
çalıştırmak düşük maliyetlidir — bunu bir pre-commit kancasına bağlayın
veya genel yüzeyleri değiştirdiğinizde manuel olarak çalıştırın. CI /
üretim okumaları için:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Tam yeniden indeksleme idempotent (tekrarlanabilir) ve sınırlıdır —
büyük kod tabanlarında bile genellikle birkaç dakika sürer.

`OMNITRON_ROOT` ortam değişkeni indekslenen kök dizini seçer (varsayılan
`cwd`). MCP sunucusunu proje dizini dışından çalıştırırken
kullanışlıdır.

## Araç geliştirme (MCP'yi genişletme) {#tool-authoring-extend-mcp}

Araçlar `apps/omnitron/src/mcp/tool-groups/` altında yer alır. Her grup
bir fabrika (factory) fonksiyonu dışa aktarır:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

`kb mcp` komutunda (`apps/omnitron/src/commands/kb.ts`) kaydedin:

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Araç tanımı arayüzü `IMcpToolDef`'tir
(`apps/omnitron/src/mcp/types.ts` içinde); mevcut grup fabrikalarının
(`createKbTools`, `createAppsTools`, …) tamamı ilgili istemciyi/servisi
gevşek tiplenmiş `any` olarak alır. İşleyiciler (handlers) ham bir nesne
veya dize döndürür — `McpBridge` bunu `JSON.stringify` ile serileştirir
ve `{ content: [...] }` zarfına sarar; bu zarfı kendiniz
oluşturmayın, aksi takdirde çift kodlama (double-encode) yapmış
olursunuz.

`description` alanı, **ajanın aracı çağırıp çağırmayacağına karar
vermek için okuduğu metindir**. Açıklayıcı ve net yazın.

## Ajanların çağırabileceği araçlar için en iyi uygulamalar {#best-practices-for-agent-callable-tools}

- **Atomik işlemler.** Tek araç, tek sonuç — "deploy + scale + restart"
  işlemlerini tek bir araçta birleştirmeyin.
- **Mümkün olduğunca idempotent.** Ajanlar geçici hatalarda yeniden
  dener; idempotent olmayan araçlar çift işlem (double-spend)
  hatalarına yol açar.
- **Katı girdi şemaları.** `required` ve `enum` kısıtlamalarına sahip
  JSON şeması — ajanın hata yapma olasılıklarını daraltır.
- **Açıklayıcı hatalar.** Bir araç başarısız olduğunda, ajanın durumu
  telafi edebilmesi için net bir mesaj döndürün (ör. "App not found.
  Available: api, worker, scheduler.").
- **Önce-oku-sonra-yaz örüntüsü.** Her `do` işlemi için bir `list` /
  `status` aracı sunun — ajanlar harekete geçmeden önce kontrol eder.
- **Tehlikeli yan etkileri sınırlandırın.** Kalıcı verileri değiştiren
  veya üzerine yazan araçlar (`backup.restore`, `stack.stop`) açık onay
  bayrakları veya incelenmiş özetler (digest) gerektirmelidir.

## Yetkilendirme modeli {#auth-model}

MCP sunucusu **yerel Unix soketi güvenini devralır**. `kb mcp` komutu
hiçbir bağlantı bayrağı almaz — her zaman `~/.omnitron/daemon.sock` ile
konuşan yerel bir daemon istemcisi (`createDaemonClient()`) oluşturur.
Ajan süreci bu sokete erişebiliyorsa yönetici olarak çalışır (CLI ile
aynı model). Farklı bir işletim sistemi kullanıcısı olarak çalışan
farklı bir süreç → farklı daemon → farklı kapsam.

> **Bugün uzak/TCP MCP aktarımı yoktur.** `kb mcp` komutunun
> `--daemon-url` veya `--token` seçeneği bulunmaz; sunucu uzak bir
> daemon'a bağlanamaz. Uzak bir ana bilgisayarı yönetmek için MCP
> sunucusunu **o ana bilgisayar üzerinde** (bir SSH oturumu üzerinden
> veya konteyneri içinde) çalıştırın; böylece oradaki yerel sokete
> erişir ve ajanın işletim sistemi düzeyindeki erişimini buna göre
> sınırlandırın.

Ajanın yetkisini beklenen kapsamıyla eşleştirin. Yerel soket erişimi
fiilen yönetici yetkisi anlamına geldiğinden, en güçlü kontrol MCP
sunucusunu *nerede* çalıştırdığınız ve *hangi* ana bilgisayarın
daemon'ına erişebildiğidir.

## Yaygın ajan iş akışları {#common-agent-workflows}

### "X ne işe yarar?" {#what-does-x-do}

1. `kb.repo_map` → yön bulma
2. `kb.query "X"` → ilgili kayıtları bulma
3. `kb.get_api "X"` veya `kb.get_module "X"` → ayrıntılar
4. Ajan sonuçlara göre yanıt verir

### "Platform sağlıklı mı?" {#is-the-platform-healthy}

1. `apps.status` → daemon genel görünümü
2. `health.check` → bileşik sağlık durumu
3. `metrics.get` → CPU/bellek özeti
4. `apps.logs` → son hata filtresi
5. Ajan özetler

### "Başarısız olan bu dağıtımı düzelt" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (ve canlı yığın durumu için `stack.status`) → neyin başarısız olduğu
2. `apps.logs <appName> --level error --grep deploy` → bağlam
3. `kb.get_gotchas <appName>` → bilinen sorunlar
4. `apps.inspect <appName>` → canlı durum
5. Ajan çözüm önerir; operatör onaylar

### "Yeni bir uygulama iskeleti oluştur" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → standart iskelet
2. `kb.get_module "<related-app>"` → benzer örnek
3. Ajan dosyaları üretir; operatör inceler

## Maliyet ve gecikme {#cost-and-latency}

- Daemona yapılan **araç çağrıları** neredeyse sıfır maliyetlidir (Unix socket
  RPC).
- Anlamsal arama kullanan **KB sorguları** gömme (embedding) modellerini yükler —
  soğuk başlatma 1-2 sn ekler; sonraki sorgular bir saniyenin altındadır.
- **MCP sunucusunun kendisi** hafiftir (~50-100 MB yerleşik bellek).

Sunucuyu ajan oturumunuza eşlik eden uzun ömürlü bir süreç olarak çalıştırın;
her istemde yeniden başlatmak belirgin bir gecikme ekler.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **MCP sunucusunu bir üretim daemon soketinin yanında**
  düşünmeden **çalıştırmak**. Yerel soket erişimi yönetici yetkisine sahiptir — sunucuyu
  geliştirme/hazırlık (dev/staging) sunucularında tutun veya yıkıcı araçları
  operatör onayına bağlayın; çünkü şu anda MCP yüzeyi için belirteç (token)
  bazlı rol kapsamlandırması yoktur.
- MCP tabanlı kod incelemesinden önce CI içinde **`kb index` adımını atlamak**.
  Güncel olmayan bir KB, ajanların kendinden emin bir şekilde hata yapmasına neden olur.
- **Birden fazla eylemi atomik olarak gerçekleştiren araçlar.** Ajan
  kısmi başarıları yeniden deneyemez; daemon ise
  yarım uygulanmış bir durumda kalır.
- **Önce listelemeden değişiklik yapan araçlar.** Ajanlar, işlem yapmadan
  önce mevcut durumu görebildiklerinde daha iyi çalışır.
- **Genel amaçlı "SQL çalıştır" / "komut çalıştır" araçları.** Geniş etki
  alanına sahiptir, denetlenmesi zordur ve ajanın doğru kullanması güçtür.
  Dar kapsamlı, alana özgü araçlar çok daha etkilidir.

## Ayrıca bakınız {#see-also}

- [CLI / Bilgi tabanı](./cli.md#knowledge-base-mcp)
- [Yapılandırma](./configuration.md) — daemon yapılandırması
- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — yerel Unix soketi güven modeli
- [En iyi uygulamalar](./best-practices.md)
