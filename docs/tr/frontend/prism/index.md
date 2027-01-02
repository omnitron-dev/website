---
sidebar_position: 1
id: "tr/frontend/prism/index"
slug: "/tr/docs/frontend/prism"
title: "Genel Bakış"
description: "Üretime hazır React önyüzleri için tasarım sistemi — MUI v9 + Prism."
locale: "tr"
canonicalId: "frontend/prism/index"
canonicalSha256: "86229af82884b8ea"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> tasarım sistemidir. **MUI v9** + **React 19** üzerine kurulu, **react-hook-form + zod** ile entegre edilmiş ve **Vite / Next / Remix** için kutudan çıktığı gibi kullanıma hazır; önceden oluşturulmuş, tema duyarlı bileşenler ve eksiksiz kullanıcı arayüzü blokları sunar.

```bash
pnpm add @omnitron-dev/prism
```

React Server Components için sağlayıcıları (providers) ve etkileşimli Prism bileşenlerini istemci sınırına (client boundary) yerleştirin. Yayınlanan UI giriş noktaları `"use client"` direktifini bildirir. `"use client"` içermeyen (ve React ya da MUI çalışma zamanı bağımlılığı bulunmayan) sunucu-tarafsız giriş noktaları arasında `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` ve `@omnitron-dev/prism/utils/format-crypto` yer alır.

:::tip{title="React 19 + MUI v9 yaklaşımları"}
Prism, her iki temel paketin de en güncel desenlerini kullanır:

- **`forwardRef` yok** — React 19, `ref` değerini doğrudan prop'lar üzerinden iletir; dolayısıyla her bileşen `ref`'i normal bir prop olarak alır.
- **`slotProps` API'si** — eski `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}` prop ailelerinin v9'daki karşılığıdır.
- **`size={{ xs, sm, md }}` ile birleştirilmiş `<Grid>`** — v1'deki `<Grid item xs={...}>` kısayolu artık kaldırılmıştır.
- **Gruplanmış kontroller için konum sınıfları** — `ToggleButtonGroup` ve `ButtonGroup`, alt öğeleri `firstButton` / `middleButton` / `lastButton` sınıflarıyla işaretler; tema geçersiz kılmaları (theme overrides), kullanımdan kaldırılan `:not(:first-of-type)` kardeş seçicisi yerine bu sınıfları hedefler.

Tüketici tarafındaki geçiş kılavuzu için [Bileşenler → Ref'ler (React 19)](./components.md#refs-react-19) ve [Bileşenler → MUI v9 slot prop'ları](./components.md#mui-v9-slot-props) bölümlerine bakın.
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

İhtiyacınıza uygun seviyeyi seçin:

- [**Bloklar**](./blocks.md) — bir `<DashboardBlock>` kopyalayın, slot'ları doldurun ve ekranı yayına alın.
- [**Yerleşimler**](./layouts.md) — yönlendirmeyi (routing) kendiniz yönetin; uygulama kabuğu için `<DashboardLayout>` kullanın.
- [**Bileşenler**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` bileşenlerini birleştirerek oluşturun.
- [**Tema**](./theme.md) — renk paleti, tipografi, gölgeler, yoğunluk, koyu mod.
- [**Formlar**](./forms.md) — `<Field>` + `SchemaProvider` ile şema farkında formlar.
- [**Hook kataloğu**](./hooks-catalog.md) — 55 React hook'unun tamamı.
- [**Haritalar**](./maps.md) — kendi sunucunuzda barındırılan MapLibre haritası, işaretçiler, nokta seçici ve kapsama katmanı.

## Alt yol (subpath) dışa aktarımları {#subpath-exports}

Genel alt yollar, eşleşen JavaScript ve TypeScript bildirimleriyle birlikte açıkça tanımlanmış paket dışa aktarımlarıdır. Örneğin `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` ve `./components/map` kullanılabilir durumdadır. Tek başına bir kaynak dizini genel bir içe aktarma yolu oluşturmaz; joker (wildcard) bileşen dışa aktarımı yoktur.

Kökten veya `./components` üzerinden yapılan adlandırılmış içe aktarımlar (named imports), kullanılmayan bileşen modüllerini dışarıda bırakır. `Card` içe aktarıldığında düzenleyici, harita veya grafik motorları pakete dahil edilmez. Bir rotanın tembel yükleme (lazy-loading) sınırını daha net belirlemek istediğinizde genel bir alt yol seçin. Düzenleyiciler, haritalar, araştırma belgeleri ve emoji seçiciler yalnızca kullanıldıkları rotalarla birlikte yüklenmelidir.

CSS gerektiren bileşenler için belgelenmiş `styles.css` girişlerini açıkça içe aktarın; bu stiller yan etkili (side-effectful) kalır ve üretim optimizasyonundan etkilenmeden korunurken, yayınlanan `.d.ts` bildirimleri dahili yan etkili CSS içe aktarımlarını temizler ve Zustand'ın Immer store tür genişletmesini korur. Takvim yerel ayar (locale) kaydı kendi bileşeniyle birlikte kalır. CI, tüketicileri gerçek paket arşivinden derler ve hem kullanılmayan bağımlılıkların kaldırılmasını hem de takvim, harita ve stil sayfası bağımlılıklarının korunmasını doğrular. Çalışma alanı derlemesinden sonra `pnpm check:packages` komutunu çalıştırın (veya derlenmiş giriş noktalarını, statik içe aktarımları ve bayt bütçelerini doğrudan incelemek için `pnpm -F @omnitron-dev/prism run test:dist` komutunu çalıştırın). Nihai uygulama parçalarını (chunks) ayrıca ölçün: boyut; seçilen bileşenlere, eş bağımlılıklara (peers) ve rota sınırlarına bağlıdır.


| Alt yol | Dışa aktardıkları |
| ------- | ----------------- |
| `@omnitron-dev/prism` | Genel API genelinde adlandırılmış içe aktarımlar; kullanılmayan modüller dışarıda bırakılır |
| `@omnitron-dev/prism/ui` | Seçilmiş MUI v9 temel bileşenleri (odak sıfırlayan `Select` ve `TextField` sarmalayıcılarıyla birlikte 118 dışa aktarım), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` ve `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palet, tipografi, gölgeler, ön ayarlar (presets), renk yardımcıları, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Paylaşılan Omnitron marka tema geçersiz kılmaları (`omnitronTheme`), token'lar ve `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` ve 45'ten fazla anlamsal simge |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (`muiLocale` kabul eder), `<ProviderStack>`, sağlayıcı birleştiriciler (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA yardımcıları (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl` paketini dahil etmeden sabit LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` ve `usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Yönlendiriciden (router) bağımsız rota korumaları ve izin yardımcıları (`AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Bileşen kataloğundan adlandırılmış içe aktarımlar (ayrıca `/components/*` altında bileşen başına 38 alt yol — bkz. [Bileşenler kataloğu](./components.md#opt-in-component-imports) — ve `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor` için 5 yan etkili `styles.css` alt yolu) |
| `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre haritası (bağlandığında PMTiles ile tembel yüklenir), işaretçiler, katmanlar (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) ve yer arama |
| `@omnitron-dev/prism/components/editor` | Kendi parçası (chunk) olarak sözdizimi vurgulamalı kod bloklarına sahip `<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | Düz düzenlenebilir kod bloklarına sahip `<Editor>` — lowlight gramerlerini ve dil seçiciyi içermez |
| `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur `<TipTapRenderer>` ve `registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama gramerleri olmadan temizlenmiş (sanitized) Markdown + HTML oluşturucusu `<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | Emoji seçici arama kataloğu olmadan `<Emoji>` glif oluşturucusu |
| `@omnitron-dev/prism/components/emoji-picker` | Yalnızca `<EmojiPicker>` — veri seti sıkıştırılmış yaklaşık 80 kB boyutundadır |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` yalın girişi (`FilterToolbar`, `TextField`/`Select` ve simge profili doğrulaması hariç `< 26 KB`) |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Bağımsız durum etiketi `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Sunucu-tarafsız `createUpdateMonitor` (`"use client"`, React veya MUI içermez) |
| `@omnitron-dev/prism/utils/format-crypto` | Sunucu-tarafsız ondalık ve coin miktarı biçimlendirme yardımcıları (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Şema farkında form yardımcıları (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | 55 React hook'unun tamamı |
| `@omnitron-dev/prism/state` | Zustand tabanlı store fabrikası (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Görme simülasyonu sağlayıcısı ve kontrolleri |
| `@omnitron-dev/prism/netron` | Birleşik Netron RPC, sınırlı okuma türleri (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, kimlik doğrulama korumaları, bağlantı arayüzü (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token aktarımları ve hook'lar |
| `@omnitron-dev/prism/http` | Sunucu-tarafsız HTTP getirici yardımcıları (`createHttpClient`, `http`; ayrıca `HttpClient` türü) |
| `@omnitron-dev/prism/cli` | CLI yardımcıları (`prism` ikili komutu tarafından kullanılır) |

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

`<PrismProvider>` temayı kendisi oluşturur — `createPrismTheme()` çağrısı yapıp ona aktarmazsınız ve temayı iletebileceğiniz bir `theme` prop'u yoktur. Ayarlar store'unu okur (kalıcıdır, bu nedenle kullanıcının kendi seçimleri sayfa yenilemelerinde korunur), ayarlanmamış değerler için `defaultSettings` değerlerine geri döner, `mode: 'system'` ayarını işletim sistemi tercihine göre çözümler ve sonucu kullanarak `createPrismTheme()` çağrısını yapar. Omnitron konsolu `mode`, `preset` ve `direction` değerlerini bu ayarlar arayüzü üzerinden sağlar.

`defaultSettings`; `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` ve `navLayout` özelliklerini kabul eder. MUI düzeyindeki özelleştirmeler için oluşturulan temayla birleştirilen `themeOverrides` kullanılır; `config` ise tema dışı yapılandırmayı taşır. `createPrismTheme()`, sağlayıcı dışında bir tema oluşturmak için (bağımsız bir MUI ağacı, bir snapshot testi) dışa aktarılmıştır; sağlayıcıya geri beslemek için değildir.

Temanın ötesinde sağlayıcı; Emotion'ın `CacheProvider`, MUI'ın `ThemeProvider`, `PrismContext`, dayjs `LocalizationProvider` (`dateAdapterLocale`, `dateLocaleText`), görme filtresi genel stilleri ve `CssBaseline` bileşenlerini kurar. `<SnackbarProvider>` veya `<PrismIconProvider>` bileşenlerini **bağlamaz** — `useSnackbar()` çağrısı yaparken `<SnackbarProvider>`'ı, anlamsal simge ailesini geçersiz kılarken ise `<PrismIconProvider>`'ı açıkça bağlayın.

Daha kapsamlı uygulamalarda, birden fazla sağlayıcıyı temiz bir şekilde katmanlamak için `@omnitron-dev/prism/core` içinden `<ProviderStack>` (veya `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`) kullanın:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## Durum yönetimi — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism, Zustand tabanlı store fabrikaları sunar (Immer + DevTools + isteğe bağlı localStorage kalıcılığı dahili olarak gelir). Genel durumlar için `createPrismStore`, sürüm farkında geçiş (migration) destekli kalıcı durumlar için `createPersistedStore` kullanın:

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

Geçişlere sahip kalıcı tercihler için `persist` seçenekleri üzerinden `version` ile birlikte bir `migrate` geri çağırımı (callback) iletin:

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

`version` değerini artırdığınızda, eski sürümlerden kalan kalıcı durum benimsenmeden önce `migrate` içinden geçirilir. (Ayrıca `@omnitron-dev/prism/state` içindeki sürümlü ayar yardımcılarına da bakın.)

## Erişilebilirlik {#accessibility}

`@omnitron-dev/prism/accessibility`; `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` ve `getVisionModeStyles` aracılığıyla görme simülasyonunu dışa aktarır. Gerçek API yüzeyi ve uygulama düzeyinde bir doğrulama iş akışı için [Erişilebilirlik](./accessibility.md) sayfasına bakın.

## Netron entegrasyonu — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron üzerinden bir Titan arka ucuyla iletişim kuran uygulamalar için önceden yapılandırılmış kimlik doğrulama ve kullanıcı arayüzü bağlamaları:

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

`@omnitron-dev/prism/netron` giriş noktası ayrıca bağlantı durumu ve yetkilendirme kullanıcı arayüzü bileşenlerini (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), istemci token taşıyıcılarını (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), kimlik doğrulama hata ara katman yazılımlarını (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`) ve `useNetron*` React hook'larını (`useNetronQuery`, `SensitiveQueryOptions` ile `useNetronSensitiveQuery`, `useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`, `useNetronService`, `createNetronServiceHook` — `useQueries`, `LocalTokenStorage` ve `MemoryTokenStorage` öğelerini doğrudan `@omnitron-dev/netron-react` veya `@omnitron-dev/netron-browser` paketlerinden içe aktarın) yeniden dışa aktarır. Tüm hook referansı için [netron/react](../netron/react.md) sayfasına bakın.

## CLI — `prism` ikili dosyası {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI, mevcut bileşen üstverileri için `templates/` (paketle birlikte dağıtılır) dizinindeki şablonları ve `registry.json` dosyasındaki şemayı kullanır.

## En iyi uygulamalar {#best-practices}

- **En küçük katmanı seçin.** Bir [`<DashboardBlock>`](./blocks.md) kullanmak, bunu 12 bileşenden oluşturmaktan daha hızlıdır; ancak sizi kendi prop API'si ile sınırlar. Esnekliğe ihtiyaç duyduğunuzda [`<DashboardLayout>`](./layouts.md) + bileşenler katmanına inin.
- **Uygulama başına tek `<PrismProvider>`.** Birden fazla sağlayıcı, çakışan tema bağlamları ve yinelenen `CssBaseline` kuralları oluşturur.
- **Tanımlı giriş noktalarını kullanın.** [API dizinine](../../reference/api-index.mdx) başvurun; bileşen başına rastgele yollar yayınlanmamaktadır.
- **Şema güdümlü formlar kullanın.** [`<Field>` + `SchemaProvider`](./forms.md), alan başına sıfır basmakalıp kod ile tutarlı bir kullanıcı deneyimi üretir.
- **Form hatalarını `<FormAlert>` ile satır içi gösterin**; bildirim balonlarını (`<Snackbar>`) geçici arka plan olayları için ayırın.
- **Kalıcı herhangi bir durum için ham Zustand yerine `createPrismStore` / `createPersistedStore` kullanın** — sürümlü ayar yardımcıları geçişleri (migration) yönetir.

### İleri düzey kılavuzlar {#further-guides}

- [Durum ve kalıcılık](./state.md) — store'lar, hydration ve geçişler.
- [HTTP istemcisi](./http.md) — REST istekleri, iptal ve araya giriciler (interceptor).
- [Bileşen CLI'ı](./cli.md) — yerel bileşen kaynağını kopyalayın ve bakımını yapın.
- [API dizini](../../reference/api-index.mdx) — tanımlı tüm genel dışa aktarımlar.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — prop'ları ve örnekleriyle 50'den fazla bileşen
- [Bloklar](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Düzenler](./layouts.md) — üç uygulama kabuğu
- [Tema](./theme.md) — palet, tipografi, koyu mod
- [Formlar](./forms.md) — şema farkındalıklı form kalıpları
- [Hook kataloğu](./hooks-catalog.md) — React hook'ları
- [netron-browser](../netron/browser.md) — RPC istemcisi
- [netron-react](../netron/react.md) — RPC için React hook'ları
- [Ön yüz genel bakışı](../overview.md) — üç paketli yapı
