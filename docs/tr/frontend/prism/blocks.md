---
sidebar_position: 3
id: "tr/frontend/prism/blocks"
slug: "/tr/docs/frontend/prism/blocks"
title: "Bloklar"
description: "Tam sayfa bileşik yapılar — ekleyin, yuvaları doldurun, ekranı yayına alın."
locale: "tr"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "22d600e497139bb6"
---

# Bloklar {#blocks}

Bloklar, [yerleşimlerin](./layouts.md) ve bileşenlerin bir seviye üzerinde yer alır.
Bir rotaya ekleyip veri geri çağırmalarına bağlayarak hemen yayına
alabileceğiniz daha üst düzey bileşik yapılardır — kimlik doğrulama
formları + korumalar, daraltılabilir pano paneli, tam kapsamlı bir veri tablosu gibi.

`AuthBlock`, `DashboardBlock` ve `DataGridBlock` bileşenlerini `@omnitron-dev/prism/blocks` üzerinden içe aktarın.

## `AuthBlock` — kimlik doğrulama formları + rota korumaları {#authblock}

`AuthBlock`, hazır kimlik doğrulama formlarından oluşan bir **ad alanıdır** —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (aynı bileşenler
tekil olarak `LoginForm`, `RegisterForm` vb. şeklinde de dışa aktarılır).
Tek bir `<AuthBlock mode="…">` bileşeni yoktur — ihtiyacınız olan
formu render edin ve `onSubmit` özelliğini bağlayın:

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

| Üye (ad alanı) | Tekil dışa aktarım | Gönderim yükü |
| -------------- | ------------------ | ------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Ortak form prop'ları {#common-form-props}

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `onSubmit` | `(data) => Promise<void> \| void` | Form için gönderim işleyicisi |
| `loading` | `boolean` | Formu devre dışı bırakır + ilerleme göstergesini gösterir. İsteğe bağlı — aşağıya bakın |
| `disabled` | `boolean` | Formu devre dışı bırakır |
| `schema` | `z.ZodSchema` | Yerleşik Zod doğrulamasını geçersiz kılar |
| `labels` | alan bazlı etiket geçersiz kılmaları | i18n / metin özelleştirme |
| `sx` | `SxProps<Theme>` | Form sarmalayıcısı için stiller |
| `slotProps` | `{ wrapper, submitButton, textField }` | MUI yuva (slot) geçersiz kılmaları |

Formlar dahili olarak react-hook-form + Zod kullanır — e-posta
doğrulaması ve alan düzeyindeki hatalar kutudan çıktığı gibi gelir.

**Çift gönderimi önlemek için `loading` geçirmeniz gerekmez.**
Form, `onSubmit` işleyicinizin tamamlanmasını bekler ve react-hook-form'un
kendi `isSubmitting` durumuna geri döner; böylece promise beklemede
olduğu sürece tüm kontroller devre dışı kalır. `loading` prop'unu yalnızca
*üst bileşen*, formun göremediği bir bekleme durumuna sahip olduğunda
geçirin — örneğin oturum açma sonrasında çalışan ve düğmenin `onSubmit`
tamamlandıktan sonra da devre dışı kalmasını gerektiren bir yönlendirme durumunda.

**`onSubmit` kaynaklı hata mesajları arındırılarak gösterilir.**
Reddedilen bir işlem yakalanır ve bir yığın izi çerçevesi, errno, SQL
parçası, dosya yolu veya sızdırılmış bir kimlik bilgisi değeri gibi
dahili bir bilgiye benzemediği sürece mesajı formun üzerinde gösterilir.
Kontrol doğrudan *değer* üzerinde yapılır; bu nedenle "Password must
contain at least 2 digits" ve "Reset token expired" mesajları
kullanıcıya ulaşırken `password=hunter2` veya bir JWT ulaşmaz.

### Forma özgü prop'lar {#per-form-props}

| Form | Prop | Notlar |
| ---- | ---- | ------ |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Yerleşik şemayı besler |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Varsayılan 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Tekrar gönderme düğmesinin yeniden etkinleşmesi için gereken saniye (varsayılan 60) |

İlk istek hâlâ açıkken tekrar gönderme işlemi ikinci bir tıklamaya
karşı korunur; böylece çift tıklama iki yerine tek bir kod gönderir —
bu da ikinci denemenin kullanıcıyı tamamlamakta olduğu akıştan
kilitleyebildiği hız sınırlamalı uç noktalarda kritik önem taşır.

### Rota korumaları {#route-guards}

Blok ayrıca birleştirilebilir rota korumaları da dışa aktarır (her biri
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

Satır içi kontroller için `hasRole` / `hasPermission` / `createConditionalRender`
yardımcı fonksiyonları dışa aktarılır.

## `<DashboardBlock>` — daraltılabilir içerik paneli {#dashboardblock--collapsible-content-panel}

Komşularından bağımsız olarak yüklenen, hata veren veya katlanabilen başlıklı bir bölüm için `DashboardBlock` kullanın. İçeriği sağlayın ve ikincil komutları `actions` içine yerleştirin.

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
| `icon` | `ReactNode` | Başlık önündeki simge |
| `actions` | `ReactNode` | Sağ üst başlık yuvası |
| `children` | `ReactNode` | Panel gövdesi |
| `footer` | `ReactNode` | Alt bilgi yuvası |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Görsel stil |
| `loading` | `boolean` | Yükleme iskeletini gösterir |
| `error` | `boolean` | Hata durumunu gösterir (`errorConfig`) |
| `collapsible` | `boolean` | Daraltma kontrollerini etkinleştirir; varsayılan `false` |
| `defaultCollapsed` | `boolean` | Kontrolsüz (uncontrolled) bir blok için başlangıç durumu |
| `mountOnEnter` | `boolean` | İlk genişletmede bağlanır ve sonraki daraltmalarda durumu korur |
| `slotProps.header.headingComponent` | `h1` ile `h6` arası | Başlığın anlamsal düzeyini görsel boyutundan bağımsız olarak seçin |
| `collapsed` / `onCollapseChange` | `boolean` / geri çağırma | Kontrollü (controlled) durum ve istenen değişiklikler |

Prism 0.4.13 sürümünden itibaren başlık ve açılır-kapanır ok simgesi tek bir düğme oluşturur. İkisinden birine tıklayın, başlık satırına dokunun veya Tab ile odaklanıp Enter ya da Space tuşuna basın. Sonraki Tab basışı odağı paneli mevcut durumunda tutan **Refresh** gibi ikincil eylemlere taşır. Ekran okuyucular başlığı ve genişletilmişlik durumunu duyurur. Aynı sürüm `mountOnEnter` ve `slotProps.header.headingComponent` özelliklerini de ekler.

Tamamen özel bileşimler için `DashboardBlockHeader`, `DashboardBlockContent`
ve `DashboardBlockFooter` dışa aktarılır; daraltma ve yükleme durumunu
ise `useDashboardBlock` yönetir.

Yetenek ve durum birbirinden ayrıdır: `collapsible` olmadan, daraltılmış
bir durum sağlanmış olsa bile blok genişletilmiş kalır, daraltma düğmesi
render etmez ve bağlamdaki daraltma eylemlerini yok sayar. Özel başlıklar
aynı `collapsible` bayrağını `useDashboardBlockContext` üzerinden okur.
Etkinleştirilmiş bir blok; yükleme, hata ve boş durumlar dahil olmak üzere
gövdesinin tamamını daraltır; başlığı ise erişilebilir kalır.

Dahili durum için `defaultCollapsed` kullanın veya çağıran tarafa ait
durum yönetimi için `collapsed` ile `onCollapseChange` prop'larını eşleştirin.
Geri çağırma her iki modda da istenen değişiklikleri bildirir. Genel hook
yalnızca durum prop'larını sağlar; bu nedenle bunları yayarken daraltma
yeteneğini açıkça etkinleştirin:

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

Harici kontroller, aynı kontrollü durumu güncellemek için hook'un `actions.expand()`,
`actions.collapse()` ve `actions.toggleCollapse()` yöntemlerini kullanabilir.

## `<DataGridBlock>` — filtrelenebilir / sıralanabilir / sayfalanabilir tablo {#datagridblock--filterable--sortable--paginated-table}

En sık kullanılan bloktur. **MUI X DataGrid** bileşenini sarmalar ve tek
bir prop API'si arkasında araç çubuğu, satır eylemleri, seçim ve
boş/hata durumları ekler. Sütunlar MUI `GridColDef` tanımlarından oluşur
ve satırlar doğrudan `rows` prop'u üzerinden geçirilir:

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
anahtarı ile kontrol edilir. `<DataGridBlock>` içindeki özel araç çubuğu
veya yuva alt bileşenleri, `@omnitron-dev/prism/blocks` paketindeki
`useDataGridBlockContext()` aracılığıyla tablo durumunu okuyabilir.

### Satır eylemleri {#row-actions}

`rowActions`, her satıra özel bir menüde render edilir — her biri bir
anahtara sahiptir ve satır + olay bilgilerini alır:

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
ve `divider` özelliklerini destekler. (Yerleşik bir `confirm` alanı
yoktur — kendi `<ConfirmDialog>` bileşeninizi `onClick` içinden açın.)

### Seçim ve toplu işlemler {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange`, MUI `GridRowSelectionModel` değerini bildirir; kendi
toplu işlem çubuğunuzu bu seçim üzerinden yönetin.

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

### Sunucu taraflı veri — `useDataGridBlock` {#server-side-data--usedatagridblock}

Sunucu güdümlü sayfalama/sıralama/filtreleme için `useDataGridBlock`
hook'unu kullanın: bir `fetcher` geçirin ve dönüş değerini bloğa yayın
(sunucu sayfalama modu):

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
alanına uygular. İstemci taraflı tablolar debounce süresinden hemen sonra
satırlarını filtreler. Sunucu taraflı tablolar aynı terimleri `fetcher`
işlevine iletir; birleştirilmiş metin olarak `quickFilterValue` de
kullanılabilir. Geçersiz kalan işleri iptal etmek için isteğin `signal`
değerini HTTP istemcinize iletin. Sunucu daha eski bir isteği daha sonra
tamamlasa bile tablo yalnızca en son yanıtı görüntüler. Escape tuşu
aramayı temizler. Araç çubuğunu gizlemek için `toolbar={{ show: false }}` geçirin.

Hook ayrıca `refresh()` ve `reset()` yöntemlerini de döndürür. İstemci
taraflı veriler için tüm `rows` dizisini doğrudan geçirin ve varsayılan
(`'client'`) sayfalama modunu kullanın.

## Ne zaman blok kullanmalı, ne zaman kendiniz oluşturmalısınız {#when-to-use-a-block-vs-compose-your-own}

| Blok kullanın, eğer… | Bileşenlerden kendiniz oluşturun, eğer… |
| -------------------- | --------------------------------------- |
| Ekran standart bir kalıba uyuyorsa | Yerleşim şablondan farklıysa |
| Benzer birçok ekranda tutarlılık istiyorsanız | Ekran benzersizse |
| Yineleme hızı kontrolden daha önemliyse | Piksel hassasiyeti hızdan daha önemliyse |
| Yönetici / operatör arayüzleri geliştiriyorsanız | Pazarlama / tanıtım sayfası geliştiriyorsanız |

Bloklar genel bileşenler + hook'ların birleşiminden oluşur; bu nedenle
bunlardan çıkmak kolaydır. `<DataGridBlock>` ihtiyaçlarınıza dar gelmeye
başlarsa, sayfanızın geri kalanını değiştirmeden doğrudan MUI X
`<DataGrid>` bileşenine (veya `<FilterToolbar>` + Prism `<Table>`
ikilisine) geçebilirsiniz.

## Alt yol içe aktarımları {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Yalnızca koruma giriş noktası {#guard-only-entry-point}

Formlar veya yerleşim bağımlılıkları olmadan korumalara ihtiyaç duyduğunuzda `@omnitron-dev/prism/auth` kullanın:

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

Bu giriş noktası `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender` ve bunların türlerini dışa aktarır. Korumalar yönlendiriciden bağımsızdır. Uygulamanın oturumu ve güncel sunucu politikasıyla desteklenen bir kimlik doğrulama hook'u sağlayın. `RoleBasedGuard`, yetkileri render sırasında değerlendirir; böylece bir efekt durumu güncellerken eski bir render nedeniyle yetkisi geri alınmış alt bileşenler görünemez. Arayüz korumaları asla arka uç yetkilendirmesinin yerini almaz.

Omnitron bu giriş noktasını [RPC türevli yeteneklerle](../../omnitron/access.md) birlikte kullanır ve Console ile CLI genelinde aynı rol politikasını korur.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — blokların nelerden oluştuğu
- [Yerleşimler](./layouts.md) — blokları barındıran kabuklar
- [Formlar](./forms.md) — `<AuthBlock>` bu temel yapı taşlarını kullanır
