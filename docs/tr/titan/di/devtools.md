---
sidebar_position: 9
id: "tr/titan/di/devtools"
slug: "/tr/docs/titan/di/devtools"
title: "Geliştirici Araçları"
description: "Konteyneri çalışma zamanında inceleyin — bağımlılık grafiği, performans, durum anlık görüntüleri."
locale: "tr"
canonicalId: "titan/di/devtools"
canonicalSha256: "221148b13507aad1"
---

# Konteyner İçgözlemi {#container-introspection}

> **Tarihçe.** Kendi veri yolu protokolüne sahip deneysel bir `DevToolsServer` / `DevToolsPlugin`
> hata ayıklayıcısı bir zamanlar `src/nexus/devtools.ts` içinde yer alıyordu.
> Sıfır tüketicisi olduğu için **kaldırıldı** (NX-5); `NEXUS_FEATURES.DEVTOOLS`
> değeri `false` olarak ayarlıdır. `@omnitron-dev/titan/nexus/devtools` alt yolu
> bulunmamaktadır. Korunan — ve bu sayfanın belgelediği — özellik, her ikisi de
> ana `@omnitron-dev/titan/nexus` giriş noktasından (barrel) sunulan
> bağımlılık grafiği dışa aktarımı ile yaşam döngüsü gözlemci sistemidir.

Çalışan bir konteyneri yine de inceleyebilirsiniz: hangi sağlayıcıların kayıtlı
olduğunu, neyin neye bağımlı olduğunu, çözümlemelerin ne kadar sürdüğünü ve
bellek içi grafiğin nasıl göründüğünü görebilirsiniz.

## İnceleyebileceğiniz iki şey {#two-things-you-can-inspect}

1. **Bağımlılık grafiği** — `Container.exportGraph()` yöntemi; DOT, Mermaid
   veya JSON olarak işlenebilen sağlayıcı/bağımlılık grafiğini döndürür.
2. **Yaşam döngüsü olayları** — gözlemci sistemi çözümleme sürelerini, bellek
   kullanımını ve bir denetim izini ortaya çıkarır.

## Bağımlılık grafiği — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Konteyner `exportGraph(options?)` yöntemini doğrudan dışa sunar. Konteynerin
kayıtlarını dolaşır ve kararlı bir `DependencyGraph`
(`src/nexus/dependency-graph.ts` içinde tanımlanmıştır) döndürür:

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

Aynı dışa aktarım `omnitron inspect <app> --graph` komutunun da temelini
oluşturur. Üç biçimlendirici (`exportToDot` / `exportToMermaid` / `exportToJson`)
nexus giriş noktasından (barrel) dışa aktarılır; böylece grafiği Graphviz,
Mermaid ile işleyebilir veya JSON çıktısını istediğiniz yere yönlendirebilirsiniz.

## Gözlemciler {#observers}

Geliştirici Araçları, Nexus'un yaşam döngüsü gözlemleme sistemi üzerine kuruludur.
`nexus/lifecycle.ts` içinde üç yerleşik gözlemci sunulur:

| Gözlemci                | Amaç                                                 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Her sağlayıcı yaşam döngüsü olayını denetler         |
| `MemoryObserver`        | Sağlayıcı başına bellek büyümesini izler             |
| `PerformanceObserver`   | Çözümleme süresini izler                             |

Çözümleme kancalarını `container.on(event, hook)` / `container.off(event, hook)`
kullanarak doğrudan canlı bir `Container` üzerine bağlayın:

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

> **`LifecycleManager` bağımsızdır:** Her `Container` özel bir
> `LifecycleManager` örneğine sahiptir ve `v0.4.51` sürümünde
> `getLifecycleManager()` veya `addObserver()` yöntemlerini dışa sunmaz.
> `AuditObserver` / `MemoryObserver` / `PerformanceObserver` ile bağımsız bir
> `new LifecycleManager()` oluşturmak, `container.on(...)` üzerinden gelen
> olayları ona yönlendirmediğiniz sürece mevcut bir `Container` nesnesinden
> olayları otomatik olarak **almayacaktır**.

Çözümleme olayları `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) ve `ResolveFailed` (`'resolve:failed'`)
şeklindedir — konteyner, örnek, modül, önbellek, kapsam ve ara katman olayları
için `src/nexus/lifecycle.ts` içindeki tam `LifecycleEvent` eşlemesine bakın.

## Üretim ortamı rehberi {#production-guidance}

Gözlemcileri yalnızca şu durumlarda etkinleştirin:

- Belirli bir sorunu teşhis ederken (yavaş başlangıç, bellek sızıntısı şüphesi,
  nedeni belirsiz çözümleme).
- Ek kapasiteye sahip kontrollü bir ortamda çalıştırırken.
- Sınırlı bir süre boyunca kullanıp ardından devre dışı bırakmak üzere.

Gözlemciler çözümleme başına ek iş yükü getirir ve olay verilerini tutar; bu
nedenle ek maliyetleri sıfır değildir. Ayrıntılı gözlemcilerin bağlı olduğu
uzun süre çalışan üretim süreçleri zamanla yavaşça bellek biriktirir —
gözlemcileri sınırlı bir zaman aralığı için bağlayın ve sonrasında kaldırın.

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Üretim ortamında ayrıntılı gözlemcileri varsayılan olarak açık bırakmak.**
  Bunlar çalışma zamanı gereksinimi değil, tanılama araçlarıdır.
- **İçgözlem verilerini çalışma zamanı kararlarını yönlendirmek için kullanmak.**
  Grafik ve gözlemci verileri kodun okuması için değil, *insanların sorun
  teşhis etmesi* içindir. Uygulamanızın çalışma zamanında kendi DI grafiğini
  bilmesi gerekiyorsa, muhtemelen yapılandırmayı daha kötü bir biçimde yeniden
  icat etmişsinizdir.

→ [DI Genel Bakış](./overview.md) sayfasına dönün.
