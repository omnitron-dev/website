---
sidebar_position: 1
id: "tr/frontend/prism/index"
slug: "/tr/docs/frontend/prism"
title: "Genel Bakış"
description: "Üretim ortamı React ön yüzleri için tasarım sistemi — MUI v9 + Prism."
locale: "tr"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> tasarım sistemidir. **MUI v9** + **React 19** üzerine kurulu, **react-hook-form + zod** ile entegre ve kutudan çıktığı haliyle **Vite / Next / Remix** için hazır olan, önceden birleştirilmiş, tema duyarlı bileşenler ve eksiksiz kullanıcı arayüzü blokları sunar.

```bash
pnpm add @omnitron-dev/prism
```

React Server Components için sağlayıcıları (provider) ve etkileşimli Prism bileşenlerini istemci (client) sınırına yerleştirin. Yayımlanan kullanıcı arayüzü giriş noktaları `"use client"` direktifini bildirir. Sunucu taraflı HTTP çağrıları için doğrudan `@omnitron-dev/prism/http` modülünü içe aktarın.

:::tip{title="React 19 + MUI v9 kalıpları"}
Prism, her iki üst paketin de en güncel desenlerini kullanır:

- **`forwardRef` yok** — React 19, `ref` değerini doğrudan prop'lar üzerinden iletir; bu nedenle her bileşen `ref`'i normal bir prop olarak alır.
- **`slotProps` API'si** — eski `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` ailelerinin v9 karşılığıdır.
- **`size={{ xs, sm, md }}` ile birleştirilmiş `<Grid>`** — v1'deki `<Grid item xs={...}>` kısaltması kaldırılmıştır.
- **Gruplanmış denetimler için konum sınıfları** — `ToggleButtonGroup` ve `ButtonGroup`, alt öğeleri `firstButton` / `middleButton` / `lastButton` sınıflarıyla işaretler; tema geçersiz kılmaları, kullanımdan kaldırılan `:not(:first-of-type)` kardeş seçicisi yerine bu sınıfları hedefler.

Tüketici tarafı geçiş özet sayfası için [Bileşenler → Ref'ler (React 19)](./components.md#refs-react-19) ve [Bileşenler → MUI v9 slot prop'ları](./components.md#mui-v9-slot-props) bölümlerine bakın.
:::

## Üç API katmanı {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

İhtiyacınıza uygun katmanı seçin:

- [**Bloklar**](./blocks.md) — bir `<DashboardBlock>` kopyalayın, slotları doldurun, ekranı yayına alın.
- [**Yerleşimler**](./layouts.md) — yönlendirmeyi (routing) kendiniz yönetin; uygulama kabuğu için `<DashboardLayout>` kullanın.
- [**Bileşenler**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` bileşenlerinden oluşturun.
- [**Tema**](./theme.md) — palet, tipografi, gölgeler, yoğunluk, koyu mod.
- [**Formlar**](./forms.md) — `<Field>` + `SchemaProvider` ile şema duyarlı formlar.
- [**Hook kataloğu**](./hooks-catalog.md) — 55 React hook'unun tamamı.
- [**Haritalar**](./maps.md) — kendi sunucunuzda barındırılan MapLibre haritası, işaretçiler, nokta seçici ve kapsama katmanı.

## Alt yol dışa aktarımları {#subpath-exports}

Genel alt yollar, eşleşen JavaScript ve TypeScript bildirimleriyle birlikte açık paket dışa aktarımlarıdır. Örneğin `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` ve `./components/map` kullanılabilir. Bir kaynak dizini tek başına genel bir içe aktarma yolu oluşturmaz; joker karakterli (wildcard) bileşen dışa aktarımları yoktur.

Kökten veya `./components` alt yolundan yapılan adlandırılmış içe aktarımlar (named imports), kullanılmayan bileşen modüllerini eler. `Card` bileşenini içe aktarmak düzenleyiciyi, haritaları veya grafik motorlarını pakette tutmaz. Bir rotanın tembel yükleme (lazy-loading) sınırını daha net hale getirdiğinde genel bir alt yol seçin. Düzenleyiciler, haritalar, araştırma belgeleri ve emoji seçiciler, yalnızca onları kullanan rotalarla birlikte yüklenmelidir.

CSS gerektiren bileşenler için belgelenmiş `styles.css` girişlerini açıkça içe aktarın; bu stiller yan etkili (side-effectful) olarak kalır ve üretim optimizasyonundan sağ çıkar, yayımlanan `.d.ts` bildirimleri ise dahili yan etkili CSS içe aktarımlarını temizler ve Zustand'ın Immer store tür genişletmesini korur. Takvim yerel ayar (locale) kaydı kendi bileşeniyle birlikte kalır. CI, gerçek paket arşivinden tüketicileri derler ve hem kullanılmayan bağımlılıkların kaldırıldığını hem de takvim, harita ve stil sayfası bağımlılıklarının korunduğunu doğrular. Bu denetimi tekrarlamak için çalışma alanı derlemesinden sonra `pnpm check:packages` komutunu çalıştırın. Son uygulama parçalarını (chunk) ayrıca ölçün: boyut, seçilen bileşenlere, eş bağımlılıklara (peers) ve rota sınırlarına bağlıdır.


| Alt yol | Neleri dışa aktarır |
| ------- | ------------------- |
| `@omnitron-dev/prism` | Genel API genelinde adlandırılmış içe aktarımlar; kullanılmayan modüller elenir |
| `@omnitron-dev/prism/ui` | Seçilmiş MUI v9 temel öğeleri, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` ve `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palet, tipografi, gölgeler, ön ayarlar (presets), renk yardımcı programları |
| `@omnitron-dev/prism/identity` | Paylaşılan Omnitron marka tema geçersiz kılmaları (`omnitronTheme`), token'lar ve `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` ve 45+ anlamsal simge |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, sağlayıcı birleştiricileri (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA yardımcıları (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Bileşen kataloğundan adlandırılmış içe aktarımlar (ayrıca `/components/*` altında 30 bileşen bazlı alt yol — bkz. [Bileşenler kataloğu](./components.md#opt-in-component-imports) — ve `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor` için yan etkili `styles.css` alt yolları) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre haritası, işaretçiler, katmanlar (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) ve yer arama |
| `@omnitron-dev/prism/components/editor` | Kendi ayrı parçası (chunk) olarak yalnızca `<Editor>` |
| `@omnitron-dev/prism/components/emoji-picker` | Yalnızca `<EmojiPicker>` — veri kümesi sıkıştırılmış (gz) ~80 kB boyutundadır |
| `@omnitron-dev/prism/forms` | Şema duyarlı form yardımcıları (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | 55 React hook'unun tamamı |
| `@omnitron-dev/prism/state` | Zustand tabanlı store fabrikası (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Görme simülasyonu sağlayıcısı ve denetimleri |
| `@omnitron-dev/prism/netron` | Birleştirilmiş Netron RPC, sınırlı okuma türleri (`QueryCapacityError`, `QueryLimits`), kimlik doğrulama korumaları, bağlantı arayüzü (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token aktarımları ve hook'lar |
| `@omnitron-dev/prism/http` | HTTP istemci yardımcıları (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI yardımcıları (`prism` ikilisi tarafından kullanılır) |

Tree-shaking her alt yolda çalışır — paketleyicinizin (bundler) ihtiyaç duyduğu en küçük kapsamı içe aktarın.

## Minimum kurulum {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` temayı kendisi oluşturur — `createPrismTheme()` işlevini çağırıp ona iletmezsiniz ve ileteceğiniz bir `theme` prop'u da yoktur. Ayarlar deposunu (settings store) okur (kalıcıdır, bu nedenle kullanıcının kendi seçimleri sayfa yenilendikten sonra da korunur), ayarlanmamış değerler için `defaultSettings`'e geri döner, `mode: 'system'` değerini işletim sistemi tercihine göre çözümler ve elde ettiği sonuçla `createPrismTheme()` işlevini çağırır. Omnitron konsolu bu ayarlar arayüzü üzerinden `mode`, `preset` ve `direction` değerlerini sağlar.

`defaultSettings`; `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` ve `navLayout` özelliklerini kabul eder. MUI düzeyindeki özelleştirmeler için üretilen temayla birleştirilen `themeOverrides` kullanılır; `config` ise tema dışı yapılandırmayı taşır. `createPrismTheme()`, sağlayıcıya geri beslemek için değil, sağlayıcının dışında (bağımsız bir MUI ağacı, bir anlık görüntü testi) tema oluşturmak için dışa aktarılır.

Temanın ötesinde sağlayıcı; Emotion'ın `CacheProvider` bileşenini, MUI'ın `ThemeProvider` bileşenini, `PrismContext` bağlamını, dayjs `LocalizationProvider` (`dateAdapterLocale`, `dateLocaleText`) bileşenini, görme filtresi genel stillerini ve `CssBaseline` bileşenini kurar. `<SnackbarProvider>` veya `<PrismIconProvider>` bileşenlerini **bağlamaz (mount etmez)** — `useSnackbar()` çağırırken `<SnackbarProvider>` bileşenini, anlamsal simge ailesini geçersiz kılarken ise `<PrismIconProvider>` bileşenini açıkça bağlayın.

Daha gelişmiş uygulamalar için birden fazla sağlayıcıyı temiz bir şekilde katmanlamak amacıyla `<ProviderStack>` (veya `@omnitron-dev/prism/core` içinden `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`) kullanın:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## Durum yönetimi — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism, Zustand tabanlı store fabrikalarıyla birlikte gelir (Immer + DevTools + isteğe bağlı localStorage kalıcılığı yerleşik olarak sunulur). Genel durumlar için `createPrismStore`, sürüm duyarlı geçişe (migration) sahip kalıcı durumlar için ise `createPersistedStore` kullanın:

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

Geçişlere sahip kalıcı tercihler için `persist` seçenekleri üzerinden bir `version` ve bir `migrate` geri çağırma işlevi (callback) iletin:

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

`version` değerini artırdığınızda, eski sürümlerden kalan kalıcı durum benimsenmeden önce `migrate` işlevinden geçirilir. (Ayrıca `@omnitron-dev/prism/state` içindeki sürümlü ayar yardımcılarına da bakın.)

## Erişilebilirlik {#accessibility}

`@omnitron-dev/prism/accessibility`, görme simülasyonunu `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` ve `getVisionModeStyles` aracılığıyla dışa aktarır. Gerçek API yüzeyi ve uygulama düzeyinde bir doğrulama iş akışı için [Erişilebilirlik](./accessibility.md) sayfasına bakın.

## Netron entegrasyonu — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron üzerinden bir Titan arka ucuyla iletişim kuran uygulamalar için önceden bağlanmış kimlik doğrulama + arayüz bağlamaları:

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Çoklu arka uç (multi-backend) kurulumları için:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

`@omnitron-dev/prism/netron` giriş noktası ayrıca bağlantı durumu ve yetkilendirme arayüz bileşenlerini (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), istemci token aktarımlarını (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), kimlik doğrulama hata ara yazılımlarını (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`) ve tüm `@omnitron-dev/netron-react` hook'larını yeniden dışa aktarır — tam hook referansı için [netron/react](../netron/react.md) belgesine bakın.

## CLI — `prism` ikilisi {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI, kullanılabilir bileşen meta verileri için `templates/` (paketle birlikte gelir) dizinindeki şablonları ve `registry.json` dosyasındaki şemayı kullanır.

## En iyi uygulamalar {#best-practices}

- **En küçük katmanı seçin.** Bir [`<DashboardBlock>`](./blocks.md) kullanmak 12 bileşenden sıfırdan oluşturmaktan daha hızlıdır ancak sizi kendi prop API'si ile sınırlar. Esnekliğe ihtiyaç duyduğunuzda [`<DashboardLayout>`](./layouts.md) + bileşenler katmanına inin.
- **Uygulama başına tek `<PrismProvider>`.** Birden fazla sağlayıcı, çakışan tema bağlamları ve yinelenen `CssBaseline` kuralları oluşturur.
- **Bildirilmiş giriş noktalarını kullanın.** [API dizinine](../../reference/api-index.mdx) başvurun; rastgele bileşen bazlı yollar yayımlanmaz.
- **Şema güdümlü formlar kullanın.** [`<Field>` + `SchemaProvider`](./forms.md) alan başına sıfır basmakalıp (boilerplate) kod ile tutarlı bir kullanıcı deneyimi üretir.
- **Form hatalarını `<FormAlert>` ile satır içi gösterin**; bildirim balonlarını (`<Snackbar>`) yalnızca geçici arka plan olaylarına saklayın.
- **Kalıcı hale getirilen her durum için ham Zustand yerine `createPrismStore` / `createPersistedStore` kullanın** — sürümlü ayar yardımcıları geçişleri yönetir.

### İleri düzey kılavuzlar {#further-guides}

- [Durum ve kalıcılık](./state.md) — store'lar, hidrasyon ve geçişler.
- [HTTP istemcisi](./http.md) — REST istekleri, iptal ve kesiciler (interceptor).
- [Bileşen CLI'ı](./cli.md) — yerel bileşen kaynağını kopyalama ve bakımını yapma.
- [API dizini](../../reference/api-index.mdx) — bildirilen tüm genel dışa aktarımlar.

## Ayrıca bkz. {#see-also}

- [Bileşenler kataloğu](./components.md) — prop'ları ve örnekleriyle 50+ bileşen
- [Bloklar](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Yerleşimler](./layouts.md) — üç uygulama kabuğu
- [Tema](./theme.md) — palet, tipografi, koyu mod
- [Formlar](./forms.md) — şema duyarlı form desenleri
- [Hook kataloğu](./hooks-catalog.md) — React hook'ları
- [netron-browser](../netron/browser.md) — RPC istemcisi
- [netron-react](../netron/react.md) — RPC için React hook'ları
- [Ön yüze genel bakış](../overview.md) — üç paketli genel görünüm
