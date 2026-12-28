---
id: "tr/frontend/prism/state"
slug: "/tr/docs/frontend/prism/state"
title: "Durum ve kalıcılık"
description: "Yerel arayüz store'ları, kalıcı tercihler, geçişler ve sunucu durumu arasındaki sınır."
locale: "tr"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# Durum ve kalıcılık {#state-and-persistence}

Store fabrikalarını `@omnitron-dev/prism/state` alt yolundan içe aktarın. Bu fabrikalar Zustand'ı Immer güncellemeleri, isteğe bağlı kalıcılık ve DevTools entegrasyonuyla sarmalar. Bu store'ları yerel arayüz durumu için kullanın. Uzak sorgu sonuçlarını, yenileme ve geçersiz kılma kurallarının sahibi olan [Netron sorgu önbelleğinde](../netron/caching.md) tutun.

## Bir store seçin {#choose-a-store}

| Fabrika | Kullanım alanı | Kalıcılık |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Paneller, seçim ve geçici kontroller | Devre dışı |
| `createPrismStore(initializer, options)` | Açık middleware seçeneklerine sahip bir store | `options.persist` üzerinden isteğe bağlı etkinleştirme |
| `createPersistedStore(initializer, name, persistOptions?)` | Sayfa yenilemelerinde korunan tercihler | Etkin; `persist` API'sini dışa açar |

```typescript
import { createUIStore } from '@omnitron-dev/prism/state';

interface Selection {
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useSelection = createUIStore<Selection>((set) => ({
  selectedId: null,
  select: (id) => set((state) => { state.selectedId = id; }),
}), 'selection');
```

Bir bileşende mümkün olan en küçük dilimi okuyun:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

React dışında, döndürülen store'un `getState()` ve `subscribe()` yöntemlerini kullanın. Tüketici sonlandırıldığında aboneliği iptal etme işlevini çağırın. Tipli `.use.<field>()` seçici hook'larını otomatik olarak oluşturmak için herhangi bir store'u `createSelectors(store)` ile sarmalayın. `createPrismStore`, kalıcılık anahtarlarına otomatik olarak `prism-${name}` ön ekini ekler; varsayılan ayarları başlatırken `PersistedStore.initializeDefaults(defaults)` ve `getDefaultSettings()` kullanın.

## Yerleşik store'lar {#built-in-stores}

| Hook | Sorumluluk |
| --- | --- |
| `useSettingsStore` | Tema tercihleri, yoğunluk, gezinme ve uygulama ayarları |
| `useThemeStore` | Bağımsız tema store'u; bir `PrismProvider` ağacı için ikinci bir doğruluk kaynağı oluşturmayın |
| `useUIStore` | Paylaşılan arayüz durumu |
| `useAuthStore` | Yerel kimlik doğrulama sunum durumu |

Her biri ayrıca hook olmayan bir takma ad da dışa aktarır: `settingsStore`, `themeStore`, `uiStore` ve `authStore`. Sağlayıcı destekli bir uygulama için [tema kılavuzunu](./theme.md) izleyin ve `useSettingsStore` store'unu güncelleyin. Tarayıcı store'undaki kimlik doğrulama durumu sunucu erişimini zorunlu kılmaz; RPC oturumları için [Netron kimlik doğrulama sağlayıcısını](../netron/auth.md) kullanın.

## Tercihleri bilinçli olarak kalıcı hale getirin {#persist-preferences-deliberately}

```typescript
import { createPersistedStore } from '@omnitron-dev/prism/state';

interface Preferences {
  compact: boolean;
  setCompact: (compact: boolean) => void;
}

export const usePreferences = createPersistedStore<Preferences>(
  (set) => ({
    compact: false,
    setCompact: (compact) => set((state) => { state.compact = compact; }),
  }),
  'preferences',
  { version: 1 },
);
```

Kalıcı store fabrikası, kullanılamayan depolama hatalarını yakalar. Varsayılan geçişi, adları ve temel yapıları hâlâ güncel varsayılanlarla eşleşen alanları korur. Değişen bir alan modeli açık bir geçiş gerektirir: ilkel tiplerin eşleşmesi anlamsal uyumluluğu garanti etmez.

`persist` arayüzü `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` ve `setOptions` üyelerini içerir. Tercihe bağlı bir ekranı işlemeden önce hidrasyonu kontrol edin; bileşen kaldırıldığında hidrasyon dinleyicilerini temizleyin.

Yapılandırılmış geçişler için aynı alt yol `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` ve `createTransformMigration` işlevlerini dışa aktarır. `validateMigrations` ve `getMigrationInfo`, bir geçiş zincirini incelemeye yardımcı olur. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` ve `createSettingsValidator` tercih içe aktarma ve kurtarma işlemlerini destekler. Her birinin güncel imzası için [API dizinine](../../reference/api-index.mdx) başvurun.

## Sunucu tarafında işleme ve testler {#server-rendering-and-tests}

Sunucu tarafında isteğe özel store'lar oluşturun; aksi takdirde modül düzeyinde değiştirilebilir bir store, istekler arasında kullanıcı durumunu paylaşabilir. Tarayıcı kalıcılığı yalnızca hidrasyon sonrasında kullanılabilir. Her iki tarafta da kararlı bir başlangıç durumu işleyin, ardından kalıcı tercihleri uygulayın.

Başlangıç durumunu, eylemleri, yeniden yüklemeyi, sürüm yükseltmeyi ve kullanılamayan depolama durumunu test edin. İzole edilmiş depolama anahtarları kullanın ve testler arasında store'ları sıfırlayın. Kalıcı bir arayüz store'una asla parola, özel anahtar veya yetkili bir izin kararı koymayın.
