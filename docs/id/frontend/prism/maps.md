---
sidebar_position: 8
id: "id/frontend/prism/maps"
slug: "/id/docs/frontend/prism/maps"
title: "Peta"
description: "Peta MapLibre yang di-host sendiri, penanda, pemilih titik, dan lapisan cakupan."
locale: "id"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Peta {#maps}

Prism menyediakan komponen peta yang dapat digunakan kembali yang dibangun di atas `react-map-gl/maplibre`. Komponen ini mengikuti tema Prism, dan dirancang untuk platform yang mengelola tile miliknya sendiri — Prism tidak membuat permintaan otomatis ke penyedia publik. Host bertanggung jawab atas setiap URL yang dirujuk oleh style, font, dan sumber tile miliknya.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Sumber tile sepenuhnya milik Anda {#the-tile-source-is-yours}

`<Map>` tidak pernah beralih secara otomatis ke penyedia tile terkelola. Style harus berasal dari salah satu dari tiga sumber berikut, berdasarkan urutan prioritas:

1. `styleUrl` menerima URL JSON style atau `StyleSpecification` inline.
2. `styles={{ light, dark }}` menyediakan style lengkap untuk kedua tema Prism.
3. Host dapat menyuntikkan `window.__MAP_STYLE_URL__` saat boot.

Style yang hilang akan menampilkan peringatan yang dapat dilokalisasi. Indikator progres melacak proses pemuatan, dan peringatan melaporkan kesalahan sumber.

Mengimpor `@omnitron-dev/prism/components/map` tidak langsung menarik `maplibre-gl` atau `pmtiles` saat waktu impor. Melakukan mount pada `<Map>` yang telah dikonfigurasi akan memuat `maplibre-gl` dan `pmtiles` secara dinamis satu kali dan mendaftarkan `pmtiles://` sebelum membaca style-nya. Rujuk arsip PMTiles milik Anda sendiri yang disajikan melalui HTTP dari sumber vector atau raster di dalam style. Jika Anda memberikan prop `mapLib` kustom, daftarkan protokol apa pun yang diperlukan pada engine tersebut sebelum melakukan mount.

## `<Map>` {#map}

| Prop | Tipe | Default | Efek |
| ---- | ---- | ------- | ---- |
| `styleUrl` | `string \| StyleSpecification` | konfigurasi host, lalu peringatan | Style vector tile |
| `viewport` | `Partial<MapViewport>` | — | Kamera terkontrol; pasangkan dengan `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | dunia, zoom 1 | Default saat tidak terkontrol |
| `onViewportChange` | `(next: MapViewport) => void` | — | Setiap drag, zoom, dan rotasi |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klik pada kanvas |
| `showNavigation` | `boolean` | `true` | Kontrol zoom + kompas |
| `showScale` | `boolean` | `true` | Kontrol skala |
| `showAttribution` | `boolean` | `true` | Kontrol atribusi |
| `style` | `CSSProperties` | tinggi 400 px | **Berikan `height` di sini** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Style khusus tema |
| `messages` | `Partial<MapMessages>` | Bahasa Inggris | Teks label dan status yang dilokalisasi |

Kontainer memiliki tinggi 400 px kecuali Anda menentukan sebaliknya, dan tinggi dimasukkan ke dalam `style` alih-alih menggunakan prop tersendiri.

## `<MapMarker>` {#mapmarker}

Pin pada koordinat tertentu, bertema secara default dan dapat diganti sepenuhnya.

| Prop | Tipe | Efek |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | Posisi |
| `color` | `string` | Warna isi; default ke warna primer tema |
| `children` | `ReactNode` | DOM kustom sebagai pengganti pin default |
| `popup` | `ReactNode` | Isi popup, terbuka saat diklik |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Default `bottom`, sehingga ujung pin tepat berada di koordinat |
| `interactive` | `boolean` | Default `true`. Setel ke `false` untuk label dekoratif: menerapkan `pointer-events: none` dan `inert` pada host penanda MapLibre sehingga klik dapat menembus, menghapus subtree dari urutan tab dan pohon aksesibilitas, menutup popup yang sedang terbuka, dan menonaktifkan `onClick` |
| `onClick` | `() => void` | Penangan klik tembus |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="id" />

## `<MapPointPicker>` {#mappointpicker}

Pemilihan koordinat terkontrol melalui klik peta, seret penanda, atau tindakan "Select map centre" yang dapat diakses dengan keyboard. `labels` melokalisasi setiap label pemilih. `selectionZoom` (default 10) mengontrol fokus setelah memilih titik. `readOnly`, `showDetails`, `onClear`, dan `mapProps` yang bertipe menyesuaikan pemilih tanpa memerlukan salinan khusus aplikasi. Garis bujur membungkus pada antimeridian; garis lintang divalidasi dalam [-90,90]. Batas kamera Mercator tidak pernah mengubah koordinat geografis yang disimpan. Dalam proyeksi `globe` dan `vertical-perspective`, klik atau seretan penanda di luar bola bumi yang terlihat (langit) akan ditolak — seretan yang tidak valid mempertahankan offset pegangan dan mengembalikan ke `value` sebelumnya (menggunakan `map.isPointOnSurface` bila tersedia atau pemeriksaan reproyeksi piksel CSS).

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

**Reverse geocoding adalah tugas aplikasi host.** Pemilih menerima `geocodeResult` dan `geocodeLoading` lalu merendernya; komponen ini tidak mengetahui backend mana yang harus dihubungi, dan hal itu disengaja — jika tidak, komponen ini akan membawa ketergantungan pada klien RPC satu aplikasi tertentu.

<PrismExample example="map" deferred="true" hydrate="visible" locale="id" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` menggambar titik-titiknya dalam satu lapisan lingkaran MapLibre. Aktifkan `showLabels` untuk menambahkan lapisan simbol bagi nama. Kedua lapisan menggunakan sumber GeoJSON yang sama.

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

Palet default mencakup `active`, `pending`, `expired`, `disabled`, dan `retired`. Gunakan `colorByStatus` untuk menambahkan atau menimpa warna. `radius` memiliki nilai default 6 piksel pada setiap tingkat zoom.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="id" />

## `<MapPlaceSearch>` {#mapplacesearch}

Host menyediakan fungsi penyedia, biasanya berupa panggilan Netron. Komponen ini tidak memiliki pengetahuan tentang autentikasi, kredensial penyedia, atau layanan publik. Mode default `mode="submit"` melakukan permintaan hanya setelah pengiriman eksplisit; `mode="autocomplete"` mengaktifkan pencarian ber-debounce ketika penyedia mengizinkannya. Input baru membatalkan permintaan sebelumnya, dan respons yang usang tidak dapat menggantikan hasil saat ini. Peringkat dari penyedia dipertahankan; koordinat yang tidak valid ditolak.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Setiap hasil memiliki `id`, `label`, dan `point: { lng, lat }`. Tipe hasil generik mempertahankan metadata penyedia. `labels`, `minLength`, `limit`, `debounceMs`, dan `disabled` mengonfigurasi kontrol. Berikan `searchKey` untuk membatasi cakupan pencarian yang tertunda di seluruh perubahan penyedia atau konteks (mengubah `searchKey` akan membatalkan permintaan yang sedang berjalan dan menghapus saran sambil mempertahankan teks draf; referensi fungsi `search` baru saja tidak membatalkan atau memulai ulang debounce). Gunakan `inputValue` dan `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) untuk draf terkontrol, dan `onClearSelection(place)` untuk mengamati penghapusan eksplisit (tombol Clear atau Escape saat daftar tertutup — tidak pernah terjadi pada pengeditan draf, penutupan daftar, atau perubahan `searchKey`). Autocomplete dijeda selama komposisi IME dan berhenti saat blur, menghapus saran yang tertunda sehingga respons usang tidak dapat muncul kembali bahkan saat kembali ke penyedia dan teks kueri yang sama. Kegagalan, hasil kosong, dan pemuatan dibedakan secara jelas. Host harus meneruskan pembatalan ke transport-nya bila didukung.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="id" />

## Penempatan label peta (`placeMapLabels` & `placeMapLabelsOnMap`) {#map-label-placement}

Untuk memosisikan label peta yang diurutkan berdasarkan prioritas dalam piksel CSS tanpa saling tumpang tindih satu sama lain atau dengan kontrol MapLibre, impor `placeMapLabels` dan `placeMapLabelsOnMap` (serta `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) dari `@omnitron-dev/prism/components/map` (atau `@omnitron-dev/prism/components`):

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

## Lapisan MapLibre kustom dan helper koordinat {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` juga mengekspor ulang `useMap`, `MapSource`, `MapLayer`, dan `MapPopup` untuk membangun overlay GeoJSON/vector kustom di dalam `<Map>`, bersama helper validasi koordinat `isMapPoint(value)` dan `normalizeMapPoint(lng, lat)`.

## Terkait {#related}

- [Katalog komponen](./components.md) — sisa set widget lainnya.
- [Tema](./theme.md) — palet yang dibaca oleh komponen-komponen ini.
