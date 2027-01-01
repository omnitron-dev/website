---
sidebar_position: 8
id: "tr/frontend/prism/maps"
slug: "/tr/docs/frontend/prism/maps"
title: "Haritalar"
description: "Kendi barındırdığınız MapLibre haritaları, işaretçiler, nokta seçici ve kapsama katmanı."
locale: "tr"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Haritalar {#maps}

Prism, `react-map-gl/maplibre` üzerine inşa edilmiş yeniden kullanılabilir harita bileşenleriyle birlikte gelir. Bu bileşenler Prism temasını devralır ve kendi döşemelerini (tile) kullanan bir platform için tasarlanmıştır; Prism herkese açık sağlayıcılara otomatik olarak hiçbir istek göndermez. Stillerin, yazı tiplerinin ve döşeme kaynaklarının referans verdiği her URL'den barındırıcı (host) uygulama sorumludur.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Döşeme kaynağı tamamen size aittir {#the-tile-source-is-yours}

`<Map>`, barındırılan (hosted) bir döşeme sağlayıcısına asla geri dönüş (fallback) yapmaz. Stil, öncelik sırasına göre şu üç kaynaktan birinden gelmelidir:

1. `styleUrl`, bir stil JSON URL'si veya satır içi bir `StyleSpecification` kabul eder.
2. `styles={{ light, dark }}`, her iki Prism teması için eksiksiz stiller sağlar.
3. Barındırıcı uygulama, başlatma sırasında `window.__MAP_STYLE_URL__` değişkenini enjekte edebilir.

Stil eksik olduğunda yerelleştirilebilir bir uyarı görüntülenir. Bir ilerleme göstergesi yüklemeyi takip eder ve bir uyarı bileşeni kaynak hatalarını bildirir.

`@omnitron-dev/prism/components/map` modülünü içe aktarmak, içe aktarma zamanında `maplibre-gl` veya `pmtiles` paketlerini yüklemez. Yapılandırılmış bir `<Map>` bileşeni DOM'a bağlandığında (mount), `maplibre-gl` ve `pmtiles` bir kez dinamik olarak yüklenir ve stil okunmadan önce `pmtiles://` protokolü kaydedilir. Stildeki bir vektör veya raster kaynağından HTTP üzerinden sunduğunuz kendi PMTiles arşivinize referans verin. Özel bir `mapLib` prop'u sağlıyorsanız, bileşeni bağlamadan önce gereken protokolleri bu motor üzerinde kaydedin.

## `<Map>` {#map}

| Prop | Tür | Varsayılan | Etki |
| ---- | --- | ---------- | ---- |
| `styleUrl` | `string \| StyleSpecification` | barındırıcı yapılandırması, ardından uyarı | Vektör döşeme stili |
| `viewport` | `Partial<MapViewport>` | — | Kontrollü kamera; `onViewportChange` ile birlikte kullanın |
| `initialViewport` | `Partial<MapViewport>` | dünya, yakınlaştırma 1 | Kontrolsüz modda varsayılan değerler |
| `onViewportChange` | `(next: MapViewport) => void` | — | Her sürükleme, yakınlaştırma ve döndürme işlemi |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Tuval üzerine tıklama |
| `showNavigation` | `boolean` | `true` | Yakınlaştırma + pusula denetimi |
| `showScale` | `boolean` | `true` | Ölçek denetimi |
| `showAttribution` | `boolean` | `true` | Atıf (attribution) denetimi |
| `style` | `CSSProperties` | 400 px yükseklik | **`height` değerini buraya geçirin** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Temaya özgü stiller |
| `messages` | `Partial<MapMessages>` | İngilizce | Yerelleştirilmiş etiket ve durum metinleri |

Aksi belirtilmedikçe kapsayıcı 400 px yüksekliğindedir ve yükseklik ayrı bir prop yerine `style` üzerinden verilir.

## `<MapMarker>` {#mapmarker}

Belirli bir koordinattaki raptiye (pin); varsayılan olarak tema ile uyumludur ve tamamen değiştirilebilir.

| Prop | Tür | Etki |
| ---- | --- | ---- |
| `longitude` / `latitude` | `number` | Konum |
| `color` | `string` | Dolgu rengi; varsayılan olarak temanın birincil (primary) rengidir |
| `children` | `ReactNode` | Varsayılan raptiye yerine özel DOM |
| `popup` | `ReactNode` | Tıklandığında açılan açılır pencere (popup) gövdesi |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Varsayılan `bottom` değeridir; böylece raptiye ucu doğrudan koordinatın üzerine oturur |
| `interactive` | `boolean` | Varsayılan `true`. Dekoratif etiketler için `false` olarak ayarlayın: tıklamaların alttaki katmana geçmesi için MapLibre işaretçi barındırıcısına `pointer-events: none` ve `inert` uygular, alt ağacı sekme (tab) sırasından ve erişilebilirlik ağacından kaldırır, açık olan açılır pencereyi kapatır ve `onClick` işleyicisini devre dışı bırakır |
| `onClick` | `() => void` | Tıklama işleyicisi |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="tr" />

## `<MapPointPicker>` {#mappointpicker}

Haritaya tıklama, işaretçi sürükleme veya klavyeyle erişilebilen "Select map centre" (Harita merkezini seç) eylemiyle kontrollü koordinat seçimi sağlar. `labels` seçicideki her etiketi yerelleştirir. `selectionZoom` (varsayılan 10), bir nokta seçildikten sonraki odaklanma seviyesini denetler. `readOnly`, `showDetails`, `onClear` ve tür güvenli `mapProps`, seçiciyi uygulamaya özel bir kopyaya gerek kalmadan uyarlar. Boylam antimeridyende sarılır (wrap); enlem [-90,90] aralığında doğrulanır. Merkatör kamera sınırı, saklanan coğrafi koordinatı hiçbir zaman değiştirmez. `globe` ve `vertical-perspective` projeksiyonlarında görünür kürenin dışındaki (gökyüzü) tıklamalar veya işaretçi sürüklemeleri reddedilir — geçersiz sürüklemeler tutma ofsetini (grab offset) korur ve önceki `value` değerine geri döner (mevcut olduğunda `map.isPointOnSurface` veya CSS piksel yeniden projeksiyon kontrolleri kullanılır).

```tsx
const [point, setPoint] = useState<MapPointPickerValue | null>(null);

<MapPointPicker
  value={point}
  onChange={setPoint}
  height={480}
  geocodeResult={address}        // your RPC result, rendered in the side panel
  geocodeLoading={isGeocoding}
  placeholder="Click the map to choose a location"
/>
```

**Ters coğrafi kodlama (reverse geocoding) barındırıcı uygulamanın görevidir.** Seçici, `geocodeResult` ve `geocodeLoading` değerlerini alıp işler; hangi arka uca soracağını bilmez ve bu bilinçli bir tasarım kararıdır — aksi takdirde bileşen tek bir uygulamanın RPC istemcisine bağımlılık taşımak zorunda kalırdı.

<PrismExample example="map" deferred="true" hydrate="visible" locale="tr" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer`, noktalarını tek bir MapLibre daire (circle) katmanında çizer. Adlar için bir sembol katmanı eklemek üzere `showLabels` özelliğini etkinleştirin. Her iki katman da aynı GeoJSON kaynağını kullanır.

```tsx
<MapCoverageLayer
  id="drops"
  points={drops.map((d) => ({
    id: d.id,
    longitude: d.lng,
    latitude: d.lat,
    status: d.status,     // bucket → colour
    label: d.title,       // shown at zoom 11+ when showLabels is enabled
  }))}
  colorByStatus={{ active: 'green', expired: 'grey' }}
  showLabels
/>
```

Varsayılan palet `active`, `pending`, `expired`, `disabled` ve `retired` durumlarını kapsar. Renk eklemek veya mevcutları geçersiz kılmak için `colorByStatus` kullanın. `radius` her yakınlaştırma düzeyinde varsayılan olarak 6 pikseldir.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="tr" />

## `<MapPlaceSearch>` {#mapplacesearch}

Barındırıcı uygulama, genellikle bir Netron çağrısı olan bir sağlayıcı fonksiyonu sağlar. Bileşenin kimlik doğrulama, sağlayıcı kimlik bilgileri veya herkese açık servisler hakkında hiçbir bilgisi yoktur. Varsayılan `mode="submit"` yalnızca açık bir gönderim sonrasında istek yapar; `mode="autocomplete"` ise sağlayıcı izin verdiğinde gecikmeli (debounced) aramayı etkinleştirir. Yeni bir girdi önceki isteği iptal eder ve eski (stale) yanıtlar mevcut sonuçların yerini alamaz. Sağlayıcı sıralaması korunur; geçersiz koordinatlar reddedilir.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Her sonuçta `id`, `label` ve `point: { lng, lat }` alanları bulunur. Jenerik sonuç türleri sağlayıcı üst verilerini korur. `labels`, `minLength`, `limit`, `debounceMs` ve `disabled` denetimi yapılandırır. Bekleyen aramaları sağlayıcı veya bağlam değişiklikleri genelinde kapsamlandırmak için `searchKey` geçirin (`searchKey` değerinin değişmesi devam eden istekleri iptal eder ve taslak metni korurken önerileri temizler; tek başına yeni bir `search` fonksiyonu referansı gecikme sayacını iptal etmez veya yeniden başlatmaz). Kontrollü bir taslak için `inputValue` ve `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) kullanın; açık temizleme işlemlerini gözlemlemek içinse `onClearSelection(place)` kullanın (liste kapalıyken Temizle düğmesi veya Escape tuşu — taslak düzenlemelerinde, liste kapanmasında veya `searchKey` değişikliklerinde asla tetiklenmez). Otomatik tamamlama, IME birleştirme (composition) sırasında duraklatılır ve odak kaybedildiğinde (blur) durdurularak bekleyen önerileri temizler; böylece aynı sağlayıcıya ve sorgu metnine geri dönüldüğünde bile eski yanıtlar yeniden görünmez. Hata, boş sonuç ve yüklenme durumları birbirinden ayrıdır. Desteklendiğinde barındırıcı uygulama iptal sinyallerini kendi aktarım (transport) katmanına iletmelidir.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="tr" />

## Harita etiketi yerleştirme (`placeMapLabels` ve `placeMapLabelsOnMap`) {#map-label-placement}

Öncelik sırasına göre dizilmiş harita etiketlerini birbirleriyle veya MapLibre denetimleriyle çakışmadan CSS pikselleri cinsinden konumlandırmak için `placeMapLabels` ve `placeMapLabelsOnMap` fonksiyonlarını (ayrıca `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect` türlerini) `@omnitron-dev/prism/components/map` (veya `@omnitron-dev/prism/components`) modülünden içe aktarın:

```typescript
import {
  placeMapLabels,
  type MapLabelCandidate,
  type MapLabelRect,
} from '@omnitron-dev/prism/components/map';

const viewport: MapLabelRect = { left: 8, top: 8, right: 632, bottom: 472 };
const candidates: MapLabelCandidate[] = [
  {
    id: 'hub',
    placements: [
      { anchor: 'top', bounds: { left: 132, top: 96, right: 228, bottom: 120 } },
      { anchor: 'bottom', bounds: { left: 132, top: 128, right: 228, bottom: 152 } },
    ],
  },
];

const layout = placeMapLabels(candidates, viewport);
// layout.getPlacement('hub') and layout.hitTest(x, y) share exact placed rects.
// Use placeMapLabelsOnMap(map, candidates, { edgePadding, controlPadding, exclusions })
// to automatically exclude `.maplibregl-ctrl` and `[data-prism-map-control]` controls
// (ignoring candidates with `opacity <= 0`).
```

## Özel MapLibre katmanları ve koordinat yardımcıları {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map`, `<Map>` içinde özel GeoJSON/vektör katmanları oluşturmak için `useMap`, `MapSource`, `MapLayer` ve `MapPopup` bileşenlerini ve ayrıca `isMapPoint(value)` ile `normalizeMapPoint(point)` koordinat doğrulama yardımcılarını da yeniden dışa aktarır.

## İlgili konular {#related}

- [Bileşen kataloğu](./components.md) — bileşen setinin geri kalanı.
- [Tema](./theme.md) — bu bileşenlerin okuduğu renk paleti.
