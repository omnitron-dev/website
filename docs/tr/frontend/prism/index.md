---
sidebar_position: 1
id: "tr/frontend/prism/index"
slug: "/tr/docs/frontend/prism"
title: "Genel Bakış"
description: "Üretim ortamı React önyüzleri için tasarım sistemi — MUI v9 + Prism."
locale: "tr"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> tasarım sistemidir. **MUI v9** + **React 19**
üzerine inşa edilmiş, **react-hook-form + zod** ile entegre edilmiş ve **Vite /
Next / Remix** ile kutudan çıktığı gibi kullanıma hazır, üretim ortamı React
önyüzleri oluşturmaya yönelik önceden birleştirilmiş, tema duyarlı bileşenler ve
eksiksiz kullanıcı arayüzü blokları sunar.

```bash
pnpm add @omnitron-dev/prism
```

React Server Components için sağlayıcıları (provider) ve etkileşimli Prism
bileşenlerini istemci sınırına (client boundary) yerleştirin. Yayınlanan UI giriş
noktaları `"use client"` bildirir. `"use client"` içermeyen (ve React ya da MUI
çalışma zamanı bağımlılığı olmayan) sunucu-nötr giriş noktaları arasında
`@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` ve
`@omnitron-dev/prism/utils/format-crypto` yer alır.

:::tip{title="React 19 + MUI v9 deyimleri"}
Prism, her iki üst projenin en güncel kalıplarını kullanır:

- **`forwardRef` yok** — React 19, `ref` değerini doğrudan prop'lar
  üzerinden yönlendirir; bu nedenle her bileşen `ref`'i normal bir prop olarak
  alır.
- **`slotProps` API'si** — eski `InputProps={...}` / `MenuProps={...}` /
  `TabIndicatorProps={...}` / `BackdropProps={...}` /
  `componentsProps={...}` ailelerinin yerini alan v9 çözümü.
- **`size={{ xs, sm, md }}` ile birleştirilmiş `<Grid>`** — v1'deki
  `<Grid item xs={...}>` kısaltması kaldırılmıştır.
- **Gruplanmış kontroller için konum sınıfları** —
  `ToggleButtonGroup` ve `ButtonGroup` alt öğeleri `firstButton` /
  `middleButton` / `lastButton` ile işaretler; tema geçersiz kılmaları (theme
  overrides) kullanımdan kaldırılan `:not(:first-of-type)` kardeş seçicisi
  yerine bu sınıfları hedefler.

Tüketici tarafındaki geçiş kopya kağıdı için
[Bileşenler → Ref'ler (React 19)](./components.md#refs-react-19) ve
[Bileşenler → MUI v9 slot prop'ları](./components.md#mui-v9-slot-props)
bölümlerine bakın.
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

- [**Bloklar**](./blocks.md) — bir `<DashboardBlock>` kopyalayın, slot'ları
  doldurun ve ekranı yayına alın.
- [**Yerleşimler**](./layouts.md) — yönlendirmeyi (routing) kendiniz yönetin;
  kabuk (shell) için `<DashboardLayout>` kullanın.
- [**Bileşenler**](./components.md) — `<Card>` / `<Table>` / `<Drawer>` ile
  bir araya getirin.
- [**Tema**](./theme.md) — palet, tipografi, gölgeler, yoğunluk, koyu mod.
- [**Formlar**](./forms.md) — `<Field>` + `SchemaProvider` ile şema duyarlı
  formlar.
- [**Hook kataloğu**](./hooks-catalog.md) — 55 React hook'unun tamamı.
- [**Haritalar**](./maps.md) — kendi barındırdığınız (self-hosted) MapLibre
  haritası, işaretçiler, nokta seçici ve kapsama katmanı.

## Alt yol dışa aktarımları {#subpath-exports}

Herkese açık alt yollar (public subpaths), eşleşen JavaScript ve TypeScript
bildirimlerine sahip açık paket dışa aktarımlarıdır. Örneğin `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` ve
`./components/map` kullanılabilir durumdadır. Bir kaynak dizin tek başına herkese
açık bir içe aktarma yolu oluşturmaz; joker karakterli (wildcard) bileşen dışa
aktarımı yoktur.

Kökten veya `./components` üzerinden yapılan adlandırılmış içe aktarımlar
(named imports), kullanılmayan bileşen modüllerini eler. `Card` içe aktarmak
düzenleyici, harita veya grafik motorlarını pakette tutmaz. Bir rotanın geç
yükleme (lazy-loading) sınırını daha net hale getirdiğinde herkese açık bir alt
yol seçin. Düzenleyiciler, haritalar, araştırma belgeleri ve emoji seçiciler,
onları kullanan rotalarla birlikte yüklenmelidir.

CSS gerektiren bileşenler için belgelenmiş `styles.css` girişlerini açıkça
içe aktarın; bu stiller yan etkili (side-effectful) kalır ve üretim
optimizasyonundan sağ çıkar, yayınlanan `.d.ts` bildirimleri ise dahili yan
etkili CSS içe aktarımlarını temizler ve Zustand'ın Immer store tür
genişletmesini (type augmentation) korur. Takvim yerel ayar (locale) kaydı kendi
bileşeniyle birlikte kalır. CI, tüketicileri gerçek paket arşivinden derler ve
hem kullanılmayan bağımlılıkların çıkarılmasını hem de takvim, harita ve stil
sayfası bağımlılıklarının korunmasını doğrular. Çalışma alanı derlemesinden
sonra `pnpm check:packages` komutunu çalıştırın (veya derlenmiş giriş
noktalarını, statik içe aktarımları ve bayt bütçelerini doğrudan incelemek için
`pnpm -F @omnitron-dev/prism run test:dist` çalıştırın). Nihai uygulama
parçalarını (chunks) ayrıca ölçün: boyut, seçilen bileşenlere, eş bağımlılıklara
(peers) ve rota sınırlarına bağlıdır.

| Alt yol | Dışa aktardıkları |
| ------- | ----------------- |
| `@omnitron-dev/prism` | Herkese açık API genelinde adlandırılmış içe aktarımlar; kullanılmayan modüller elenir |
| `@omnitron-dev/prism/ui` | Seçilmiş MUI v9 temel öğeleri (118 dışa aktarım), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` ve `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palet, tipografi, gölgeler, ön ayarlar (presets), renk yardımcı programları, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Paylaşılan Omnitron marka tema geçersiz kılmaları (`omnitronTheme`), token'lar ve `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` ve 45'ten fazla anlamsal simge |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (`muiLocale` kabul eder), `<ProviderStack>`, sağlayıcı birleştiricileri (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA yardımcıları (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl` paketlenmeden sabit LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` ve `usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Bileşen kataloğundan adlandırılmış içe aktarımlar (artı `/components/*` altında 38 bileşen bazlı alt yol — bkz. [Bileşen kataloğu](./components.md#opt-in-component-imports) — ve `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor` için 5 yan etkili `styles.css` alt yolu) |
| `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre haritası (bağlama anında PMTiles ile geç yüklenir), işaretçiler, katmanlar (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) ve yer arama |
| `@omnitron-dev/prism/components/editor` | Kendi parçası (chunk) olarak sözdizimi vurgulu kod bloklarına sahip `<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | Düz düzenlenebilir kod bloklarına sahip `<Editor>` — lowlight dilbilgilerini ve dil seçiciyi hariç tutar |
| `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur `<TipTapRenderer>` ve `registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama dilbilgileri olmadan sanitize edilmiş Markdown + HTML oluşturucu `<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | Emoji seçici arama kataloğu olmadan `<Emoji>` glif oluşturucusu |
| `@omnitron-dev/prism/components/emoji-picker` | Yalnızca `<EmojiPicker>` — veri kümesi ~80 kB gz boyutundadır |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | Tam filtre araç çubuğu veya simge varili (barrel) olmadan `<AdminDataTable>` |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Bağımsız durum etiketi `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Sunucu-nötr `createUpdateMonitor` (`"use client"` yok, React veya MUI yok) |
| `@omnitron-dev/prism/utils/format-crypto` | Sunucu-nötr ondalık ve coin tutarı biçimlendirme yardımcı programları (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Şema duyarlı form yardımcıları (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | 55 React hook'unun tamamı |
| `@omnitron-dev/prism/state` | Zustand tabanlı store fabrikası (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Görme simülasyonu sağlayıcısı ve kontrolleri |
| `@omnitron-dev/prism/netron` | Birleşik Netron RPC, sınırlı okuma türleri (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, kimlik doğrulama korumaları, bağlantı arayüzü (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token aktarım katmanları ve hook'lar |
| `@omnitron-dev/prism/http` | Sunucu-nötr HTTP getirme yardımcıları (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI yardımcıları (`prism` ikili dosyası tarafından kullanılır) |

Tree-shaking her alt yolda çalışır — paketleyicinizin (bundler) ihtiyaç
duyduğu en küçük kapsamı içe aktarın.

## Asgari bağlantı {#minimum-wiring}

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

`<PrismProvider>` temayı kendisi oluşturur — `createPrismTheme()` çağrısı
yapıp dışarıdan vermezsiniz ve bunu iletebileceğiniz bir `theme` prop'u yoktur.
Ayarlar deposunu (settings store) okur (kalıcıdır, böylece kullanıcının kendi
seçimleri sayfa yenilemesinden sonra da korunur), ayarlanmamış değerler için
`defaultSettings`'e geri döner, `mode: 'system'` değerini işletim sistemi
tercihine göre çözer ve elde edilen sonuçla `createPrismTheme()` çağrısı yapar.
Omnitron konsolu bu ayarlar arayüzü üzerinden `mode`, `preset` ve `direction`
değerlerini sağlar.

`defaultSettings`, `mode`, `preset`, `direction`, `primaryColor`, `contrast`,
`fontSize`, `fontFamily` ve `navLayout` alanlarını kabul eder. MUI düzeyinde
kaçış yolları için oluşturulan temayla birleştirilen `themeOverrides`
kullanılır; `config` ise tema dışı yapılandırmayı taşır. `createPrismTheme()`,
sağlayıcıya geri beslemek için değil, sağlayıcı dışında bir tema oluşturmak
için (bağımsız bir MUI ağacı, bir anlık görüntü testi) dışa aktarılır.

Temanın ötesinde sağlayıcı; Emotion'ın `CacheProvider`'ını, MUI'nin
`ThemeProvider`'ını, `PrismContext`'i, dayjs `LocalizationProvider`'ını
(`dateAdapterLocale`, `dateLocaleText`), görme filtresi genel stillerini ve
`CssBaseline`'ı kurar. `<SnackbarProvider>` veya `<PrismIconProvider>`
bileşenlerini **bağlamaz** — `useSnackbar()` çağırırken `<SnackbarProvider>`'ı,
anlamsal simge ailesini geçersiz kılarken ise `<PrismIconProvider>`'ı açıkça
bağlayın.

Daha gelişmiş uygulamalar için, birden fazla sağlayıcıyı temiz bir şekilde
katmanlamak üzere `<ProviderStack>` (veya `@omnitron-dev/prism/core` içinden
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps`) kullanın:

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

Prism, Zustand tabanlı store fabrikalarıyla (Immer + DevTools + isteğe bağlı
yerleşik localStorage kalıcılığı) birlikte gelir. Genel durum için
`createPrismStore`, sürüm duyarlı geçişe (migration) sahip kalıcı durum için
`createPersistedStore` kullanın:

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

Geçişlere sahip kalıcı tercihler için, persist seçenekleri üzerinden bir
`version` ile birlikte bir `migrate` geri çağırımı (callback) iletin:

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

`version` değerini artırdığınızda, eski sürümlerden kalan kalıcı durum
benimsenmeden önce `migrate` içinden geçirilir. (Ayrıca
`@omnitron-dev/prism/state` içindeki sürümlendirilmiş ayar yardımcılarına da
bakın.)

## Erişilebilirlik {#accessibility}

`@omnitron-dev/prism/accessibility`, `VisionModeProvider`, `useVisionMode`,
`VISION_MODE_OPTIONS` ve `getVisionModeStyles` üzerinden görme simülasyonunu
dışa aktarır. Gerçek API yüzeyi ve uygulama düzeyinde doğrulama iş akışı için
[Erişilebilirlik](./accessibility.md) bölümüne bakın.

## Netron entegrasyonu — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron üzerinden bir Titan arka ucuyla iletişim kuran uygulamalar için önceden
bağlanmış kimlik doğrulama ve arayüz bağlamaları:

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

`@omnitron-dev/prism/netron` giriş noktası ayrıca bağlantı durumu ve
yetkilendirme arayüz bileşenlerini (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), istemci token aktarımlarını (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), kimlik doğrulama hata ara katmanlarını (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (`SensitiveQueryOptions` ile)
ve tüm `@omnitron-dev/netron-react` hook'larını yeniden dışa aktarır — tam hook
referansı için bkz. [netron/react](../netron/react.md).

## CLI — `prism` ikili dosyası {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI, paketle birlikte dağıtılan `templates/` dizinindeki şablonları ve
kullanılabilir bileşen üst verileri için `registry.json` içindeki şemayı
kullanır.

## En iyi uygulamalar {#best-practices}

- **En küçük katmanı seçin.** Bir [`<DashboardBlock>`](./blocks.md),
  12 bileşenden oluşturmaktan daha hızlıdır ancak sizi kendi prop
  API'siyle sınırlar. Esnekliğe ihtiyaç duyduğunuzda
  [`<DashboardLayout>`](./layouts.md) + bileşenler katmanına inin.
- **Uygulama başına tek `<PrismProvider>`.** Birden fazla sağlayıcı,
  çakışan tema bağlamları oluşturur ve `CssBaseline` kurallarını yineler.
- **Bildirilen giriş noktalarını kullanın.** [API dizinine](../../reference/api-index.mdx)
  başvurun; bileşen bazında rastgele yollar yayımlanmaz.
- **Şema odaklı formlar kullanın.** [`<Field>` +
  `SchemaProvider`](./forms.md), alan başına sıfır basmakalıp kodla
  tutarlı bir kullanıcı deneyimi üretir.
- **Form hatalarını satır içi olarak `<FormAlert>` ile gösterin**;
  toast bildirimlerini (`<Snackbar>`) geçici arka plan olayları için
  ayırın.
- **Kalıcı olan her durum için ham Zustand yerine `createPrismStore` /
  `createPersistedStore` kullanın** — sürümlü ayar yardımcıları geçişleri
  (migration) yönetir.

### İleri düzey kılavuzlar {#further-guides}

- [Durum yönetimi ve kalıcılık](./state.md) — store'lar, hidrasyon ve geçişler.
- [HTTP istemcisi](./http.md) — REST istekleri, iptal ve yakalayıcılar (interceptor).
- [Bileşen CLI](./cli.md) — yerel bileşen kaynak kodunu kopyalama ve sürdürme.
- [API dizini](../../reference/api-index.mdx) — bildirilen tüm genel dışa aktarımlar.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — prop'lar ve örneklerle 50'den fazla
  bileşen
- [Bloklar](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Yerleşimler](./layouts.md) — üç uygulama kabuğu
- [Tema](./theme.md) — palet, tipografi, karanlık mod
- [Formlar](./forms.md) — şema farkındalıklı form desenleri
- [Hook kataloğu](./hooks-catalog.md) — React hook'ları
- [netron-browser](../netron/browser.md) — RPC istemcisi
- [netron-react](../netron/react.md) — RPC için React hook'ları
- [Ön yüz genel bakışı](../overview.md) — üç paketli genel görünüm
