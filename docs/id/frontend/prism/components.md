---
sidebar_position: 2
id: "id/frontend/prism/components"
slug: "/id/docs/frontend/prism/components"
title: "Katalog komponen"
description: "Referensi per komponen untuk widget di Prism."
locale: "id"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Katalog komponen {#components-catalog}

Pilih tugas, coba contohnya, lalu buka **Source code** untuk memeriksa kode TypeScript-nya.
Referensi ini tetap tersedia meskipun JavaScript dinonaktifkan.

| Tugas | Buka |
| --- | --- |
| Menjelaskan error atau menampilkan progres | [Status dan umpan balik](#status--feedback) |
| Menawarkan muat ulang tanpa kehilangan draf | [Pemberitahuan pembaruan](#update-notices) |
| Menyajikan rekaman data | [Tampilan data](#data-display) |
| Berpindah antar layar | [Navigasi](#navigation) |
| Mengumpulkan input | [Formulir](#input--form) |
| Mengatur tata letak halaman | [Utilitas tata letak](#layout--utility) atau [tata letak halaman](./layouts.md) |
| Menyusun ruang kerja dokumen | [Tata letak dokumen](#doclayout) atau [ruang kerja riset](./research.md) |

Gunakan [blok](./blocks.md) untuk bagian layar yang lengkap.
Periksa [impor](#per-component-subpaths) dan [perilaku keyboard](#accessibility--across-the-catalog)
sebelum mengintegrasikan komponen.

## Status & umpan balik {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Contoh ini dimulai dalam keadaan valid. Pilih **Show validation error** untuk memeriksa
`FormAlert`; pesan tersebut merupakan bagian dari contoh ini.

<PrismExample example="alert" hydrate="visible" locale="id" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Menentukan ikon + warna |
| `title` | `ReactNode` | — | Baris pembuka tebal |
| `onClose` | `() => void` | — | Merender tombol tutup |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Bobot visual |
| `icon` | `ReactNode \| false` | (diturunkan) | Penimpaan (atau `false` untuk menyembunyikan) |
| `closable` | `boolean` | `false` | Menampilkan tombol tutup |

**`<FormAlert>`** adalah komponen kanonis untuk error formulir **inline** —
toast/snackbar dicadangkan untuk kejadian latar belakang sementara.
Komponen ini menggunakan `severity="error"` secara default; teruskan pesan sebagai
**children** (tidak ada prop `error`). Pasangkan dengan
`react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Pemberitahuan pembaruan {#update-notices}

Pastikan editor tetap terpasang saat build baru tiba. Buat satu monitor per
aplikasi dan render pemberitahuannya di atas router. Pembaca status merupakan milik
aplikasi Anda. Pada contoh ini server menerbitkan `{ "version": "…" }`
di `/build.json` dan HTML berisi `<meta name="build">` yang cocok.

```tsx
import {
  createUpdateMonitor, UpdateNotice, useUpdateMonitor,
} from '@omnitron-dev/prism/components/alert';

const updates = createUpdateMonitor<void>({
  async read(signal) {
    const loaded = document.querySelector<HTMLMetaElement>('meta[name="build"]')?.content;
    if (!loaded) return null;
    const response = await fetch('/build.json', { signal, cache: 'no-store' });
    if (!response.ok || response.redirected) return null;
    const value = await response.json();
    if (typeof value?.version !== 'string' || !value.version.trim()) return null;
    return { kind: value.version === loaded ? 'current' : 'available', data: undefined };
  },
});

export function BuildBanner() {
  const { kind } = useUpdateMonitor(updates);
  if (kind !== 'available' && kind !== 'load-error') return null;
  return (
    <UpdateNotice kind={kind}
      action={<button type="button" onClick={() => window.location.reload()}>Reload</button>}>
      {kind === 'available' ? 'A new build is available.' : 'A resource could not load.'}
      {' Save your edits before reloading.'}
    </UpdateNotice>
  );
}
```

Pembaca di atas hanya membandingkan ID build. Untuk pemeliharaan, gunakan endpoint
status tepercaya yang secara eksplisit mengotorisasi atau mengakhiri penahanan. Tentukan cara
menampilkan setiap state sebelum mengaktifkan respons pemblokiran.

| Snapshot | Yang dilihat pengguna | Kapan berubah |
| --- | --- | --- |
| `current` | Tidak ada pemberitahuan | Juga merupakan snapshot awal server, sebelum pembacaan pertama. |
| `scheduled` | Pengumuman non-pemblokiran | `checkAt` opsional dalam milidetik epoch meminta pembacaan ulang. Mencapainya tidak dapat memulai penahanan. |
| `holding` | Modal dengan `title` wajib | Status terverifikasi atau `updates.hold(data)` setelah penolakan pemeliharaan terautentikasi. |
| `unconfirmed` | Pemberitahuan pemblokiran tetap terbuka | Pembacaan gagal atau konektivitas terputus saat sedang menahan. Tawarkan `updates.refresh()`. |
| `available` / `load-error` | Pemberitahuan non-pemblokiran dengan aksi yang Anda sediakan | Build berbeda atau error preload Vite. Error resource saja tidak dapat membuktikan adanya pembaruan. |

`useUpdateMonitor` memulai dan melepas observer bersama komponennya.
Interval default-nya adalah 60 detik pada kondisi normal dan 5 detik saat diblokir.
Pembacaan mengalami timeout setelah 5 detik. Tab yang tersembunyi atau offline menghentikan polling dan
memeriksa lagi saat kembali aktif. Pembacaan yang gagal saja tidak dapat menghapus penahanan. Pertahankan
formulir tetap terpasang di balik modal. Tombol Escape dan klik backdrop tidak dapat menutupnya.
Monitor tidak pernah memuat ulang tab atau mencoba ulang operasi pengguna.
Lihat cara [Console menangani rute yang gagal](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` juga mengekspor `<NotificationCenter>`, dialog
notifikasi yang dapat diakses dengan keyboard yang digunakan oleh Console dan ruang kerja
riset kolaboratif. Membuka dialog tidak pernah menandai item sebagai sudah dibaca secara otomatis;
host menyediakan `items: NotificationCenterItem[]` yang telah diotorisasi dan dipaginasi,
`unreadCount`, state filter `unreadOnly`, callback `onOpenItem`, `onMarkRead`, serta
`onMarkAllRead` opsional.

```tsx
import { NotificationCenter, type NotificationCenterItem } from '@omnitron-dev/prism/components/alert';

export function InboxDialog({ open, onClose, items }: {
  open: boolean;
  onClose: () => void;
  items: NotificationCenterItem[];
}) {
  return (
    <NotificationCenter
      open={open}
      onOpenChange={(next) => { if (!next) onClose(); }}
      unreadCount={items.filter((i) => !i.read).length}
      unreadOnly={false}
      onUnreadOnlyChange={() => {}}
      items={items}
      onOpenItem={() => {}}
      onMarkRead={() => {}}
    />
  );
}
```

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="id" />

Notifikasi global sementara. `<PrismProvider>` **tidak** memasang
host snackbar secara otomatis — bungkus aplikasi Anda dengan `<SnackbarProvider>` (dari
`@omnitron-dev/prism/components/snackbar` atau `@omnitron-dev/prism`) sebelum
memanggil `useSnackbar()`:

```tsx
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { Button } from '@omnitron-dev/prism/ui';

function CopyButton({ text }: { text: string }) {
  const { show } = useSnackbar();
  return (
    <Button onClick={() => {
      navigator.clipboard.writeText(text);
      show({ message: 'Copied', severity: 'success', duration: 2_000 });
    }}>
      Copy
    </Button>
  );
}

export function CopyPanel({ text }: { text: string }) {
  return (
    <SnackbarProvider maxSnackbars={3} defaultDuration={4_000}>
      <CopyButton text={text} />
    </SnackbarProvider>
  );
}
```

| Prop | Tipe | Default |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` juga mengekspos pintasan `success` / `error` / `warning` /
`info` / `close`. Konfigurasikan `defaultDuration`, `defaultPosition`,
`maxSnackbars`, dan `sx` pada `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="id" />

`<ConfirmDialog>` adalah komponen terkontrol — teruskan `open` /
`onClose` / `onConfirm` (tidak ada hook `useConfirmDialog`):

```tsx
import { ConfirmDialog } from '@omnitron-dev/prism';

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button color="error" onClick={() => setOpen(true)}>Delete</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onDelete}
        title="Delete project?"
        content="This cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Keep"
        confirmColor="error"
      />
    </>
  );
}
```

`onConfirm` dapat bersifat async — teruskan `loading` untuk menampilkan spinner
selama prosesnya selesai. Preset `<DeleteDialog>` juga ikut diekspor.

Untuk tinjauan operasional yang panjang ketika judul dan tombol keputusan harus tetap
terlihat saat menggulir bukti, `@omnitron-dev/prism/components/confirm-dialog`
juga mengekspor `<ReviewDialog>`:

```tsx
import { ReviewDialog } from '@omnitron-dev/prism/components/confirm-dialog';
import { Button } from '@omnitron-dev/prism/ui';

export function StopReview({ open, onClose, onConfirm }: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ReviewDialog
      open={open}
      title="Review stop plan"
      onClose={onClose}
      actions={<Button variant="contained" onClick={onConfirm}>Confirm</Button>}
    >
      <p>Inspect retained containers and digest before approving.</p>
    </ReviewDialog>
  );
}
```

Abaikan `onClose` ketika tinjauan tidak dapat ditutup dengan aman; fokus kembali ke
pemicu setelah keluar melalui `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="id" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Tooltip MUI standar dengan integrasi tema Prism. Bungkus
satu elemen anak saja (bukan fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="id" />

Bilah pemuatan layar penuh — penggunaan umumnya adalah fallback Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Teruskan `portal` untuk merender melalui portal, atau timpa
indikator progres melalui `slots.progress` / `slotProps.progress`.
`SplashScreen` (layar penuh bermerek) dan `Spinner` (inline) juga
turut diekspor.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="id" />

Placeholder beranimasi saat data dimuat.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` membungkus Skeleton milik MUI (`variant`: `text` /
`circular` / `rectangular`). Untuk placeholder komposit, gunakan
ekspor khusus `<CardSkeleton>` dan `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="id" />

Kartu empty-state yang ramah. Gunakan pada setiap daftar yang mungkin kosong.

```tsx
import { EmptyContent } from '@omnitron-dev/prism';

{items.length === 0 ? (
  <EmptyContent
    title="No projects yet"
    description="Create your first project to get started."
    action={<Button onClick={onCreate}>Create project</Button>}
    icon={<FolderIcon />}
  />
) : (
  <ItemList items={items} />
)}
```

`illustration` dan `icon` sama-sama menerima `ReactNode` (tidak ada
ilustrasi bernama bawaan). `icon` dirender di dalam
pembungkus bulat berwarna; `illustration` dirender apa adanya.
`SearchEmptyContent` dan `LoadingEmptyContent` adalah varian
preset.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="id" />

`fallback` menerima satu objek `FallbackProps`
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`):

```tsx
import { ErrorBoundary } from '@omnitron-dev/prism';

<ErrorBoundary
  fallback={({ error, resetErrorBoundary }) =>
    <ErrorScreen error={error} onReset={resetErrorBoundary} />}
  onError={(error, errorInfo) => reportToSentry(error, errorInfo)}
  resetKeys={[location.pathname]}
>
  <Outlet />
</ErrorBoundary>
```

Menangkap error render sinkron. Tidak menangkap error async / event-handler —
error tersebut diteruskan ke global window error handler.
Abaikan `fallback` untuk menggunakan layar error bawaan (dengan detail
stack mode pengembangan).

Tempatkan route boundary di sekitar outlet dan pertahankan editor persisten
di luarnya. Jika nilai `resetKeys` baru menyebabkan kegagalan, boundary akan
menampilkan fallback satu kali. Perubahan berikutnya pada key akan mereset
fallback yang sudah terlihat. Hal ini mencegah percobaan ulang rute yang gagal selama
pembaruan yang sama.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="id" />

```tsx
import { LinearProgress, CircularProgress, ProgressBar, CountdownRing }
  from '@omnitron-dev/prism';

<>
  <ProgressBar segments={[{ value: 75, color: 'success' }, { value: 25, color: 'info' }]} />
  <LinearProgress />
  <CircularProgress variant="determinate" value={50} />
  <CountdownRing deadline={expiresAt} totalMs={30_000} />
</>
```

Varian linear dan sirkular; mode determinate dan indeterminate.
(Tidak ada satu ekspor `<Progress>` tunggal — pilih komponen
spesifiknya.)

`CountdownRing` menghitung mundur menuju sebuah **tenggat waktu** (`Date` atau string
ISO), bukan untuk durasi: komponen ini bertahan melewati remount dan
tab latar belakang, yang keduanya sering salah ditangani oleh timer durasi.
`totalMs` hanyalah penyebut untuk fraksi terisi — abaikan
jika ingin cincin dimulai dalam keadaan penuh. Komponen ini beralih ke `warningColor` di bawah
`warningThresholdMs` dan ke `expiredColor` setelah melewati tenggat waktu.

## Tampilan data {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="id" />

```tsx
import { Card, StatCard } from '@omnitron-dev/prism';

<Card title="Active users" subheader="last 30 days">
  <Typography variant="h3">1,234</Typography>
</Card>

<Card
  variant="outlined"
  title="Project Alpha"
  headerAction={<IconButton><MoreIcon /></IconButton>}
  actions={<Button>Open</Button>}
>
  <Typography variant="body2">Last updated 2 hours ago</Typography>
</Card>

{/* Pre-composed stat tile: */}
<StatCard label="Revenue" value="$48,200" change={12.5} />
```

`StatCard` menerima `label` dan `value` (keduanya wajib), ditambah
`change` (persentase, dirender dengan arah), `icon`,
`color`, `subtitle`, dan `loading`. Komponen ini memperluas
`Omit<CardProps, 'children'>`, sehingga `title` adalah prop yang valid —
diwarisi dari `Card` — tetapi prop tersebut merupakan *header kartu*, bukan
statistiknya. Tile yang diberi `title` dan `total` akan merender header dengan
statistik kosong di bawahnya, itulah sebabnya pasangan yang salah tidak terlihat
rusak sekilas. Pada kontainer sempit, `StatCard` menggunakan container query
inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
saat `icon` diberikan): kolom teks membungkus baris dengan rapi (`minWidth: 0`,
`overflowWrap: 'anywhere'`), skeleton pemuatan dibatasi pada `maxWidth: '100%'`, dan
pembungkus `icon` dekoratif (`aria-hidden="true"`) disembunyikan secara otomatis di bawah
`10rem`.

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Bobot visual |
| `title` | `ReactNode` | — | Judul header kartu |
| `subheader` | `ReactNode` | — | Subjudul header kartu |
| `headerAction` | `ReactNode` | — | Slot header kanan atas |
| `actions` | `ReactNode` | — | Baris aksi footer |
| `disablePadding` | `boolean` | `false` | Hapus padding konten |

Card memperluas `Card` milik MUI, sehingga prop MUI (`onClick`, `elevation`,
`sx`, …) diteruskan langsung. `CardSection` dan `StatCard` juga
diekspor. Kartu biasanya disusun di dalam `<Grid>` — `<Card>`
sendiri tidak menangani tata letak.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="id" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ------- |
| `src` | `string` | — | URL gambar; fallback ke inisial |
| `name` | `string` | — | Digunakan untuk inisial + teks alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Titik indikator status |
| `badge` | `ReactNode` | — | Badge sudut (mis. jumlah) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Fallback bersifat **deterministik** — nama yang sama selalu menghasilkan
warna + inisial yang sama, sehingga pengguna dapat diidentifikasi secara visual
bahkan tanpa foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="id" />

`<Badge>` membungkus MUI Badge (gunakan `badgeContent` / `variant="dot"`).
Untuk overlay hitungan, helper `<CountBadge>` (dengan `count` /
`max`) lebih ergonomis; `<StatusDot>` merender titik status
mandiri:

```tsx
import { Badge, CountBadge, StatusDot }
  from '@omnitron-dev/prism';

<Badge badgeContent={5}>
  <NotificationsIcon />
</Badge>

<Badge variant="dot" color="error">
  <Avatar src={src} />
</Badge>

<CountBadge count={150} max={99}>
  <ShoppingCartIcon />
</CountBadge>

<StatusDot status="online" pulse />
```

`max` membatasi nilai tampilan dengan akhiran `+` (`99+`);
`variant="dot"` menampilkan titik warna tanpa angka.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="id" />

Tabel tingkat rendah. Untuk sebagian besar tabel aplikasi, lebih disarankan menggunakan
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) atau
`<AdminDataTable>` (diekspor ulang dari `components/admin-filters`)
yang menambahkan pemfilteran, pengurutan, paginasi, dan aksi baris.

`<Table>` digerakkan oleh konfigurasi — teruskan `columns` + `data` (bukan
komposisi `<TableRow>` / `<TableCell>` bergaya MUI):

```tsx
import { Table } from '@omnitron-dev/prism';

type UserRow = { id: string; name: string; email: string; karma: number };
declare const users: UserRow[];

<Table<UserRow>
  rowKey="id"
  data={users}
  columns={[
    { id: 'name', label: 'Name' },
    { id: 'email', label: 'Email' },
    { id: 'karma', label: 'Karma', align: 'right',
      render: (u) => u.karma },
  ]}
/>
```

Mulai Prism 0.4.13, atur `rowHeader: true` pada kolom yang mengidentifikasi setiap rekaman. Sel-selnya menjadi header baris asli, sehingga pembaca layar dapat mengidentifikasi rekaman saat membaca pengukuran di kolom lain.
Komponen ini juga mendukung prop `selectable`, `sortable`, `paginated`,
dan `loading` (lihat `TableProps`). Baik `Table` maupun `AdminDataTable` menggunakan
`TableViewport` yang terbatas dan dapat difokuskan dengan keyboard beserta `scrollLabel` yang dapat dilokalkan.
Paginasi tetap berada di luar area gulir dan menyesuaikan lebar kontainer;
`maxHeight` membatasi baris. Sel header sticky menggunakan permukaan tema yang buram (opaque).
Baris dengan `onRowClick` menerima Enter dan Space saat baris itu sendiri difokuskan;
event keyboard dari kontrol bersarang mempertahankan perilaku aslinya.

Gunakan `TableColumn.minWidth` atau `sx` milik tabel agar kolom mudah dibaca.
`AdminDataTable` menerima `minWidth` untuk tabel dan `ColumnDef.minWidth` untuk
masing-masing kolom. Untuk tabel MUI yang dikomposisikan, gunakan kembali viewport yang sama secara langsung:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Biarkan paginasi berada di luar `TableViewport`. Komponen tersebut menyediakan area gulir, bukan data
baris, pengurutan, atau implementasi paginasi kedua.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="id" />

Pembungkus ApexCharts dengan default yang sadar tema.

```tsx
import { Chart, useChart } from '@omnitron-dev/prism/components/chart';

function CpuChart({ series }: { series: TimeSeries[] }) {
  const options = useChart({
    chart:   { type: 'area', stacked: true },
    xaxis:   { type: 'datetime' },
    yaxis:   { labels: { formatter: (v) => `${v}%` } },
    legend:  { position: 'top' },
  });

  return <Chart options={options} series={series} type="area" height={320} />;
}
```

`useChart` menggabungkan penimpaan Anda ke dalam default bertema Prism
(warna, garis kisi, tooltip, font). Selalu gunakan `useChart`
alih-alih meneruskan opsi ApexCharts mentah — ini menjaga konsistensi
tema.

Titik masuk mandiri `components/chart` menjaga grafik tetap terpisah dari barrel
komponen utama aplikasi. Pustaka plotting dimuat secara lazy. Tinggi numerik mencadangkan
ruang plot selama pemuatan; pembungkus dapat menyusut di dalam ruang kerja flex/grid.
Tooltip dan legenda mewarisi tema aktif, termasuk prefiks variabel CSS
kustom. `prefers-reduced-motion` menonaktifkan animasi meskipun pemanggil mengaktifkannya.

Untuk deret waktu operasional, gunakan garis lurus, satuan eksplisit, dan label waktu
lokal/UTC. `{ x, y: null }` merepresentasikan sampel yang hilang; jangan menggantinya dengan nol atau menghubungkan
celah yang panjang. Sediakan nama yang aksesibel (`role="img"`, `aria-label`) dan alternatif
tabular saat nilai pasti menjadi penting. Kontrol pemilihan harus berupa tombol biasa
yang dapat dioperasikan dengan keyboard di luar gambar. `ChartLegends` membungkus label yang panjang.

Nilai `type` yang didukung: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Tidak ada tipe `column` — gunakan `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="id" />

Slide diteruskan sebagai **children** (bukan prop array `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tipe | Default |
| ---- | ---- | ------- |
| `children` | `ReactNode` (slide) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | — |
| `pauseOnHover` | `boolean` | — |
| `loop` | `boolean` | — |
| `dots` | `boolean` | — |
| `arrows` | `boolean` | — |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | — |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="id" />

Kendalikan state buka/indeks dengan `useLightbox`, lalu sebarkan
`getLightboxProps()` ke `<Lightbox>` (yang menerima array
`slides`). Tidak ada prop `controller`:

```tsx
import { Lightbox, useLightbox } from '@omnitron-dev/prism';

function Gallery({ images }: { images: string[] }) {
  const lightbox = useLightbox({ totalSlides: images.length });
  const slides = images.map((src) => ({ src }));
  return (
    <>
      {images.map((src, i) => (
        <img key={src} src={src} onClick={() => lightbox.onOpen(i)} />
      ))}
      <Lightbox slides={slides} {...lightbox.getLightboxProps()} />
    </>
  );
}
```

Navigasi keyboard (panah, Esc), kontrol zoom, thumbnail,
penghitung, serta tombol unduh/bagikan opsional.

### Pemilih titik peta {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="id" />

Pilih titik pada lapisan GeoJSON lokal, geser peta, atau hapus pilihan. Contoh ini berjalan dengan map worker bawaan paket dan datanya sendiri.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="id" />

```tsx
import { Image } from '@omnitron-dev/prism';

<Image
  src={user.avatarUrl}
  alt={user.name}
  ratio="1/1"
  fallbackSrc="/default-avatar.png"
  placeholder
/>
```

Menambahkan: kontainer rasio aspek melalui `ratio` (tanpa pergeseran tata letak),
fallback saat terjadi galat (URL `fallbackSrc` atau `fallback` ReactNode),
lazy-load secara default (nonaktifkan dengan `disableLazy`), dan
`placeholder` pemuatan opsional. (`ratio` adalah nama prop-nya — bukan
`aspectRatio`.)

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="id" />

```tsx
import { TagCloud } from '@omnitron-dev/prism';

<TagCloud
  tags={[
    { id: '1', name: 'react',      slug: 'react',      postCount: 142 },
    { id: '2', name: 'typescript', slug: 'typescript', postCount: 98 },
    { id: '3', name: 'rpc',        slug: 'rpc',        postCount: 31 },
  ]}
  variant="cloud"
  onTagClick={(tag) => navigate(`/search?q=${tag.slug}`)}
/>
```

Setiap tag berbentuk `{ id, name, slug, postCount, … }`; cloud menskalakan
ukuran tag secara proporsional terhadap `postCount`. `variant="list"` akan merender
daftar berperingkat sebagai gantinya. `onTagClick` menerima objek tag lengkap.

## Navigasi {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="id" />

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism';

<Breadcrumbs
  heading="Alpha"
  links={[
    { name: 'Home',     href: '/' },
    { name: 'Projects', href: '/projects' },
    { name: 'Alpha' },               // current page — no href
  ]}
/>
```

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Jejak breadcrumb |
| `heading` | `string` | — | Judul halaman di atas breadcrumb |
| `activeLast` | `boolean` | `false` | Menjaga item terakhir tetap dapat diklik |
| `backHref` | `string` | — | Menampilkan panah kembali sebelum judul |
| `action` | `ReactNode` | — | Slot aksi di sisi kanan |
| `linkComponent` | `ElementType` | — | `Link` router untuk navigasi sisi klien |

Berikan `linkComponent` (misalnya `Link` dari react-router) agar tautan breadcrumb tetap berjalan di sisi klien. Berikan tujuan yang sebenarnya untuk item induk dan biarkan halaman saat ini tanpa `href`. Halaman saat ini diumumkan dengan `aria-current="page"`. Situs ini menyertakan koreksi Prism yang menjaga kedua level tetap terbaca pada tema aktif sebelum hidrasi.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="id" />

Menu dropdown. Berpasangan dengan `<IconButton>` atau pemicu lainnya:

`<Menu>` digerakkan oleh konfigurasi — teruskan `items` (berupa `MenuItemDef[]`), dan kendalikan status buka/anchor menggunakan hook `useMenu`. Tidak ada komponen anak `<MenuItem>` / `<MenuDivider>`:

```tsx
import { Menu, useMenu } from '@omnitron-dev/prism';

function UserMenu() {
  const menu = useMenu();
  return (
    <>
      <IconButton onClick={menu.handleOpen}><MoreIcon /></IconButton>
      <Menu
        {...menu.menuProps}
        items={[
          { key: 'profile',  label: 'Profile',  icon: <ProfileIcon />,  onClick: () => navigate('/me') },
          { key: 'settings', label: 'Settings', icon: <SettingsIcon />, onClick: () => navigate('/settings') },
          { type: 'divider', key: 'd1' },
          { key: 'signout',  label: 'Sign out', icon: <LogoutIcon />,   danger: true, onClick: signOut },
        ]}
      />
    </>
  );
}
```

Bentuk item: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Varian `<ContextMenu>` juga diekspor untuk menu klik kanan.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="id" />

Dropdown multi-kolom untuk situs dengan navigasi yang dalam. Komponen ini digerakkan oleh konfigurasi — teruskan array `data` (tidak ada komponen anak `<MegaMenuColumn>`). Gunakan `MegaMenu` (otomatis), atau varian eksplisit `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

```tsx
import { MegaMenu } from '@omnitron-dev/prism';

<MegaMenu
  data={[
    {
      title: 'Products',
      path:  '/products',
      children: [
        { subheader: 'Backend',  items: [
          { title: 'Titan',   path: '/titan' },
          { title: 'Modules', path: '/modules' },
        ]},
        { subheader: 'Frontend', items: [
          { title: 'Prism',        path: '/prism' },
          { title: 'netron-react', path: '/netron-react' },
        ]},
      ],
    },
  ]}
/>
```

### `<NavCard>` / `<NavCardGrid>` {#navcard--navcardgrid}

<PrismExample example="nav-card" hydrate="visible" locale="id" />

Kartu ringkas untuk hub navigasi. `<NavCard>` bernavigasi melalui `to` + `linkComponent` (bukan `href`); `icon` bertipe `ReactNode`. `<NavCardGrid>` membungkus baris secara otomatis berdasarkan `minTileWidth` (bukan jumlah `columns` tetap):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="id" />

Penyusun navigasi sidebar. `<DashboardLayout>` menggunakan komponen ini secara internal; Anda juga dapat menggunakannya secara mandiri:

Digerakkan oleh prop `data` — berupa array bagian, masing-masing dengan `subheader` opsional dan array `items` (status aktif diturunkan secara otomatis dari router):

```tsx
<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: 'home' },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  'cog',
          children: [
            { title: 'Profile',  path: '/settings/profile' },
            { title: 'Security', path: '/settings/security' },
          ],
        },
      ],
    },
  ]}
/>
```

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` adalah varian tata letak eksplisit.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="id" />

Bilah pemuatan di bagian atas halaman — ditampilkan selama transisi rute. Berikan `pathname` saat ini (dan secara opsional `search`) dari router; bilah ini akan selesai ketika nilai tersebut berubah:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (default 100ms) mencegah kedipan pada transisi yang cepat.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="id" />

`<Stepper>` digerakkan oleh konfigurasi — teruskan array `steps` (tidak ada komponen `<Step>` terpisah):

```tsx
import { Stepper } from '@omnitron-dev/prism';

const [activeStep, setActiveStep] = useState(0);

<Stepper
  activeStep={activeStep}
  steps={[
    { label: 'Account', description: 'Email + password' },
    { label: 'Profile', description: 'Name + avatar' },
    { label: 'Plan',    description: 'Choose a tier' },
    { label: 'Confirm', description: 'Review & finish', optional: true },
  ]}
/>
```

Horizontal secara default; teruskan `orientation="vertical"` untuk stepper samping. `StepperActions` + `useStepper` menangani penghubungan aksi lanjut/kembali/atur ulang.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="id" />

Tidak ada komponen `<Tab>` terpisah. Anda dapat meneruskan array `tabs` berisi `{ value, label, content }`, atau menyusun anak `<TabPanel>` — `<Tabs>` membangun deretan tab dari `value` / `label` setiap panel dan merender panel yang aktif. `onChange` menerima nilai baru secara langsung.

```tsx
import { Tabs, TabPanel } from '@omnitron-dev/prism';

const configuredTabs = <Tabs
  defaultValue="overview"
  onChange={(value) => console.log(value)}
  tabs={[
    { value: 'overview', label: 'Overview', content: <Overview /> },
    { value: 'logs',     label: 'Logs',     content: <Logs /> },
    { value: 'metrics',  label: 'Metrics',  content: <Metrics /> },
  ]}
/>

const composedTabs = <Tabs defaultValue="overview">
  <TabPanel value="overview" label="Overview"><Overview /></TabPanel>
  <TabPanel value="logs"     label="Logs"><Logs /></TabPanel>
  <TabPanel value="metrics"  label="Metrics"><Metrics /></TabPanel>
</Tabs>
```

Hook `useTabs` mengelola status nilai aktif untuk Anda ketika Anda membutuhkannya di luar komponen.

Tab tidak terkontrol memilih item yang diaktifkan. Jika setiap item dinonaktifkan, tidak ada panel yang aktif. Untuk pratinjau hanya-baca atau tampilan yang menunggu hidrasi, simpan pilihan dalam status terkontrol `value` dan `onChange`. Konten yang dipilih tetap dapat dibaca sementara `disabled` mencegah input; mengaktifkan tab kemudian mempertahankan pilihan tersebut.

Untuk tab yang dapat ditutup secara individual, atur `closable: true` pada setiap item dan berikan `onClose(value)`. Ikon tutup merupakan bagian dari tab tersebut, dan tombol **Delete** meminta penutupan saat tab memiliki fokus. Mengklik tombol tutup tidak akan memilih tab yang tidak aktif. `closeDisabled` menangguhkan penutupan sambil tetap membiarkan pemilihan tersedia; `closeLabel` menyediakan nama aksesibel yang dilokalkan. Opsi yang sama berlaku pada anak `TabPanel`. Penutupan bersifat permintaan: pemanggil bertanggung jawab atas konfirmasi dan penghapusan, serta pemilihan dalam mode terkontrol. Fokus berpindah ke tab berikutnya yang tersedia setelah penghapusan, atau ke tab sebelumnya saat menutup tab terakhir. Ketika semua tab dihapus, pemanggil sebaiknya memfokuskan kontrol pembuatannya atau tindakan logis berikutnya. Tab default tetap tidak dapat ditutup.

```tsx
import { Tabs } from '@omnitron-dev/prism/components/tabs';

<Tabs
  value={activeId}
  onChange={setActiveId}
  onClose={setPendingCloseId}
  tabs={sessions.map(session => ({
    value: session.id,
    label: session.label,
    closable: true,
    closeDisabled: saving,
    closeLabel: `Close ${session.label}`,
  }))}
  variant="scrollable"
  aria-label="Sessions"
/>
```

### `<ScrollSpy>` / `<ScrollSpyProvider>` {#scrollspy--scrollspyprovider}

<PrismExample example="scroll-spy" hydrate="visible" locale="id" />

Bungkus konten dengan `<ScrollSpyProvider>`, tandai setiap area yang dilacak dengan `<ScrollSpySection id="…">`, dan baca bagian yang sedang terlihat dari hook `useScrollSpy()` (`activeId`) untuk menggerakkan navigasi Anda sendiri. Tidak ada widget navigasi serbaguna `<ScrollSpy items={…}>`:

```tsx
import { ScrollSpyProvider, ScrollSpySection, useScrollSpy }
  from '@omnitron-dev/prism';

function Toc() {
  const { activeId } = useScrollSpy();
  return (
    <aside>
      {['intro', 'setup', 'api'].map((id) => (
        <a key={id} href={`#${id}`} aria-current={activeId === id}>{id}</a>
      ))}
    </aside>
  );
}

<ScrollSpyProvider>
  <article>
    <ScrollSpySection id="intro">…</ScrollSpySection>
    <ScrollSpySection id="setup">…</ScrollSpySection>
    <ScrollSpySection id="api">…</ScrollSpySection>
  </article>
  <Toc />
</ScrollSpyProvider>
```

Melacak bagian mana yang sedang terlihat melalui `activeId`. Digunakan oleh halaman dokumentasi.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="id" />

Menggulir jendela kembali ke atas setiap kali rute berubah — teruskan `pathname` saat ini dari router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Ini mengatur ulang posisi gulir saat navigasi — bukan tombol mengambang "gulir ke atas". Untuk keperluan tersebut, lihat hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="id" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Penataan gaya lintas browser untuk pengguliran native. Pada pointer presisi, thumb bersifat transparan saat diam dan muncul saat kursor diarahkan ke kontainer atau saat fokus keyboard berada di dalamnya. Visibilitas tidak mengubah ukuran scrollport. Input sentuh dan mode forced-colors menjaga kontrol native tetap mudah ditemukan.

`autoHide` bernilai `true` secara default; atur `autoHide={false}` untuk thumb yang selalu terlihat. `hideScrollbar` tetap menyembunyikan bilah secara eksplisit sambil mempertahankan pengguliran. Baseline CSS bersama memberikan perilaku yang sama untuk area overflow bersarang.

## Input & formulir {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="id" />

`Field` adalah sebuah **namespace** dari input yang terintegrasi dengan react-hook-form —
Anda menggunakan `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, dan lainnya,
bukan satu elemen `<Field>` polimorfik. Setiap field membaca dari
`FormProvider` react-hook-form di sekitarnya berdasarkan `name`:

```tsx
import { Field } from '@omnitron-dev/prism';
import { useForm, FormProvider } from 'react-hook-form';

const methods = useForm();

<FormProvider {...methods}>
  <Field.Text   name="email"    label="Email"    type="email" />
  <Field.Text   name="password" label="Password" type="password" />
  <Field.Text   name="bio"      label="Bio"      multiline rows={4} />
  <Field.Select name="role"     label="Role" options={[
    { value: 'viewer', label: 'Viewer' },
    { value: 'admin',  label: 'Admin' },
  ]} />
</FormProvider>
```

Anggota yang tersedia meliputi `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, dan masih banyak lagi.

Setiap field teks memperluas properti `TextField` milik MUI ditambah:

| Prop | Tipe | Catatan |
| ---- | ---- | ------- |
| `name` | `string` | Dipetakan ke field react-hook-form (wajib) |
| `rules` | `RegisterOptions` | Aturan validasi react-hook-form per field |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Diwarisi dari `TextField` MUI |

Saat Anda membungkus formulir dalam [`<SchemaProvider>`](./forms.md), pesan skema
Zod mengalir ke dalam field (mendukung i18n); `rules`
menimpa konfigurasi per field.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="id" />

Chip status/kategori berukuran kecil (bukan `<label>` formulir HTML). Gunakan
`color` + `variant` untuk pil status; `StatusLabel` dan
`BooleanLabel` tersedia sebagai preset:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Titik masuk terisolasinya adalah `@omnitron-dev/prism/components/label`. Variannya adalah
`soft` (bawaan), `filled`, `outlined`, dan `inverted`. Label soft berwarna
mengukur kontras terhadap isian tembus pandangnya yang dikompositkan di atas permukaan
paper tema, alih-alih warna paper saja. Label tersebut memilih nada warna dengan
rasio kontras minimal 4,5:1 untuk teks kecil, menggunakan skala tonal Prism yang diperluas bila
diperlukan. Hal ini juga menangani preset dengan peran tonal mode gelap yang terbalik. Label
inverted menggunakan permukaan putihnya untuk perbandingan.

Warna tetap terikat pada variabel CSS tema dan prefiks kustom. Palet MUI biasa
tanpa nada warna yang sesuai, atau warna merek yang hanya dapat diselesaikan oleh
browser, akan kembali ke teks semantik. `sx` dapat menimpa tampilan;
saat mengubah warna permukaan atau teks, periksa kontras yang dihasilkan. Pertahankan status
tertulis di samping warna dan gunakan ukuran teks yang terbaca di dalam visualisasi
berskala.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="id" />

Input pencarian dengan debounce beserta tombol hapus:

```tsx
import { SearchInput } from '@omnitron-dev/prism/components/search-input';

<SearchInput
  value={query}
  onChange={(v) => setQuery(v)}
  debounce={300}
  placeholder="Search projects…"
  aria-label="Search projects"
/>
```

Ketika `debounce > 0`, `onChange` dipicu sekian milidetik setelah
pengguna berhenti mengetik (menerima string mentah) — menghemat Anda dari
menghubungkan `useDebounce` di setiap lokasi pemanggilan. Tombol hapus sudah
tersedia secara bawaan. `aria-label` menamai input secara terpisah dari placeholder-nya;
`clearTooltip` menamai tombol hapus.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="id" />

`<DateRangePicker>` adalah dialog yang digerakkan oleh hook
`useDateRangePicker` — sebarkan nilai kembalian hook tersebut ke dalamnya
(tanggal berupa nilai Day.js):

```tsx
import { DateRangePicker, useDateRangePicker }
  from '@omnitron-dev/prism';

function Filter() {
  const range = useDateRangePicker();
  return (
    <>
      <Button onClick={range.onOpen}>{range.label || 'Pick dates'}</Button>
      <DateRangePicker {...range} variant="calendar" />
    </>
  );
}
```

`variant` berupa `'input'` (bawaan) atau `'calendar'`; berikan
`translations` untuk melokalkan dialog. Sebuah `<DateRangeInput>` (formulir
sebaris dua field) juga diekspor.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="id" />

Untuk input "berapa lama" (TTL, batas waktu). Nilainya berupa durasi
**dalam detik** (`null` = permanen/tak terbatas):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` menerima `number | null` (detik). Berikan `labels`
untuk melokalkan string satuan.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="id" />

Dropdown negara ISO 3166 dengan bendera + pencarian. Komponen ini
**bebas aset** — konsumen menyediakan daftar `options` (dan
secara opsional resolver `getFlagSrc`); Prism tidak membundel data
negara apa pun:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Nilai / perubahan berupa kode ISO 3166-1 alpha-2 huruf kecil.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="id" />

Editor rich-text berbasis TipTap dan perender baca-saja. Properti
`toolbar` menerima **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) atau konfigurasi eksplisit
`{ items: [...] }` — bukan array mentah:

```tsx
import { Editor } from '@omnitron-dev/prism/components/editor';
import { TipTapRenderer } from '@omnitron-dev/prism';

// Edit mode (onChange receives a string — JSON by default, or HTML
// when format="html"):
<Editor
  value={content}
  onChange={setContent}
  format="json"
  toolbar={{ items: ['bold', 'italic', 'link', 'heading', 'bulletList', 'code'] }}
/>

// Read mode (e.g., displaying a saved post):
<TipTapRenderer content={post.content} />
```

Perubahan dikirimkan secara sinkron pada transaksi editor; lakukan debounce untuk persistensi atau pratinjau yang mahal di sisi host, bukan pada draf otoritatif.

Format penyimpanannya adalah dokumen JSON TipTap — portabel antara
mode edit/tampilan, dapat diindeks untuk pencarian teks penuh, dan lebih aman daripada HTML mentah.
(Ekspor perendernya adalah `TipTapRenderer` — perhatikan huruf kapital T.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="id" />

Gunakan titik masuk khusus untuk menampilkan dokumen TipTap yang tersimpan, Markdown, atau HTML. Impor stylesheet satu kali di titik masuk aplikasi jika konten menyertakan kode yang disorot. Perender memilih format berdasarkan konten yang diterimanya.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Properti: `content`, `compact`, `className`, `sx`,
`markdownComponents`, dan `routerLinkComponent` (berikan komponen
`Link` yang sadar-router agar tautan internal tetap berada di sisi klien).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="id" />

Palet perintah bergaya `Cmd+K`. Komponen ini mengelola status terbuka secara mandiri melalui
`triggerKey` (bawaan `'k'` + tombol meta platform) — cukup berikan
`actions`:

```tsx
import { CommandPalette }
  from '@omnitron-dev/prism';

function App() {
  return (
    <>
      <Outlet />
      <CommandPalette
        actions={[
          { id: 'new-project', title: 'New project', icon: <PlusIcon />,   onSelect: () => navigate('/projects/new') },
          { id: 'sign-out',    title: 'Sign out',    icon: <LogoutIcon />, onSelect: signOut },
        ]}
      />
    </>
  );
}
```

Setiap aksi berbentuk `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Pencocokan fuzzy dilakukan berdasarkan judul + kata kunci; tombol
panah + Enter; Esc untuk menutup. Berikan `open` / `onOpenChange` untuk
mode terkontrol.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="id" />

Bilah alat filter di atas tabel admin — tipe filter `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`.
Status terpusat: deklarasikan `filters` (sebuah
`FilterConfig[]`), simpan satu objek `values`, dan perbarui melalui
satu `onChange`:

```tsx
import { FilterToolbar } from '@omnitron-dev/prism';

const [values, setValues] = useState({});

<FilterToolbar
  filters={[
    { key: 'status', type: 'multi-select', label: 'Status',
      options: [{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }] },
    { key: 'tier', type: 'multi-select', label: 'Tier',
      options: [{ value: 'free', label: 'Free' }, { value: 'pro', label: 'Pro' }] },
    { key: 'q', type: 'search', label: 'Search' },
  ]}
  values={values}
  onChange={setValues}
  onReset={() => setValues({})}
  total={results.length}
/>
```

Setiap filter berbentuk `{ key, type, label, options?, … }`. Modul ini
juga mengekspor `AdminDataTable`, `StatusChip`, dan `AmountCell` untuk
permukaan tabel admin. (Tidak ada ekspor `<AdminFilters>` dan tidak ada
fitur simpan-sebagai-tampilan bawaan.) Kontrol membungkus sesuai lebar yang tersedia. Filter `search`
melebar untuk memanfaatkan ruang sisa; kontrol pilihan dan rentang menyusut sebelum
meluap. Gunakan satu field pencarian dengan debounce per bilah alat.

Rentang tanggal menyimpan `<key>From` dan `<key>To`; rentang numerik menyimpan `<key>Min` dan
`<key>Max`. Memperbarui rentang tanggal memancarkan kedua ujungnya dalam satu `onChange`, sambil mempertahankan
nilai filter lainnya. Berikan `dateRangeTranslations` dan
`dateRangePickerTranslations` pada `<FilterToolbar>` untuk melokalkan input `date-range`
dan popover kalender; `placeholder` per filter pada entri `date-range`
menimpa placeholder rentang tanggal bersama. Rentang parsial, termasuk
angka nol, dihitung sebagai aktif dan dapat direset. `onReset` memungkinkan host memulihkan
nilai bawaannya sendiri.

## Tata letak & utilitas {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="id" />

Panel samping — kiri, kanan, atas, bawah:

```tsx
import { Drawer } from '@omnitron-dev/prism';

const [open, setOpen] = useState(false);

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  anchor="right"
  width={480}           // px or any CSS width (for left/right anchors)
  title="Edit user"
  footer={<><Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="contained" onClick={save}>Save</Button></>}
>
  <UserForm user={user} />
</Drawer>
```

Gunakan `width` untuk jangkar kiri/kanan dan `height` untuk atas/bawah
(tidak ada properti preset `size`). Varian melalui properti `variant`:
- `temporary` (bawaan) — melapisi konten, menutup saat backdrop diklik
- `persistent` — menggeser konten
- `permanent` — selalu terlihat

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="id" />

Pembungkus konten tumpukan vertikal (`gap` bagian yang konsisten,
`fill` opsional). Komponen ini **tidak** merender header judul/breadcrumb
— susun `<Breadcrumbs>` + heading di atasnya, atau gunakan sebuah
tata letak. Untuk breadcrumb gunakan komponen `<Breadcrumbs>` yang berdiri sendiri
(di atas):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="id" />

Gunakan `DocSidebar` untuk halaman dan `DocSectionNav` untuk heading di dalam halaman
saat ini. Berikan setiap halaman ID yang stabil dan `href` agar dapat dibuka di tab lain.
Berikan ID halaman saat ini sebagai `activeId`. Untuk bab yang hanya mengelompokkan topik,
sediakan `children`-nya dan abaikan `href`.

```tsx
import { DocLayout, DocSidebar, DocSectionNav }
  from '@omnitron-dev/prism';

<DocLayout
  sidebar={<DocSidebar items={navItems} />}
  sectionNav={<DocSectionNav headings={headings} />}
>
  <article>{content}</article>
</DocLayout>
```

#### Pulihkan halaman saat ini sebelum aktivasi {#sidebar-position}

Dengan tata letak Lumen statis, `DocSidebar` mendaftarkan penginisialisasi untuk
halaman saat ini secara otomatis. Indeks kustom dapat menggunakan perilaku yang sama.
Tempatkan akarnya **di dalam** `nav` atau `aside` yang dapat digulir. Gunakan judul yang stabil
dan ID item pertama di server maupun klien.

```tsx
import { useRef } from 'react';
import {
  useDocSidebarPrepaint, useDocSidebarScroll,
} from '@omnitron-dev/prism/components/doc-layout';

export function HandbookIndex({ activeId }: { activeId: string }) {
  const root = useRef<HTMLUListElement>(null);
  const firstItem = 'overview';
  const pages = [firstItem, 'guides', 'reference'];
  const options = {
    title: 'Handbook', firstItem, activeId, enabled: pages.includes(activeId),
  };
  const prepaint = useDocSidebarPrepaint(options);
  useDocSidebarScroll(root, options);
  return (
    <nav aria-label="Handbook" style={{ overflowY: 'auto', maxHeight: '70vh' }}>
      <ul ref={root} {...prepaint}>
        {pages.map(id => <li key={id}>
          <a href={'/handbook/' + id} aria-current={id === activeId ? 'page' : undefined}>
            {id}
          </a>
        </li>)}
      </ul>
    </nav>
  );
}
```

Lumen mengumpulkan satu penginisialisasi per dokumen. Penginisialisasi ini menghormati fokus keyboard,
target fragmen di dalam bilah sisi, serta pengguliran manual pembaca.
Hook server mengembalikan objek kosong tanpa perender pengumpul atau saat
dinonaktifkan. Saat skrip dinonaktifkan, tautan saat ini tetap ditandai dan dapat digunakan.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="id" />

`<Accordion>` digerakkan oleh konfigurasi — berikan array `items` (tidak ada
anak `<Accordion.Item>`). Terbuka satu per satu secara bawaan; berikan
`multiple` untuk mengizinkan beberapa panel terbuka sekaligus:

```tsx
import { Accordion } from '@omnitron-dev/prism';

<Accordion
  multiple
  items={[
    { id: 'overview',     title: 'Overview',     content: 'What it does.' },
    { id: 'installation', title: 'Installation', content: 'How to install.' },
  ]}
/>
```

Bentuk item: `{ id, title, subtitle?, content, icon?, disabled? }`.
Pembungkus praktis `<SimpleAccordion>` juga diekspor.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="id" />

Modul `animate` mengekspor `AnimateBorder` — sebuah `Box` dengan
bingkai gradien beranimasi — dan `MotionLazy`, sebuah provider yang
memuat fitur framer-motion secara malas (tidak ada pembungkus masuk generik
`<Animate type="fade-up">`):

```tsx
import { AnimateBorder, MotionLazy }
  from '@omnitron-dev/prism';

// Animated gradient border around any content:
<AnimateBorder duration={8}>
  <Card>…</Card>
</AnimateBorder>

// Lazy-load framer-motion once near the app root:
<MotionLazy>
  <App />
</MotionLazy>
```

### `<SvgColor>` {#svgcolor}

<PrismExample example="svg" hydrate="visible" locale="id" />

Menyisipkan SVG secara inline dan menerapkan warna melalui CSS mask (menggunakan
`currentColor` secara bawaan — berikan warna CSS apa pun, misalnya token tema
melalui `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Memungkinkan Anda mewarnai ikon tanpa mengekspor salinan per warna.

### Laci pengaturan — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="id" />

Laci pengaturan dalam aplikasi (mode tema, tata letak, preset warna).
Bungkus aplikasi dalam `<SettingsProvider>`, pasang `<SettingsDrawer>`
satu kali, lalu buka melalui hook `useSettingsDrawer` — tidak ada
komponen `<Settings>` tunggal dengan properti `open`/`onClose`:

```tsx
import { SettingsProvider, SettingsDrawer, useSettingsDrawer }
  from '@omnitron-dev/prism';

function Header() {
  const drawer = useSettingsDrawer();
  return <IconButton onClick={drawer.onOpen}><SettingsIcon /></IconButton>;
}

<SettingsProvider>
  <App />
  <SettingsDrawer />
</SettingsProvider>
```

Status didukung oleh penyimpanan pengaturan Prism (`useSettingsStore`
dari `@omnitron-dev/prism/state`) — disimpan ke localStorage.

### Catatan perubahan — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="id" />

Merender feed perubahan (tidak ada komponen `<Changelog>`
tunggal — susun `<ChangelogTimeline>` dari
anak `<ChangelogEntry>`):

```tsx
import { ChangelogTimeline, ChangelogEntry }
  from '@omnitron-dev/prism';

<ChangelogTimeline>
  <ChangelogEntry version="1.4.0" date="2026-05-16">
    New dashboard — added project overview.
  </ChangelogEntry>
  <ChangelogEntry version="1.3.1" date="2026-05-10">
    Fixed logs — resolved tail buffering.
  </ChangelogEntry>
</ChangelogTimeline>
```

## Aksesibilitas — di seluruh katalog {#accessibility--across-the-catalog}

Setiap komponen interaktif:

- **Manajemen fokus** — `useFocusTrap` di dalam modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) saat ditutup.
- **Navigasi keyboard** — fitur lengkap untuk menu, tab,
  stepper, palet perintah, dan lightbox.
- **Peran ARIA** — atribut `role` / `aria-*` yang tepat.
- **Teks pembaca layar** — helper gaya `srOnly`, `SkipLink`, dan
  `announceToScreenReader` (`@omnitron-dev/prism/core`) untuk tombol khusus ikon
  dan indikator berstatus.
- **Pengurangan gerak** — animasi menghormati `prefers-reduced-motion`.

Tombol / input / pilihan mewarisi fondasi aksesibilitas MUI v9,
yang memenuhi standar WCAG 2.1 AA secara langsung.

## Ref (React 19) {#refs-react-19}

Setiap komponen Prism mengekspos elemen DOM dasarnya melalui
properti `ref` standar. React 19 merutekan `ref` melalui properti
secara langsung — **tidak ada pembungkus `forwardRef`** yang perlu dilapis,
dan lokasi pemanggilan konsumen juga tidak memerlukan `React.forwardRef`.

```tsx
import { useRef, useEffect } from 'react';
import { Card } from '@omnitron-dev/prism';

function ScrollIntoViewExample() {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cardRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return <Card ref={cardRef}>…</Card>;
}
```

Komponen yang mengekspos handle imperatif melampirkan tipe handle tersebut
melalui field `ref?: Ref<HandleType>` pada antarmuka propertinya
— ergonomi pemanggilan yang identik, tanpa seremoni `useImperativeHandle`
di sisi konsumen.

## Prop slot MUI v9 {#mui-v9-slot-props}

Untuk komponen yang memiliki slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), Prism mengekspor ulang API `slotProps` dari MUI v9.
Bentuk lama `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
masih berfungsi untuk kompatibilitas ke belakang, tetapi memunculkan
peringatan penghentian (*deprecation warning*) di mode pengembangan MUI v9 —
migrasikan ke `slotProps={{ input: { … } }}` dan seterusnya saat Anda
menyentuh setiap komponen pemakai (*consumer*).

```tsx
// ❌ Legacy (deprecated in MUI v9)
<TextField
  InputProps={{ endAdornment: <PasswordToggle /> }}
  FormHelperTextProps={{ sx: { ml: 0 } }}
/>

// ✅ MUI v9 idiom
<TextField
  slotProps={{
    input: { endAdornment: <PasswordToggle /> },
    formHelperText: { sx: { ml: 0 } },
  }}
/>
```

Migrasi yang sama berlaku untuk Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`), dan Autocomplete
(`componentsProps` → `slotProps`).

## Impor komponen {#per-component-subpaths}

Gunakan barrel komponen untuk kontrol di bawah ini. [Indeks paket](../../reference/api-index.mdx) mencantumkan titik masuk (*entry point*) khusus untuk fitur yang lebih besar, seperti peta dan editor riset.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Yang juga diekspor {#also-exported}

Komponen-komponen berikut diekspor dari `@omnitron-dev/prism/components` dan belum
memiliki entri di sini. Dicantumkan dengan *signature* aslinya alih-alih contoh
yang dibuat-buat — yang sebelumnya terlewat hanyalah daftar keberadaannya.

### Daftar dan tata letak {#lists-and-layout}

| Komponen | Signature | Penjelasan |
| -------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Daftar berjendela (*windowed list*) di atas `@tanstack/react-virtual`. Mengukur baris saat *mount*, sehingga **tinggi variabel tetap berfungsi** dan sebuah baris dapat melebar tanpa merusak guliran. `getKey` harus stabil — kunci inilah yang bertahan saat pengurutan ulang. Tetapkan `maxHeight` ketika induknya tidak dibatasi tingginya, misalnya di dalam Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Membungkus setiap anak langsung ke dalam sel grid |
| `ContentRoot` | `div` bergaya | Wadah tipografi tempat perender konten melukis kontennya |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigasi dokumen](#doclayout) dengan rel ringkas opsional |

### Konten {#content}

| Komponen | Signature | Penjelasan |
| -------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Perender Markdown yang digunakan oleh halaman konten |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Satu emoji dari sebuah set, tanpa memuat dataset pemilih emoji (*picker*) |
| `FlagIcon` | `{ code, … }` | Bendera negara, sebagaimana digunakan oleh `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` yang kembali ke ikon cadangan (*fallback*) saat sumber gagal dimuat |

### Umpan balik dan overlay {#feedback-and-overlays}

| Komponen | Signature | Penjelasan |
| -------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Peringatan di dalam alur konten, bukan di tepi halaman. Untuk kesalahan formulir, lihat kebijakan di [Formulir](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar tanpa *provider* — untuk permukaan yang tidak memiliki `<PrismProvider>` di atasnya |
| `CustomPopover` | `{ … }` | Popover yang menjadi target `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatar yang saling tumpang tindih dengan penghitung luapan |

### Grafik {#charts}

| Komponen | Signature | Penjelasan |
| -------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Baris legenda, dapat digunakan terpisah dari grafik |
| `ChartLoading` | `{ sx, className, type }` | Kerangka pemuatan (*skeleton*) berbentuk grafik |

### Internal navigasi {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal`, dan `NavSectionMini`
adalah API navigasi dan telah didokumentasikan di atas. Bagian-bagian penyusunnya
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
diekspor agar proyek dapat membangun bentuk navigasi yang tidak dicakup oleh
keempat preset tersebut. Gunakan komponen-komponen ini hanya dalam kondisi
tersebut; keempat preset tersebut sudah membawa perilaku aksesibilitas bawaan.

### Di tempat lain {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker`, dan `MapCoverageLayer` memiliki halamannya
sendiri: [Peta](./maps.md). Input `Field.*` ada di [Formulir](./forms.md).

## Dokumen riset {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="id" />

`@omnitron-dev/prism/components/research` menambahkan jalur Markdown yang mempertahankan sumber → dokumen bertipe → React. Impor `@omnitron-dev/prism/components/research/styles.css` satu kali. Modul ini mendukung GFM, jangkar judul (*heading anchor*) Unicode yang stabil, admonisi, tab, KaTeX, dan diagram Mermaid yang ketat. `parseResearchMarkdown(source, documentId)` mengembalikan pohon dokumen, kerangka judul (*heading outline*), dan diagnostik; atribut simpul mempertahankan posisi sumber.

```tsx
import { ResearchDocument, defineResearchWidget } from '@omnitron-dev/prism/components/research';
import '@omnitron-dev/prism/components/research/styles.css';
import { z } from 'zod';

const props = z.object({ value: z.number().finite() }).strict();
const widgets = {
  quantity: defineResearchWidget(1, input => props.parse(input),
    ({ value }) => <output aria-label="Quantity">{value}</output>),
};
<ResearchDocument source={markdown} documentId="paper-overview" widgets={widgets} contents />;
```

Gunakan `$...$` / `$$...$$` untuk matematika, blok pagar `mermaid` untuk diagram, dan blok pagar `prism` yang berisi `{"type":"quantity","version":1,"props":{"value":3}}` untuk widget terdaftar. `:::note`, `:::warning`, dan `:::tabs` dengan `:::tab{label="..."}` bersarang menggunakan sintaks direktif. Widget kustom adalah komponen React biasa milik host dengan validasi prop berversi secara eksplisit. Sumber tidak dapat mengimpor JavaScript, mendaftarkan komponen, atau memberikan akses. Registri dimiliki oleh masing-masing dokumen, bukan *state* global di tingkat proses. `TipTapRenderer` juga mengekspos `nodeRenderers` dan `inheritRegisteredNodes`; registrasi global yang ada tetap didukung secara bawaan, sedangkan `ResearchDocument` menonaktifkan pewarisan.

HTML mentah dan konstruksi yang tidak didukung tetap bersifat inert disertai diagnostik sumber. Mesin diagram yang tidak didukung mempertahankan sumbernya; Pintora tidak ditafsirkan sebagai Mermaid. TeX berjalan dengan `trust` dinonaktifkan serta batas ekspansi dan ukuran. Sumber Mermaid tidak dapat mengubah konfigurasi perender; SVG yang dirender disanitasi dan ditampilkan sebagai gambar SVG terisolasi, mempertahankan gaya tata letak tanpa menyisipkan CSS yang dikendalikan dokumen ke dalam halaman. Elemen aktif dan tautan dihapus; batas gambar browser menonaktifkan skrip dan sumber daya eksternal. Perubahan tema diserialisasi. Diagram dipusatkan hingga lebar alaminya dan menyusut hingga 75% pada layar sempit sebelum dapat digulir secara horizontal; perender kustom dapat menggunakan ulang `diagramMediaStyle(viewBox, fit)` dan `useDiagramFontRevision(fontFamily)` dari `@omnitron-dev/prism/components/doc-layout`. Teruskan `sourceProfile="docusaurus"` saat merender konten yang menggunakan jangkar judul `{#id}` eksplisit dan tautan fragmen ber-namespace. Untuk merender pesan tidak tepercaya atau privat, `Markdown` dari `@omnitron-dev/prism/components/content-renderer` mendukung `embeddedMedia="text"` untuk menampilkan deskripsi gambar sambil tetap menjaga tautan biasa dapat diklik. Batas sumber/AST/blok/sisi membatasi input yang diterima, **bukan waktu eksekusi**: Mermaid berjalan di *main thread* browser. Widget milik host harus secara independen mematuhi kebijakan aksesibilitas, sumber daya, jaringan, dan izin milik host. Perender ini menyediakan presentasi, bukan pemeriksaan pembuktian atau semantik pembuktian spesifik domain. Host memiliki identitas revisi yang tidak dapat diubah, verifikasi digest, otorisasi, dan publikasi. Blok yang tidak dikenal atau gagal akan mempertahankan sumber alih-alih menyamar sebagai verifikasi yang berhasil.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="id" />

Editor ilmiah berorientasi blok yang menggunakan Tiptap/ProseMirror dengan kontrak
Markdown, matematika, diagram, dan widget yang sama seperti `ResearchDocument`.

```tsx
import { useRef, useState } from 'react';
import {
  ResearchEditor, type ResearchEditorHandle,
} from '@omnitron-dev/prism/components/research-editor';
import '@omnitron-dev/prism/components/research-editor/styles.css';

function PaperEditor({ edition, source, save }) {
  const editor = useRef<ResearchEditorHandle>(null);
  const [dirty, setDirty] = useState(false);
  return <>
    <ResearchEditor key={edition} ref={editor} initialSource={source}
      maxSourceLength={20000}
      onChange={snapshot => setDirty(snapshot.getSource() !== source)} />
    <button disabled={!dirty} onClick={() => save(editor.current!.getSnapshot().getSource())}>
      Save edition
    </button>
  </>;
}
```

`initialSource` sengaja bersifat awal (*initial*), bukan string terkontrol pada
setiap ketukan tombol. Ganti `key` React saat memuat edisi lain atau saat
merekonsiliasi konflik secara eksplisit. `onChange` menerima `ResearchSnapshot`
yang sinkron dan tidak dapat diubah (`format`, `blocks`, `getSource()`); operasi
penyimpanan tidak menunggu pembaruan yang di-*debounce*. Simpan Markdown yang
dikembalikan, bukan JSON internal ProseMirror. Host memiliki revisi, otorisasi,
permintaan penyimpanan, konflik, dan kolaborasi.

| Prop | Tujuan |
| ---- | ------ |
| `initialSource` | Markdown awal. Sumber asli dipertahankan untuk blok yang tidak diubah. |
| `onChange` | Snapshot transaksi; simpan snapshot terbaru di dalam `ref` untuk menghindari render ulang seluruh aplikasi. |
| `ref` | `getSnapshot()` dan `focus()`. |
| `readOnly` | Mengunci kontrol maupun permukaan yang dapat diedit. |
| `maxSourceLength` | Batas panjang sumber dalam unit kode UTF-16, dibatasi oleh batas global pengurai riset. |
| `labels`, `previewLabels` | Kontrol editor dan label pratinjau ilmiah bersama. |
| `widgets` | Registri `ResearchWidgets` yang eksplisit dan tercakup (*scoped*). |
| `insertions` | Resep blok `{ id, label, source, keywords? }` tambahan yang disediakan oleh host. |
| `blockControls` | Menampilkan satu *gutter* blok kontekstual (bawaan `true`). Perintah keyboard tetap tersedia saat disembunyikan. |
| `className`, `sx` | Penyesuaian presentasi yang kompatibel dengan tema. |

Ketik `/` di paragraf kosong untuk membuka palet penyisipan. Judul, daftar,
daftar tugas, kode, persamaan sebaris (*inline*), dan tabel GFM biasa memiliki
struktur yang dapat diedit. Persamaan blok, diagram, widget terdaftar, dan
sintaks yang tidak didukung mempertahankan sumber sebagai blok atomik dengan
pratinjau ilmiah dan dialog sumber. *Gutter* kontekstual menawarkan penyisipan dan
menu blok pada blok yang diarahkan kursor atau dipilih. Seret pegangan (*grip*)
untuk mengurutkan ulang; gunakan menu pada perangkat sentuh. Ctrl/Command +
Alt + Up/Down memindahkan blok saat ini tanpa penunjuk (*pointer*). Ketiga jalur
tersebut berbagi transaksi ProseMirror berbasis identitas, menolak identitas yang
usang, dan mempertahankan kursor di dalam paragraf yang dipindahkan. Setiap
operasi blok diskret merupakan satu langkah *undo* independen, terpisah dari
pengetikan yang berdekatan. Label `blockMenu` dan `dragBlock` dapat dilokalisasi.
Hanya satu *gutter* yang dipasang (*mount*) untuk dokumen; konten ilmiah tidak
disalin ke pohon DOM kedua yang dapat diedit. Pengeditan seluruh dokumen dan
sumber blok adalah operasi eksplisit. Beralih ke `readOnly` akan menutup dialog
pengeditan yang terbuka dan mengunci perintah transaksi. Rentang tabel (*table
span*) yang tidak didukung dan operasi yang melebihi anggaran ditolak, bukan
diratakan atau dipotong secara diam-diam.

Blok yang tidak tersentuh mempertahankan akhiran baris dan sintaks aslinya.
Blok yang didukung dan telah diedit diserialisasi dengan *escaping* Markdown.
Ini **bukan** klaim pelestarian byte secara persis setelah setiap pengeditan:
transfer papan klip (*clipboard*) HTML dapat mengkanonikalisasi Markdown biasa.
Atom rumus, sumber ilmiah buram (*opaque*), dan pemformatan yang didukung tetap
dipertahankan. Tautan bergaya referensi, tabel sejajar (*aligned tables*), dan
konstruksi yang tidak dikenal tetap menjadi blok sumber alih-alih didekati secara
destruktif. ID blok sesi bukan merupakan ID publikasi atau sitasi yang stabil;
simpan identitas edisi yang tidak dapat diubah dan penentu lokasi sumber
(*source locator*) di dalam model aplikasi.

Pratinjau ilmiah diaktifkan di dekat *viewport*. React tidak merender ulang
dokumen induk untuk setiap transaksi; serialisasi blok yang tidak berubah
di-*cache* berdasarkan simpul ProseMirror yang tidak dapat diubah. Serialisasi
dan validasi struktur tetap memiliki biaya yang sebanding dengan ukuran dokumen,
dan tampilan simpul React memiliki biayanya sendiri. Ukur latensi input browser
secara terpisah dari penguraian (*parsing*) atau serialisasi; tidak ada jaminan
pengeditan waktu konstan maupun ukuran dokumen yang tidak terbatas.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="id" />

Permukaan React Flow yang dapat dikonfigurasi untuk relasi pengetahuan bertipe. Model datanya independen dari koordinat node React Flow. Sebuah relasi adalah node kelas satu dengan kemunculan input dan output yang berurutan dan bernama; relasi tidak diratakan menjadi edge berpasangan yang tidak saling terkait.

```tsx
import { KnowledgeGraph } from '@omnitron-dev/prism/components/knowledge-graph';
import '@omnitron-dev/prism/components/knowledge-graph/styles.css';

const knowledge = {
  entities: [
    { id: 'premise-a', kind: 'assumption', label: 'A' },
    { id: 'premise-b', kind: 'assumption', label: 'B' },
    { id: 'claim', kind: 'claim', label: 'C' },
  ],
  relations: [{
    id: 'derivation', kind: 'candidate derivation', label: 'Joint premises',
    inputs: [{ entity: 'premise-a', role: 'first' }, { entity: 'premise-b', role: 'second' }],
    outputs: [{ entity: 'claim', role: 'conclusion' }],
  }],
};
<KnowledgeGraph data={knowledge} visibleBudget={300}
  onSelect={selection => inspect(selection)}
  renderDetails={selection => <ObjectDetails selection={selection} />} />;
```

Komponen ini tidak mensertifikasi relasi tersebut. Host menentukan apakah relasi itu merepresentasikan sitasi, hipotesis, derivasi, atau relasi lainnya. Partisipan yang berulang dalam peran berbeda tetap dipertahankan, dan siklus diperbolehkan. Validasi input menolak identitas duplikat dan referensi menggantung. ID entitas dan ID relasi memiliki namespace yang independen.

| Prop | Tujuan |
| ---- | ------- |
| `data` | `KnowledgeGraphData` dengan entitas dan relasi. |
| `visibleBudget` | Jumlah maksimum node entitas + relasi yang terlihat; default 300. |
| `labels` | Kontrol, instruksi, dan diagnostik yang dilokalkan. |
| `onSelect` | Pemilihan entitas atau relasi, termasuk mengosongkan pilihan. |
| `layout` | Koordinat yang disediakan host untuk `KnowledgeProjection`. |
| `onLayoutChange` | Koordinat visual setelah diseret; bukan mutasi graf semantik. |
| `renderDetails` | Inspektor host untuk objek yang dipilih. |
| `height` | Tinggi peta, default 560px. |
| `edgeLabelGap` | Jarak ruang kanvas minimum antara label peran yang diukur dan node; default 8. |
| `edgeLabelMaxWidth` | Lebar label maksimum sebelum pembungkusan baris, dalam satuan kanvas; default 240. |
| `className`, `sx` | Penataan gaya dan integrasi tema. |

Indeks yang dapat dicari dan peta berbagi pilihan yang sama. Kontrol perluas membuka ruang kerja layar penuh yang aksesibel, yang dialognya mengambil nama aksesibel dari judul graf yang terlihat (`aria-labelledby`) sambil mempertahankan pilihan dan tata letak; Escape atau Ciutkan menutup dialog dan mengembalikan fokus papan ketik ke tombol perluas (`labels.title`, `labels.expand`, dan `labels.collapse` melokalkan kontrol ini). Kontrol indeks yang aksesibel lewat papan ketik dan tampilan daftar menyediakan alternatif untuk navigasi spasial. Lingkungan terbatas menerima sebuah relasi hanya bersama seluruh titik ujungnya. UI melaporkan relasi yang dihilangkan secara eksplisit. Graf besar dimulai dengan indeks tempat pengguna memilih lingkungan; ketiadaan edge pada tampilan tersebut tidak berarti ketiadaan relasi. Berikan hanya data yang berwenang: anggaran presentasi ini bukanlah kontrol akses, batas penyimpanan, atau pengganti paginasi sisi server. Grid default adalah tata letak awal yang deterministik, bukan urutan kausal. Gunakan `entityNodeId` dan `relationNodeId` saat menyediakan koordinat.

Label peran berbagi satu lapisan penempatan yang terukur. Setiap kemunculan yang berurutan mempertahankan teks lengkap dan identitasnya, termasuk partisipan yang berulang. Prism mengukur kotak label yang dirender, membungkus peran yang panjang, dan menempatkan kotak agar bebas dari label dan node lain. Label yang digeser memiliki garis penunjuk bertitik ke titik tengah jalurnya sendiri. Penempatan bersifat deterministik untuk geometri yang diukur; hal ini tidak menegaskan tata letak yang minimal secara global ataupun mengkodekan prioritas semantik melalui posisi.

Komponen menghitung ulang penempatan saat jalur, teks, font, atau dimensi node berubah. Geser dan zoom mentransformasi geometri dunia yang sama. Kontrol sesuaikan tampilan menyertakan label di luar batas node; pengeditan berikutnya mempertahankan viewport pengguna. Semua edge yang diterima tetap terpasang sehingga pemangkasan viewport tidak dapat membuang peran secara diam-diam atau mengubah penempatannya. `visibleBudget` tetap membatasi proyeksi insidensi yang diterima. Pilih sebuah garis untuk memeriksa relasinya dan daftar port berurutan yang lengkap; indeks yang dapat dicari tetap menjadi alternatif papan ketik. Gunakan `useKnowledgeNavigation` dari `@omnitron-dev/prism/components/knowledge-graph` untuk mengelola navigasi lingkungan bersarang (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) sambil mempertahankan fokus.

### Pilihan mesin dan cakupan {#engine-choices-and-scope}

Editor ilmiah memperluas tumpukan Tiptap/ProseMirror yang sudah ada, menghindari model dokumen kedua yang tidak kompatibel. BlockNote menyediakan pengalaman blok siap pakai di atas ProseMirror; Lexical menyediakan status editor dan sistem plugin lain; Slate/Plate, Milkdown, Editor.js, dan Quill menawarkan kontrak integrasi yang berbeda. Tidak ada yang otomatis lebih cepat untuk beban kerja ini. Jalur yang dipilih menjaga desain MUI milik host di Prism, pelestarian Markdown, dan perenderan ilmiah tetap berada di bawah satu kontrak. [Panduan performa](https://tiptap.dev/docs/guides/performance) Tiptap menjadi acuan bagi langganan transaksi dan perenderan React yang terisolasi.

React Flow digunakan untuk diagram relasi interaktif yang dapat diperiksa. [Panduan performa](https://reactflow.dev/learn/advanced-use/performance) miliknya menjadi acuan bagi komponen node yang stabil, proyeksi termemoisasi, dan tampilan terbatas. Perender Canvas atau WebGL seperti Cytoscape atau Sigma tetap menjadi pilihan tingkat host yang mungkin untuk ikhtisar agregat setelah mengukur skala aktual. Komponen saat ini bukanlah kanvas sejuta node tanpa batas atau mesin penalaran semantik. Kedua komponen mendukung label, data, kebijakan, dan registri ekstensi milik aplikasi; keduanya tidak memerlukan backend domain tertentu.

Editor riset Prism merupakan antarmuka yang diimplementasikan secara independen di atas inti terbuka Tiptap/ProseMirror. Ini tidak menyertakan templat Notion Tiptap berbayar. Gaya interaksi blok bukanlah format penyimpanan atau model pembuktian. Kolaborasi waktu nyata, identitas blok yang tahan lama, draf luring, perintah semantik khusus domain, dan pemeriksaan bukti memerlukan protokol host eksplisit dan tidak tersirat oleh kontrol blok. Rangkaian penerimaan peramban mencakup penyeretan aktual, pergerakan papan ketik, tata letak gelap sempit, aksesibilitas, dan snapshot sumber berseri yang persis. Sampel pengetikan 2000-blok terpisah mencatat waktu dari beforeinput hingga animation-frame; ini adalah pengukuran diagnostik lokal, bukan INP lapangan atau klaim editor tercepat.

### Komponen tambahan yang diekspor {#additional-exported-components}

| Komponen / helper | Titik masuk | Tujuan |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Pemilih emoji yang dapat dicari (dataset ~80 kB gz; impor melalui subjalurnya agar tetap tercakup per rute) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Bilah paginasi kursor-buram yang aksesibel (`first`, `previous`, `next`, `pending`, `labels`, `status`) dengan pelestarian fokus |
| `<Rail>` | `@omnitron-dev/prism/components` | Rel item horizontal dengan scroll-snap CSS beserta `itemWidth` responsif dan panah gulir yang peka terhadap hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip status hitung mundur yang peka lokal dan bertransisi melintasi `later` → `soon` → `urgent` → `overdue` dengan tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Slot penempatan `tile`/`banner`/`compact` yang dapat diciutkan dengan status pemuatan yang mempertahankan tata letak |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper status akordeon terkontrol/tak terkontrol |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Pemicu batas kesalahan imperatif dan helper penguraian stack-frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler Markdown dan helper konversi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitif dan ekstensi bilah alat TipTap yang dapat dikustomisasi |

## Impor komponen opt-in {#opt-in-component-imports}

Console mengimpor komponennya melalui titik masuk paket khusus. Setiap entri memiliki baik JavaScript maupun deklarasi dalam build yang diterbitkan, sehingga aplikasi dapat menggunakan navigasi, umpan balik, dan tabel data tanpa memuat peta atau editor teks kaya.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Grup komponen berikut dapat diimpor secara independen:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (ditambah subjalur stylesheet `*/styles.css` khusus untuk `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, dan `research-editor`).

Gunakan `@omnitron-dev/prism/core` untuk `PrismProvider` dan hook intinya, `@omnitron-dev/prism/ui` untuk primitif MUI v9 yang ringan serta `PrismDatePicker`, `@omnitron-dev/prism/layouts` untuk komposisi tata letak, `@omnitron-dev/prism/state` untuk store, dan `@omnitron-dev/prism/netron` untuk RPC serta guard autentikasi. Barrel root tetap kompatibel, tetapi impor opt-in memberi konsumen kendali yang lebih ketat terhadap graf dependensinya.

## Lihat juga {#see-also}

- [Blok](./blocks.md) — komposit halaman penuh yang dibangun dari komponen
- [Tata letak](./layouts.md) — komponen shell
- [Formulir](./forms.md) — `<Field>` + formulir berbasis skema
- [Katalog hook](./hooks-catalog.md) — seluruh 55 hook React
- [Tema](./theme.md) — warna, tipografi, mode gelap
