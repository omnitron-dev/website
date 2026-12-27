---
id: "tr/omnitron/flows"
slug: "/tr/docs/omnitron/flows"
title: "Olay akışları"
description: "Bir ana bilgisayarı gözlemleyin, kararları modelleyin ve bir bildirim, incelenmiş bir bakım görevi ya da bir Studio üyesi için iş gönderin."
locale: "tr"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# Olay akışları {#event-flows}

Bir akış, çalışma alanına sahip olan denetleyici üzerinde bir gözlemi karara dönüştürür. Bir yönetici bunu **Akışlar** bölümünde çizebilir. Bir Studio lideri aynı grafiği bir ekip odasında önerebilir. Her ikisi de aynı düzenleyicide, aynı bileşen kataloğu, doğrulayıcı ve örnek olay önizlemesi ile açılır.

:::info{title="Etkileşimli önizleme"}
Bir ana bilgisayarda akışı etkinleştirmeden önce aşağıdaki disk izleyiciyi örnek bir olayla deneyin.
:::

Herkese açık `@omnitron-dev/omnitron/flows` giriş noktası; düzenleyici tarafından kullanılan grafik türlerini, doğrulamayı, kayıt defterini ve önizleme değerlendiricisini dışa sunar. Bir önizleme, ziyaret edilen düğümleri ve önerilen etkileri hesaplar. Etkinleştirme ise denetleyiciye bunları iletme yetkisi verir. [API dizini](../reference/api-index.mdx)

## Disk alanı izleyicisi oluşturun {#disk-space}

Disk alanı şablonuyla başlayın. Denetleyici üzerinde bir birim seçin, aralığı ayarlayın ve düşük bir eşik ile daha yüksek bir toparlanma eşiği girin. Varsayılan çıktılar, alan azaldığında yerel bir bildirim ve toparlanma gerçekleştiğinde başka bir bildirim kaydeder.

Aşağıdaki kayıtlı örnek, 10 GiB altında düşük duruma girer ve 12 GiB değerinde toparlanır. Bir eylemin ne zaman gerektiğini görmek için gözlemler arasında gezinin. Örnekler Omnitron'un akış motoru tarafından değerlendirilmiştir.

<DiskFlowTrace hydrate="visible" locale="tr" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Kaynağı seçin, örnek bir olay girin ve vurgulanan bağlantıları inceleyin. Önizleme, her hedefe ulaşacak verileri ve etkileri listeler. Taslağı kaydedin, hedef çalışma alanını kontrol edin ve incelenmiş revizyonunu etkinleştirin. Denetleyici, sonraki gözlemleri ve teslimatları yerel geçmişine kaydeder. Bir proje operatörü bir ekip önerisini önizleyebilir ve tanımını bu denetleyicinin yöneticileriyle paylaşmak için **Yönetici incelemesine gönder** seçeneğini kullanabilir. Proje ve yığın, taslağın nerede görüneceğini ve hangi eylemleri hedefleyebileceğini belirler. Operatör bu revizyon için bir alındı belgesi alır. Özel oda, sağlayıcı konuşmaları ve bağlayıcılar ekipte kalır. Bir yönetici, gönderilen taslağı hedef çalışma alanında açar ve etkinleştirmeden önce inceler.

## Bir eylem seçin {#actions}

| Bileşen | Sonuç |
| --- | --- |
| Yerel bildirim | Akış çalışma alanında operatörün görebileceği bir bildirim kaydeder. |
| Studio görevi ata | Yapılandırılan atamayı belirtilen ekibe ve üyeye gönderir. Teslimat, ortaya çıkan turu tanımlar. |
| İşlem hattı incelemesi iste | Seçilen işlem hattı revizyonunu bir yöneticinin incelemesi için hazırlar. |
| Onaylı sürüm işlem hattını çalıştır | Sınırlı yerel sürüm adımlarını kullanarak sabitlenmiş proje bakım işlem hattını başlatır. Disk okumaları ve gelen mesajlar hiçbir zaman komut parametresi haline gelmez. |

Temizliği otomatikleştirmek için öncelikle hangi verilere sahip olduğunu bilen bir proje bakım görevini yayımlayın ve doğrulayın. Yerel sürüm işlem hattını ve revizyonunu düşük dalına bağlayın. Aynı düşük alan aralığı sırasında gelen ikinci bir sinyal olayı açık tutar. Bir sonraki temizlik, toparlanma ve ardından gelen yeni bir düşüşten sonra uygun hale gelir. Bir yönetici akışı duraklatabilir ve tekil teslimatları inceleyebilir. [İşlem hattı yürütme ve kurtarma](./automation.md)

## Bir olay kaynağı bağlayın {#sources}

Manuel bir kaynak test girdisi kabul eder. Gelen olay kaynağı bir olay türü seçer. Kimliği doğrulanmış Netron istemcileri belirli bir etkinleştirmeye olay gönderir ve denetleyici kendi çalışma alanındaki canlı yığın yaşam döngüsü olaylarını gözlemleyebilir. Çevrimdışı bir denetleyici yerel yayınları kaçırır. Kabul öncesi geri basınç denetleyici tarafından raporlanır. Disk kaynağı, kullanılabilir dosya sistemi baytlarını denetleyicinin işletim sistemi hesabı altında okur.

Bir olay; kaynak düğümünü, türünü ve adlandırılmış değerlerini tanımlar. Bir çıktıya ulaşan verileri sınırlandırmak için **Alanları seç** seçeneğini kullanın. Dallar bağımsız olarak hareket edebilir. Denetleyici; işlenen olayı, koşulu ve teslimat kimliklerini birlikte işler. Gönderilen aynı olayı tekrarlamak özgün alındı belgesini döndürür. Aynı kimlik altında içeriğinin değiştirilmesi çakışma oluşturur.

## Tek bir denetleyiciden bir ağı izleyin {#mesh}

Disk kaynağı olarak **Kayıtlı düğüm** seçeneğini seçin. Filo kayıt defterinden düğümü ve arka plan servisi tarafından bildirilen tam bağlama noktasını seçin. Revizyon; düğüm tanımlayıcısını, yönetim uç noktasını ve onaylanmış SSH ana bilgisayar anahtarını bağlar. Güncel ve kimliği doğrulanmış bir okuma; düğüm kimliğini, bağlama noktasını ve kullanılabilir baytları grafiğe taşır. Akışı etkinleştiren denetleyici, eşiklerinin, bildirimlerinin ve teslimat alındı belgelerinin sahibidir.

Bağlantısı kesilmiş bir eş, eksik bir bağlama noktası veya değişmiş bir ana bilgisayar anahtarı kaynak hatası olarak görünür. Geçerli bir örnek gelene kadar önceki eşik durumu korunur. Kaydı değiştirmek veya güvenilen kimliğini güncellemek yeni bir inceleme gerektirir. Aynı denetleyici üzerindeki birden fazla akış, bir örnekleme geçişi sırasında bir eş anlık görüntüsünü paylaşır.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

**Örnekleme kesintiye uğradı** ve **Örnekleme devam etti** kayıtlarını görmek için kayıtlı bir akışta **Son olaylar** bölümünü açın. İlk başarısız gözlem bir boşluk açar. Tekrarlanan başarısızlıklar bu boşluğu açık tutar. Bir denetleyici bir aralığı atladıktan sonra yeniden başladığında, geçmiş kaçırılan son tarihi de tanımlar. Bir sonraki geçerli ölçüm kararı yönlendirir. Bir boşluk içindeki geçmiş değerler bilinmez.

Ağ bölünmesi sırasında temizliğin devam etmesi gerektiğinde, bir disk izleyiciyi ve onun doğrulanmış temizlik işlem hattını birimin kendi denetleyicisine yerleştirin. Merkezi gözetim için kaynak olarak kayıtlı eşi seçin ve bildirimleri operatörün denetleyicisinde tutun. Filo dağıtımı ve kurtarma işlemlerinin her birinin hedefe özgü kendi alındı belgeleri vardır. Her Studio odasının ve akış günlüğünün tek bir sahip denetleyicisi bulunur. [Düğüm ve filo mimarisi](./architecture.md)

İkinci bir denetleyicinin manuel bir bildirim akışına sahip olmasını sağlamak için yerel inceleme amacıyla ona etkin olmayan bir taslak gönderin. Hedef yönetici bunun etkinleştirilip etkinleştirilmeyeceğine karar verir. [Bir akışı başka bir denetleyiciye gönderin](./studio.md#peer-flow-review)

## Bir denetleyiciyi genişletin {#components}

Her bileşen sürümünü, alanlarını ve çıkış portlarını bildirir. Geliştiriciler `$OMNITRON_HOME/flow-components.json` konumuna sınırlı bir JSON bileşen paketi kurabilir ve bunu denetleyici başlangıcında yükleyebilir. Yerleşik alan dönüşümlerini ve isteğe bağlı bir son kararı birleştirin. Ortaya çıkan bileşen hem insan düzenleyicisinde hem de liderin MCP kataloğunda görünür. Parmak izi, incelenen akış revizyonuna katkıda bulunur.

Örneğin, bir **Disk rezervi** bileşeni `freeBytes` alanını seçebilir ve operatör tarafından tanımlanan taban ve toparlanma değerleriyle bir eşik uygulayabilir. Her projede aynı **düşük** ve **toparlandı** portlarını sunar. Hatalı biçimlendirilmiş bir paket bir tanılama çıktısı üretirken yerleşik bileşenler kullanılabilir kalır. Sürümlendirilmiş kayıt defteri `@omnitron-dev/omnitron/flows` üzerinden özel ana bilgisayarlar için de kullanılabilir. [Bir Studio ekibiyle çalışın](./studio.md#team-room)

## Programatik akış API'si — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Bir arka plan servisi başlatmadan `@omnitron-dev/omnitron/flows` kullanarak akışları çevrimdışı olarak doğrulayın, derleyin ve önizleyin (grafikler en fazla `maxFlowNodes` = `64` döngüsüz düğüm ve `128` kenar destekler):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Dışa aktarım | Görev |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Standart dört düğümlü disk izleyiciyi oluşturur (`host.disk@1` → `logic.threshold@1` → iki `output.notify@1` dalı) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Yapıyı, düğüm sınırını (`maxFlowNodes = 64`), döngüsüzlüğü ve bileşen başına alan şemalarını doğrular |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Bir komşuluk dizinini bir kez derler veya `{ state, visited, traversed, effects }` döndüren tek seferlik bir önizleme çalıştırır |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Olay kimliği/skaler veri sınırlarını doğrular (en fazla 32 anahtar, 16 KiB) ve ayrılmış arka plan servisi olay türlerini (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) denetler |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Özel sürümlendirilmiş bileşenleri (`name@version`) kaydeder ve kullanılabilir düğüm tanımlayıcılarını (`FlowNodeDescriptor`) inceler |
