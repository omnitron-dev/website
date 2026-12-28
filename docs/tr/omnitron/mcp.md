---
sidebar_position: 15
id: "tr/omnitron/mcp"
slug: "/tr/docs/omnitron/mcp"
title: "MCP + Bilgi tabanı"
description: "Model Context Protocol aracılığıyla yapay zeka ajanı entegrasyonu — kb + yönetim araçları."
locale: "tr"
canonicalId: "omnitron/mcp"
canonicalSha256: "b52a8eb557c65cff"
---

# MCP + bilgi tabanı {#mcp-knowledge-base}

Omnitron, yapay zeka ajanlarına (Claude, IDE asistanları, CI botları, kod inceleme ajanları) **iki yüzey** sunan bir Model Context Protocol sunucusu içerir:

1. **Bilgi tabanı (Knowledge base)** — kod tabanı genelinde anlamsal + tam metin araması; ayrıca API yüzeylerine, modüllere, örüntülere ve tuzaklara (gotchas) yapılandırılmış erişim.
2. **Yönetim düzlemi (Management plane)** — uygulanan MCP araç kataloğu üzerinden uygulamalar, altyapı, izleme, gizli anahtarlar (secrets), yedeklemeler, dağıtımlar (deploys) ve ardışık düzenler (pipelines). Yalnızca CLI'a özgü işlemler CLI'da kalmaya devam eder.

`apps/omnitron/src/mcp/` ve `apps/omnitron/src/commands/kb.ts` dosyalarına göre doğrulanmıştır.

Mevcut stdio yönetim sunucusu, daemon sahibinin yönetici Unix soketi üzerinden bağlanır. Yalnızca güvenilir bir yerel ajan konağı (host) için uygundur. Bu konakta görünür araçları filtrelemek sunucu tarafı yetkilendirme devri değildir. Çok kullanıcılı bir Console içine ajan yerleştirmeden önce [Ajanlar ve devredilen işlemler](./agents.md) belgesine bakın.

## Sunucuyu başlatma {#starting-the-server}

```bash
omnitron kb mcp
```

Hepsi bu kadar. Sunucu stdio (MCP aktarım biçimi) üzerinde çalışır ve istemci akışı kapatana kadar çalışmaya devam eder. Ajan konağı yapılandırması genellikle şu şekilde bağlanır:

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

Kesin yapılandırma konağa göre (Claude Desktop, IDE eklentileri, özel ajanlar) değişiklik gösterir.

## Ajanın gördükleri {#what-the-agent-sees}

Kullanılabilir olanlara bağlı olarak koşullu biçimde kaydedilen iki yüzey vardır:

| Araç grubu | Gereksinim | Kullanılamadığında |
| ---------- | ---------- | ------------------ |
| `kb.*` | KB dizinlenmiş olmalı (`omnitron kb index`) | "Önce `omnitron kb index` çalıştırın" |
| `apps.*` | Daemon çalışıyor olmalı | "Daemon'u başlatmak için `omnitron up` çalıştırın" |
| `infra.*` | Daemon çalışıyor olmalı | (aynı) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon çalışıyor olmalı | (aynı) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon çalışıyor olmalı | (aynı) |

Bir bağımlılık kullanılamadığında, ilgili araç adları **UNAVAILABLE** taslakları (stubs) olarak görünür kalır. Bunlardan birini çağırmak, daemon'un nasıl başlatılacağını veya KB'nin nasıl dizinleneceğini açıklayan bir hata döndürür. Eksik veriler başarılı ve boş bir sonuç gibi sunulmaz.

## KB araçları {#kb-tools}

| Araç | Amaç |
| ---- | ---- |
| `kb.query` | Kod bilgisi üzerinde anlamsal + tam metin hibrit araması. Açık uçlu sorular için. |
| `kb.get_api` | Bir sınıf / arayüz / türün API yüzeyi — imzalar, dekoratörler, üyeler, kalıtım |
| `kb.get_module` | Modül bilgisi: genel bakış, spesifikasyonlar, bağımlılıklar, bağımlı modüller, tuzaklar |
| `kb.repo_map` | Sıkıştırılmış mimari haritası (2-5K token). **Yön bulmak için buradan başlayın.** |
| `kb.get_pattern` | Kod örneğiyle birlikte adlandırılmış bir geliştirme örüntüsü |
| `kb.list_patterns` | Mevcut tüm örüntüler |
| `kb.get_gotchas` | Bilinen tuzaklar ve kritik uyarılar (aşina olunmayan kodu değiştirmeden önce vazgeçilmezdir) |
| `kb.search_symbols` | Sınıfları / arayüzleri / türleri ada veya türe göre arayın |
| `kb.dependencies` | Bir modül için bağımlılık grafiği — bağımlı oldukları + ona bağımlı olanlar |
| `kb.index` | Ajandan (artımlı veya tam) yeniden dizinleme tetikleyin |
| `kb.status` | Dizin sağlığı, kayıt sayıları, son dizinleme zaman damgası |

Ajanlar değişiklik yapmadan önce genellikle `kb.repo_map` (yön bulma), ardından `kb.query` (bulma) ve sonra `kb.get_api` (imza doğrulama) adımlarını izler.

## Yönetim araçları — uygulamalar {#management-tools--apps}

| Araç | Etki |
| ---- | ---- |
| `apps.list` | Yönetilen uygulamaların envanteri |
| `apps.start` | Ada göre bir uygulamayı başlatır |
| `apps.stop` | Bir uygulamayı durdurur (zarif + isteğe bağlı zorla) |
| `apps.restart` | Durdurur + başlatır |
| `apps.status` | Daemon genelinde durum özeti |
| `apps.logs` | Son günlükleri izler (satırlar + seviye + grep) |
| `apps.scale` | `name` içindeki açık `process` havuzunu yeniden başlatmaya kadar `count` örneğe ölçeklendirir |
| `apps.inspect` | Bir uygulama için derinlemesine tanılama |

`apps.scale` her üç alanı da gerektirir: `name`, `process` ve pozitif bir tam sayı olan `count`. Yalnızca mevcut tanımlı bir havuzu değiştirir; klasik uygulamalar ve tekil örnekler (singletons) reddedilir. Döndürülen `ProcessInfoDto.processes` alanı, seçilen havuzun gözlemlenen boyutunu içerir. Yapılandırma değişmeden kalır, yeniden başlatma başlangıç boyutunu geri yükler ve otomatik ölçeklendirme sonrasında bunu ayarlayabilir. Mevcut sahip `processPoolResize@1` desteğine sahip olmalıdır; yalnızca arka uç güncellemesi bu sahibi yükseltmez. Bir RPC sonucu belirsizse, yeniden denemeden önce süreci inceleyin.

## Yönetim araçları — altyapı {#management-tools--infra}

| Araç | Etki |
| ---- | ---- |
| `infra.status` | Tam altyapı durumu: konteynerler, imajlar, portlar, sağlık |
| `infra.containers` | Yönetilen konteyner envanteri |
| `infra.connection` | Mantıksal bir servis için çözümlenmiş konak / port / kimlik bilgileri |
| `infra.start` / `infra.stop` | Yönetilen bir konteyneri başlatır veya durdurur |
| `infra.logs` | Bir konteynerin son günlüklerini izler |
| `infra.log_stats` | Günlük alım sayaçları (depolanan, düşürülen, arabelleğe alınan) |

> `infra.psql` veya `infra.redis` mevcut değildir. Her ikisi de burada
> listelenmişti ve her ikisi de var olmayan RPC'leri çağırıyordu; rastgele
> bir SQL ifadesi veya Redis komutu çalıştıran bir servis yoktur ve ajanın
> konuştuğu herkesin erişebileceği böyle bir servis eklemek, doldurulacak
> bir boşluktan ziyade operatörün vereceği bir karardır. Etki alanının
> komutu yazan kişiyle sınırlı olduğu konak makinede `omnitron infra psql`
> komutunu kullanın.
>
> Sağlama (`infra.up` / `infra.down`) da aynı şekilde yalnızca CLI'a
> özgüdür: tüm bir yığın (stack) için konteynerleri başlatır ve durdurur;
> bu, varsayılan olarak bir ajana devredilecek bir yetki değildir.

## Yönetim araçları — izleme {#management-tools--monitoring}

| Araç | Etki |
| ---- | ---- |
| `monitoring.snapshot` | Sınırlı metrikler, uyarı özeti ve alım kaybı kanıtları; kısmi kaynaklar açıkça belirtilir |
| `metrics.series` | Açık uygulama/metrik adları ve sınırlı bir geçmiş zaman penceresi |
| `alerts.active` | Onaylamadan en fazla 100 aktif uyarıyı okur |
| `health.check` | Tek bir uygulama için veya `app` belirtilmediğinde tüm platform için aktif problar |
| `metrics.get` | Toplu metrik anlık görüntüsü |
| `metrics.app` | Uygulama bazında metrikler |
| `logs.query` | Depolanan günlükler. Tam metin filtresi `search`; sayfalama için `limit` / `offset` kullanılır |
| `logs.tail` | En yeni kayıtlar, eskiden yeniye — neredeyse gerçek zamanlı izleme için yoklayın |
| `logs.stats` | Kesin depolanan kayıt sayıları; büyük bir arşivi tarayabileceğinden sık yoklamadan kaçının |

## Yönetim araçları — kontrol düzlemi {#management-tools--control-plane}

| Araç | Etki |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Yığın (stack) yaşam döngüsü |
| `project.list` / `project.scan` / `project.apps` | Proje kayıt defteri |
| `secret.list` / `secret.get` / `secret.set` | Gizli anahtar (secret) yönetimi |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Veritabanı yedekleme |
| `deploy.history` | Saklanan eski uygulama işlem kayıtları; dağıtımları açık bir `release` belirterek `stack.start` üzerinden yapın |
| `fleet.status` / `fleet.summary` | Filo düğümleri ve sayıları |
| `k8s.pods` / `k8s.scale` | Kubernetes pod'ları + ölçeklendirme |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Yönetici Xec otomasyonu; `pipeline.run` ve `pipeline.prepare` gözden geçirilmiş tanımdan gelen `expectedRevision` değerini gerektirir |

Bilinçli olarak sunulmayan araçlar: `stack.create` (yığın oluşturma `omnitron stack create` ile yapılır ve yanlış yapılması altyapıyı askıda bırakır), `deploy.build`, `cluster.status`, `fleet.health` ve iki `webapp.*` aracı — Console, arkasında bir servis olmadan yerel olarak Docker çalıştıran bir CLI komutu tarafından yönetilir.

Canlı katalog olarak kayıtlı `tools/list` yanıtını kullanın. Bu yanıt, bu süreç tarafından erişilebilen daemon ve KB servislerine bağlıdır. Tipli işleyiciler (typed handlers), her CLI komutunun bir servis uç noktasına sahip olduğunu varsaymak yerine mevcut RPC yöntemlerini çağırır.

Sınırlar, yetki ve iptal davranışı için [sınırlı izleme kanıtları](./observability.md#bounded-queries-and-agent-evidence) ve [Xec otomasyonu](./automation.md) belgelerine bakın.

## KB dizin yaşam döngüsü {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Dizin `~/.omnitron/kb.db` (SurrealKV) konumunda tutulur. Şema:

- **Semboller (Symbols)** — sınıflar, arayüzler, türler, fonksiyonlar, enum'lar
- **Modüller (Modules)** — genel bakış, bağımlılıklar ve tuzakları içeren paketler
- **Örüntüler (Patterns)** — standart geliştirme reçeteleri
- **Tuzaklar (Gotchas)** — modül başına bilinen tuzaklar
- **Belgeler (Docs)** — sembollerle birlikte dizinlenen uzun biçimli markdown dosyaları

Hibrit arama şunları birleştirir:
- Adlar ve belgeler üzerinde tam metin BM25
- "Açık uçlu soru" tarzı aramalar için (mevcut olduğunda) anlamsal gömmeler (semantic embeddings)

Her iki dizin de `omnitron kb index` sırasında güncellenir.

## Bir monorepo için dizinleme stratejisi {#indexing-strategy-for-a-monorepo}

Yeniden dizinleme varsayılan olarak artımlıdır (manifest önbellekli); bu nedenle bir dizi düzenlemeden sonra düz `omnitron kb index` çalıştırmak düşük maliyetlidir — bunu bir pre-commit kancasına bağlayın veya genel yüzeyleri değiştirdiğinizde manuel olarak çalıştırın. CI / üretim okumaları için:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Tam yeniden dizinleme idempotent ve sınırlıdır — büyük kod tabanlarında bile genellikle birkaç dakika sürer.

`OMNITRON_ROOT` ortam değişkeni dizinlenen kökü belirler (varsayılan `cwd`). MCP sunucusunu proje dizininin dışından çalıştırırken kullanışlıdır.

## Araç yazımı (MCP'yi genişletme) {#tool-authoring-extend-mcp}

Araçlar `apps/omnitron/src/mcp/tool-groups/` altında yer alır. Her grup bir fabrika fonksiyonu dışa aktarır:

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

Araç tanımlama arayüzü `IMcpToolDef`'tir (`apps/omnitron/src/mcp/types.ts` içinde); mevcut grup fabrikalarının (`createKbTools`, `createAppsTools`, …) tamamı ilgili istemciyi/servisi gevşek tipli `any` olarak alır. İşleyiciler ham bir nesne veya string döndürür — `McpBridge` bunu `JSON.stringify` ile serileştirir ve `{ content: [...] }` zarfına sarar; bu zarfı kendiniz oluşturmayın, aksi halde çift kodlama (double-encode) yaparsınız.

`description` alanı, **ajanın aracı çağırıp çağırmayacağına karar vermek için okuduğu metindir**. Bunu belirgin ve net yazın.

## Ajan tarafından çağrılabilen araçlar için en iyi pratikler {#best-practices-for-agent-callable-tools}

- **Atomik işlemler.** Bir araç, tek bir sonuç — "deploy + scale + restart" işlemlerini tek bir araçta birleştirmeyin.
- **Mümkün olduğunda idempotentlik.** Ajanlar geçici hatalarda yeniden dener; idempotent olmayan araçlar çift işlem (double-spend) hatalarına yol açar.
- **Katı girdi şemaları.** `required` ve `enum` kısıtlamalarına sahip JSON şeması, ajanın hata yapma biçimlerini daraltır.
- **Açıklayıcı hatalar.** Bir araç başarısız olduğunda, ajanın durumu düzeltebilmesi için net bir mesaj döndürün (ör. "App not found. Available: api, worker, scheduler.").
- **Önce oku sonra yaz örüntüsü.** Her `do` işlemi için bir `list` / `status` sunun — ajanlar harekete geçmeden önce kontrol eder.
- **Tehlikeli yan etkileri sınırlayın.** Kalıcı verileri değiştiren veya üzerine yazan araçlar (`backup.restore`, `stack.stop`) açık onay bayrakları veya gözden geçirilmiş özetler (digests) gerektirmelidir.

## Kimlik doğrulama modeli {#auth-model}

MCP sunucusu **yerel Unix soketi güvenini devralır**. `kb mcp` komutu hiçbir bağlantı bayrağı almaz — her zaman `~/.omnitron/daemon.sock` ile konuşan yerel bir daemon istemcisi (`createDaemonClient()`) oluşturur. Ajan süreci bu sokete erişebiliyorsa yönetici olarak çalışır (CLI ile aynı model). Farklı bir işletim sistemi kullanıcısı olarak çalışan başka bir süreç → farklı daemon → farklı kapsam anlamına gelir.

> **Bugün için uzak/TCP MCP aktarımı yoktur.** `kb mcp` komutunda
> `--daemon-url` veya `--token` seçeneği bulunmaz; sunucu uzak bir
> daemon'a yönlendirilemez. Uzak bir konağı yönetmek için MCP sunucusunu
> **o konak üzerinde** (bir SSH oturumu üzerinden veya konteyneri içinde)
> çalıştırarak oradaki yerel sokete ulaşmasını sağlayın ve ajanın
> işletim sistemi düzeyindeki erişimini buna göre sınırlandırın.

Ajanın yetkisini beklenen kapsamıyla eşleştirin. Yerel soket erişimi fiilen yönetici yetkisi olduğundan, en güçlü kontrol mekanizması MCP sunucusunu *nerede* çalıştırdığınız ve *hangi* konağın daemon'una erişebildiğidir.

## Yaygın ajan iş akışları {#common-agent-workflows}

### "X ne yapar?" {#what-does-x-do}

1. `kb.repo_map` → yönelimi belirle
2. `kb.query "X"` → ilgili kayıtları bul
3. `kb.get_api "X"` veya `kb.get_module "X"` → ayrıntılar
4. Ajan sonuçlara göre yanıt verir

### "Platform sağlıklı mı?" {#is-the-platform-healthy}

1. `apps.status` → daemon genel görünümü
2. `health.check` → bileşik sağlık durumu
3. `metrics.get` → CPU/bellek toplam değerleri
4. `apps.logs` → son hata filtresi
5. Ajan özetler

### "Başarısız olan bu dağıtımı düzelt" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (ve canlı yığın durumu için `stack.status`) → neyin başarısız olduğu
2. `apps.logs <appName> --level error --grep deploy` → bağlam
3. `kb.get_gotchas <appName>` → bilinen sorunlar
4. `apps.inspect <appName>` → canlı durum
5. Ajan bir düzeltme önerir; operatör onaylar

### "Yeni bir uygulama iskeleti oluştur" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanonik iskelet
2. `kb.get_module "<related-app>"` → benzer örnek
3. Ajan dosyaları üretir; operatör gözden geçirir

## Maliyet ve gecikme {#cost-and-latency}

- Daemon'a yapılan **araç çağrıları** neredeyse ücretsizdir (Unix soket
  RPC).
- Anlamsal arama kullanan **KB sorguları** gömme (embedding) modellerini yükler —
  soğuk başlatma 1-2 sn ekler; sonraki sorgular bir saniyenin altındadır.
- **MCP sunucusunun kendisi** hafiftir (~50-100 MB yerleşik bellek).

Bunu ajan oturumunuza eşlik eden uzun ömürlü bir süreç olarak çalıştırın;
her istemde yeniden başlatmak fark edilir bir gecikme ekler.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Üzerinde düşünmeden MCP sunucusunu bir üretim daemon soketinin yanında
  çalıştırmak.** Yerel soket erişimi yönetici yetkisindedir — günümüzde MCP
  yüzeyi için belirteç (token) bazlı rol kapsamlandırması bulunmadığından,
  sunucuyu geliştirme/hazırlık konaklarında tutun veya yıkıcı araçları
  operatör onayının arkasına alın.
- **MCP tabanlı kod incelemesinden önce CI'da `kb index` adımını atlamak.**
  Güncelliğini yitirmiş bir KB, ajanların kendinden emin bir şekilde yanlış yanıtlar vermesine yol açar.
- **Birden fazla eylemi atomik olarak gerçekleştiren araçlar.** Ajan
  kısmi başarıları yeniden deneyemez; daemon yarı uygulanmış bir durumda
  kalır.
- **Önce listelemeden değişiklik yapan araçlar.** Ajanlar, harekete geçmeden
  önce mevcut durumu görebildiklerinde daha iyi çalışır.
- **Genel amaçlı "SQL çalıştır" / "komut çalıştır" araçları.** Etki alanı
  geniştir, denetlenmesi zordur ve ajanın bunları doğru kullanması güçtür.
  Dar kapsamlı, alana özgü araçlar daha iyi sonuç verir.

## Ayrıca bakınız {#see-also}

- [CLI / Bilgi tabanı](./cli.md#knowledge-base-mcp)
- [Yapılandırma](./configuration.md) — daemon yapılandırması
- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — yerel Unix soketi güven modeli
- [En iyi uygulamalar](./best-practices.md)
