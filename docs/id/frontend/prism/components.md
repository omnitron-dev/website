---
sidebar_position: 2
id: "id/frontend/prism/components"
slug: "/id/docs/frontend/prism/components"
title: "Katalog komponen"
description: "Referensi per komponen untuk widget di Prism."
locale: "id"
canonicalId: "frontend/prism/components"
canonicalSha256: "1ef8e0e6ee99cab7"
---

# Katalog komponen {#components-catalog}

Pilih tugas, coba contohnya, dan buka **Source code** untuk memeriksa TypeScript.
Referensi tetap tersedia saat JavaScript dinonaktifkan.

| Tugas | Buka |
| --- | --- |
| Menjelaskan kesalahan atau menampilkan progres | [Status dan umpan balik](#status--feedback) |
| Menawarkan muat ulang tanpa kehilangan draf | [Pemberitahuan pembaruan](#update-notices) |
| Menyajikan catatan data | [Tampilan data](#data-display) |
| Berpindah antarlayar | [Navigasi](#navigation) |
| Mengumpulkan input | [Formulir](#input--form) |
| Mengatur tata letak halaman | [Utilitas tata letak](#layout--utility) atau [tata letak halaman](./layouts.md) |
| Menyusun ruang kerja dokumen | [Tata letak dokumen](#doclayout) atau [ruang kerja riset](./research.md) |

Gunakan [blok](./blocks.md) untuk bagian layar yang lengkap.
Periksa [impor](#per-component-subpaths) dan [perilaku keyboard](#accessibility--across-the-catalog)
sebelum mengintegrasikan komponen.

## Status & umpan balik {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Contoh ini dimulai dalam status valid. Pilih **Show validation error** untuk memeriksa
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
| `icon` | `ReactNode \| false` | (turunan) | Penimpaan (atau `false` untuk menyembunyikan) |
| `closable` | `boolean` | `false` | Menampilkan tombol tutup |

**`<FormAlert>`** adalah permukaan kanonis untuk kesalahan formulir **sebaris (inline)**
— toast/snackbar dicadangkan untuk kejadian latar belakang
sementara. Nilai defaultnya adalah `severity="error"`; teruskan pesan sebagai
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

Pertahankan editor tetap terpasang (mounted) saat build baru tiba. Buat satu monitor per
aplikasi dan render pemberitahuannya di atas router. Pembaca (reader) adalah milik
aplikasi Anda. Dalam contoh ini, server mempublikasikan `{ "version": "…" }`
di `/build.json` dan HTML memuat `<meta name="build">` yang sesuai.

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
status tepercaya yang secara eksplisit mengotorisasi atau mengakhiri penahanan (hold). Tentukan cara
menampilkan setiap status sebelum mengaktifkan respons pemblokiran.

| Snapshot | Yang dilihat pengguna | Kapan berubah |
| --- | --- | --- |
| `current` | Tidak ada pemberitahuan | Juga merupakan snapshot server awal, sebelum pembacaan pertama. |
| `scheduled` | Pengumuman non-pemblokir | `checkAt` opsional dalam milidetik epoch meminta pembacaan ulang. Mencapainya tidak dapat memulai penahanan. |
| `holding` | Modal dengan `title` yang wajib diisi | Status terverifikasi atau `updates.hold(data)` setelah penolakan pemeliharaan terautentikasi. |
| `unconfirmed` | Pemberitahuan pemblokir tetap terbuka | Pembacaan gagal atau konektivitas terputus saat menahan. Tawarkan `updates.refresh()`. |
| `available` / `load-error` | Pemberitahuan non-pemblokir dengan tindakan yang Anda sediakan | Build berbeda atau kesalahan preload Vite. Kesalahan sumber daya saja tidak dapat membuktikan adanya pembaruan. |

`useUpdateMonitor` memulai dan melepaskan observer bersama komponennya.
Interval default adalah 60 detik dalam kondisi normal dan 5 detik saat diblokir.
Pembacaan mengalami timeout setelah 5 detik. Tab yang tersembunyi atau offline menghentikan polling dan
memeriksa kembali saat kembali aktif. Pembacaan yang gagal saja tidak dapat menghapus penahanan. Pertahankan
formulir tetap terpasang di balik modal. Tombol Escape dan klik backdrop tidak dapat menutupnya.
Monitor tidak pernah memuat ulang tab atau mencoba ulang operasi pengguna.
Untuk menginisialisasi monitor dalam modul bootstrap awal atau kode yang netral terhadap server
tanpa menarik React atau MUI, impor `createUpdateMonitor` (serta tipe-tipenya
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`)
dari `@omnitron-dev/prism/update-monitor` — ini mengekspor factory yang persis sama
seperti `@omnitron-dev/prism/components/alert` sambil menjaga `useUpdateMonitor` dan
`UpdateNotice` tetap berada di dalam entri UI.
Lihat cara [Console menangani rute yang gagal](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` juga mengekspor `<NotificationCenter>`, sebuah
dialog notifikasi yang dapat diakses dengan keyboard yang digunakan oleh Console dan ruang kerja
riset kolaboratif. Membuka dialog tidak pernah menandai item sebagai telah dibaca secara otomatis;
host menyediakan `items: NotificationCenterItem[]` yang terotorisasi dan terpaginasi,
`unreadCount`, status filter `unreadOnly`, serta callback `onOpenItem`, `onMarkRead`, dan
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

`<ConfirmDialog>` adalah komponen terkontrol — hubungkan `open` /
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

`onConfirm` dapat bersifat asinkron — teruskan `loading` untuk menampilkan spinner
saat promise diselesaikan. Preset `<DeleteDialog>` juga diekspor. Teruskan
`mobileSheet` (default `false`) pada `<ConfirmDialog>` atau `<DeleteDialog>` — atau
terapkan helper `mobileDialogSheetSx` yang diekspor dari
`@omnitron-dev/prism/components/confirm-dialog` ke komponen MUI kustom
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` — untuk merender bottom sheet
di bawah `sm` (hingga `90dvh`, sadar safe-area dan `env(keyboard-inset-height)`,
konten dapat digulir, dan tindakan dapat terlipat) sembari membiarkan desktop, `fullScreen`,
dan `scroll="body"` tetap tidak berubah.

Untuk peninjauan operasional yang panjang di mana judul dan tombol keputusan harus tetap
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

Hilangkan `onClose` selama peninjauan belum dapat ditutup dengan aman; fokus kembali ke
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

Tooltip MUI standar dengan integrasi tema Prism. Bungkus satu
elemen anak tunggal (bukan fragment).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="id" />

Bilah pemuatan viewport penuh — penggunaan umumnya adalah sebagai fallback Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Teruskan `portal` untuk merender melalui portal, atau timpa
indikator progres melalui `slots.progress` / `slotProps.progress`.
`SplashScreen` (layar penuh bermerek) dan `Spinner` (sebaris) juga
diekspor.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="id" />

Placeholder animasi saat data dimuat.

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

Kartu status kosong yang ramah. Gunakan pada setiap daftar yang mungkin kosong.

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

`illustration` dan `icon` keduanya menerima `ReactNode` (tidak ada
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

Menangkap kesalahan render sinkron. Tidak menangkap kesalahan asinkron / event-
handler — kesalahan tersebut ditangani melalui handler kesalahan window global.
Hilangkan `fallback` untuk menggunakan layar kesalahan bawaan (dengan detail stack
mode dev).

Tempatkan batas rute (route boundary) di sekitar outlet dan pertahankan editor persisten
di luarnya. Jika nilai `resetKeys` baru menyebabkan kegagalan, boundary
menampilkan fallback sekali. Perubahan berikutnya pada key akan mereset
fallback yang sudah terlihat. Ini mencegah percobaan ulang rute yang gagal selama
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

Varian linear dan melingkar; mode determinat dan indeterminat.
(Tidak ada ekspor tunggal `<Progress>` — pilih
komponen spesifiknya.)

`CountdownRing` menghitung mundur menuju **tenggat waktu** (`Date` atau string
ISO), bukan untuk durasi: komponen ini bertahan melewati remount dan
tab di latar belakang, keduanya merupakan kasus di mana timer durasi sering keliru.
`totalMs` hanyalah penyebut untuk fraksi yang terisi — hilangkan
properti ini dan cincin akan mulai penuh. Komponen beralih ke `warningColor` di bawah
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
diwarisi dari `Card` — tetapi prop tersebut adalah *header kartu*, bukan
statistik. Sebuah tile yang diberi `title` dan `total` akan merender header dengan
statistik kosong di bawahnya, itulah sebabnya pasangan yang salah tidak terlihat
rusak sekilas. Pada kontainer sempit, `StatCard` menggunakan inline
container query (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
saat `icon` disediakan): kolom teks terlipat dengan rapi (`minWidth: 0`,
`overflowWrap: 'anywhere'`), skeleton pemuatan dibatasi pada `maxWidth: '100%'`, dan
pembungkus `icon` dekoratif (`aria-hidden="true"`) tersembunyi otomatis di bawah
`10rem`.

| Prop | Tipe | Default | Catatan |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Bobot visual |
| `title` | `ReactNode` | — | Judul header kartu |
| `subheader` | `ReactNode` | — | Subjudul header kartu |
| `headerAction` | `ReactNode` | — | Slot header kanan atas |
| `actions` | `ReactNode` | — | Baris tindakan footer |
| `disablePadding` | `boolean` | `false` | Hapus padding konten |

Card memperluas `Card` milik MUI, sehingga prop MUI (`onClick`, `elevation`,
`sx`, …) diteruskan langsung. `CardSection` dan `StatCard` juga
diekspor. Kartu biasanya disusun dalam `<Grid>` — `<Card>`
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
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | URL gambar; fallback ke inisial |
| `name` | `string` | — | Digunakan untuk inisial + teks alt |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Titik indikator status |
| `badge` | `ReactNode` | — | Lencana sudut (mis. hitungan) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Fallback bersifat **deterministik** — nama yang sama selalu menghasilkan
warna + inisial yang sama, sehingga pengguna dapat dikenali secara visual
bahkan tanpa foto.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="id" />

`<Badge>` membungkus Badge MUI (gunakan `badgeContent` / `variant="dot"`).
Untuk overlay jumlah, helper `<CountBadge>` (dengan `count` /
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

Tabel tingkat rendah. Untuk sebagian besar tabel aplikasi, sebaiknya gunakan
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) atau
`<AdminDataTable>` (diekspor ulang dari `components/admin-filters`)
yang menambahkan pemfilteran, pengurutan, paginasi, dan aksi baris.

`<Table>` digerakkan oleh konfigurasi — teruskan `columns` + `data` (komponen ini bukan
komposisi bergaya MUI dari `<TableRow>` / `<TableCell>`):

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

Mulai Prism 0.4.13, atur `rowHeader: true` pada kolom yang mengidentifikasi setiap rekaman. Sel-selnya menjadi header baris native, sehingga pembaca layar dapat mengidentifikasi rekaman saat membaca nilai pengukuran di kolom lain.
Komponen ini juga mendukung prop `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — merender satu
`<tbody>` berlabel per grup pada halaman saat ini dengan baris `data-group-header` yang tidak dapat dipilih,
dilewati oleh navigasi tombol panah `TableViewport`, dan dikecualikan dari
hitungan paginasi sambil tetap mempertahankan indeks halaman asli di callback baris),
serta `loading` (lihat `TableProps`). Baik `Table` maupun `AdminDataTable` menggunakan
`TableViewport` yang dibatasi dan dapat difokuskan dengan keyboard bersama `scrollLabel` yang dapat dilokalkan.
Paginasi tetap berada di luar area gulir dan menyesuaikan dengan lebar kontainer;
`maxHeight` membatasi jumlah baris. Sel header yang melekat (*sticky*) menggunakan permukaan tema yang buram.
Baris dengan `onRowClick` menerima tombol Enter dan Space ketika baris itu sendiri sedang difokuskan;
event keyboard dari kontrol bersarang tetap mempertahankan perilaku aslinya.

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

Pertahankan paginasi di luar `TableViewport`. Komponen ini menyediakan area gulir, bukan data
baris, pengurutan, atau implementasi paginasi kedua.

Untuk perbandingan numerik dengan rentang bersama di mana pengguna pembaca layar dan pembaca
visual membutuhkan nilai pasti di samping penanda visual, `@omnitron-dev/prism/components/table`
(juga diekspor ulang dari `@omnitron-dev/prism/components` dan root) mengekspor
`ComparisonScale` (bersama `ComparisonScaleProps` dan `ComparisonScaleRow`):

```tsx
import {
  ComparisonScale,
  type ComparisonScaleProps,
  type ComparisonScaleRow,
} from '@omnitron-dev/prism/components/table';

const rows: readonly ComparisonScaleRow[] = [
  { id: 'p50', label: 'Median', value: 42, shape: 'circle' },
  { id: 'p95', label: 'p95', value: 118, shape: 'diamond' },
  { id: 'p99', label: 'p99', value: null, shape: 'triangle' },
];

const scaleProps: ComparisonScaleProps = {
  caption: 'Request latency by percentile',
  min: 0,
  max: 150,
  unit: 'ms',
  rows,
  formatValue: (v) => `${v} ms`,
  missingLabel: 'N/A',
};

<ComparisonScale {...scaleProps} />;
```

`ComparisonScale` merender `<table>` native dengan header baris, jalur dot-plot
SVG dekoratif (`aria-hidden="true"`), dan nilai `<bdi>`. Setiap baris menggunakan
salah satu dari empat bentuk penanda yang berbeda (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` dirender di awal rentang, `null` merender `missingLabel` (bawaan
`'—'`) tanpa penanda, dan batas yang tidak valid, ID duplikat, bentuk yang tidak didukung, atau
nilai di luar rentang akan melempar `RangeError`.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (juga
diekspor ulang dari `@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` dan `@omnitron-dev/prism`) menyediakan
tabel administratif yang mendukung paginasi server, pengurutan, dan pemilihan berbasis
`TableViewport` dengan pemisahan status baca (*read-state*) secara eksplisit sehingga baris usang dan total
prematur tidak pernah bocor di seluruh perubahan kueri atau otorisasi.

| Status | Props | Perilaku yang dirender |
| --- | --- | --- |
| Pembacaan pertama atau perubahan cakupan | `loading={true}` (diprioritaskan di atas `refreshing`) | Mengatur `aria-busy="true"` pada tabel, merender label `role="status"` (`loadingLabel`, bawaan `'Loading data…'`) di luar tabel yang sedang sibuk, menampilkan baris kerangka `aria-hidden`, serta menyembunyikan baris sebelumnya, `loadError`, `renderExpanded`, `bulkActions`, dan `TablePagination` (menekan total prematur `0–0 of 0`). |
| Menyegarkan halaman terotorisasi yang sama | `refreshing={true}` dengan `data` terkonfirmasi (`loading={false}`) | Mengatur `aria-busy="true"`, mengumumkan `refreshingLabel` (bawaan `'Refreshing data…'`) di luar tabel, mempertahankan baris saat ini dan rentang agar tetap terlihat dalam mode baca-saja, menonaktifkan pengurutan, pemilihan, navigasi keyboard `TableViewport` dan paginasi, menyembunyikan `bulkActions` dan `loadError` parsial, mengatur `inert` pada `<tbody>`, serta memblokir aktivasi pointer, klik, perubahan, pengiriman, dan keyboard dari **portal React** di dalam sel atau baris yang diperluas (membiarkan `Tab` dan `Escape` tetap aktif untuk perpindahan fokus dan penutupan). |
| Segarkan tanpa baris yang dapat digunakan | `refreshing={true}` dengan `data={[]}` | Hanya merender status `refreshingLabel` dan kerangka `aria-hidden`; menyembunyikan `emptyMessage`, `loadError`, paginasi, dan `Previous page`. |
| Kueri kosong terkonfirmasi | `data={[]}`, `total={0}`, `!loading && !refreshing`, tanpa `loadError` | Merender `<EmptyIcon />` dan `emptyMessage` (`role="status"`), tanpa rentang paginasi dan dengan header pengurutan biasa yang tidak interaktif. |
| Halaman berikutnya kosong | `data={[]}`, `total > 0`, `!loading && !refreshing`, tanpa `loadError` | Mengumumkan `paginationLabels.emptyPage` (bawaan `'No rows on this page'`) dan merender tombol `Previous page` yang dapat difokuskan (`paginationLabels.previousPage`) saat `page > 0` tanpa rentang yang menyesatkan. |
| Pembacaan gagal | `loadError` tidak kosong, `!loading && !refreshing` | Dengan `data={[]}`: menampilkan `loadErrorLabels.empty` (`'Could not load this data'`) + detail error, menekan `emptyMessage` dan paginasi, serta menjaga `Previous page` tetap aktif saat `page > 0`. Dengan `data.length > 0`: merender banner peringatan (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) di atas baris yang ada. |

`AdminDataTable` tidak menyimpan cache internal untuk halaman-halaman sebelumnya. Aktifkan
`refreshing` **hanya** ketika pengguna terautentikasi, izin, ruang kerja,
filter, pengurutan, dan halaman tidak berubah. Kapan pun salah satu dari hal tersebut berubah, bersihkan
`data`, `total`, `selectedKeys`, menu baris yang terbuka, dan `loadError` sebelumnya, atur
`loading={true}`, serta abaikan balasan yang terlambat dari permintaan yang telah digantikan.

```tsx
import { useState } from 'react';
import {
  AdminDataTable,
  type ColumnDef,
} from '@omnitron-dev/prism/components/admin-filters/admin-data-table';

interface OrderRow {
  id: string;
  number: string;
  status: string;
}

const columns: ColumnDef<OrderRow>[] = [
  { key: 'number', header: 'Order', sortable: true, render: (row) => row.number },
  { key: 'status', header: 'Status', render: (row) => row.status },
];

export function OrdersTable({
  rows,
  total,
  page,
  isScopeChange,
  isSameQueryRefresh,
  loadError,
  onPageChange,
}: {
  rows: OrderRow[];
  total: number;
  page: number;
  isScopeChange: boolean;
  isSameQueryRefresh: boolean;
  loadError: string | null;
  onPageChange: (nextPage: number) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set());

  const handlePageChange = (nextPage: number) => {
    setSelectedKeys(new Set());
    onPageChange(nextPage);
  };

  return (
    <AdminDataTable<OrderRow>
      columns={columns}
      data={rows}
      total={total}
      page={page}
      pageSize={25}
      onPageChange={handlePageChange}
      rowKey={(row) => row.id}
      loading={isScopeChange}
      refreshing={isSameQueryRefresh}
      loadingLabel="Loading orders…"
      refreshingLabel="Refreshing orders…"
      emptyMessage="No orders found"
      loadError={loadError}
      loadErrorLabels={{
        empty: 'Could not load orders',
        partial: 'Some orders could not be loaded',
      }}
      paginationLabels={{
        emptyPage: 'No orders on this page',
        previousPage: 'Previous page',
      }}
      selectable
      selectedKeys={selectedKeys}
      onSelectionChange={setSelectedKeys}
    />
  );
}
```

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="id" />

Pembungkus ApexCharts dengan konfigurasi bawaan yang sadar tema.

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

`useChart` menggabungkan penimpaan Anda ke dalam bawaan bertema Prism
(warna, garis kisi, tooltip, font). Selalu gunakan fungsi tersebut
daripada meneruskan opsi ApexCharts mentah — agar tema tetap
konsisten.

Entri `components/chart` mandiri menjaga agar grafik terpisah dari barrel komponen utama
aplikasi. Pustaka plotting dimuat secara *lazy*. Tinggi numerik mencadangkan ruang
plot selama pemuatan; pembungkusnya dapat menyusut di dalam ruang kerja flex/grid.
Tooltip dan legenda mewarisi tema aktif, termasuk prefiks variabel CSS
kustom. `prefers-reduced-motion` menonaktifkan animasi meskipun pemanggil mengaktifkannya.

Untuk deret waktu operasional, gunakan garis lurus, satuan eksplisit, dan label waktu
lokal/UTC. `ChartSeries` menerima `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` dan
`Array<{ x: string | number; y: [number, number] | null }>` (untuk interval `rangeBar` dan
`rangeArea`, sementara `number[]` tingkat atas tetap numerik untuk grafik pie/donut).
Gunakan `null` (`y: null`) untuk sampel yang hilang; jangan menggantinya dengan nol atau menghubungkan
celah yang panjang. Sediakan nama yang dapat diakses (`role="img"`, `aria-label`) serta alternatif
tabular ketika nilai pasti menjadi penting. Kontrol pemilihan harus berupa tombol biasa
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

| Prop | Tipe | Bawaan |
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

Kendalikan status buka/indeks dengan `useLightbox`, lalu sebarkan (*spread*)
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

Pilih titik pada lapisan GeoJSON lokal, geser peta, atau hapus pilihan. Contoh ini berjalan dengan worker peta yang sudah dikemas beserta datanya sendiri.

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
fallback saat error (`fallbackSrc` URL atau `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, dirender bahkan saat
menampilkan `fallback` atau ketika `src`/`srcSet` kosong),
pemuatan *lazy* secara bawaan (nonaktifkan dengan `disableLazy`), dan
`placeholder` pemuatan opsional. (`ratio` adalah nama prop-nya — bukan
`aspectRatio`.) Pembaruan sumber (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`) memajukan generasi render internal yang memasang ulang
`<img>` di bawahnya secara sinkron dan mengabaikan callback `onLoad`/`onError` usang
dari permintaan yang telah digantikan, sehingga menghindari kilatan piksel usang selama transisi
cepat `A → B → A`.

Untuk permukaan unggah/ubah avatar atau banner interaktif, impor `<ImageAction>`
(bersama `Image` dan `ImageWithDefault`) dari
`@omnitron-dev/prism/components/image`:

```tsx
import { ImageAction } from '@omnitron-dev/prism/components/image';

<ImageAction
  variant="avatar" // 'avatar' | 'banner'
  src={user.avatarUrl}
  alt={user.name}
  label="Change avatar"
  onClick={openAvatarPicker}
/>
```

`ImageAction` membungkus `<Image>` dalam satu `ButtonBase` yang dapat diakses dengan
`CameraIcon` di tengah (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); pertahankan aksi hapus apa pun sebagai
tombol saudara (*sibling*) alih-alih menyarangkan elemen interaktif di dalamnya.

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

Setiap tag berbentuk `{ id, name, slug, postCount, … }`; cloud menskalakan ukuran
tag secara proporsional terhadap `postCount`. `variant="list"` merender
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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Jejak tautan breadcrumb |
| `heading` | `string` | — | Judul halaman di atas breadcrumb |
| `activeLast` | `boolean` | `false` | Menjaga tautan terakhir tetap dapat diklik |
| `backHref` | `string` | — | Menampilkan panah kembali sebelum judul |
| `action` | `ReactNode` | — | Slot aksi di sisi kanan |
| `linkComponent` | `ElementType` | — | `Link` router untuk navigasi sisi klien |

Berikan `linkComponent` (misalnya `Link` dari react-router) agar tautan
breadcrumb tetap berjalan di sisi klien. Berikan tujuan yang valid pada item leluhur dan biarkan halaman saat ini tanpa `href`. Halaman saat ini diumumkan dengan `aria-current="page"`. Tautan kembali, breadcrumb, dan overflow yang diciutkan menerapkan ukuran target interaktif minimal `24 × 24` px. Situs ini menyertakan koreksi Prism yang menjaga kedua level tetap terbaca pada tema aktif sebelum hidrasi.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="id" />

Menu dropdown. Dipasangkan dengan `<IconButton>` atau pemicu lainnya:

`<Menu>` digerakkan oleh konfigurasi — berikan `items` (sebuah `MenuItemDef[]`), dan
kendalikan status buka/anchor menggunakan hook `useMenu`. Tidak ada
komponen turunan `<MenuItem>` / `<MenuDivider>`:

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

Dropdown multi-kolom untuk situs dengan navigasi yang dalam. Komponen ini
digerakkan oleh konfigurasi — berikan array `data` (tidak ada komponen turunan
`<MegaMenuColumn>`). Gunakan `MegaMenu` (otomatis), atau varian eksplisit
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Kartu ringkas untuk hub navigasi. `<NavCard>` bernavigasi melalui
`to` + `linkComponent` (bukan `href`); `icon` bertipe `ReactNode`.
`<NavCardGrid>` membungkus secara otomatis berdasarkan `minTileWidth` (bukan jumlah
`columns` tetap):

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

Penyusun navigasi sidebar. `<DashboardLayout>` menggunakannya secara
internal; Anda juga dapat menggunakannya secara mandiri:

Digerakkan oleh prop `data` — array bagian, masing-masing dengan
`subheader` opsional dan array `items` (status aktif
diturunkan dari router secara otomatis):

```tsx
import { MenuIcon, FilterIcon } from '@omnitron-dev/prism/icons';

<NavSection
  data={[
    {
      subheader: 'Main',
      items: [
        { title: 'Dashboard', path: '/', icon: <MenuIcon /> },
        {
          title: 'Settings',
          path:  '/settings',
          icon:  <FilterIcon />,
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

Berikan elemen ikon React secara langsung, atau berikan kunci ikon string bersama map
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` (tanpa
`render.navIcon`, kunci string dirender sebagai teks literal).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
adalah varian tata letak eksplisitnya.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="id" />

Bilah pemuatan di bagian atas halaman — ditampilkan selama transisi rute. Berikan
`pathname` saat ini (dan secara opsional `search`) dari
router; bilah akan selesai saat nilai tersebut berubah:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (default 100ms) mencegah kedipan pada transisi yang cepat.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="id" />

`<Stepper>` digerakkan oleh konfigurasi — berikan array `steps` (tidak ada
komponen `<Step>` terpisah):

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

Horizontal secara default; berikan `orientation="vertical"` untuk stepper
samping. `StepperActions` + `useStepper` menangani pengkabelan next/back/reset.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="id" />

Tidak ada komponen `<Tab>` terpisah. Anda dapat memberikan array `tabs`
berisi `{ value, label, content }`, atau menyusun anak `<TabPanel>`
— `<Tabs>` membangun strip tab dari `value` / `label` setiap panel
dan merender panel yang aktif. `onChange` menerima nilai baru secara langsung.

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

Hook `useTabs` mengelola status nilai aktif untuk Anda saat Anda
membutuhkannya di luar komponen.

Tab tidak terkontrol memilih item yang diaktifkan. Jika setiap item dinonaktifkan, tidak ada
panel aktif. Tab terkontrol yang `value`-nya tidak ada atau dinonaktifkan juga membiarkan semua
panel sebaris tetap tidak aktif. Untuk pratinjau baca-saja atau tampilan yang menunggu hidrasi,
simpan pilihan dalam status `value` dan `onChange` terkontrol sambil merender
konten awal di luar strip tab yang dinonaktifkan (atau melalui `panelId` eksternal);
mengaktifkan tab kemudian akan mengaktifkan pilihan tersebut. Berikan `panelId` pada `TabItem` untuk menautkan tab ke panel eksternal saat
`content` dihilangkan, dan atur `compactBelow` (`Breakpoint | number`) untuk mengukur
slot fleksibel strip tab (tidak termasuk `action`) melalui `ResizeObserver` dan beralih
ke `NativeSelect` di bawah ambang batas — memindahkan fokus dengan rapi saat mode
berubah, mempertahankan pilihan tanpa memicu `onChange`, serta mengubah peran panel
menjadi `role="region"` (tab yang dapat ditutup tetap berupa tab pada semua lebar).

Untuk tab yang dapat ditutup satu per satu, atur `closable: true` pada setiap item dan berikan
`onClose(value)`. Ikon tutup merupakan bagian dari tab tersebut, dan tombol **Delete** meminta
penutupan saat tab memiliki fokus. Mengklik ikon tutup tidak memilih tab yang tidak aktif.
`closeDisabled` menangguhkan penutupan sambil tetap membiarkan pilihan tersedia;
`closeLabel` menyediakan nama aksesibel yang dilokalkan. Opsi yang sama berlaku pada
anak `TabPanel`. Penutupan bersifat permintaan: pemanggil bertanggung jawab atas konfirmasi dan
penghapusan, serta pemilihan dalam mode terkontrol. Fokus berpindah ke tab berikutnya yang tersedia
setelah penghapusan, atau ke tab sebelumnya saat menutup tab terakhir. Ketika semua tab
dihapus, pemanggil harus mengarahkan fokus ke kontrol pembuatan tab baru atau tindakan
berikutnya yang logis. Tab default tetap tidak dapat ditutup.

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

Bungkus konten dalam `<ScrollSpyProvider>`, tandai setiap area yang dilacak
dengan `<ScrollSpySection id="…">`, dan baca bagian yang sedang terlihat
dari hook `useScrollSpy()` (`activeId`) untuk menggerakkan navigasi Anda
sendiri. Tidak ada widget navigasi lengkap `<ScrollSpy items={…}>`:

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

Melacak bagian mana yang sedang terlihat melalui `activeId`. Digunakan oleh halaman
dokumentasi.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="id" />

Menggulir jendela kembali ke atas setiap kali rute berubah —
berikan `pathname` saat ini dari router:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Komponen ini mengatur ulang posisi gulir saat navigasi — bukan tombol
mengambang "gulir ke atas". Untuk kebutuhan tersebut, lihat hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="id" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Penataan gaya lintas browser untuk pengguliran bawaan. Pada pointer presisi (fine pointer), thumb bersifat
transparan saat diam dan muncul saat kursor diarahkan ke kontainer atau fokus keyboard berada di dalamnya.
Visibilitas tidak mengubah ukuran scrollport. Input sentuh dan mode forced-colors
menjaga kontrol bawaan tetap mudah ditemukan.

`autoHide` bernilai default `true`; atur `autoHide={false}` untuk thumb yang selalu terlihat.
`hideScrollbar` tetap secara eksplisit menyembunyikan bilah gulir sembari mempertahankan kemampuan gulir.
Baseline CSS bersama memberikan perilaku yang sama pada area overflow bersarang.

## Input & formulir {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="id" />

`Field` adalah sebuah **namespace** input yang terintegrasi dengan react-hook-form —
Anda menggunakan `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, dan seterusnya,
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

Anggota yang tersedia mencakup `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor`, dan lainnya.

Setiap text field memperluas prop `TextField` dari MUI ditambah:

| Prop | Tipe | Catatan |
| ---- | ---- | ------- |
| `name` | `string` | Memetakan ke field react-hook-form (wajib) |
| `rules` | `RegisterOptions` | Aturan validasi react-hook-form per field |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Diwarisi dari `TextField` MUI |

Saat Anda membungkus formulir dalam [`<SchemaProvider>`](./forms.md), pesan
skema Zod mengalir ke dalam field (mendukung i18n); `rules`
menimpa secara per field.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="id" />

Chip status/kategori kecil (bukan `<label>` formulir HTML). Gunakan
`color` + `variant` untuk pil status; `StatusLabel` dan
`BooleanLabel` adalah preset:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Entri terisolasinya adalah `@omnitron-dev/prism/components/label`. Variannya adalah
`soft` (default), `filled`, `outlined`, dan `inverted`. Label soft berwarna
mengukur kontras terhadap isian translusennya yang dikompositkan di atas
permukaan paper tema, bukan terhadap warna paper saja. Label tersebut memilih
nada warna dengan kontras minimal 4,5:1 untuk teks kecil, menggunakan skala
tonal yang diperluas dari Prism jika diperlukan. Hal ini juga menangani preset
dengan peran tonal mode gelap yang dibalik. Label inverted menggunakan
permukaan putihnya untuk perbandingan.

Warna tetap terikat pada variabel CSS tema dan prefiks kustom. Palet MUI
standar tanpa nada warna yang sesuai, atau warna merek yang hanya dapat
diselesaikan oleh browser, akan kembali ke teks semantik. `sx` dapat menimpa
tampilan; saat mengubah warna permukaan atau teks, periksa kontras yang
dihasilkan. Sertakan status tertulis di samping warna dan gunakan ukuran teks
yang mudah dibaca di dalam visualisasi yang diskalakan.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="id" />

Input pencarian dengan debounce dan tombol hapus:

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

Saat `debounce > 0`, `onChange` dipicu sekian ms setelah
pengguna berhenti mengetik (menerima string mentah) — menghemat Anda
dari memasang `useDebounce` di setiap titik pemanggilan. Tombol hapus sudah
tersedia secara bawaan. `aria-label` menamai input secara independen dari
placeholder-nya; `clearTooltip` menamai tombol hapus.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="id" />

`<DateRangePicker>` adalah dialog yang dikendalikan oleh hook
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

`variant` adalah `'input'` (default) atau `'calendar'`; teruskan
`translations` untuk melokalkan dialog (termasuk `loading`, `loadError`, dan
`retry` untuk bundel `@mui/x-date-pickers` on-demand yang dimuat saat
dialog pertama kali dibuka — Escape dan Cancel tetap aktif selama pemuatan,
Apply menunggu hingga field selesai dimuat dan divalidasi, dan kegagalan
pemuatan menampilkan banner `role="alert"` dengan kontrol Retry). `<DateRangeInput>`
(formulir inline dua field, yang membuka dialog saat Enter atau Space ditekan
serta menyinkronkan pembaruan eksternal `startDate`/`endDate` bahkan saat
sedang memuat) juga diekspor.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="id" />

Untuk input "berapa lama" (TTL, timeout). Nilainya adalah durasi
**dalam detik** (`null` = permanen/tidak terbatas):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` menerima `number | null` (detik). Teruskan `labels`
untuk melokalkan string satuan.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="id" />

Dropdown negara ISO 3166 dengan bendera + pencarian. Komponen ini
**bebas aset** — konsumen menyediakan daftar `options` (dan
secara opsional resolver `getFlagSrc`); Prism tidak membundel data
negara:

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

Editor rich-text berbasis TipTap dan perender baca-saja. Prop
`toolbar` menerima **preset** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) atau konfigurasi eksplisit
`{ items: [...] }` — bukan array biasa:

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

Perubahan dikirimkan secara sinkron pada transaksi editor; lakukan debounce untuk persistensi atau pratinjau yang mahal di host, bukan pada draf otoritatif.
Item toolbar yang dinonaktifkan meneruskan `disabled` langsung ke `ButtonBase` sehingga
perintah yang tidak tersedia dilewati dalam navigasi Tab dan tidak dapat diaktifkan;
`useToolbarState` mengevaluasi `canUndo` dan `canRedo` secara independen sehingga
stack undo yang kosong tidak pernah menonaktifkan redo.

Untuk bundel yang lebih kecil saat suatu rute tidak memerlukan penyorotan sintaksis atau penyuntingan:

- Impor `Editor` dari `@omnitron-dev/prism/components/editor/plain` untuk
  preset toolbar yang sama dan blok kode polos yang dapat diedit (mempertahankan
  atribut bahasa blok kode) tanpa membundel tata bahasa lowlight atau pemilih
  bahasa.
- Impor `TipTapRenderer` dan `registerTipTapNode` dari
  `@omnitron-dev/prism/components/tiptap-renderer` untuk tampilan baca-saja
  tanpa menarik dependensi editor.

Format penyimpanannya adalah dokumen JSON TipTap — portabel antara
mode edit/lihat, dapat diindeks untuk pencarian teks penuh, lebih aman daripada
HTML mentah. (Ekspor perendernya adalah `TipTapRenderer` — perhatikan huruf T
kapital.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="id" />

Gunakan titik entri khusus untuk menampilkan dokumen TipTap, Markdown, atau HTML yang tersimpan. Impor stylesheet satu kali di entri aplikasi jika konten menyertakan kode yang disorot. Perender memilih format berdasarkan konten yang diterimanya.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop: `content`, `compact`, `className`, `sx`,
`markdownComponents`, dan `routerLinkComponent` (teruskan
`Link` yang sadar-router agar tautan internal tetap berjalan di sisi klien).

Saat merender Markdown dan HTML yang disanitasi tanpa tata bahasa penyorotan sintaksis,
impor `MarkdownView` (bersama `MarkdownProps`) dari
`@omnitron-dev/prism/components/markdown-view` — komponen ini menjalankan `rehypeRaw` →
`rehypeSanitize` → `rehypePlugins` kustom serta mendukung `embeddedMedia="text"`
dan `math` opsional (memuat KaTeX secara lazy bersama
`@omnitron-dev/prism/components/research/styles.css` untuk `$...$`, `$$...$$`,
`\(...\)`, `\[...\]`, dan blok berpagar `math`/`latex`/`tex` sambil menjaga
nilai mata uang seperti `\$5` dan menyalin TeX bersih saat disalin ke papan klip)
sekaligus mengecualikan `rehype-highlight` (`Markdown` di `content-renderer` membungkus
`MarkdownView` dengan penyorotan sintaksis dan berbagi prop `math` yang sama).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="id" />

Palet perintah bergaya `Cmd+K`. Komponen ini mengelola status terbuka secara
mandiri melalui `triggerKey` (default `'k'` + tombol meta platform) — cukup
teruskan `actions`:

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
shortcut?, onSelect }`. Pencocokan fuzzy berdasarkan judul + kata kunci; tombol
panah + Enter; Esc untuk menutup. Teruskan `open` / `onOpenChange` untuk
mode terkontrol.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="id" />

Toolbar filter di atas tabel admin — tipe filter `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range`. State
terpusat: deklarasikan `filters` (`FilterConfig[]`),
simpan satu objek `values`, dan perbarui melalui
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
permukaan tabel admin (atau impor `AdminDataTable` saja dari
`@omnitron-dev/prism/components/admin-filters/admin-data-table` dan `StatusChip`
saja dari `@omnitron-dev/prism/components/admin-filters/status-chip` agar
toolbar filter penuh dan barrel ikon tidak masuk ke dalam chunk rute). Teruskan
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) pada
`AdminDataTable` untuk melokalkan kotak centang pemilihan baris dan pengumuman pilihan.
(Tidak ada ekspor `<AdminFilters>` dan tidak ada fitur
simpan-sebagai-tampilan bawaan.) Kontrol membungkus baris sesuai lebar yang
tersedia. Filter `search` melebar untuk memanfaatkan ruang sisa; kontrol select
dan rentang menyusut sebelum dapat meluap. Gunakan satu field pencarian dengan
debounce per toolbar.

Rentang tanggal menyimpan `<key>From` dan `<key>To`; rentang numerik menyimpan `<key>Min` dan
`<key>Max`. Memperbarui rentang tanggal memancarkan kedua ujungnya dalam satu `onChange`,
sambil mempertahankan nilai filter lainnya. Teruskan `dateRangeTranslations` dan
`dateRangePickerTranslations` pada `<FilterToolbar>` untuk melokalkan input `date-range`
dan popover kalender; `placeholder` per filter pada entri `date-range`
menimpa placeholder rentang tanggal bersama. Rentang parsial, termasuk nol
numerik, dihitung sebagai aktif dan dapat direset. `onReset` memungkinkan host
memulihkan default-nya sendiri.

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

Gunakan `width` untuk anchor kiri/kanan dan `height` untuk atas/bawah
(tidak ada prop `size` prasetel). Varian melalui prop `variant`:
- `temporary` (default) — melapisi konten, menutup saat backdrop diklik
- `persistent` — menggeser konten
- `permanent` — selalu terlihat

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="id" />

Pembungkus konten tumpukan vertikal (`gap` bagian yang konsisten,
`fill` opsional). Komponen ini **tidak** me-render header judul/breadcrumb
— susun `<Breadcrumbs>` + judul di atasnya, atau gunakan tata letak.
Untuk breadcrumb, gunakan komponen mandiri `<Breadcrumbs>`
(di atas):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="id" />

Gunakan `DocSidebar` untuk halaman dan `DocSectionNav` untuk judul di dalam halaman
saat ini. Berikan setiap halaman ID yang stabil dan `href` agar dapat dibuka di tab lain.
Teruskan ID halaman saat ini sebagai `activeId`. Untuk bab yang hanya mengelompokkan topik,
berikan `children`-nya dan hilangkan `href`.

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

#### Memulihkan halaman saat ini sebelum aktivasi {#sidebar-position}

Dengan tata letak Lumen statis, `DocSidebar` mendaftarkan penginisialisasi untuk
halaman saat ini secara otomatis. Indeks kustom dapat menggunakan perilaku yang sama.
Tempatkan root-nya **di dalam** `nav` atau `aside` yang dapat digulir. Gunakan judul
dan ID item pertama yang stabil di server dan klien.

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

Lumen mengumpulkan satu penginisialisasi per dokumen. Ini menghormati fokus keyboard,
target fragmen di dalam sidebar, dan pengguliran manual pembaca. Hook
server mengembalikan objek kosong tanpa renderer pengumpul atau saat
dinonaktifkan. Dengan skrip dinonaktifkan, tautan saat ini tetap ditandai dan dapat digunakan.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="id" />

`<Accordion>` digerakkan oleh konfigurasi — teruskan array `items` (tidak ada
anak `<Accordion.Item>`). Terbuka satu per satu secara default; teruskan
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
Pembungkus praktis `<SimpleAccordion>` juga diekspor; ini menetapkan
`id` dan `aria-controls` berbasis `useId()` yang deterministik pada `AccordionSummary`
sambil menjaga agar `id` deep-link luar tetap utuh di seluruh SSR dan hidrasi.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="id" />

Modul `animate` mengekspor `AnimateBorder` — sebuah `Box` dengan
border gradien animasi — dan `MotionLazy`, sebuah provider yang
memuat fitur framer-motion secara malas/lazy-load (tidak ada pembungkus
animasi masuk generik `<Animate type="fade-up">`):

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
`currentColor` secara default — teruskan warna CSS apa pun, misalnya token
tema melalui `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Memungkinkan Anda mewarnai ikon tanpa mengekspor salinan per warna.

### Drawer pengaturan — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="id" />

Drawer pengaturan dalam aplikasi (mode tema, tata letak, prasetel warna).
Bungkus aplikasi dengan `<SettingsProvider>`, pasang `<SettingsDrawer>`
sekali, dan buka melalui hook `useSettingsDrawer` — tidak ada satu
komponen `<Settings>` tunggal dengan prop `open`/`onClose`:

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

State didukung oleh Prism settings store (`useSettingsStore`
dari `@omnitron-dev/prism/state`) — disimpan secara persisten ke localStorage. Teruskan `labels`
pada `<SettingsDrawer>` (`title`, `reset`, `resetSettings`, `closeSettings`,
`close`, `mode`, `colorMode`, `light`, `dark`, `system`) untuk melokalkan judul
drawer (terhubung ke `aria-labelledby` paper), kontrol panel, dan nama mode tema.

### Log perubahan — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="id" />

Me-render umpan perubahan (tidak ada satu komponen `<Changelog>`
tunggal — susun `<ChangelogTimeline>` yang berisi anak-anak
`<ChangelogEntry>`):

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

- **Manajemen fokus** — `useFocusTrap` di modal/drawer,
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) saat menutup.
- **Navigasi keyboard** — fitur lengkap untuk menu, tab,
  stepper, palet perintah, lightbox.
- **Peran ARIA** — atribut `role` / `aria-*` yang tepat.
- **Teks pembaca layar** — helper gaya `srOnly`, `SkipLink`, dan
  `announceToScreenReader` (`@omnitron-dev/prism/core`) untuk tombol
  khusus ikon dan indikator ber-state.
- **Gerakan berkurang** — animasi menghormati `prefers-reduced-motion`.

Tombol / input / pilihan mewarisi fondasi aksesibilitas MUI v9,
yang memenuhi standar WCAG 2.1 AA secara langsung.

## Ref (React 19) {#refs-react-19}

Setiap komponen Prism mengekspos elemen DOM dasarnya melalui
prop `ref` standar. React 19 merutekan `ref` melalui props
secara langsung — **tidak ada pembungkus `forwardRef`** untuk dilalui,
dan titik pemanggilan konsumen juga tidak memerlukan `React.forwardRef`.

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

Komponen yang mengekspos imperative handle melampirkan tipe handle
melalui field `ref?: Ref<HandleType>` pada antarmuka props-nya
— ergonomi titik pemanggilan yang identik, tanpa kerumitan `useImperativeHandle`
di sisi konsumen.

## Prop slot MUI v9 {#mui-v9-slot-props}

Untuk komponen yang memiliki slot (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) Prism mengekspor ulang API `slotProps` milik MUI v9.
Bentuk lama `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
masih berfungsi untuk kompatibilitas ke belakang tetapi memunculkan peringatan penghentian
di mode dev MUI v9 — migrasikan ke `slotProps={{ input: { … } }}`
dan sebagainya saat Anda menyentuh setiap konsumen.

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

Gunakan barrel komponen untuk kontrol di bawah ini. [Indeks paket](../../reference/api-index.mdx) mencantumkan titik masuk khusus untuk fitur yang lebih besar, seperti peta dan editor riset.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Turut diekspor {#also-exported}

Komponen-komponen ini diekspor dari `@omnitron-dev/prism/components` dan belum memiliki entri
di sini. Tercantum dengan signature aslinya alih-alih contoh rekaan — yang
sebelumnya terlewat adalah keberadaannya.

### Daftar dan tata letak {#lists-and-layout}

| Komponen | Signature | Penjelasan |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | Daftar berjendela di atas `@tanstack/react-virtual`. Mengukur baris saat dipasang, sehingga **tinggi variabel berfungsi** dan sebuah baris dapat diperluas tanpa merusak pengguliran. Jaga agar `getKey` tetap stabil dan teruskan array `items` baru saat mengurutkan ulang agar pengukuran baris yang di-cache bertahan saat digulir dan di-render ulang oleh induk yang tidak terkait. Atur `maxHeight` saat induk tidak dibatasi tingginya, misalnya di dalam Dialog (menerapkan `contain: 'content'` alih-alih `'strict'` agar viewport tinggi otomatis tetap terlihat). `onEndReached` mengukur jarak gulir sebenarnya terhadap `loadMoreThreshold` dan terpicu sekali per kunjungan ambang batas (dan lagi saat bagian akhir yang ditambahkan tetap berada dalam jangkauan) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Membungkus setiap anak langsung dalam sel grid |
| `ContentRoot` | styled `div` | Wadah tipografis tempat perender konten menggambar |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navigasi dokumen](#doclayout) dengan rel ringkas opsional |

### Konten {#content}

| Komponen | Signature | Penjelasan |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (di `content-renderer`) menambahkan penyorotan sintaksis; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) me-render Markdown + HTML yang disanitasi tanpa tata bahasa penyorotan; keduanya menerima `math` untuk KaTeX lazy |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Satu emoji dari satu set tanpa memuat dataset pemilih (subjalur mandiri `@omnitron-dev/prism/components/emoji`; state kegagalan SVG Twemoji tetap terisolasi per glif `native`) |
| `FlagIcon` | `{ code, … }` | Bendera negara, seperti yang digunakan oleh `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` yang kembali ke ikon saat sumber gagal dimuat |

### Umpan balik dan overlay {#feedback-and-overlays}

| Komponen | Signature | Penjelasan |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Peringatan di dalam alur alih-alih di tepi halaman. Untuk kesalahan formulir, lihat kebijakan di [Formulir](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar tanpa provider — untuk permukaan yang tidak memiliki `<PrismProvider>` di atasnya |
| `CustomPopover` | `{ … }` | Popover yang menjadi tujuan pembuatan `usePopover()` |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatar yang saling bertumpuk dengan hitungan luapan |

### Bagan {#charts}

| Komponen | Signature | Penjelasan |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Baris legenda, dapat digunakan terpisah dari bagan |
| `ChartLoading` | `{ sx, className, type }` | Kerangka berbentuk bagan |

### Internal navigasi {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal`, dan `NavSectionMini`
adalah API navigasi dan telah didokumentasikan di atas. Bagian-bagian penyusunnya
— `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — diekspor
agar proyek dapat membangun bentuk navigasi yang tidak dicakup oleh keempat prasetel
tersebut. Gunakan komponen-komponen itu hanya dalam kondisi tersebut; prasetel sudah membawa
perilaku aksesibilitasnya.

### Di tempat lain {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker`, dan `MapCoverageLayer` memiliki halamannya
sendiri: [Peta](./maps.md). Input `Field.*` ada di [Formulir](./forms.md).

## Dokumen riset {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="id" />

`@omnitron-dev/prism/components/research` menambahkan alur Markdown → dokumen bertipe → React yang mempertahankan sumber (dan mengekspor `ResearchDiagram` mandiri yang mendukung `embeddedMedia?: 'inline' | 'text'` untuk menerima diagram alur khusus teks yang ketat sebelum memuat Mermaid sambil tetap menjaga mesin non-Mermaid sebagai blok sumber). Impor `@omnitron-dev/prism/components/research/styles.css` satu kali. Modul ini mendukung GFM, jangkar judul Unicode yang stabil, admonisi, tab, KaTeX, dan diagram Mermaid yang ketat. `parseResearchMarkdown(source, documentId)` mengembalikan pohon dokumen, kerangka judul, dan diagnostik; atribut simpul mempertahankan posisi sumber.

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

Gunakan `$...$` / `$$...$$` untuk matematika, pagar `mermaid` untuk diagram, dan pagar `prism` yang berisi `{"type":"quantity","version":1,"props":{"value":3}}` untuk widget terdaftar. `:::note`, `:::warning`, dan `:::tabs` dengan `:::tab{label="..."}` bersarang menggunakan sintaks direktif. Widget kustom adalah komponen React biasa milik host dengan validasi prop berversi yang eksplisit. Sumber tidak dapat mengimpor JavaScript, mendaftarkan komponen, atau memberikan akses. Registri dimiliki oleh masing-masing dokumen, bukan oleh state berskala proses. `TipTapRenderer` juga mengekspos `nodeRenderers` dan `inheritRegisteredNodes`; registrasi global yang ada tetap didukung secara default, sedangkan `ResearchDocument` menonaktifkan pewarisan.

HTML mentah dan konstruksi yang tidak didukung tetap inert dengan diagnostik sumber. Mesin diagram yang tidak didukung mempertahankan sumbernya; Pintora tidak diinterpretasikan sebagai Mermaid. TeX berjalan dengan trust dinonaktifkan dan memiliki batas ekspansi/ukuran. Sumber Mermaid tidak dapat mengubah konfigurasi renderer; SVG yang dirender disanitasi dan ditampilkan sebagai gambar SVG terisolasi, mempertahankan gaya tata letak tanpa menyisipkan CSS yang dikontrol dokumen ke dalam halaman. Elemen aktif dan tautan dihapus; batas gambar browser menonaktifkan skrip dan sumber daya eksternal. Perubahan tema diserialisasi. Diagram dipusatkan hingga lebar alaminya dan menyusut hingga 75% pada layar sempit sebelum menggulir secara horizontal; renderer kustom dapat menggunakan kembali `diagramMediaStyle(viewBox, fit)` dan `useDiagramFontRevision(fontFamily)` dari `@omnitron-dev/prism/components/doc-layout`. Teruskan `sourceProfile="docusaurus"` saat merender konten yang menggunakan jangkar judul `{#id}` eksplisit, tautan fragmen bernamespace, serta callout bergaya Docusaurus (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, callout bersarang dengan titik dua ekstra, pembuka tak berpasangan secara harfiah, pagar utuh di dalam kode/matematika/HTML mentah, dan callout tepat setelah komentar HTML lengkap atau `<div>` berpasangan sederhana). Untuk rendering pesan yang tidak tepercaya atau privat, `Markdown` dari `@omnitron-dev/prism/components/content-renderer` dan `MarkdownView` dari `@omnitron-dev/prism/components/markdown-view` mendukung `embeddedMedia="text"` untuk menampilkan deskripsi gambar sambil menjaga tautan biasa tetap dapat diklik. Batas sumber/AST/blok/sisi membatasi input yang diterima, **bukan waktu eksekusi**: Mermaid berjalan di utas utama browser. Widget milik host harus mematuhi kebijakan aksesibilitas, sumber daya, jaringan, dan izin milik host secara independen. Renderer ini menyediakan presentasi, bukan pemeriksaan bukti atau semantik bukti khusus domain. Host memiliki identitas revisi yang tidak dapat diubah, verifikasi digest, otorisasi, dan publikasi. Blok yang tidak dikenal atau gagal mempertahankan sumbernya alih-alih menyamar sebagai verifikasi yang berhasil.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="id" />

Editor ilmiah berorientasi blok yang menggunakan Tiptap/ProseMirror serta kontrak Markdown, matematika, diagram, dan widget yang sama dengan `ResearchDocument`.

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

`initialSource` sengaja bersifat awal, bukan string terkontrol pada setiap ketukan tombol. Ganti `key` React saat memuat edisi lain atau saat merekonsiliasi konflik secara eksplisit. `onChange` menerima `ResearchSnapshot` sinkron yang tidak dapat diubah (`format`, `blocks`, `getSource()`); operasi penyimpanan tidak menunggu pembaruan yang di-debounce. Simpan Markdown yang dikembalikan, bukan JSON ProseMirror internal. Host memiliki revisi, otorisasi, permintaan penyimpanan, konflik, dan kolaborasi.

| Prop | Tujuan |
| ---- | ------ |
| `initialSource` | Markdown awal. Sumber asli dipertahankan untuk blok yang tidak berubah. |
| `onChange` | Snapshot transaksi; simpan snapshot terbaru dalam sebuah ref untuk menghindari render ulang seluruh aplikasi. |
| `ref` | `getSnapshot()` dan `focus()`. |
| `readOnly` | Mengunci kontrol sekaligus permukaan yang dapat diedit. |
| `maxSourceLength` | Batas panjang sumber dalam unit kode UTF-16, dibatasi oleh batas global parser riset. |
| `labels`, `previewLabels` | Kontrol editor dan label pratinjau ilmiah bersama. |
| `widgets` | Registri `ResearchWidgets` yang eksplisit dan tercakup. |
| `insertions` | Resep blok `{ id, label, source, keywords? }` tambahan yang disediakan oleh host. |
| `blockControls` | Tampilkan satu gutter blok kontekstual (default `true`). Perintah keyboard tetap tersedia saat disembunyikan. |
| `className`, `sx` | Kustomisasi presentasi yang kompatibel dengan tema. |

Ketik `/` di paragraf kosong untuk membuka palet penyisipan. Judul, daftar, daftar tugas, kode, persamaan sebaris, dan tabel GFM polos memiliki struktur yang dapat diedit. Persamaan blok, diagram, widget terdaftar, dan sintaks yang tidak didukung mempertahankan sumber sebagai blok atomik dengan pratinjau ilmiah dan dialog sumber. Gutter kontekstual menawarkan penyisipan dan menu blok pada blok yang diarahkan kursor atau dipilih. Seret grip untuk menyusun ulang urutan; gunakan menu pada perangkat sentuh. Ctrl/Command + Alt + Atas/Bawah memindahkan blok saat ini tanpa pointer. Ketiga jalur tersebut berbagi transaksi ProseMirror berbasis identitas, menolak identitas usang, dan mempertahankan kursor di dalam paragraf yang dipindahkan. Setiap operasi blok diskret merupakan langkah undo independen, terpisah dari pengetikan di sebelahnya. Label `blockMenu` dan `dragBlock` dapat dilokalkan. Hanya satu gutter yang dipasang untuk dokumen; konten ilmiah tidak disalin ke pohon DOM kedua yang dapat diedit. Pengeditan seluruh dokumen dan sumber blok merupakan operasi eksplisit. Beralih ke `readOnly` menutup dialog pengeditan yang terbuka dan mengunci perintah transaksi. Rentang tabel yang tidak didukung dan operasi yang melampaui anggaran ditolak, bukan diratakan atau dipotong secara diam-diam; jika filter ProseMirror menolak transaksi pengeditan dokumen, sumber blok, atau tautan, editor memunculkan `source_rejected` dan tetap membiarkan dialog terbuka dengan input pengguna tetap utuh.

Blok yang tidak disentuh mempertahankan akhiran baris dan sintaks aslinya. Blok yang didukung yang telah diedit diserialisasi dengan escaping Markdown. Ini **bukan** klaim pelestarian byte yang persis setelah setiap pengeditan: transfer clipboard HTML dapat mengkanonisasi Markdown biasa. Atom rumus, sumber ilmiah opak, dan pemformatan yang didukung tetap dipertahankan. Tautan bergaya referensi, tabel sejajar, dan konstruksi yang tidak dikenal tetap menjadi blok sumber alih-alih didekati secara destruktif. ID blok sesi bukan ID publikasi atau sitasi yang stabil; simpan identitas edisi yang tidak dapat diubah dan pencari sumber di dalam model aplikasi.

Pratinjau ilmiah diaktifkan di dekat viewport. React tidak merender ulang dokumen induk untuk setiap transaksi; serialisasi blok yang tidak berubah di-cache berdasarkan simpul ProseMirror yang tidak dapat diubah. Serialisasi dan validasi struktural tetap memiliki biaya yang sebanding dengan dokumen, dan tampilan simpul React memiliki biaya tersendiri. Ukur latensi input browser secara terpisah dari penguraian atau serialisasi; tidak ada jaminan pengeditan waktu konstan atau ukuran dokumen sembarang.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="id" />

Permukaan React Flow yang dapat dikonfigurasi untuk relasi pengetahuan bertipe. Model data bersifat independen dari koordinat simpul React Flow. Sebuah relasi adalah simpul kelas satu dengan kemunculan input dan output yang terurut dan bernama; relasi tidak diratakan menjadi sisi berpasangan yang tidak terkait.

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

Komponen ini tidak mensertifikasi relasi tersebut. Host menentukan apakah relasi merepresentasikan sitasi, hipotesis, derivasi, atau relasi lainnya. Partisipan berulang dalam peran berbeda tetap dipertahankan, dan siklus diperbolehkan. Validasi input menolak identitas duplikat dan referensi menggantung. ID entitas dan ID relasi memiliki namespace yang independen.

| Prop | Tujuan |
| ---- | ------ |
| `data` | `KnowledgeGraphData` dengan entitas dan relasi. |
| `visibleBudget` | Jumlah maksimum simpul entitas + relasi yang terlihat; default 300. |
| `labels` | Kontrol, instruksi, dan diagnostik yang dilokalkan. |
| `onSelect` | Pemilihan entitas atau relasi, termasuk pembersihan pilihan. |
| `layout` | Koordinat yang disediakan host untuk sebuah `KnowledgeProjection`. |
| `onLayoutChange` | Koordinat visual setelah penyeretan; bukan mutasi graf semantik. |
| `renderDetails` | Inspektor host untuk objek yang dipilih. |
| `height` | Tinggi peta, default 560px. |
| `edgeLabelGap` | Jarak ruang kanvas minimum antara label peran yang terukur dan simpul; default 8. |
| `edgeLabelMaxWidth` | Lebar label maksimum sebelum pembungkusan baris, dalam unit kanvas; default 240. |
| `className`, `sx` | Penataan gaya dan integrasi tema. |

Indeks yang dapat dicari dan peta berbagi pilihan. Kontrol perluas membuka ruang kerja layar penuh yang aksesibel yang dialognya mengambil nama aksesibel dari judul graf yang terlihat (`aria-labelledby`) sambil mempertahankan pilihan dan tata letak; Escape atau Ciutkan menutup dialog dan mengembalikan fokus keyboard ke tombol perluas (`labels.title`, `labels.expand`, dan `labels.collapse` melokalkan kontrol ini). Kontrol indeks yang dapat diakses keyboard dan tampilan daftar menyediakan alternatif bagi navigasi spasial. Lingkungan bertetangga terbatas hanya menerima suatu relasi bersama seluruh titik akhirnya. UI melaporkan relasi yang dihilangkan secara eksplisit. Graf berukuran besar dimulai dengan indeks tempat pengguna memilih lingkungan bertetangga; ketiadaan sisi pada tampilan tersebut tidak berarti tidak ada hubungan. Teruskan hanya data yang terotorisasi: anggaran presentasi ini bukan kontrol akses, batas penyimpanan, atau pengganti paginasi sisi server. Kisi default adalah tata letak awal yang deterministik, bukan pengurutan kausal. Gunakan `entityNodeId` dan `relationNodeId` saat menyediakan koordinat.

Label peran berbagi satu lapisan penempatan yang terukur. Setiap kemunculan terurut mempertahankan teks lengkap dan identitasnya, termasuk partisipan berulang. Prism mengukur kotak label yang dirender, membungkus peran yang panjang, dan menempatkan kotak agar bebas dari label dan simpul lain. Label yang bergeser memiliki garis penunjuk bertitik ke titik tengah jalurnya sendiri. Penempatan bersifat deterministik untuk geometri yang terukur; penempatan ini tidak menegaskan tata letak minimal secara global atau menyandikan prioritas semantik melalui posisi.

Komponen menghitung ulang penempatan saat jalur, teks, font, atau dimensi simpul berubah. Geser dan perbesar mentransformasikan geometri dunia yang sama. Kontrol paskan menyertakan label di luar batas simpul; pengeditan berikutnya mempertahankan viewport pengguna. Semua sisi yang diterima tetap terpasang sehingga pemangkasan viewport tidak dapat membuang peran secara diam-diam atau mengubah penempatannya. `visibleBudget` tetap membatasi proyeksi insidensi yang diterima. Pilih sebuah garis untuk memeriksa relasinya serta daftar port terurutnya yang lengkap; indeks yang dapat dicari tetap menjadi alternatif keyboard. Gunakan `useKnowledgeNavigation` dari `@omnitron-dev/prism/components/knowledge-graph` untuk mengelola navigasi lingkungan bertetangga bersarang (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) sambil mempertahankan fokus.

### Pilihan mesin dan cakupan {#engine-choices-and-scope}

Editor ilmiah ini memperluas stack Tiptap/ProseMirror yang sudah ada, sehingga menghindari
model dokumen kedua yang tidak kompatibel. BlockNote menyediakan pengalaman blok
siap pakai di atas ProseMirror; Lexical menyediakan sistem state editor dan plugin
yang berbeda; Slate/Plate, Milkdown, Editor.js, dan Quill menawarkan kontrak integrasi
yang berbeda pula. Tidak ada yang secara otomatis lebih cepat untuk beban kerja ini. Jalur
yang dipilih mempertahankan desain MUI milik host Prism, pelestarian Markdown, dan
rendering ilmiah di bawah satu kontrak. [Panduan performa](https://tiptap.dev/docs/guides/performance)
Tiptap menjadi acuan bagi langganan transaksi dan rendering React yang terisolasi.

React Flow digunakan untuk diagram relasi interaktif yang dapat diinspeksi.
[Panduan performanya](https://reactflow.dev/learn/advanced-use/performance) menjadi acuan
untuk komponen node yang stabil, proyeksi yang dimemoisasi, dan tampilan yang terbatas.
Renderer Canvas atau WebGL seperti Cytoscape atau Sigma tetap menjadi pilihan yang mungkin
di tingkat host untuk ringkasan agregat setelah mengukur skala aktual. Komponen saat ini
bukanlah kanvas sejuta node tanpa batas atau mesin penalaran semantik.
Kedua komponen mendukung label, data, kebijakan, dan registri ekstensi yang dimiliki aplikasi;
keduanya tidak memerlukan backend domain tertentu.

Editor riset Prism adalah antarmuka yang diimplementasikan secara independen di atas
inti Tiptap/ProseMirror terbuka. Editor ini tidak menyertakan templat Notion berbayar dari Tiptap.
Gaya interaksi blok bukanlah format penyimpanan atau model pembuktian. Kolaborasi
waktu nyata, identitas blok yang tahan lama, draf luring, perintah semantik khusus domain,
dan pemeriksaan pembuktian memerlukan protokol host eksplisit dan tidak tersirat oleh
kontrol blok. Rangkaian pengujian penerimaan browser mencakup drag aktual, navigasi
keyboard, tata letak gelap yang sempit, aksesibilitas, dan snapshot sumber yang diserialisasi secara presisi.
Sampel pengetikan 2000 blok terpisah mencatat waktu dari beforeinput ke animation frame;
ini adalah pengukuran diagnostik lokal, bukan INP lapangan atau klaim editor tercepat.

### Komponen tambahan yang diekspor {#additional-exported-components}

| Komponen / helper | Entry point | Tujuan |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Pemilih emoji yang dapat dicari (dataset ~80 kB gz; impor melalui subpath-nya agar tetap tercakup per rute) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Perender glif emoji tunggal tanpa katalog pencarian pemilih |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Perender Markdown + HTML tersanitasi tanpa tata bahasa penyorotan sintaks (mendukung `math` untuk lazy KaTeX) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | Gambar rasio aspek serta tombol aksi avatar/spanduk yang aksesibel (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Bidang formulir unggah berkas terisolasi tanpa pemilih tanggal/waktu atau bundel editor |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | Gaya bottom-sheet seluler yang dapat digunakan kembali di bawah `sm` untuk `<Dialog scroll="paper">` |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Helper gaya chip opt-in untuk membungkus label panjang tanpa spasi sambil menjaga ikon/kontrol hapus tidak menyusut |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | Blok diagram Mermaid mandiri dengan allowlist diagram alur teks `embeddedMedia="text"` |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | Tata letak label peta berurutan berdasarkan prioritas tanpa tumpang tindih di sekitar kontrol MapLibre |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Tampilan TipTap terstruktur hanya-baca tanpa dependensi editor |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Tabel perbandingan numerik rentang bersama yang aksesibel dengan bentuk SVG yang berbeda |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Bilah paginasi kursor buram yang aksesibel (`first`, `previous`, `next`, `pending`, `labels`, `status`) dengan pelestarian fokus |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Helper pemformatan desimal dan jumlah koin presisi yang netral server (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | Factory pemantau pembaruan yang netral server tanpa React atau MUI |
| `<Rail>` | `@omnitron-dev/prism/components` | Rel item horizontal dengan CSS scroll-snap, `itemWidth` responsif, dan panah gulir yang peka terhadap hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip status hitung mundur yang peka lokal dengan transisi `later` → `soon` → `urgent` → `overdue` beserta tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Slot penempatan `tile`/`banner`/`compact` yang dapat diciutkan dengan state pemuatan yang menjaga tata letak |
| `useAccordion` | `@omnitron-dev/prism/components` | Helper state akordeon terkontrol/tidak terkontrol |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Pemicu boundary imperatif dan helper penguraian stack-frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin spoiler Markdown dan helper konversi HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitif dan ekstensi bilah alat TipTap yang dapat disesuaikan |

## Impor komponen opt-in {#opt-in-component-imports}

Console mengimpor komponennya melalui entry point paket khusus. Setiap entri memiliki JavaScript maupun deklarasi tipe dalam build yang diterbitkan, sehingga aplikasi dapat menggunakan navigasi, umpan balik, dan tabel data tanpa memuat peta atau editor teks kaya.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Grup komponen berikut dapat diimpor secara independen:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ditambah subpath stylesheet `*/styles.css` khusus untuk `content-renderer`, `knowledge-graph`, `map`, `research`, dan `research-editor`).

Gunakan `@omnitron-dev/prism/core` (atau `@omnitron-dev/prism/core/ltr` untuk aplikasi LTR tetap tanpa `stylis-plugin-rtl`) untuk `PrismProvider` dan hook intinya, `@omnitron-dev/prism/ui` untuk primitif MUI v9 ringan dan `PrismDatePicker`, `@omnitron-dev/prism/layouts` untuk komposisi tata letak, `@omnitron-dev/prism/state` untuk store, `@omnitron-dev/prism/netron` untuk RPC dan guard autentikasi, serta `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` yang netral server saat menghindari dependensi UI klien. Barrel root tetap kompatibel, tetapi impor opt-in memberi konsumen kontrol yang lebih ketat atas graf dependensinya.

## Lihat juga {#see-also}

- [Blok](./blocks.md) — komposit halaman penuh yang dibangun dari komponen
- [Tata letak](./layouts.md) — komponen shell
- [Formulir](./forms.md) — `<Field>` + formulir berbasis skema
- [Katalog hook](./hooks-catalog.md) — semua 55 React hook
- [Tema](./theme.md) — warna, tipografi, mode gelap
