---
sidebar_position: 1
id: "tr/frontend/prism/index"
slug: "/tr/docs/frontend/prism"
title: "Genel Bakış"
description: "Üretim ortamı React ön yüzleri için tasarım sistemi — MUI v9 + Prism."
locale: "tr"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> tasarım sistemidir. **MUI v9** + **React 19**
üzerine inşa edilmiş, **react-hook-form + zod** ile entegre ve kutudan çıktığı haliyle
**Vite / Next / Remix** için hazır olan; üretim ortamı React ön yüzleri oluşturmaya
yönelik önceden kurgulanmış, temaya duyarlı bileşenler ve eksiksiz kullanıcı arayüzü blokları sunar.

```bash
pnpm add @omnitron-dev/prism
```

React Server Components için sağlayıcıları ve etkileşimli Prism bileşenlerini
istemci sınırına yerleştirin. Yayımlanan kullanıcı arayüzü giriş noktaları
`"use client"` bildirir. `"use client"` içermeyen (ve React veya MUI çalışma zamanı
bağımlılığı bulunmayan) sunucu-bağımsız giriş noktaları arasında `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` ve
`@omnitron-dev/prism/utils/format-crypto` yer alır.

:::tip{title="React 19 + MUI v9 kalıpları"}
Prism, her iki üst projenin de en güncel kalıplarını kullanır:

- **`forwardRef` yok** — React 19, `ref` değerini doğrudan prop'lar
  üzerinden iletir; bu nedenle her bileşen `ref`'i normal bir prop olarak alır.
- **`slotProps` API'si** — eski `InputProps={...}` / `MenuProps={...}` /
  `TabIndicatorProps={...}` / `BackdropProps={...}` /
  `componentsProps={...}` ailelerinin yerini alan v9 yaklaşımı.
- **`size={{ xs, sm, md }}` ile birleştirilmiş `<Grid>`** — v1'deki
  `<Grid item xs={...}>` kısaltması artık yok.
- **Gruplandırılmış kontroller için konum sınıfları** —
  `ToggleButtonGroup` ve `ButtonGroup`, alt bileşenleri `firstButton` /
  `middleButton` / `lastButton` sınıflarıyla işaretler; tema geçersiz
  kılmaları, kullanımdan kaldırılmış `:not(:first-of-type)` kardeş
  seçicisi yerine bu sınıfları hedefler.

Tüketici tarafı geçiş kopya kağıdı için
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

İhtiyacınıza uygun seviyeyi seçin:

- [**Bloklar**](./blocks.md) — bir `<DashboardBlock>` kopyalayın, slot'ları
  doldurun ve ekranı yayına alın.
- [**Yerleşimler**](./layouts.md) — yönlendirmeyi kendiniz yönetin;
  kabuk için `<DashboardLayout>` kullanın.
- [**Bileşenler**](./components.md) — `<Card>` / `<Table>` / `<Drawer>`
  kullanarak arayüzü bir araya getirin.
- [**Tema**](./theme.md) — palet, tipografi, gölgeler, yoğunluk, koyu mod.
- [**Formlar**](./forms.md) — `<Field>` + `SchemaProvider` ile şemaya
  duyarlı formlar.
- [**Hook kataloğu**](./hooks-catalog.md) — tüm 55 React hook'u.
- [**Haritalar**](./maps.md) — kendi sunucunuzda barındırılan MapLibre haritası,
  işaretçiler, nokta seçici ve kapsama katmanı.

## Alt yol dışa aktarımları {#subpath-exports}

Genel alt yollar, eşleşen JavaScript ve TypeScript bildirimleriyle birlikte açık paket
dışa aktarımlarıdır. Örneğin `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` ve `./components/map` kullanılabilir.
Bir kaynak dizini tek başına genel bir içe aktarma yolu oluşturmaz; joker karakterli
bileşen dışa aktarımları yoktur.

Kökten veya `./components` alt yolundan yapılan adlandırılmış içe aktarmalar,
kullanılmayan bileşen modüllerini eler. `Card` içe aktarmak düzenleyiciyi, haritaları
veya grafik motorlarını pakette tutmaz. Bir rotanın tembel yükleme
sınırını daha belirgin hale getirdiğinde genel bir alt yol seçin. Düzenleyiciler,
haritalar, araştırma belgeleri ve emoji seçiciler, onları kullanan rotalarla birlikte
yüklenmelidir.

CSS gerektiren bileşenler için belgelenmiş `styles.css` girişlerini açıkça içe
aktarın; bu stiller yan etkili kalır ve üretim optimizasyonundan
etkilenmezken, yayımlanan `.d.ts` bildirimleri dahili yan etkili CSS içe aktarımlarını
temizler ve Zustand'ın Immer store tür genişletmesini korur. Takvim yerel ayar kaydı
kendi bileşeniyle birlikte kalır. CI, tüketicileri gerçek paket arşivinden derler ve
hem kullanılmayan bağımlılıkların kaldırıldığını hem de takvim, harita ve stil dosyası
bağımlılıklarının korunduğunu doğrular. Çalışma alanı derlemesinden sonra
`pnpm check:packages` komutunu (veya derlenmiş giriş noktalarını, statik içe
aktarımları ve bayt bütçelerini doğrudan incelemek için
`pnpm -F @omnitron-dev/prism run test:dist` komutunu) çalıştırın. Nihai uygulama
yığınlarını ayrıca ölçün: boyut; seçilen bileşenlere, eş bağımlılıklara
ve rota sınırlarına bağlıdır.


| Alt yol | Dışa aktardıkları |
| ------- | ------------------ |
| `@omnitron-dev/prism` | Genel API genelinde adlandırılmış içe aktarmalar; kullanılmayan modüller elenir |
| `@omnitron-dev/prism/ui` | Seçilmiş MUI v9 temel bileşenleri (118 dışa aktarım), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` ve `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palet, tipografi, gölgeler, ön ayarlar, renk yardımcıları, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Paylaşılan Omnitron marka teması geçersiz kılmaları (`omnitronTheme`), token'lar ve `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` ve 45'ten fazla anlamsal simge |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (`muiLocale` kabul eder), `<ProviderStack>`, sağlayıcı birleştiricileri (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA yardımcıları (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `stylis-plugin-rtl` paketini dahil etmeden sabit LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` ve `usePrismContext` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Bağımsız kimlik doğrulama görünümleri (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Bileşen kataloğundan adlandırılmış içe aktarmalar (ayrıca `/components/*` altında bileşen başına 38 alt yol — bkz. [Bileşenler kataloğu](./components.md#opt-in-component-imports) — ve `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor` için 5 yan etkili `styles.css` alt yolu) |
| `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre haritası (bağlama anında PMTiles ile tembel yüklenir), işaretçiler, katmanlar (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) ve yer arama |
| `@omnitron-dev/prism/components/editor` | Kendi yığını olarak sözdizimi vurgulamalı kod bloklarına sahip `<Editor>` |
| `@omnitron-dev/prism/components/editor/plain` | Düz düzenlenebilir kod bloklarına sahip `<Editor>` — lowlight dilbilgilerini ve dil seçiciyi hariç tutar |
| `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur `<TipTapRenderer>` ve `registerTipTapNode` |
| `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama dilbilgileri olmadan temizlenmiş Markdown + HTML oluşturucu `<MarkdownView>` |
| `@omnitron-dev/prism/components/emoji` | Emoji seçici arama kataloğu olmadan `<Emoji>` glif oluşturucu |
| `@omnitron-dev/prism/components/emoji-picker` | Yalnızca `<EmojiPicker>` — veri kümesi sıkıştırılmış (~80 kB gz) boyutundadır |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | Tam filtre araç çubuğu veya simge varil dosyası olmadan `<AdminDataTable>` |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Bağımsız durum etiketi `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Sunucu-bağımsız `createUpdateMonitor` (`"use client"` yok, React veya MUI yok) |
| `@omnitron-dev/prism/utils/format-crypto` | Sunucu-bağımsız ondalık ve coin tutarı biçimlendirme yardımcıları (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Şemaya duyarlı form yardımcıları (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Tüm 55 React hook'u |
| `@omnitron-dev/prism/state` | Zustand tabanlı store fabrikası (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Görme simülasyonu sağlayıcısı ve kontrolleri |
| `@omnitron-dev/prism/netron` | Birleştirilmiş Netron RPC, sınırlı okuma türleri (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, kimlik doğrulama korumaları, bağlantı arayüzü (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token aktarım katmanları ve hook'lar |
| `@omnitron-dev/prism/http` | Sunucu-bağımsız HTTP istemci yardımcıları (`createHttpClient`, `http`; ayrıca `HttpClient` türü) |
| `@omnitron-dev/prism/cli` | CLI yardımcıları (`prism` çalıştırılabilir dosyası tarafından kullanılır) |

Tree-shaking her alt yolda çalışır — paketleyicinizin ihtiyaç duyduğu en küçük
kapsamı içe aktarın.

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

`<PrismProvider>` temayı kendi oluşturur — `createPrismTheme()` çağırıp
ona iletmezsiniz; zaten temayı verebileceğiniz bir `theme` prop'u da yoktur.
Ayarlar store'unu okur (kalıcıdır, bu nedenle kullanıcının kendi seçimleri sayfa
yenilendiğinde korunur), ayarlanmamış değerler için `defaultSettings` değerlerine
döner, `mode: 'system'` seçeneğini işletim sistemi tercihine göre çözümler ve
sonuçla `createPrismTheme()` fonksiyonunu çağırır. Omnitron konsolu bu ayarlar
arayüzü üzerinden `mode`, `preset` ve `direction` değerlerini sağlar.

`defaultSettings`; `mode`, `preset`, `direction`, `primaryColor`, `contrast`,
`fontSize`, `fontFamily` ve `navLayout` alanlarını kabul eder. MUI düzeyinde
özelleştirmeler için oluşturulan temayla birleştirilen `themeOverrides` kullanılır;
`config` ise tema dışı yapılandırmayı taşır. `createPrismTheme()`, sağlayıcı dışına
tema oluşturmak için (bağımsız bir MUI ağacı, bir snapshot testi) dışa aktarılır;
oluşturulan temayı sağlayıcıya geri beslemek için değildir.

Temanın ötesinde, sağlayıcı Emotion'ın `CacheProvider` bileşenini, MUI'nin
`ThemeProvider` bileşenini, `PrismContext` yapısını, dayjs `LocalizationProvider`
sağlayıcısını (`dateAdapterLocale`, `dateLocaleText`), görme filtresi genel stillerini
ve `CssBaseline` bileşenini kurar. `<SnackbarProvider>` veya `<PrismIconProvider>`
bileşenlerini **bağlamaz** — `useSnackbar()` çağırırken `<SnackbarProvider>`'ı,
anlamsal simge ailesini geçersiz kılarken ise `<PrismIconProvider>`'ı açıkça bağlayın.

Daha gelişmiş uygulamalar için birden fazla sağlayıcıyı temiz bir şekilde katmanlamak
amacıyla `<ProviderStack>` (veya `@omnitron-dev/prism/core` içinden `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`)
kullanın:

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

Prism, Zustand tabanlı store fabrikalarıyla (dahili olarak Immer + DevTools + isteğe
bağlı localStorage kalıcılığı ile) birlikte gelir. Genel durum için
`createPrismStore`, sürüm duyarlı geçişe sahip kalıcı durum için ise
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

Geçişlere sahip kalıcı tercihler için persist seçenekleri üzerinden bir `version`
ile birlikte bir `migrate` geri çağrısı geçirin:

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

`version` değerini artırdığınızda, eski sürümlerdeki kalıcı durum benimsenmeden önce
`migrate` işlevinden geçirilir. (Ayrıca `@omnitron-dev/prism/state` içindeki sürümlü
ayar yardımcılarına da bakın.)

## Erişilebilirlik {#accessibility}

`@omnitron-dev/prism/accessibility`; `VisionModeProvider`, `useVisionMode`,
`VISION_MODE_OPTIONS` ve `getVisionModeStyles` aracılığıyla görme simülasyonunu
dışa aktarır. Gerçek API yüzeyi ve uygulama düzeyinde bir doğrulama iş akışı için
[Erişilebilirlik](./accessibility.md) sayfasına bakın.

## Netron entegrasyonu — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron üzerinden bir Titan backend'i ile iletişim kuran uygulamalar için
önceden yapılandırılmış kimlik doğrulama + arayüz bağlayıcıları:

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

Çoklu backend kurulumları için:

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

`@omnitron-dev/prism/netron` giriş noktası ayrıca bağlantı durumu ve yetkilendirme
arayüz bileşenlerini (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), istemci token aktarımlarını (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), kimlik doğrulama hata ara katmanlarını (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) ve `useNetron*` React hook'larını (`useNetronQuery`,
`SensitiveQueryOptions` ile `useNetronSensitiveQuery`,
`useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`,
`useNetronService`, `createNetronServiceHook` — `useQueries`,
`LocalTokenStorage` ve `MemoryTokenStorage` için doğrudan `@omnitron-dev/netron-react`
veya `@omnitron-dev/netron-browser` paketlerinden içe aktarın) yeniden dışa aktarır.
Tüm hook referansı için [netron/react](../netron/react.md) sayfasına bakın.

## CLI — `prism` ikili dosyası {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI, kullanılabilir bileşen meta verileri için `templates/` (paketle birlikte
dağıtılır) içindeki şablonları ve `registry.json` içindeki şemayı kullanır.

## En iyi uygulamalar {#best-practices}

- **En küçük katmanı seçin.** Bir [`<DashboardBlock>`](./blocks.md) kullanmak,
  onu 12 bileşenden oluşturmaktan daha hızlıdır; ancak sizi prop API'si ile
  sınırlar. Esnekliğe ihtiyaç duyduğunuzda [`<DashboardLayout>`](./layouts.md)
  + bileşenler katmanına inin.
- **Uygulama başına tek `<PrismProvider>`.** Birden fazla provider çakışan
  tema bağlamları ve yinelenen `CssBaseline` kuralları oluşturur.
- **Tanımlanmış giriş noktalarını kullanın.** [API dizinine](../../reference/api-index.mdx)
  başvurun; bileşen başına rastgele yollar yayımlanmaz.
- **Şema tabanlı formlar kullanın.** [`<Field>` +
  `SchemaProvider`](./forms.md), alan başına sıfır tekrar koduyla
  tutarlı bir kullanıcı deneyimi üretir.
- **Form hatalarını `<FormAlert>` ile satır içi gösterin**; toast bildirimlerini
  (`<Snackbar>`) geçici arka plan olayları için ayırın.
- **Kalıcı olan her durum için ham Zustand yerine `createPrismStore` / `createPersistedStore` kullanın** —
  sürümlendirilmiş ayar yardımcıları geçişleri yönetir.

### Ek kılavuzlar {#further-guides}

- [Durum ve kalıcılık](./state.md) — store'lar, hydration ve geçişler.
- [HTTP istemcisi](./http.md) — REST istekleri, iptal ve interceptor'lar.
- [Bileşen CLI'ı](./cli.md) — yerel bileşen kaynak kodunu kopyalayın ve yönetin.
- [API dizini](../../reference/api-index.mdx) — tanımlanmış tüm herkese açık dışa aktarımlar.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — prop'lar ve örneklerle 50+ bileşen
- [Bloklar](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Düzenler](./layouts.md) — üç uygulama kabuğu
- [Tema](./theme.md) — palet, tipografi, karanlık mod
- [Formlar](./forms.md) — şema duyarlı form kalıpları
- [Hook kataloğu](./hooks-catalog.md) — React hook'ları
- [netron-browser](../netron/browser.md) — RPC istemcisi
- [netron-react](../netron/react.md) — RPC için React hook'ları
- [Frontend genel bakış](../overview.md) — üç paketli yapı
