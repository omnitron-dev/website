---
id: "tr/frontend/prism/state"
slug: "/tr/docs/frontend/prism/state"
title: "Durum ve kalıcılık"
description: "Yerel arayüz store'ları, kalıcı tercihler, veri geçişleri ve sunucu durumuyla olan sınır."
locale: "tr"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# Durum ve kalıcılık {#state-and-persistence}

Store fabrikalarını `@omnitron-dev/prism/state` alt yolundan içe aktarın. Bu fabrikalar Zustand'ı Immer güncellemeleri, isteğe bağlı kalıcılık ve DevTools entegrasyonu ile sarmalar. Bu store'ları yerel arayüz durumu için kullanın. Uzak sorgu sonuçlarını, yenileme ve geçersiz kılma (invalidation) kurallarının sahibi olan [Netron sorgu önbelleğinde](../netron/caching.md) tutun.

## Bir store seçin {#choose-a-store}

| Fabrika | Kullanım amacı | Kalıcılık |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Paneller, seçimler ve geçici denetimler | Devre dışı |
| `createPrismStore(initializer, options)` | Açık middleware tercihlerine sahip bir store | `options.persist` üzerinden isteğe bağlı |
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

Bir bileşende mümkün olan en küçük dilimi okuyun:

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

React dışında, döndürülen store'un `getState()` ve `subscribe()` yöntemlerini kullanın. Tüketici (consumer) sonlandırıldığında abonelikten çıkma (unsubscribe) işlevini çağırın. Tipli `.use.<field>()` seçici hook'larını otomatik olarak üretmek için herhangi bir store'u `createSelectors(store)` ile sarmalayın. `createPrismStore`, anahtarı `persist.name` ile geçersiz kılmadığınız sürece kalıcılık anahtarlarına varsayılan olarak `prism-${name}` ön ekini ekler; ayrıca `typeof window !== 'undefined'` olduğu her durumda (açıkça `devtools: false` ayarlamadığınız sürece üretim derlemeleri de dahil) `options.devtools` değerinin varsayılan olarak `true` olduğunu unutmayın. `createPersistedStore` tarafından döndürülen kalıcı store'larda, varsayılan ayarları başlatırken `getDefaultSettings()` ile birlikte `store.initializeDefaults(defaults)` (örneğin `useSettingsStore.initializeDefaults(defaults)`) çağrısı yapın.

## Yerleşik store'lar {#built-in-stores}

| Hook | Sorumluluk |
| --- | --- |
| `useSettingsStore` | Tema tercihleri, yoğunluk, `fontSize` (`12`–`20` aralığına sınırlandırılmış), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` ve `canReset` |
| `useThemeStore` | Bağımsız tema store'u (`@deprecated`); bir `PrismProvider` ağacı için ikinci bir doğruluk kaynağı oluşturmayın |
| `useUIStore` | Paylaşılan arayüz durumu |
| `useAuthStore` | Yerel kimlik doğrulama sunum durumu (`status: 'loading'` ile başlar ve `partialize` aracılığıyla yalnızca `{ status, sessionId }` değerlerini kalıcı hale getirir) |

Her yerleşik store ayrıca `createSelectors(...)` ile sarmalanmış bir hook store'u da (`settingsStore`, `themeStore`, `uiStore` ve `authStore`) dışa aktarır; bunlar React içinde üretilen `.use.<field>()` seçici hook'larının yanı sıra React dışında `.getState()` ve `.subscribe()` yöntemlerini sunar. Provider destekli bir uygulama için [tema kılavuzunu](./theme.md) izleyin ve `useSettingsStore`'u güncelleyin. Tarayıcı store'undaki kimlik doğrulama durumu sunucu erişimini zorunlu kılmaz; RPC oturumları için [Netron kimlik doğrulama sağlayıcısını](../netron/auth.md) kullanın.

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

Kalıcı store fabrikası, erişilemeyen depolama (unavailable-storage) hatalarını yakalar. Varsayılan geçiş (migration) mekanizması, adları ve temel yapıları geçerli varsayılanlarla hâlâ eşleşen alanları korur. Değişen bir alan modeli (domain model) açık bir geçiş gerektirir: ilkel tiplerin eşleşmesi anlamsal uyumluluğu garanti etmez.

`persist` arayüzü `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` ve `setOptions` öğelerini içerir. Tercihe bağlı bir ekranı işlemeden (render) önce hidrasyon durumunu kontrol edin; bileşen kaldırıldığında (unmount) hidrasyon dinleyicilerini sonlandırın.

Yapılandırılmış geçişler için aynı alt yol `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` ve `createTransformMigration` işlevlerini dışa aktarır. `validateMigrations` ve `getMigrationInfo` bir geçiş zincirini incelemeye yardımcı olur. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` ve `createSettingsValidator` tercih içe aktarma ve kurtarma işlemlerini destekler. Her bir güncel imza için [API dizinine](../../reference/api-index.mdx) başvurun.

## Sunucu tarafı işleme (SSR) ve testler {#server-rendering-and-tests}

Sunucuda isteğe özgü store'lar oluşturun; aksi takdirde modül düzeyinde değiştirilebilir bir store, kullanıcı durumunu istekler arasında paylaşabilir. Tarayıcı kalıcılığı yalnızca hidrasyon sonrasında kullanılabilir. Her iki tarafta da kararlı bir başlangıç durumu işleyin (render), ardından kalıcı tercihleri uygulayın.

Başlangıç durumunu, eylemleri (action), yeniden yüklemeyi, sürüm yükseltmesini ve erişilemeyen depolamayı test edin. Yalıtılmış depolama anahtarları kullanın ve testler arasında store'ları sıfırlayın. Kalıcı bir arayüz store'una asla parola, özel anahtar veya yetkili bir izin kararı koymayın.
