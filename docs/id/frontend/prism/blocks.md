---
sidebar_position: 3
id: "id/frontend/prism/blocks"
slug: "/id/docs/frontend/prism/blocks"
title: "Blok"
description: "Komposit halaman penuh — pasang satu, isi slotnya, rilis layarnya."
locale: "id"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Blok {#blocks}

Blok berada satu tingkat di atas [tata letak](./layouts.md) dan komponen.
Blok adalah komposit tingkat lebih tinggi — formulir autentikasi + pelindung,
panel dasbor yang dapat diciutkan, data-grid lengkap — yang dapat langsung
Anda pasang ke dalam rute, hubungkan ke callback data Anda, lalu rilis.

Impor `AuthBlock`, `DashboardBlock`, dan `DataGridBlock` dari `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formulir autentikasi + pelindung rute {#authblock}

`AuthBlock` adalah **namespace** berisi formulir autentikasi siap pakai —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (komponen yang sama
juga diekspor secara terpisah sebagai `LoginForm`,
`RegisterForm`, dan seterusnya). Tidak ada satu komponen `<AuthBlock mode="…">`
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

| Anggota (namespace) | Ekspor terpisah | Payload submit |
| ------------------ | ----------------- | -------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Prop formulir umum {#common-form-props}

| Prop | Tipe | Catatan |
| ---- | ---- | ----- |
| `onSubmit` | `(data) => Promise<void> \| void` | Handler submit untuk formulir |
| `loading` | `boolean` | Menonaktifkan kontrol + menampilkan indikator progres. Opsional — lihat di bawah |
| `disabled` | `boolean` | Menonaktifkan formulir |
| `schema` | `z.ZodSchema` | Menimpa validasi Zod bawaan |
| `labels` | penimpaan label per bidang | Kustomisasi i18n / teks |
| `sx` | `SxProps<Theme>` | Gaya untuk pembungkus formulir |
| `slotProps` | `{ wrapper, submitButton, textField }` | Penimpaan slot MUI |

Formulir menggunakan react-hook-form + Zod secara internal — Anda mendapatkan
validasi email dan galat tingkat bidang secara langsung.

**Anda tidak perlu meneruskan `loading` untuk mencegah pengiriman ganda.**
Formulir menunggu `onSubmit` Anda dan otomatis menggunakan `isSubmitting`
milik react-hook-form, sehingga setiap kontrol dinonaktifkan selama promise
masih tertunda. Teruskan `loading` saat *induk* memiliki status tertunda
yang tidak dapat dilihat oleh formulir — misalnya pengalihan halaman yang berjalan
setelah masuk, di mana tombol harus tetap nonaktif setelah `onSubmit` selesai.

**Pesan galat dari `onSubmit` ditampilkan dalam bentuk tersanitasi.** Penolakan
ditangkap dan pesannya dirender di atas formulir, kecuali jika terlihat
seperti informasi internal — stack frame, errno, fragmen SQL,
path berkas, atau nilai kredensial yang bocor. Pemeriksaan ini mencocokkan *nilainya*, sehingga
"Password must contain at least 2 digits" dan "Reset token expired"
sampai ke pengguna; sedangkan `password=hunter2` dan JWT tidak.

### Prop per formulir {#per-form-props}

| Formulir | Prop | Catatan |
| ---- | ---- | ----- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Diteruskan ke skema bawaan |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Default 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Detik sebelum tombol Kirim Ulang aktif kembali (default 60) |

Tombol kirim ulang dilindungi dari klik kedua selama permintaan pertama
masih berlangsung, sehingga klik ganda hanya mengirim satu kode, bukan dua — ini
penting pada endpoint dengan pembatasan laju (*rate-limited*), di mana percobaan kedua
justru akan mengunci pengguna dari alur yang sedang mereka selesaikan.

### Pelindung rute {#route-guards}

Blok ini juga mengekspor pelindung rute yang dapat dikomposisikan (masing-masing menerima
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

Helper `hasRole` / `hasPermission` / `createConditionalRender`
juga diekspor untuk pemeriksaan sebaris (*inline*).

## `<DashboardBlock>` — panel konten yang dapat diciutkan {#dashboardblock--collapsible-content-panel}

Gunakan `DashboardBlock` untuk bagian berjudul yang memuat, gagal, atau dapat diciutkan secara independen dari elemen di sekitarnya. Berikan kontennya dan letakkan perintah sekunder di `actions`.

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
| ---- | ---- | ------- |
| `title` / `subtitle` | `string` | Teks tajuk |
| `icon` | `ReactNode` | Ikon di awal tajuk |
| `actions` | `ReactNode` | Slot kanan atas tajuk |
| `children` | `ReactNode` | Isi panel |
| `footer` | `ReactNode` | Slot catatan kaki |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Gaya visual |
| `loading` | `boolean` | Menampilkan kerangka pemuatan (*loading skeleton*) |
| `error` | `boolean` | Menampilkan status galat (`errorConfig`) |
| `collapsible` | `boolean` | Mengaktifkan kontrol penciutan; default `false` |
| `defaultCollapsed` | `boolean` | Status awal untuk blok tak terkontrol (*uncontrolled*) |
| `mountOnEnter` | `boolean` | Melakukan mount saat pertama kali diperluas dan mempertahankan state pada penciutan berikutnya |
| `slotProps.header.headingComponent` | `h1` sampai `h6` | Memilih tingkat heading semantik secara independen dari ukuran visualnya |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Status terkontrol dan perubahan yang diminta |

Mulai Prism 0.4.13, judul dan ikon chevron membentuk satu tombol. Klik salah satunya, ketuk baris tajuk, atau fokuskan dengan Tab lalu tekan Enter atau Spasi. Tab kemudian berpindah ke aksi sekunder seperti **Refresh**, yang mempertahankan panel pada statusnya saat ini. Pembaca layar mengumumkan judul beserta status perluasannya. Versi yang sama menambahkan `mountOnEnter` dan `slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent`, dan
`DashboardBlockFooter` diekspor untuk komposisi kustom sepenuhnya,
dan `useDashboardBlock` mengendalikan status penciutan/pemuatan.

Kapabilitas dan status dipisahkan: tanpa `collapsible`, blok tetap
diperluas, tidak merender tombol ciutkan, dan mengabaikan aksi penciutan konteks, meskipun
status `collapsed` diberikan. Tajuk kustom membaca flag `collapsible` yang sama
dari `useDashboardBlockContext`. Blok yang diaktifkan akan menciutkan seluruh
isinya, termasuk status pemuatan, galat, dan kosong; tajuknya tetap tersedia.

Gunakan `defaultCollapsed` untuk status internal, atau pasangkan `collapsed` dengan
`onCollapseChange` untuk status yang dimiliki oleh pemanggil. Callback melaporkan perubahan yang
diminta pada kedua mode. Hook publik menyediakan prop status, jadi aktifkan
kapabilitasnya secara eksplisit saat menyebarkan (*spreading*) prop tersebut:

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
`actions.toggleCollapse()` dari hook tersebut untuk memperbarui status terkontrol yang sama.

## `<DataGridBlock>` — tabel yang dapat difilter / diurutkan / dipaginasi {#datagridblock--filterable--sortable--paginated-table}

Blok yang paling sering digunakan. Blok ini membungkus **MUI X DataGrid** dan menambahkan
bilah alat (*toolbar*), aksi baris, pemilihan, serta status kosong/galat di balik
satu API prop. Kolom menggunakan `GridColDef` MUI dan baris diteruskan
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
          renderCell: (p) => <DateCell value={p.value} /> },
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

Kolom adalah `GridColDef` standar MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, dan sebagainya.
(Bukan `ColumnDef` buatan sendiri.) Visibilitas kolom dikontrol melalui
`columnVisibilityModel` / `onColumnVisibilityChange`, atau pengalih
`columnVisibility` pada bilah alat.

### Aksi baris {#row-actions}

`rowActions` dirender dalam menu per baris — masing-masing memiliki kunci (*key*) dan menerima
baris + event:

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

### Pemilihan & operasi massal {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` melaporkan `GridRowSelectionModel` MUI; kendalikan
bilah aksi massal Anda sendiri dari pilihan tersebut.

### Konfigurasi bilah alat {#toolbar-config}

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

### Data sisi server — `useDataGridBlock` {#server-side-data--usedatagridblock}

Untuk paginasi/pengurutan/pemfilteran yang dikendalikan server, gunakan hook
`useDataGridBlock`: teruskan `fetcher` dan sebarkan nilai kembaliannya
ke blok (mode paginasi server):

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

Bilah alat menerapkan istilah pencarian yang dipisahkan spasi ke
`filterModel.quickFilterValues`. Grid sisi klien memfilter barisnya segera
setelah jendela debounce. Grid sisi server meneruskan istilah yang sama ke fetcher,
dengan `quickFilterValue` tersedia sebagai teks gabungan. Teruskan `signal`
permintaan ke klien HTTP Anda untuk membatalkan pekerjaan yang sudah kedaluwarsa. Grid hanya
menampilkan respons terbaru, meskipun server menyelesaikan permintaan yang lebih lama
belakangan. Tombol Escape membersihkan pencarian. Teruskan `toolbar={{ show: false }}` untuk menghilangkannya.

Hook ini juga mengembalikan `refresh()` dan `reset()`. Untuk data sisi
klien, cukup teruskan larik `rows` lengkap dan gunakan mode paginasi
default (`'client'`).

## Kapan menggunakan blok vs menyusun sendiri {#when-to-use-a-block-vs-compose-your-own}

| Gunakan blok saat… | Susun komponen sendiri saat… |
| ----------------------- | ------------------------ |
| Layar mengikuti pola standar | Tata letak berbeda dari templat |
| Anda menginginkan konsistensi di banyak layar serupa | Layar bersifat unik |
| Kecepatan iterasi lebih penting daripada kontrol penuh | Presisi piksel lebih penting daripada kecepatan |
| Anda membangun antarmuka admin / operator | Anda membangun halaman pemasaran / brosur |

Blok adalah komposisi dari komponen + hook publik, sehingga
beralih keluar darinya cukup mudah. Jika kebutuhan Anda melampaui `<DataGridBlock>`, turunkan ke
`<DataGrid>` MUI X secara langsung (atau `<FilterToolbar>` + `<Table>` Prism)
tanpa mengubah bagian lain dari halaman Anda.

## Impor subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Titik masuk khusus pelindung {#guard-only-entry-point}

Gunakan `@omnitron-dev/prism/auth` saat Anda membutuhkan pelindung tanpa dependensi formulir atau tata letak:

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

Titik masuk ini mengekspor `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`, beserta tipe-tipenya. Pelindung bersifat independen dari router. Berikan hook autentikasi yang didukung oleh sesi aplikasi dan kebijakan server saat ini. `RoleBasedGuard` mengevaluasi izin saat rendering, sehingga children yang hak aksesnya dicabut tidak dapat muncul pada render yang usang selagi efek memperbarui state. Pelindung UI tidak pernah menggantikan otorisasi backend.

Omnitron menggunakan titik masuk ini bersama [kapabilitas turunan RPC](../../omnitron/access.md), menjaga kebijakan peran yang sama di Console dan CLI.

## Lihat juga {#see-also}

- [Katalog komponen](./components.md) — penyusun blok
- [Tata letak](./layouts.md) — kerangka yang menampung blok
- [Formulir](./forms.md) — `<AuthBlock>` menggunakan primitif ini
