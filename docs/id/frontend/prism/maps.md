---
sidebar_position: 8
id: "id/frontend/prism/maps"
slug: "/id/docs/frontend/prism/maps"
title: "Peta"
description: "Peta MapLibre yang di-host sendiri, penanda, pemilih titik, dan lapisan cakupan."
locale: "id"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# Peta {#maps}

Prism menyediakan komponen peta yang dapat digunakan kembali yang dibangun di atas `react-map-gl/maplibre`. Komponen ini mengikuti
tema Prism dan ditulis untuk platform yang tile-nya dikelola sendiri —
Prism tidak melakukan permintaan otomatis ke penyedia publik. Host bertanggung jawab
atas setiap URL yang dirujuk oleh gaya, font, dan sumber tile-nya.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Sumber tile adalah milik Anda {#the-tile-source-is-yours}

`<Map>` tidak pernah beralih (fallback) ke penyedia tile terkelola. Sebuah gaya harus berasal dari salah satu
dari tiga sumber, sesuai urutan prioritasnya:

1. `styleUrl` menerima URL JSON gaya atau `StyleSpecification` sebaris (inline).
2. `styles={{ light, dark }}` menyediakan gaya lengkap untuk kedua tema Prism.
3. Host dapat menyuntikkan `window.__MAP_STYLE_URL__` saat boot.

Gaya yang hilang menampilkan peringatan yang dapat dilokalkan. Indikator progres melacak pemuatan, dan peringatan melaporkan galat sumber.

Entri peta mendaftarkan `pmtiles://` sebelum membuat peta. Rujuk arsip PMTiles
Anda sendiri yang disajikan melalui HTTP dari sumber vektor atau raster di dalam gaya.

## `<Map>` {#map}

| Prop | Tipe | Default | Efek |
| ---- | ---- | ------- | ---- |
| `styleUrl` | `string \| StyleSpecification` | konfigurasi host, lalu peringatan | Gaya tile vektor |
| `viewport` | `Partial<MapViewport>` | — | Kamera terkendali; pasangkan dengan `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | dunia, zoom 1 | Default saat tidak terkendali |
| `onViewportChange` | `(next: MapViewport) => void` | — | Setiap seret, zoom, dan putar |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klik pada kanvas |
| `showNavigation` | `boolean` | `true` | Kontrol zoom + kompas |
| `showScale` | `boolean` | `true` | Kontrol skala |
| `showAttribution` | `boolean` | `true` | Kontrol atribusi |
| `style` | `CSSProperties` | tinggi 400 px | **Teruskan `height` di sini** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Gaya khusus tema |
| `messages` | `Partial<MapMessages>` | Bahasa Inggris | Teks label dan status terlokalisasi |

Kontainer memiliki tinggi 400 px kecuali Anda menentukan lain, dan tinggi dimasukkan ke dalam
`style` alih-alih sebagai prop tersendiri.

## `<MapMarker>` {#mapmarker}

Sebuah pin pada koordinat tertentu, bertema secara default dan dapat diganti sepenuhnya.

| Prop | Tipe | Efek |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | Posisi |
| `color` | `string` | Warna isi; default mengikuti warna utama tema |
| `children` | `ReactNode` | DOM kustom sebagai pengganti pin default |
| `popup` | `ReactNode` | Isi popup, dibuka saat diklik |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Default `bottom`, sehingga ujung pin tepat berada pada koordinat |
| `onClick` | `() => void` | Penangan klik-terus (click-through) |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="id" />

## `<MapPointPicker>` {#mappointpicker}

Pemilihan koordinat terkendali melalui klik peta, seret penanda, atau aksi
"Pilih pusat peta" yang dapat diakses dengan keyboard. `labels` melokalkan setiap label pemilih. `selectionZoom`
(default 10) mengendalikan fokus setelah memilih titik. `readOnly`, `showDetails`,
`onClear`, dan `mapProps` bertipe menyesuaikan pemilih tanpa perlu salinan khusus aplikasi.
Bujur membungkus pada antimeridian; lintang divalidasi dalam [-90,90]. Batas
kamera Mercator tidak pernah mengubah koordinat geografis yang tersimpan.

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

**Reverse geocoding adalah tugas aplikasi host.** Pemilih menerima
`geocodeResult` dan `geocodeLoading` lalu me-render-nya; ia tidak mengetahui backend mana
yang harus dihubungi, dan hal ini disengaja — jika tidak, komponen akan membawa
dependensi pada klien RPC satu aplikasi tertentu.

<PrismExample example="map" deferred="true" hydrate="visible" locale="id" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` menggambar titik-titiknya dalam satu lapisan lingkaran MapLibre. Aktifkan
`showLabels` untuk menambahkan lapisan simbol untuk nama. Kedua lapisan menggunakan sumber GeoJSON yang sama.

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

Palet default mencakup `active`, `pending`, `expired`, `disabled`, dan `retired`.
Gunakan `colorByStatus` untuk menambahkan atau menimpa warna. `radius` memiliki default 6 piksel pada setiap zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="id" />

## `<MapPlaceSearch>` {#mapplacesearch}

Host menyediakan fungsi penyedia, biasanya berupa panggilan Netron. Komponen
tidak mengetahui autentikasi, kredensial penyedia, atau layanan publik.
Default `mode="submit"` melakukan permintaan hanya setelah pengiriman eksplisit;
`mode="autocomplete"` mengaktifkan pencarian dengan debounce apabila penyedia mengizinkannya.
Input baru membatalkan permintaan sebelumnya, dan respons usang tidak dapat menggantikan
hasil saat ini. Peringkat penyedia dipertahankan; koordinat yang tidak valid ditolak.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Setiap hasil memiliki `id`, `label`, dan `point: { lng, lat }`. Tipe hasil generik
mempertahankan metadata penyedia. `labels`, `minLength`, `limit`, `debounceMs`, dan
`disabled` mengonfigurasi kontrol. Kegagalan, hasil kosong, dan pemuatan dibedakan dengan jelas.
Host harus meneruskan pembatalan ke transport-nya bila didukung.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="id" />

## Terkait {#related}

- [Katalog komponen](./components.md) — sisa kumpulan widget lainnya.
- [Tema](./theme.md) — palet yang dibaca oleh komponen ini.
