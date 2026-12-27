---
sidebar_position: 8
id: "tr/frontend/prism/maps"
slug: "/tr/docs/frontend/prism/maps"
title: "Haritalar"
description: "Kendi bünyenizde barındırılan MapLibre haritaları, işaretçiler, nokta seçici ve kapsama katmanı."
locale: "tr"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Haritalar {#maps}

Prism, `react-map-gl/maplibre` üzerine inşa edilmiş yeniden kullanılabilir harita bileşenleriyle birlikte gelir. Bu bileşenler Prism temasını devralır ve döşemeleri (tile) kendisine ait olan bir platform için yazılmıştır — Prism genel sağlayıcılara otomatik istek yapmaz. Stilleri, yazı tipleri ve döşeme kaynakları tarafından başvurulan her URL'den konak uygulama sorumludur.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Döşeme kaynağı size aittir {#the-tile-source-is-yours}

`<Map>` hiçbir zaman barındırılan bir döşeme sağlayıcısına geri dönüş yapmaz. Bir stil, öncelik sırasına göre şu üç kaynaktan birinden gelmelidir:

1. `styleUrl` bir stil JSON URL'si veya satır içi `StyleSpecification` kabul eder.
2. `styles={{ light, dark }}` her iki Prism teması için de eksiksiz stiller sağlar.
3. Konak uygulama başlangıçta `window.__MAP_STYLE_URL__` değişkenini enjekte edebilir.

Eksik bir stil yerelleştirilebilir bir uyarı gösterir. Bir ilerleme göstergesi yüklemeyi takip eder ve kaynak hataları bir uyarı ile bildirilir.

Harita girişi bir harita oluşturmadan önce `pmtiles://` protokolünü kaydeder. Stildeki bir vektör veya raster kaynağından HTTP üzerinden sunulan kendi PMTiles arşivinize başvurun.

## `<Map>` {#map}

| Prop | Tür | Varsayılan | Etki |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | konak yapılandırması, ardından uyarı | Vektör döşeme stili |
| `viewport` | `Partial<MapViewport>` | — | Kontrollü kamera; `onViewportChange` ile eşleştirin |
| `initialViewport` | `Partial<MapViewport>` | dünya, yakınlaştırma 1 | Kontrolsüz kullanımda varsayılanlar |
| `onViewportChange` | `(next: MapViewport) => void` | — | Her sürükleme, yakınlaştırma ve döndürmede |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Tuval üzerine tıklama |
| `showNavigation` | `boolean` | `true` | Yakınlaştırma + pusula denetimi |
| `showScale` | `boolean` | `true` | Ölçek denetimi |
| `showAttribution` | `boolean` | `true` | Atıf denetimi |
| `style` | `CSSProperties` | 400 px yükseklik | **Buraya `height` geçin** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Temaya özgü stiller |
| `messages` | `Partial<MapMessages>` | İngilizce | Yerelleştirilmiş etiket ve durum metni |

Aksi belirtilmedikçe kapsayıcı 400 px yüksekliğindedir ve yükseklik ayrı bir prop yerine `style` içinde belirtilir.

## `<MapMarker>` {#mapmarker}

Bir koordinattaki iğne; varsayılan olarak temaya uyumludur ve tamamen değiştirilebilir.

| Prop | Tür | Etki |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Konum |
| `color` | `string` | Dolgu rengi; varsayılan olarak tema ana rengini kullanır |
| `children` | `ReactNode` | Varsayılan iğne yerine özel DOM |
| `popup` | `ReactNode` | Tıklandığında açılan açılır pencere (popup) gövdesi |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Varsayılan `bottom`; böylece iğne ucu koordinatın üzerine oturur |
| `onClick` | `() => void` | Tıklama işleyicisi |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="tr" />

## `<MapPointPicker>` {#mappointpicker}

Haritaya tıklayarak, işaretçiyi sürükleyerek veya klavyeden erişilebilir "Harita merkezini seç" eylemiyle kontrollü koordinat seçimi sağlar. `labels` tüm seçici etiketlerini yerelleştirir. `selectionZoom` (varsayılan 10) bir nokta seçildikten sonraki odaklanmayı kontrol eder. `readOnly`, `showDetails`, `onClear` ve tiplenmiş `mapProps`, uygulamaya özel bir kopya oluşturmaya gerek kalmadan seçiciyi uyarlar. Boylam antimeridyende sarılır; enlem [-90,90] aralığında doğrulanır. Merkatör kamera sınırı saklanan coğrafi koordinatı hiçbir zaman değiştirmez.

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

**Ters coğrafi kodlama (reverse geocoding) konak uygulamanın görevidir.** Seçici `geocodeResult` ve `geocodeLoading` değerlerini alır ve bunları işler; hangi arka uca soracağını bilmez ve bu bilinçli bir tercihtir — aksi halde bileşen tek bir uygulamanın RPC istemcisine bağımlı hale gelirdi.

<PrismExample example="map" deferred="true" hydrate="visible" locale="tr" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` noktalarını tek bir MapLibre daire katmanında çizer. İsimler için bir sembol katmanı eklemek üzere `showLabels` özelliğini etkinleştirin. Her iki katman da aynı GeoJSON kaynağını kullanır.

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

Konak uygulama genellikle bir Netron çağrısı olan bir sağlayıcı işlevi sağlar. Bileşenin kimlik doğrulama, sağlayıcı kimlik bilgileri veya genel hizmetler hakkında hiçbir bilgisi yoktur. Varsayılan `mode="submit"` yalnızca açıkça gönderildikten sonra bir istek gerçekleştirir; `mode="autocomplete"` sağlayıcı izin verdiğinde gecikmeli (debounced) aramayı etkinleştirir. Yeni bir girdi önceki isteği iptal eder ve eski yanıtlar güncel sonuçların yerini alamaz. Sağlayıcı sıralaması korunur; geçersiz koordinatlar reddedilir.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Her sonuç `id`, `label` ve `point: { lng, lat }` alanlarına sahiptir. Genel (generic) sonuç türleri sağlayıcı meta verilerini korur. `labels`, `minLength`, `limit`, `debounceMs` ve `disabled` denetimi yapılandırır. Hata, boş sonuç ve yükleme durumları birbirinden ayrıdır. Konak uygulama desteklendiğinde iptalleri aktarım katmanına iletmelidir.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="tr" />

## İlgili konular {#related}

- [Bileşen kataloğu](./components.md) — bileşen setinin geri kalanı.
- [Tema](./theme.md) — bu bileşenlerin okuduğu renk paleti.
