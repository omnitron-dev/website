---
id: "tr/frontend/prism/state"
slug: "/tr/docs/frontend/prism/state"
title: "Durum ve kalıcılık"
description: "Yerel arayüz store'ları, kalıcı tercihler, geçişler (migrations) ve sunucu durumuyla olan sınır."
locale: "tr"
canonicalId: "frontend/prism/state"
canonicalSha256: "98573e8437ba6b5e"
---

# Durum ve kalıcılık {#state-and-persistence}

Store fabrikalarını `@omnitron-dev/prism/state` üzerinden içe aktarın. Bunlar Zustand'ı Immer güncellemeleri, isteğe bağlı kalıcılık (persistence) ve DevTools entegrasyonuyla sarmalar. Bu store'ları yerel arayüz durumu için kullanın. Uzak sorgu sonuçlarını ise yenileme ve geçersiz kılma kurallarının sahibi olan [Netron sorgu önbelleğinde](../netron/caching.md) tutun.

## Store seçimi {#choose-a-store}

| Fabrika | Kullanım amacı | Kalıcılık |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Paneller, seçimler ve geçici kontroller | Devre dışı |
| `createPrismStore(initializer, options)` | Açık ara katman (middleware) seçimleri içeren store | `options.persist` üzerinden isteğe bağlı |
| `createPersistedStore(initializer, name, persistOptions?)` | Sayfa yenilemelerinde korunan tercihler | Etkin; `persist` API'sini sunar |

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

Bir bileşende mümkün olan en küçük dilimi (slice) okuyun:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

React dışında, döndürülen store'un `getState()` ve `subscribe()` yöntemlerini kullanın. Tüketici sonlandırıldığında aboneliği sonlandırma (unsubscribe) fonksiyonunu çağırın.

## Yerleşik store'lar {#built-in-stores}

| Hook | Sorumluluk |
| --- | --- |
| `useSettingsStore` | Tema tercihleri, yoğunluk, gezinme ve uygulama ayarları |
| `useThemeStore` | Bağımsız tema store'u; bir `PrismProvider` ağacı için ikinci bir doğruluk kaynağı oluşturmayın |
| `useUIStore` | Paylaşılan arayüz durumu |
| `useAuthStore` | Yerel kimlik doğrulama sunum durumu |

Her biri ayrıca hook olmayan bir takma ad da dışa aktarır: `settingsStore`, `themeStore`, `uiStore` ve `authStore`. Provider destekli bir uygulama için [tema kılavuzunu](./theme.md) izleyin ve `useSettingsStore` üzerinden güncelleme yapın. Tarayıcı store'undaki kimlik doğrulama durumu sunucu erişimini zorunlu kılmaz; RPC oturumları için [Netron kimlik doğrulama sağlayıcısını](../netron/auth.md) kullanın.

## Tercihleri bilinçli şekilde kalıcı hale getirme {#persist-preferences-deliberately}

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

Kalıcı store fabrikası, erişilemeyen depolama hatalarını yakalar. Varsayılan geçiş (migration) mekanizması, adları ve temel yapıları hâlâ güncel varsayılanlarla eşleşen alanları korur. Değişen bir alan modeli açık bir geçiş gerektirir: ilkel tiplerin eşleşmesi anlamsal uyumluluğu garanti etmez.

`persist` yüzeyi `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` ve `setOptions` yöntemlerini içerir. Tercihe bağlı bir ekranı işlemeden önce hidrasyonun (hydration) tamamlandığını kontrol edin; bileşen kaldırıldığında (unmount) hidrasyon dinleyicilerini temizleyin.

Yapılandırılmış geçişler için aynı alt yol; `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` ve `createTransformMigration` öğelerini dışa aktarır. `validateMigrations` ve `getMigrationInfo`, bir geçiş zincirini incelemeye yardımcı olur. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` ve `createSettingsValidator` ise tercihlerin içe aktarılmasını ve kurtarılmasını destekler. Güncel imzalar için [API dizinine](../../reference/api-index.mdx) başvurun.

## Sunucu taraflı işleme ve testler {#server-rendering-and-tests}

Sunucu tarafında isteğe özel store'lar oluşturun; aksi takdirde modül düzeyinde değiştirilebilir bir store, kullanıcı durumunu istekler arasında paylaşabilir. Tarayıcı kalıcılığı yalnızca hidrasyondan sonra kullanılabilir olur. Her iki tarafta da kararlı bir başlangıç durumu işleyin, ardından kalıcı tercihleri uygulayın.

Başlangıç durumunu, eylemleri, sayfa yenilemeyi, sürüm yükseltmesini ve erişilemeyen depolama senaryolarını test edin. İzole depolama anahtarları kullanın ve testler arasında store'ları sıfırlayın. Kalıcı bir arayüz store'una asla parola, özel anahtar veya yetkili bir izin kararı koymayın.
