---
sidebar_position: 9
id: "tr/titan/di/devtools"
slug: "/tr/docs/titan/di/devtools"
title: "Geliştirici Araçları"
description: "Çalışma zamanında konteyneri inceleyin — bağımlılık grafiği, performans, durum anlık görüntüleri."
locale: "tr"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Konteyner İncelemesi {#container-introspection}

> **Tarihçe.** Kendi iletişim protokolüne sahip deneysel bir `DevToolsServer` / `DevToolsPlugin` hata ayıklayıcısı bir zamanlar `src/nexus/devtools.ts` içinde yer alıyordu. Hiçbir tüketicisi olmadığı için **kaldırıldı** (NX-5); `NEXUS_FEATURES.DEVTOOLS` değeri `false` olarak ayarlıdır. Artık `@omnitron-dev/titan/nexus/devtools` alt yolu bulunmamaktadır. Geriye kalan — ve bu sayfanın belgelediği — şey, her ikisi de ana `@omnitron-dev/titan/nexus` giriş noktasından dışa aktarılan bağımlılık grafiği dışa aktarımı ile yaşam döngüsü gözlemcisi sistemidir.

Çalışan bir konteyneri yine de inceleyebilirsiniz: hangi sağlayıcıların kayıtlı olduğu, neyin neye bağımlı olduğu, çözümlemelerin ne kadar sürdüğü ve bellek içi grafiğin nasıl göründüğü.

## İnceleyebileceğiniz iki şey {#two-things-you-can-inspect}

1. **Bağımlılık grafiği** — `Container.exportGraph()`, DOT, Mermaid veya JSON olarak işlenebilen sağlayıcı/bağımlılık grafiğini döndürür.
2. **Yaşam döngüsü olayları** — gözlemci (observer) sistemi çözümleme sürelerini, belleği ve bir denetim izini ortaya çıkarır.

## Bağımlılık grafiği — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Konteyner doğrudan `exportGraph(options?)` metodunu sunar. Konteynerin kayıtlarını dolaşır ve kararlı bir `DependencyGraph` (`src/nexus/dependency-graph.ts` içinde tanımlanmıştır) döndürür:

```typescript
import { exportToMermaid, exportToDot, exportToJson } from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

console.log(exportToMermaid(graph));          // also: exportToDot, exportToJson
```

Aynı dışa aktarım `omnitron inspect <app> --graph` komutuna da güç verir. Üç biçimlendirici (`exportToDot` / `exportToMermaid` / `exportToJson`) nexus giriş noktasından dışa aktarılır; böylece grafiği Graphviz veya Mermaid ile işleyebilir ya da JSON çıktısını istediğiniz yere aktarabilirsiniz.

## Gözlemciler {#observers}

DevTools, Nexus'un yaşam döngüsü gözlemleme sistemi üzerine kuruludur. `nexus/lifecycle.ts` içinde üç yerleşik gözlemci sunulur:

| Gözlemci                | Amaç                                                   |
| ----------------------- | ------------------------------------------------------ |
| `AuditObserver`         | Her sağlayıcı yaşam döngüsü olayını denetler           |
| `MemoryObserver`        | Sağlayıcı başına bellek büyümesini izler               |
| `PerformanceObserver`   | Çözümleme sürelerini izler                             |

Gözlemcileri `LifecycleManager` aracılığıyla ekleyin:

```typescript
import {
  LifecycleManager,
  AuditObserver,
  PerformanceObserver,
  type LifecycleEvent,
  type LifecycleEventData,
  type LifecycleObserver,
} from '@omnitron-dev/titan/nexus';

const manager = new LifecycleManager();
manager.addObserver(new AuditObserver());
manager.addObserver(new PerformanceObserver());

manager.on(LifecycleEvent.BeforeResolve, (data: LifecycleEventData) => {
  // …
});
```

Çözümleme olayları `BeforeResolve` (`'resolve:before'`), `AfterResolve` (`'resolve:after'`) ve `ResolveFailed` (`'resolve:failed'`) şeklindedir — konteyner, örnek, modül, önbellek, kapsam ve ara yazılım olayları için `src/nexus/lifecycle.ts` içindeki tam `LifecycleEvent` haritasına bakın.

## Üretim ortamı rehberi {#production-guidance}

Gözlemcileri yalnızca şu durumlarda etkinleştirin:

- Belirli bir sorunu teşhis ederken (yavaş başlangıç, şüpheli bellek sızıntısı, gizemli çözümleme).
- Ekstra kaynak boşluğuna sahip kontrollü bir ortamda çalışırken.
- Sınırlı bir süre için, ardından devre dışı bırakmak üzere.

Gözlemciler çözümleme başına ek iş yükü ekler ve olay verilerini tutar; bu nedenle ek yük sıfır değildir. Ayrıntılı gözlemcilerin takılı olduğu uzun süre çalışan üretim süreçleri zamanla yavaşça bellek biriktirir — onları sınırlı bir zaman aralığı için ekleyin, ardından kaldırın.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Üretim ortamında ayrıntılı gözlemcileri varsayılan olarak açık bırakmak.** Bunlar bir çalışma zamanı gereksinimi değil, tanılama araçlarıdır.
- **Çalışma zamanı kararlarını yönlendirmek için inceleme verilerini kullanmak.** Grafik ve gözlemci verileri kodun okuması için değil, *insanların tanı koyması* içindir. Uygulamanızın çalışma zamanında kendi DI grafiğini bilmesi gerekiyorsa, muhtemelen yapılandırmayı daha kötü bir biçimde yeniden icat etmişsinizdir.

→ [DI Genel Bakış](./overview.md) sayfasına dönün.
