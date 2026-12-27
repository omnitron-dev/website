---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism içindeki widget'lar için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Source code** bölümünü açın.
Başvuru dokümanı, JavaScript devre dışı bırakıldığında da kullanılabilir kalır.

| Görev | Git |
| --- | --- |
| Bir hatayı açıklamak veya ilerlemeyi göstermek | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunmak | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunmak | [Veri görüntüleme](#data-display) |
| Ekranlar arasında geçiş yapmak | [Gezinme](#navigation) |
| Girdi toplamak | [Formlar](#input--form) |
| Bir sayfayı düzenlemek | [Yerleşim yardımcıları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Bir belge çalışma alanı oluşturmak | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [bloklar](./blocks.md) bölümünü kullanın.
Bir bileşeni entegre etmeden önce [içe aktarma yollarını](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog) kontrol edin.

## Durum ve geri bildirim {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Bu örnek geçerli bir durumda başlar. `FormAlert` bileşenini incelemek için **Show validation error** seçeneğini seçin; mesaj bu örneğe aittir.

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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Simgeyi ve rengi belirler |
| `title` | `ReactNode` | — | Kalın başlangıç satırı |
| `onClose` | `() => void` | — | Kapatma düğmesini oluşturur |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilir) | Özel simge (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini gösterir |

**`<FormAlert>`**, **satır içi** form hataları için standart yüzeydir — toast/snackbar geçici arka plan olayları için ayrılmıştır. Varsayılan olarak `severity="error"` değerini alır; mesajı **children** olarak iletin (`error` prop'u yoktur). `react-hook-form` ile eşleştirin:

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

Yeni bir derleme geldiğinde düzenleyiciyi bağlı (mounted) tutun. Uygulama başına bir izleyici oluşturun ve bildirimini yönlendiricinin (router) üstünde işleyin. Okuyucu (reader) uygulamanıza aittir. Bu örnekte sunucu `/build.json` adresinde `{ "version": "…" }` yayınlar ve HTML eşleşen bir `<meta name="build">` etiketi içerir.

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

Yukarıdaki okuyucu yalnızca derleme kimliklerini karşılaştırır. Bakım için, bekletmeyi (hold) açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç noktası kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her durumun nasıl görüntüleneceğine karar verin.

| Anlık Görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsü de budur. |
| `scheduled` | Engelleyici olmayan bir duyuru | Epoch milisaniyesi cinsinden isteğe bağlı `checkAt` başka bir okuma ister. Bu zamana ulaşılması bekletmeyi başlatamaz. |
| `holding` | Zorunlu `title` alanına sahip bir modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinin ardından `updates.hold(data)` çağrısı. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` sunun. |
| `available` / `load-error` | Sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya Vite ön yükleme hatası. Tek başına bir kaynak hatası güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi kendi bileşeniyle birlikte başlatır ve serbest bırakır.
Varsayılan aralıklar normalde 60 saniye, engellendiğinde ise 5 saniyedir.
Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya çevrimdışı sekmeler yoklamayı durdurur ve
geri dönüldüğünde tekrar kontrol eder. Başarısız bir okuma tek başına bekletmeyi kaldıramaz. Formu
modalın arkasında bağlı (mounted) tutun. Escape tuşu ve arka plan tıklamaları modalı kapatamaz.
İzleyici hiçbir zaman sekmeyi yeniden yüklemez veya bir kullanıcı işlemini yeniden denemez.
[Console'un başarısız bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` ayrıca Console ve iş birlikçi
araştırma çalışma alanları tarafından kullanılan, klavye erişilebilirliğine sahip bir bildirim iletişim kutusu olan `<NotificationCenter>` bileşenini dışa aktarır. İletişim kutusunun açılması öğeleri hiçbir zaman otomatik olarak okundu olarak işaretlemez;
ana uygulama (host) yetkilendirilmiş, sayfalandırılmış `items: NotificationCenterItem[]`,
`unreadCount`, `unreadOnly` filtre durumunu, `onOpenItem`, `onMarkRead` ve
isteğe bağlı `onMarkAllRead` geri çağırmalarını sağlar.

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

Geçici genel bildirimler. `<PrismProvider>` tarafından bir kez bağlanır;
her yerden tetiklenebilir:

```tsx
import { useSnackbar } from '@omnitron-dev/prism';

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
```

| Prop | Tür | Varsayılan |
| ---- | ---- | ------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` ayrıca `success` / `error` / `warning` /
`info` / `close` kısayollarını da sunar. Maksimum yığın sayısı
sağlayıcı düzeyinde (`maxSnackbars`) yapılandırılır.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` kontrollü bir bileşendir — `open` /
`onClose` / `onConfirm` prop'larını iletin (`useConfirmDialog` hook'u yoktur):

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

`onConfirm` asenkron olabilir — çözümlenirken bir yükleme göstergesi göstermek için
`loading` iletin. Ayrıca bir `<DeleteDialog>` ön ayarı da dışa aktarılır.

Kanıtları kaydırırken başlığın ve karar düğmelerinin görünür kalması gereken
uzun operasyonel incelemeler için `@omnitron-dev/prism/components/confirm-dialog`
ayrıca `<ReviewDialog>` bileşenini dışa aktarır:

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

Bir inceleme güvenli bir şekilde kapatılamadığında `onClose` prop'unu atlayın; odak,
kapanış sonrasında `useOverlayFocusReturn` aracılığıyla tetikleyiciye geri döner.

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

Prism tema entegrasyonuna sahip standart MUI ipucu (tooltip) bileşeni. Tek bir
alt öğeyi (fragment değil) sarmalayın.

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı yükleme çubuğu — tipik kullanımı Suspense fallback'idir:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden işlemek için `portal` iletin veya
`slots.progress` / `slotProps.progress` aracılığıyla ilerleme göstergesini geçersiz kılın.
`SplashScreen` (markalı tam ekran) ve `Spinner` (satır içi) bileşenleri de
dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veri yüklenirken animasyonlu yer tutucu.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>`, MUI'nin Skeleton bileşenini (`variant`: `text` /
`circular` / `rectangular`) sarmalar. Bileşik yer tutucular için özel
`<CardSkeleton>` ve `<TableSkeleton>` dışa aktarımlarını kullanın.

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

`illustration` ve `icon` prop'larının her ikisi de `ReactNode` alır (yerleşik
adlandırılmış illüstrasyonlar yoktur). `icon`, dairesel renkli bir
sarmalayıcı içinde işlenir; `illustration` olduğu gibi işlenir.
`SearchEmptyContent` ve `LoadingEmptyContent` hazır
varyantlardır.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="tr" />

`fallback`, tek bir `FallbackProps` nesnesi alır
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

Senkron işleme hatalarını yakalar. Asenkron / olay işleyici
hatalarını yakalamaz — bunlar genel pencere hata işleyicilerinden geçer.
Yerleşik hata ekranını (geliştirici modu yığın ayrıntılarıyla birlikte)
kullanmak için `fallback` prop'unu atlayın.

Outlet çevresine bir rota sınırı yerleştirin ve kalıcı düzenleyicileri
bunun dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa, sınır
fallback'i bir kez gösterir. Anahtarlardaki sonraki bir değişiklik, halihazırda
görünür olan fallback'i sıfırlar. Bu, aynı güncelleme sırasında başarısız rotanın
yeniden denenmesini önler.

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

Doğrusal ve dairesel varyantlar; belirli ve belirsiz
modlar. (Tek bir `<Progress>` dışa aktarımı yoktur — ilgili
bileşeni seçin.)

`CountdownRing` bir süre için değil, bir **bitiş zamanına** (`Date` veya ISO
dizesi) göre geri sayar: yeniden bağlamada (remount) ve
arka plana alınan sekmede hayatta kalır; süre tabanlı bir zamanlayıcı her iki durumda da hatalı sonuç verir.
`totalMs` yalnızca dolu kesir için paydadır — atlanırsa
halka dolu olarak başlar. `warningThresholdMs` altında `warningColor` rengine,
bitiş zamanı geçildiğinde ise `expiredColor` rengine geçer.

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

`StatCard`, `label` ve `value` (ikisi de zorunludur) ile birlikte
`change` (yön göstergesiyle oluşturulan bir yüzde değeri), `icon`,
`color`, `subtitle` ve `loading` prop'larını alır.
`Omit<CardProps, 'children'>` arayüzünü genişletir; dolayısıyla `title`
geçerli bir prop'tur — `Card` bileşeninden miras alınır — ancak bu prop
istatistik değerini değil *kart üst bilgisini* ifade eder. `title` ve
`total` verilen bir kart, altında boş bir istatistik alanı olan bir üst
bilgi oluşturur; bu nedenle yanlış prop çifti ilk bakışta bozuk görünmez.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel vurgu |
| `title` | `ReactNode` | — | Kart üst bilgi başlığı |
| `subheader` | `ReactNode` | — | Kart üst bilgi alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst bilgi alanı |
| `actions` | `ReactNode` | — | Alt bilgi eylemler satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu kaldır |

Card, MUI'nin `Card` bileşenini genişletir; bu nedenle MUI prop'ları (`onClick`, `elevation`,
`sx`, …) doğrudan aktarılır. `CardSection` ve `StatCard` da dışa
aktarılır. Kartlar genellikle bir `<Grid>` içinde düzenlenir — `<Card>`
tek başına yerleşim yönetmez.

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
| ---- | --- | ---------- | ------ |
| `src` | `string` | — | Görsel URL'si; yoksa baş harflere düşer |
| `name` | `string` | — | Baş harfler + `alt` metni için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayaç) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Geri dönüş davranışı **belirlenimcidir** — aynı ad her zaman
aynı renk ve baş harfleri üretir, böylece kullanıcılar fotoğrafları
olmasa bile görsel olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"` kullanın).
Sayı göstergesi için `<CountBadge>` yardımcısı (`count` /
`max` ile) daha ergonomiktir; `<StatusDot>` ise bağımsız bir
durum noktası oluşturur:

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

`max`, görüntülenen değeri `+` sonekiyle (`99+`) sınırlar;
`variant="dot"` ise sayı olmadan yalnızca renkli bir nokta gösterir.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="tr" />

Düşük seviyeli tablo bileşenidir. Çoğu uygulama tablosu için filtreleme, sıralama,
sayfalama ve satır eylemleri ekleyen
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya
`<AdminDataTable>` (`components/admin-filters` altından yeniden dışa aktarılır)
bileşenlerini tercih edin.

`<Table>` yapılandırma tabanlıdır — `columns` + `data` geçin (MUI tarzı
`<TableRow>` / `<TableCell>` bileşiminden oluşmaz):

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

Prism 0.4.13 sürümünden itibaren, her kaydı tanımlayan sütunda `rowHeader: true` ayarlayın. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece ekran okuyucu başka bir sütundaki ölçümü okurken kaydı da tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated` ve `loading` prop'larını
destekler (bkz. `TableProps`). Hem `Table` hem de `AdminDataTable`,
yerelleştirilebilir bir `scrollLabel` ile sınırlandırılmış, klavyeyle odaklanabilen bir
`TableViewport` kullanır. Sayfalama, kaydırma bölgesinin dışında kalır ve
kapsayıcı genişliğine uyum sağlar; `maxHeight` ise satırları sınırlar. Yapışkan
üst bilgi hücreleri opak bir tema yüzeyi kullanır. `onRowClick` tanımlı
satırlar, satırın kendisi odaklandığında Enter ve Boşluk tuşlarını kabul eder;
iç içe geçmiş kontrollerden gelen klavye olayları özgün davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu kullanın.
`AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için `ColumnDef.minWidth`
kabul eder. Bileştirilmiş bir MUI tablosu için aynı viewport bileşenini
doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. `TableViewport` yalnızca kaydırma bölgesini sağlar; satır verisi, sıralama veya ikinci bir sayfalama uygulaması sunmaz.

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

`useChart`, geçersiz kıldığınız ayarları Prism temalı varsayılanlarla
(renkler, kılavuz çizgileri, ipuçları, yazı tipleri) birleştirir. Ham
ApexCharts seçeneklerini doğrudan iletmek yerine her zaman bu kancayı
kullanın — tema tutarlılığını korur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana
bileşen barrel dosyasının dışında tutar. Çizim kütüphanesi tembel olarak
yüklenir. Sayısal yükseklik değerleri yükleme sırasında grafik alanını ayırır;
sarmalayıcı flex/grid çalışma alanları içinde küçülebilir. İpuçları ve
göstergeler, özel CSS değişkeni önekleri dahil olmak üzere etkin
temayı miras alır. `prefers-reduced-motion`, çağıran taraf animasyonları
etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman
etiketleri kullanın. `{ x, y: null }` eksik örnekleri temsil eder; yerine sıfır
koymayın veya uzun boşlukları birleştirmeyin. Erişilebilir bir ad (`role="img"`,
`aria-label`) ve kesin değerler önemli olduğunda tablo biçiminde bir alternatif
sağlayın. Seçim kontrolleri, görselin dışında yer alan sıradan, klavyeyle
kullanılabilir düğmeler olmalıdır. `ChartLegends` uzun etiketleri alt satıra kaydırır.

Desteklenen `type` değerleri: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (`column` türü yoktur — `bar` kullanın.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="tr" />

Slaytlar (`slides` dizi prop'u olarak değil) **children** olarak geçirilir:

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tür | Varsayılan |
| ---- | --- | ---------- |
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

Açık olma ve indeks durumunu `useLightbox` ile yönetin, ardından
`getLightboxProps()` sonucunu `<Lightbox>` bileşenine yayın — bu bileşen bir `slides`
dizisi alır. `controller` prop'u yoktur:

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

Klavye gezinmesi (ok tuşları, Esc), yakınlaştırma kontrolleri, küçük resimler,
sayaç ve isteğe bağlı indirme/paylaşma düğmeleri sunar.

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

Ekledikleri: `ratio` ile en-boy oranı kapsayıcısı (düzen kayması olmadan),
hata durumunda geri dönüş (`fallbackSrc` URL'si veya bir `fallback` ReactNode),
varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılabilir) ve
isteğe bağlı yükleme `placeholder` alanı. (Prop adı `ratio` şeklindedir —
`aspectRatio` değildir.)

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

Her etiket `{ id, name, slug, postCount, … }` biçimindedir; bulut,
etiketleri `postCount` değeriyle orantılı olarak boyutlandırır. `variant="list"` bunun yerine
sıralı bir liste oluşturur. `onTagClick`, tam etiket nesnesini alır.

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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinme yolu öğeleri |
| `heading` | `string` | — | Gezinme yolunun üstündeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tutar |
| `backHref` | `string` | — | Başlığın önünde geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem alanı |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

Breadcrumb bağlantılarını istemci tarafında tutmak için `linkComponent` (ör. react-router'ın `Link` bileşeni) geçirin. Üst düzey öğelere gerçek hedefler verin ve geçerli sayfayı `href` olmadan bırakın. Geçerli sayfa `aria-current="page"` ile duyurulur. Bu site, hidrasyon öncesinde etkin temada her iki düzeyin de okunabilir kalmasını sağlayan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile eşleşir:

`<Menu>` yapılandırma odaklıdır — `items` (bir `MenuItemDef[]`) geçirin ve açık/çapa (open/anchor) durumunu `useMenu` hook'u ile yönetin. `<MenuItem>` / `<MenuDivider>` alt bileşenleri yoktur:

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
Sağ tıklama menüleri için bir `<ContextMenu>` varyantı da dışa aktarılır.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="tr" />

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü. Yapılandırma odaklıdır — bir `data` dizisi geçirin (`<MegaMenuColumn>` alt bileşeni yoktur). `MegaMenu` (otomatik) veya açıkça `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` varyantlarını kullanın:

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

Gezinme merkezleri için kompakt kartlar. `<NavCard>`, `to` + `linkComponent` aracılığıyla gezinir (`href` değil); `icon` bir `ReactNode`'dur.
`<NavCardGrid>`, sabit bir `columns` sayısı yerine `minTileWidth` değerine göre otomatik olarak satır kaydırır:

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

Kenar çubuğu gezinme oluşturucusu. `<DashboardLayout>` bunu dahili olarak kullanır; tek başına da kullanabilirsiniz:

Bir `data` prop'u ile yönlendirilir — her biri isteğe bağlı bir `subheader` ve bir `items` dizisi içeren bölümler dizisi (etkin durum yönlendiriciden otomatik olarak türetilir):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` açık yerleşim varyantlarıdır.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfanın üst kısmındaki yükleme çubuğu — rota geçişleri sırasında gösterilir. Yönlendiriciden geçerli `pathname` (ve isteğe bağlı olarak `search`) değerini iletin; bunlar değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100ms), hızlı geçişlerde anlık parlamaları önler.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="tr" />

`<Stepper>` yapılandırma odaklıdır — bir `steps` dizisi geçirin (ayrı bir `<Step>` bileşeni yoktur):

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

Varsayılan olarak yataydır; yan adım göstergesi için `orientation="vertical"` geçirin. `StepperActions` + `useStepper`, ileri/geri/sıfırla bağlantılarını kapsar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. Ya `{ value, label, content }` biçiminde bir `tabs` dizisi geçirin ya da `<TabPanel>` alt bileşenlerini bir araya getirin — `<Tabs>`, sekme şeridini her panelin `value` / `label` değerinden oluşturur ve etkin olanı işler. `onChange` doğrudan yeni değeri alır.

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

Bileşen dışında ihtiyaç duyduğunuzda `useTabs` hook'u etkin değer durumunu sizin için yönetir.

Kontrolsüz sekmeler etkin bir öğeyi seçer. Tüm öğeler devre dışıysa etkin bir panel olmaz. Salt okunur bir önizleme veya hidrasyon bekleyen bir görünüm için seçimi kontrollü `value` ve `onChange` durumunda tutun. `disabled` girişi engellerken seçili içerik okunabilir kalır; sekmeleri etkinleştirmek bu seçimi korur.

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve `onClose(value)` sağlayın. Kapatma simgesi o sekmenin bir parçasıdır ve sekme odaktayken **Delete** tuşu kapatma isteği gönderir. Kapatmaya tıklamak etkin olmayan bir sekmeyi seçmez. `closeDisabled`, seçimi kullanılabilir bırakırken kapatmayı askıya alır; `closeLabel` yerelleştirilmiş bir erişilebilir ad sağlar. Aynı seçenekler `TabPanel` alt bileşenlerinde de çalışır. Kapatma bir istektir: onaylama ve kaldırma işlemlerinin yanı sıra kontrollü modda seçimi de çağıran taraf yönetir. Kaldırıldıktan sonra odak bir sonraki kullanılabilir sekmeye veya son sekme kapatıldığında bir önceki sekmeye geçer. Tüm sekmeler kaldırıldığında, çağıran taraf odağı oluşturma denetimine veya başka bir mantıksal sonraki eyleme taşımalıdır. Varsayılan sekmeler kapatılamaz olarak kalır.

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

İçeriği `<ScrollSpyProvider>` içine sarın, izlenen her bölgeyi `<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinme menünüzü yönlendirmek için görünümdeki bölümü `useScrollSpy()` hook'undan (`activeId`) okuyun. Hepsi bir arada bir `<ScrollSpy items={…}>` gezinme bileşeni yoktur:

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

Hangi bölümün görünümde olduğunu `activeId` aracılığıyla izler. Belge sayfaları tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi tekrar en üste kaydırır — yönlendiriciden geçerli `pathname` değerini geçirin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinme sırasında kaydırma konumunu sıfırlar — yüzen bir "başa dön" düğmesi değildir. Bunun için `useBackToTop` hook'una bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas işaretçilerde (fine pointer) kaydırma tutamacı boştayken saydamdır ve kapsayıcı üzerine gelindiğinde veya içeride klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının (scrollport) boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler (forced-colors) modu yerel denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true`'dur; kalıcı bir tutamaç için `autoHide={false}` ayarlayın. `hideScrollbar`, kaydırmayı korurken çubuğu yine de açıkça gizler. Paylaşılan CSS temel stili, iç içe taşma (overflow) bölgelerine aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre girdilerden oluşan bir **ad alanıdır** —
tek bir polimorfik `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` vb. bileşenleri kullanırsınız. Her alan, `name` üzerinden
kendisini çevreleyen react-hook-form `FormProvider`'ından veri okur:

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

Kullanılabilir üyeler arasında `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` ve daha fazlası yer alır.

Her metin alanı MUI'ın `TextField` prop'larını genişletir ve şunları ekler:

| Prop | Tür | Notlar |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form alanına eşlenir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazında react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` bileşeninden devralınır |

Formu [`<SchemaProvider>`](./forms.md) ile sardığınızda, Zod
şema mesajları alanlara aktarılır (i18n uyumlu); `rules` ise
alan bazında bunu geçersiz kılar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori etiketi (HTML form `<label>` öğesi değildir). Durum
hapları için `color` + `variant` kullanın; `StatusLabel` ve
`BooleanLabel` hazır ayarlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Yalıtılmış giriş noktası `@omnitron-dev/prism/components/label` şeklindedir. Varyantlar
`soft` (varsayılan), `filled`, `outlined` ve `inverted` olarak sunulur. Renkli yumuşak etiketler,
yalnızca kağıt rengi yerine temanın kağıt yüzeyi üzerine birleştirilmiş yarı saydam
dolgularına göre kontrastı ölçer. Gerektiğinde Prism'in genişletilmiş ton ölçeğini
kullanarak küçük metinler için en az 4.5:1 kontrast sağlayan bir ton seçerler. Bu durum,
ters çevrilmiş karanlık mod ton rollerine sahip hazır ayarları da kapsar. Ters çevrilmiş
etiketler karşılaştırma için kendi beyaz yüzeylerini kullanır.

Renkler temanın CSS değişkenlerine ve özel öneke bağlı kalır. Uygun bir tona sahip
olmayan düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen marka renkleri,
anlamsal metne geri döner. `sx` sunumu geçersiz kılabilir; yüzey veya metin rengini
değiştirirken ortaya çıkan kontrastı kontrol edin. Rengin yanında yazılı bir durum
tutun ve ölçeklenmiş görselleştirmelerin içinde okunabilir metin boyutları kullanın.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="tr" />

Temizleme düğmesine sahip gecikmeli (debounced) arama girdisi:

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

`debounce > 0` olduğunda `onChange`, kullanıcı yazmayı bıraktıktan belirtilen
milisaniye sonra tetiklenir (ham dizeyi alır) — her çağrı noktasında
`useDebouncedValue` bağlama zahmetinden kurtarır. Yerleşik bir temizleme düğmesi
bulunur. `aria-label` girdiyi yer tutucusundan (placeholder) bağımsız olarak adlandırır;
`clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönlendirilen
bir iletişim kutusudur — hook'un dönüş değerini üzerine yayın
(tarihler Day.js değerleridir):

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

`variant`, `'input'` (varsayılan) veya `'calendar'` değerini alır; iletişim
kutusunu yerelleştirmek için `translations` geçin. Ayrıca bir `<DateRangeInput>`
(iki alanlı satır içi form) da dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" girdileri için (TTL'ler, zaman aşımları). Değer
**saniye cinsinden** bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange`, `number | null` (saniye) alır. Birim dizelerini
yerelleştirmek için `labels` geçin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklar ve arama içeren ISO 3166 ülke açılır listesi.
**Varlık içermez (asset-free)** — tüketici `options` listesini (ve
isteğe bağlı olarak bir `getFlagSrc` çözümleyicisini) sağlar; Prism hiçbir
ülke verisi paketlemez:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Değer / değişiklik, küçük harfli ISO 3166-1 alpha-2 kodudur.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyici ve salt okunur işleyici.
`toolbar` prop'u salt bir dizi değil, bir **hazır ayar** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) veya açık bir
`{ items: [...] }` yapılandırması alır:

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

Değişiklikler düzenleyici işlemi (transaction) sırasında eşzamanlı olarak iletilir; yetkili taslağı değil, konaktaki maliyetli kalıcılık işlemlerini veya önizlemeleri geciktirin (debounce).

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme
arasında taşınabilir, tam metin araması için indekslenebilir ve ham HTML'den daha güvenlidir.
(İşleyici dışa aktarımı `TipTapRenderer` şeklindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriğini görüntülemek için özel giriş noktasını kullanın. İçerik sözdizimi vurgulanmış kod içeriyorsa stil sayfasını uygulama girişinde bir kez içe aktarın. İşleyici, aldığı içeriğe göre biçimi seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları
istemci tarafında tutmak için yönlendirici uyumlu bir `Link` geçin).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık durumunu `triggerKey` (varsayılan
`'k'` + platform meta tuşu) aracılığıyla kendi yönetir — yalnızca
`actions` geçmeniz yeterlidir:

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

Her eylem `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }` şeklindedir. Başlık + anahtar kelimelere göre bulanık
eşleştirme (fuzzy-match) yapar; ok tuşları + Enter ile gezinilir; Esc kapatır.
Kontrollü mod için `open` / `onOpenChange` geçin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetici tablolarının üzerindeki filtre araç çubuğu — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filtre
türlerini destekler. Durum merkezileştirilmiştir: `filters` (bir
`FilterConfig[]`) bildirin, tek bir `values` nesnesi tutun ve tek bir
`onChange` üzerinden güncelleyin:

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

Her filtre `{ key, type, label, options?, … }` şeklindedir. Modül
ayrıca yönetici tablo yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell`
bileşenlerini dışa aktarır. (`<AdminFilters>` dışa aktarımı ve yerleşik bir
görünüm olarak kaydetme özelliği yoktur.) Kontroller kullanılabilir genişlik içinde alt satıra kayar. Bir `search`
filtresi boş alanı kullanmak için büyür; seçim ve aralık kontrolleri taşmadan
önce küçülür. Araç çubuğu başına bir adet gecikmeli arama alanı kullanın.

Tarih aralıkları `<key>From` ve `<key>To` değerlerini saklar; sayısal aralıklar `<key>Min` ve
`<key>Max` değerlerini saklar. Bir tarih aralığını güncellemek her iki ucu tek bir `onChange` içinde yayar ve
diğer filtre değerlerini korur. Sayısal sıfır dahil olmak üzere kısmi bir aralık etkin sayılır
ve sıfırlanabilir. `onReset`, konağın kendi varsayılanlarını geri yüklemesine olanak tanır.

## Düzen ve yardımcı araçlar {#layout--utility}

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

Sol/sağ sabitlemeler için `width`, üst/alt için `height` kullanın
(hazır bir `size` prop'u yoktur). `variant` prop'u üzerinden varyantlar:
- `temporary` (varsayılan) — üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünür

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın içerik sarmalayıcısı (tutarlı bölüm `gap` boşluğu,
isteğe bağlı `fill`). Bir başlık/içerik haritası (breadcrumb) üst bilgisi
**işlemez** — üzerine `<Breadcrumbs>` + bir başlık bileşeni yerleştirin
veya bir düzen kullanın. İçerik haritaları için (yukarıdaki) bağımsız
`<Breadcrumbs>` bileşenini kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, geçerli sayfa içindeki başlıklar için ise `DocSectionNav`
kullanın. Her sayfaya başka bir sekmede açılabilmesi için kararlı bir ID ve bir `href` verin.
Geçerli sayfa ID'sini `activeId` olarak geçin. Yalnızca konuları gruplayan bir bölüm için
`children` sağlayın ve `href` değerini atlayın.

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

#### Etkinleştirmeden önce geçerli sayfayı geri yükleyin {#sidebar-position}

Statik bir Lumen düzeninde `DocSidebar`, geçerli sayfa için başlatıcıyı otomatik
olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir.
Kökünü kaydırılabilir bir `nav` veya `aside` öğesinin **içine** yerleştirin. Sunucu
ve istemci tarafında kararlı bir başlık ve ilk öğe ID'si kullanın.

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

Lumen belge başına bir başlatıcı toplar. Klavye odağına, kenar çubuğu
içindeki parça (fragment) hedeflerine ve okuyucunun manuel kaydırmasına saygı duyar.
Sunucu hook'u, toplayıcı bir işleyici olmadığında veya devre dışı bırakıldığında boş bir nesne
döndürür. Betikler devre dışı bırakıldığında geçerli bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma odaklıdır — bir `items` dizisi geçin
(`<Accordion.Item>` alt bileşeni yoktur). Varsayılan olarak tek panel açılır;
birden fazla panelin açık kalmasına izin vermek için `multiple` geçin:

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
Bir `<SimpleAccordion>` kolaylık sarmalayıcısı da dışa aktarılır.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü, animasyonlu gradyan kenarlığa sahip bir `Box` olan
`AnimateBorder` bileşenini ve framer-motion özelliklerini tembel yükleyen (lazy-load)
bir sağlayıcı olan `MotionLazy` bileşenini dışa aktarır (genel bir
`<Animate type="fade-up">` giriş sarmalayıcısı yoktur):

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

Bir SVG'yi satır içi olarak ekler ve CSS maskesi aracılığıyla bir renk uygular
(varsayılan olarak `currentColor` kullanır — herhangi bir CSS rengi geçin,
örneğin `sx` üzerinden bir tema belirteci):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopyalar dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayarlar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayarlar çekmecesi (tema modu, düzen, renk hazır ayarı).
Uygulamayı `<SettingsProvider>` ile sarın, `<SettingsDrawer>` bileşenini
bir kez bağlayın ve `useSettingsDrawer` hook'u aracılığıyla açın —
`open`/`onClose` prop'larına sahip tek bir `<Settings>` bileşeni yoktur:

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

Durum, Prism ayarlar deposu (`@omnitron-dev/prism/state` içinden
`useSettingsStore`) tarafından desteklenir — localStorage üzerinde kalıcı olarak saklanır.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Bir değişiklik akışı işler (tek bir `<Changelog>` bileşeni yoktur —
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

Her etkileşimli bileşen:

- **Odak yönetimi** — modallarda/çekmecelerde `useFocusTrap`,
  kapanışta `useReturnFocus`.
- **Klavye gezinmesi** — menüler, sekmeler, adım göstergeleri (steppers),
  komut paleti ve lightbox için tam özellikli.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simgeden oluşan düğmeler
  ve durum bildiren göstergeler için `<VisuallyHidden>`.
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` tercihine saygı duyar.

Düğmeler / girdiler / seçimler MUI v9'un erişilebilirlik
temelini devralır; bu da kutudan çıktığı haliyle WCAG 2.1 AA uyumludur.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni temel aldığı DOM öğesini standart `ref` prop'u üzerinden
dışa açar. React 19, `ref` prop'unu doğrudan prop'lar üzerinden yönlendirir —
katmanlanacak **bir `forwardRef` sarmalayıcısı yoktur** ve tüketici çağrı
noktalarının da `React.forwardRef` kullanması gerekmez.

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

Bir zorunlu tutamaç (imperative handle) dışa açan bileşenler, tutamaç
türünü prop arayüzlerindeki bir `ref?: Ref<HandleType>` alanı üzerinden bağlar
— aynı çağrı noktası ergonomisi, tüketici tarafında `useImperativeHandle`
seremonisi yok.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot barındıran bileşenler (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) için prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır.
Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
biçimleri geriye dönük uyumluluk için hâlâ çalışır ancak MUI v9 geliştirme modunda
kullanımdan kaldırma uyarısı üretir — her tüketiciye dokunduğunuzda
`slotProps={{ input: { … } }}` vb. kullanıma geçirin.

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

Aynı geçiş Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) ve Autocomplete
(`componentsProps` → `slotProps`) için de geçerlidir.

## Bileşen içe aktarmaları {#per-component-subpaths}

Aşağıdaki kontroller için bileşen barrel dosyasını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için ayrılmış giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ayrıca dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` tarafından dışa aktarılır ve burada
girişleri yoktu. Uydurma örnekler yerine gerçek imzalarıyla listelenmiştir —
eksik olan tek şey var olduklarının belirtilmesiydi.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Ne işe yarar |
| ------- | ---- | ------------ |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` üzerinde pencereli liste. Satırları mount edilirken ölçer; bu nedenle **değişken yükseklikler çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. `getKey` kararlı olmalıdır — yeniden sıralamada korunan şey budur. Üst öğe yükseklikle sınırlandırılmadığında (ör. bir Dialog içinde) `maxHeight` ayarlayın |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | styled `div` | İçerik oluşturucunun içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şerit içeren [Belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Ne işe yarar |
| ------- | ---- | ------------ |
| `Markdown` | `{ children, className, … }` | İçerik sayfaları tarafından kullanılan Markdown oluşturucu |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçicinin veri kümesini yüklemeden bir setten tek bir emoji |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak başarısız olduğunda bir simgeye geri dönen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Ne işe yarar |
| ------- | ---- | ------------ |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içindeki uyarı. Form hataları için [Formlar](./forms.md) içindeki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcısız snackbar — üzerinde `<PrismProvider>` bulunmayan bir yüzey için |
| `CustomPopover` | `{ … }` | `usePopover()` kancasının kendisi için geliştirildiği açılır pencere |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayacıyla üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Ne işe yarar |
| ------- | ---- | ------------ |
| `ChartLegends` | `{ … }` | Grafiklerden bağımsız olarak kullanılabilen gösterge satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik şeklinde iskelet |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`
gezinme API'sidir ve yukarıda belgelenmiştir. Bunları oluşturan parçalar —
`Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir
projenin dört ön ayarın kapsamadığı bir gezinme yapısı oluşturabilmesi için
dışa aktarılır. Yalnızca o durumda bunlara başvurun; erişilebilirlik davranışını
ön ayarlar taşır.

### Diğer yerler {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` kendi sayfalarına
sahiptir: [Haritalar](./maps.md). `Field.*` girdileri [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tipli belge → React yolu ekler. `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapaları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hatlarını ve tanılamaları döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik için `$...$` / `$$...$$`, diyagramlar için bir `mermaid` kod bloğu ve kayıtlı bir widget için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` ile `:::tabs`, yönerge sözdizimini kullanır. Özel widget'lar, açık ve sürümlü prop doğrulamasına sahip sıradan, barındırıcı sahipliğindeki React bileşenleridir. Kaynak JavaScript içe aktaramaz, bileşen kaydedemez veya erişim izni veremez. Kayıt defterleri süreç geneli duruma değil, her bir belgeye aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini de sunar; mevcut genel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar kaynak tanılamalarıyla birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven devre dışı bırakılmış ve genişletme/boyut sınırlarıyla çalışır. Mermaid kaynağı oluşturucu yapılandırmasını değiştiremez; oluşturulan SVG temizlenir ve sayfaya belge tarafından kontrol edilen CSS eklemeden düzen stillerini koruyarak yalıtılmış bir SVG görüntüsü olarak gösterilir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görüntü sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri serileştirilir. Diyagramlar doğal genişliklerine kadar ortalanır ve yatay kaydırmadan önce dar ekranlarda %75 oranında küçülür; özel oluşturucular `@omnitron-dev/prism/components/doc-layout` içinden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` işlevlerini yeniden kullanabilir. Açık `{#id}` başlık çapaları ve ad alanlı parça bağlantıları kullanan içerikleri oluştururken `sourceProfile="docusaurus"` geçirin. Güvenilmeyen veya özel ileti oluşturma için `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown`, normal bağlantıları tıklanabilir tutarken görüntü açıklamalarını göstermek üzere `embeddedMedia="text"` seçeneğini destekler. Kaynak/AST/blok/kenar sınırları kabul edilen girdiyi sınırlar, **yürütme süresini değil**: Mermaid tarayıcının ana iş parçacığında çalışır. Barındırıcı sahipliğindeki widget'lar, barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu oluşturucu sunum sağlar; kanıt denetimi veya alana özgü kanıt anlambilimi sağlamaz. Barındırıcı; değişmez revizyon kimliğine, özet doğrulamasına, yetkilendirmeye ve yayımlamaya sahiptir. Bilinmeyen veya başarısız bloklar, başarılı doğrulama gibi görünmek yerine kaynağı korur.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Tiptap/ProseMirror ile `ResearchDocument` ile aynı Markdown, matematik, diyagram
ve widget sözleşmesini kullanan blok odaklı bir bilimsel düzenleyici.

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

`initialSource` kasıtlı olarak başlangıç değeridir; her tuş vuruşunda denetlenen bir
dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça uzlaştırırken
React `key` değerini değiştirin. `onChange`, eşzamanlı ve değişmez bir
`ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi
geciktirilmiş bir güncellemeyi beklemez. Dahili ProseMirror JSON'unu değil,
döndürülen Markdown'ı kalıcı olarak saklayın. Barındırıcı; revizyonlara,
yetkilendirmeye, kaydetme isteklerine, çakışmalara ve işbirliğine sahiptir.

| Prop | Amaç |
| ---- | ---- |
| `initialSource` | Başlangıç Markdown'ı. Değişmeyen bloklar için özgün kaynak korunur. |
| `onChange` | İşlem anlık görüntüsü; tüm uygulamayı yeniden oluşturmaktan kaçınmak için en son anlık görüntüyü bir ref içinde saklayın. |
| `ref` | `getSnapshot()` ve `focus()`. |
| `readOnly` | Hem kontrolleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlanmış, UTF-16 kod birimi cinsinden kaynak uzunluğu sınırı. |
| `labels`, `previewLabels` | Düzenleyici kontrolleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık, kapsamlandırılmış `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok tarifleri. |
| `blockControls` | Tek bir bağlamsal blok kenar boşluğu göster (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Temayla uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler,
görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir
yapıya sahiptir. Blok denklemleri, diyagramlar, kayıtlı widget'lar ve
desteklenmeyen sözdizimi, bilimsel bir önizleme ve bir kaynak iletişim kutusuyla
atomik bloklar olarak kaynağı korur. Bağlamsal kenar boşluğu, üzerine gelinen
veya seçilen blokta ekleme ve blok menüsü sunar. Yeniden sıralamak için tutamacı
sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı,
işaretçi olmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror
işlemlerini paylaşır, bayat kimlikleri reddeder ve imleci taşınan paragraf içinde
korur. Her ayrık blok işlemi, bitişik yazma işleminden ayrılmış bağımsız bir geri
alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için
yalnızca bir kenar boşluğu bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM
ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir.
`readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve işlem
komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri ve bütçeyi aşan işlemler
sessizce düzleştirilmez veya kırpılmaz; reddedilir.

Dokunulmayan bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen
desteklenen bloklar Markdown kaçış kurallarıyla serileştirilir. Bu, her
düzenlemeden sonra kesin bayt korunumu iddiası **değildir**: HTML pano aktarımı
sıradan Markdown'ı kurallı biçime dönüştürebilir. Formül atomları, opak bilimsel
kaynak ve desteklenen biçimlendirme korunur. Başvuru tarzı bağlantılar, hizalanmış
tablolar ve bilinmeyen yapılar yıkıcı biçimde yaklaşıksanmak yerine kaynak blokları
olarak kalır. Oturum blok kimlikleri kararlı yayımlama veya alıntı kimlikleri
değildir; değişmez sürüm kimliğini ve kaynak konum belirleyicilerini uygulamanın
modelinde tutun.

Bilimsel önizlemeler görünüm alanı yakınında etkinleştirilir. React her işlem
için üst belgeyi yeniden oluşturmaz; değişmeyen blok serileştirmesi değişmez
ProseMirror düğümü tarafından önbelleğe alınır. Serileştirme ve yapısal doğrulama
yine de belgeyle orantılı maliyetlere sahiptir ve React düğüm görünümlerinin bir
maliyeti vardır. Tarayıcı giriş gecikmesini ayrıştırma veya serileştirmeden ayrı
ölçün; sabit zamanlı düzenleme veya keyfi belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tiplendirilmiş bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli, React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki; sıralı, adlandırılmış girdi ve çıktı görünümlerine sahip birinci sınıf bir düğümdür; birbiriyle ilgisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi doğrulamaz. İlişkinin bir atıf, hipotez, türetim veya başka bir ilişkiyi temsil edip etmediğini barındırıcı (host) belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan referansları reddeder. Varlık ve ilişki kimlikleri bağımsız ad alanlarına sahiptir.

| Prop | Amaç |
| ---- | ---- |
| `data` | Varlıklar ve ilişkiler içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş kontroller, yönergeler ve tanılama mesajları. |
| `onSelect` | Seçimi temizleme dahil varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrasındaki görsel koordinatlar; anlamsal bir graf mutasyonu değildir. |
| `renderDetails` | Seçili nesne için barındırıcı denetçisi. |
| `height` | Harita yüksekliği; varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki minimum tuval alanı boşluğu; varsayılan 8. |
| `edgeLabelMaxWidth` | Satır kaydırmadan önceki maksimum etiket genişliği (tuval birimi cinsinden); varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita aynı seçimi paylaşır. Genişletme denetimi, seçimi ve yerleşimi korurken iletişim kutusunun erişilebilir adını görünür graf başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape tuşu veya Daralt denetimi iletişim kutusunu kapatır ve klavye odağını genişletme düğmesine geri döndürür (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve bir liste görünümü, uzamsal gezinmeye alternatif sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü, hariç tutulan ilişkileri açıkça bildirir. Büyük bir graf, kullanıcının bir komşuluk seçebileceği bir dizinle başlar; bu görünümde bir kenarın bulunmaması, ilişkinin olmadığı anlamına gelmez. Yalnızca yetkilendirilmiş verileri aktarın: bu sunum bütçesi bir erişim kontrolü, depolama sınırı veya sunucu tarafı sayfalama yerine geçen bir mekanizma değildir. Varsayılan ızgara deterministik bir başlangıç yerleşimidir, nedensel bir sıralama değildir. Koordinatları sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçümlü yerleşim katmanını paylaşır. Yinelenen katılımcılar da dahil olmak üzere her sıralı görünüm tam metnini ve kimliğini korur. Prism, işlenen etiket kutusunu ölçer, uzun rolleri satırlara böler ve kutuları diğer etiketlerden ve düğümlerden uzak olacak şekilde yerleştirir. Kaydırılan etiketlerde, kendi yollarının orta noktasına uzanan noktalı bir kılavuz çizgi bulunur. Yerleşim, ölçülen geometri için deterministiktir; küresel olarak minimal bir düzen iddiasında bulunmaz veya konum aracılığıyla anlamsal öncelik kodlamaz.

Yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde bileşen yerleşimi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdır denetimi düğüm sınırları dışındaki etiketleri de kapsar; sonraki düzenlemeler kullanıcının görünüm penceresini korur. Görünüm penceresi kırpmasının rolleri sessizce atmaması veya yerleşimlerini değiştirmemesi için kabul edilen tüm kenarlar bağlı (mounted) kalır. `visibleBudget` ise kabul edilen insidans projeksiyonunu sınırlamaya devam eder. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgi seçin; aranabilir dizin klavye alternatifi olarak kalır. Odağı koruyarak iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içindeki `useKnowledgeNavigation` kancasını kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, uyumsuz ikinci bir belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sunar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sağlar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri otomatik olarak daha hızlı değildir. Seçilen yol, Prism'in barındırıcıya ait MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında tutar. Tiptap'ın [performans rehberi](https://tiptap.dev/docs/guides/performance), işlem (transaction) aboneliklerine ve yalıtılmış React işlemesine ışık tutmuştur.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. React Flow'un [performans rehberi](https://reactflow.dev/learn/advanced-use/performance); kararlı düğüm bileşenleri, önbelleğe alınmış (memoized) projeksiyonlar ve sınırlı görünümler için yol gösterir. Gerçek ölçek ölçüldükten sonra toplu genel bakışlar için Cytoscape veya Sigma gibi Canvas veya WebGL işleyicileri olası barındırıcı düzeyi seçimler olmaya devam etmektedir. Mevcut bileşen, sınırsız bir milyon düğümlü tuval veya anlamsal bir çıkarım motoru değildir. Her iki bileşen de uygulamaya ait etiketleri, verileri, politikaları ve uzantı kayıt defterlerini destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık kaynaklı Tiptap/ProseMirror çekirdeği üzerine bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık barındırıcı protokolleri gerektirir ve blok kontrolleri tarafından ima edilmez. Tarayıcı kabul paketi; gerçek sürükleme, klavye hareketi, dar koyu yerleşimler, erişilebilirlik ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği, beforeinput ile animasyon karesi arasındaki zamanlamaları kaydeder; bunlar saha INP ölçümü veya en hızlı düzenleyici iddiası değil, yerel tanılama ölçümleridir.

## İsteğe bağlı bileşen içe aktarımları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları üzerinden içe aktarır. Yayınlanan derlemede her girişin hem JavaScript hem de tür bildirim dosyaları bulunur; böylece uygulamalar haritaları veya zengin metin düzenleyicilerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

`PrismProvider` ve temel kancaları için `@omnitron-dev/prism/core`, yerleşim kompozisyonu için `@omnitron-dev/prism/layouts`, depolar (stores) için `@omnitron-dev/prism/state` ve korumalar (guards) için `@omnitron-dev/prism/auth` kullanın. Haritalar ve düzenleyiciler mevcut açık alt yollarını korur ve yalnızca bunlara ihtiyaç duyan rotalarda yüklenebilir. Kök dışa aktarım (root barrel) uyumlu kalmaya devam eder, ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı kontrol sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulan tam sayfa bileşimler
- [Yerleşimler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema tabanlı formlar
- [Kancalar kataloğu](./hooks-catalog.md) — 25'ten fazla React kancası
- [Tema](./theme.md) — renkler, tipografi, koyu mod
