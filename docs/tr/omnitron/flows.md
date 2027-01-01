---
id: "tr/omnitron/flows"
slug: "/tr/docs/omnitron/flows"
title: "Olay akışları"
description: "Bir ana makineyi gözlemleyin, kararları modelleyin ve bir bildirim, incelenmiş bir bakım görevi ya da bir Studio üyesi için iş gönderin."
locale: "tr"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# Olay akışları {#event-flows}

Bir akış, çalışma alanına sahip olan denetleyici üzerinde bir gözlemi karara dönüştürür. Bir yönetici bunu **Akışlar** içinde çizebilir. Bir Studio lideri aynı grafiği bir ekip odasında önerebilir. Her ikisi de aynı bileşen kataloğu, doğrulayıcı ve örnek olay önizlemesi ile aynı düzenleyicide açılır.

:::info{title="Etkileşimli önizleme"}
Bir ana makinede akışı etkinleştirmeden önce aşağıdaki disk izleyicisini örnek bir olayla deneyin.
:::

Genel `@omnitron-dev/omnitron/flows` giriş noktası, düzenleyici tarafından kullanılan grafik türlerini, doğrulamayı, kayıt defterini ve önizleme değerlendiricisini dışa aktarır. Bir önizleme, ziyaret edilen düğümleri ve önerilen etkileri hesaplar. Etkinleştirme, denetleyiciye bunları iletme yetkisi verir. [API dizini](../reference/api-index.mdx)

## Disk alanı izleyicisi oluşturma {#disk-space}

Disk alanı şablonuyla başlayın. Denetleyici üzerinde bir birim seçin, aralığı ayarlayın ve düşük bir eşik ile daha yüksek bir kurtarma eşiği girin. Varsayılan çıktılar, alan azaldığında bir yerel bildirim ve kurtarma gerçekleştiğinde başka bir bildirim kaydeder.

Aşağıdaki kayıtlı örnek, 10 GiB altında düşük durumuna geçer ve 12 GiB değerinde kurtarılır. Bir eylemin ne zaman tetiklenmesi gerektiğini görmek için gözlemler arasında ilerleyin. Örnekler Omnitron'un akış motoru tarafından değerlendirilmiştir.

<DiskFlowTrace hydrate="visible" locale="tr" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Kaynağı seçin, örnek bir olay girin ve vurgulanan bağlantıları inceleyin. Önizleme, her hedefe ulaşacak verileri ve etkileri listeler. Taslağı kaydedin, hedef çalışma alanını kontrol edin ve incelenen revizyonunu etkinleştirin. Denetleyici, sonraki gözlemleri ve teslimatları yerel geçmişine kaydeder. Bir proje operatörü ekip önerisini önizleyebilir ve tanımını bu denetleyicinin yöneticileriyle paylaşmak için **Yönetici incelemesine gönder** seçeneğini kullanabilir. Proje ve yığın, taslağın nerede görüneceğini ve hangi eylemleri hedefleyebileceğini belirler. Operatör bu revizyon için bir alındı belgesi alır. Özel oda, sağlayıcı konuşmaları ve bağlayıcılar ekipte kalır. Bir yönetici, gönderilen taslağı hedef çalışma alanında açar ve etkinleştirmeden önce inceler.

## Bir eylem seçme {#actions}

| Bileşen | Sonuç |
| --- | --- |
| Yerel bildirim | Akış çalışma alanında operatör tarafından görülebilen bir bildirim kaydeder. |
| Studio görevi ata | Yapılandırılan atamayı belirli bir ekibe ve üyeye gönderir. Teslimat, ortaya çıkan turu tanımlar. |
| Ardışık düzen incelemesi iste | Seçilen ardışık düzen revizyonunu bir yöneticinin incelemesi için hazırlar. |
| Onaylı sürüm ardışık düzenini çalıştır | Sınırlı yerel sürüm adımlarını kullanarak sabitlenmiş proje bakım ardışık düzenini başlatır. Disk okumaları ve gelen mesajlar hiçbir zaman komut parametresi haline gelmez. |

Temizliği otomatikleştirmek için önce hangi verilere sahip olduğunu bilen bir proje bakım görevini yayımlayın ve doğrulayın. Yerel sürüm ardışık düzenini ve revizyonunu düşük dala bağlayın. Aynı düşük alan aralığı sırasında gelen ikinci bir sinyal olayı açık tutar. Bir sonraki temizlik, kurtarma ve yeni bir düşüşün ardından uygun hale gelir. Bir yönetici akışı duraklatabilir ve tek tek teslimatları inceleyebilir. [Ardışık düzen yürütme ve kurtarma](./automation.md)

## Bir olay kaynağı bağlama {#sources}

Manuel bir kaynak, bir test girdisi kabul eder. Gelen olay kaynağı ise bir olay türü seçer. Kimliği doğrulanmış Netron istemcileri belirli bir etkinleştirmeye olay gönderir ve denetleyici, çalışma alanındaki canlı yığın yaşam döngüsü olaylarını gözlemleyebilir. Çevrimdışı bir denetleyici yerel yayınları kaçırır. Kabul öncesi geri basınç denetleyici tarafından raporlanır. Disk kaynağı, denetleyicinin işletim sistemi hesabı altında kullanılabilir dosya sistemi baytlarını okur.

Bir olay; kaynak düğümünü, türünü ve adlandırılmış değerlerini tanımlar. Bir çıktıya ulaşan verileri sınırlamak için **Alanları seç** seçeneğini kullanın. Dallar bağımsız olarak hareket edebilir. Denetleyici; işlenen olayı, koşulu ve teslimat kimliklerini birlikte işler. Aynı gönderilen olayın tekrarlanması orijinal alındı belgesini döndürür. Aynı kimlik altında içeriğinin değiştirilmesi bir çakışma oluşturur.

## Tek bir denetleyiciden ağı izleme {#mesh}

Disk kaynağı olarak **Kayıtlı düğüm** seçeneğini seçin. Filo kayıt defterinden düğümü ve arka plan programı tarafından bildirilen tam bağlama noktasını seçin. Revizyon; düğüm tanımlayıcısını, yönetim uç noktasını ve onaylı SSH ana makine anahtarını bağlar. Güncel ve kimliği doğrulanmış bir okuma; düğüm kimliğini, bağlama noktasını ve kullanılabilir baytları grafiğe taşır. Akışı etkinleştiren denetleyici, eşiklerinin, bildirimlerinin ve teslimat alındılarının sahibidir.

Bağlantısı kesilmiş bir eş, eksik bir bağlama noktası veya değişmiş bir ana makine anahtarı kaynak hatası olarak görünür. Geçerli bir örnek gelene kadar önceki eşik durumu korunur. Kaydın değiştirilmesi veya güvenilir kimliğinin güncellenmesi yeni bir inceleme gerektirir. Aynı denetleyici üzerindeki birden fazla akış, bir örnekleme geçişi sırasında tek bir eş anlık görüntüsünü paylaşır. Linux eşlerinde `mesh.disk@1`, sabitlenmiş `OmnitronInfra.inspectHostServices` aracılığıyla `/` dizinini ölçer (`/` bağlama noktasına sabitlenmiş `/etc/os-release` dosyasını doğrulayarak) ve kök olmayan bağlama noktalarını hafif `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` üzerinden okur.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

**Örnekleme kesintiye uğradı** ve **Örnekleme devam etti** kayıtlarını görmek için kayıtlı bir akışta **Son olaylar** bölümünü açın. Başarısız olan ilk gözlem bir boşluk açar. Tekrarlanan hatalar bu boşluğu açık tutar. Bir denetleyici bir aralığı atladıktan sonra yeniden başlatıldığında geçmiş, kaçırılan son tarihi de tanımlar. Bir sonraki geçerli ölçüm kararı yönlendirir. Bir boşluk içindeki geçmiş değerler bilinmez.

Bir ağ bölünmesi sırasında temizliğin devam etmesi gerektiğinde, disk izleyicisini ve doğrulanmış temizleme ardışık düzenini birimin kendi denetleyicisine yerleştirin. Merkezi gözetim için kaynak olarak kayıtlı eşi seçin ve bildirimleri operatörün denetleyicisinde tutun. Filo dağıtımı ve kurtarma işlemlerinin kendilerine özgü hedefe özel alındıları vardır. Her Studio odasının ve akış günlüğünün tek bir sahip denetleyicisi vardır. [Düğüm ve filo mimarisi](./architecture.md)

İkinci bir denetleyicinin manuel bir bildirim akışına sahip olmasını sağlamak için yerel inceleme amacıyla etkin olmayan bir taslak gönderin. Hedef yönetici, bunu etkinleştirip etkinleştirmemeye karar verir. [Bir akışı başka bir denetleyiciye gönderme](./studio.md#peer-flow-review)

## Bir denetleyiciyi genişletme {#components}

Her bileşen kendi sürümünü, alanlarını ve çıkış bağlantı noktalarını bildirir. Geliştiriciler `$OMNITRON_HOME/flow-components.json` konumuna sınırlı bir JSON bileşen paketi yükleyebilir (grup veya genel yazma izinleri olmadan arka plan programı hesabına ait olacak şekilde; en fazla `64` bileşen) ve bunu denetleyici başlangıcında yükleyebilir:

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

Yerleşik alan dönüşümlerini ve isteğe bağlı bir son kararı birleştirin. Ortaya çıkan bileşen, insan düzenleyicisinde ve liderin MCP kataloğunda görünür. Parmak izi, incelenen akış revizyonuna katkıda bulunur.

Örneğin, yukarıdaki **Disk rezervi** bileşeni `freeBytes` alanını seçer ve operatör tarafından tanımlanan taban ile kurtarma değerleriyle bir eşik uygular. Her projede aynı **düşük** ve **kurtarıldı** bağlantı noktalarını sunar. Hatalı biçimlendirilmiş bir paket bir tanılama çıktısı üretirken yerleşik bileşenler kullanılabilir kalır. Sürümlenmiş kayıt defteri `@omnitron-dev/omnitron/flows` üzerinden özel ana makineler için de kullanılabilir.

RPC üzerinden `OmnitronFlows`, Studio önerilerini proje yöneticilerine devretmek için `submitProposal({ project, threadId, proposalId })` yöntemini, imleç tabanlı sayfalandırılmış `list` yöntemini ve `OmnitronAlerts` ile birlikte kullanıcı başına okundu bilgilerini eşitlemek için `markNotificationsRead` (`notifications` üzerinde `inboxFor` ile) yöntemini sunar. Bir denetleyiciyi daha eski mühürlü bir sürüme geri alırken, etkin akış aktarımlarının ve daha yeni günlük kayıtlarının hedef çalışma zamanıyla uyumlu olduğundan önce emin olun. [Studio ekibiyle çalışın](./studio.md#team-room)

## Programatik akış API'si — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Bir arka plan programı başlatmadan `@omnitron-dev/omnitron/flows` kullanarak akışları çevrimdışı doğrulayın, derleyin ve önizleyin (grafikler en fazla `maxFlowNodes` = `64` döngüsüz düğüm ve `128` kenar destekler):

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Standart dört düğümlü disk izleyicisini oluşturur (`host.disk@1` → `logic.threshold@1` → iki `output.notify@1` dalı) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Yapıyı, düğüm sınırını (`maxFlowNodes = 64`), döngüsüzlüğü ve bileşen başına alan şemalarını doğrular |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Bir komşuluk dizinini bir kez derler veya `{ state, visited, traversed, effects }` döndüren tek seferlik bir önizleme çalıştırır |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Olay kimliği/skaler veri sınırlarını (en fazla 32 anahtar, 16 KiB) doğrular ve ayrılmış arka plan programı olay türlerini (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) denetler |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Özel sürümlenmiş bileşenleri (`name@version`) kaydeder ve kullanılabilir düğüm tanımlayıcılarını (`FlowNodeDescriptor`) inceler |
