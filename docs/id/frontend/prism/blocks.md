---
sidebar_position: 3
id: "id/frontend/prism/blocks"
slug: "/id/docs/frontend/prism/blocks"
title: "Blok"
description: "Komposit satu halaman penuh — pasang satu, isi slotnya, dan rilis layarnya."
locale: "id"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "6d193e6911aed289"
---

# Blok {#blocks}

Blok berada satu tingkat di atas [tata letak](./layouts.md) dan komponen.
Blok merupakan komposit tingkat yang lebih tinggi — formulir autentikasi + guard,
panel dasbor yang dapat dilipat, data-grid lengkap — yang Anda pasang
ke dalam rute, hubungkan ke callback data Anda, dan langsung rilis.

Impor `AuthBlock`, `DashboardBlock`, dan `DataGridBlock` dari `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formulir autentikasi + route guard {#authblock}

`AuthBlock` adalah sebuah **namespace** yang berisi formulir autentikasi siap pakai —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (komponen yang sama
juga diekspor secara individual sebagai `LoginForm`,
`RegisterForm`, dan sebagainya). Tidak ada satu komponen `<AuthBlock mode="…">`
tunggal — render formulir yang Anda butuhkan dan hubungkan `onSubmit`-nya:

```tsx
import { AuthBlock } from '@omnitron-dev/prism/blocks';

function SignInPage() {
  return (
    <AuthBlock.Login
      onSubmit={async ({ email, password, rememberMe }) => {
        await authService.signIn({ email, password });
        navigate('/');
      }}
      showRememberMe
      showForgotPassword
      onForgotPassword={() => navigate('/recover')}
      showSocialLogin
      socialProviders={[
        { id: 'google', name: 'Google', icon: <GoogleIcon />, onClick: oauthGoogle },
        { id: 'github', name: 'GitHub', icon: <GithubIcon />, onClick: oauthGithub },
      ]}
    />
  );
}
```

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="id" />

### Formulir yang tersedia {#the-forms}

| Anggota (namespace) | Ekspor mandiri | Payload pengiriman |
| ------------------- | -------------- | ------------------ |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Props formulir umum {#common-form-props}

| Prop | Tipe | Catatan |
| ---- | ---- | ------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Handler pengiriman untuk formulir |
| `loading` | `boolean` | Menonaktifkan + menampilkan progres. Opsional — lihat di bawah |
| `disabled` | `boolean` | Menonaktifkan formulir |
| `schema` | `z.ZodSchema` | Menimpa validasi Zod bawaan |
| `labels` | penimpaan label per bidang | Kustomisasi i18n / teks |
| `sx` | `SxProps<Theme>` | Gaya untuk pembungkus formulir |
| `slotProps` | `{ wrapper, submitButton, textField }` | Penimpaan slot MUI |

Formulir ini menggunakan react-hook-form + Zod secara internal — Anda mendapatkan validasi
email dan error tingkat bidang secara otomatis.

**Anda tidak perlu meneruskan `loading` untuk mencegah pengiriman ganda.**
Formulir menunggu `onSubmit` Anda dan menggunakan `isSubmitting` milik
react-hook-form sendiri sebagai fallback, sehingga setiap kontrol dinonaktifkan selama
promise masih tertunda. Teruskan `loading` saat *induk* memiliki status tertunda
yang tidak dapat dilihat oleh formulir — misalnya pengalihan (redirect) yang berjalan setelah masuk,
di mana tombol harus tetap nonaktif melewati selesainya
`onSubmit`.

**Pesan error dari `onSubmit` ditampilkan dalam keadaan tersanitasi.** Penolakan (rejection)
ditangkap dan pesannya dirender di atas formulir, kecuali jika terlihat
seperti sesuatu yang internal — stack frame, errno, fragmen SQL,
jalur file, atau nilai kredensial yang bocor. Pemeriksaan ini mencocokkan *nilainya*, sehingga
"Password must contain at least 2 digits" dan "Reset token expired"
tetap sampai ke pengguna; sedangkan `password=hunter2` dan JWT tidak.

### Props per formulir {#per-form-props}

| Formulir | Prop | Catatan |
| -------- | ---- | ------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` dan `showForgotPassword` bernilai bawaan `true` |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` bernilai bawaan `false`; `requireTerms` bernilai bawaan `true` |
| Register / ResetPassword | `minPasswordLength` | Mengisi skema bawaan (bawaan `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Bawaan 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Detik sebelum Kirim Ulang aktif kembali (bawaan 60) |

Kirim ulang dijaga dari klik kedua selagi permintaan pertama
masih berjalan, sehingga klik ganda mengirimkan satu kode, bukan dua — hal ini
penting pada endpoint dengan batas laju (rate-limited), di mana percobaan kedua
justru mengunci pengguna dari alur yang sedang mereka selesaikan.

### Route guard {#route-guards}

Blok ini juga mengekspor route guard yang dapat dikomposisikan (masing-masing menerima
hook `useAuth` sehingga Anda dapat menghubungkan store autentikasi Anda sendiri):

```tsx
import { AuthGuard, GuestGuard, RoleBasedGuard }
  from '@omnitron-dev/prism/blocks';

<AuthGuard useAuth={useAuth} onUnauthenticated={() => navigate('/sign-in')}>
  <Dashboard />
</AuthGuard>

<RoleBasedGuard
  useAuth={useAuth}
  roles={['admin', 'moderator']}
  roleMatchStrategy="any"
  accessDeniedComponent={<Forbidden />}
>
  <AdminPanel />
</RoleBasedGuard>
```

`AuthGuard` juga menerima `loadingComponent` dan `unauthenticatedComponent`;
`GuestGuard` menerima `loadingComponent`, `onAuthenticated`, dan
`authenticatedComponent`; dan `RoleBasedGuard` selain itu menerima
`permissionStrategy` (`'any' | 'all'`, bawaan `'all'`),
`requireEmailVerified` (bawaan `false`), dan `onAccessDenied` (dipanggil dengan
`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`).

Helper `hasRole`, `hasPermission`, dan `createConditionalRender`
diekspor untuk pemeriksaan inline. `hasRole` dan `hasPermission` bersifat fail-closed:
meneruskan array wajib yang kosong (`[]`) selalu mengembalikan `false`.

## `<DashboardBlock>` — panel konten yang dapat dilipat {#dashboardblock--collapsible-content-panel}

Gunakan `DashboardBlock` untuk bagian berjudul yang memuat, gagal, atau terlipat secara independen dari blok di sekitarnya. Berikan kontennya dan letakkan perintah sekunder di `actions`.

```tsx
import Button from '@mui/material/Button';
import { DashboardBlock } from '@omnitron-dev/prism/blocks';

function RequestsPanel({ count, loading, onRefresh }: {
  count: number;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <DashboardBlock
      title="Requests"
      subtitle="Last 24 hours"
      actions={<Button onClick={onRefresh}>Refresh</Button>}
      loading={loading}
      collapsible
    >
      {count.toLocaleString()} requests
    </DashboardBlock>
  );
}
```

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="id" />

| Prop | Tipe | Tujuan |
| ---- | ---- | ------ |
| `title` / `subtitle` | `string` | Teks header |
| `icon` | `ReactNode` | Ikon header di bagian awal |
| `actions` | `ReactNode` | Slot header kanan atas |
| `children` | `ReactNode` | Isi panel |
| `footer` | `ReactNode` | Slot footer |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Gaya visual |
| `loading` | `boolean` | Menampilkan skeleton pemuatan |
| `loadingConfig` | `LoadingConfig` | Penimpaan skeleton/loader (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Menampilkan status error (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Konfigurasi UI error (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Menampilkan status kosong (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Konfigurasi UI kosong (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Penimpaan teks (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Membungkus isi dalam `<ErrorBoundary>` internal dengan coba lagi; bawaan `true` |
| `disablePadding` | `boolean` | Menghapus padding isi; bawaan `false` |
| `footerDivider` | `boolean` | Merender pembatas di atas `footer`; bawaan `true` |
| `collapsible` | `boolean` | Mengaktifkan kontrol pelipatan; bawaan `false` |
| `defaultCollapsed` | `boolean` | Status awal untuk blok tak terkendali (uncontrolled) |
| `mountOnEnter` | `boolean` | Memasang saat peluasan pertama dan mempertahankan status pada pelipatan berikutnya |
| `slotProps` | `{ header?, content?, footer? }` | Penimpaan slot, termasuk `slotProps.header.headingComponent` (`h1`–`h6`) |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Status terkendali (controlled) dan perubahan yang diminta |
| `sx` | `SxProps<Theme>` | Gaya untuk kontainer blok |

Mulai Prism 0.4.13, judul dan chevron membentuk satu tombol. Klik salah satunya, ketuk baris judul, atau fokuskan dengan Tab lalu tekan Enter atau Spasi. Tab kemudian berpindah ke aksi sekunder seperti **Refresh**, yang menjaga panel tetap pada statusnya saat ini. Pembaca layar mengumumkan judul dan status perluasan. Versi yang sama menambahkan `mountOnEnter` dan `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent`, dan
`DashboardBlockFooter` diekspor untuk komposisi kustom sepenuhnya bersama
tipe `EmptyConfig` dan `DashboardBlockLabels`, dan `useDashboardBlock` mengendalikan
status lipat, pemuatan, dan error (termasuk `actions.setLoading()`,
`actions.setError()`, `actions.clearError()`, dan `actions.reset()`).

Kapabilitas dan status terpisah: tanpa `collapsible`, blok tetap
terbuka, tidak merender tombol lipat, dan mengabaikan aksi lipat konteks, meskipun
status terlipat diberikan. Header kustom membaca flag `collapsible` yang sama
dari `useDashboardBlockContext`. Blok yang diaktifkan melipat seluruh
isinya, termasuk status pemuatan, error, dan kosong; headernya tetap tersedia.

Gunakan `defaultCollapsed` untuk status internal, atau pasangkan `collapsed` dengan
`onCollapseChange` untuk status yang dimiliki oleh pemanggil. Callback melaporkan perubahan
yang diminta dalam kedua mode. Hook publik menyediakan props status, jadi aktifkan
kapabilitasnya secara eksplisit saat melakukan spread props tersebut:

```tsx
import { DashboardBlock, useDashboardBlock } from '@omnitron-dev/prism/blocks';

function ActivityPanel() {
  const { blockProps } = useDashboardBlock({ defaultCollapsed: false });
  return (
    <DashboardBlock title="Activity" collapsible {...blockProps}>
      <ActivityFeed />
    </DashboardBlock>
  );
}
```

Kontrol eksternal dapat menggunakan `actions.expand()`, `actions.collapse()`, dan
`actions.toggleCollapse()` milik hook untuk memperbarui status terkendali yang sama.

## `<DataGridBlock>` — tabel dengan filter / pengurutan / paginasi {#datagridblock--filterable--sortable--paginated-table}

Blok yang paling sering digunakan. Blok ini membungkus **MUI X DataGrid** dan menambahkan
toolbar, aksi baris, seleksi, serta status kosong/error di balik
satu API prop. Kolom adalah `GridColDef` MUI dan baris diteruskan
langsung melalui prop `rows`:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';

type UserRow = { id: string; email: string; role: string; status: string; createdAt: string };

function UsersPage({ users, loading }: { users: UserRow[]; loading: boolean }) {
  return (
    <DataGridBlock<UserRow>
      rows={users}
      getRowId={(row) => row.id}
      loading={loading}
      columns={[
        { field: 'email',  headerName: 'Email', flex: 1, sortable: true },
        { field: 'role',   headerName: 'Role' },
        { field: 'status', headerName: 'Status',
          renderCell: (p) => <StatusChip status={p.value} /> },
        { field: 'createdAt', headerName: 'Created',
          renderCell: (p) => <span>{fDate(p.value)}</span> },
      ]}
      onRowClick={(params) => navigate(`/users/${params.id}`)}
      rowActions={[
        { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row) => navigate(`/users/${row.id}/edit`) },
        { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error', onClick: handleRemove },
      ]}
      selection={{ enabled: true, checkboxSelection: true }}
      onSelectionChange={(model) => setSelected(model)}
      toolbar={{
        quickFilter:      { enabled: true, placeholder: 'Search by email' },
        export:           { csv: true },
        columnVisibility: { enabled: true },
        densitySelector:  true,
      }}
      pagination={{ defaultPageSize: 25, pageSizeOptions: [25, 50, 100] }}
      empty={{
        title:       'No users yet',
        description: 'Invite your first user.',
        action:      { label: 'Invite', onClick: onInvite },
      }}
    />
  );
}
```

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="id" />

### Kolom {#columns}

Kolom adalah `GridColDef` MUI X standar — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, dan sebagainya.
(Bukan `ColumnDef` khusus.) Visibilitas kolom dikontrol melalui
`columnVisibilityModel` / `onColumnVisibilityChange`, atau pengalih
`columnVisibility` pada toolbar. Child toolbar atau slot kustom di dalam
`<DataGridBlock>` dapat membaca status grid melalui `useDataGridBlockContext()` dari
`@omnitron-dev/prism/blocks`.

### Aksi baris {#row-actions}

Saat 1–2 aksi terlihat untuk satu baris, `rowActions` dirender sebagai
`IconButton` inline dengan `Tooltip`; saat 3 atau lebih aksi terlihat, semuanya
diringkas ke dalam menu dropdown per baris. Setiap aksi diberi kunci (keyed) dan menerima
baris serta event klik (gunakan `rowActionsWidth`, bawaan `80`, untuk menyesuaikan lebar
kolom aksi):

```tsx
rowActions={[
  { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row, e) => { /* … */ } },
  { key: 'view',   label: 'View',   icon: <EyeIcon />,   onClick: (row, e) => { /* … */ } },
  { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error',
    disabled: (row) => row.locked,
    divider: true,
    onClick: (row, e) => { /* … */ },
  },
]}
```

Aksi mendukung `disabled` / `hidden` (boolean atau `(row) =>
boolean`), `color`, dan `divider`. (Tidak ada bidang `confirm`
bawaan — buka `<ConfirmDialog>` Anda sendiri dari `onClick`.)

### Seleksi & operasi massal {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` melaporkan `GridRowSelectionModel` MUI; kendalikan
bilah aksi massal Anda sendiri dari seleksi tersebut.

### Konfigurasi toolbar {#toolbar-config}

```typescript
interface DataGridToolbarConfig {
  show?:             boolean;
  quickFilter?:      { enabled?, placeholder?, debounceMs? };
  export?:           { csv?, excel?, print?, fileName? };
  columnVisibility?: { enabled?, defaultModel? };
  densitySelector?:  boolean;
  actions?:          ReactNode;          // custom toolbar actions
  startContent?:     ReactNode;          // left-aligned custom content
  endContent?:       ReactNode;          // right-aligned custom content
}
```

Secara bawaan, semua kontrol toolbar (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled`, dan
`disableRowSelectionOnClick` bernilai bawaan `true`, dan `height` bernilai bawaan `500`.
`export.excel`, `export.fileName`, dan `columnVisibility.defaultModel`
dideklarasikan pada `DataGridToolbarConfig` untuk kompatibilitas ke depan tetapi belum dihubungkan
ke `DataGrid` MUI X di `v0.4.49`; teruskan `columnVisibilityModel` atau `slotProps`
langsung pada `<DataGridBlock>` saat Anda memerlukan opsi visibilitas awal atau ekspor
kustom. Props `<DataGridBlock>` tambahan mencakup `error`, `errorMessage`,
`onRetry`, `density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`,
`onRowDoubleClick`, `selectionModel`, `slots`, `slotProps`, serta pengalih
`disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization`.

### Data sisi server — `useDataGridBlock` {#server-side-data--usedatagridblock}

Untuk paginasi/pengurutan/pemfilteran yang dikendalikan server, gunakan hook `useDataGridBlock`:
teruskan `fetcher` dan hubungkan status serta handler yang dikembalikannya ke blok dalam
mode paginasi server. **Jangan** men-spread `grid` secara langsung ke `<DataGridBlock>`
— `grid.error` bertipe `Error | null`, sedangkan prop `error` milik `<DataGridBlock>` bertipe
`boolean` (konversikan dengan `error={!!grid.error}` dan `errorMessage={grid.error?.message}`),
dan `total`, `refresh`, serta `reset` bukan merupakan props `DataGridBlock`:

```tsx
import { DataGridBlock, useDataGridBlock } from '@omnitron-dev/prism/blocks';

function UsersPage() {
  const grid = useDataGridBlock({
    fetcher: async ({ page, pageSize, sortModel, filterModel, quickFilterValue }) => {
      const res = await usersService.list({ page, pageSize, sortModel, filterModel, q: quickFilterValue });
      return { rows: res.items, total: res.total };   // DataGridFetchResult
    },
    initialPageSize: 25,
  });

  return (
    <DataGridBlock
      columns={columns}
      rows={grid.rows}
      loading={grid.loading}
      pagination={{ mode: 'server', rowCount: grid.total }}
      paginationModel={grid.paginationModel}
      onPaginationChange={grid.onPaginationChange}
      sortModel={grid.sortModel}
      onSortChange={grid.onSortChange}
      filterModel={grid.filterModel}
      onFilterChange={grid.onFilterChange}
    />
  );
}
```

Toolbar menerapkan istilah pencarian yang dipisahkan spasi ke
`filterModel.quickFilterValues`. Grid sisi klien langsung memfilter barisnya
setelah jendela debounce. Grid sisi server meneruskan istilah yang sama ke fetcher,
dengan `quickFilterValue` tersedia sebagai teks yang digabung. Teruskan `signal`
milik permintaan ke klien HTTP Anda untuk membatalkan pekerjaan yang sudah kedaluwarsa. Grid menampilkan
hanya respons terbaru, bahkan ketika server menyelesaikan permintaan yang lebih lama
belakangan. Tombol Escape menghapus pencarian. Teruskan `toolbar={{ show: false }}` untuk menghilangkannya.

Hook ini juga menerima `initialSortModel`, `initialFilterModel`, `autoFetch`
(bawaan `true`), dan `keepPreviousData` (bawaan `true`), serta mengembalikan `error`
(`Error | null`), `refresh()`, dan `reset()`. Untuk data sisi klien, cukup teruskan
array `rows` lengkap dan gunakan mode paginasi bawaan (`'client'`).

## Kapan menggunakan block vs menyusun sendiri {#when-to-use-a-block-vs-compose-your-own}

| Gunakan block ketika… | Susun komponen ketika… |
| ----------------------- | ------------------------ |
| Layar sesuai dengan pola standar | Tata letak berbeda dari templat |
| Anda menginginkan konsistensi di banyak layar serupa | Layar tersebut bersifat unik |
| Kecepatan iterasi lebih penting daripada kontrol | Presisi piksel lebih penting daripada kecepatan |
| Anda membangun antarmuka admin / operator | Anda membangun halaman pemasaran / brosur |

Block merupakan komposisi dari komponen publik + hook, sehingga
beralih keluar sangat mudah. Jika kebutuhan Anda melampaui `<DataGridBlock>`, beralihlah
langsung ke MUI X `<DataGrid>` (atau `<FilterToolbar>` + `<Table>`
milik Prism) tanpa mengubah bagian lain dari halaman Anda.

## Impor subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Titik masuk khusus guard {#guard-only-entry-point}

Gunakan `@omnitron-dev/prism/auth` saat Anda membutuhkan guard tanpa dependensi formulir atau tata letak:

```tsx
import { RoleBasedGuard, hasPermission, type AuthState } from '@omnitron-dev/prism/auth';

function TerminalArea() {
  return (
    <RoleBasedGuard useAuth={useConsoleAuthorization} permissions={['OmnitronTerminal.open']}
      loadingComponent={<p>Checking access…</p>}
      accessDeniedComponent={<p>Access unavailable</p>}>
      <TerminalWorkspace />
    </RoleBasedGuard>
  );
}
```

Titik masuk ini mengekspor `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`, beserta tipe-tipenya. Guard bersifat independen terhadap router. Sediakan hook autentikasi yang didukung oleh sesi aplikasi dan kebijakan server saat ini. `RoleBasedGuard` mengevaluasi hak akses saat rendering, sehingga child yang aksesnya dicabut tidak dapat muncul pada render usang sementara effect memperbarui state. Guard UI tidak pernah menggantikan otorisasi backend.

Omnitron menggunakan titik masuk ini bersama [kapabilitas turunan RPC](../../omnitron/access.md), menjaga kebijakan peran yang sama di Console dan CLI.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — komponen penyusun
  block
- [Tata letak](./layouts.md) — shell yang menampung block
- [Formulir](./forms.md) — `<AuthBlock>` menggunakan primitif ini
