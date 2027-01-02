---
sidebar_position: 8
id: "tr/frontend/prism/maps"
slug: "/tr/docs/frontend/prism/maps"
title: "Haritalar"
description: "Kendi barındırdığınız MapLibre haritaları, işaretçiler, nokta seçici ve kapsama katmanı."
locale: "tr"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Haritalar {#maps}

Prism, `react-map-gl/maplibre` üzerine inşa edilmiş yeniden kullanılabilir harita bileşenleri sunar. Bu bileşenler Prism temasını devralır ve kendi döşemelerine (tile) sahip bir platform için yazılmıştır — Prism herkese açık sağlayıcılara otomatik istek göndermez. Stillerinin, yazı tiplerinin ve döşeme kaynaklarının başvurduğu her URL'den barındırıcı (host) sorumludur.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Döşeme kaynağı sizindir {#the-tile-source-is-yours}

`<Map>` hiçbir zaman harici olarak barındırılan bir döşeme sağlayıcısına geri dönüş (fallback) yapmaz. Stilin, öncelik sırasıyla şu üç kaynaktan birinden gelmesi gerekir:

1. `styleUrl`, bir stil JSON URL'si veya satır içi `StyleSpecification` kabul eder.
2. `styles={{ light, dark }}`, her iki Prism teması için de eksiksiz stiller sağlar.
3. Barındırıcı uygulama, açılışta `window.__MAP_STYLE_URL__` değerini enjekte edebilir.

Eksik bir stil yerelleştirilebilir bir uyarı gösterir. Bir ilerleme göstergesi yüklemeyi takip eder ve bir uyarı mesajı kaynak hatalarını bildirir.

`@omnitron-dev/prism/components/map` modülünü içe aktarmak, içe aktarma sırasında `maplibre-gl` veya `pmtiles` paketlerini çekmez. Yapılandırılmış bir `<Map>` bileşenini bağlamak (mount), `maplibre-gl` ve `pmtiles` kütüphanelerini dinamik olarak bir kez yükler ve stili okumadan önce `pmtiles://` protokolünü kaydeder. Stildeki bir vektör veya raster kaynağından HTTP üzerinden sunduğunuz kendi PMTiles arşivinize başvurun. Özel bir `mapLib` prop'u sağlarsanız, bileşeni bağlamadan önce gereken protokolleri o motor üzerinde kaydedin.

## `<Map>` {#map}

| Prop | Tür | Varsayılan | Etki |
| ---- | --- | ---------- | ---- |
| `styleUrl` | `string \| StyleSpecification` | barındırıcı yapılandırması, ardından uyarı | Vektör döşeme stili |
| `viewport` | `Partial<MapViewport>` | — | Kontrollü kamera; `onViewportChange` ile eşleştirin |
| `initialViewport` | `Partial<MapViewport>` | dünya, yakınlaştırma 1 | Kontrolsüz kullanımda varsayılanlar |
| `onViewportChange` | `(next: MapViewport) => void` | — | Her sürükleme, yakınlaştırma ve döndürme işleminde |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Kanvas üzerine tıklandığında |
| `showNavigation` | `boolean` | `true` | Yakınlaştırma + pusula denetimi |
| `showScale` | `boolean` | `true` | Ölçek denetimi |
| `showAttribution` | `boolean` | `true` | Atıf denetimi |
| `style` | `CSSProperties` | 400 px yükseklik | **`height` değerini buraya geçirin** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Temaya özgü stiller |
| `messages` | `Partial<MapMessages>` | İngilizce | Yerelleştirilmiş etiket ve durum metinleri |

Aksi belirtilmediği sürece kapsayıcı 400 px yüksekliğindedir ve yükseklik ayrı bir prop yerine `style` içine verilir.

## `<MapMarker>` {#mapmarker}

Bir koordinattaki raptiye işaretçisi; varsayılan olarak temalıdır ve bütünüyle değiştirilebilir.

| Prop | Tür | Etki |
| ---- | --- | ---- |
| `longitude` / `latitude` | `number` | Konum |
| `color` | `string` | Dolgu rengi; varsayılan olarak tema birincil rengini alır |
| `children` | `ReactNode` | Varsayılan raptiye yerine özel DOM |
| `popup` | `ReactNode` | Tıklandığında açılan açılır pencere (popup) gövdesi |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Varsayılan `bottom`; böylece raptiye ucu koordinatın üzerine oturur |
| `interactive` | `boolean` | Varsayılan `true`. Dekoratif etiketler için `false` yapın: tıklamaların alttaki katmana geçmesi için MapLibre işaretçi barındırıcısına `pointer-events: none` ve `inert` uygular, alt ağacı sekme sırasından ve erişilebilirlik ağacından çıkarır, açık bir popup varsa kapatır ve `onClick` işleyicisini devre dışı bırakır |
| `onClick` | `() => void` | Tıklama işleyicisi |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="tr" />

## `<MapPointPicker>` {#mappointpicker}

Haritaya tıklama, işaretçi sürükleme veya klavye ile erişilebilir "Harita merkezini seç" ("Select map centre") eylemiyle kontrollü koordinat seçimi sağlar. `labels`, her seçici etiketini yerelleştirir. `selectionZoom` (varsayılan 10), bir nokta seçildikten sonraki odaklanmayı denetler. `readOnly`, `showDetails`, `onClear` ve tür güvenli `mapProps` prop'ları, uygulamaya özel bir kopya oluşturmadan seçiciyi uyarlamanızı sağlar. Boylam antimeridyende sarmalanır; enlem [-90,90] aralığında doğrulanır. Mercator kamera sınırı, saklanan coğrafi koordinatı hiçbir zaman değiştirmez. `globe` ve `vertical-perspective` projeksiyonlarında görünür kürenin (gökyüzünün) dışındaki tıklamalar veya işaretçi sürüklemeleri reddedilir — geçersiz sürüklemeler tutma ofsetini korur ve önceki `value` değerine geri döner (mevcut olduğunda `map.isPointOnSurface` veya CSS piksel yeniden projeksiyon kontrolleri kullanılır).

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

**Ters coğrafi kodlama (reverse geocoding) barındırıcı uygulamanın görevidir.** Seçici `geocodeResult` ve `geocodeLoading` değerlerini alır ve görüntüler; hangi arka uca soracağını bilmez ve bu bilinçli bir tercihtir — aksi halde bileşen tek bir uygulamanın RPC istemcisine bağımlı hale gelirdi.

<PrismExample example="map" deferred="true" hydrate="visible" locale="tr" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer`, noktalarını tek bir MapLibre daire (circle) katmanında çizer. Adlar için bir sembol katmanı eklemek üzere `showLabels` seçeneğini etkinleştirin. Her iki katman da aynı GeoJSON kaynağını kullanır.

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

Varsayılan palet `active`, `pending`, `expired`, `disabled` ve `retired` durumlarını kapsar. Renk eklemek veya varsayılanları geçersiz kılmak için `colorByStatus` kullanın. `radius`, her yakınlaştırma düzeyinde varsayılan olarak 6 pikseldir.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="tr" />

## `<MapPlaceSearch>` {#mapplacesearch}

Barındırıcı uygulama, genellikle bir Netron çağrısı olan bir sağlayıcı işlevi sağlar. Bileşen kimlik doğrulama, sağlayıcı kimlik bilgileri veya herkese açık servisler hakkında hiçbir bilgiye sahip değildir. Varsayılan `mode="submit"` yalnızca açıkça gönderildiğinde istek yapar; `mode="autocomplete"` ise sağlayıcı izin verdiğinde gecikmeli (debounced) aramayı etkinleştirir. Yeni bir girdi önceki isteği iptal eder ve bayat (stale) yanıtlar mevcut sonuçların yerini alamaz. Sağlayıcı sıralaması korunur; geçersiz koordinatlar reddedilir.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Her sonucun `id`, `label` ve `point: { lng, lat }` alanları vardır. Genel (generic) sonuç türleri sağlayıcı meta verilerini korur. `labels`, `minLength`, `limit`, `debounceMs` ve `disabled` prop'ları denetimi yapılandırır. Sağlayıcı veya bağlam değişiklikleri arasında bekleyen aramaları kapsamlandırmak için `searchKey` geçirin (`searchKey` değiştiğinde sürmekte olan istekler iptal edilir ve taslak metin korunarak öneriler temizlenir; yalnızca yeni bir `search` işlev referansı gecikme sayacını iptal etmez veya yeniden başlatmaz). Kontrollü bir taslak için `inputValue` ile `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) kullanın; açık temizleme işlemlerini gözlemlemek içinse `onClearSelection(place)` kullanın (Temizle düğmesi veya liste kapalıyken Escape tuşu — taslak düzenlemelerinde, liste kapanışında veya `searchKey` değişikliklerinde asla tetiklenmez). Otomatik tamamlama, IME birleştirme (composition) sırasında duraklatılır ve odak kaybedildiğinde (blur) durur; bekleyen önerileri temizleyerek aynı sağlayıcıya ve sorgu metnine dönüldüğünde bile bayat yanıtların yeniden görünmesini önler. Hata, boş sonuç ve yükleme durumları birbirinden ayrıdır. Desteklendiğinde, barındırıcı uygulama iptal (abort) sinyallerini aktarım katmanına iletmelidir.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="tr" />

## Harita etiketi yerleştirme (`placeMapLabels` ve `placeMapLabelsOnMap`) {#map-label-placement}

Öncelik sırasına göre sıralanmış harita etiketlerini birbirleriyle veya MapLibre denetimleriyle çakışmadan CSS pikselleri cinsinden konumlandırmak için `placeMapLabels` ve `placeMapLabelsOnMap` işlevlerini (ayrıca `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect` türlerini) `@omnitron-dev/prism/components/map` (veya `@omnitron-dev/prism/components`) modülünden içe aktarın:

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
// Use placeMapLabelsOnMap(candidates, map, { edgePadding, controlPadding, exclusions })
// to automatically exclude `.maplibregl-ctrl` and `[data-prism-map-control]` controls
// (ignoring candidates with `opacity <= 0`).
```

## Özel MapLibre katmanları ve koordinat yardımcıları {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map`, `<Map>` içinde özel GeoJSON/vektör katmanları (overlay) oluşturmak için `useMap`, `MapSource`, `MapLayer` ve `MapPopup` bileşenlerinin yanı sıra `isMapPoint(value)` ve `normalizeMapPoint(lng, lat)` koordinat doğrulama yardımcılarını da yeniden dışa aktarır.

## İlgili {#related}

- [Bileşen kataloğu](./components.md) — bileşen setinin geri kalanı.
- [Tema](./theme.md) — bu bileşenlerin okuduğu renk paleti.
