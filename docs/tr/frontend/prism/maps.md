---
sidebar_position: 8
id: "tr/frontend/prism/maps"
slug: "/tr/docs/frontend/prism/maps"
title: "Haritalar"
description: "Kendi barındırdığınız MapLibre haritaları, işaretçiler, nokta seçici ve kapsama katmanı."
locale: "tr"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Haritalar {#maps}

Prism, `react-map-gl/maplibre` üzerine inşa edilmiş yeniden kullanılabilir harita bileşenleri sunar. Bu bileşenler Prism temasını devralır ve döşeme (tile) verilerini kendisi sunan bir platform için yazılmıştır — Prism genel sağlayıcılara otomatik istek göndermez. Stilleri, yazı tiplerini ve döşeme kaynaklarını referans alan her URL'den barındırıcı (host) sorumludur.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Döşeme kaynağı size aittir {#the-tile-source-is-yours}

`<Map>` hiçbir zaman barındırılan bir döşeme sağlayıcısına geri dönüş (fallback) yapmaz. Bir stil, öncelik sırasına göre şu üç kaynaktan birinden gelmelidir:

1. `styleUrl`, bir stil JSON URL'si veya satır içi bir `StyleSpecification` kabul eder.
2. `styles={{ light, dark }}`, her iki Prism teması için eksiksiz stiller sağlar.
3. Barındırıcı, başlangıçta `window.__MAP_STYLE_URL__` değerini enjekte edebilir.

Eksik bir stil yerelleştirilebilir bir uyarı gösterir. Bir ilerleme göstergesi yüklemeyi takip eder ve bir uyarı da kaynak hatalarını bildirir.

`@omnitron-dev/prism/components/map` modülünü içe aktarmak, içe aktarma anında `maplibre-gl` veya `pmtiles` paketlerini çekmez. Yapılandırılmış bir `<Map>` bileşenini bağlamak (mount), `maplibre-gl` ve `pmtiles` paketlerini bir kez dinamik olarak yükler ve stili okumadan önce `pmtiles://` protokolünü kaydeder. Stildeki bir vektör veya raster kaynaktan HTTP üzerinden sunulan kendi PMTiles arşivinize referans verin. Özel bir `mapLib` prop'u sağlıyorsanız, bileşeni bağlamadan önce gereken tüm protokolleri o motor üzerinde kaydedin.

## `<Map>` {#map}

| Prop | Tür | Varsayılan | Etki |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | barındırıcı yapılandırması, ardından uyarı | Vektör döşeme stili |
| `viewport` | `Partial<MapViewport>` | — | Kontrollü kamera; `onViewportChange` ile eşleştirin |
| `initialViewport` | `Partial<MapViewport>` | dünya, yakınlaştırma 1 | Kontrolsüz olduğunda varsayılanlar |
| `onViewportChange` | `(next: MapViewport) => void` | — | Her sürükleme, yakınlaştırma ve döndürmede tetiklenir |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Tuval üzerine tıklama |
| `showNavigation` | `boolean` | `true` | Yakınlaştırma + pusula denetimi |
| `showScale` | `boolean` | `true` | Ölçek denetimi |
| `showAttribution` | `boolean` | `true` | Atıf denetimi |
| `style` | `CSSProperties` | 400 px yükseklik | **`height` değerini buraya verin** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Temaya özgü stiller |
| `messages` | `Partial<MapMessages>` | İngilizce | Yerelleştirilmiş etiket ve durum metni |

Aksi belirtilmedikçe kapsayıcı 400 px yüksekliğindedir ve yükseklik ayrı bir prop yerine `style` içinde belirtilir.

## `<MapMarker>` {#mapmarker}

Varsayılan olarak tema uyumlu olan ve tamamen değiştirilebilen, bir koordinattaki konum iğnesi.

| Prop | Tür | Etki |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Konum |
| `color` | `string` | Dolgu rengi; varsayılan olarak temanın birincil rengidir |
| `children` | `ReactNode` | Varsayılan iğne yerine özel DOM |
| `popup` | `ReactNode` | Tıklandığında açılan açılır pencere (popup) gövdesi |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Varsayılan `bottom`; böylece iğne ucu koordinatın üzerinde durur |
| `interactive` | `boolean` | Varsayılan `true`. Dekoratif etiketler için `false` yapın: tıklamaların arkaya geçmesi için MapLibre işaretçi barındırıcısına `pointer-events: none` ve `inert` uygular, alt ağacı sekme sırasından ve erişilebilirlik ağacından kaldırır, açık tüm açılır pencereleri kapatır ve `onClick` işleyicisini devre dışı bırakır |
| `onClick` | `() => void` | Doğrudan tıklama işleyicisi |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="tr" />

## `<MapPointPicker>` {#mappointpicker}

Harita tıklaması, işaretçi sürüklemesi veya klavyeyle erişilebilen "Harita merkezini seç" eylemi üzerinden kontrollü koordinat seçimi. `labels` her seçici etiketini yerelleştirir. `selectionZoom` (varsayılan 10) bir nokta seçildikten sonraki odaklanmayı kontrol eder. `readOnly`, `showDetails`, `onClear` ve tiplendirilmiş `mapProps`, uygulamaya özel bir kopya oluşturmadan seçiciyi uyarlamanızı sağlar. Boylam antimeridyende sarılır; enlem [-90,90] aralığında doğrulanır. Mercator kamera sınırı, saklanan coğrafi koordinatı hiçbir zaman değiştirmez.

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

**Ters coğrafi kodlama (reverse geocoding) barındırıcı uygulamanın görevidir.** Seçici `geocodeResult` ve `geocodeLoading` değerlerini alır ve bunları işler; hangi arka uca soracağını bilmez ve bu bilinçli bir tercihtir — aksi halde bileşen tek bir uygulamanın RPC istemcisine bağımlı hale gelirdi.

<PrismExample example="map" deferred="true" hydrate="visible" locale="tr" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer`, noktalarını tek bir MapLibre daire (circle) katmanında çizer. Adlar için bir sembol (symbol) katmanı eklemek üzere `showLabels` özelliğini etkinleştirin. Her iki katman da aynı GeoJSON kaynağını kullanır.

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

Barındırıcı, genellikle bir Netron çağrısı olan bir sağlayıcı işlevi sağlar. Bileşenin kimlik doğrulama, sağlayıcı kimlik bilgileri veya genel hizmetler hakkında hiçbir bilgisi yoktur. Varsayılan `mode="submit"`, yalnızca açıkça gönderim yapıldıktan sonra istek gerçekleştirir; `mode="autocomplete"`, sağlayıcı izin verdiğinde gecikmeli (debounced) aramayı etkinleştirir. Yeni girdi önceki isteği iptal eder ve geç gelen yanıtlar mevcut sonuçların yerini alamaz. Sağlayıcı sıralaması korunur; geçersiz koordinatlar reddedilir.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Her sonuç `id`, `label` ve `point: { lng, lat }` alanlarına sahiptir. Genel (generic) sonuç türleri sağlayıcı üstverisini (metadata) korur. `labels`, `minLength`, `limit`, `debounceMs` ve `disabled` denetimi yapılandırır. Bekleyen aramaları sağlayıcı veya bağlam değişiklikleri arasında kapsamlandırmak için `searchKey` geçin (`searchKey` değiştiğinde devam eden istekler iptal edilir ve taslak metni korunurken öneriler temizlenir; tek başına yeni bir `search` işlev referansı gecikmeli aramayı iptal etmez veya yeniden başlatmaz). Kontrollü bir taslak için `inputValue` ve `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) kullanın; açık temizlemeleri (Temizle düğmesi veya liste kapalıyken Escape tuşu — hiçbir zaman taslak düzenlemelerinde, liste kapanmasında veya `searchKey` değişikliklerinde değil) gözlemlemek için `onClearSelection(place)` kullanın. Otomatik tamamlama, IME birleştirme (composition) sırasında duraklatılır ve odak kaybında (blur) durarak aynı sağlayıcıya ve sorgu metnine dönüldüğünde bile eski yanıtların yeniden görünmesini önlemek için bekleyen önerileri temizler. Hata, boş sonuç ve yükleme durumları birbirinden ayrıdır. Desteklendiğinde barındırıcı iptalleri kendi aktarım katmanına iletmelidir.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="tr" />

## Özel MapLibre katmanları ve koordinat yardımcıları {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` ayrıca `<Map>` içinde özel GeoJSON/vektör katmanları oluşturmak için `useMap`, `MapSource`, `MapLayer` ve `MapPopup` bileşenlerini ve `isMapPoint(value)` ile `normalizeMapPoint(point)` koordinat doğrulama yardımcılarını yeniden dışa aktarır.

## İlgili {#related}

- [Bileşen kataloğu](./components.md) — widget setinin geri kalanı.
- [Tema](./theme.md) — bu bileşenlerin okuduğu palet.
