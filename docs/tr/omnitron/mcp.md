---
sidebar_position: 15
id: "tr/omnitron/mcp"
slug: "/tr/docs/omnitron/mcp"
title: "MCP + Bilgi tabanı"
description: "Model Context Protocol üzerinden yapay zekâ ajanı entegrasyonu — kb + yönetim araçları."
locale: "tr"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + bilgi tabanı {#mcp-knowledge-base}

Omnitron, yapay zekâ ajanlarına (Claude, IDE asistanları, CI botları, kod inceleme ajanları) **iki yüzey** sunan bir Model Context Protocol sunucusuyla birlikte gelir:

1. **Bilgi tabanı** — kod tabanı genelinde anlamsal + tam metin aramanın yanı sıra API yüzeylerine, modüllere, örüntülere ve bilinen tuzaklara yapılandırılmış erişim.
2. **Yönetim düzlemi** — uygulanan MCP araç kataloğu aracılığıyla uygulamalar, altyapı, izleme, gizli veriler, yedekler, dağıtımlar ve boru hatları. Yalnızca CLI’ya özgü işlemler yalnızca CLI’da kalır.

`apps/omnitron/src/mcp/` ve `apps/omnitron/src/commands/kb.ts` ile doğrulanmıştır.

Mevcut stdio yönetim sunucusu, arka plan hizmeti sahibinin yönetici Unix soketi üzerinden bağlanır. Yalnızca güvenilir bir yerel ajan ana bilgisayarı için uygundur. Bu ana bilgisayarda görünür araçları filtrelemek sunucu taraflı yetki devri değildir. Çok kullanıcılı bir Console içine bir ajan gömmeden önce [Ajanlar ve yetki devredilen işlemler](./agents.md) belgesine bakın.

## Sunucuyu başlatma {#starting-the-server}

```bash
omnitron kb mcp
```

Hepsi bu kadar. Sunucu stdio (MCP iletişim biçimi) üzerinde çalışır ve istemci akışı kapatana kadar çalışmaya devam eder. Ajan ana bilgisayar yapılandırması genellikle şu şekilde bağlanır:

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

Tam yapılandırma ana bilgisayara göre değişir (Claude Desktop, IDE eklentileri, özel ajanlar).

## Ajanın gördükleri {#what-the-agent-sees}

Kullanılabilir olana bağlı olarak koşullu biçimde kaydedilen iki yüzey:

| Araç grubu | Gereksinim | Kullanılamadığında |
| ---------- | ---------- | ------------------ |
| `kb.*` | Bilgi tabanı indekslenmiş (`omnitron kb index`) | "Önce `omnitron kb index` çalıştırın" |
| `apps.*` | Arka plan hizmeti çalışıyor | "Arka plan hizmetini başlatmak için `omnitron up` çalıştırın" |
| `infra.*` | Arka plan hizmeti çalışıyor | (aynı) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Arka plan hizmeti çalışıyor | (aynı) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Arka plan hizmeti çalışıyor | (aynı) |

Bir bağımlılık kullanılamadığında, ilgili araç adları **UNAVAILABLE** taslakları olarak görünür kalır. Bunlardan birini çağırmak, arka plan hizmetinin nasıl başlatılacağını veya bilgi tabanının nasıl indeksleneceğini açıklayan bir hata döndürür. Eksik veriler başarılı ve boş bir sonuç gibi sunulmaz.

## Bilgi tabanı araçları {#kb-tools}

| Araç | Amaç |
| ---- | ---- |
| `kb.query` | Kod bilgisi üzerinde anlamsal + tam metin hibrit arama. Açık uçlu sorular. |
| `kb.get_api` | Bir sınıfın / arayüzün / türün API yüzeyi — imzalar, dekoratörler, üyeler, kalıtım |
| `kb.get_module` | Modül bilgisi: genel bakış, belirtimler, bağımlılıklar, bağımlı modüller, bilinen tuzaklar |
| `kb.repo_map` | Sıkıştırılmış mimari haritası (2-5K token). **Yön bulmak için buradan başlayın.** |
| `kb.get_pattern` | Kod örneğiyle birlikte adlandırılmış bir geliştirme örüntüsü |
| `kb.list_patterns` | Mevcut tüm örüntüler |
| `kb.get_gotchas` | Bilinen tuzaklar ve kritik uyarılar (aşina olunmayan kodu değiştirmeden önce vazgeçilmezdir) |
| `kb.search_symbols` | Sınıfları / arayüzleri / türleri ada veya türe göre arayın |
| `kb.dependencies` | Bir modül için bağımlılık grafiği — bağımlı oldukları + ona bağımlı olanlar |
| `kb.index` | Ajandan (artımlı veya tam) yeniden indeksleme tetikleyin |
| `kb.status` | İndeks sağlığı ve girdi sayıları |

Ajanlar değişiklik yapmadan önce genellikle `kb.repo_map` (yön bulma), ardından `kb.query` (bulma) ve sonrasında `kb.get_api` (imza doğrulama) sırasını izler.

## Yönetim araçları — uygulamalar {#management-tools--apps}

| Araç | Etki |
| ---- | ---- |
| `apps.list` | Yönetilen uygulamaların envanteri |
| `apps.start` | Bir uygulamayı ada göre başlat |
| `apps.stop` | Bir uygulamayı durdur (zarif + isteğe bağlı zorla) |
| `apps.restart` | Durdur + başlat |
| `apps.status` | Arka plan hizmeti genelinde durum özeti |
| `apps.logs` | Günlükleri izle (satır sayısı + seviye + grep) |
| `apps.scale` | `name` içindeki açık `process` havuzunu yeniden başlatmaya kadar `count` örneğe yeniden boyutlandır |
| `apps.inspect` | Bir uygulama için derin tanılama |

`apps.scale` üç alanın tamamını gerektirir: `name`, `process` ve pozitif bir tam sayı olan `count`. Yalnızca mevcut tanımlanmış bir havuzu değiştirir; klasik uygulamalar ve tekil örnekler bunu reddeder. Döndürülen `ProcessInfoDto.processes`, seçilen havuzun gözlemlenen boyutunu içerir. Yapılandırma değişmeden kalır, yeniden başlatma başlangıç boyutunu geri yükler ve otomatik ölçeklendirme daha sonra bunu ayarlayabilir. Mevcut sahibin `processPoolResize@1` özelliğini desteklemesi gerekir; yalnızca arka uç güncellemesi bu sahibi yükseltmez. Bir RPC sonucu bilinmiyorsa, yeniden denemeden önce süreci inceleyin.

## Yönetim araçları — altyapı {#management-tools--infra}

| Araç | Etki |
| ---- | ---- |
| `infra.status` | Tam altyapı durumu: konteynerler, imajlar, portlar, sağlık |
| `infra.containers` | Yönetilen konteyner envanteri |
| `infra.connection` | Mantıksal bir hizmet için çözümlenmiş ana bilgisayar / port / kimlik bilgileri |
| `infra.start` / `infra.stop` | Yönetilen bir konteyneri başlat veya durdur |
| `infra.logs` | Bir konteynerin günlüklerini izle |
| `infra.log_stats` | Günlük alım sayaçları (depolanan, düşürülen, arabelleğe alınan) |

> `infra.psql` veya `infra.redis` mevcut değildir. Her ikisi de burada listelenmişti ve ikisi de var olmayan RPC’leri çağırıyordu; keyfi bir SQL ifadesi veya Redis komutu çalıştıran bir hizmet yoktur ve ajanın konuştuğu herkesin erişebileceği böyle bir hizmet eklemek, doldurulması gereken bir boşluktan ziyade bir operatörün vereceği karardır. Etki alanının komutu yazan kişiyle sınırlı olduğu ana bilgisayarda `omnitron infra psql` kullanın.
>
> Sağlama (`infra.up` / `infra.down`) da benzer şekilde yalnızca CLI’ya özgüdür: tüm bir yığın için konteynerleri başlatır ve durdurur; bu da varsayılan olarak bir ajana devredilecek bir işlem değildir.

## Yönetim araçları — izleme {#management-tools--monitoring}

| Araç | Etki |
| ---- | ---- |
| `monitoring.snapshot` | Sınırlı metrikler, uyarı özeti ve alım kaybı kanıtı; kısmi kaynaklar açıkça belirtilir |
| `metrics.series` | Açık uygulama/metrik adları ve sınırlı bir geçmiş zaman penceresi |
| `alerts.active` | Tetiklenen en fazla 100 uyarıyı onaylamadan oku |
| `health.check` | Tek bir uygulama için etkin yoklamalar veya `app` belirtilmezse tüm platform için |
| `metrics.get` | Toplu metrik anlık görüntüsü |
| `metrics.app` | Uygulama bazlı metrikler |
| `logs.query` | Depolanan günlükler. Tam metin filtresi `search` şeklindedir; `limit` / `offset` ile sayfalayın |
| `logs.tail` | En son girdiler, en eskiden en yeniye — gerçek zamana yakın izleme için yoklayın |
| `logs.stats` | Kesin depolanmış kayıt sayıları; büyük bir arşivi tarayabilir, bu nedenle sık yoklamaktan kaçının |

## Yönetim araçları — kontrol düzlemi {#management-tools--control-plane}

| Araç | Etki |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Yığın yaşam döngüsü |
| `project.list` / `project.scan` / `project.apps` | Proje kayıt defteri |
| `secret.list` / `secret.get` / `secret.set` | Gizli veri yönetimi |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Veritabanı yedeği |
| `deploy.history` | Korunan eski uygulama işlemi kayıtları; dağıtımı açık bir `release` ile `stack.start` üzerinden yapın |
| `fleet.status` / `fleet.summary` | Filo düğümleri ve sayıları |
| `k8s.pods` / `k8s.scale` | Kubernetes pod’ları + ölçeklendirme |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | Yönetici Xec otomasyonu; `pipeline.run` ve `pipeline.prepare`, gözden geçirilmiş tanımdan `expectedRevision` gerektirir |

Bilinçli olarak sunulmayanlar: `stack.create` (yığın oluşturma `omnitron stack create` ile yapılır ve yanlış yapılması altyapıyı ortada bırakır), `deploy.build`, `cluster.status`, `fleet.health` ve iki `webapp.*` aracı — konsol, arkasında bir hizmet olmaksızın Docker’ı yerel olarak çalıştıran bir CLI komutuyla yönetilir.

Canlı katalog olarak kayıtlı `tools/list` yanıtını kullanın. Bu, söz konusu sürecin erişebildiği arka plan hizmeti ve bilgi tabanı hizmetlerine bağlıdır. Tipli işleyiciler, her CLI komutunun bir hizmet uç noktasına sahip olduğunu varsaymak yerine mevcut RPC yöntemlerini çağırır.

Sınırlar, yetki ve iptal davranışı için [sınırlı izleme kanıtları](./observability.md#bounded-queries-and-agent-evidence) ve [Xec otomasyonu](./automation.md) belgelerine bakın.

## Bilgi tabanı indeks yaşam döngüsü {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

İndeks `~/.omnitron/kb.db` (SurrealKV) konumunda bulunur. Şema:

- **Semboller** — sınıflar, arayüzler, türler, fonksiyonlar, enum’lar
- **Modüller** — genel bakış, bağımlılıklar ve bilinen tuzakları içeren paketler
- **Örüntüler** — kanonik geliştirme reçeteleri
- **Bilinen tuzaklar** — modül başına bilinen tuzaklar
- **Belgeler** — sembollerle birlikte indekslenen uzun biçimli markdown belgeleri

Hibrit arama şunları birleştirir:
- Adlar + belgeler üzerinde tam metin BM25
- "Açık uçlu soru" tarzı aramalar için (mevcut olduğunda) anlamsal gömmeler

`omnitron kb index` sırasında her iki indeks de güncellenir.

## Bir monorepo için indeksleme stratejisi {#indexing-strategy-for-a-monorepo}

Yeniden indeksleme varsayılan olarak artımlıdır (manifest önbellekli); bu nedenle bir dizi düzenlemeden sonra sade bir `omnitron kb index` çalıştırmak düşük maliyetlidir — bunu bir pre-commit kancasına bağlayın veya genel yüzeyleri değiştirdiğinizde elle çalıştırın. CI / üretim okumaları için:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Tam yeniden indeksleme idempotent ve sınırlıdır — büyük kod tabanlarında bile genellikle birkaç dakika sürer.

`OMNITRON_ROOT` ortam değişkeni indekslenen kök dizini seçer (varsayılan `cwd`). MCP sunucusunu proje dizini dışından çalıştırırken kullanışlıdır.

## Araç yazma (MCP'yi genişletme) {#tool-authoring-extend-mcp}

Araçlar `apps/omnitron/src/mcp/tool-groups/` altında bulunur. Her grup bir fabrika fonksiyonu dışa aktarır:

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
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
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

`kb mcp` komutuna kaydedin (`apps/omnitron/src/commands/kb.ts`):

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Araç tanımı arayüzü `IMcpToolDef` şeklindedir (`apps/omnitron/src/mcp/types.ts` içinde). Arka plan hizmeti araç grubu fabrikaları (`createAppsTools`, `createInfraTools`, `createMonitoringTools`, `createManagementTools`) tipli bir `DaemonClient` alır ve hedef RPC hizmetlerini `await client.service<T>(serviceName)` aracılığıyla çözümler (yalnızca `createKbTools` gevşek tipli `kbService: any` alır). İşleyiciler ham bir nesne veya dize döndürür — `McpBridge` bunu `JSON.stringify` ile serileştirir ve `{ content: [...] }` zarfına sarar; bu zarfı kendiniz oluşturmayın, aksi takdirde çift kodlama yapmış olursunuz.

`description` alanı, **ajanın aracı çağırıp çağırmayacağına karar vermek için okuduğu metindir**. Özgül ve net yazın.

## Ajan tarafından çağrılabilen araçlar için en iyi uygulamalar {#best-practices-for-agent-callable-tools}

- **Atomik işlemler.** Tek araç, tek sonuç — "deploy + scale + restart" işlemlerini tek bir araçta birleştirmeyin.
- **Mümkün olduğunca idempotent olun.** Ajanlar geçici hatalarda yeniden dener; idempotent olmayan araçlar çift işlem hatalarına yol açar.
- **Sıkı girdi şemaları.** `required` ve `enum` kısıtlamalarına sahip JSON şeması — ajanın hata modlarını daraltır.
- **Açıklayıcı hatalar.** Bir araç başarısız olduğunda, ajanın durumu telafi edebilmesi için net bir mesaj döndürün (ör. "Uygulama bulunamadı. Mevcut olanlar: api, worker, scheduler.").
- **Önce oku sonra yaz örüntüsü.** Her `do` işlemi için bir `list` / `status` aracı sunun — ajanlar harekete geçmeden önce kontrol eder.
- **Tehlikeli yan etkileri sınırlandırın.** Kalıcı verileri değiştiren veya üzerine yazan araçlar (`backup.restore`, `stack.stop`) açık onay bayrakları veya gözden geçirilmiş özetler gerektirmelidir.

## Kimlik doğrulama modeli {#auth-model}

MCP sunucusu **yerel Unix soketi güvenini devralır**. `kb mcp` komutu bağlantı bayrağı almaz — her zaman `~/.omnitron/daemon.sock` ile konuşan yerel bir arka plan hizmeti istemcisi (`createDaemonClient()`) oluşturur. Ajan süreci bu sokete ulaşabiliyorsa yönetici olarak çalışır (CLI ile aynı model). Farklı bir işletim sistemi kullanıcısı olarak çalışan farklı bir süreç → farklı arka plan hizmeti → farklı kapsam.

> **Bugün uzak/TCP MCP aktarımı yoktur.** `kb mcp` komutunda `--daemon-url` veya `--token` seçeneği bulunmaz; sunucu uzak bir arka plan hizmetine yönlendirilemez. Uzak bir ana bilgisayarı yönetmek için MCP sunucusunu **o ana bilgisayar üzerinde** (bir SSH oturumu üzerinden veya konteynerinin içinde) çalıştırın; böylece oradaki yerel sokete ulaşır ve ajanın işletim sistemi düzeyindeki erişimini buna göre kapsamlandırın.

Ajanın gücünü beklenen kapsamıyla eşleştirin. Yerel soket erişimi fiilen yönetici yetkisi anlamına geldiğinden, en güçlü kontrol MCP sunucusunu *nerede* çalıştırdığınız ve *hangi* ana bilgisayarın arka plan hizmetine erişebildiğidir.

## Yaygın ajan iş akışları {#common-agent-workflows}

### "X ne yapar?" {#what-does-x-do}

1. `kb.repo_map` → yön bulma
2. `kb.query "X"` → ilgili kayıtları bulma
3. `kb.get_api "X"` veya `kb.get_module "X"` → ayrıntılar
4. Ajan sonuçlara göre yanıt verir

### "Platform sağlıklı mı?" {#is-the-platform-healthy}

1. `apps.status` → daemon genel görünümü
2. `health.check` → bileşik sağlık durumu
3. `metrics.get` → CPU/bellek toplamları
4. `apps.logs` → son hata filtresi
5. Ajan özetler

### "Bu başarısız dağıtımı düzelt" {#fix-this-failing-deploy}

1. `pipeline.status <runId>` (ve canlı yığın durumu için `stack.status`) → neyin başarısız olduğu
2. `apps.logs <appName> --level error --grep deploy` → bağlam
3. `kb.get_gotchas <appName>` → bilinen sorunlar
4. `apps.inspect <appName>` → canlı durum
5. Ajan düzeltme önerir; operatör onaylar

### "Yeni bir uygulama iskeleti oluştur" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanonik iskelet
2. `kb.get_module "<related-app>"` → benzer örnek
3. Ajan dosyaları üretir; operatör inceler

## Maliyet ve gecikme {#cost-and-latency}

- Daemon'a yapılan **araç çağrıları** neredeyse ücretsizdir (Unix soketi
  RPC).
- Anlamsal arama kullanan **KB sorguları** gömme (embedding) modellerini yükler —
  soğuk başlangıç 1-2 saniye ekler; sonraki sorgular bir saniyenin altındadır.
- **MCP sunucusunun kendisi** hafiftir (~50-100 MB yerleşik bellek).

Ajan oturumunuzun yanında uzun ömürlü bir eşlikçi olarak çalıştırın;
her istemde yeniden başlatmak belirgin bir gecikme ekler.

## Kaçınılması gereken kalıplar {#anti-patterns}

- Üzerinde düşünmeden **MCP sunucusunu bir üretim daemon soketinin yanında
  çalıştırmak**. Yerel soket erişimi yönetici yetkisine sahiptir — bugün MCP
  yüzeyi için belirteç (token) bazlı rol kapsamı bulunmadığından sunucuyu
  geliştirme/hazırlık (dev/staging) makinelerinde tutun veya yıkıcı araçları
  operatör onayına bağlayın.
- MCP tabanlı kod incelemesinden önce CI'da **`kb index` adımını atlamak**.
  Bayatlamış bilgi tabanı, ajanların kendinden emin bir şekilde yanılmasına yol açar.
- **Birden fazla eylemi atomik olarak gerçekleştiren araçlar.** Ajan
  kısmi başarıları yeniden deneyemez; daemon yarı uygulanmış bir durumda
  kalır.
- **Önce listelemeden değişiklik yapan araçlar.** Ajanlar, eyleme geçmeden
  önce mevcut durumu görebildiklerinde daha iyi çalışır.
- **Genel "execute SQL" / "run command" araçları.** Etki alanı geniştir,
  denetlemesi zordur ve ajanın doğru şekilde kullanması güçtür.
  Dar kapsamlı, alana özgü araçlar her zaman daha iyidir.

## Ayrıca bakınız {#see-also}

- [CLI / Bilgi tabanı](./cli.md#knowledge-base-mcp)
- [Yapılandırma](./configuration.md) — daemon yapılandırması
- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — yerel Unix soketi güven modeli
- [En iyi uygulamalar](./best-practices.md)
