---
sidebar_position: 15
id: "tr/omnitron/mcp"
slug: "/tr/docs/omnitron/mcp"
title: "MCP + Bilgi tabanı"
description: "Model Context Protocol üzerinden yapay zeka ajanı entegrasyonu — kb + yönetim araçları."
locale: "tr"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + bilgi tabanı {#mcp-knowledge-base}

Omnitron, yapay zeka ajanlarına (Claude, IDE asistanları, CI botları,
kod inceleme ajanları) **iki yüzey** sunan bir Model Context Protocol
sunucusuyla birlikte gelir:

1. **Bilgi tabanı** — kod tabanı genelinde anlamsal + tam metin arama,
   ayrıca API yüzeylerine, modüllere, örüntülere ve tuzaklara (gotcha)
   yapılandırılmış erişim.
2. **Yönetim düzlemi** — uygulanan MCP araç kataloğu üzerinden
   uygulamalar, altyapı, izleme, gizli bilgiler, yedeklemeler,
   dağıtımlar ve ardışık düzenler. Yalnızca CLI'ya özgü işlemler
   yalnızca CLI'da kalır.

`apps/omnitron/src/mcp/` ve
`apps/omnitron/src/commands/kb.ts` dosyalarına göre doğrulanmıştır.

Mevcut stdio yönetim sunucusu, daemon sahibinin yönetimsel Unix soketi üzerinden bağlanır. Yalnızca güvenilir bir yerel ajan ana bilgisayarı (host) için uygundur. Bu ana bilgisayarda görünür araçları filtrelemek sunucu tarafı yetkilendirme (delegation) değildir. Çok kullanıcılı bir Console içine bir ajan gömmeden önce [Ajanlar ve yetki devredilmiş işlemler](./agents.md) bölümüne bakın.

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

Kesin yapılandırma ana bilgisayara göre değişir (Claude Desktop, IDE
eklentileri, özel ajanlar).

## Ajanın gördükleri {#what-the-agent-sees}

Kullanılabilir olanlara bağlı olarak koşullu şekilde kaydedilen iki yüzey:

| Araç grubu | Gereksinimi | Kullanılamadığında |
| ---------- | ----------- | ------------------ |
| `kb.*` | KB dizinlenmiş (`omnitron kb index`) | "Önce `omnitron kb index` çalıştırın" |
| `apps.*` | Daemon çalışıyor | "Daemon'ı başlatmak için `omnitron up` çalıştırın" |
| `infra.*` | Daemon çalışıyor | (aynı) |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | Daemon çalışıyor | (aynı) |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | Daemon çalışıyor | (aynı) |

Bir bağımlılık kullanılamadığında, ilgili araç adları **UNAVAILABLE** taslakları (stub) olarak görünür kalır. Bunlardan birini çağırmak, daemon'ın nasıl başlatılacağını veya KB'nin nasıl dizinleneceğini açıklayan bir hata döndürür. Eksik veriler başarılı bir boş sonuç olarak sunulmaz.

## KB araçları {#kb-tools}

| Araç | Amaç |
| ---- | ---- |
| `kb.query` | Kod bilgisi üzerinde anlamsal + tam metin hibrit arama. Açık uçlu sorular. |
| `kb.get_api` | Bir sınıf / arayüz / türün API yüzeyi — imzalar, dekoratörler, üyeler, kalıtım |
| `kb.get_module` | Modül bilgisi: genel bakış, spesifikasyonlar, bağımlılıklar, bağımlılar, tuzaklar |
| `kb.repo_map` | Sıkıştırılmış mimari haritası (2-5K token). **Yön bulmak için buradan başlayın.** |
| `kb.get_pattern` | Kod örneğiyle birlikte adlandırılmış bir geliştirme örüntüsü |
| `kb.list_patterns` | Kullanılabilir tüm örüntüler |
| `kb.get_gotchas` | Bilinen tuzaklar ve kritik uyarılar (aşina olunmayan kodu değiştirmeden önce mutlaka gereklidir) |
| `kb.search_symbols` | Ada veya türe göre sınıf / arayüz / tür arama |
| `kb.dependencies` | Bir modül için bağımlılık grafiği — bağımlı oldukları + kendisine bağımlı olanlar |
| `kb.index` | Ajandan (artımlı veya tam) yeniden dizinleme tetikleme |
| `kb.status` | Dizin sağlığı, girdi sayıları, son dizinlenme zaman damgası |

Ajanlar değişiklik yapmadan önce genellikle `kb.repo_map` (yön bulma),
ardından `kb.query` (bulma) ve sonrasında `kb.get_api` (imza doğrulama)
adımlarını izler.

## Yönetim araçları — uygulamalar {#management-tools--apps}

| Araç | Etki |
| ---- | ---- |
| `apps.list` | Yönetilen uygulamaların envanteri |
| `apps.start` | Bir uygulamayı adına göre başlatma |
| `apps.stop` | Bir uygulamayı durdurma (zarif + isteğe bağlı zorla) |
| `apps.restart` | Durdur + başlat |
| `apps.status` | Daemon genelinde özet durum |
| `apps.logs` | Günlükleri izleme (satır + düzey + grep) |
| `apps.scale` | `name` içindeki açık `process` havuzunu yeniden başlatmaya kadar `count` örneğe yeniden boyutlandırma |
| `apps.inspect` | Bir uygulama için derin tanılama |

`apps.scale` üç alanın tamamını gerektirir: `name`, `process` ve pozitif
bir tam sayı olan `count`. Yalnızca mevcut bir tanımlı havuzu değiştirir;
klasik uygulamalar ve tekil (singleton) süreçler reddedilir. Döndürülen
`ProcessInfoDto.processes`, seçilen havuzun gözlemlenen boyutunu içerir.
Yapılandırma değişmeden kalır, yeniden başlatma başlangıç boyutunu geri
yükler ve otomatik ölçeklendirme daha sonra bunu ayarlayabilir. Mevcut
sahibin `processPoolResize@1` özelliğini desteklemesi gerekir; yalnızca
backend güncellemesi bu sahibi yükseltmez. Bir RPC sonucu belirsizse,
yeniden denemeden önce süreci inceleyin.

## Yönetim araçları — altyapı {#management-tools--infra}

| Araç | Etki |
| ---- | ---- |
| `infra.status` | Tam altyapı durumu: konteynerler, imajlar, portlar, sağlık |
| `infra.containers` | Yönetilen konteyner envanteri |
| `infra.connection` | Mantıksal bir servis için çözümlenmiş ana bilgisayar / port / kimlik bilgileri |
| `infra.start` / `infra.stop` | Yönetilen bir konteyneri başlatma veya durdurma |
| `infra.logs` | Bir konteynerin günlüklerini izleme |
| `infra.log_stats` | Günlük alım sayaçları (depolanan, düşürülen, arabelleğe alınan) |

> `infra.psql` veya `infra.redis` mevcut değildir. Her ikisi de burada
> listeleniyordu ve her ikisi de var olmayan RPC'leri çağırıyordu;
> rastgele bir SQL ifadesi veya Redis komutu yürüten bir servis yoktur ve
> ajanın konuştuğu herkesin erişebileceği bir servis eklemek, doldurulacak
> bir boşluktan ziyade operatörün vereceği bir karardır. Etki alanının
> komutu yazan kişiyle sınırlı olduğu ana bilgisayarda
> `omnitron infra psql` kullanın.
>
> Sağlama (`infra.up` / `infra.down`) da aynı şekilde yalnızca CLI'ya
> özgüdür: tüm bir yığın (stack) için konteynerleri başlatır ve durdurur;
> bu da varsayılan olarak bir ajana devredilecek bir şey değildir.

## Yönetim araçları — izleme {#management-tools--monitoring}

| Araç | Etki |
| ---- | ---- |
| `monitoring.snapshot` | Sınırlı metrikler, uyarı özeti ve alım kaybı kanıtı; kısmi kaynaklar açıkça belirtilir |
| `metrics.series` | Açık uygulama/metrik adları ve sınırlı bir geçmiş zaman penceresi |
| `alerts.active` | Tetiklenen en fazla 100 uyarıyı onaylamadan (acknowledge etmeden) okuma |
| `health.check` | Tek bir uygulama için aktif problar veya `app` atlandığında tüm platform için |
| `metrics.get` | Toplu metrik anlık görüntüsü |
| `metrics.app` | Uygulama başına metrikler |
| `logs.query` | Depolanan günlükler. Tam metin filtresi `search`; `limit` / `offset` ile sayfalama |
| `logs.tail` | En son kayıtlar, en eskiden yeniye — gerçek zamanlıya yakın izleme için yoklayın |
| `logs.stats` | Kesin depolanan kayıt sayıları; büyük bir arşivi tarayabileceğinden sık yoklamadan kaçının |

## Yönetim araçları — kontrol düzlemi {#management-tools--control-plane}

| Araç | Etki |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Yığın (stack) yaşam döngüsü |
| `project.list` / `project.scan` / `project.apps` | Proje kayıt defteri |
| `secret.list` / `secret.get` / `secret.set` | Gizli bilgi (secret) yönetimi |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | Veritabanı yedekleme |
| `deploy.history` | Korunan eski uygulama işlemi kayıtları; dağıtımları açık bir `release` ile `stack.start` üzerinden yapın |
| `fleet.status` / `fleet.summary` | Filo düğümleri ve sayıları |
| `k8s.pods` / `k8s.scale` | Kubernetes pod'ları + ölçeklendirme |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | Yönetici Xec otomasyonu; çalıştırma için incelenen tanımdaki `expectedRevision` gerekir |

Sunulmayanlar (ve bilinçli olarak): `stack.create` (yığın oluşturma
`omnitron stack create` ile yapılır ve yanlış yapılması altyapıyı
sahipsiz bırakır), `deploy.build`, `cluster.status`, `fleet.health` ve
iki `webapp.*` aracı — konsol, arkasında herhangi bir servis olmaksızın
Docker'ı yerel olarak çalıştıran bir CLI komutuyla yönetilir.

Canlı katalog olarak kayıtlı `tools/list` yanıtını kullanın. Bu yanıt, bu süreçte kullanılabilen daemon ve KB servislerine bağlıdır. Tür tanımlı işleyiciler, her CLI komutunun bir servis uç noktasına sahip olduğunu varsaymak yerine mevcut RPC yöntemlerini çağırır.

Sınırlar, yetki ve iptal davranışı için [sınırlı izleme kanıtları](./observability.md#bounded-queries-and-agent-evidence) ve [Xec otomasyonu](./automation.md) bölümlerine bakın.

## KB dizini yaşam döngüsü {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

Dizin `~/.omnitron/kb.db` (SurrealKV) konumunda yer alır. Şema:

- **Semboller (Symbols)** — sınıflar, arayüzler, türler, fonksiyonlar, enum'lar
- **Modüller (Modules)** — genel bakış, bağımlılıklar ve tuzaklar içeren paketler
- **Örüntüler (Patterns)** — kanonik geliştirme tarifleri
- **Tuzaklar (Gotchas)** — modül başına bilinen tuzaklar
- **Belgeler (Docs)** — sembollerle birlikte dizinlenen uzun biçimli markdown belgeleri

Hibrit arama şunları birleştirir:
- Adlar + belgeler üzerinde tam metin BM25
- "Açık uçlu soru" tarzı sorgular için anlamsal gömmeler (semantic
  embeddings, kullanılabilir olduğunda)

Her iki dizin de `omnitron kb index` sırasında güncellenir.

## Bir monorepo için dizinleme stratejisi {#indexing-strategy-for-a-monorepo}

Yeniden dizinleme varsayılan olarak artımlıdır (manifest önbellekli),
bu nedenle bir dizi düzenlemeden sonra düz bir `omnitron kb index`
çalıştırmak düşük maliyetlidir — bunu bir pre-commit kancasına bağlayın
veya genel yüzeyleri değiştirdiğinizde manuel olarak çalıştırın. CI /
üretim okumaları için:

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

Tam yeniden dizinleme idempotent ve sınırlıdır — büyük kod
tabanlarında bile genellikle dakikalar sürer.

`OMNITRON_ROOT` ortam değişkeni dizinlenen kökü seçer (varsayılan
`cwd`). MCP sunucusunu proje dizini dışından çalıştırırken kullanışlıdır.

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

`kb mcp` komutuna (`apps/omnitron/src/commands/kb.ts`) kaydedin:

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

Araç tanımı arayüzü `IMcpToolDef`'tir (`apps/omnitron/src/mcp/types.ts`
içinde); mevcut grup fabrikalarının (`createKbTools`, `createAppsTools`,
…) tamamı ilgili istemciyi/servisi gevşek türlenmiş `any` olarak alır.
İşleyiciler ham bir nesne veya dize döndürür — `McpBridge` bunu
`JSON.stringify` ile dönüştürür ve `{ content: [...] }` zarfına sarar;
bu zarfı kendiniz oluşturmayın, aksi halde çift kodlama (double-encode)
yapmış olursunuz.

`description` alanı, **ajanın aracı çağırıp çağırmayacağına karar
vermek için okuduğu alandır**. Açıklamayı spesifik tutun.

## Ajanların çağırabileceği araçlar için en iyi uygulamalar {#best-practices-for-agent-callable-tools}

- **Atomik işlemler.** Tek araç, tek sonuç — "dağıt + ölçeklendir +
  yeniden başlat" işlemlerini tek bir araçta birleştirmeyin.
- **Mümkün olduğunca idempotent.** Ajanlar geçici hatalarda yeniden
  dener; idempotent olmayan araçlar çift işlem (double-spend)
  hatalarına yol açar.
- **Katı girdi şemaları.** `required` ve `enum` kısıtlamalarına sahip
  JSON şeması — ajanın hata modlarını daraltır.
- **Açıklayıcı hatalar.** Bir araç başarısız olduğunda, ajanın kurtarma
  yapabilmesi için net bir mesaj döndürün (ör. "App not found.
  Available: api, worker, scheduler.").
- **Önce oku sonra yaz örüntüsü.** Her `do` işlemi için bir `list` /
  `status` sunun — ajanlar harekete geçmeden önce kontrol eder.
- **Tehlikeli yan etkileri sınırlandırın.** Veri silen araçlar
  (`infra.down --volumes`, `backup.restore`) açık onay bayrakları
  gerektirmelidir.

## Yetkilendirme modeli {#auth-model}

MCP sunucusu **yerel Unix soketi güvenini devralır**. `kb mcp` komutu
bağlantı bayrağı almaz — her zaman `~/.omnitron/daemon.sock` ile
konuşan yerel bir daemon istemcisi (`createDaemonClient()`) oluşturur.
Ajan süreci bu sokete erişebiliyorsa yönetici olarak çalışır (CLI ile
aynı model). Farklı bir işletim sistemi kullanıcısı olarak çalışan
farklı bir süreç → farklı daemon → farklı kapsam anlamına gelir.

> **Bugün uzak/TCP MCP aktarımı yoktur.** `kb mcp` komutunda
> `--daemon-url` veya `--token` seçeneği bulunmaz; sunucu uzak bir
> daemon'ı hedefleyemez. Uzak bir ana bilgisayarı yönetmek için MCP
> sunucusunu **o ana bilgisayar üzerinde** (bir SSH oturumu üzerinden
> veya konteynerinin içinde) çalıştırın; böylece oradaki yerel sokete
> ulaşır ve ajanın işletim sistemi düzeyindeki erişimini buna göre
> kapsamlandırın.

Ajanın gücünü beklenen kapsamıyla eşleştirin. Yerel soket erişimi fiilen
yönetici yetkisi anlamına geldiğinden, en güçlü kontrol MCP sunucusunu
*nerede* çalıştırdığınız ve *hangi* ana bilgisayarın daemon'ına
erişebildiğidir.

## Yaygın ajan iş akışları {#common-agent-workflows}

### "X ne yapar?" {#what-does-x-do}

1. `kb.repo_map` → yön bulma
2. `kb.query "X"` → ilgili girdileri bulma
3. `kb.get_api "X"` veya `kb.get_module "X"` → ayrıntılar
4. Ajan sonuçlara göre yanıt verir

### "Platform sağlıklı mı?" {#is-the-platform-healthy}

1. `apps.status` → daemon genel görünümü
2. `health.check` → bileşik sağlık durumu
3. `metrics.get` → CPU/bellek toplamı
4. `apps.logs` → son hata filtresi
5. Ajan özetler

### "Bu başarısız dağıtımı düzelt" {#fix-this-failing-deploy}

1. `deploy.status <runId>` → neyin başarısız olduğu
2. `apps.logs <appName> --level error --grep deploy` → bağlam
3. `kb.get_gotchas <appName>` → bilinen sorunlar
4. `apps.inspect <appName>` → canlı durum
5. Ajan düzeltme önerir; operatör onaylar

### "Yeni bir uygulama iskeleti oluştur" {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → kanonik iskelet
2. `kb.get_module "<related-app>"` → benzer örnek
3. Ajan dosyaları üretir; operatör inceler

## Maliyet ve gecikme {#cost-and-latency}

- Daemon'a yapılan **araç çağrıları** neredeyse maliyetsizdir (Unix soket
  RPC).
- Anlamsal arama kullanan **KB sorguları** embedding modellerini yükler —
  soğuk başlatma 1-2 saniye ekler; sonraki sorgular saniyenin altındadır.
- **MCP sunucusunun kendisi** hafiftir (~50-100 MB yerleşik bellek).

Sunucuyu ajan oturumunuza eşlik eden uzun ömürlü bir süreç olarak çalıştırın;
her istemde yeniden başlatmak belirgin bir gecikmeye yol açar.

## Anti-pattern'ler {#anti-patterns}

- Düşünmeden **bir üretim daemon soketinin yanında MCP sunucusu
  çalıştırmak**. Yerel soket erişimi admin yetkisindedir — bugün MCP
  yüzeyi için token bazlı rol kapsamlandırması bulunmadığından sunucuyu
  dev/staging makinelerinde tutun ya da yıkıcı araçları operatör onayına
  bağlayın.
- MCP tabanlı kod incelemesinden önce CI'da **`kb index` adımını atlamak**.
  Güncel olmayan bir KB, ajanların kendinden emin bir şekilde hata yapmasına
  neden olur.
- **Birden fazla işlemi atomik olarak gerçekleştiren araçlar.** Ajan kısmi
  başarıları yeniden deneyemez; daemon yarım uygulanmış bir durumda kalır.
- **Önce listeleme yapmadan değişiklik yapan araçlar.** Ajanlar, harekete
  geçmeden önce mevcut durumu görebildiklerinde daha iyi çalışır.
- **Genel amaçlı "SQL çalıştır" / "komut çalıştır" araçları.** Etki alanı
  geniştir, denetlemesi zordur ve ajanın doğru kullanması güçtür. Dar
  kapsamlı, alana özgü araçlar her zaman daha iyidir.

## Ayrıca bakınız {#see-also}

- [CLI / Bilgi tabanı](./cli.md#knowledge-base-mcp)
- [Yapılandırma](./configuration.md) — daemon yapılandırması
- [Daemon / Kimlik doğrulama akışı](./daemon.md#auth-flow) — yerel Unix soket güven modeli
- [En iyi pratikler](./best-practices.md)
