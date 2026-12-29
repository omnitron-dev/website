---
sidebar_position: 15
id: "tr/omnitron/mcp"
slug: "/tr/docs/omnitron/mcp"
title: "MCP + Bilgi Tabanı"
description: "Model Context Protocol üzerinden yapay zeka ajanı entegrasyonu — bilgi tabanı (kb) + yönetim araçları."
locale: "tr"
canonicalId: "omnitron/mcp"
canonicalSha256: "e4752ccec6822a5d"
---

# MCP + bilgi tabanı {#mcp-knowledge-base}

Omnitron, yapay zeka ajanlarına (Claude, IDE asistanları, CI botları,
kod inceleme ajanları) **iki yüzey** sunan bir Model Context Protocol
sunucusu içerir:

1. **Bilgi tabanı** — kod tabanı genelinde anlamsal + tam metin aramanın
   yanı sıra API yüzeylerine, modüllere, örüntülere ve tuzaklara (gotcha)
   yapılandırılmış erişim.
2. **Yönetim düzlemi** — uygulanan MCP araç kataloğu üzerinden
   uygulamalar, altyapı, izleme, gizli bilgiler (secrets), yedeklemeler,
   dağıtımlar ve işlem hatları (pipelines). Yalnızca CLI'a özgü işlemler
   yalnızca CLI'da kalır.

`apps/omnitron/src/mcp/` ve `apps/omnitron/src/commands/kb.ts`
dosyalarına göre doğrulanmıştır.

Mevcut stdio yönetim sunucusu, daemon sahibinin yönetici Unix soketi
üzerinden bağlanır. Yalnızca güvenilir bir yerel ajan ana bilgisayarı
(host) için uygundur. Bu ana bilgisayarda görünür araçları filtrelemek
sunucu tarafında yetkilendirme (delegation) sayılmaz. Çok kullanıcılı
bir Console içine ajan yerleştirmeden önce [Ajanlar ve yetkilendirilmiş işlemler](./agents.md)
bölümüne bakın.

## Sunucuyu başlatma {#starting-the-server}

```bash
omnitron kb mcp
```

Hepsi bu kadar. Sunucu stdio (MCP aktarım biçimi) üzerinden çalışır ve
istemci akışı kapatana kadar çalışmaya devam eder. Ajan ana bilgisayar
yapılandırması genellikle şu şekilde bağlanır:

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

Kesin yapılandırma ana bilgisayara göre değişir (Claude Desktop, IDE
eklentileri, özel ajanlar).

## Ajanın gördükleri {#what-the-agent-sees}

Kullanılabilir olanlara göre koşullu olarak kaydedilen iki yüzey vardır:

| Araç grubu | Gereksinim | Kullanılamadığında |
| ---------- | ---------- | ------------------ |
| `kb.*` | KB indekslenmiş (`omnitron kb index`) | "Önce `omnitron kb index` komutunu çalıştırın" |
| `apps.*` | Daemon çalışıyor | "Daemon'ı başlatmak için `omnitron up` komutunu çalıştırın" |
| `infra.*` | Daemon çalışıyor | (aynı) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon çalışıyor | (aynı) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon çalışıyor | (aynı) |

Bir bağımlılık kullanılamadığında, ilgili araç adları **UNAVAILABLE**
taslakları (stub) olarak görünür kalır. Bunlardan birini çağırmak,
daemon'ın nasıl başlatılacağını veya KB'nin nasıl indeksleneceğini
açıklayan bir hata döndürür. Eksik veriler başarılı bir boş sonuç
olarak sunulmaz.

## KB araçları {#kb-tools}

| Araç | Amaç |
| ---- | ---- |
| `kb.query` | Kod bilgisi üzerinde anlamsal + tam metin hibrit arama. Açık uçlu sorular için. |
| `kb.get_api` | Bir sınıfın / arayüzün / tipin API yüzeyi — imzalar, dekoratörler, üyeler, kalıtım |
| `kb.get_module` | Modül bilgisi: genel bakış, spesifikasyonlar, bağımlılıklar, bağımlı modüller, tuzaklar (gotchas) |
| `kb.repo_map` | Sıkıştırılmış mimari haritası (2-5K token). **Yön bulmak için buradan başlayın.** |
| `kb.get_pattern` | Kod örneğiyle birlikte adlandırılmış tek bir geliştirme örüntüsü |
| `kb.list_patterns` | Mevcut tüm örüntüler |
| `kb.get_gotchas` | Bilinen tuzaklar ve kritik uyarılar (aşina olunmayan kodu değiştirmeden önce gereklidir) |
| `kb.search_symbols` | Ad veya türe göre sınıfları / arayüzleri / tipleri arama |
| `kb.dependencies` | Bir modül için bağımlılık grafiği — bağımlı oldukları + ona bağımlı olanlar |
| `kb.index` | Ajan üzerinden (artımlı veya tam) yeniden indeksleme tetikleme |
| `kb.status` | İndeks sağlığı, girdi sayıları, son indekslenme zaman damgası |

Ajanlar değişiklik yapmadan önce genellikle `kb.repo_map` (yön bulma),
ardından `kb.query` (bulma) ve sonra `kb.get_api` (imzayı doğrulama)
adımlarını izler.

## Yönetim araçları — uygulamalar {#management-tools--apps}

| Araç | Etki |
| ---- | ---- |
| `apps.list` | Yönetilen uygulamaların envanteri |
| `apps.start` | Ada göre bir uygulamayı başlatma |
| `apps.stop` | Bir uygulamayı durdurma (zarif kapatma + isteğe bağlı zorlama) |
| `apps.restart` | Durdurma + başlatma |
| `apps.status` | Daemon genelinde durum özeti |
| `apps.logs` | Günlükleri izleme (satır sayısı + seviye + grep) |
| `apps.scale` | `name` içindeki açık `process` havuzunu yeniden başlatmaya kadar `count` örneğe yeniden boyutlandırma |
| `apps.inspect` | Bir uygulama için derinlemesine tanılama |

`apps.scale` üç alanın tamamını gerektirir: `name`, `process` ve pozitif
bir tam sayı olan `count`. Yalnızca mevcut ve tanımlı bir havuzu
değiştirir; klasik uygulamalar ve tekiller (singleton) bu işlemi
reddeder. Döndürülen `ProcessInfoDto.processes`, seçilen havuzun
gözlemlenen boyutunu içerir. Yapılandırma değişmeden kalır, yeniden
başlatma ilk boyutunu geri yükler ve otomatik ölçeklendirme daha sonra
bunu ayarlayabilir. Mevcut sahibin `processPoolResize@1` desteğine sahip
olması gerekir; yalnızca backend güncellemesi bu sahibi yükseltmez. Bir
RPC sonucu belirsizse, yeniden denemeden önce süreci inceleyin.

## Yönetim araçları — altyapı {#management-tools--infra}

| Araç | Etki |
| ---- | ---- |
| `infra.status` | Tam altyapı durumu: konteynerler, imajlar, portlar, sağlık durumu |
| `infra.containers` | Yönetilen konteyner envanteri |
| `infra.connection` | Mantıksal bir servis için çözümlenmiş host / port / kimlik bilgileri |
| `infra.start` / `infra.stop` | Yönetilen tek bir konteyneri başlatma veya durdurma |
| `infra.logs` | Tek bir konteynerin günlüklerini izleme |
| `infra.log_stats` | Günlük alım sayaçları (depolanan, düşürülen, arabelleğe alınan) |

> `infra.psql` veya `infra.redis` aracı yoktur. Her ikisi de burada
> listelenmişti ve her ikisi de var olmayan RPC'leri çağırıyordu;
> rastgele bir SQL ifadesini veya Redis komutunu çalıştıran bir servis
> yoktur ve ajanın konuştuğu herkesin erişebileceği böyle bir servis
> eklemek, kapatılacak bir boşluktan ziyade bir operatörün vereceği bir
> karardır. Etki alanının yalnızca komutu yazan kişiyle sınırlı olduğu
> ana makinede `omnitron infra psql` komutunu kullanın.
>
> Altyapı sağlama (`infra.up` / `infra.down`) da benzer şekilde yalnızca
> CLI'a özgüdür: tüm bir yığın için konteynerleri başlatır ve durdurur;
> bu varsayılan olarak bir ajana devredilecek bir yetki değildir.

## Yönetim araçları — izleme {#management-tools--monitoring}

| Araç | Etki |
| ---- | ---- |
| `monitoring.snapshot` | Sınırlı metrikler, uyarı özeti ve alım kaybı kanıtları; kısmi kaynaklar açıkça belirtilir |
| `metrics.series` | Belirli uygulama/metrik adları ve sınırlı bir geçmiş zaman penceresi |
| `alerts.active` | Tetiklenen en fazla 100 uyarıyı onaylamadan (acknowledge etmeden) okuma |
| `health.check` | Tek bir uygulama için aktif yoklamalar veya `app` belirtilmezse tüm platform için |
| `metrics.get` | Toplu metrik anlık görüntüsü |
| `metrics.app` | Uygulama bazlı metrikler |
| `logs.query` | Depolanan günlükler. Tam metin filtresi `search` alanıdır; `limit` / `offset` ile sayfalandırılır |
| `logs.tail` | En son girdiler, en eskiden yeniye doğru — neredeyse gerçek zamanlı izleme için yoklayın |
| `logs.stats` | Kesin depolanan kayıt sayıları; büyük bir arşivi tarayabileceğinden sık yoklamadan kaçının |

## Yönetim araçları — kontrol düzlemi {#management-tools--control-plane}

| Araç | Etki |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Yığın (stack) yaşam döngüsü |
| `project.list` / `project.scan` / `project.apps` | Proje kayıt defteri |
| `secret.list` / `secret.get` / `secret.set` | Gizli bilgi (secret) yönetimi |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Veritabanı yedekleme |
| `deploy.history` | Saklanan eski uygulama işlemi kayıtları; dağıtımları açık bir `release` ile `stack.start` üzerinden yapın |
| `fleet.status` / `fleet.summary` | Filo düğümleri ve sayıları |
| `k8s.pods` / `k8s.scale` | Kubernetes pod'ları + ölçeklendirme |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Yönetici Xec otomasyonu; `pipeline.run` ve `pipeline.prepare` incelenmiş tanımdan gelen `expectedRevision` değerini gerektirir |

Bilinçli olarak sunulmayanlar: `stack.create` (yığın oluşturma
`omnitron stack create` ile yapılır ve yanlış yapılması altyapıyı
atıl durumda bırakabilir), `deploy.build`, `cluster.status`,
`fleet.health` ve iki `webapp.*` aracı — Console, arkasında bir
servis olmadan Docker'ı yerel olarak çalıştıran bir CLI komutu
tarafından yönetilir.

Canlı katalog olarak kayıtlı `tools/list` yanıtını kullanın. Bu yanıt,
bu sürecin erişebildiği daemon ve KB servislerine bağlıdır. Tiplendirilmiş
işleyiciler (handlers), her CLI komutunun bir servis uç noktasına sahip
olduğunu varsaymak yerine mevcut RPC yöntemlerini çağırır.

Sınırlar, yetki ve iptal davranışları için [sınırlı izleme kanıtları](./observability.md#bounded-queries-and-agent-evidence)
ve [Xec otomasyonu](./automation.md) bölümlerine bakın.

## KB indeks yaşam döngüsü {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

İndeks `~/.omnitron/kb.db` (SurrealKV) konumunda tutulur. Şema:

- **Symbols** — sınıflar, arayüzler, tipler, fonksiyonlar, enum'lar
- **Modules** — genel bakış, bağımlılıklar ve tuzaklarla birlikte paketler
- **Patterns** — kanonik geliştirme tarifleri
- **Gotchas** — modül başına bilinen tuzaklar
- **Docs** — sembollerle birlikte indekslenen uzun biçimli markdown belgeleri

Hibrit arama şunları birleştirir:
- Adlar + belgeler üzerinde tam metin BM25 araması
- "Açık uçlu soru" tarzı sorgular için anlamsal gömmeler (semantic embeddings, mevcut olduğunda)

Her iki indeks de `omnitron kb index` sırasında güncellenir.

## Monorepo için indeksleme stratejisi {#indexing-strategy-for-a-monorepo}

Yeniden indeksleme varsayılan olarak artımlıdır (manifest önbellekli);
dolayısıyla bir dizi düzenlemeden sonra düz `omnitron kb index`
çalıştırmak düşük maliyetlidir — bunu bir pre-commit kancasına bağlayın
veya genel yüzeyleri değiştirdiğinizde manuel olarak çalıştırın.
CI / üretim okumaları için:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Tam yeniden indeksleme idempotent ve sınırlıdır — büyük kod
tabanlarında bile genellikle dakikalar içinde tamamlanır.

`OMNITRON_ROOT` ortam değişkeni indekslenen kök dizini belirler
(varsayılan `cwd`). MCP sunucusunu proje dizininin dışından
çalıştırırken kullanışlıdır.

## Araç geliştirme (MCP'yi genişletme) {#tool-authoring-extend-mcp}

Araçlar `apps/omnitron/src/mcp/tool-groups/` altında yer alır. Her
grup bir fabrika (factory) fonksiyonu dışa aktarır:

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

`kb mcp` komutuna kaydedin (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Araç tanımı arayüzü `IMcpToolDef`'tir (`apps/omnitron/src/mcp/types.ts`
içinde); mevcut grup fabrikaları (`createKbTools`, `createAppsTools`, …)
ilgili istemciyi/servisi gevşek tiplenmiş `any` olarak alır. İşleyiciler
ham bir nesne veya dize döndürür — `McpBridge` bunu `JSON.stringify` ile
serileştirir ve `{ content: [...] }` zarfına sarar; bu zarfı kendiniz
oluşturmayın, aksi halde çift kodlama (double-encode) yaparsınız.

`description` alanı, **ajanın aracı çağırıp çağırmayacağına karar
vermek için okuduğu metindir**. Açık ve spesifik yazın.

## Ajan tarafından çağrılabilir araçlar için en iyi uygulamalar {#best-practices-for-agent-callable-tools}

- **Atomik işlemler.** Tek araç, tek sonuç — "deploy + scale + restart"
  gibi işlemleri tek bir araçta birleştirmeyin.
- **Mümkün olduğunda idempotentlik.** Ajanlar geçici hatalarda yeniden
  dener; idempotent olmayan araçlar çift işlem (double-spend) hatalarına
  yol açar.
- **Katı girdi şemaları.** `required` ve `enum` kısıtlamalarına sahip
  JSON şeması — ajanın hata yapma biçimlerini daraltır.
- **Açıklayıcı hatalar.** Bir araç başarısız olduğunda, ajanın durumu
  düzeltebilmesi için net bir mesaj döndürün (ör. "App not found.
  Available: api, worker, scheduler.").
- **Önce oku sonra yaz örüntüsü.** Her `do` eylemi için bir `list` /
  `status` aracı sunun — ajanlar harekete geçmeden önce kontrol eder.
- **Tehlikeli yan etkileri sınırlandırın.** Kalıcı verileri değiştiren
  veya üzerine yazan araçlar (`backup.restore`, `stack.stop`) açık onay
  bayrakları veya incelenmiş özet değerleri (digest) gerektirmelidir.

## Kimlik doğrulama modeli {#auth-model}

MCP sunucusu **yerel Unix soketi güvenini miras alır**. `kb mcp`
komutu hiçbir bağlantı bayrağı almaz — her zaman `~/.omnitron/daemon.sock`
soketiyle konuşan yerel bir daemon istemcisi (`createDaemonClient()`)
oluşturur. Ajan süreci bu sokete ulaşabiliyorsa yönetici olarak çalışır
(CLI ile aynı model). Farklı bir işletim sistemi kullanıcısı olarak
çalışan başka bir süreç → farklı daemon → farklı kapsam anlamına gelir.

> **Bugün uzak/TCP MCP aktarımı yoktur.** `kb mcp` komutunda
> `--daemon-url` veya `--token` seçeneği bulunmaz; sunucu uzak bir
> daemon'a yönlendirilemez. Uzak bir ana makineyi yönetmek için MCP
> sunucusunu **o ana makinede** (bir SSH oturumu üzerinden veya
> konteynerinin içinde) çalıştırın; böylece oradaki yerel sokete
> ulaşır ve ajanın işletim sistemi düzeyindeki erişimini buna göre
> sınırlandırabilirsiniz.

Ajanın yetkisini beklenen kapsamıyla eşleştirin. Yerel soket erişimi
fiilen yönetici yetkisi anlamına geldiğinden, en güçlü kontrol MCP
sunucusunu *nerede* çalıştırdığınız ve *hangi* ana makinenin daemon'ına
erişebildiğidir.

## Yaygın ajan iş akışları {#common-agent-workflows}

### "X ne yapar?" {#what-does-x-do}

1. `kb.repo_map` → genel yapıyı kavra
2. `kb.query "X"` → ilgili kayıtları bul
3. `kb.get_api "X"` veya `kb.get_module "X"` → ayrıntılar
4. Ajan sonuçlardan yanıt verir

### "Platform sağlıklı mı?" {#is-the-platform-healthy}

1. `apps.status` → daemon genel görünümü
2. `health.check` → bileşik sağlık durumu
3. `metrics.get` → CPU/bellek toplu metrikleri
4. `apps.logs` → son hatalar filtresi
5. Ajan özetler

### "Başarısız olan bu dağıtımı düzelt" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (ve canlı yığın durumu için `stack.status`) → neyin başarısız olduğu
2. `apps.logs <appName> --level error --grep deploy` → bağlam
3. `kb.get_gotchas <appName>` → bilinen sorunlar
4. `apps.inspect <appName>` → canlı durum
5. Ajan düzeltme önerir; operatör onaylar

### "Yeni bir uygulama iskeleti oluştur" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanonik iskelet
2. `kb.get_module "<related-app>"` → benzer örnek
3. Ajan dosyaları üretir; operatör gözden geçirir

## Maliyet ve gecikme {#cost-and-latency}

- Daemon'a yapılan **araç çağrıları** neredeyse sıfır maliyetlidir (Unix soket RPC).
- Anlamsal arama kullanan **KB sorguları** gömme (embedding) modellerini yükler — soğuk başlangıç 1-2 sn ekler; sonraki sorgular bir saniyenin altındadır.
- **MCP sunucusunun kendisi** hafiftir (~50-100 MB yerleşik bellek).

Ajan oturumunuzla birlikte uzun ömürlü bir yardımcı süreç olarak çalıştırın; her istemde yeniden başlatmak fark edilir bir gecikme ekler.

## Anti-pattern'ler {#anti-patterns}

- **MCP sunucusunu düşünmeden bir üretim (production) daemon soketinin yanında çalıştırmak.** Yerel soket erişimi yönetici düzeyindedir — bugün MCP yüzeyi için belirteç (token) başına rol kapsamlandırması olmadığından, sunucuyu geliştirme/hazırlık (dev/staging) makinelerinde tutun veya yıkıcı araçları operatör onayının arkasına alın.
- **MCP tabanlı kod incelemesinden önce CI'da `kb index` adımını atlamak.** Güncel olmayan KB, ajanların kendinden emin şekilde yanılmasına yol açar.
- **Birden fazla eylemi atomik olarak gerçekleştiren araçlar.** Ajan kısmi başarıları yeniden deneyemez; daemon yarım uygulanmış bir durumda kalır.
- **Önce listelemeden değişiklik yapan araçlar.** Ajanlar, harekete geçmeden önce mevcut durumu görebildiklerinde daha iyi çalışır.
- **Genel amaçlı "SQL çalıştır" / "komut çalıştır" araçları.** Etki alanı geniştir, denetlenmesi zordur ve ajanın doğru kullanması güçtür. Alana özgü dar kapsamlı araçlar her zaman daha iyidir.

## Ayrıca bakınız {#see-also}

- [CLI / Bilgi tabanı](./cli.md#knowledge-base-mcp)
- [Yapılandırma](./configuration.md) — daemon yapılandırması
- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — yerel Unix soketi güven modeli
- [En iyi uygulamalar](./best-practices.md)
