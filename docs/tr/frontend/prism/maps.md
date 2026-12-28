---
sidebar_position: 8
id: "tr/frontend/prism/maps"
slug: "/tr/docs/frontend/prism/maps"
title: "Haritalar"
description: "Kendi sunucunuzda barındırılan MapLibre haritaları, işaretçiler, nokta seçici ve kapsama katmanı."
locale: "tr"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Haritalar {#maps}

Prism, `react-map-gl/maplibre` üzerine inşa edilmiş yeniden kullanılabilir harita bileşenleri sunar. Bu bileşenler Prism temasını devralır ve kendi harita karolarına sahip bir platform için yazılmıştır; Prism herkese açık sağlayıcılara otomatik istek göndermez. Stillerin, yazı tiplerinin ve karo kaynaklarının başvurduğu her URL'den barındırıcı uygulama sorumludur.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Karo kaynağı size aittir {#the-tile-source-is-yours}

`<Map>` hiçbir zaman harici bir karo sağlayıcısına geri dönüş yapmaz. Stil, öncelik sırasıyla şu üç kaynaktan birinden gelmelidir:

1. `styleUrl`, bir stil JSON URL'si veya satır içi bir `StyleSpecification` kabul eder.
2. `styles={{ light, dark }}`, her iki Prism teması için eksiksiz stiller sağlar.
3. Barındırıcı uygulama başlangıçta `window.__MAP_STYLE_URL__` değerini enjekte edebilir.

Eksik bir stil yerelleştirilebilir bir uyarı görüntüler. Bir ilerleme göstergesi yüklemeyi izler ve kaynak hataları bir uyarı ile bildirilir.

Harita giriş noktası bir harita oluşturmadan önce `pmtiles://` protokolünü kaydeder. Stildeki bir vektör veya raster kaynaktan HTTP üzerinden sunulan kendi PMTiles arşivinize başvurun.

## `<Map>` {#map}

| Prop | Tür | Varsayılan | Etki |
| ---- | --- | ---------- | ---- |
| `styleUrl` | `string \| StyleSpecification` | barındırıcı yapılandırması, ardından uyarı | Vektör karo stili |
| `viewport` | `Partial<MapViewport>` | — | Kontrollü kamera; `onViewportChange` ile birlikte kullanın |
| `initialViewport` | `Partial<MapViewport>` | dünya, yakınlaştırma 1 | Kontrolsüz durumda varsayılanlar |
| `onViewportChange` | `(next: MapViewport) => void` | — | Her sürükleme, yakınlaştırma ve döndürme işlemi |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Kanvasa tıklama |
| `showNavigation` | `boolean` | `true` | Yakınlaştırma + pusula denetimi |
| `showScale` | `boolean` | `true` | Ölçek denetimi |
| `showAttribution` | `boolean` | `true` | Atıf denetimi |
| `style` | `CSSProperties` | 400 px yükseklik | **`height` değerini buraya geçirin** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Temaya özgü stiller |
| `messages` | `Partial<MapMessages>` | İngilizce | Yerelleştirilmiş etiket ve durum metinleri |

Aksi belirtilmedikçe kapsayıcı 400 px yüksekliğindedir ve yükseklik ayrı bir prop yerine `style` içinde verilir.

## `<MapMarker>` {#mapmarker}

Bir koordinattaki işaretçi; varsayılan olarak temalıdır ve tamamen değiştirilebilir.

| Prop | Tür | Etki |
| ---- | --- | ---- |
| `longitude` / `latitude` | `number` | Konum |
| `color` | `string` | Dolgu; varsayılan olarak tema ana rengi |
| `children` | `ReactNode` | Varsayılan işaretçi yerine özel DOM |
| `popup` | `ReactNode` | Tıklandığında açılan açılır pencere gövdesi |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Varsayılan `bottom`, böylece işaretçi ucu koordinatın üzerinde durur |
| `onClick` | `() => void` | Doğrudan tıklama işleyicisi |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="tr" />

## `<MapPointPicker>` {#mappointpicker}

Haritaya tıklama, işaretçiyi sürükleme veya klavyeyle erişilebilen "Harita merkezini seç" eylemi üzerinden kontrollü koordinat seçimi sağlar. `labels` her seçici etiketini yerelleştirir. `selectionZoom` (varsayılan 10), bir nokta seçildikten sonraki odaklanmayı denetler. `readOnly`, `showDetails`, `onClear` ve tiplenmiş `mapProps`, uygulamaya özel bir kopya oluşturmadan seçiciyi uyarlar. Boylam anti-meridyende sarılır; enlem [-90,90] aralığında doğrulanır. Merkatör kamera sınırı saklanan coğrafi koordinatı hiçbir zaman değiştirmez.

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

**Ters coğrafi kodlama barındırıcı uygulamanın görevidir.** Seçici `geocodeResult` ve `geocodeLoading` değerlerini alır ve işler; hangi arka uca soracağını bilmez ve bu kasıtlıdır — aksi takdirde bileşen tek bir uygulamanın RPC istemcisine bağımlılık taşırdı.

<PrismExample example="map" deferred="true" hydrate="visible" locale="tr" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` noktalarını tek bir MapLibre daire katmanında çizer. Adlar için bir sembol katmanı eklemek üzere `showLabels` seçeneğini etkinleştirin. Her iki katman da aynı GeoJSON kaynağını kullanır.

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

Varsayılan palet `active`, `pending`, `expired`, `disabled` ve `retired` durumlarını kapsar. Renk eklemek veya mevcut renkleri geçersiz kılmak için `colorByStatus` kullanın. `radius` her yakınlaştırma düzeyinde varsayılan olarak 6 pikseldir.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="tr" />

## `<MapPlaceSearch>` {#mapplacesearch}

Barındırıcı uygulama, genellikle bir Netron çağrısı olan bir sağlayıcı işlevi sağlar. Bileşenin kimlik doğrulama, sağlayıcı kimlik bilgileri veya herkese açık servisler hakkında hiçbir bilgisi yoktur. Varsayılan `mode="submit"` yalnızca açık gönderimden sonra istek yapar; `mode="autocomplete"`, sağlayıcı izin verdiğinde gecikmeli (debounced) aramayı etkinleştirir. Yeni girdi önceki isteği iptal eder ve eski yanıtlar geçerli sonuçların yerini alamaz. Sağlayıcı sıralaması korunur; geçersiz koordinatlar reddedilir.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Her sonuç `id`, `label` ve `point: { lng, lat }` alanlarına sahiptir. Genel (generic) sonuç türleri sağlayıcı üst verilerini korur. `labels`, `minLength`, `limit`, `debounceMs` ve `disabled` denetimi yapılandırır. Hata, boş sonuç ve yükleme durumları birbirinden ayrıdır. Barındırıcı uygulama, desteklendiğinde iptalleri kendi aktarım katmanına iletmelidir.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="tr" />

## Özel MapLibre katmanları ve koordinat yardımcıları {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map`, `<Map>` içinde özel GeoJSON/vektör katmanları oluşturmak için `useMap`, `MapSource`, `MapLayer` ve `MapPopup` bileşenlerini ve bunların yanında `isMapPoint(value)` ile `normalizeMapPoint(point)` koordinat doğrulama yardımcılarını da yeniden dışa aktarır.

## İlgili {#related}

- [Bileşen kataloğu](./components.md) — bileşen setinin geri kalanı.
- [Tema](./theme.md) — bu bileşenlerin okuduğu palet.
