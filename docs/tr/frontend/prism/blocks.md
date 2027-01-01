---
sidebar_position: 3
id: "tr/frontend/prism/blocks"
slug: "/tr/docs/frontend/prism/blocks"
title: "Bloklar"
description: "Tam sayfa bileşimler — birini ekleyin, yuvaları doldurun, ekranı yayınlayın."
locale: "tr"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "7796e8c166eaf1fb"
---

# Bloklar {#blocks}

Bloklar, [yerleşimlerin](./layouts.md) ve bileşenlerin bir seviye üzerinde yer alır.
Bir rotaya ekleyip veri geri çağırmalarınıza (callback) bağlayarak hemen yayınlayabileceğiniz
üst düzey bileşimlerdir — kimlik doğrulama formları + koruyucular,
daraltılabilir bir kontrol paneli, tam kapsamlı bir veri ızgarası (data-grid).

`@omnitron-dev/prism/blocks` üzerinden `AuthBlock`, `DashboardBlock` ve `DataGridBlock` bileşenlerini içe aktarın.

## `AuthBlock` — kimlik doğrulama formları + rota koruyucular {#authblock}

`AuthBlock`, hazır kimlik doğrulama formlarından oluşan bir **ad alanıdır (namespace)** —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (aynı
bileşenler tekil olarak `LoginForm`, `RegisterForm` vb. şeklinde de
dışa aktarılır). Tek bir `<AuthBlock mode="…">` bileşeni
yoktur — ihtiyacınız olan formu render edin ve `onSubmit` işleyicisini bağlayın:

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

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="tr" />

### Formlar {#the-forms}

| Üye (ad alanı) | Tekil dışa aktarım | Gönderim yükü (payload) |
| -------------- | ------------------ | ----------------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Ortak form prop'ları {#common-form-props}

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `onSubmit` | `(data) => Promise<void> \| void` | Form için gönderim işleyicisi |
| `loading` | `boolean` | Formu devre dışı bırakır + ilerleme göstergesi sunar. İsteğe bağlı — aşağıya bakın |
| `disabled` | `boolean` | Formu devre dışı bırakır |
| `schema` | `z.ZodSchema` | Yerleşik Zod doğrulamasını geçersiz kılar |
| `labels` | alan bazlı etiket geçersiz kılmaları | i18n / metin özelleştirmesi |
| `sx` | `SxProps<Theme>` | Form sarmalayıcısı (wrapper) stilleri |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI yuva (slot) geçersiz kılmaları |

Formlar dahili olarak react-hook-form + Zod kullanır — e-posta
doğrulaması ve alan düzeyindeki hatalar hazır olarak gelir.

**Çift gönderimi önlemek için `loading` geçirmeniz gerekmez.**
Form, `onSubmit` çağrınızı bekler (await) ve react-hook-form'un
kendi `isSubmitting` durumuna geri döner; böylece promise sonuçlanana kadar
tüm kontroller devre dışı kalır. `loading` prop'unu yalnızca *üst bileşen (parent)*,
formun göremediği bekleyen bir duruma sahip olduğunda geçirin — örneğin oturum açma sonrası
çalışan ve butonun `onSubmit` çözümlendikten sonra da devre dışı kalması gereken bir yönlendirme durumunda.

**`onSubmit` hataları sanitize edilerek gösterilir.** Bir ret (rejection)
yakalanır ve mesajı formun üzerinde gösterilir; ancak dahili bir bilgiye benziyorsa —
örneğin bir yığın çerçevesi (stack frame), errno, SQL parçacığı,
dosya yolu veya sızdırılmış bir kimlik bilgisi değeri — gösterilmez.
Kontrol *değer* üzerinden yapılır, bu nedenle "Password must contain at least 2 digits"
ve "Reset token expired" gibi mesajlar kullanıcıya ulaşır; `password=hunter2`
veya bir JWT ise kullanıcıya gösterilmez.

### Forma özel prop'lar {#per-form-props}

| Form | Prop | Notlar |
| ---- | ---- | ------ |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` ve `showForgotPassword` varsayılan olarak `true` değerindedir |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` varsayılan olarak `false`; `requireTerms` varsayılan olarak `true` değerindedir |
| Register / ResetPassword | `minPasswordLength` | Yerleşik şemayı besler (varsayılan `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Varsayılan 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Tekrar Gönder'in yeniden etkinleşmesi için beklenecek saniye (varsayılan 60) |

Tekrar Gönder (Resend) özelliği, ilk istek hâlâ açıkken ikinci bir tıklamaya
karşı korunur; böylece çift tıklama iki yerine tek bir kod gönderir. Bu durum,
ikinci denemenin kullanıcıyı tamamlamakta olduğu akıştan kilitleyebildiği
hız sınırlamalı (rate-limited) uç noktalarda kritik önem taşır.

### Rota koruyucular {#route-guards}

Blok ayrıca birleştirilebilir rota koruyucular da dışa aktarır (her biri kendi
kimlik doğrulama deponuzu bağlayabilmeniz için bir `useAuth` hook'u alır):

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

`AuthGuard` ayrıca `loadingComponent` ve `unauthenticatedComponent` prop'larını;
`GuestGuard` ise `loadingComponent`, `onAuthenticated` ve `authenticatedComponent` prop'larını kabul eder;
`RoleBasedGuard` ek olarak `permissionStrategy` (`'any' | 'all'`, varsayılan `'all'`),
`requireEmailVerified` (varsayılan `false`) ve `onAccessDenied`
(`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'` ile çağrılır)
prop'larını kabul eder.

Satır içi kontroller için `hasRole`, `hasPermission` ve `createConditionalRender`
yardımcıları dışa aktarılır. `hasRole` ve `hasPermission` güvenli tarafta kalarak (fail closed)
çalışır: boş bir gerekli dizi (`[]`) geçirildiğinde her zaman `false` döndürür.

## `<DashboardBlock>` — daraltılabilir içerik paneli {#dashboardblock--collapsible-content-panel}

Komşularından bağımsız olarak yüklenen, hata veren veya katlanan başlıklı bir bölüm için `DashboardBlock` kullanın. İçeriği sağlayın ve ikincil komutları `actions` içine yerleştirin.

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

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="tr" />

| Prop | Tür | Amaç |
| ---- | --- | ---- |
| `title` / `subtitle` | `string` | Başlık metni |
| `icon` | `ReactNode` | Başlık ön ikonu |
| `actions` | `ReactNode` | Sağ üst başlık yuvası |
| `children` | `ReactNode` | Panel gövdesi |
| `footer` | `ReactNode` | Alt bilgi yuvası |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Görsel stil |
| `loading` | `boolean` | Yükleme iskeletini (skeleton) gösterir |
| `loadingConfig` | `LoadingConfig` | İskelet/yükleyici geçersiz kılmaları (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Hata durumunu gösterir (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Hata arayüzü yapılandırması (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Boş durumu gösterir (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Boş durum arayüzü yapılandırması (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Metin geçersiz kılmaları (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Gövdeyi yeniden denemeli dahili bir `<ErrorBoundary>` ile sarar; varsayılan `true` |
| `disablePadding` | `boolean` | Gövde dolgusunu (padding) kaldırır; varsayılan `false` |
| `footerDivider` | `boolean` | `footer` üzerinde ayırıcı çizgi gösterir; varsayılan `true` |
| `collapsible` | `boolean` | Daraltma kontrollerini etkinleştirir; varsayılan `false` |
| `defaultCollapsed` | `boolean` | Kontrolsüz (uncontrolled) blok için başlangıç durumu |
| `mountOnEnter` | `boolean` | İlk genişletmede mount eder ve sonraki daraltmalarda durumu korur |
| `slotProps` | `{ header?, content?, footer? }` | `slotProps.header.headingComponent` (`h1`–`h6`) dahil yuva geçersiz kılmaları |
| `collapsed` / `onCollapseChange` | `boolean` / geri çağırma | Kontrollü durum ve istenen değişiklikler |
| `sx` | `SxProps<Theme>` | Blok kapsayıcısı için stiller |

Prism 0.4.13 itibarıyla başlık ve açılır/kapanır ok simgesi tek bir buton oluşturur. İkisinden birine tıklayın, başlık satırına dokunun ya da Tab ile odaklanıp Enter veya Space tuşuna basın. Sonraki Tab basımı, paneli mevcut durumunda tutan **Refresh** gibi ikincil eylemlere geçer. Ekran okuyucular başlığı ve genişletilmiş durumu seslendirir. Aynı sürüm `mountOnEnter` ve `slotProps.header.headingComponent` özelliklerini de ekler.

Tamamen özel birleşimler için `DashboardBlockHeader`, `DashboardBlockContent` ve
`DashboardBlockFooter` bileşenleri `EmptyConfig` ve `DashboardBlockLabels` türleriyle birlikte
dışa aktarılır; `useDashboardBlock` ise daraltma, yükleme ve hata durumlarını yönetir
(`actions.setLoading()`, `actions.setError()`, `actions.clearError()` ve `actions.reset()` dahil).

Yetenek ve durum birbirinden ayrıdır: `collapsible` olmadan blok genişletilmiş kalır,
daraltma butonu render etmez ve bir `collapsed` durumu verilmiş olsa bile bağlam
daraltma eylemlerini yoksayar. Özel başlıklar da `useDashboardBlockContext` içinden aynı `collapsible`
bayrağını okur. Etkinleştirilmiş bir blok yükleme, hata ve boş durumlar dahil tüm gövdesini
daraltır; başlığı ise erişilebilir kalır.

Dahili durum için `defaultCollapsed` kullanın veya çağıranın yönettiği durum için `collapsed` ile
`onCollapseChange` prop'larını eşleştirin. Geri çağırma her iki modda da istenen değişiklikleri bildirir.
Genel hook durum prop'larını sağlar, bu yüzden bunları yayarken (spread) yeteneği açıkça etkinleştirin:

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

Harici kontroller, aynı kontrollü durumu güncellemek için hook'un `actions.expand()`, `actions.collapse()`
ve `actions.toggleCollapse()` yöntemlerini kullanabilir.

## `<DataGridBlock>` — filtrelenebilir / sıralanabilir / sayfalanmış tablo {#datagridblock--filterable--sortable--paginated-table}

En sık kullanılan bloktur. **MUI X DataGrid** bileşenini sarar ve tek bir
prop API'si arkasında araç çubuğu, satır eylemleri, seçim ve boş/hata durumları ekler.
Sütunlar MUI `GridColDef` nesneleridir ve satırlar doğrudan `rows` prop'u üzerinden geçirilir:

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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="tr" />

### Sütunlar {#columns}

Sütunlar standart MUI X `GridColDef` nesneleridir — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` vb.
(Özel bir `ColumnDef` değildir.) Sütun görünürlüğü `columnVisibilityModel` /
`onColumnVisibilityChange` üzerinden veya araç çubuğundaki `columnVisibility`
değiştiricisiyle kontrol edilir. `<DataGridBlock>` içindeki özel araç çubuğu
veya yuva alt bileşenleri, `@omnitron-dev/prism/blocks` üzerinden `useDataGridBlockContext()`
kullanarak ızgara durumunu okuyabilir.

### Satır eylemleri {#row-actions}

Bir satır için 1–2 eylem görünür olduğunda `rowActions`, `Tooltip` içeren satır içi
`IconButton` bileşenleri olarak render edilir; 3 veya daha fazla eylem görünür olduğunda ise
satır başına bir açılır menüye daralır. Her eylem anahtarlanır (keyed) ve satır ile
tıklama olayını alır (eylem sütunu genişliğini ayarlamak için `rowActionsWidth` kullanın, varsayılan `80`):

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

Eylemler `disabled` / `hidden` (boolean veya `(row) => boolean`), `color` ve `divider`
desteği sunar. (Yerleşik bir `confirm` alanı yoktur — `onClick` içinden kendi
`<ConfirmDialog>` bileşeninizi açın.)

### Seçim ve toplu işlemler {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange`, MUI `GridRowSelectionModel` döndürür; bu seçimi kullanarak
kendi toplu işlem çubuğunuzu yönetebilirsiniz.

### Araç çubuğu yapılandırması {#toolbar-config}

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

Varsayılan olarak tüm araç çubuğu kontrolleri (`quickFilter`, `columnVisibility`,
`densitySelector`, `export.csv`, `export.print`), `selection.enabled` ve
`disableRowSelectionOnClick` `true` değerindedir; `height` ise varsayılan olarak `500` olur.
`export.excel`, `export.fileName` ve `columnVisibility.defaultModel`, ileriye dönük uyumluluk için
`DataGridToolbarConfig` üzerinde tanımlanmıştır ancak `v0.4.46` sürümünde MUI X `DataGrid`
içine bağlanmamıştır; özel başlangıç görünürlüğü veya dışa aktarma seçeneklerine ihtiyacınız olduğunda
doğrudan `<DataGridBlock>` üzerinde `columnVisibilityModel` veya `slotProps` geçirin.
Ek `<DataGridBlock>` prop'ları arasında `error`, `errorMessage`, `onRetry`, `density`,
`autoHeight`, `height`, `hideFooter`, `rowHeight`, `onRowDoubleClick`, `selectionModel`,
`slots`, `slotProps` ve `disableColumnMenu` / `disableColumnFilter` / `disableColumnSelector` /
`disableVirtualization` anahtarları yer alır.

### Sunucu taraflı veri — `useDataGridBlock` {#server-side-data--usedatagridblock}

Sunucu güdümlü sayfalama/sıralama/filtreleme için `useDataGridBlock` hook'unu kullanın:
bir `fetcher` geçirin ve döndürülen durum ile işleyicileri sunucu sayfalama modundaki
bloğa bağlayın. `grid` nesnesini doğrudan `<DataGridBlock>` üzerine yaymayın (**spread etmeyin**)
— `grid.error` türü `Error | null` iken `<DataGridBlock>` üzerindeki `error` prop'u bir
`boolean` değeridir (`error={!!grid.error}` ve `errorMessage={grid.error?.message}` ile dönüştürün),
ayrıca `total`, `refresh` ve `reset` birer `DataGridBlock` prop'u değildir:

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

Araç çubuğu, boşlukla ayrılmış arama terimlerini `filterModel.quickFilterValues`
alanına uygular. İstemci ızgaraları, debounce penceresinden hemen sonra satırlarını filtreler.
Sunucu ızgaraları ise aynı terimleri fetcher'a iletir; `quickFilterValue` birleştirilmiş metin
olarak kullanılabilir durumdadır. Geçersiz kılınmış işleri iptal etmek için isteğin `signal`
değerini HTTP istemcinize iletin. Sunucu eski bir isteği daha sonra tamamlasa bile ızgara yalnızca
en son yanıtı görüntüler. Escape tuşu aramayı temizler. Araç çubuğunu gizlemek için `toolbar={{ show: false }}` geçirin.

Hook ayrıca `initialSortModel`, `initialFilterModel`, `autoFetch` (varsayılan `true`)
ve `keepPreviousData` (varsayılan `true`) seçeneklerini kabul eder; `error` (`Error | null`),
`refresh()` ve `reset()` döndürür. İstemci taraflı veriler için yalnızca tam `rows` dizisini
geçirin ve varsayılan (`'client'`) sayfalama modunu kullanın.

## Ne zaman blok kullanmalı, ne zaman bileşenleri kendiniz birleştirmelisiniz {#when-to-use-a-block-vs-compose-your-own}

| Şu durumlarda blok tercih edin… | Şu durumlarda bileşenleri birleştirin… |
| ------------------------------ | -------------------------------------- |
| Ekran standart bir örüntüyle eşleşiyorsa | Yerleşim şablondan farklıysa |
| Çok sayıda benzer ekranda tutarlılık istiyorsanız | Ekran benzersizse |
| Yineleme hızı kontrolden daha önemliyse | Piksel hassasiyeti hızdan daha önemliyse |
| Yönetici / operatör arayüzleri geliştiriyorsanız | Pazarlama / tanıtım sayfası geliştiriyorsanız |

Bloklar genel bileşenler ile hook'ların bileşiminden oluşur; bu nedenle
bloktan çıkmak düşük maliyetlidir. `<DataGridBlock>` ihtiyaçlarınızı karşılamamaya başlarsa,
sayfanızın geri kalanını değiştirmeden doğrudan MUI X `<DataGrid>`
bileşenine (veya `<FilterToolbar>` + Prism `<Table>` bileşimine) geçebilirsiniz.

## Alt yol içe aktarımları {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Yalnızca koruma (guard) giriş noktası {#guard-only-entry-point}

Form veya yerleşim bağımlılıkları olmadan korumalara ihtiyaç duyduğunuzda `@omnitron-dev/prism/auth` giriş noktasını kullanın:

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

Bu giriş noktası `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` öğelerini ve bunların türlerini dışa aktarır. Korumalar yönlendiriciden bağımsızdır. Uygulamanın oturumu ve geçerli sunucu politikasıyla desteklenen bir kimlik doğrulama hook'u sağlayın. `RoleBasedGuard` yetkileri render sırasında değerlendirir; böylece bir efekt durumu güncellerken eski bir render nedeniyle yetkisi geri alınmış alt bileşenler görünemez. Arayüz korumaları asla arka uç yetkilendirmesinin yerini almaz.

Omnitron bu giriş noktasını [RPC türetilmiş yeteneklerle](../../omnitron/access.md) birlikte kullanarak Console ve CLI'da aynı rol politikasını korur.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — blokların nelerden
  oluştuğu
- [Yerleşimler](./layouts.md) — blokları barındıran kabuklar
- [Formlar](./forms.md) — `<AuthBlock>` bu temel yapı taşlarını kullanır
