---
sidebar_position: 3
id: "tr/frontend/prism/blocks"
slug: "/tr/docs/frontend/prism/blocks"
title: "Bloklar"
description: "Tam sayfa bileşimleri — birini yerleştirin, yuvaları doldurun, ekranı yayına alın."
locale: "tr"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Bloklar {#blocks}

Bloklar, [düzenlerin](./layouts.md) ve bileşenlerin bir üst seviyesinde yer alır.
Bir rotaya yerleştirip veri geri çağırmalarınıza bağlayarak doğrudan yayına alabileceğiniz
daha üst düzey bileşimlerdir — kimlik doğrulama formları + korumalar,
daraltılabilir bir kontrol paneli, tam özellikli bir veri tablosu gibi.

`AuthBlock`, `DashboardBlock` ve `DataGridBlock` bileşenlerini `@omnitron-dev/prism/blocks` üzerinden içe aktarın.

## `AuthBlock` — kimlik doğrulama formları + rota korumaları {#authblock}

`AuthBlock`, hazır kimlik doğrulama formlarından oluşan bir **ad alanıdır (namespace)** —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (aynı
bileşenler `LoginForm`, `RegisterForm` vb. olarak tekil şekilde de
dışa aktarılır). Tek bir `<AuthBlock mode="…">` bileşeni
yoktur — ihtiyacınız olan formu render edin ve `onSubmit` prop'unu bağlayın:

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
| `loading` | `boolean` | Formu devre dışı bırakır ve ilerleme gösterir. İsteğe bağlı — aşağıya bakın |
| `disabled` | `boolean` | Formu devre dışı bırakır |
| `schema` | `z.ZodSchema` | Yerleşik Zod doğrulamasını geçersiz kılar |
| `labels` | alan bazlı etiket geçersiz kılmaları | i18n / metin özelleştirme |
| `sx` | `SxProps<Theme>` | Form sarmalayıcısı için stiller |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI yuva (slot) geçersiz kılmaları |

Formlar dahili olarak react-hook-form + Zod kullanır — e-posta
doğrulaması ve alan düzeyinde hatalar kendiliğinden sağlanır.

**Çift gönderimi önlemek için `loading` geçirmeniz gerekmez.**
Form, `onSubmit` işlevinizi bekler (`await`) ve react-hook-form'un
kendi `isSubmitting` durumuna geri döner; böylece promise beklediği
sürece tüm kontroller devre dışı kalır. `loading` prop'unu, *üst bileşenin*
formun göremediği bir bekleme durumuna sahip olduğu durumlarda geçirin —
örneğin oturum açma sonrasında çalışan ve düğmenin `onSubmit` çözümlendikten
sonra da devre dışı kalması gereken bir yönlendirme gibi.

**`onSubmit` kaynaklı hata mesajları temizlenerek (sanitized) gösterilir.**
Bir reddedilme (rejection) yakalanır ve mesajı formun üzerinde render edilir;
ancak dahili bir şeye benziyorsa — yığın çerçevesi (stack frame), errno, SQL
parçası, dosya yolu veya sızdırılmış bir kimlik bilgisi değeri gibi — gösterilmez.
Kontrol *değerle* eşleşir; dolayısıyla "Password must contain at least 2 digits"
ve "Reset token expired" mesajları kullanıcıya ulaşırken `password=hunter2` veya
bir JWT ulaşmaz.

### Formlara özel prop'lar {#per-form-props}

| Form | Prop | Notlar |
| ---- | ---- | ------ |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Yerleşik şemayı besler |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Varsayılan 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Tekrar Gönder'in yeniden etkinleşmesi için saniye (varsayılan 60) |

İlk istek hâlâ açıkken tekrar gönderme (Resend) ikinci bir tıklamaya karşı
korunur; böylece çift tıklama iki yerine bir kod gönderir — bu da hız sınırına
(rate-limit) sahip bir uç noktada önemlidir, çünkü ikinci deneme kullanıcının
tamamlamakta olduğu akıştan kilitlenmesine yol açabilir.

### Rota korumaları {#route-guards}

Blok ayrıca birleştirilebilir rota korumaları da dışa aktarır (her biri kendi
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

Satır içi kontroller için `hasRole` / `hasPermission` / `createConditionalRender`
yardımcıları dışa aktarılır.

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
| `title` / `subtitle` | `string` | Üst bilgi metni |
| `icon` | `ReactNode` | Başlangıç üst bilgi ikonu |
| `actions` | `ReactNode` | Sağ üst bilgi yuvası |
| `children` | `ReactNode` | Panel gövdesi |
| `footer` | `ReactNode` | Alt bilgi yuvası |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Görsel stil |
| `loading` | `boolean` | Yükleme iskeletini (skeleton) gösterir |
| `error` | `boolean` | Hata durumunu gösterir (`errorConfig`) |
| `collapsible` | `boolean` | Daraltma kontrollerini etkinleştirir; varsayılan `false` |
| `defaultCollapsed` | `boolean` | Kontrolsüz bir blok için başlangıç durumu |
| `mountOnEnter` | `boolean` | İlk genişletmede bağla (mount) ve sonraki daraltmalarda durumu koru |
| `slotProps.header.headingComponent` | `h1` ile `h6` arası | Görsel boyutundan bağımsız olarak anlamsal başlık düzeyini seçin |
| `collapsed` / `onCollapseChange` | `boolean` / geri çağırma | Kontrollü durum ve istenen değişiklikler |

Prism 0.4.13'ten itibaren başlık ve ok (chevron) tek bir düğme oluşturur. İkisinden birine tıklayın, başlık satırına dokunun veya Tab ile odaklayıp Enter ya da Space tuşuna basın. Ardından Tab tuşu, paneli mevcut durumunda tutan **Refresh** gibi ikincil eylemlere geçer. Ekran okuyucular başlığı ve genişletilmiş durumu duyurur. Aynı sürüm `mountOnEnter` ve `slotProps.header.headingComponent` özelliklerini ekler.

`DashboardBlockHeader`, `DashboardBlockContent` ve
`DashboardBlockFooter` tamamen özel bileşimler için dışa aktarılır;
`useDashboardBlock` ise daraltma/yükleme durumunu yönetir.

Yetenek (capability) ve durum birbirinden ayrıdır: `collapsible` olmadan blok
genişletilmiş kalır, daraltma düğmesi render etmez ve bir daraltılmış durum
sağlanmış olsa bile bağlam daraltma eylemlerini yoksayar. Özel üst bilgiler
aynı `collapsible` bayrağını `useDashboardBlockContext` üzerinden okur.
Etkinleştirilmiş bir blok yükleme, hata ve boş durumlar dahil olmak üzere tüm
gövdesini daraltır; üst bilgisi erişilebilir kalır.

Dahili durum için `defaultCollapsed` kullanın veya çağıran tarafından sahip
olunan durum için `collapsed` ile `onCollapseChange` prop'larını eşleştirin.
Geri çağırma her iki modda da istenen değişiklikleri bildirir. Genel hook
durum prop'larını sağlar, bu nedenle bunları yayarken (spread) yeteneği
açıkça etkinleştirin:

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

Harici kontroller, aynı kontrollü durumu güncellemek için hook'un
`actions.expand()`, `actions.collapse()` ve `actions.toggleCollapse()`
işlevlerini kullanabilir.

## `<DataGridBlock>` — filtrelenebilir / sıralanabilir / sayfalanabilir tablo {#datagridblock--filterable--sortable--paginated-table}

En çok kullanılan bloktur. **MUI X DataGrid** bileşenini sarmalar ve tek bir
prop API'si arkasında bir araç çubuğu, satır eylemleri, seçim ve boş/hata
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

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="tr" />

### Sütunlar {#columns}

Sütunlar standart MUI X `GridColDef` tanımlarıdır — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter` vb.
(Özel bir `ColumnDef` değildir.) Sütun görünürlüğü `columnVisibilityModel` /
`onColumnVisibilityChange` veya araç çubuğunun `columnVisibility`
değiştiricisi üzerinden kontrol edilir.

### Satır eylemleri {#row-actions}

`rowActions` satır başına açılan bir menüde render edilir — her biri
anahtarlıdır (keyed) ve satırı + olayı alır:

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

Eylemler `disabled` / `hidden` (boolean veya `(row) => boolean`), `color` ve
`divider` destekler. (Yerleşik bir `confirm` alanı yoktur — `onClick` içinden
kendi `<ConfirmDialog>` bileşeninizi açın.)

### Seçim ve toplu işlemler {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange`, MUI `GridRowSelectionModel` değerini bildirir; kendi
toplu işlem çubuğunuzu bu seçime göre yönetin.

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

### Sunucu tarafı verisi — `useDataGridBlock` {#server-side-data--usedatagridblock}

Sunucu tarafından yönetilen sayfalama/sıralama/filtreleme için
`useDataGridBlock` hook'unu kullanın: bir `fetcher` geçirin ve dönüşünü
blok üzerine yayın (sunucu sayfalama modu):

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

Araç çubuğu, boşlukla ayrılmış arama terimlerini
`filterModel.quickFilterValues` alanına uygular. İstemci tabloları,
debounce penceresinden hemen sonra satırlarını filtreler. Sunucu tabloları
aynı terimleri `fetcher` işlevine iletir; `quickFilterValue` birleştirilmiş
metin olarak kullanılabilir. Önceki çalışmayı iptal etmek için isteğin
`signal` değerini HTTP istemcinize iletin. Sunucu daha eski bir isteği daha
sonra tamamlasa bile tablo yalnızca en son yanıtı görüntüler. Escape tuşu
aramayı temizler. Araç çubuğunu gizlemek için `toolbar={{ show: false }}`
geçirin.

Hook ayrıca `refresh()` ve `reset()` işlevlerini de döndürür. İstemci tarafı
veriler için yalnızca tam `rows` dizisini geçirin ve varsayılan (`'client'`)
sayfalama modunu kullanın.

## Ne zaman blok kullanmalı, ne zaman kendi bileşimini oluşturmalı {#when-to-use-a-block-vs-compose-your-own}

| Blok tercih edin, eğer… | Bileşenleri kendiniz birleştirin, eğer… |
| ----------------------- | --------------------------------------- |
| Ekran standart bir kalıba uyuyorsa | Düzen şablondan farklıysa |
| Birçok benzer ekranda tutarlılık istiyorsanız | Ekran benzersizse |
| Yineleme hızı kontrolden daha önemliyse | Piksel hassasiyeti hızdan daha önemliyse |
| Yönetici / operatör arayüzleri geliştiriyorsanız | Pazarlama / tanıtım sayfası geliştiriyorsanız |

Bloklar herkese açık bileşenlerin + hook'ların bileşimleridir; dolayısıyla
bunlardan çıkmak kolaydır. `<DataGridBlock>` sınırlarını aşarsanız, sayfanızın
geri kalanını değiştirmeden doğrudan MUI X `<DataGrid>` bileşenine (veya
`<FilterToolbar>` + Prism `<Table>` bileşenlerine) geçebilirsiniz.

## Alt yol içe aktarımları {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Yalnızca koruma giriş noktası {#guard-only-entry-point}

Form veya düzen bağımlılıkları olmadan korumalara (guards) ihtiyaç duyduğunuzda `@omnitron-dev/prism/auth` kullanın:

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

Bu giriş noktası `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` ve bunların türlerini dışa aktarır. Korumalar yönlendiriciden (router) bağımsızdır. Uygulamanın oturumu ve geçerli sunucu politikası ile desteklenen bir kimlik doğrulama hook'u sağlayın. `RoleBasedGuard` yetkileri render sırasında değerlendirir; böylece bir efekt durumu güncellerken yetkisi geri alınmış alt bileşenler eski bir render için görünemez. Arayüz korumaları asla arka uç yetkilendirmesinin yerini almaz.

Omnitron bu giriş noktasını [RPC türevli yetenekler](../../omnitron/access.md) ile kullanır ve Console ile CLI'da aynı rol politikasını korur.

## Ayrıca bkz. {#see-also}

- [Bileşen kataloğu](./components.md) — blokların nelerden
  oluştuğu
- [Düzenler](./layouts.md) — blokları barındıran kabuklar
- [Formlar](./forms.md) — `<AuthBlock>` bu temel öğeleri kullanır
