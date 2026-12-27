---
sidebar_position: 1
id: "tr/frontend/prism/index"
slug: "/tr/docs/frontend/prism"
title: "Genel Bakış"
description: "Üretim ortamı React ön yüzleri için tasarım sistemi — MUI v9 + Prism."
locale: "tr"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> tasarım sistemidir. **MUI v9** + **React 19**
üzerine inşa edilmiş, **react-hook-form + zod** ile entegre ve **Vite /
Next / Remix** için kutudan çıktığı haliyle hazır olan; üretim ortamı React
ön yüzleri oluşturmaya yönelik önceden kurgulanmış, tema duyarlı bileşenler
ve eksiksiz arayüz blokları sunar.

```bash
pnpm add @omnitron-dev/prism
```

React Server Components için sağlayıcıları ve etkileşimli Prism bileşenlerini
istemci sınırına (client boundary) yerleştirin. Yayınlanan UI giriş noktaları
`"use client"` bildirimini içerir. Sunucu tarafı HTTP çağrıları için
`@omnitron-dev/prism/http` modülünü doğrudan içe aktarın.

:::tip{title="React 19 + MUI v9 deyimleri"}
Prism, her iki temel paketin de en güncel kalıplarını kullanır:

- **`forwardRef` yok** — React 19, `ref` değerini doğrudan prop'lar
  üzerinden yönlendirir; bu nedenle her bileşen `ref`'i normal bir prop
  olarak kabul eder.
- **`slotProps` API'si** — eski `InputProps={...}` / `MenuProps={...}` /
  `TabIndicatorProps={...}` / `BackdropProps={...}` /
  `componentsProps={...}` ailelerinin v9 karşılığıdır.
- **`size={{ xs, sm, md }}` ile birleştirilmiş `<Grid>`** — v1'deki
  `<Grid item xs={...}>` kısaltması kaldırılmıştır.
- **Gruplanmış kontroller için konum sınıfları** —
  `ToggleButtonGroup` ve `ButtonGroup`, alt elemanları
  `firstButton` / `middleButton` / `lastButton` sınıflarıyla işaretler;
  tema geçersiz kılmaları (theme overrides), kullanımdan kaldırılan
  `:not(:first-of-type)` kardeş seçicisi yerine bu sınıfları hedefler.

Tüketici tarafı geçiş kılavuzu için
[Components → Refs (React 19)](./components.md#refs-react-19)
ve [Components → MUI v9 slot props](./components.md#mui-v9-slot-props)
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
  slot'ları doldurun ve ekranı yayına alın.
- [**Yerleşimler**](./layouts.md) — yönlendirmeyi (routing) kendiniz
  yönetin; uygulama kabuğu için `<DashboardLayout>` kullanın.
- [**Bileşenler**](./components.md) — `<Card>` / `<Table>` / `<Drawer>`
  ile kendi yapınızı oluşturun.
- [**Tema**](./theme.md) — palet, tipografi, gölgeler, yoğunluk, koyu mod.
- [**Formlar**](./forms.md) — `<Field>` + `SchemaProvider` ile şema duyarlı
  formlar.
- [**Hook kataloğu**](./hooks-catalog.md) — 48 React hook'unun tamamı.
- [**Haritalar**](./maps.md) — kendi kendine barındırılan (self-hosted)
  MapLibre haritası, işaretçiler, nokta seçici ve kapsama katmanı.

## Alt yol dışa aktarımları {#subpath-exports}

Genel alt yollar (public subpaths), eşleşen JavaScript ve TypeScript
bildirimlerine sahip açık paket dışa aktarımlarıdır. Örneğin
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` ve `./components/map` kullanılabilir durumdadır.
Bir kaynak dizini tek başına genel bir içe aktarma yolu oluşturmaz; joker
karakterli (wildcard) bileşen dışa aktarımları yoktur.

Kökten veya `./components` alt yolundan yapılan adlandırılmış içe aktarımlar
(named imports), kullanılmayan bileşen modüllerini dışarıda bırakır.
`Card` bileşenini içe aktarmak düzenleyiciyi, haritaları veya grafik
motorlarını pakette tutmaz. Bir rotanın tembel yükleme (lazy-loading)
sınırını daha net hale getirdiğinde genel bir alt yol seçin. Düzenleyiciler,
haritalar, araştırma belgeleri ve emoji seçiciler, kendilerini kullanan
rotalarla birlikte yüklenmelidir.

CSS gerektiren bileşenler için belgelenmiş `styles.css` girişlerini açıkça
içe aktarın; bu stiller yan etkili (side-effectful) kalır ve üretim
optimizasyonunda korunur. Takvim yerel ayar (locale) kaydı kendi bileşeniyle
birlikte kalır. CI, tüketicileri gerçek paket arşivinden derler ve hem
kullanılmayan bağımlılıkların kaldırılmasını hem de takvim, harita ve stil
sayfası bağımlılıklarının korunmasını doğrular. Bu kontrolü tekrarlamak
için çalışma alanı derlemesinden sonra `pnpm check:packages` komutunu
çalıştırın. Nihai uygulama yığınlarını (chunks) ayrıca ölçün: boyut,
seçilen bileşenlere, eş bağımlılıklara (peers) ve rota sınırlarına bağlıdır.


| Alt yol | Dışa aktardıkları |
| ------- | --------------- |
| `@omnitron-dev/prism` | Genel API genelindeki adlandırılmış içe aktarımlar; kullanılmayan modüller atılır |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palet, tipografi, gölgeler, ön ayarlar |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, bağlam ilkelleri |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Bileşen kataloğundan adlandırılmış içe aktarımlar |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | MapLibre haritası, işaretçiler, katmanlar ve yer arama |
| `@omnitron-dev/prism/components/editor` | Kendi yığını olarak yalnızca `<Editor>` |
| `@omnitron-dev/prism/components/emoji-picker` | Yalnızca `<EmojiPicker>` — veri kümesi sıkıştırılmış (gz) ~80 kB'tır |
| `@omnitron-dev/prism/forms` | Şema duyarlı form yardımcıları |
| `@omnitron-dev/prism/hooks` | 48 React hook'u |
| `@omnitron-dev/prism/state` | Zustand tabanlı store fabrikası |
| `@omnitron-dev/prism/accessibility` | Görme simülasyonu sağlayıcısı ve kontrolleri |
| `@omnitron-dev/prism/netron` | Önceden bağlanmış Netron kimlik doğrulama/UI bağlamaları |
| `@omnitron-dev/prism/http` | HTTP getirme (fetcher) yardımcıları |
| `@omnitron-dev/prism/cli` | CLI yardımcıları (`prism` çalıştırılabilir dosyası tarafından kullanılır) |

Tree-shaking her alt yolda çalışır — paketleyicinizin ihtiyaç duyduğu
en küçük kapsamı içe aktarın.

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

`<PrismProvider>` temayı kendisi oluşturur — `createPrismTheme()` çağrısı
yapıp bunu dışarıdan vermeniz gerekmez ve temayı aktarabileceğiniz bir
`theme` prop'u yoktur. Ayar deposunu (kalıcıdır, böylece kullanıcının kendi
tercihleri sayfa yenilemelerinde korunur) okur, ayarlanmamış değerler için
`defaultSettings` nesnesine döner, `mode: 'system'` değerini işletim sistemi
tercihine göre çözümler ve elde edilen sonuçla `createPrismTheme()` işlevini
çağırır. Omnitron konsolu `mode`, `preset` ve `direction` değerlerini bu
ayarlar arayüzü üzerinden sağlar.

`defaultSettings` şu alanları kabul eder: `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` ve `navLayout`.
MUI düzeyindeki kaçışlar (escapes) için oluşturulan temayla birleştirilen
`themeOverrides` özelliğini kullanın; `config` ise tema dışı yapılandırmayı
taşır. `createPrismTheme()`, sağlayıcıya geri verilmek için değil, sağlayıcı
dışında bir tema oluşturmak (bağımsız bir MUI ağacı, bir anlık görüntü testi)
amacıyla dışa aktarılır.

Temanın ötesinde sağlayıcı; MUI'nin `ThemeProvider`, `CssBaseline`, bildirim
çubuğu (snackbar) barındırıcısı, simge kayıt defteri ve yerelleştirme
bağlamını (`dateAdapterLocale`, `dateLocaleText`) kurar.

Daha gelişmiş uygulamalar için birden fazla sağlayıcıyı temiz bir şekilde
katmanlamak üzere `<ProviderStack>` kullanın:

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
için `createPrismStore`, sürüm duyarlı geçiş (migration) destekli kalıcı
durum için `createPersistedStore` kullanın:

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

Geçişlere sahip kalıcı tercihler için `persist` seçenekleri üzerinden bir
`version` ile birlikte bir `migrate` geri çağrısı (callback) geçirin:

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

`version` değerini artırdığınızda, eski sürümlere ait kalıcı durum benimsenmeden
önce `migrate` üzerinden geçirilir. (Ayrıca `@omnitron-dev/prism/state` içindeki
sürümlü ayar yardımcılarına da bakın.)

## Erişilebilirlik {#accessibility}

`@omnitron-dev/prism/accessibility` modülü; `VisionModeProvider`,
`useVisionMode`, `VISION_MODE_OPTIONS` ve `getVisionModeStyles` üzerinden
görme simülasyonu dışa aktarır. Gerçek API yüzeyi ve uygulama düzeyinde bir
doğrulama iş akışı için [Erişilebilirlik](./accessibility.md) sayfasına bakın.

## Netron entegrasyonu — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Netron üzerinden bir Titan arka ucuyla iletişim kuran uygulamalar için
önceden bağlanmış kimlik doğrulama + arayüz bağlamaları:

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

Bu bağlamalar `@omnitron-dev/netron-react` hook'larını yeniden dışa aktarır —
tam hook referansı için [netron/react](../netron/react.md) sayfasına bakın.

## CLI — `prism` ikili dosyası {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

CLI, kullanılabilir bileşen meta verileri için `templates/` (paketle
birlikte gelir) içindeki şablonları ve `registry.json` dosyasındaki
şemayı kullanır.

## En iyi uygulamalar {#best-practices}

- **En küçük katmanı seçin.** Bir [`<DashboardBlock>`](./blocks.md),
  12 bileşenden sıfırdan oluşturmaya kıyasla daha hızlıdır ancak sizi prop
  API'sine sınırlar. Esnekliğe ihtiyaç duyduğunuzda
  [`<DashboardLayout>`](./layouts.md) + bileşenler seviyesine inin.
- **Uygulama başına tek `<PrismProvider>`.** Birden fazla sağlayıcı,
  yinelenen snackbar barındırıcılarına ve karışık tema bağlamlarına yol açar.
- **Bildirilmiş giriş noktalarını kullanın.** [API dizinine](../../reference/api-index.mdx)
  başvurun; bileşen bazlı rastgele yollar yayınlanmaz.
- **Şema güdümlü formlar kullanın.** [`<Field>` + `SchemaProvider`](./forms.md),
  alan başına sıfır basmakalıp kodla tutarlı bir kullanıcı deneyimi üretir.
- **Form hatalarını `<FormAlert>` ile satır içi gösterin**; geçici arka plan
  olayları için bildirimleri (`<Snackbar>`) ayırın.
- **Kalıcı olan her durum için ham Zustand yerine `createPrismStore` /
  `createPersistedStore` kullanın** — sürümlü ayar yardımcıları geçişleri
  otomatik yönetir.

### İleri rehberler {#further-guides}

- [Durum ve kalıcılık](./state.md) — store'lar, hidrasyon ve geçişler.
- [HTTP istemcisi](./http.md) — REST istekleri, iptal etme ve kesiciler (interceptors).
- [Bileşen CLI'ı](./cli.md) — yerel bileşen kaynağını kopyalama ve yönetme.
- [API dizini](../../reference/api-index.mdx) — bildirilmiş tüm genel dışa aktarımlar.

## Ayrıca bakınız {#see-also}

- [Bileşenler kataloğu](./components.md) — prop'ları ve örnekleriyle
  50'den fazla bileşen
- [Bloklar](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Yerleşimler](./layouts.md) — üç uygulama kabuğu
- [Tema](./theme.md) — palet, tipografi, koyu mod
- [Formlar](./forms.md) — şema duyarlı form kalıpları
- [Hook kataloğu](./hooks-catalog.md) — React hook'ları
- [netron-browser](../netron/browser.md) — RPC istemcisi
- [netron-react](../netron/react.md) — RPC için React hook'ları
- [Ön yüz genel bakışı](../overview.md) — üç paketli büyük resim
