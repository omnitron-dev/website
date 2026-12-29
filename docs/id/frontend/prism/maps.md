---
sidebar_position: 8
id: "id/frontend/prism/maps"
slug: "/id/docs/frontend/prism/maps"
title: "Peta"
description: "Peta MapLibre yang di-host sendiri, penanda, pemilih titik, dan lapisan cakupan."
locale: "id"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Peta {#maps}

Prism menyediakan komponen peta yang dapat digunakan kembali yang dibangun di atas `react-map-gl/maplibre`. Komponen ini mengikuti tema Prism, dan dirancang untuk platform yang menggunakan tile miliknya sendiri — Prism tidak membuat permintaan otomatis ke penyedia publik. Host bertanggung jawab atas setiap URL yang dirujuk oleh gaya, font, dan sumber tile miliknya.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Sumber tile sepenuhnya milik Anda {#the-tile-source-is-yours}

`<Map>` tidak pernah melakukan fallback ke penyedia tile yang di-host. Sebuah gaya harus berasal dari salah satu dari tiga sumber, sesuai urutan prioritas:

1. `styleUrl` menerima URL JSON gaya atau `StyleSpecification` inline.
2. `styles={{ light, dark }}` menyediakan gaya lengkap untuk kedua tema Prism.
3. Host dapat menyuntikkan `window.__MAP_STYLE_URL__` saat boot.

Gaya yang tidak ada akan menampilkan peringatan yang dapat dilokalkan. Indikator progres melacak pemuatan, dan peringatan melaporkan kesalahan sumber.

Mengimpor `@omnitron-dev/prism/components/map` tidak menarik `maplibre-gl` atau `pmtiles` pada waktu impor. Memasang `<Map>` yang telah dikonfigurasi akan memuat `maplibre-gl` dan `pmtiles` secara dinamis satu kali dan mendaftarkan `pmtiles://` sebelum membaca gayanya. Rujuk arsip PMTiles milik Anda yang disajikan melalui HTTP dari sumber vektor atau raster di dalam gaya. Jika Anda menyediakan prop `mapLib` kustom, daftarkan protokol apa pun yang diperlukan pada mesin tersebut sebelum memasang komponen.

## `<Map>` {#map}

| Prop | Tipe | Default | Efek |
| ---- | ---- | ------- | ---- |
| `styleUrl` | `string \| StyleSpecification` | konfigurasi host, lalu peringatan | Gaya vector tile |
| `viewport` | `Partial<MapViewport>` | — | Kamera terkontrol; pasangkan dengan `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | dunia, zoom 1 | Default saat tidak terkontrol |
| `onViewportChange` | `(next: MapViewport) => void` | — | Setiap drag, zoom, dan rotasi |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Klik pada kanvas |
| `showNavigation` | `boolean` | `true` | Kontrol zoom + kompas |
| `showScale` | `boolean` | `true` | Kontrol skala |
| `showAttribution` | `boolean` | `true` | Kontrol atribusi |
| `style` | `CSSProperties` | tinggi 400 px | **Berikan `height` di sini** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Gaya khusus tema |
| `messages` | `Partial<MapMessages>` | Bahasa Inggris | Teks label dan status yang dilokalkan |

Container memiliki tinggi 400 px kecuali Anda menentukan lain, dan tinggi diatur di `style` alih-alih di prop tersendiri.

## `<MapMarker>` {#mapmarker}

Sebuah pin pada suatu koordinat, bertema secara default dan dapat diganti sepenuhnya.

| Prop | Tipe | Efek |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | Posisi |
| `color` | `string` | Warna isi; default ke warna utama tema |
| `children` | `ReactNode` | DOM kustom sebagai pengganti pin default |
| `popup` | `ReactNode` | Isi popup, terbuka saat diklik |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | Default `bottom`, sehingga ujung pin berada tepat di koordinat |
| `interactive` | `boolean` | Default `true`. Atur `false` untuk label dekoratif: menerapkan `pointer-events: none` dan `inert` pada host penanda MapLibre agar klik diteruskan, menghapus subtree dari urutan tab dan pohon aksesibilitas, menutup popup yang sedang terbuka, dan menonaktifkan `onClick` |
| `onClick` | `() => void` | Handler klik |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="id" />

## `<MapPointPicker>` {#mappointpicker}

Pemilihan koordinat terkontrol melalui klik peta, seret penanda, atau aksi "Select map centre" yang dapat diakses dengan keyboard. `labels` melokalkan setiap label pemilih. `selectionZoom` (default 10) mengontrol fokus setelah memilih titik. `readOnly`, `showDetails`, `onClear`, dan `mapProps` yang bertipe menyesuaikan pemilih tanpa memerlukan salinan khusus aplikasi. Garis bujur melipat pada antimeridian; garis lintang divalidasi dalam rentang [-90,90]. Batas kamera Mercator tidak pernah mengubah koordinat geografis yang tersimpan.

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

**Reverse geocoding adalah tugas aplikasi host.** Pemilih menerima `geocodeResult` dan `geocodeLoading` lalu merendernya; komponen ini tidak mengetahui backend mana yang harus ditanya, dan hal ini disengaja — jika tidak, komponen akan membawa ketergantungan pada klien RPC milik satu aplikasi.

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

Host menyediakan fungsi penyedia, biasanya berupa panggilan Netron. Komponen tidak mengetahui autentikasi, kredensial penyedia, atau layanan publik. Mode default `mode="submit"` hanya melakukan permintaan setelah pengiriman eksplisit; `mode="autocomplete"` mengaktifkan pencarian ber-debounce jika diizinkan oleh penyedia. Input baru membatalkan permintaan sebelumnya, dan respons yang usang tidak dapat menggantikan hasil saat ini. Peringkat penyedia dipertahankan; koordinat yang tidak valid ditolak.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Setiap hasil memiliki `id`, `label`, dan `point: { lng, lat }`. Tipe hasil generik mempertahankan metadata penyedia. `labels`, `minLength`, `limit`, `debounceMs`, dan `disabled` mengonfigurasi kontrol ini. Berikan `searchKey` untuk membatasi cakupan pencarian yang tertunda di seluruh perubahan penyedia atau konteks (mengubah `searchKey` membatalkan permintaan yang sedang berjalan dan menghapus saran sambil mempertahankan teks draf; referensi fungsi `search` baru saja tidak membatalkan atau memulai ulang debounce). Gunakan `inputValue` dan `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) untuk draf terkontrol, dan `onClearSelection(place)` untuk mengamati penghapusan eksplisit (tombol Clear atau Escape saat daftar tertutup — tidak pernah pada pengeditan draf, penutupan daftar, atau perubahan `searchKey`). Autocomplete berhenti sementara selama komposisi IME dan berhenti saat kehilangan fokus, menghapus saran yang tertunda sehingga respons usang tidak dapat muncul kembali bahkan ketika kembali ke penyedia dan teks kueri yang sama. Kegagalan, hasil kosong, dan pemuatan dibedakan secara terpisah. Host sebaiknya meneruskan pembatalan ke transport-nya jika didukung.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="id" />

## Lapisan MapLibre kustom dan helper koordinat {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` juga mengekspor ulang `useMap`, `MapSource`, `MapLayer`, dan `MapPopup` untuk membangun overlay GeoJSON/vektor kustom di dalam `<Map>`, bersama helper validasi koordinat `isMapPoint(value)` dan `normalizeMapPoint(point)`.

## Terkait {#related}

- [Katalog komponen](./components.md) — sisa rangkaian widget lainnya.
- [Tema](./theme.md) — palet yang dibaca oleh komponen-komponen ini.
