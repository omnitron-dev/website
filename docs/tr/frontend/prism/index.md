---
sidebar_position: 1
id: "tr/frontend/prism/index"
slug: "/tr/docs/frontend/prism"
title: "Genel Bakış"
description: "Üretim ortamı React ön yüzleri için tasarım sistemi — MUI v9 + Prism."
locale: "tr"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> tasarım sistemidir. **MUI v9** + **React 19** üzerine kurulu, **react-hook-form + zod** ile entegre, **Vite / Next / Remix** için kutudan çıktığı haliyle hazır; üretim ortamı React ön yüzleri oluşturmaya yönelik önceden birleştirilmiş, tema duyarlı bileşenler ve eksiksiz kullanıcı arayüzü blokları sunar.

```bash
pnpm add @omnitron-dev/prism
```

React Server Components için sağlayıcıları (provider) ve etkileşimli Prism bileşenlerini istemci sınırına yerleştirin. Yayımlanan kullanıcı arayüzü giriş noktaları `"use client"` direktifini bildirir. `"use client"` içermeyen (ve React ya da MUI çalışma zamanı bağımlılığı olmayan) sunucu-bağımsız giriş noktaları arasında `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` ve `@omnitron-dev/prism/utils/format-crypto` yer alır.

:::tip{title="React 19 + MUI v9 kalıpları"}
Prism, her iki üst projenin de en güncel kalıplarını kullanır:

- **`forwardRef` yok** — React 19, `ref` değerini doğrudan prop'lar üzerinden iletir; dolayısıyla her bileşen `ref` değerini normal bir prop olarak alır.
- **`slotProps` API'si** — eski `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` ailelerinin yerini alan v9 çözümü.
- **`size={{ xs, sm, md }}` ile birleştirilmiş `<Grid>`** — v1'deki `<Grid item xs={...}>` kısaltması kaldırılmıştır.
- **Gruplanmış denetimler için konum sınıfları** — `ToggleButtonGroup` ve `ButtonGroup`, alt öğeleri `firstButton` / `middleButton` / `lastButton` ile işaretler; tema geçersiz kılmaları artık kullanımdan kaldırılmış `:not(:first-of-type)` kardeş seçicisi yerine bu sınıfları hedefler.

Tüketici tarafı geçiş başvuru kılavuzu için [Bileşenler → Ref'ler (React 19)](./components.md#refs-react-19) ve [Bileşenler → MUI v9 slot prop'ları](./components.md#mui-v9-slot-props) bölümlerine bakın.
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

İhtiyacınıza uygun düzeyi seçin:

- [**Bloklar**](./blocks.md) — bir `<DashboardBlock>` kopyalayın, slot'ları doldurun, ekranı yayına alın.
- [**Yerleşimler**](./layouts.md) — yönlendirmeyi (routing) kendiniz yönetin; uygulama kabuğu için `<DashboardLayout>` kullanın.
- [**Bileşenler**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` ile bir araya getirin.
- [**Tema**](./theme.md) — renk paleti, tipografi, gölgeler, yoğunluk, koyu mod.
- [**Formlar**](./forms.md) — `<Field>` + `SchemaProvider` ile şema duyarlı formlar.
- [**Hook kataloğu**](./hooks-catalog.md) — tüm 55 React hook'u.
- [**Haritalar**](./maps.md) — kendi sunucunuzda barındırılan MapLibre haritası, işaretçiler, nokta seçici ve kapsama katmanı.

## Alt yol dışa aktarımları {#subpath-exports}

Herkese açık alt yollar, eşleşen JavaScript ve TypeScript bildirimleriyle birlikte açık paket dışa aktarımlarıdır. Örneğin `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` ve `./components/map` kullanılabilir durumdadır. Tek başına bir kaynak dizini herkese açık bir içe aktarma yolu oluşturmaz; joker karakterli (wildcard) bileşen dışa aktarımları yoktur.

Kök dizinden veya `./components` alt yolundan yapılan adlandırılmış içe aktarımlar, kullanılmayan bileşen modüllerini dışarıda bırakır. `Card` bileşenini içe aktarmak düzenleyiciyi, haritaları veya grafik motorlarını pakette tutmaz. Bir rotanın tembel yükleme (lazy-loading) sınırını daha net hale getirdiğinde herkese açık bir alt yol seçin. Düzenleyiciler, haritalar, araştırma belgeleri ve emoji seçiciler, onları kullanan rotalarla birlikte yüklenmelidir.

CSS gerektiren bileşenler için belgelenmiş `styles.css` girişlerini açıkça içe aktarın; bu stiller yan etkili (side-effectful) kalır ve üretim optimizasyonunda korunurken, yayımlanan `.d.ts` bildirimleri dahili yan etkili CSS içe aktarımlarını temizler ve Zustand'ın Immer store tür genişletmesini korur. Takvim yerel ayar (locale) kaydı kendi bileşeniyle birlikte kalır. CI, gerçek paket arşivinden tüketicileri derler ve hem kullanılmayan bağımlılıkların kaldırıldığını hem de takvim, harita ve stil sayfası bağımlılıklarının korunduğunu doğrular. Çalışma alanı derlemesinden sonra `pnpm check:packages` komutunu çalıştırın (veya derlenen giriş noktalarını, statik içe aktarımları ve bayt bütçelerini doğrudan incelemek için `pnpm -F @omnitron-dev/prism run test:dist` komutunu kullanın). Son uygulama parçalarını (chunk) ayrıca ölçün: boyut, seçilen bileşenlere, eş bağımlılıklara (peer) ve rota sınırlarına bağlıdır.


| Alt yol | Dışa aktardıkları |
| ------- | ----------------- |
| `@omnitron-dev/prism` | Herkese açık API genelinde adlandırılmış içe aktarımlar; kullanılmayan modüller atılır |
| `@omnitron-dev/prism/ui` | Seçilmiş MUI v9 temel öğeleri, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` ve `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palet, tipografi, gölgeler, ön ayarlar (preset), renk yardımcı işlevleri, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Paylaşılan Omnitron marka tema geçersiz kılmaları (`omnitronTheme`), tasarım belirteçleri (token) ve `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` ve 45'ten fazla anlamsal simge |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, sağlayıcı birleştiricileri (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA yardımcıları (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl` paketini dahil etmeden sabit LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` ve `usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Bileşen kataloğundan adlandırılmış içe aktarımlar (artı `/components/*` altında 37 bileşen bazlı alt yol — bkz. [Bileşen kataloğu](./components.md#opt-in-component-imports) — ve `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor` için 5 yan etkili `styles.css` alt yolu) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre haritası (bağlama anında PMTiles ile tembel yüklenir), işaretçiler, katmanlar (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) ve yer arama |
| `@omnitron-dev/prism/components/editor` | Kendi ayrı parçası olarak sözdizimi vurgulamalı kod bloklarına sahip `<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | Düz düzenlenebilir kod bloklarına sahip `<Editor>` — lowlight dil bilgilerini ve dil seçiciyi hariç tutar |
| `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur `<TipTapRenderer>` ve `registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama dil bilgileri olmadan güvenli hale getirilmiş (sanitized) Markdown + HTML oluşturucu `<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | Emoji seçici arama kataloğu olmadan `<Emoji>` glif oluşturucu |
| `@omnitron-dev/prism/components/emoji-picker` | Yalnızca `<EmojiPicker>` — veri kümesi yaklaşık 80 kB gz boyutundadır |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | Tam filtre araç çubuğu veya simge varili (icon barrel) olmadan `<AdminDataTable>` |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Bağımsız durum etiketi `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Sunucu-bağımsız `createUpdateMonitor` (`"use client"` yok, React veya MUI yok) |
| `@omnitron-dev/prism/utils/format-crypto` | Sunucu-bağımsız ondalık ve coin tutarı biçimlendirme yardımcı işlevleri (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Şema duyarlı form yardımcıları (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Tüm 55 React hook'u |
| `@omnitron-dev/prism/state` | Zustand tabanlı store fabrikası (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Görme simülasyonu sağlayıcısı ve denetimleri |
| `@omnitron-dev/prism/netron` | Birleştirilmiş Netron RPC, sınırlı okuma türleri (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, kimlik doğrulama korumaları, bağlantı arayüzü (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), belirteç (token) aktarımları ve hook'lar |
| `@omnitron-dev/prism/http` | Sunucu-bağımsız HTTP istemci yardımcıları (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI yardımcıları (`prism` çalıştırılabilir dosyası tarafından kullanılır) |

Tree-shaking her alt yolda çalışır — paketleyicinizin ihtiyaç duyduğu en küçük kapsamı içe aktarın.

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

`<PrismProvider>` temayı kendisi oluşturur — `createPrismTheme()` çağırıp teslim etmezsiniz ve bunu iletebileceğiniz bir `theme` prop'u da yoktur. Ayarlar deposunu (kalıcıdır, bu nedenle kullanıcının kendi seçimleri sayfa yenilemelerinde korunur) okur, ayarlanmamış değerler için `defaultSettings` değerine döner, `mode: 'system'` seçeneğini işletim sistemi tercihine göre çözümler ve elde edilen sonuçla `createPrismTheme()` işlevini çağırır. Omnitron konsolu `mode`, `preset` ve `direction` değerlerini bu ayarlar arayüzü aracılığıyla sağlar.

`defaultSettings`; `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` ve `navLayout` alanlarını kabul eder. MUI düzeyinde istisnalar için oluşturulan temayla birleştirilen `themeOverrides` kullanın; `config` ise tema dışı yapılandırmayı taşır. `createPrismTheme()`, sağlayıcının dışında bir tema oluşturmak için (bağımsız bir MUI ağacı, bir snapshot testi) dışa aktarılır; sağlayıcıya geri beslemek için değil.

Temanın ötesinde sağlayıcı; Emotion'ın `CacheProvider` bileşenini, MUI'nin `ThemeProvider` bileşenini, `PrismContext`'i, dayjs `LocalizationProvider` (`dateAdapterLocale`, `dateLocaleText`) bileşenini, görme filtresi genel stillerini ve `CssBaseline`'ı kurar. `<SnackbarProvider>` veya `<PrismIconProvider>` bileşenlerini **bağlamaz** — `useSnackbar()` çağırırken `<SnackbarProvider>` bileşenini, anlamsal simge ailesini geçersiz kılarken ise `<PrismIconProvider>` bileşenini açıkça bağlayın.

Daha gelişmiş uygulamalar için birden fazla sağlayıcıyı temiz bir şekilde katmanlamak üzere `<ProviderStack>` (veya `@omnitron-dev/prism/core` içinden `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`) kullanın:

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

Prism, Zustand tabanlı store fabrikalarıyla birlikte gelir (Immer + DevTools + isteğe bağlı localStorage kalıcılığı dahili olarak sunulur). Genel durumlar için `createPrismStore`, sürüm duyarlı geçişe (migration) sahip kalıcı durumlar için `createPersistedStore` kullanın:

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

Geçişlere sahip kalıcı tercihler için, kalıcılık seçenekleri üzerinden bir `version` ve bir `migrate` geri çağırım (callback) işlevi iletin:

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

`version` değerini artırdığınızda, eski sürümlere ait kalıcı durum benimsenmeden önce `migrate` üzerinden geçirilir. (Ayrıca `@omnitron-dev/prism/state` içindeki sürümlendirilmiş ayar yardımcılarına da bakın.)

## Erişilebilirlik {#accessibility}

`@omnitron-dev/prism/accessibility`; `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` ve `getVisionModeStyles` aracılığıyla görme simülasyonunu dışa aktarır. Gerçek API yüzeyi ve uygulama düzeyinde bir doğrulama iş akışı için [Erişilebilirlik](./accessibility.md) bölümüne bakın.

## Netron entegrasyonu — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron üzerinden bir Titan arka ucuyla (backend) konuşan uygulamalar için önceden bağlanmış kimlik doğrulama + kullanıcı arayüzü bağlamaları:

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

Çoklu arka uç kurulumları için:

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

`@omnitron-dev/prism/netron` giriş noktası ayrıca bağlantı durumu ve yetkilendirme arayüzü bileşenlerini (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), istemci belirteç aktarımlarını (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), kimlik doğrulama hata ara katmanlarını (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (`SensitiveQueryOptions` ile birlikte) ve tüm `@omnitron-dev/netron-react` hook'larını yeniden dışa aktarır — tam hook referansı için [netron/react](../netron/react.md) bölümüne bakın.

## CLI — `prism` çalıştırılabilir dosyası {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI, kullanılabilir bileşen meta verileri için `registry.json` içindeki şemaya ek olarak `templates/` dizinindeki şablonları (paketle birlikte gönderilir) kullanır.

## En iyi uygulamalar {#best-practices}

- **En küçük katmanı seçin.** Bir [`<DashboardBlock>`](./blocks.md),
  12 bileşenden oluşturmaktan daha hızlıdır ancak sizi kendi prop
  API'si ile sınırlar. Esnekliğe ihtiyaç duyduğunuzda
  [`<DashboardLayout>`](./layouts.md) + bileşenlere geçin.
- **Uygulama başına tek `<PrismProvider>`.** Birden fazla sağlayıcı,
  çakışan tema bağlamları ve yinelenen `CssBaseline` kuralları oluşturur.
- **Bildirilen giriş noktalarını kullanın.** [API dizinine](../../reference/api-index.mdx)
  başvurun; bileşen başına rastgele yollar yayınlanmaz.
- **Şema tabanlı formlar kullanın.** [`<Field>` +
  `SchemaProvider`](./forms.md), alan başına sıfır basmakalıp kodla
  tutarlı bir kullanıcı deneyimi sunar.
- **Form hatalarını `<FormAlert>` ile satır içi gösterin**;
  bildirimleri (`<Snackbar>`) geçici arka plan olayları için ayırın.
- **Kalıcı olan her türlü durum için ham Zustand yerine
  `createPrismStore` / `createPersistedStore` kullanın** — sürümlü
  ayar yardımcıları geçişleri yönetir.

### İleri kılavuzlar {#further-guides}

- [Durum ve kalıcılık](./state.md) — store'lar, hidrasyon ve geçişler.
- [HTTP istemcisi](./http.md) — REST istekleri, iptal ve interceptor'lar.
- [Bileşen CLI](./cli.md) — yerel bileşen kaynağını kopyalayın ve bakımını yapın.
- [API dizini](../../reference/api-index.mdx) — bildirilen tüm genel dışa aktarımlar.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — prop'lar ve örneklerle
  50'den fazla bileşen
- [Bloklar](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Yerleşimler](./layouts.md) — üç uygulama kabuğu
- [Tema](./theme.md) — palet, tipografi, karanlık mod
- [Formlar](./forms.md) — şema farkındalıklı form kalıpları
- [Hook kataloğu](./hooks-catalog.md) — React hook'ları
- [netron-browser](../netron/browser.md) — RPC istemcisi
- [netron-react](../netron/react.md) — RPC için React hook'ları
- [Frontend genel bakış](../overview.md) — üç paketli yapı
