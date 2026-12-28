---
id: "tr/omnitron/flows"
slug: "/tr/docs/omnitron/flows"
title: "Olay akışları"
description: "Bir ana bilgisayarı gözlemleyin, kararları modelleyin ve bir bildirim, gözden geçirilmiş bir bakım görevi ya da bir Studio üyesi için iş gönderin."
locale: "tr"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# Olay akışları {#event-flows}

Bir akış, çalışma alanının sahibi olan denetleyici üzerinde bir gözlemi karara dönüştürür. Bir yönetici bunu **Akışlar** bölümünde çizebilir. Bir Studio lideri aynı grafiği bir ekip odasında önerebilir. Her ikisi de aynı bileşen kataloğu, doğrulayıcı ve örnek olay önizlemesi ile aynı düzenleyicide açılır.

:::info{title="Etkileşimli önizleme"}
Bir ana bilgisayarda akışı etkinleştirmeden önce aşağıdaki disk izleyicisini örnek bir olayla deneyin.
:::

Genel `@omnitron-dev/omnitron/flows` giriş noktası, düzenleyici tarafından kullanılan grafik türlerini, doğrulamayı, kayıt defterini ve önizleme değerlendiricisini dışa aktarır. Bir önizleme, ziyaret edilen düğümleri ve önerilen etkileri hesaplar. Etkinleştirme, denetleyiciye bunları teslim etme yetkisi verir. [API dizini](../reference/api-index.mdx)

## Disk alanı izleyicisi oluşturma {#disk-space}

Disk alanı şablonuyla başlayın. Denetleyicide bir birim seçin, aralığı ayarlayın ve düşük bir eşik ile daha yüksek bir toparlanma eşiği girin. Varsayılan çıktılar, alan azaldığında bir yerel bildirim ve toparlandığında başka bir bildirim kaydeder.

Aşağıdaki kayıtlı örnek, 10 GiB'nin altında düşük durumuna girer ve 12 GiB'de toparlanır. Bir eylemin ne zaman gerekli olduğunu görmek için gözlemler arasında gezinin. Örnekler Omnitron'un akış motoru tarafından değerlendirilmiştir.

<DiskFlowTrace hydrate="visible" locale="tr" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Kaynağı seçin, bir örnek olay girin ve vurgulanan bağlantıları inceleyin. Önizleme, her hedefe ulaşacak verileri ve etkileri listeler. Taslağı kaydedin, hedef çalışma alanını kontrol edin ve gözden geçirilmiş revizyonunu etkinleştirin. Denetleyici sonraki gözlemleri ve teslimatları yerel geçmişine kaydeder. Bir proje operatörü bir ekip önerisini önizleyebilir ve tanımını bu denetleyicinin yöneticileriyle paylaşmak için **Yönetici incelemesine gönder** seçeneğini kullanabilir. Proje ve yığın, taslağın nerede görüneceğini ve hangi eylemleri hedefleyebileceğini belirler. Operatör o revizyon için bir alındı bilgisi alır. Özel oda, sağlayıcı konuşmaları ve bağlayıcılar ekipte kalır. Bir yönetici, gönderilen taslağı hedef çalışma alanında açar ve etkinleştirmeden önce inceler.

## Bir eylem seçin {#actions}

| Bileşen | Sonuç |
| --- | --- |
| Yerel bildirim | Akış çalışma alanında operatör tarafından görülebilen bir bildirim kaydeder. |
| Studio görevi ata | Yapılandırılan atamayı belirli ekibe ve üyeye gönderir. Teslimat, ortaya çıkan turu tanımlar. |
| İşlem hattı incelemesi iste | Seçilen işlem hattı revizyonunu bir yöneticinin incelemesi için hazırlar. |
| Onaylı sürüm işlem hattını çalıştır | Sabitlenmiş proje bakım işlem hattını sınırlı yerel sürüm adımları kullanarak başlatır. Disk okumaları ve gelen iletiler hiçbir zaman komut parametresi haline gelmez. |

Temizliği otomatikleştirmek için öncelikle hangi verilere sahip olduğunu bilen bir proje bakım görevini yayımlayın ve doğrulayın. Yerel sürüm işlem hattını ve revizyonunu düşük dalına bağlayın. Aynı düşük alan aralığı sırasındaki ikinci bir sinyal olayı açık tutar. Bir sonraki temizlik, toparlanma ve yeni bir düşüşten sonra uygun hale gelir. Bir yönetici akışı duraklatabilir ve tek tek teslimatları inceleyebilir. [İşlem hattı yürütme ve kurtarma](./automation.md)

## Bir olay kaynağı bağlayın {#sources}

El ile kaynak, bir test girdisi kabul eder. Gelen olay kaynağı bir olay türü seçer. Kimliği doğrulanmış Netron istemcileri belirli bir etkinleştirmeye bir olay gönderir ve denetleyici çalışma alanındaki canlı yığın yaşam döngüsü olaylarını gözlemleyebilir. Çevrimdışı bir denetleyici yerel yayınları kaçırır. Kabul öncesi geri basınç denetleyici tarafından bildirilir. Disk kaynağı, denetleyicinin işletim sistemi hesabı altında kullanılabilir dosya sistemi baytlarını okur.

Bir olay kaynak düğümünü, türünü ve adlandırılmış değerlerini tanımlar. Bir çıktıya ulaşan verileri sınırlamak için **Alanları seç** seçeneğini kullanın. Dallar bağımsız olarak hareket edebilir. Denetleyici işlenen olayı, koşulu ve teslimat kimliklerini birlikte işler. Aynı gönderilen olayı tekrarlamak orijinal alındı bilgisini döndürür. Aynı kimlik altında içeriğini değiştirmek bir çakışma oluşturur.

## Tek bir denetleyiciden bir ağı izleme {#mesh}

Disk kaynağı olarak **Kayıtlı düğüm** seçeneğini seçin. Filo kayıt defterinden düğümü ve arka plan programı tarafından bildirilen tam bağlama noktasını seçin. Revizyon; düğüm tanımlayıcısını, yönetim uç noktasını ve onaylanmış SSH ana bilgisayar anahtarını bağlar. Yeni ve kimliği doğrulanmış bir okuma, düğüm kimliğini, bağlama noktasını ve kullanılabilir baytları grafiğe taşır. Akışı etkinleştiren denetleyici eşiklerinin, bildirimlerinin ve teslimat alındılarının sahibidir.

Bağlantısı kesilmiş bir eş, eksik bir bağlama noktası veya değişmiş bir ana bilgisayar anahtarı kaynak hatası olarak görünür. Geçerli bir örnek gelene kadar önceki eşik durumu yerinde kalır. Kaydın değiştirilmesi veya güvenilir kimliğinin değiştirilmesi yeni bir inceleme gerektirir. Aynı denetleyici üzerindeki birden fazla akış, bir örnekleme geçişi sırasında bir eş anlık görüntüsünü paylaşır.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

**Örnekleme kesintiye uğradı** ve **Örnekleme devam etti** durumlarını görmek için kayıtlı bir akışta **Son olaylar** bölümünü açın. İlk başarısız gözlem bir boşluk açar. Tekrarlanan hatalar bu boşluğu açık tutar. Bir denetleyici bir aralığı atladıktan sonra yeniden başlatıldığında, geçmiş kaçırılan son tarihi de tanımlar. Bir sonraki geçerli ölçüm kararı yönlendirir. Bir boşluk içindeki geçmiş değerler bilinmez.

Ağ bölünmesi sırasında temizliğin devam etmesi gerektiğinde, bir disk izleyicisini ve onun doğrulanmış temizleme işlem hattını birimin kendi denetleyicisine yerleştirin. Merkezi gözetim için kayıtlı eşi kaynak olarak seçin ve bildirimleri operatörün denetleyicisinde tutun. Filo dağıtımı ve kurtarma işlemlerinin kendi hedefe özgü alındıları vardır. Her Studio odası ve akış günlüğü tek bir sahip denetleyiciye sahiptir. [Düğüm ve filo mimarisi](./architecture.md)

İkinci bir denetleyicinin el ile bildirim akışına sahip olmasını sağlamak için ona yerel inceleme üzere etkin olmayan bir taslak gönderin. Hedef yönetici bunu etkinleştirip etkinleştirmemeye karar verir. [Başka bir denetleyiciye akış gönderme](./studio.md#peer-flow-review)

## Bir denetleyiciyi genişletme {#components}

Her bileşen sürümünü, alanlarını ve çıkış portlarını bildirir. Geliştiriciler `$OMNITRON_HOME/flow-components.json` konumuna sınırlı bir JSON bileşen paketi yükleyebilir (grup veya genel yazma izinleri olmaksızın arka plan programı hesabına ait; en fazla `64` bileşen) ve bunu denetleyici başlangıcında yükleyebilir:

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

Yerleşik alan dönüşümlerini ve isteğe bağlı bir son kararı birleştirin. Ortaya çıkan bileşen insan düzenleyicisinde ve liderin MCP kataloğunda görünür. Parmak izi, gözden geçirilmiş akış revizyonuna katkıda bulunur.

Örneğin, yukarıdaki **Disk rezervi** bileşeni `freeBytes` alanını seçer ve operatör tarafından tanımlanan taban ve toparlanma değerleriyle bir eşik uygular. Her projede aynı **düşük** ve **toparlandı** portlarını sunar. Hatalı biçimlendirilmiş bir paket bir tanılama mesajı üretirken yerleşik bileşenler kullanılabilir kalır. Sürümlenmiş kayıt defteri özel ana bilgisayarlar için de `@omnitron-dev/omnitron/flows` üzerinden kullanılabilir.

RPC üzerinden `OmnitronFlows`, Studio önerilerini proje yöneticilerine iletmek için `submitProposal({ project, threadId, proposalId })`, imleç tabanlı sayfalandırılmış `list` ve kullanıcı başına okundu bilgilerini `OmnitronAlerts` ile senkronize etmek için `markNotificationsRead` (`notifications` üzerinde `inboxFor` ile) yöntemlerini sunar. Bir denetleyiciyi daha eski bir mühürlenmiş sürüme geri alırken, etkin akış aktarımlarının ve daha yeni günlük kayıtlarının öncelikle hedef çalışma zamanıyla uyumlu olduğundan emin olun. [Bir Studio ekibiyle çalışma](./studio.md#team-room)

## Programatik akış API'si — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

`@omnitron-dev/omnitron/flows` kullanarak bir arka plan programı başlatmadan akışları çevrimdışı doğrulayın, derleyin ve önizleyin (grafikler `maxFlowNodes` = `64` döngüsüz düğüm ve `128` kenara kadar destekler):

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

| Dışa Aktarım | Görev |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Standart dört düğümlü disk izleyicisini oluşturur (`host.disk@1` → `logic.threshold@1` → iki `output.notify@1` dalı) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Yapıyı, düğüm sınırını (`maxFlowNodes = 64`), döngüsüzlüğü ve bileşen başına alan şemalarını doğrular |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Bir komşuluk dizinini bir kez derler veya `{ state, visited, traversed, effects }` döndüren tek seferlik bir önizleme çalıştırır |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Olay kimliği/skaler veri sınırlarını (en fazla 32 anahtar, 16 KiB) doğrular ve ayrılmış arka plan programı olay türlerini (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) denetler |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Özel sürümlenmiş bileşenleri (`name@version`) kaydeder ve kullanılabilir düğüm tanımlayıcılarını (`FlowNodeDescriptor`) inceler |
