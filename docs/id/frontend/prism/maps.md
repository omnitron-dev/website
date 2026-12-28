---
sidebar_position: 8
id: "id/frontend/prism/maps"
slug: "/id/docs/frontend/prism/maps"
title: "Peta"
description: "Peta MapLibre yang di-host sendiri, penanda, pemilih titik, dan lapisan cakupan."
locale: "id"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Peta {#maps}

Prism menyediakan komponen peta yang dapat digunakan kembali yang dibangun di atas `react-map-gl/maplibre`. Komponen ini mengikuti tema Prism dan ditulis untuk platform yang memiliki tile sendiri — Prism tidak membuat permintaan otomatis ke penyedia publik mana pun. Host bertanggung jawab atas setiap URL yang dirujuk oleh style, font, dan sumber tile miliknya.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Sumber tile sepenuhnya milik Anda {#the-tile-source-is-yours}

`<Map>` tidak pernah melakukan fallback ke penyedia tile yang di-host pihak lain. Sebuah style harus berasal dari salah satu dari tiga sumber berikut, sesuai urutan prioritasnya:

1. `styleUrl` menerima URL style JSON atau `StyleSpecification` inline.
2. `styles={{ light, dark }}` menyediakan style lengkap untuk kedua tema Prism.
3. Host dapat menyuntikkan `window.__MAP_STYLE_URL__` saat boot.

Style yang tidak ditemukan akan menampilkan peringatan yang dapat dilokalisasi. Indikator progres melacak proses pemuatan, dan pesan peringatan melaporkan galat sumber.

Entri peta mendaftarkan `pmtiles://` sebelum membuat peta. Rujuk arsip PMTiles Anda sendiri yang disajikan melalui HTTP dari sumber vektor atau raster di dalam style.

## `<Map>` {#map}

| Prop | Tipe | Bawaan | Efek |
| ---- | ---- | ------ | ---- |
| `styleUrl` | `string \| StyleSpecification` | konfigurasi host, lalu peringatan | Style tile vektor |
| `viewport` | `Partial<MapViewport>` | — | Kamera terkontrol; pasangkan dengan `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | dunia, zoom 1 | Nilai bawaan saat tidak terkontrol |
| `onViewportChange` | `(next: MapViewport) => void` | — | Setiap penggeseran, zoom, dan rotasi |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klik pada kanvas |
| `showNavigation` | `boolean` | `true` | Kontrol zoom + kompas |
| `showScale` | `boolean` | `true` | Kontrol skala |
| `showAttribution` | `boolean` | `true` | Kontrol atribusi |
| `style` | `CSSProperties` | tinggi 400 px | **Teruskan `height` di sini** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style khusus tema |
| `messages` | `Partial<MapMessages>` | Bahasa Inggris | Teks label dan status yang dilokalisasi |

Kontainer memiliki tinggi 400 px kecuali Anda menentukan sebaliknya, dan tinggi diteruskan ke dalam `style`, bukan sebagai prop tersendiri.

## `<MapMarker>` {#mapmarker}

Pin pada sebuah koordinat, mengikuti tema secara bawaan dan dapat diganti sepenuhnya.

| Prop | Tipe | Efek |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | Posisi |
| `color` | `string` | Warna isi; bawaannya warna primer tema |
| `children` | `ReactNode` | DOM kustom sebagai pengganti pin bawaan |
| `popup` | `ReactNode` | Isi popup, dibuka saat diklik |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Bawaannya `bottom`, sehingga ujung pin tepat berada di koordinat |
| `onClick` | `() => void` | Penangan klik |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="id" />

## `<MapPointPicker>` {#mappointpicker}

Pemilihan koordinat terkontrol melalui klik peta, seret penanda, atau tindakan "Select map centre" yang dapat diakses dengan keyboard. `labels` melokalisasi setiap label pemilih. `selectionZoom` (bawaan 10) mengontrol fokus setelah memilih titik. `readOnly`, `showDetails`, `onClear`, dan `mapProps` yang bertipe menyesuaikan pemilih tanpa memerlukan salinan khusus aplikasi. Bujur melingkar di antimeridian; lintang divalidasi dalam rentang [-90,90]. Batas kamera Mercator tidak pernah mengubah koordinat geografis yang disimpan.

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

**Reverse geocoding adalah tugas aplikasi host.** Pemilih menerima `geocodeResult` dan `geocodeLoading` lalu merendernya; komponen ini tidak mengetahui backend mana yang harus dihubungi, dan hal ini memang disengaja — jika tidak, komponen akan membawa dependensi pada klien RPC milik satu aplikasi saja.

<PrismExample example="map" deferred="true" hydrate="visible" locale="id" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` menggambar titik-titiknya dalam satu lapisan lingkaran MapLibre. Aktifkan `showLabels` untuk menambahkan lapisan simbol bagi nama-nama. Kedua lapisan menggunakan sumber GeoJSON yang sama.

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

Palet bawaan mencakup `active`, `pending`, `expired`, `disabled`, dan `retired`. Gunakan `colorByStatus` untuk menambahkan atau menimpa warna. `radius` secara bawaan berukuran 6 piksel pada setiap tingkat zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="id" />

## `<MapPlaceSearch>` {#mapplacesearch}

Host menyediakan fungsi penyedia, biasanya berupa panggilan Netron. Komponen ini tidak mengetahui tentang autentikasi, kredensial penyedia, atau layanan publik. Mode bawaan `mode="submit"` melakukan permintaan hanya setelah pengiriman eksplisit; `mode="autocomplete"` mengaktifkan pencarian dengan debounce apabila penyedia mengizinkannya. Input baru membatalkan permintaan sebelumnya, dan respons yang usang tidak dapat menggantikan hasil saat ini. Peringkat dari penyedia tetap dipertahankan; koordinat yang tidak valid akan ditolak.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Setiap hasil memiliki `id`, `label`, dan `point: { lng, lat }`. Tipe hasil generik mempertahankan metadata penyedia. `labels`, `minLength`, `limit`, `debounceMs`, dan `disabled` mengonfigurasi kontrol ini. Status gagal, hasil kosong, dan sedang memuat dibedakan secara jelas. Host sebaiknya meneruskan pembatalan ke transport-nya jika didukung.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="id" />

## Lapisan MapLibre kustom dan helper koordinat {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` juga mengekspor ulang `useMap`, `MapSource`, `MapLayer`, dan `MapPopup` untuk membangun overlay GeoJSON/vektor kustom di dalam `<Map>`, bersama dengan helper validasi koordinat `isMapPoint(value)` dan `normalizeMapPoint(point)`.

## Terkait {#related}

- [Katalog komponen](./components.md) — komponen widget lainnya.
- [Tema](./theme.md) — palet yang dibaca oleh komponen-komponen ini.
