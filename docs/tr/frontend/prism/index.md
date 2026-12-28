---
sidebar_position: 1
id: "tr/frontend/prism/index"
slug: "/tr/docs/frontend/prism"
title: "Genel Bakış"
description: "Üretim ortamı React ön yüzleri için tasarım sistemi — MUI v9 + Prism."
locale: "tr"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> tasarım sistemidir. Üretim ortamı React ön yüzleri oluşturmak için önceden birleştirilmiş, tema duyarlı bileşenler ve eksiksiz kullanıcı arayüzü blokları sunar — **MUI v9** + **React 19** üzerine inşa edilmiş, **react-hook-form + zod** ile entegre edilmiş ve kutudan çıktığı haliyle **Vite / Next / Remix** için hazırdır.

```bash
pnpm add @omnitron-dev/prism
```

React Server Components için sağlayıcıları ve etkileşimli Prism bileşenlerini
istemci sınırına yerleştirin. Yayınlanan kullanıcı arayüzü giriş noktaları
`"use client"` direktifini tanımlar. Sunucu taraflı HTTP çağrıları için
`@omnitron-dev/prism/http` modülünü doğrudan içe aktarın.

:::tip{title="React 19 + MUI v9 kalıpları"}
Prism, her iki temel projenin de en güncel kalıplarını kullanır:

- **`forwardRef` yok** — React 19, `ref` değerini doğrudan prop'lar
  üzerinden iletir; dolayısıyla her bileşen `ref`'i normal bir prop olarak alır.
- **`slotProps` API'si** — eski `InputProps={...}` / `MenuProps={...}` /
  `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`
  ailelerinin v9'daki karşılığıdır.
- **`size={{ xs, sm, md }}` ile birleştirilmiş `<Grid>`** — v1'deki
  `<Grid item xs={...}>` kısayolu kaldırılmıştır.
- **Gruplanmış denetimler için konum sınıfları** —
  `ToggleButtonGroup` ve `ButtonGroup`, alt öğelerini
  `firstButton` / `middleButton` / `lastButton` sınıflarıyla işaretler; tema
  geçersiz kılmaları, kullanımdan kaldırılan `:not(:first-of-type)` kardeş
  seçicisi yerine bu sınıfları hedefler.

Tüketici tarafı geçiş özet rehberi için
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

- [**Bloklar**](./blocks.md) — bir `<DashboardBlock>` kopyalayın,
  slot'ları doldurun, ekranı yayına alın.
- [**Düzenler**](./layouts.md) — yönlendirmeyi kendiniz yönetin; kabuk için
  `<DashboardLayout>` kullanın.
- [**Bileşenler**](./components.md) — `<Card>` / `<Table>` /
  `<Drawer>` kullanarak bir araya getirin.
- [**Tema**](./theme.md) — renk paleti, tipografi, gölgeler,
  yoğunluk, karanlık mod.
- [**Formlar**](./forms.md) — `<Field>` + `SchemaProvider` ile
  şema duyarlı formlar.
- [**Hook kataloğu**](./hooks-catalog.md) — 55 React hook'unun tamamı.
- [**Haritalar**](./maps.md) — kendi sunucunuzda barındırılan MapLibre haritası,
  işaretçiler, nokta seçici ve kapsama katmanı.

## Alt yol dışa aktarımları {#subpath-exports}

Genel alt yollar, eşleşen JavaScript ve TypeScript bildirimleriyle birlikte açık
paket dışa aktarımlarıdır. Örneğin `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` ve `./components/map` kullanılabilir
durumdadır. Bir kaynak dizini tek başına herkese açık bir içe aktarma yolu
oluşturmaz; joker karakterli bileşen dışa aktarımı yoktur.

Kök dizinden veya `./components` alt yolundan yapılan adlandırılmış içe aktarmalar,
kullanılmayan bileşen modüllerini dışarıda bırakır. `Card` içe aktarmak;
düzenleyiciyi, haritaları veya grafik motorlarını pakette tutmaz. Bir rotanın
tembel yükleme sınırını daha net hale getirdiği durumlarda herkese açık bir
alt yol seçin. Düzenleyiciler, haritalar, araştırma belgeleri ve emoji seçiciler
onları kullanan rotalarla birlikte yüklenmelidir.

CSS gerektiren bileşenler için belgelenmiş `styles.css` girişlerini açıkça içe
aktarın; bu stiller yan etkili olarak kalır ve üretim ortamı optimizasyonundan
sağ çıkar. Takvim yerel ayar kaydı kendi bileşeniyle birlikte kalır. CI,
tüketicileri gerçek paket arşivinden derler ve hem kullanılmayan bağımlılıkların
kaldırılmasını hem de takvim, harita ve stil sayfası bağımlılıklarının
korunmasını doğrular. Bu kontrolü tekrarlamak için çalışma alanı derlemesinden
sonra `pnpm check:packages` komutunu çalıştırın. Nihai uygulama parçalarını
ayrıca ölçün: boyut; seçilen bileşenlere, eş bağımlılıklara ve rota
sınırlarına bağlıdır.


| Alt yol | Dışa aktardıkları |
| ------- | ------------------ |
| `@omnitron-dev/prism` | Genel API genelinde adlandırılmış içe aktarmalar; kullanılmayan modüller dışarıda bırakılır |
| `@omnitron-dev/prism/ui` | Özenle seçilmiş MUI v9 temel bileşenleri, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` ve `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palet, tipografi, gölgeler, hazır ayarlar, renk yardımcıları |
| `@omnitron-dev/prism/identity` | Paylaşılan Omnitron marka tema geçersiz kılmaları (`omnitronTheme`), token'lar ve `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` ve 45+ anlamsal simge |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, sağlayıcı birleştiricileri (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA yardımcıları (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Bileşen kataloğundan adlandırılmış içe aktarmalar (artı `/components/*` altında bileşen başına 30 alt yol — bkz. [Bileşenler kataloğu](./components.md#opt-in-component-imports) — ve `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor` için yan etkili `styles.css` alt yolları) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre haritası, işaretçiler, katmanlar (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) ve yer arama |
| `@omnitron-dev/prism/components/editor` | Kendi parçası olarak yalnızca `<Editor>` |
| `@omnitron-dev/prism/components/emoji-picker` | Yalnızca `<EmojiPicker>` — veri kümesi ~80 kB gz boyutundadır |
| `@omnitron-dev/prism/forms` | Şema duyarlı form yardımcıları (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | 55 React hook'unun tamamı |
| `@omnitron-dev/prism/state` | Zustand tabanlı store fabrikası (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Görme simülasyonu sağlayıcısı ve denetimleri |
| `@omnitron-dev/prism/netron` | Birleştirilmiş Netron RPC, kimlik doğrulama korumaları, bağlantı arayüzü (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token aktarımları ve hook'lar |
| `@omnitron-dev/prism/http` | HTTP getirici yardımcıları (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI yardımcıları (`prism` ikili dosyası tarafından kullanılır) |

Tree-shaking her alt yolda çalışır — paketleyicinizin ihtiyaç duyduğu
en küçük kapsamı içe aktarın.

## Asgari bağlantı kurulumu {#minimum-wiring}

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

`<PrismProvider>` temayı kendisi oluşturur — `createPrismTheme()` işlevini
çağırıp ona aktarmazsınız ve aktarabileceğiniz bir `theme` prop'u yoktur.
Ayarlar deposunu (kalıcıdır, bu nedenle kullanıcının kendi seçimleri sayfa
yenilemelerinde korunur) okur, ayarlanmamış değerler için `defaultSettings`
değerlerine geri döner, `mode: 'system'` değerini işletim sistemi tercihine göre
çözümler ve sonuçla birlikte `createPrismTheme()` işlevini çağırır. Omnitron
konsolu `mode`, `preset` ve `direction` değerlerini bu ayar arayüzü üzerinden
sağlar.

`defaultSettings`; `mode`, `preset`, `direction`, `primaryColor`, `contrast`,
`fontSize`, `fontFamily` ve `navLayout` alanlarını kabul eder. MUI seviyesindeki
kaçışlar için oluşturulan temayla birleştirilen `themeOverrides` kullanılır;
`config` ise tema dışı yapılandırmayı taşır. `createPrismTheme()`, sağlayıcıya
geri beslemek için değil, sağlayıcının dışında (bağımsız bir MUI ağacı, bir
anlık görüntü testi) tema oluşturmak için dışa aktarılır.

Sağlayıcı, temanın ötesinde Emotion'ın `CacheProvider`, MUI'nin
`ThemeProvider`, `PrismContext`, dayjs `LocalizationProvider`
(`dateAdapterLocale`, `dateLocaleText`), görme filtresi genel stilleri ve
`CssBaseline` bileşenlerini kurar. `<SnackbarProvider>` veya
`<PrismIconProvider>` bileşenlerini **bağlamaz** — `useSnackbar()` çağırırken
`<SnackbarProvider>` bileşenini, anlamsal simge ailesini geçersiz kılarken de
`<PrismIconProvider>` bileşenini açıkça bağlayın.

Daha gelişmiş uygulamalar için, birden fazla sağlayıcıyı temiz bir şekilde
katmanlamak amacıyla `<ProviderStack>` (veya `@omnitron-dev/prism/core` içinden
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

Prism, Zustand tabanlı store fabrikalarıyla birlikte gelir (Immer + DevTools +
isteğe bağlı localStorage kalıcılığı yerleşik olarak sunulur). Genel durum
için `createPrismStore`, sürüm duyarlı geçişe sahip kalıcı durum için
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
`version` ile birlikte bir `migrate` geri çağrısı geçirin:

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

`version` değerini yükselttiğinizde, eski sürümlerdeki kalıcı durum
benimsenmeden önce `migrate` içinden geçirilir. (`@omnitron-dev/prism/state`
içindeki sürümlendirilmiş ayar yardımcılarına da bakın.)

## Erişilebilirlik {#accessibility}

`@omnitron-dev/prism/accessibility`; `VisionModeProvider`, `useVisionMode`,
`VISION_MODE_OPTIONS` ve `getVisionModeStyles` aracılığıyla görme simülasyonunu
dışa aktarır. Gerçek yüzey ve uygulama seviyesinde bir doğrulama iş akışı için
[Erişilebilirlik](./accessibility.md) bölümüne bakın.

## Netron entegrasyonu — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron üzerinden bir Titan arka ucuyla konuşan uygulamalar için önceden
bağlanmış kimlik doğrulama + kullanıcı arayüzü bağlantıları:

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

`@omnitron-dev/prism/netron` giriş noktası ayrıca bağlantı durumu ve yetkilendirme
kullanıcı arayüzü bileşenlerini (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), istemci token aktarımlarını
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
kimlik doğrulama hata ara katmanlarını (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) ve tüm `@omnitron-dev/netron-react` hook'larını yeniden
dışa aktarır — tam hook referansı için [netron/react](../netron/react.md)
belgesine bakın.

## CLI — `prism` ikili dosyası {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI, kullanılabilir bileşen meta verileri için `templates/` (paketle birlikte
gelir) dizinindeki şablonları ve `registry.json` içindeki şemayı kullanır.

## En iyi uygulamalar {#best-practices}

- **En küçük katmanı seçin.** Bir [`<DashboardBlock>`](./blocks.md) kullanmak,
  onu 12 bileşenden oluşturmaktan daha hızlıdır; ancak sizi kendi prop API'si
  ile sınırlar. Esnekliğe ihtiyaç duyduğunuzda
  [`<DashboardLayout>`](./layouts.md) + bileşenler düzeyine inin.
- **Uygulama başına tek `<PrismProvider>`.** Birden fazla sağlayıcı, çakışan
  tema bağlamları ve yinelenen `CssBaseline` kuralları oluşturur.
- **Bildirilmiş giriş noktalarını kullanın.**
  [API dizinine](../../reference/api-index.mdx) başvurun; bileşen başına
  rastgele yollar yayınlanmamıştır.
- **Şema odaklı formlar kullanın.**
  [`<Field>` + `SchemaProvider`](./forms.md), alan başına sıfır basmakalıp
  kod ile tutarlı bir kullanıcı deneyimi üretir.
- **Form hatalarını `<FormAlert>` ile satır içi gösterin**; bildirim
  baloncuklarını (`<Snackbar>`) geçici arka plan olayları için ayırın.
- **Kalıcı olan her durum için ham Zustand yerine `createPrismStore` /
  `createPersistedStore` kullanın** — sürümlendirilmiş ayar yardımcıları
  geçişleri yönetir.

### İleri düzey rehberler {#further-guides}

- [Durum ve kalıcılık](./state.md) — store'lar, hidratasyon ve geçişler.
- [HTTP istemcisi](./http.md) — REST istekleri, iptal ve araya giriciler.
- [Bileşen CLI](./cli.md) — yerel bileşen kaynağını kopyalayın ve sürdürün.
- [API dizini](../../reference/api-index.mdx) — bildirilmiş her herkese açık dışa aktarım.

## Ayrıca bakınız {#see-also}

- [Bileşenler kataloğu](./components.md) — prop'lar + örneklerle 50+ bileşen
- [Bloklar](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Düzenler](./layouts.md) — üç uygulama kabuğu
- [Tema](./theme.md) — renk paleti, tipografi, karanlık mod
- [Formlar](./forms.md) — şema duyarlı form kalıpları
- [Hook kataloğu](./hooks-catalog.md) — React hook'ları
- [netron-browser](../netron/browser.md) — RPC istemcisi
- [netron-react](../netron/react.md) — RPC için React hook'ları
- [Ön yüz genel bakış](../overview.md) — üç paketli yapı
