---
sidebar_position: 3
id: "tr/frontend/prism/blocks"
slug: "/tr/docs/frontend/prism/blocks"
title: "Bloklar"
description: "Tam sayfa bileşik yapılar — birini yerleştirin, yuvaları doldurun, ekranı yayına alın."
locale: "tr"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "bc5ba640b872dcbb"
---

# Bloklar {#blocks}

Bloklar, [yerleşimler](./layouts.md) ve bileşenlerin bir seviye üzerinde yer alır.
Bunlar, bir rotaya ekleyip veri geri çağırmalarınıza bağlayarak yayına alabileceğiniz
daha üst seviye bileşik yapılardır — kimlik doğrulama formları + koruyucuları,
daraltılabilir bir kontrol paneli, eksiksiz bir veri tablosu gibi.

`AuthBlock`, `DashboardBlock` ve `DataGridBlock` bileşenlerini `@omnitron-dev/prism/blocks` paketinden içe aktarın.

## `AuthBlock` — kimlik doğrulama formları + rota koruyucuları {#authblock}

`AuthBlock`, hazır kimlik doğrulama formlarından oluşan bir **ad alanıdır (namespace)** —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (aynı bileşenler
`LoginForm`, `RegisterForm` vb. olarak ayrı ayrı da dışa aktarılır).
Tek bir `<AuthBlock mode="…">` bileşeni yoktur — ihtiyacınız olan formu
render edin ve `onSubmit` özelliğini bağlayın:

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

| Üye (ad alanı) | Bağımsız dışa aktarım | Gönderim yükü (payload) |
| -------------- | --------------------- | ----------------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Ortak form prop'ları {#common-form-props}

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `onSubmit` | `(data) => Promise<void> \| void` | Form için gönderim işleyicisi |
| `loading` | `boolean` | Devre dışı bırakır + ilerleme gösterir. İsteğe bağlı — aşağıya bakın |
| `disabled` | `boolean` | Formu devre dışı bırakın |
| `schema` | `z.ZodSchema` | Yerleşik Zod doğrulamasını geçersiz kılın |
| `labels` | alan bazlı etiket geçersiz kılmaları | i18n / metin özelleştirmesi |
| `sx` | `SxProps<Theme>` | Form sarmalayıcısı için stiller |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI yuva (slot) geçersiz kılmaları |

Formlar dahili olarak react-hook-form + Zod kullanır — e-posta
doğrulamasını ve alan düzeyindeki hataları ek bir işlem yapmadan elde edersiniz.

**Çift gönderimi önlemek için `loading` geçirmeniz gerekmez.**
Form, `onSubmit` işlevinizi bekler ve react-hook-form'un kendi `isSubmitting`
durumuna geri döner; böylece promise beklediği sürece tüm kontroller devre
dışı kalır. `loading` prop'unu yalnızca *üst bileşen* formun göremediği
bir bekleme durumuna sahip olduğunda geçirin — örneğin oturum açma sonrasında
çalışan ve düğmenin `onSubmit` tamamlandıktan sonra da devre dışı kalması
gereken bir yönlendirme durumunda.

**`onSubmit` kaynağından gelen hata mesajları temizlenerek gösterilir.** Bir
reddetme yakalanır ve mesajı formun üzerinde render edilir; ancak bu mesaj
dahili bir bilgi gibi görünüyorsa — bir yığın çerçevesi (stack frame), errno,
SQL parçası, dosya yolu veya sızdırılmış bir kimlik bilgisi değeri — gösterilmez.
Eşleştirme *değer* üzerinde yapılır; bu nedenle "Password must contain at least 2 digits"
ve "Reset token expired" mesajları kullanıcıya ulaşır, ancak `password=hunter2`
veya bir JWT ulaşmaz.

### Form bazlı prop'lar {#per-form-props}

| Form | Prop | Notlar |
| ---- | ---- | ------ |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | `showRememberMe` ve `showForgotPassword` varsayılan olarak `true` değerindedir |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | `showNameFields` varsayılan olarak `false`; `requireTerms` varsayılan olarak `true` değerindedir |
| Register / ResetPassword | `minPasswordLength` | Yerleşik şemayı besler (varsayılan `8`) |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Varsayılan 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Yeniden Gönder'in tekrar etkinleşmesi için gereken saniye (varsayılan 60) |

İlk istek hâlâ açıkken ikinci bir tıklamaya karşı Yeniden Gönder
korumalıdır; böylece çift tıklama iki yerine tek bir kod gönderir —
bu durum, ikinci denemenin kullanıcıyı tamamlamakta olduğu akıştan
kilitleyebildiği hız sınırlı (rate-limited) bir uç noktada önem taşır.

### Rota koruyucuları {#route-guards}

Blok ayrıca birleştirilebilir rota koruyucuları da dışa aktarır (her biri
kendi kimlik doğrulama deponuzu bağlayabilmeniz için bir `useAuth` hook'u alır):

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

`AuthGuard` ayrıca `loadingComponent` ve `unauthenticatedComponent` kabul eder;
`GuestGuard` `loadingComponent`, `onAuthenticated` ve `authenticatedComponent`
kabul eder; `RoleBasedGuard` ise ek olarak `permissionStrategy`
(`'any' | 'all'`, varsayılan `'all'`), `requireEmailVerified` (varsayılan `false`)
ve `onAccessDenied` (`'not_authenticated' | 'missing_role' | 'missing_permission' | 'email_not_verified'`
ile çağrılır) prop'larını kabul eder.

Satır içi kontroller için `hasRole`, `hasPermission` ve `createConditionalRender`
yardımcıları dışa aktarılır. `hasRole` ve `hasPermission` güvenli tarafta
kalarak başarısız olur (fail closed): boş bir gerekli dizi (`[]`) geçirmek
her zaman `false` döndürür.

## `<DashboardBlock>` — daraltılabilir içerik paneli {#dashboardblock--collapsible-content-panel}

Komşularından bağımsız olarak yüklenen, başarısız olan veya katlanan başlıklı bir bölüm için `DashboardBlock` kullanın. İçeriği sağlayın ve ikincil komutları `actions` içine yerleştirin.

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
| `footer` | `ReactNode` | Altbilgi (footer) yuvası |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Görsel stil |
| `loading` | `boolean` | Yükleme iskeletini gösterir |
| `loadingConfig` | `LoadingConfig` | İskelet/yükleyici geçersiz kılmaları (`skeleton`, `skeletonRows`, `loadingComponent`) |
| `error` | `boolean` | Hata durumunu gösterir (`errorConfig`) |
| `errorConfig` | `ErrorConfig` | Hata arayüzü yapılandırması (`message`, `onRetry`, `errorComponent`) |
| `empty` | `boolean` | Boş durumunu gösterir (`emptyConfig`) |
| `emptyConfig` | `EmptyConfig` | Boş durum arayüzü yapılandırması (`title`, `description`, `icon`, `action`, `emptyComponent`) |
| `labels` | `DashboardBlockLabels` | Metin geçersiz kılmaları (`error`, `retry`, `expand`, `collapse`) |
| `catchErrors` | `boolean` | Gövdeyi yeniden denemeli dahili bir `<ErrorBoundary>` ile sarar; varsayılan `true` |
| `disablePadding` | `boolean` | Gövde dolgusunu kaldırır; varsayılan `false` |
| `footerDivider` | `boolean` | `footer` üzerinde ayırıcı çizer; varsayılan `true` |
| `collapsible` | `boolean` | Daraltma kontrollerini etkinleştirir; varsayılan `false` |
| `defaultCollapsed` | `boolean` | Kontrolsüz bir blok için başlangıç durumu |
| `mountOnEnter` | `boolean` | İlk genişletmede bağlar ve sonraki daraltmalarda durumu korur |
| `slotProps` | `{ header?, content?, footer? }` | `slotProps.header.headingComponent` (`h1`–`h6`) dahil yuva geçersiz kılmaları |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Kontrollü durum ve istenen değişiklikler |
| `sx` | `SxProps<Theme>` | Blok kapsayıcısı için stiller |

Prism 0.4.13 sürümünden itibaren başlık ve ok simgesi (chevron) tek bir düğme oluşturur. İkisinden birine tıklayın, başlık satırına dokunun veya Tab ile odaklanıp Enter ya da Space tuşuna basın. Ardından Tab tuşu, paneli mevcut durumunda tutan **Refresh** gibi ikincil eylemlere geçer. Ekran okuyucular başlığı ve genişletilmiş durumu duyurur. Aynı sürüm `mountOnEnter` ve `slotProps.header.headingComponent` özelliklerini ekler.

Tamamen özel birleşim için `DashboardBlockHeader`, `DashboardBlockContent` ve
`DashboardBlockFooter` dışa aktarılır ve `useDashboardBlock` daraltma, yükleme
ve hata durumunu yönetir (`actions.setLoading()`, `actions.setError()`,
`actions.clearError()` ve `actions.reset()` dahil). `EmptyConfig` ve
`DashboardBlockLabels` türlerinin `@omnitron-dev/prism/blocks` barrel dosyasından
yeniden dışa aktarılmak yerine bileşenin dahili modülünden dışa aktarıldığını unutmayın.

Yetenek ve durum birbirinden ayrıdır: `collapsible` olmadan, bir daraltılmış
durum sağlansa bile blok genişletilmiş kalır, daraltma düğmesi render etmez ve
bağlam daraltma eylemlerini yok sayar. Özel başlıklar aynı `collapsible`
bayrağını `useDashboardBlockContext` üzerinden okur. Etkinleştirilmiş bir blok
yükleme, hata ve boş durumları dahil olmak üzere tüm gövdesini daraltır; başlığı
erişilebilir kalır.

Dahili durum için `defaultCollapsed` kullanın veya çağıran tarafından yönetilen
durum için `collapsed` ile `onCollapseChange` prop'larını eşleştirin. Geri çağırma
her iki modda da istenen değişiklikleri bildirir. Genel hook durum prop'larını
sağlar, bu nedenle bunları yayarken (spread) yeteneği açıkça etkinleştirin:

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

Harici kontroller aynı kontrollü durumu güncellemek için hook'un
`actions.expand()`, `actions.collapse()` ve `actions.toggleCollapse()`
yöntemlerini kullanabilir.

## `<DataGridBlock>` — filtrelenebilir / sıralanabilir / sayfalanabilir tablo {#datagridblock--filterable--sortable--paginated-table}

En sık kullanılan bloktur. **MUI X DataGrid** bileşenini sarar ve tek bir
prop API'sinin arkasına bir araç çubuğu, satır eylemleri, seçim ve boş/hata
durumları ekler. Sütunlar MUI `GridColDef` nesneleridir ve satırlar doğrudan
`rows` prop'u üzerinden geçirilir:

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
`onColumnVisibilityChange` veya araç çubuğunun `columnVisibility` açma/kapama
düğmesi üzerinden kontrol edilir. `<DataGridBlock>` içindeki özel araç çubuğu
veya yuva alt bileşenleri, `@omnitron-dev/prism/blocks` içindeki
`useDataGridBlockContext()` aracılığıyla tablo durumunu okuyabilir.

### Satır eylemleri {#row-actions}

Bir satır için 1–2 eylem görünür olduğunda `rowActions`, `Tooltip` içeren
satır içi `IconButton` öğeleri olarak render edilir; 3 veya daha fazla eylem
görünür olduğunda ise satır bazlı bir açılır menüye daraltılır. Her eylem
anahtarlanır ve satır ile tıklama olayını alır (eylemler sütunu genişliğini
ayarlamak için varsayılanı `80` olan `rowActionsWidth` prop'unu kullanın):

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

Eylemler `disabled` / `hidden` (boolean veya `(row) => boolean`), `color`
ve `divider` özelliklerini destekler. (Yerleşik bir `confirm` alanı yoktur —
`onClick` içinden kendi `<ConfirmDialog>` bileşeninizi açın.)

### Seçim ve toplu işlemler {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange`, MUI `GridRowSelectionModel` değerini bildirir; bu
seçimden kendi toplu eylem çubuğunuzu yönetin.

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
`disableRowSelectionOnClick` `true` değerini alır; `height` ise varsayılan olarak
`500` olur. `export.excel`, `export.fileName` ve `columnVisibility.defaultModel`
ileriye dönük uyumluluk için `DataGridToolbarConfig` üzerinde tanımlanmıştır ancak
`v0.4.43` sürümünde MUI X `DataGrid` içine bağlanmamıştır; özel başlangıç
görünürlüğü veya dışa aktarma seçeneklerine ihtiyaç duyduğunuzda doğrudan
`<DataGridBlock>` üzerinde `columnVisibilityModel` veya `slotProps` geçirin.
Ek `<DataGridBlock>` prop'ları arasında `error`, `errorMessage`, `onRetry`,
`density`, `autoHeight`, `height`, `hideFooter`, `rowHeight`, `onRowDoubleClick`,
`selectionModel`, `slots`, `slotProps` ve `disableColumnMenu` /
`disableColumnFilter` / `disableColumnSelector` / `disableVirtualization`
geçişleri bulunur.

### Sunucu taraflı veri — `useDataGridBlock` {#server-side-data--usedatagridblock}

Sunucu güdümlü sayfalama/sıralama/filtreleme için `useDataGridBlock` hook'unu
kullanın: bir `fetcher` geçirin ve döndürülen durum ile işleyicileri sunucu
sayfalama modunda bloğa bağlayın. `grid` nesnesini doğrudan `<DataGridBlock>`
üzerine yaymayın (**spread etmeyin**) — `grid.error` türü `Error | null` iken
`<DataGridBlock>` üzerindeki `error` prop'u `boolean` türündedir
(`error={!!grid.error}` ve `errorMessage={grid.error?.message}` ile dönüştürün)
ve `total`, `refresh` ile `reset` birer `DataGridBlock` prop'u değildir:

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

Araç çubuğu, boşluklarla ayrılmış arama terimlerini
`filterModel.quickFilterValues` alanına uygular. İstemci tabloları, debounce
penceresinin ardından satırlarını hemen filtreler. Sunucu tabloları aynı
terimleri birleştirilmiş metin olarak kullanılabilen `quickFilterValue` ile
birlikte fetcher'a iletir. Eski istekleri iptal etmek için isteğin `signal`
değerini HTTP istemcinize yönlendirin. Sunucu daha eski bir isteği daha sonra
tamamlasa bile tablo yalnızca en son yanıtı görüntüler. Escape tuşu aramayı
temizler. Araç çubuğunu gizlemek için `toolbar={{ show: false }}` geçirin.

Hook ayrıca `initialSortModel`, `initialFilterModel`, `autoFetch`
(varsayılan `true`) ve `keepPreviousData` (varsayılan `true`) kabul eder;
`error` (`Error | null`), `refresh()` ve `reset()` döndürür. İstemci taraflı
veriler için yalnızca tam `rows` dizisini geçirin ve varsayılan (`'client'`)
sayfalama modunu kullanın.

## Ne zaman blok kullanmalı, ne zaman kendiniz oluşturmalısınız {#when-to-use-a-block-vs-compose-your-own}

| Şu durumlarda bir blok tercih edin… | Şu durumlarda bileşenleri birleştirin… |
| ----------------------- | ------------------------ |
| Ekran standart bir örüntüye uyuyorsa | Yerleşim şablondan farklılaşıyorsa |
| Birçok benzer ekran arasında tutarlılık istiyorsanız | Ekran benzersizse |
| Yineleme hızı kontrolden daha önemliyse | Piksel hassasiyeti hızdan daha önemliyse |
| Yönetici / operatör arayüzleri geliştiriyorsanız | Pazarlama / tanıtım sayfası geliştiriyorsanız |

Bloklar herkese açık bileşenlerin ve hook'ların birleşiminden oluşur; bu nedenle
bunlardan çıkmak maliyetsizdir. `<DataGridBlock>` ihtiyaçlarınızı karşılamamaya başlarsa,
sayfanızın geri kalanını değiştirmeden doğrudan MUI X `<DataGrid>` bileşenine (veya
`<FilterToolbar>` + Prism `<Table>` bileşenlerine) geçiş yapabilirsiniz.

## Alt yol içe aktarımları {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Yalnızca koruma içeren giriş noktası {#guard-only-entry-point}

Form veya yerleşim bağımlılıkları olmadan korumalara ihtiyaç duyduğunuzda `@omnitron-dev/prism/auth` yolunu kullanın:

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

Bu giriş noktası `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` öğelerini ve bunların tiplerini dışa aktarır. Korumalar yönlendiriciden (router) bağımsızdır. Uygulamanın oturumu ve geçerli sunucu politikası tarafından desteklenen bir kimlik doğrulama hook'u sağlayın. `RoleBasedGuard` yetkileri işleme (render) sırasında değerlendirir; böylece bir efekt durumu güncellerken yetkisi geri alınmış alt bileşenler bayat bir işlemede görünemez. Arayüz korumaları hiçbir zaman arka uç yetkilendirmesinin yerini tutmaz.

Omnitron bu giriş noktasını [RPC türevli yetkinliklerle](../../omnitron/access.md) birlikte kullanarak Console ve CLI genelinde aynı rol politikasını korur.

## Ayrıca bkz. {#see-also}

- [Bileşen kataloğu](./components.md) — blokların nelerden
  oluştuğu
- [Yerleşimler](./layouts.md) — blokları barındıran kabuklar
- [Formlar](./forms.md) — `<AuthBlock>` bu temel yapıları kullanır
