---
sidebar_position: 9
id: "tr/titan/di/devtools"
slug: "/tr/docs/titan/di/devtools"
title: "Geliştirici Araçları"
description: "Kapsayıcıyı çalışma zamanında inceleyin — bağımlılık grafı, performans, durum anlık görüntüleri."
locale: "tr"
canonicalId: "titan/di/devtools"
canonicalSha256: "f883838676f1eb8f"
---

# Kapsayıcı İçgözlemi {#container-introspection}

> **Geçmiş.** Bir zamanlar `src/nexus/devtools.ts` dosyasında (kendi
> iletişim protokolüne sahip) deneysel bir `DevToolsServer` / `DevToolsPlugin`
> hata ayıklayıcısı bulunuyordu. Hiçbir tüketicisi olmadığı için **kaldırıldı**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` değeri `false` olarak ayarlanmıştır.
> `@omnitron-dev/titan/nexus/devtools` alt yolu artık mevcut değildir.
> Geriye kalan — ve bu sayfanın belgelediği — kısım ise her ikisi de ana
> `@omnitron-dev/titan/nexus` barrel modülünden sunulan bağımlılık grafı
> dışa aktarımı ile yaşam döngüsü gözlemci sistemidir.

Çalışan bir kapsayıcıyı hâlâ inceleyebilirsiniz: hangi sağlayıcıların (provider)
kayıtlı olduğunu, neyin neye bağımlı olduğunu, çözümlemelerin ne kadar sürdüğünü
ve bellek içi grafın nasıl göründüğünü görebilirsiniz.

## İnceleyebileceğiniz iki şey {#two-things-you-can-inspect}

1. **Bağımlılık grafı** — `Container.exportGraph()`, DOT, Mermaid veya
   JSON olarak işlenebilen sağlayıcı/bağımlılık grafını döndürür.
2. **Yaşam döngüsü olayları** — gözlemci sistemi çözümleme sürelerini,
   bellek kullanımını ve bir denetim kaydını (audit trail) ortaya çıkarır.

## Bağımlılık grafı — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Kapsayıcı, `exportGraph(options?)` metodunu doğrudan dışa açar. Kapsayıcının
kayıtlarını dolaşır ve kararlı bir `DependencyGraph` nesnesi döndürür
(`src/nexus/dependency-graph.ts` içinde tanımlıdır):

```typescript
import {
  exportToMermaid,
  exportToDot,
  exportToJson,
  focusGraph,
} from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

// Optionally slice the graph around one provider ('ancestors' | 'descendants' | 'both'):
const focused = focusGraph(graph, 'OrdersService', 'both');

console.log(exportToMermaid(focused));        // also: exportToDot, exportToJson
```

Aynı dışa aktarım `omnitron inspect <app> --graph` komutunun da temelini oluşturur.
Üç biçimlendirici (`exportToDot` / `exportToMermaid` / `exportToJson`) nexus
barrel modülünden dışa aktarılır; böylece grafı Graphviz veya Mermaid ile
görselleştirebilir ya da JSON çıktısını istediğiniz yere aktarabilirsiniz.

## Gözlemciler {#observers}

Geliştirici araçları, Nexus'un yaşam döngüsü gözlemleme sistemi üzerine
kuruludur. `nexus/lifecycle.ts` içinde üç yerleşik gözlemci sunulur:

| Gözlemci                | Amaç                                                 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Her sağlayıcı yaşam döngüsü olayını denetler         |
| `MemoryObserver`        | Sağlayıcı başına bellek artışını takip eder          |
| `PerformanceObserver`   | Çözümleme sürelerini takip eder                      |

Çözümleme kancalarını `container.on(event, hook)` / `container.off(event, hook)`
(veya `container.addLifecycleHook(...)`) ile doğrudan çalışan bir `Container`
örneğine bağlayın:

```typescript
import {
  LifecycleEvent,
  type LifecycleEventData,
} from '@omnitron-dev/titan/nexus';

const onBeforeResolve = (data: LifecycleEventData) => {
  // inspect data.token / data.metadata / data.timestamp
};

container.on(LifecycleEvent.BeforeResolve, onBeforeResolve);
// Later:
container.off(LifecycleEvent.BeforeResolve, onBeforeResolve);
```

> **`LifecycleManager` bağımsızdır:** Her `Container`, özel bir
> `LifecycleManager` örneğine sahiptir ve `v0.4.48` sürümünde
> `getLifecycleManager()` ya da `addObserver()` metotlarını dışa açmaz.
> `AuditObserver` / `MemoryObserver` / `PerformanceObserver` ile bağımsız bir
> `new LifecycleManager()` oluşturmak, olayları `container.on(...)` üzerinden
> içine yönlendirmediğiniz sürece mevcut bir `Container` örneğinden
> **otomatik olarak olay almayacaktır**.

Çözümleme olayları `BeforeResolve` (`'resolve:before'`), `AfterResolve`
(`'resolve:after'`) ve `ResolveFailed` (`'resolve:failed'`) olaylarıdır —
kapsayıcı, örnek (instance), modül, önbellek (cache), kapsam (scope) ve
ara katman (middleware) olayları için `src/nexus/lifecycle.ts` dosyasındaki
tam `LifecycleEvent` eşlemesine bakın.

## Üretim ortamı rehberi {#production-guidance}

Gözlemcileri yalnızca şu durumlarda etkinleştirin:

- Belirli bir sorunu teşhis ederken (yavaş başlangıç, bellek sızıntısı şüphesi,
  belirsiz çözümleme).
- Ek kaynak payına sahip kontrollü bir ortamda çalışırken.
- Sınırlı bir süre boyunca; ardından devre dışı bırakın.

Gözlemciler her çözümleme başına ek iş yükü getirir ve olay verilerini tutar;
bu nedenle ek yükleri sıfır değildir. Ayrıntılı gözlemcilerin bağlı olduğu uzun
süreli üretim süreçleri zamanla bellek biriktirecektir — bunları yalnızca belirli
bir zaman aralığı için bağlayın ve ardından kaldırın.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Üretim ortamında ayrıntılı gözlemcileri varsayılan olarak açık bırakmak.**
  Bunlar teşhis araçlarıdır, çalışma zamanı gereksinimi değildir.
- **Çalışma zamanı kararlarını içgözlem verilerine dayandırmak.** Graf ve
  gözlemci verileri kodun okuması için değil, *insanların teşhis koyması* içindir.
  Uygulamanızın çalışma zamanında kendi DI grafını bilmesi gerekiyorsa,
  muhtemelen yapılandırmayı daha kötü bir biçimde yeniden icat etmişsinizdir.

→ [DI Genel Bakış](./overview.md) sayfasına dönün.
