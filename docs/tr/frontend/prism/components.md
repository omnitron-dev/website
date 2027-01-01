---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism içindeki arayüz bileşenleri için bileşen bazlı başvuru kaynağı."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "1ef8e0e6ee99cab7"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Source code** bölümünü açın.
Bu başvuru kaynağı JavaScript devre dışı bırakıldığında da erişilebilir kalır.

| Görev | Git |
| --- | --- |
| Bir hatayı açıklamak veya ilerlemeyi göstermek | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunmak | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunmak | [Veri görüntüleme](#data-display) |
| Ekranlar arasında gezinmek | [Gezinme](#navigation) |
| Girdi toplamak | [Formlar](#input--form) |
| Bir sayfayı düzenlemek | [Yerleşim yardımcıları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Bir belge çalışma alanı oluşturmak | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [bloklar](./blocks.md) sayfasını kullanın.
Bir bileşeni entegre etmeden önce [içe aktarmaları](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog)
kontrol edin.

## Durum ve geri bildirim {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Bu örnek geçerli bir durumla başlar. `FormAlert` bileşenini incelemek için
**Show validation error** seçeneğini seçin; mesaj bu örneğe aittir.

<PrismExample example="alert" hydrate="visible" locale="tr" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Simge ve rengi belirler |
| `title` | `ReactNode` | — | Kalın başlık satırı |
| `onClose` | `() => void` | — | Kapatma düğmesini render eder |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilmiş) | Geçersiz kılma (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini göster |

**`<FormAlert>`**, **satır içi** form hataları için standart yüzeydir —
toast/snackbar geçici arka plan olayları için ayrılmıştır. Varsayılan olarak
`severity="error"` değerini alır; mesajı **children** olarak iletin (`error`
prop'u yoktur). `react-hook-form` ile birlikte kullanın:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Güncelleme bildirimleri {#update-notices}

Yeni bir derleme geldiğinde düzenleyiciyi bağlı tutun. Uygulama başına bir
izleyici oluşturun ve bildirimini yönlendiricinin (router) üstünde render
edin. Okuyucu (reader) uygulamanıza aittir. Bu örnekte sunucu `/build.json`
adresinde `{ "version": "…" }` yayınlar ve HTML eşleşen bir
`<meta name="build">` etiketi içerir.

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

Yukarıdaki okuyucu yalnızca derleme kimliklerini karşılaştırır. Bakım için,
bekletmeyi açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç
noktası kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her durumun
nasıl görüntüleneceğine karar verin.

| Anlık görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsü de budur. |
| `scheduled` | Engelleme yapmayan bir duyuru | İsteğe bağlı `checkAt` (epoch milisaniyesi cinsinden) yeni bir okuma ister. Bu zamana ulaşmak tek başına bir bekletme başlatamaz. |
| `holding` | Zorunlu bir `title` içeren modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinden sonra `updates.hold(data)` çağrısı. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` seçeneğini sunun. |
| `available` / `load-error` | Sağladığınız eylemi içeren, engelleme yapmayan bir bildirim | Farklı bir derleme veya bir Vite önyükleme hatası. Tek başına bir kaynak hatası bir güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi bileşeniyle birlikte başlatır ve serbest
bırakır. Varsayılan aralıklar normalde 60 saniye, engellenmiş durumdayken
5 saniyedir. Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya
çevrimdışı sekmeler yoklamayı durdurur ve geri dönüldüğünde yeniden kontrol
eder. Tek başına başarısız bir okuma bekletmeyi kaldıramaz. Formu modalın
arkasında bağlı tutun. Escape tuşu ve arka plan tıklamaları modalı
kapatamaz. İzleyici hiçbir zaman sekmeyi yeniden yüklemez veya bir kullanıcı
işlemini yeniden denemez.
React veya MUI'yi dahil etmeden erken bir önyükleme modülünde ya da sunucudan
bağımsız kodda izleyiciyi başlatmak için `createUpdateMonitor` işlevini (ve
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`,
`UpdateSnapshot` türlerini) `@omnitron-dev/prism/update-monitor` içinden içe
aktarın — bu modül `useUpdateMonitor` ve `UpdateNotice` bileşenlerini UI
giriş noktasında tutarken `@omnitron-dev/prism/components/alert` ile tamamen
aynı fabrikayı dışa aktarır.
[Console'un başarısız bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert`, Console ve işbirlikçi araştırma
çalışma alanları tarafından kullanılan, klavyeyle erişilebilir bir bildirim
iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa aktarır.
İletişim kutusunu açmak öğeleri hiçbir zaman otomatik olarak okundu olarak
işaretlemez; ana uygulama yetkilendirilmiş, sayfalandırılmış
`items: NotificationCenterItem[]`, `unreadCount`, `unreadOnly` filtre
durumu, `onOpenItem`, `onMarkRead` ve isteğe bağlı `onMarkAllRead` geri
çağrılarını sağlar.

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

<PrismExample example="snackbar" hydrate="visible" locale="tr" />

Geçici genel bildirimler. `<PrismProvider>` otomatik olarak bir snackbar
barındırıcısı bağla**maz** — `useSnackbar()` çağrısı yapmadan önce
uygulamanızı (`@omnitron-dev/prism/components/snackbar` veya
`@omnitron-dev/prism` içinden gelen) `<SnackbarProvider>` ile sarmalayın:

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

| Prop | Tür | Varsayılan |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` ayrıca `success` / `error` / `warning` / `info` / `close`
kısayollarını da sunar. `<SnackbarProvider>` üzerinde `defaultDuration`,
`defaultPosition`, `maxSnackbars` ve `sx` değerlerini yapılandırın.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` kontrollü bir bileşendir — `open` / `onClose` /
`onConfirm` prop'larını aktarın (`useConfirmDialog` hook'u yoktur):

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

`onConfirm` asenkron olabilir — çözümlenirken bir döndürücü (spinner)
göstermek için `loading` iletin. Ayrıca bir `<DeleteDialog>` ön ayarı da
dışa aktarılır. Masaüstü, `fullScreen` ve `scroll="body"` davranışlarını
değiştirmeden `sm` altında bir alt sayfa (bottom sheet — `90dvh`'ye kadar,
güvenli alan ve `env(keyboard-inset-height)` duyarlı, kaydırılabilir içerik
ve alt satıra sarılan eylemler) render etmek için `<ConfirmDialog>` veya
`<DeleteDialog>` üzerinde `mobileSheet` (varsayılan `false`) iletin — ya
da `@omnitron-dev/prism/components/confirm-dialog` içinden dışa aktarılan
`mobileDialogSheetSx` yardımcısını özel bir MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` bileşenine uygulayın.

Kanıtlar kaydırılırken başlığın ve karar düğmelerinin görünür kalması
gereken uzun operasyonel incelemeler için
`@omnitron-dev/prism/components/confirm-dialog` ayrıca `<ReviewDialog>`
bileşenini de dışa aktarır:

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

Bir inceleme güvenli bir şekilde kapatılamadığında `onClose` prop'unu
atlayın; çıkıştan sonra odak `useOverlayFocusReturn` aracılığıyla
tetikleyiciye geri döner.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="tr" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Prism tema entegrasyonuna sahip standart MUI ipucu bileşeni. Tek bir alt öğeyi
(fragment değil) sarmalayın.

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı yükleme çubuğu — tipik kullanımı Suspense fallback'idir:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden render etmek için `portal` iletin veya
`slots.progress` / `slotProps.progress` aracılığıyla ilerleme göstergesini
geçersiz kılın. `SplashScreen` (markalı tam ekran) ve `Spinner` (satır içi)
bileşenleri de dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veri yüklenirken animasyonlu yer tutucu.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>`, MUI'nin Skeleton bileşenini (`variant`: `text` / `circular` /
`rectangular`) sarmalar. Bileşik yer tutucular için özel `<CardSkeleton>`
ve `<TableSkeleton>` dışa aktarımlarını kullanın.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="tr" />

Kullanıcı dostu boş durum kartı. Boş olabilecek her listede kullanın.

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

`illustration` ve `icon` her ikisi de bir `ReactNode` alır (yerleşik
adlandırılmış illüstrasyonlar yoktur). `icon` dairesel renkli bir sarmalayıcı
içinde render edilir; `illustration` olduğu gibi render edilir.
`SearchEmptyContent` ve `LoadingEmptyContent` hazır varyantlardır.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="tr" />

`fallback` tek bir `FallbackProps` nesnesi
(`{ error, errorInfo, parsedStack, resetErrorBoundary }`) alır:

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

Senkron render hatalarını yakalar. Asenkron / olay işleyici hatalarını
yakalamaz — bunlar genel pencere hata işleyicilerinden geçer. Yerleşik
hata ekranını (geliştirme modu yığın ayrıntılarıyla birlikte) kullanmak için
`fallback` prop'unu atlayın.

Outlet çevresine bir rota sınırı yerleştirin ve kalıcı düzenleyicileri bunun
dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa, sınır
fallback'i bir kez gösterir. Anahtarlardaki sonraki bir değişiklik halihazırda
görünür olan bir fallback'i sıfırlar. Bu, aynı güncelleme sırasında başarısız
olan rotanın yeniden denenmesini önler.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="tr" />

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

Doğrusal ve dairesel varyantlar; belirli (determinate) ve belirsiz
(indeterminate) modlar. (Tek bir `<Progress>` dışa aktarımı yoktur — ilgili
bileşeni seçin.)

`CountdownRing`, bir süre boyunca değil bir **son tarihe** (`Date` veya
ISO dizesi) doğru geri sayar: yeniden bağlanmayı (remount) ve arka plana
atılmış bir sekmeyi atlatır; bir süre zamanlayıcısı bunların ikisinde de
yanlış çalışır. `totalMs` yalnızca dolu kesrin paydasıdır — atlanırsa halka
dolu başlar. `warningThresholdMs` altında `warningColor` rengine, son
tarihin ötesinde ise `expiredColor` rengine geçer.

## Veri görüntüleme {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="tr" />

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

`StatCard`, `label` ve `value` (ikisi de zorunlu) ile birlikte `change` (yön
ile birlikte render edilen bir yüzde), `icon`, `color`, `subtitle` ve
`loading` alır. `Omit<CardProps, 'children'>` türünü genişlettiği için
`Card` bileşeninden miras alınan `title` geçerli bir prop'tur — ancak bu
istatistik değil *kart başlığıdır*. `title` ve `total` verilen bir kutucuk,
altında boş bir istatistik bulunan bir başlık render eder; yanlış eşleşmenin
ilk bakışta bozuk görünmemesinin nedeni budur. Dar kapsayıcılarda `StatCard`,
satır içi kapsayıcı sorgusu (`containerType: 'inline-size'`, `icon`
sağlandığında `containIntrinsicInlineSize: '12rem'`) kullanır: metin sütunu
temiz bir şekilde alt satıra sarılır (`minWidth: 0`,
`overflowWrap: 'anywhere'`), yükleme iskeletleri `maxWidth: '100%'` ile
sınırlandırılır ve dekoratif `icon` sarmalayıcısı (`aria-hidden="true"`)
`10rem` altında otomatik olarak gizlenir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart başlığı |
| `subheader` | `ReactNode` | — | Kart alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst başlık yuvası |
| `actions` | `ReactNode` | — | Alt bilgi eylemler satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu kaldır |

Card, MUI'nin `Card` bileşenini genişletir, dolayısıyla MUI prop'ları
(`onClick`, `elevation`, `sx`, …) doğrudan aktarılır. `CardSection` ve
`StatCard` da dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde
düzenlenir — `<Card>` tek başına yerleşimi yönetmez.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="tr" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `src` | `string` | — | Görsel URL'si; yoksa baş harflere geri döner |
| `name` | `string` | — | Baş harfler + alt metin için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayı) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Geri dönüş **belirlenimcidir** — aynı ad her zaman aynı renk + baş harfleri
üretir; böylece kullanıcılar fotoğrafları olmasa bile görsel olarak ayırt
edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"`
kullanın). Bir sayı katmanı için (`count` / `max` ile) `<CountBadge>`
yardımcısı daha ergonomiktir; `<StatusDot>` ise bağımsız bir durum noktası
render eder:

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

`max`, görüntülenen değeri `+` son ekiyle sınırlar (`99+`);
`variant="dot"` ise sayı olmadan renkli bir nokta gösterir.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="tr" />

Düşük seviyeli tablo bileşenidir. Çoğu uygulama tablosu için filtreleme, sıralama, sayfalama ve satır eylemleri ekleyen
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya
(`components/admin-filters` altından yeniden dışa aktarılan) `<AdminDataTable>`
bileşenini tercih edin.

`<Table>` yapılandırma odaklıdır — `columns` + `data` geçin (`<TableRow>` / `<TableCell>`
şeklinde MUI tarzı bir bileşim değildir):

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

Prism 0.4.13 sürümünden itibaren her kaydı tanımlayan sütunda `rowHeader: true` ayarını kullanın. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece bir ekran okuyucu başka bir sütundaki ölçümü okurken ilgili kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — geçerli sayfada grup başına etiketli bir
`<tbody>` işler; seçilemeyen `data-group-header` satırları `TableViewport`
ok tuşu gezintisince atlanır ve satır geri çağrımlarında orijinal sayfa indeksleri
korunurken sayfalama sayımlarının dışında tutulur)
ve `loading` prop'larını da destekler (bkz. `TableProps`). Hem `Table` hem de `AdminDataTable`,
yerelleştirilebilir bir `scrollLabel` ile sınırlandırılmış ve klavyeyle odaklanabilen `TableViewport` kullanır.
Sayfalama kaydırma bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar;
`maxHeight` satırları sınırlar. Yapışkan başlık hücreleri opak bir tema yüzeyi kullanır.
`onRowClick` içeren satırlar, satırın kendisi odaklandığında Enter ve Space tuşlarını kabul eder;
iç içe kontrollerden gelen klavye olayları ise orijinal davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu kullanın.
`AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için `ColumnDef.minWidth`
kabul eder. Bileşenlerden oluşan bir MUI tablosu için aynı görünüm alanını doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. `TableViewport` yalnızca kaydırma bölgesini sağlar; satır
verisi, sıralama veya ikinci bir sayfalama uygulaması sunmaz.

Ekran okuyucu kullanıcılarının ve gören okuyucuların görsel işaretçilerin yanında kesin
değerlere ihtiyaç duyduğu paylaşılan aralıklı sayısal karşılaştırmalar için `@omnitron-dev/prism/components/table`
(ayrıca `@omnitron-dev/prism/components` ve kök paketten de yeniden dışa aktarılır)
`ComparisonScale` bileşenini (`ComparisonScaleProps` ve `ComparisonScaleRow` ile birlikte) dışa aktarır:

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

`ComparisonScale`, satır başlıkları, dekoratif bir SVG nokta grafiği izi
(`aria-hidden="true"`) ve `<bdi>` değerleri içeren yerel bir `<table>` işler. Her satır
dört farklı işaretçi şeklinden birini (`'circle' | 'square' | 'diamond' | 'triangle'`) kullanır;
`0` aralığın başlangıcında işlenir, `null` işaretçi olmadan `missingLabel` (varsayılan
`'—'`) değerini işler ve geçersiz sınırlar, yinelenen kimlikler, desteklenmeyen şekiller veya
aralık dışı değerler `RangeError` fırlatır.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (ayrıca
`@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` ve `@omnitron-dev/prism` altından da yeniden dışa aktarılır),
`TableViewport` üzerine inşa edilmiş, açık okuma durumu ayrımına sahip sunucu sayfalamalı,
sıralanabilir ve seçilebilir bir yönetim tablosu sağlar; böylece eski satırlar ve erken
hesaplanmış toplamlar sorgu veya yetkilendirme değişiklikleri arasında asla sızmaz.

| Durum | Prop'lar | İşlenen davranış |
| --- | --- | --- |
| İlk okuma veya kapsam değişikliği | `loading={true}` (`refreshing` prop'una göre önceliklidir) | Tabloda `aria-busy="true"` ayarlar, meşgul tablonun dışında bir `role="status"` etiketi (`loadingLabel`, varsayılan `'Loading data…'`) işler, `aria-hidden` iskelet satırları gösterir ve önceki satırları, `loadError`, `renderExpanded`, `bulkActions` ile `TablePagination` bileşenlerini gizler (erken `0–0 of 0` toplamlarını bastırır). |
| Aynı yetkili sayfanın yenilenmesi | Onaylanmış `data` ile `refreshing={true}` (`loading={false}`) | `aria-busy="true"` ayarlar, tablonun dışında `refreshingLabel` (varsayılan `'Refreshing data…'`) bildirimini duyurur, mevcut satırları ve aralığı salt okunur olarak görünür tutar, sıralamayı, seçimi, `TableViewport` klavye gezintisini ve sayfalamayı devre dışı bırakır, `bulkActions` ile kısmi `loadError` durumlarını gizler, `<tbody>` üzerinde `inert` ayarlar ve hücrelerin ya da genişletilmiş satırların içindeki **React portallarından** gelen işaretçi, tıklama, değişim, gönderim ve klavye etkinleştirmesini engeller (odak hareketi ve kapatma için `Tab` ve `Escape` tuşlarını etkin bırakır). |
| Kullanılabilir satır olmadan yenileme | `data={[]}` ile `refreshing={true}` | Yalnızca `refreshingLabel` durumunu ve `aria-hidden` iskeletlerini işler; `emptyMessage`, `loadError`, sayfalama ve `Previous page` düğmesini gizler. |
| Onaylanmış boş sorgu | `data={[]}`, `total={0}`, `!loading && !refreshing`, `loadError` yok | Sayfalama aralığı olmadan ve etkileşimsiz düz sıralama başlıklarıyla `<EmptyIcon />` ve `emptyMessage` (`role="status"`) işler. |
| Boş sonraki sayfa | `data={[]}`, `total > 0`, `!loading && !refreshing`, `loadError` yok | `paginationLabels.emptyPage` (varsayılan `'No rows on this page'`) bildirimini duyurur ve `page > 0` olduğunda yanıltıcı bir aralık göstermeden odaklanılabilir bir `Previous page` düğmesi (`paginationLabels.previousPage`) işler. |
| Okuma başarısız | Boş olmayan `loadError`, `!loading && !refreshing` | `data={[]}` iken: `loadErrorLabels.empty` (`'Could not load this data'`) + hata ayrıntısını görüntüler, `emptyMessage` ve sayfalamayı bastırır ve `page > 0` olduğunda `Previous page` düğmesini etkin tutar. `data.length > 0` iken: mevcut satırların üzerinde bir uyarı bandı (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) işler. |

`AdminDataTable` önceki sayfalara ait dahili bir önbellek tutmaz. `refreshing` seçeneğini
**yalnızca** kimliği doğrulanmış kullanıcı, izinler, çalışma alanı, filtreler, sıralama ve
sayfa değişmediğinde etkinleştirin. Bunlardan herhangi biri değiştiğinde önceki `data`,
`total`, `selectedKeys`, açık satır menülerini ve `loadError` değerlerini temizleyin,
`loading={true}` ayarlayın ve geçersiz kalmış isteklerden gelen gecikmeli yanıtları yok sayın.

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

<PrismExample example="chart" deferred="true" hydrate="visible" locale="tr" />

Tema duyarlı varsayılanlara sahip ApexCharts sarmalayıcısı.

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

`useChart`, geçersiz kılmalarınızı Prism temalı varsayılanlarla
(renkler, kılavuz çizgileri, ipuçları, yazı tipleri) birleştirir. Ham ApexCharts
seçeneklerini doğrudan geçirmek yerine her zaman bu hook üzerinden ilerleyin — tema tutarlılığını korur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana bileşen
varilinden ayrı tutar. Çizim kütüphanesi tembel olarak yüklenir. Sayısal yükseklikler
yükleme sırasında grafiğin alanını rezerve eder; sarmalayıcı flex/grid çalışma alanları içinde küçülebilir.
İpuçları ve göstergeler, özel CSS değişkeni önekleri dahil olmak üzere etkin temayı devralır.
`prefers-reduced-motion`, çağıran taraf animasyonları etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman
etiketleri kullanın. `ChartSeries`; `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` ve (`rangeBar` ile `rangeArea`
aralıkları için) `Array<{ x: string | number; y: [number, number] | null }>` türlerini kabul eder;
üst düzey `number[]` ise pasta/halka grafikler için sayısal kalır. Eksik örnekler için
`null` (`y: null`) kullanın; yerine sıfır koymayın veya uzun boşlukları birleştirmeyin.
Erişilebilir bir ad (`role="img"`, `aria-label`) ve kesin değerlerin önemli olduğu durumlarda
tablo biçiminde bir alternatif sağlayın. Seçim kontrolleri görüntünün dışında,
klavyeyle kullanılabilen olağan düğmeler olmalıdır. `ChartLegends` uzun etiketleri satıra sığacak şekilde kaydırır.

Desteklenen `type` değerleri: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (`column` türü yoktur — `bar` kullanın.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="tr" />

Slaytlar **children** olarak geçirilir (`slides` dizi prop'u olarak değil):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tür | Varsayılan |
| ---- | ---- | ------- |
| `children` | `ReactNode` (slaytlar) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="tr" />

Açık olma ve indeks durumunu `useLightbox` ile yönetin, ardından `getLightboxProps()`
sonucunu (`slides` dizisi alan) `<Lightbox>` bileşenine yayın. `controller` prop'u yoktur:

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

Klavye gezintisi (ok tuşları, Esc), yakınlaştırma kontrolleri, küçük resimler,
sayaç ve isteğe bağlı indirme/paylaşım düğmeleri sunar.

### Harita nokta seçici {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="tr" />

Yerel GeoJSON katmanı üzerinde bir nokta seçin, haritayı kaydırın veya seçimi temizleyin. Örnek, paketlenmiş harita worker'ı ve kendi verileriyle çalışır.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="tr" />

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

Şunları ekler: `ratio` ile en-boy oranı kapsayıcısı (düzen kayması olmadan),
hata durumunda geri dönüş (`fallbackSrc` URL'si veya bir `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`, `fallback` gösterilirken
veya `src`/`srcSet` boş olduğunda bile işlenir),
varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılabilir) ve
isteğe bağlı yükleme `placeholder` alanı. (Prop adı `ratio`'dur — `aspectRatio` değil.)
Kaynak güncellemeleri (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`),
alttaki `<img>` öğesini eşzamanlı olarak yeniden bağlayan dahili bir işleme neslini
ilerletir ve geçersiz kalmış isteklerden gelen eski `onLoad`/`onError` geri çağrımlarını
yok sayarak hızlı `A → B → A` geçişlerinde eski piksel parlamalarını önler.

Etkileşimli avatar veya afiş yükleme/değiştirme yüzeyleri için `@omnitron-dev/prism/components/image`
modülünden (`Image` ve `ImageWithDefault` ile birlikte) `<ImageAction>`
bileşenini içe aktarın:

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

`ImageAction`, `<Image>` bileşenini ortalanmış bir `CameraIcon`
(`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`) ile tek bir erişilebilir `ButtonBase`
içine sarar; herhangi bir kaldırma eylemini içine etkileşimli öğeler yerleştirmek yerine
kardeş bir düğme olarak tutun.

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="tr" />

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

Her etiket `{ id, name, slug, postCount, … }` yapısındadır; bulut, etiketleri
`postCount` değeriyle orantılı olarak boyutlandırır. `variant="list"` bunun yerine
sıralı bir liste işler. `onTagClick` tam etiket nesnesini alır.

## Gezinme {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="tr" />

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

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinti yolu öğeleri |
| `heading` | `string` | — | Gezinti yolunun üstündeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tutar |
| `backHref` | `string` | — | Başlığın önünde geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem alanı |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

Gezinti yolu bağlantılarını istemci tarafında tutmak için `linkComponent` (örneğin react-router'ın `Link` bileşeni) geçirin. Üst öğelere gerçek hedefler verin ve mevcut sayfayı `href` olmadan bırakın. Mevcut sayfa `aria-current="page"` ile duyurulur. Geri, gezinti yolu ve daraltılmış taşma bağlantıları en az `24 × 24` px etkileşimli hedef boyutu uygular. Bu site, hidrasyon öncesinde etkin temada her iki düzeyi de okunabilir tutan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile eşleşir:

`<Menu>` yapılandırma tabanlıdır — `items` (`MenuItemDef[]`) geçirin ve
açık/çapa durumunu `useMenu` hook'u ile yönetin. Alt bileşen olarak
`<MenuItem>` / `<MenuDivider>` bulunmaz:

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

Öğe yapısı: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Sağ tık menüleri için bir `<ContextMenu>` varyantı da dışa aktarılır.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="tr" />

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü.
Yapılandırma tabanlıdır — bir `data` dizisi geçirin (`<MegaMenuColumn>`
alt bileşeni yoktur). `MegaMenu` (otomatik) veya açık
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`
varyantlarını kullanın:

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

<PrismExample example="nav-card" hydrate="visible" locale="tr" />

Gezinme merkezleri için kompakt kartlar. `<NavCard>`, `href` yerine
`to` + `linkComponent` üzerinden yönlendirir; `icon` bir `ReactNode` değeridir.
`<NavCardGrid>`, sabit bir `columns` sayısı yerine `minTileWidth` değerine
göre otomatik satır kaydırır:

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="tr" />

Kenar çubuğu gezinme oluşturucusu. `<DashboardLayout>` bunu dahili olarak
kullanır; tek başına da kullanabilirsiniz:

Her biri isteğe bağlı bir `subheader` ve bir `items` dizisi içeren bölümlerden
oluşan `data` prop'u ile yönlendirilir (etkin durum yönlendiriciden
otomatik olarak türetilir):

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

React simge öğelerini doğrudan geçirin veya metin tabanlı simge anahtarlarını
bir `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` eşlemesiyle
birlikte verin (`render.navIcon` olmadan metin anahtarları düz metin olarak işlenir).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
açık yerleşim varyantlarıdır.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında görünür. Yönlendiriciden
mevcut `pathname` (ve isteğe bağlı olarak `search`) değerini verin; bunlar
değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100 ms) hızlı geçişlerde yanıp sönmeyi önler.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="tr" />

`<Stepper>` yapılandırma tabanlıdır — bir `steps` dizisi geçirin (ayrı bir
`<Step>` bileşeni yoktur):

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

Varsayılan olarak yataydır; dikey bir adım göstergesi için `orientation="vertical"`
geçirin. `StepperActions` + `useStepper` ileri/geri/sıfırlama bağlantılarını
yönetir.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. `{ value, label, content }` biçiminde bir
`tabs` dizisi geçirin ya da `<TabPanel>` alt bileşenlerini bir araya getirin —
`<Tabs>`, her panelin `value` / `label` değerinden sekme şeridini oluşturur ve
etkin olanı işler. `onChange` yeni değeri doğrudan alır.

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

`useTabs` hook'u, bileşen dışında ihtiyaç duyduğunuzda etkin değer durumunu
sizin için yönetir.

Kontrolsüz sekmeler etkin bir öğeyi seçer. Tüm öğeler devre dışıysa etkin bir
panel olmaz. `value` değeri eksik veya devre dışı olan kontrollü sekmeler de
tüm satır içi panelleri pasif bırakır. Salt okunur bir önizleme veya hidrasyon
bekleyen bir görünüm için, ilk içeriği devre dışı bırakılmış sekme şeridinin
dışında (veya harici bir `panelId` üzerinden) işlerken seçimi kontrollü `value`
ve `onChange` durumunda tutun; sekmeleri etkinleştirmek o seçimi aktif hale
getirir. `content` verilmediğinde bir sekmeyi harici bir panele bağlamak için
`TabItem` üzerinde `panelId` geçirin ve sekme şeridinin esnek alanını (`action`
hariç) `ResizeObserver` ile ölçüp eşiğin altında `NativeSelect` bileşenine
geçmek için `compactBelow` (`Breakpoint | number`) değerini ayarlayın — bu işlem
mod değişiminde odağı temiz biçimde aktarır, `onChange` tetiklemeden seçimi korur
ve panel rollerini `role="region"` olarak değiştirir (kapatılabilir sekmeler tüm
genişliklerde sekme olarak kalır).

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve
`onClose(value)` sağlayın. Kapatma simgesi o sekmenin bir parçasıdır ve sekme
odaktayken **Delete** tuşu kapatma ister. Kapatmaya tıklamak pasif bir sekmeyi
seçmez. `closeDisabled` seçimi kullanılabilir bırakırken kapatmayı askıya alır;
`closeLabel` yerelleştirilmiş bir erişilebilir ad sağlar. Aynı seçenekler
`TabPanel` alt bileşenlerinde de çalışır. Kapatma bir istektir: onaylama,
kaldırma ve kontrollü modda seçim çağıran tarafa aittir. Kaldırma sonrasında odak
bir sonraki kullanılabilir sekmeye veya son sekme kapatıldığında bir önceki
sekmeye taşınır. Tüm sekmeler kaldırıldığında çağıran taraf oluşturma denetimine
veya başka bir mantıksal sonraki eyleme odaklanmalıdır. Varsayılan sekmeler
kapatılamaz olarak kalır.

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

<PrismExample example="scroll-spy" hydrate="visible" locale="tr" />

İçeriği `<ScrollSpyProvider>` içine alın, izlenen her bölgeyi
`<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinmenizi
yönetmek için görünümdeki bölümü `useScrollSpy()` hook'undan (`activeId`)
okuyun. Hepsi bir arada bir `<ScrollSpy items={…}>` gezinme bileşeni yoktur:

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

Görünümdeki bölümü `activeId` üzerinden izler. Dokümantasyon
sayfaları tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi en üste kaydırır —
yönlendiriciden mevcut `pathname` değerini geçirin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinmede kaydırmayı sıfırlar — yüzen bir "başa dön"
düğmesi değildir. Bunun için `useBackToTop` hook'una bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas işaretçilerde
kaydırma tutamacı boştayken saydamdır ve kapsayıcı üzerine gelindiğinde ya da
içeride klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının boyutunu
değiştirmez. Dokunmatik giriş ve zorlanmış renkler modu yerel denetimleri
keşfedilebilir tutar.

`autoHide` varsayılan olarak `true` değerindedir; kalıcı bir tutamaç için
`autoHide={false}` ayarlayın. `hideScrollbar`, kaydırmayı koruyarak çubuğu
yine açıkça gizler. Paylaşılan CSS temeli, iç içe taşma bölgelerine de aynı
davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre edilmiş girdilerden oluşan bir **ad alanıdır** — tek bir polimorfik `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`, `<Field.Number>` vb. bileşenleri kullanırsınız. Her alan, kendisini çevreleyen react-hook-form `FormProvider` bağlamından `name` aracılığıyla değer okur:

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

Kullanılabilir üyeler arasında `Field.Text`, `Field.Select`, `Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`, `Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`, `Field.Slider`, `Field.DatePicker`, `Field.TimePicker`, `Field.DateTimePicker`, `Field.Code`, `Field.Upload`, `Field.Phone`, `Field.CountrySelect`, `Field.Editor` ve daha fazlası bulunur.

Her metin alanı, MUI'nin `TextField` prop'larını genişletir ve ek olarak şunları sunar:

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `name` | `string` | react-hook-form alanıyla eşleşir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazlı react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` üzerinden miras alınır |

Formu [`<SchemaProvider>`](./forms.md) ile sardığınızda, Zod şema mesajları alanlara aktarılır (i18n duyarlı); `rules` ise alan bazında bu kuralları geçersiz kılar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori etiketi (HTML form `<label>` öğesi değildir). Durum rozetleri için `color` + `variant` kullanın; `StatusLabel` ve `BooleanLabel` hazır ayarlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

İzole giriş noktası `@omnitron-dev/prism/components/label` şeklindedir. Varyantlar `soft` (varsayılan), `filled`, `outlined` ve `inverted` olarak sunulur. Renkli `soft` etiketler, yalnızca tema kâğıt rengine karşı değil, temanın kâğıt yüzeyi üzerine yarı saydam dolgularının birleştirilmiş hâline karşı kontrast ölçümü yapar. Gerektiğinde Prism'in genişletilmiş ton ölçeğini kullanarak küçük metinler için en az 4.5:1 kontrast sağlayan bir ton seçerler. Bu yaklaşım, ters çevrilmiş koyu mod ton rollerine sahip hazır ayarları da kapsar. `inverted` etiketler ise karşılaştırma için kendi beyaz yüzeylerini kullanır.

Renkler, temanın CSS değişkenlerine ve özel önekine bağlı kalır. Uygun bir tona sahip olmayan düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen marka renkleri anlamsal metin rengine geri döner. `sx` prop'u görünümü geçersiz kılabilir; yüzey veya metin rengini değiştirirken ortaya çıkan kontrastı kontrol edin. Rengin yanında mutlaka yazılı bir durum metni bulundurun ve ölçeklenmiş görselleştirmelerin içinde okunabilir metin boyutları kullanın.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="tr" />

Temizleme düğmesine sahip, debounce uygulanmış arama girdisi:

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

`debounce > 0` olduğunda, kullanıcı yazmayı bıraktıktan o kadar milisaniye sonra `onChange` tetiklenir (ham metin dizesini alır) — böylece her kullanım noktasında ayrı ayrı `useDebounce` bağlamanıza gerek kalmaz. Dahili bir temizleme düğmesi bulunur. `aria-label` girdiyi placeholder'ından bağımsız olarak adlandırır; `clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönetilen bir iletişim kutusudur — hook'un dönüş değerini bileşene yayın (tarihler Day.js değerleridir):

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

`variant`, `'input'` (varsayılan) veya `'calendar'` değerini alır; iletişim kutusunu yerelleştirmek için `translations` geçin (iletişim kutusu ilk açıldığında isteğe bağlı olarak yüklenen `@mui/x-date-pickers` paketi için `loading`, `loadError` ve `retry` dahil — yükleme sırasında Escape ve Cancel etkin kalır, Apply ise alanlar yüklenip doğrulanana kadar bekler; yükleme hatası durumunda Yeniden Dene denetimine sahip bir `role="alert"` başlığı gösterilir). Ayrıca `<DateRangeInput>` da dışa aktarılır (Enter veya Space ile iletişim kutusunu açan ve yükleme sırasında bile harici `startDate`/`endDate` güncellemelerini senkronize eden iki alanlı satır içi form).

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" girdileri (TTL'ler, zaman aşımları) içindir. Değer **saniye cinsinden** bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange`, `number | null` (saniye) alır. Birim metinlerini yerelleştirmek için `labels` geçin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklı ve aramalı ISO 3166 ülke açılır listesi. **Varlık içermez** — `options` listesini (ve isteğe bağlı olarak bir `getFlagSrc` çözümleyicisini) tüketici sağlar; Prism hiçbir ülke verisini paketlemez:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Değer ve değişiklik olayları küçük harfli ISO 3166-1 alpha-2 kodudur.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyici ve salt okunur işleyici. `toolbar` prop'u yalın bir dizi değil, bir **hazır ayar** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`) veya açık bir `{ items: [...] }` yapılandırması alır:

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

Değişiklikler düzenleyici işlemi sırasında eşzamanlı olarak iletilir; maliyetli kalıcı kayıt veya önizlemeleri yetkili taslak üzerinde değil, barındırıcı uygulamada debounce edin. Devre dışı bırakılmış araç çubuğu öğeleri `disabled` özelliğini doğrudan `ButtonBase` bileşenine iletir; böylece kullanılamayan komutlar Tab gezinmesinde atlanır ve etkinleştirilemez; `useToolbarState`, boş bir geri alma yığınının yinelemeyi asla devre dışı bırakmaması için `canUndo` ve `canRedo` durumlarını bağımsız olarak değerlendirir.

Bir rota sözdizimi vurgulamaya veya düzenlemeye ihtiyaç duymadığında daha küçük paket boyutları için:

- Lowlight dil bilgilerini veya dil seçiciyi pakete dahil etmeden aynı araç çubuğu hazır ayarlarını ve düz düzenlenebilir kod bloklarını (kod bloğu dil özniteliğini koruyarak) kullanmak için `Editor` bileşenini `@omnitron-dev/prism/components/editor/plain` üzerinden içe aktarın.
- Düzenleyici bağımlılıklarını çekmeden salt okunur görüntüleme için `TipTapRenderer` ve `registerTipTapNode` öğelerini `@omnitron-dev/prism/components/tiptap-renderer` üzerinden içe aktarın.

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında taşınabilir, tam metin araması için indekslenebilir ve ham HTML'den daha güvenlidir. (İşleyici dışa aktarım adı `TipTapRenderer` şeklindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriklerini görüntülemek için ayrılmış giriş noktasını kullanın. İçerik vurgulanmış kod barındırıyorsa stil sayfasını uygulama giriş noktasında bir kez içe aktarın. İşleyici, aldığı içeriğe göre biçimi otomatik olarak seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`, `markdownComponents` ve `routerLinkComponent` (dahili bağlantıları istemci tarafında tutmak için yönlendirici duyarlı bir `Link` geçin).

Sözdizimi vurgulama dil bilgileri olmadan Markdown ve sterilize edilmiş HTML işlerken, `@omnitron-dev/prism/components/markdown-view` içinden `MarkdownView` (`MarkdownProps` ile birlikte) içe aktarın — bu bileşen `rehypeRaw` → `rehypeSanitize` → özel `rehypePlugins` sırasını çalıştırır, `embeddedMedia="text"` ile isteğe bağlı `math` özelliğini destekler (`\$5` gibi para birimi değerlerini korurken ve panoya kopyalamada temiz TeX kopyalarken `$...$`, `$$...$$`, `\(...\)`, `\[...\]` ve çitli `math`/`latex`/`tex` blokları için `@omnitron-dev/prism/components/research/styles.css` ile birlikte KaTeX'i tembel yükler) ve `rehype-highlight` paketini hariç tutar (`content-renderer` içindeki `Markdown`, `MarkdownView` bileşenini sözdizimi vurgulamayla sarar ve aynı `math` prop'unu paylaşır).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık/kapalı durumunu `triggerKey` (varsayılan `'k'` + platform meta tuşu) aracılığıyla kendi yönetir — yalnızca `actions` geçmeniz yeterlidir:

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

Her eylem `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` yapısındadır. Başlık + anahtar sözcüklere göre bulanık eşleştirme yapar; ok tuşları + Enter ile gezinilir; Esc ile kapatılır. Kontrollü mod için `open` / `onOpenChange` geçin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetici tablolarının üzerindeki filtre araç çubuğu — `search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range` filtre türleri. Durum merkezî olarak yönetilir: `filters` (`FilterConfig[]`) tanımlayın, tek bir `values` nesnesi tutun ve tek bir `onChange` üzerinden güncelleyin:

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

Her filtre `{ key, type, label, options?, … }` yapısındadır. Modül ayrıca yönetici tablo yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell` bileşenlerini de dışa aktarır (veya tam filtre araç çubuğunu ve ikon barrel dosyasını rota paketinin dışında tutmak için yalnızca `AdminDataTable` bileşenini `@omnitron-dev/prism/components/admin-filters/admin-data-table` üzerinden ve yalnızca `StatusChip` bileşenini `@omnitron-dev/prism/components/admin-filters/status-chip` üzerinden içe aktarabilirsiniz). Satır seçimi onay kutularını ve seçim duyurularını yerelleştirmek için `AdminDataTable` üzerinde `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) geçin. (`<AdminFilters>` dışa aktarımı ve yerleşik "görünüm olarak kaydet" özelliği yoktur.) Denetimler kullanılabilir genişlik içinde alt satıra sarılır. `search` filtresi boş alanı kullanmak için genişler; `select` ve aralık denetimleri taşmadan önce daralır. Araç çubuğu başına bir adet debounce uygulanmış arama alanı kullanın.

Tarih aralıkları `<key>From` ve `<key>To` değerlerini; sayısal aralıklar ise `<key>Min` ve `<key>Max` değerlerini saklar. Bir tarih aralığını güncellemek, diğer filtre değerlerini koruyarak her iki ucu tek bir `onChange` çağrısında yayar. `date-range` girdilerini ve takvim açılır pencerelerini yerelleştirmek için `<FilterToolbar>` üzerinde `dateRangeTranslations` ve `dateRangePickerTranslations` geçin; bir `date-range` girdisindeki filtre bazlı `placeholder`, paylaşılan tarih aralığı placeholder'ını geçersiz kılar. Sayısal sıfır dahil olmak üzere kısmi bir aralık etkin sayılır ve sıfırlanabilir. `onReset`, barındırıcı uygulamanın kendi varsayılanlarını geri yüklemesine olanak tanır.

## Düzen ve yardımcı bileşenler {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="tr" />

Yan panel — sol, sağ, üst, alt:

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

Sol/sağ konumlandırma için `width`, üst/alt konumlandırma için `height`
kullanın (önceden tanımlı bir `size` prop'u yoktur). `variant` prop'u ile
sunulan varyantlar:
- `temporary` (varsayılan) — içeriğin üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği yana iter
- `permanent` — her zaman görünür kalır

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın düzeninde bir içerik sarmalayıcısıdır (tutarlı bölüm `gap`
değeri, isteğe bağlı `fill`). Başlık/breadcrumb üst bilgisini kendisi
**render etmez** — üzerine `<Breadcrumbs>` + bir başlık bileşeni ekleyin
veya bir düzen bileşeni kullanın. Breadcrumb için bağımsız `<Breadcrumbs>`
bileşenini (yukarıda) kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, geçerli sayfa içindeki başlıklar için ise
`DocSectionNav` kullanın. Her sayfaya başka bir sekmede açılabilmesi için
kararlı bir ID ve `href` verin. Geçerli sayfa ID'sini `activeId` olarak
aktarın. Yalnızca konuları gruplayan bir bölüm için `children` sağlayın
ve `href` alanını boş bırakın.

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

#### Etkinleştirmeden önce geçerli sayfayı geri yükleme {#sidebar-position}

Statik bir Lumen düzeninde `DocSidebar`, geçerli sayfa için başlatıcıyı
otomatik olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir.
Kök öğesini kaydırılabilir bir `nav` veya `aside` **içine** yerleştirin.
Sunucu ve istemci tarafında kararlı bir başlık ve ilk öğe ID'si kullanın.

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

Lumen, belge başına bir başlatıcı toplar. Klavye odağına, kenar çubuğu
içindeki parça (fragment) hedeflerine ve okuyucunun manuel kaydırmasına
saygı gösterir. Sunucu hook'u, toplayıcı bir render edici olmadığında veya
devre dışı bırakıldığında boş bir nesne döndürür. Betikler devre dışı
bırakıldığında geçerli bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma odaklıdır — bir `items` dizisi aktarın
(`<Accordion.Item>` alt bileşeni yoktur). Varsayılan olarak tekli açılır;
aynı anda birden fazla panelin açılmasına izin vermek için `multiple`
aktarın:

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

Öğe yapısı: `{ id, title, subtitle?, content, icon?, disabled? }`.
Ayrıca bir `<SimpleAccordion>` kolaylık sarmalayıcısı da dışa aktarılır;
bu bileşen, SSR ve hidrasyon boyunca dıştaki herhangi bir derin bağlantı
`id` değerini korurken `AccordionSummary` üzerinde deterministik
`useId()` tabanlı `id` ve `aria-controls` atar.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü, animasyonlu gradyan kenarlıklı bir `Box` olan
`AnimateBorder` bileşenini ve framer-motion özelliklerini tembel yükleyen
(lazy-load) bir sağlayıcı olan `MotionLazy` bileşenini dışa aktarır
(genel bir `<Animate type="fade-up">` giriş sarmalayıcısı yoktur):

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

<PrismExample example="svg" hydrate="visible" locale="tr" />

Bir SVG'yi satır içi olarak yerleştirir ve CSS maskesi üzerinden renk
uygular (varsayılan olarak `currentColor` kullanır — `sx` üzerinden
bir tema belirteci gibi herhangi bir CSS rengi aktarabilirsiniz):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopya dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayarlar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayarlar çekmecesi (tema modu, düzen, renk ön ayarı).
Uygulamayı `<SettingsProvider>` ile sarmalayın, `<SettingsDrawer>`
bileşenini bir kez bağlayın ve `useSettingsDrawer` hook'u aracılığıyla
açın — `open`/`onClose` prop'larına sahip tek bir `<Settings>` bileşeni
yoktur:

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

Durum, Prism ayar deposu (`@omnitron-dev/prism/state` içinden `useSettingsStore`)
tarafından yönetilir ve `localStorage` içinde kalıcı olarak saklanır.
Çekmece başlığını (kağıt bileşeninin `aria-labelledby` özelliğine bağlıdır),
panel kontrollerini ve tema modu adlarını yerelleştirmek için
`<SettingsDrawer>` üzerinde `labels` (`title`, `reset`, `resetSettings`,
`closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`)
aktarın.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişiklik akışını render eder (tek bir `<Changelog>` bileşeni yoktur —
`<ChangelogEntry>` alt bileşenlerinden oluşan bir `<ChangelogTimeline>`
oluşturun):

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

## Erişilebilirlik — katalog genelinde {#accessibility--across-the-catalog}

Her etkileşimli bileşen şunları sağlar:

- **Odak yönetimi** — modal ve çekmecelerde `useFocusTrap`, kapanışta
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`).
- **Klavye ile gezinme** — menüler, sekmeler, adım göstergeleri,
  komut paleti ve lightbox için tam özellikli destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum
  göstergeleri için `srOnly` stil yardımcısı, `SkipLink` ve
  `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` tercihine saygı duyar.

Düğmeler / giriş alanları / seçim kutuları, MUI v9'un kutudan çıktığı
haliyle WCAG 2.1 AA uyumlu erişilebilirlik temelini miras alır.

## Ref'ler (React 19) {#refs-react-19}

Her prism bileşeni, temelindeki DOM öğesini standart `ref` prop'u
üzerinden sunar. React 19 `ref` değerini doğrudan prop'lar üzerinden
iletir — katman olarak geçilmesi gereken **bir `forwardRef` sarmalayıcısı yoktur**
ve tüketici çağrı noktalarının da `React.forwardRef` kullanması gerekmez.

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

Buyrukçu (imperative) bir tutamaç sunan bileşenler, prop arayüzlerindeki
`ref?: Ref<HandleType>` alanı üzerinden tutamaç tipini ekler — aynı çağrı
noktası ergonomisi sunulur ve tüketici tarafında `useImperativeHandle`
zahmeti gerekmez.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekli bileşenler (`<TextField>`, `<Select>`, `<Autocomplete>`, …)
için prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır. Eski
`InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` biçimleri
geriye dönük uyumluluk için çalışmaya devam eder ancak MUI v9 geliştirme
modunda kullanımdan kaldırma uyarısı verir — her tüketiciye dokundukça
`slotProps={{ input: { … } }}` ve benzeri yapıya geçin.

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

Aynı geçiş Tabs (`TabIndicatorProps` → `slotProps.indicator`),
Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) ve
Autocomplete (`componentsProps` → `slotProps`) için de geçerlidir.

## Bileşen içe aktarımları {#per-component-subpaths}

Aşağıdaki kontroller için bileşen barrel'ını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için ayrılmış giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Diğer dışa aktarımlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` modülünden dışa aktarılır ve burada
ayrı bir başlığı yoktu. Uydurma örnekler yerine gerçek imzalarıyla
listelenmişlerdir — eksik olan yalnızca var olduklarının belirtilmesiydi.

### Listeler ve düzen {#lists-and-layout}

| Bileşen | İmza | Ne işe yarar |
| ------- | ---- | ------------ |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` üzerine kurulu pencereli liste. Satırları bağlandıkları anda ölçer; böylece **değişken yükseklikler çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. Önbelleğe alınmış satır ölçümlerinin kaydırmalar ve ilgisiz üst bileşen render'ları boyunca korunması için `getKey` değerini kararlı tutun ve yeniden sıralamada yeni bir `items` dizisi aktarın. Üst bileşen yükseklikle sınırlandırılmamışsa (ör. bir Dialog içinde) `maxHeight` ayarlayın (otomatik yükseklikli görüntü alanlarının görünür kalması için `'strict'` yerine `contain: 'content'` uygular). `onEndReached`, gerçek kaydırma mesafesini `loadMoreThreshold` değerine göre ölçer ve eşiğe her ulaşıldığında bir kez (ve eklenen kuyruk aralık içinde kaldığında yeniden) tetiklenir |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Doğrudan her alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | styled `div` | İçerik render edicisinin içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şeride sahip [belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Ne işe yarar |
| ------- | ---- | ------------ |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (`content-renderer` içinde) sözdizimi vurgulama ekler; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) vurgulama gramerleri olmadan temizlenmiş Markdown + HTML render eder; ikisi de tembel yüklenen KaTeX için `math` kabul eder |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçicinin veri kümesini yüklemeden bir setten tek bir emoji gösterir (bağımsız alt yol `@omnitron-dev/prism/components/emoji`; Twemoji SVG hata durumu her `native` glif için ayrı tutulur) |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak başarısız olduğunda bir simgeye geri düşen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Ne işe yarar |
| ------- | ---- | ------------ |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içinde gösterilen uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki ilkeye bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcısız snackbar — üstünde `<PrismProvider>` bulunmayan yüzeyler için |
| `CustomPopover` | `{ … }` | `usePopover()` için oluşturulmuş açılır pencere (popover) |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayacına sahip üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Ne işe yarar |
| ------- | ---- | ------------ |
| `ChartLegends` | `{ … }` | Grafiklerden bağımsız kullanılabilen gösterge (legend) satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik biçimli yükleme iskeleti |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`
gezinme API'sini oluşturur ve yukarıda belgelenmiştir. Bunların bir araya
getirildiği parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`,
`NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`,
`NavArrow`, `NavSubheader` — bir projenin dört ön ayarın kapsamadığı
bir gezinme yapısı oluşturabilmesi için dışa aktarılır. Bunlara yalnızca
bu durumda başvurun; erişilebilirlik davranışını ön ayarlar taşır.

### Diğer sayfalar {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` kendi sayfasına
sahiptir: [Haritalar](./maps.md). `Field.*` giriş bileşenleri [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tiplenmiş belge → React yolu ekler (ve Mermaid dışı motorları kaynak blokları olarak tutarken Mermaid'i yüklemeden önce yalnızca salt metin akış şemalarını kabul etmek için `embeddedMedia?: 'inline' | 'text'` parametresini destekleyen bağımsız `ResearchDiagram` bileşenini dışa aktarır). `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık bağlantıları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hatlarını ve tanılamaları döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematiksel ifadeler için `$...$` / `$$...$$`, diyagramlar için bir `mermaid` kod bloğu ve kayıtlı bir widget için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. İç içe `:::tab{label="..."}` içeren `:::note`, `:::warning` ve `:::tabs` direktif sözdizimini kullanır. Özel widget'lar, açık sürüm kontrollü prop doğrulamasına sahip sıradan, ana uygulama tarafından yönetilen React bileşenleridir. Kaynak; JavaScript içe aktaramaz, bileşen kaydedemez veya erişim izni veremez. Kayıt defterleri süreç geneli duruma değil, her belgeye ayrı ayrı aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini de sunar; mevcut genel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar, kaynak tanılamalarıyla birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kendi kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, trust devre dışı bırakılmış halde ve genişletme/boyut sınırlarıyla çalıştırılır. Mermaid kaynağı işleyici yapılandırmasını değiştiremez; işlenen SVG temizlenir ve belge tarafından kontrol edilen CSS'i sayfaya eklemeden düzen stillerini koruyarak yalıtılmış bir SVG görseli olarak görüntülenir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görsel sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınır. Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` içinden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` işlevlerini yeniden kullanabilir. Açık `{#id}` başlık bağlantılarını, ad alanlı parça bağlantılarını ve Docusaurus tarzı çağrı kutularını (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, fazladan iki nokta içeren iç içe çağrı kutuları, eşleşmeyen düz açılışlar, kod/matematik/ham HTML içindeki bozulmamış kod blokları ve tam bir HTML yorumunun veya basit bir eşleşmiş `<div>` etiketinin hemen ardından gelen çağrı kutuları) içeren içerikleri işlerken `sourceProfile="docusaurus"` geçirin. Güvenilmeyen veya özel mesajların işlenmesi için `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown` ve `@omnitron-dev/prism/components/markdown-view` içindeki `MarkdownView`, normal bağlantıları tıklanabilir tutarken görsel açıklamalarını göstermek için `embeddedMedia="text"` özelliğini destekler. Kaynak/AST/blok/kenar sınırları **yürütme süresini değil**, kabul edilen girdiyi sınırlar: Mermaid tarayıcının ana iş parçacığında çalışır. Ana uygulama tarafından yönetilen widget'lar; ana uygulamanın erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymak zorundadır. Bu işleyici doğrulama denetimi veya alana özgü kanıt semantiği değil, yalnızca sunum sağlar. Değişmez sürüm kimliği, özet doğrulaması, yetkilendirme ve yayınlama sorumluluğu ana uygulamaya aittir. Bilinmeyen veya başarısız bloklar, başarılı doğrulama gibi görünmek yerine kaynaklarını korur.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Tiptap/ProseMirror kullanan ve `ResearchDocument` ile aynı Markdown, matematik, diyagram ve widget sözleşmesini paylaşan blok odaklı bir bilimsel düzenleyici.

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

`initialSource` bilinçli olarak yalnızca başlangıç değeridir; her tuş vuruşunda denetlenen bir dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça uzlaştırırken React `key` değerini değiştirin. `onChange`, eşzamanlı ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi gecikmeli bir güncellemeyi beklemez. Dahili ProseMirror JSON'unu değil, döndürülen Markdown'ı kalıcı olarak saklayın. Sürümler, yetkilendirme, kaydetme istekleri, çakışmalar ve iş birliği ana uygulamanın sorumluluğundadır.

| Prop | Amaç |
| ---- | ---- |
| `initialSource` | Başlangıç Markdown metni. Değişmeyen bloklar için özgün kaynak korunur. |
| `onChange` | İşlem anlık görüntüsü; tüm uygulamanın yeniden işlenmesini önlemek için en son anlık görüntüyü bir ref içinde tutun. |
| `ref` | `getSnapshot()` ve `focus()`. |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluğu sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık, kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Ana uygulama tarafından sağlanan ek `{ id, label, source, keywords? }` blok tarifleri. |
| `blockControls` | Tek bir bağlamsal blok kenar boşluğu gösterir (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Tema uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı widget'lar ve desteklenmeyen sözdizimi; bilimsel bir önizleme ve kaynak iletişim kutusuyla birlikte atomik bloklar olarak kaynağını korur. Bağlamsal kenar boşluğu, üzerine gelinen veya seçilen blokta ekleme ve blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı kısayolu, işaretçi olmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, bayat kimlikleri reddeder ve taşınan bir paragrafın içindeki imleci korur. Her ayrık blok işlemi, bitişik yazma işlemlerinden ayrı, bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar boşluğu bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri ve bütçeyi aşan işlemler sessizce düzleştirilmez veya kırpılmaz, reddedilir; bir ProseMirror filtresi belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası yükseltir ve kullanıcının girdisini bozmadan iletişim kutusunu açık tutar.

Dokunulmayan bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen desteklenen bloklar Markdown kaçış kurallarıyla serileştirilir. Bu, her düzenlemeden sonra bire bir bayt korunacağının bir garantisi **değildir**: HTML pano aktarımı sıradan Markdown'ı kurallı biçime dönüştürebilir. Formül atomları, opak bilimsel kaynak ve desteklenen biçimlendirme korunur. Başvuru tarzı bağlantılar, hizalanmış tablolar ve bilinmeyen yapılar, yıkıcı biçimde yaklaştırılmak yerine kaynak blokları olarak kalır. Oturum blok kimlikleri, kararlı yayın veya alıntı kimlikleri değildir; değişmez sürüm kimliğini ve kaynak konumlandırıcılarını uygulamanın modelinde tutun.

Bilimsel önizlemeler görünüm alanına yaklaşıldığında etkinleştirilir. React her işlem için üst belgeyi yeniden işlemez; değişmeyen blok serileştirmesi, değişmez ProseMirror düğümüne göre önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belgeyle orantılı maliyetlere sahiptir ve React düğüm görünümlerinin bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı ölçün; sabit zamanlı düzenleme veya keyfi belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tiplenmiş bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli, React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki; sıralı, adlandırılmış girdi ve çıktı görünümlerine sahip birinci sınıf bir düğümdür; ilgisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi onaylamaz. İlişkinin atıf, hipotez, türetim veya başka bir ilişkiyi temsil edip etmediğini ana uygulama belirler. Farklı rollerdeki tekrarlanan katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan başvuruları reddeder. Varlık ve ilişki kimlikleri bağımsız ad alanlarına sahiptir.

| Prop | Amaç |
| ---- | ---- |
| `data` | Varlıkları ve ilişkileri içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılamalar. |
| `onSelect` | Temizleme dahil varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için ana uygulama tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrası görsel koordinatlar; anlamsal bir graf mutasyonu değildir. |
| `renderDetails` | Seçili nesne için ana uygulama denetçisi. |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki tuval alanı cinsinden minimum boşluk; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimleri cinsinden satır kaydırma öncesi maksimum etiket genişliği; varsayılan 240. |
| `className`, `sx` | Biçimlendirme ve tema entegrasyonu. |

Aranabilir dizin ve harita seçimi paylaşır. Genişletme denetimi, seçimi ve düzeni korurken erişilebilir adını görünür graf başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt iletişim kutuyu kapatır ve klavye odağını genişletme düğmesine geri döndürür (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve bir liste görünümü, uzamsal gezinmeye alternatifler sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü atlanan ilişkileri açıkça raporlar. Büyük bir graf, kullanıcının bir komşuluk seçtiği bir dizinle başlar; o görünümde eksik olan bir kenar, var olmayan bir ilişki anlamına gelmez. Yalnızca yetkili verileri geçirin: bu sunum bütçesi bir erişim denetimi, depolama sınırı veya sunucu tarafı sayfalama yerine geçen bir mekanizma değildir. Varsayılan ızgara nedensel bir sıralama değil, deterministik bir başlangıç düzenidir. Koordinat sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçülen yerleşim katmanını paylaşır. Tekrarlanan katılımcılar dahil her sıralı görünüm, tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri alt satıra kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzağa yerleştirir. Kaydırılan etiketlerin kendi yol orta noktalarına giden noktalı bir kılavuz çizgisi bulunur. Yerleşim, ölçülen geometri için deterministiktir; küresel olarak en küçük bir düzen iddia etmez veya konum aracılığıyla anlamsal öncelik kodlamaz.

Bileşen; yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde yerleşimi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdırma denetimi, düğüm sınırlarının dışındaki etiketleri de içerir; sonraki düzenlemeler kullanıcının görünüm alanını korur. Görünüm alanı ayıklamasının rolleri sessizce atamaması veya yerleşimlerini değiştirmemesi için kabul edilen tüm kenarlar bağlı kalır. `visibleBudget`, kabul edilen geliş projeksiyonunu hâlâ sınırlar. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgi seçin; aranabilir dizin klavye alternatifi olarak kalır. Odağı koruyarak iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içinden `useKnowledgeNavigation` kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel editör, ikinci bir uyumsuz belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sunar; Lexical başka bir editör durumu ve eklenti sistemi sağlar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri otomatik olarak daha hızlı değildir. Seçilen yaklaşım, Prism'in barındırıcıya ait MUI tasarımını, Markdown korumayı ve bilimsel işlemeyi tek bir sözleşme altında tutar. İşlem abonelikleri ve yalıtılmış React işlemesi, Tiptap'in [performans rehberi](https://tiptap.dev/docs/guides/performance) doğrultusunda şekillendirilmiştir.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. Kararlı düğüm bileşenleri, belleğe alınmış (memoized) projeksiyonlar ve sınırlandırılmış görünümler için [performans rehberinden](https://reactflow.dev/learn/advanced-use/performance) yararlanılır. Gerçek ölçek ölçüldükten sonra toplu genel görünümler için Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri barındırıcı düzeyinde olası seçenekler olarak kalır. Mevcut bileşen, sınırsız bir milyon düğümlü bir tuval veya anlamsal bir çıkarım motoru değildir. Her iki bileşen de uygulama tarafından yönetilen etiketleri, verileri, politikaları ve eklenti kayıt defterlerini destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma editörü, açık Tiptap/ProseMirror çekirdeği üzerinde bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya bir kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık barındırıcı protokolleri gerektirir ve blok denetimleri tarafından ima edilmez. Tarayıcı kabul paketi gerçek sürüklemeyi, klavye hareketini, dar koyu düzenleri, erişilebilirliği ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği, beforeinput-to-animation-frame zamanlamalarını kaydeder; bunlar yerel tanılama ölçümleridir, saha INP değeri veya en hızlı editör iddiası değildir.

### Dışa aktarılan ek bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri kümesi; rota kapsamlı tutmak için alt yolu üzerinden içe aktarın) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Seçici arama kataloğu olmadan tekil emoji glifi işleyicisi |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama dilbilgileri olmadan temizlenmiş Markdown + HTML işleyicisi (gecikmeli KaTeX için `math` destekler) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | En-boy oranlı görseller ve erişilebilir avatar/afiş eylem düğmeleri (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya editör paketleri olmadan yalıtılmış dosya yükleme form alanları |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` için `sm` altında yeniden kullanılabilir mobil alt sayfa stilleri |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Simgeleri/silme denetimlerini küçültmeden boşluksuz uzun etiketleri sarmak için isteğe bağlı chip stil yardımcısı |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` metin akış şeması izin listesine sahip tek başına Mermaid diyagram bloğu |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre denetimleri etrafında öncelik sırasına göre çakışmayan harita etiketi yerleşimi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Editör bağımlılıkları olmadan salt okunur yapılandırılmış TipTap görünümü |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Ayırt edici SVG şekillerine sahip erişilebilir ortak aralıklı sayısal karşılaştırma tablosu |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak korumalı, erişilebilir opak imleçli sayfalandırma çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Sunucudan bağımsız kesin ondalık ve coin miktarı biçimlendirme yardımcıları (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React veya MUI olmadan sunucudan bağımsız güncelleme izleyicisi fabrikası |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve fare üzerine gelmeye duyarlı kaydırma oklarıyla CSS scroll-snap destekli yatay öğe rayı |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ipucuyla `later` → `soon` → `urgent` → `overdue` durumları arasında geçiş yapan yerel ayara duyarlı geri sayım durum chip'i |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Düzeni koruyan yükleme durumuna sahip daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Denetimli/denetimsiz akordeon durumu yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Zorunlu sınır tetikleyicisi ve yığın çerçevesi ayrıştırma yardımcıları |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown spoiler eklentisi ve HTML↔Markdown dönüştürme yardımcıları |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Özelleştirilebilir TipTap araç çubuğu ilkelleri ve uzantıları |

## İsteğe bağlı bileşen içe aktarımları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları aracılığıyla içe aktarır. Her giriş yayımlanan derlemede hem JavaScript hem de tür bildirimlerine sahiptir; böylece uygulamalar harita veya zengin metin editörlerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ayrıca `content-renderer`, `knowledge-graph`, `map`, `research` ve `research-editor` için özel `*/styles.css` stil sayfası alt yolları).

`PrismProvider` ve temel hook'ları için `@omnitron-dev/prism/core` (veya `stylis-plugin-rtl` içermeyen sabit LTR uygulamalar için `@omnitron-dev/prism/core/ltr`), hafif MUI v9 ilkelleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, düzen bileşimi için `@omnitron-dev/prism/layouts`, depolar için `@omnitron-dev/prism/state`, RPC ve kimlik doğrulama korumaları için `@omnitron-dev/prism/netron` ve istemci arayüzü bağımlılıklarından kaçınırken sunucudan bağımsız `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` kullanın. Kök varil (barrel) dosyası uyumlu olmaya devam eder, ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı bir denetim sağlar.

## Ayrıca bkz. {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulan tam sayfa birleşimleri
- [Düzenler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema güdümlü formlar
- [Hook kataloğu](./hooks-catalog.md) — 55 React hook'unun tamamı
- [Tema](./theme.md) — renkler, tipografi, koyu mod
