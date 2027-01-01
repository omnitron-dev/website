---
id: "tr/omnitron/flows"
slug: "/tr/docs/omnitron/flows"
title: "Olay akışları"
description: "Bir ana makineyi gözlemleyin, kararları modelleyin ve bir bildirim, incelenmiş bir bakım görevi ya da bir Studio üyesi için iş dağıtın."
locale: "tr"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# Olay akışları {#event-flows}

Bir akış, çalışma alanının sahibi olan denetleyicide bir gözlemi karara dönüştürür. Yönetici bu akışı **Akışlar** bölümünde çizebilir. Bir Studio lideri ise aynı grafiği bir ekip odasında önerebilir. Her ikisi de aynı bileşen kataloğu, doğrulayıcı ve örnek olay önizlemesiyle aynı düzenleyicide açılır.

:::info{title="Etkileşimli önizleme"}
Bir ana makinede akışı etkinleştirmeden önce aşağıdaki disk izleyicisini örnek bir olayla deneyin.
:::

Genel `@omnitron-dev/omnitron/flows` giriş noktası; düzenleyici tarafından kullanılan grafik türlerini, doğrulamayı, kayıt defterini ve önizleme değerlendiricisini kullanıma sunar. Önizleme, ziyaret edilen düğümleri ve önerilen etkileri hesaplar. Etkinleştirme ise denetleyiciye bunları teslim etme yetkisi verir. [API dizini](../reference/api-index.mdx)

## Disk alanı izleyicisi oluşturma {#disk-space}

Disk alanı şablonuyla başlayın. Denetleyicide bir birim seçin, aralığı belirleyin ve bir düşük eşik değeri ile daha yüksek bir kurtarma eşik değeri girin. Varsayılan çıktılar, alan azaldığında bir yerel bildirim ve alan normale döndüğünde başka bir yerel bildirim kaydeder.

Aşağıdaki kayıtlı örnek, 10 GiB altında düşük durumuna geçer ve 12 GiB düzeyinde normale döner. Bir eylemin ne zaman gerekli olduğunu görmek için gözlemler arasında gezinin. Örnekler Omnitron'un akış motoru tarafından değerlendirilmiştir.

<DiskFlowTrace hydrate="visible" locale="tr" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Kaynağı seçin, örnek bir olay girin ve vurgulanan bağlantıları inceleyin. Önizleme, her hedefe ulaşacak verileri ve etkileri listeler. Taslağı kaydedin, hedef çalışma alanını kontrol edin ve incelenen revizyonunu etkinleştirin. Denetleyici, sonraki gözlemleri ve teslimatları yerel geçmişine kaydeder. Bir proje operatörü ekip önerisini önizleyebilir ve tanımını bu denetleyicinin yöneticileriyle paylaşmak için **Yönetici incelemesine gönder** seçeneğini kullanabilir. Taslağın nerede görüneceğini ve hangi eylemleri hedefleyebileceğini proje ve yığın belirler. Operatör bu revizyon için bir alındı belgesi alır. Özel oda, sağlayıcı konuşmaları ve bağlayıcılar ekipte kalır. Bir yönetici, gönderilen taslağı hedef çalışma alanında açar ve etkinleştirmeden önce inceler.

## Bir eylem seçin {#actions}

| Bileşen | Sonuç |
| --- | --- |
| Yerel bildirim | Akış çalışma alanında operatör tarafından görülebilen bir bildirim kaydeder. |
| Studio görevi ata | Yapılandırılan atamayı belirli ekibe ve üyeye gönderir. Teslimat, ortaya çıkan turu tanımlar. |
| Ardışık düzen incelemesi iste | Seçilen ardışık düzen revizyonunu bir yöneticinin incelemesi için hazırlar. |
| Onaylı sürüm ardışık düzenini çalıştır | Sınırlı yerel sürüm adımlarını kullanarak sabitlenmiş proje bakım ardışık düzenini başlatır. Disk okumaları ve gelen iletiler hiçbir zaman komut parametresine dönüşmez. |

Temizliği otomatikleştirmek için öncelikle hangi verilere sahip olduğunu bilen bir proje bakım görevini yayımlayın ve onaylayın. Yerel sürüm ardışık düzenini ve revizyonunu düşük dalına bağlayın. Aynı düşük alan aralığı sırasında gelen ikinci bir sinyal olayı açık tutar. Bir sonraki temizlik, sistem normale döndükten ve yeniden düşüş yaşandıktan sonra uygun hale gelir. Bir yönetici akışı duraklatabilir ve tek tek teslimatları inceleyebilir. [Ardışık düzen yürütme ve kurtarma](./automation.md)

## Bir olay kaynağı bağlama {#sources}

Manuel bir kaynak, test girdisi kabul eder. Gelen olay kaynağı ise bir olay türü seçer. Kimliği doğrulanmış Netron istemcileri belirli bir etkinleştirmeye olay gönderir ve denetleyici kendi çalışma alanındaki canlı yığın yaşam döngüsü olaylarını gözlemleyebilir. Çevrimdışı bir denetleyici yerel yayınları kaçırır. Kabul öncesi geri basınç denetleyici tarafından bildirilir. Disk kaynağı, kullanılabilir dosya sistemi baytlarını denetleyicinin işletim sistemi hesabı altında okur.

Bir olay; kaynak düğümünü, türünü ve adlandırılmış değerlerini tanımlar. Bir çıktıya ulaşan verileri sınırlamak için **Alanları seç** seçeneğini kullanın. Dallar bağımsız olarak hareket edebilir. Denetleyici işlenen olayı, koşulu ve teslimat kimliklerini birlikte işler. Gönderilen aynı olayı yinelemek özgün alındı belgesini döndürür. Aynı kimlik altında içeriğini değiştirmek bir çakışma hatası oluşturur.

## Tek bir denetleyiciden bir ağı izleme {#mesh}

Disk kaynağı olarak **Kayıtlı düğüm** seçeneğini seçin. Filo kayıt defterinden düğümü ve arka plan programı tarafından bildirilen tam bağlama noktasını seçin. Revizyon; düğüm tanımlayıcısını, yönetim uç noktasını ve onaylı SSH ana makine anahtarını bağlar. Güncel ve kimliği doğrulanmış bir okuma, düğüm kimliğini, bağlama noktasını ve kullanılabilir baytları grafiğe taşır. Akışı etkinleştiren denetleyici; eşiklerin, bildirimlerin ve teslimat alındılarının sahibidir.

Bağlantısı kesilmiş bir eş, eksik bir bağlama noktası veya değişmiş bir ana makine anahtarı kaynak hatası olarak görünür. Geçerli bir örnek gelene kadar önceki eşik durumu korunur. Kaydın değiştirilmesi veya güvenilen kimliğinin güncellenmesi yeni bir inceleme gerektirir. Aynı denetleyici üzerindeki birden fazla akış, bir örnekleme geçişi sırasında eş anlık görüntüsünü paylaşır. Linux eşlerinde `mesh.disk@1`, sabitlenmiş `OmnitronInfra.inspectHostServices` aracılığıyla `/` dizinini ölçer (`/` bağlama noktasına sabitlenmiş `/etc/os-release` dosyasını doğrulayarak) ve kök olmayan bağlama noktalarını hafif `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` üzerinden okur.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

**Örnekleme kesintiye uğradı** ve **Örnekleme devam etti** durumlarını görmek için kayıtlı bir akışta **Son olaylar** bölümünü açın. İlk başarısız gözlem bir boşluk açar. Tekrarlanan hatalar bu boşluğu açık tutar. Bir denetleyici bir aralığı atladıktan sonra yeniden başlatıldığında, geçmiş ayrıca kaçırılan son tarihi de tanımlar. Kararı bir sonraki geçerli ölçüm yönlendirir. Bir boşluk içindeki geçmiş değerler bilinmez.

Temizliğin bir ağ bölünmesi sırasında da devam etmesi gerektiğinde, disk izleyicisini ve onaylı temizlik ardışık düzenini birimin kendi denetleyicisine yerleştirin. Merkezi gözetim için kayıtlı eşi kaynak olarak seçin ve bildirimleri operatörün denetleyicisinde tutun. Filo dağıtımı ve kurtarma işlemlerinin kendi hedefe özel alındı belgeleri vardır. Her Studio odasının ve akış günlüğünün tek bir sahip denetleyicisi bulunur. [Düğüm ve filo mimarisi](./architecture.md)

İkinci bir denetleyicinin manuel bir bildirim akışına sahip olmasını sağlamak için ona yerel inceleme amacıyla etkin olmayan bir taslak gönderin. Hedef yönetici, akışı etkinleştirip etkinleştirmemeyi seçer. [Başka bir denetleyiciye akış gönderme](./studio.md#peer-flow-review)

## Denetleyiciyi genişletme {#components}

Her bileşen kendi sürümünü, alanlarını ve çıkış portlarını bildirir. Geliştiriciler `$OMNITRON_HOME/flow-components.json` konumuna sınırlı bir JSON bileşen paketi yükleyebilir (grup veya genel yazma izni olmadan arka plan programı hesabına ait; en fazla `64` bileşen) ve bunu denetleyici başlangıcında yükleyebilir:

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

Yerleşik alan dönüşümlerini ve isteğe bağlı bir son kararı birleştirin. Ortaya çıkan bileşen, insan düzenleyicisinde ve liderin MCP kataloğunda görünür. Parmak izi, incelenen akış revizyonuna katkıda bulunur.

Örneğin yukarıdaki **Disk rezervi** bileşeni `freeBytes` alanını seçer ve operatör tarafından tanımlanan taban ve kurtarma değerleriyle bir eşik uygular. Her projede aynı **low** ve **recovered** portlarını kullanıma sunar. Hatalı biçimlendirilmiş bir paket bir tanılama çıktısı üretirken yerleşik bileşenler kullanılabilir kalır. Sürümlü kayıt defteri ayrıca `@omnitron-dev/omnitron/flows` üzerinden özel ana makineler için de kullanılabilir.

RPC üzerinden `OmnitronFlows`; Studio önerilerini proje yöneticilerine devretmek için `submitProposal({ project, threadId, proposalId })`, imleçle sayfalandırılmış `list` ve `OmnitronAlerts` ile birlikte kullanıcı başına okundu alındılarını eşitlemek için `markNotificationsRead` (`notifications` üzerinde `inboxFor` ile) yöntemlerini kullanıma sunar. Bir denetleyiciyi daha eski bir mühürlü sürüme geri döndürürken, önce etkin akış aktarımlarının ve daha yeni günlük kayıtlarının hedef çalışma zamanıyla uyumlu olduğundan emin olun. [Studio ekibiyle çalışma](./studio.md#team-room)

## Programatik akış API'si — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Arka plan programı başlatmadan akışları çevrimdışı olarak doğrulamak, derlemek ve önizlemek için `@omnitron-dev/omnitron/flows` modülünü kullanın (grafikler en fazla `maxFlowNodes` = `64` döngüsüz düğüm ve `128` kenar destekler):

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

| Dışa Aktarım | Rol |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Standart dört düğümlü disk izleyicisini oluşturur (`host.disk@1` → `logic.threshold@1` → iki `output.notify@1` dalı) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Yapıyı, düğüm sınırını (`maxFlowNodes = 64`), döngüsüzlüğü ve bileşen başına alan şemalarını doğrular |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Komşuluk dizinini bir kez derler veya `{ state, visited, traversed, effects }` döndüren tek seferlik bir önizleme çalıştırır |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Olay kimliği/skaler veri sınırlarını (en fazla 32 anahtar, 16 KiB) doğrular ve ayrılmış arka plan programı olay türlerini (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) denetler |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Özel sürümlü bileşenleri (`name@version`) kaydeder ve kullanılabilir düğüm tanımlayıcılarını (`FlowNodeDescriptor`) inceler |
