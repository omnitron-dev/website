---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism'deki widget'lar için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "c3d61a3f242be50a"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Source code** bölümünü açın.
Bu başvuru kılavuzu, JavaScript devre dışı bırakıldığında da kullanılabilir.

| Görev | Bağlantı |
| --- | --- |
| Hata açıklamak veya ilerleme göstermek | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunmak | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunmak | [Veri görüntüleme](#data-display) |
| Ekranlar arasında gezinmek | [Gezinme](#navigation) |
| Girdi toplamak | [Formlar](#input--form) |
| Sayfa düzenlemek | [Düzen yardımcıları](#layout--utility) veya [sayfa düzenleri](./layouts.md) |
| Belge çalışma alanı oluşturmak | [Belge düzeni](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [blokları](./blocks.md) kullanın.
Bir bileşeni entegre etmeden önce [içe aktarmaları](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog)
kontrol edin.

## Durum ve geri bildirim {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Bu örnek geçerli bir durumda başlar. `FormAlert` bileşenini incelemek için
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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Simgeyi ve rengi belirler |
| `title` | `ReactNode` | — | Kalın başlık satırı |
| `onClose` | `() => void` | — | Kapatma düğmesini işler |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilir) | Özelleştirme (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini göster |

**`<FormAlert>`**, **satır içi** form hataları için standart
yüzeydir — toast/snackbar geçici arka plan olayları için
ayrılmıştır. Varsayılan olarak `severity="error"` değerini alır;
mesajı **children** olarak geçin (`error` prop'u yoktur).
`react-hook-form` ile eşleştirin:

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

Yeni bir derleme geldiğinde düzenleyiciyi bağlı (mounted) tutun. Uygulama başına
bir izleyici (monitor) oluşturun ve bildirimini yönlendiricinin üstünde işleyin.
Okuyucu uygulamanıza aittir. Bu örnekte sunucu `/build.json` adresinde
`{ "version": "…" }` yayınlar ve HTML eşleşen bir `<meta name="build">` içerir.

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
bekletmeyi (hold) açıkça yetkilendiren veya sonlandıran güvenilir bir durum
uç noktası kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her durumun
nasıl görüntüleneceğine karar verin.

| Anlık Görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsü de budur. |
| `scheduled` | Engelleyici olmayan bir duyuru | Epoch milisaniye cinsinden isteğe bağlı `checkAt`, başka bir okuma ister. Bu zamana ulaşılması bekletme başlatamaz. |
| `holding` | Zorunlu bir `title` içeren modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinden sonra `updates.hold(data)`. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` sunun. |
| `available` / `load-error` | Sizin sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya bir Vite ön yükleme hatası. Tek başına bir kaynak hatası güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi kendi bileşeniyle birlikte başlatır ve serbest
bırakır. Varsayılan aralıklar normalde 60 saniye, engellendiğinde ise 5
saniyedir. Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya çevrimdışı
sekmeler yoklamayı durdurur ve geri dönüldüğünde tekrar kontrol eder. Başarısız
bir okuma tek başına bekletmeyi temizleyemez. Formu modalın arkasında bağlı tutun.
Escape ve arka plan tıklamaları modalı kapatamaz. İzleyici hiçbir zaman
sekmeyi yeniden yüklemez veya bir kullanıcı işlemini yeniden denemez.
İzleyiciyi React veya MUI bağımlılıklarını içeri çekmeden erken bir önyükleme
modülünde veya sunucudan bağımsız kodda başlatmak için `createUpdateMonitor`
işlevini (ve `UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`,
`UpdateSnapshot` türlerini) `@omnitron-dev/prism/update-monitor` paketinden içe
aktarın — bu, `useUpdateMonitor` ve `UpdateNotice` öğelerini UI giriş noktasında
tutarken `@omnitron-dev/prism/components/alert` ile birebir aynı fabrikayı dışa aktarır.
[Console'un başarısız bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert`, Console ve işbirlikçi araştırma
çalışma alanları tarafından kullanılan, klavyeyle erişilebilir bir bildirimler
iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa aktarır. İletişim
kutusunu açmak öğeleri hiçbir zaman otomatik olarak okundu işaretlemez; ana
uygulama yetkilendirilmiş, sayfalanmış `items: NotificationCenterItem[]`,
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

Geçici genel bildirimler. `<PrismProvider>` otomatik olarak bir snackbar
barındırıcısı bağlamaz — `useSnackbar()` işlevini çağırmadan önce
uygulamanızı `<SnackbarProvider>` ile (`@omnitron-dev/prism/components/snackbar`
veya `@omnitron-dev/prism` üzerinden) sarmalayın:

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
`defaultPosition`, `maxSnackbars` ve `sx` özelliklerini yapılandırın.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` kontrollü bir bileşendir — `open` / `onClose` / `onConfirm`
prop'larını geçirin (`useConfirmDialog` hook'u yoktur):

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

`onConfirm` eşzamansız (async) olabilir — çözümlenirken bir döndürücü (spinner)
göstermek için `loading` geçin. Bir `<DeleteDialog>` ön ayarı da dışa aktarılır.
Masaüstü, `fullScreen` ve `scroll="body"` davranışlarını değiştirmeden `sm`
altında bir alt sayfa (bottom sheet; `90dvh`'ye kadar, güvenli alan ve
`env(keyboard-inset-height)` uyumlu, kaydırılabilir içerik ve alt satıra
sarılabilen eylemler) işlemek için `<ConfirmDialog>` veya `<DeleteDialog>`
üzerinde `mobileSheet` (varsayılan `false`) geçin — veya
`@omnitron-dev/prism/components/confirm-dialog` paketinden dışa aktarılan
`mobileDialogSheetSx` yardımcısını özel bir MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` bileşenine uygulayın.

Kanıtlar kaydırılırken başlığın ve karar düğmelerinin görünür kalması gereken
uzun operasyonel incelemeler için `@omnitron-dev/prism/components/confirm-dialog`,
`<ReviewDialog>` bileşenini de dışa aktarır:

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

Bir inceleme güvenli bir şekilde kapatılamıyorken `onClose` prop'unu atlayın;
kapatıldıktan sonra odak `useOverlayFocusReturn` aracılığıyla tetikleyiciye geri döner.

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

Prism tema entegrasyonuna sahip standart MUI araç ipucu (tooltip). Tek bir alt
öğeyi sarmalayın (bir fragment değil).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı (viewport) yükleme çubuğu — tipik kullanımı Suspense geri dönüşüdür (fallback):

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden işlemek için `portal` geçin veya ilerleme göstergesini
`slots.progress` / `slotProps.progress` ile geçersiz kılın. `SplashScreen`
(markalı tam ekran) ve `Spinner` (satır içi) da dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veri yüklenirken animasyonlu yer tutucu.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>`, MUI'nin Skeleton bileşenini sarmalar (`variant`: `text` /
`circular` / `rectangular`). Bileşik yer tutucular için özel `<CardSkeleton>`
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

`illustration` ve `icon` her ikisi de `ReactNode` alır (yerleşik adlandırılmış
illüstrasyonlar yoktur). `icon` dairesel renkli bir sarmalayıcı içinde işlenir;
`illustration` olduğu gibi işlenir. `SearchEmptyContent` ve `LoadingEmptyContent`
ön ayarlı varyantlardır.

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

Eşzamanlı işleme (render) hatalarını yakalar. Eşzamansız (async) / olay
işleyici hatalarını yakalamaz — bunlar genel pencere hata işleyicilerine
gider. Yerleşik hata ekranını (geliştirme modu yığın ayrıntılarıyla) kullanmak
için `fallback` prop'unu atlayın.

Çıkış (outlet) etrafına bir rota sınırı yerleştirin ve kalıcı düzenleyicileri
bunun dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa, sınır
geri dönüşü (fallback) bir kez gösterir. Anahtarlardaki sonraki bir değişiklik,
halihazırda görünür olan geri dönüşü sıfırlar. Bu, aynı güncelleme sırasında
başarısız olan rotanın yeniden denenmesini önler.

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

Doğrusal ve dairesel varyantlar; belirli (determinate) ve belirsiz (indeterminate)
modlar. (Tek bir `<Progress>` dışa aktarımı yoktur — ilgili bileşeni seçin.)

`CountdownRing`, bir süre için değil, bir **son teslim tarihine** (`Date` veya
ISO dizesi) doğru geri sayar: bir süre zamanlayıcısının yanlış hesapladığı
yeniden bağlanma (remount) ve arka plana alınan sekme durumlarından etkilenmez.
`totalMs` yalnızca dolu kesrin paydasıdır — atlanırsa halka dolu başlar.
`warningThresholdMs` değerinin altında `warningColor` rengine, son teslim tarihi
geçtiğinde ise `expiredColor` rengine geçer.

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

`StatCard`, `label` ve `value` (her ikisi de zorunludur) ile birlikte
`change` (yönüyle birlikte işlenen bir yüzde değeri), `icon`,
`color`, `subtitle` ve `loading` özelliklerini alır. `Omit<CardProps, 'children'>`
türünü genişlettiği için `title` geçerli bir prop'tur — `Card` bileşeninden
miras alınır — ancak istatistiğin değil *kart başlığının* parçasıdır.
`title` ve `total` verilen bir kutucuk, altında boş bir istatistik bulunan
bir başlık render eder; bu nedenle yanlış eşleşme ilk bakışta bozuk görünmez.
Dar kapsayıcılarda `StatCard` satır içi bir container query
(`containerType: 'inline-size'`, `icon` sağlandığında `containIntrinsicInlineSize: '12rem'`)
kullanır: metin sütunu düzgün biçimde alt satıra geçer (`minWidth: 0`,
`overflowWrap: 'anywhere'`), yükleme iskeletleri `maxWidth: '100%'` ile
sınırlandırılır ve dekoratif `icon` sarmalayıcısı (`aria-hidden="true"`)
`10rem` genişliğin altında otomatik olarak gizlenir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart üst bilgi başlığı |
| `subheader` | `ReactNode` | — | Kart üst bilgi alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst başlık alanı |
| `actions` | `ReactNode` | — | Alt bilgi eylemler satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu kaldırır |

`Card`, MUI'nin `Card` bileşenini genişletir; bu nedenle MUI prop'ları (`onClick`,
`elevation`, `sx`, …) doğrudan iletilir. `CardSection` ve `StatCard` da
dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde düzenlenir — `<Card>`
tek başına yerleşim (layout) yönetmez.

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

Yedek gösterim **belirlenimcidir (deterministic)** — aynı ad her zaman
aynı rengi ve baş harfleri üretir, böylece kullanıcılar fotoğrafları
olmadan da görsel olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"` kullanın).
Bir sayaç katmanı için (`count` / `max` ile) `<CountBadge>` yardımcısı
daha ergonomiktir; `<StatusDot>` ise tek başına bir durum noktası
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

`max`, görüntülenen değeri `+` sonekiyle sınırlar (`99+`);
`variant="dot"` ise sayı olmadan renkli bir nokta gösterir.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="tr" />

Düşük seviyeli tablo bileşeni. Çoğu uygulama tablosu için filtreleme,
sıralama, sayfalama ve satır eylemleri ekleyen
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table)
veya `<AdminDataTable>` (`components/admin-filters` içinden yeniden dışa
aktarılır) bileşenlerini tercih edin.

`<Table>` yapılandırma odaklıdır — `columns` + `data` geçin (MUI tarzı
`<TableRow>` / `<TableCell>` bileşimi değildir):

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

Prism 0.4.13'ten itibaren her kaydı tanımlayan sütuna `rowHeader: true` ekleyin. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece bir ekran okuyucu başka bir sütundaki ölçümü okurken ilgili kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — geçerli sayfadaki her
grup için etiketlenmiş bir `<tbody>` render eder; `TableViewport` ok tuşu
gezintisinin atladığı ve satır geri çağrılarında orijinal sayfa indekslerini
korurken sayfalama sayımlarından hariç tutulan seçilemez `data-group-header`
satırları içerir) ve `loading` prop'larını destekler (bkz. `TableProps`).
Hem `Table` hem de `AdminDataTable`, yerelleştirilebilir `scrollLabel`
özelliğine sahip, sınırlandırılmış ve klavyeyle odaklanabilir bir `TableViewport`
kullanır. Sayfalama kaydırma bölgesinin dışında kalır ve kapsayıcı genişliğine
uyum sağlar; `maxHeight` satırları sınırlar. Sabit başlık hücreleri opak
bir tema yüzeyi kullanır. `onRowClick` tanımlı satırlar, satırın kendisi
odaklandığında Enter ve Space tuşlarını kabul eder; iç içe kontrollerden
gelen klavye olayları kendi orijinal davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu
kullanın. `AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için
`ColumnDef.minWidth` kabul eder. Bileşenlerle oluşturulmuş bir MUI tablosu
için aynı viewport'u doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. Bu bileşen yalnızca kaydırma
bölgesini sağlar; satır verisi, sıralama veya ikinci bir sayfalama
uygulaması sunmaz.

Ekran okuyucu kullanıcıları ile gören okuyucuların görsel işaretçilerin
yanında kesin değerlere de ihtiyaç duyduğu paylaşılan aralıklı sayısal
karşılaştırmalar için `@omnitron-dev/prism/components/table` (aynı zamanda
`@omnitron-dev/prism/components` ve kök paketten yeniden dışa aktarılır)
`ComparisonScale` bileşenini (`ComparisonScaleProps` ve `ComparisonScaleRow`
ile birlikte) dışa aktarır:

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
(`aria-hidden="true"`) ve `<bdi>` değerleri içeren yerel bir `<table>` render
eder. Her satır dört farklı işaretçi şeklinden birini
(`'circle' | 'square' | 'diamond' | 'triangle'`) kullanır; `0` aralığın
başlangıcında konumlanır, `null` ise işaretçi olmadan `missingLabel`
(varsayılan `'—'`) değerini render eder; geçersiz sınırlar, yinelenen kimlikler,
desteklenmeyen şekiller veya aralık dışı değerler `RangeError` fırlatır.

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

`useChart`, geçersiz kılmalarınızı Prism temalı varsayılanlarla (renkler,
kılavuz çizgileri, ipuçları, yazı tipleri) birleştirir. Ham ApexCharts
seçeneklerini geçirmek yerine her zaman bu hook üzerinden ilerleyin —
tema tutarlılığını korur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana
bileşen barrel dosyasının dışında tutar. Çizim kütüphanesi tembel olarak
yüklenir. Sayısal yükseklikler yükleme sırasında grafiğin alanını rezerve
eder; sarmalayıcı flex/grid çalışma alanları içinde küçülebilir. İpuçları
ve göstergeler, özel CSS değişkeni önekleri dahil olmak üzere etkin temayı
miras alır. `prefers-reduced-motion`, çağıran taraf etkinleştirse bile
animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC
zaman etiketleri kullanın. `ChartSeries`; `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` ve
`Array<{ x: string | number; y: [number, number] | null }>` (`rangeBar` ve
`rangeArea` aralıkları için; üst düzey `number[]` ise pie/donut grafikleri
için sayısal kalır) türlerini kabul eder. Eksik örnekler için `null`
(`y: null`) kullanın; yerine sıfır koymayın veya uzun boşlukları
birleştirmeyin. Kesin değerler önemli olduğunda erişilebilir bir ad
(`role="img"`, `aria-label`) ve tablo biçiminde bir alternatif sağlayın.
Seçim kontrolleri, görselin dışında yer alan sıradan klavyeyle
çalıştırılabilir düğmeler olmalıdır. `ChartLegends` uzun etiketleri alt
satıra sarar.

Desteklenen `type` değerleri: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (`column` türü yoktur — `bar` kullanın.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="tr" />

Slaytlar **children** olarak geçirilir (bir `slides` dizisi prop'u olarak değil):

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

Açık/indeks durumunu `useLightbox` ile yönetin, ardından `getLightboxProps()`
çıktısını `<Lightbox>` bileşenine yayarak geçin (`slides` dizisi alır).
`controller` prop'u yoktur:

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

Klavye gezintisi (ok tuşları, Esc), yakınlaştırma kontrolleri, küçük
resimler, sayaç, isteğe bağlı indirme/paylaşma düğmeleri.

### Harita nokta seçicisi {#map-point-picker}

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

Ekledikleri: `ratio` üzerinden en-boy oranı kapsayıcısı (düzen kayması
olmaz), hata durumunda yedek gösterim (`fallbackSrc` URL'si veya bir
`fallback` ReactNode), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`,
`fallback` gösterilirken veya `src`/`srcSet` boşken bile render edilir),
varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılır)
ve isteğe bağlı yükleme `placeholder` alanı. (Prop adı `aspectRatio`
değil, `ratio` şeklindedir.) Kaynak güncellemeleri (`src`, `srcSet`,
`sizes`, `crossOrigin`, `referrerPolicy`) alttaki `<img>` öğesini
eşzamanlı olarak yeniden bağlayan dahili bir render kuşağını ilerletir ve
yerine yenisi geçmiş isteklerden gelen bayat `onLoad`/`onError` geri
çağrılarını yoksayar; böylece hızlı `A → B → A` geçişlerinde bayat piksel
parlamalarını önler.

Etkileşimli avatar veya banner yükleme/değiştirme yüzeyleri için
`@omnitron-dev/prism/components/image` adresinden (`Image` ve
`ImageWithDefault` ile birlikte) `<ImageAction>` bileşenini içe aktarın:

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
`aria-controls`/`aria-describedby`/`aria-haspopup`) ile tek bir erişilebilir
`ButtonBase` içinde sarmalar; kaldırma eylemlerini içine etkileşimli
öğeler yerleştirmek yerine kardeş düğme olarak tutun.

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

Her etiket `{ id, name, slug, postCount, … }` yapısındadır; bulut,
etiketleri `postCount` değeriyle orantılı olarak boyutlandırır.
`variant="list"` bunun yerine sıralı bir liste render eder. `onTagClick`
tam etiket nesnesini alır.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinme izi |
| `heading` | `string` | — | Gezinme izinin üzerindeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tutar |
| `backHref` | `string` | — | Başlıktan önce bir geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem alanı |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

Breadcrumb bağlantılarını istemci tarafında tutmak için `linkComponent` (örneğin react-router'ın `Link` bileşeni) geçin. Üst öğelere gerçek hedefler verin ve mevcut sayfayı `href` olmadan bırakın. Mevcut sayfa `aria-current="page"` ile duyurulur. Geri, breadcrumb ve daraltılmış taşma bağlantıları en az `24 × 24` px boyutunda bir etkileşimli hedef alanı zorunlu kılar. Bu site, hydration öncesinde aktif temada her iki seviyenin de okunabilir kalmasını sağlayan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile birlikte kullanılır:

`<Menu>` yapılandırma odaklıdır — `items` (bir `MenuItemDef[]`) geçin ve açık/çapa (open/anchor) durumunu `useMenu` hook'u ile yönetin. `<MenuItem>` / `<MenuDivider>` alt bileşenleri yoktur:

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

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü. Yapılandırma odaklıdır — bir `data` dizisi geçin (`<MegaMenuColumn>` alt bileşeni yoktur). `MegaMenu` (otomatik) bileşenini veya açık `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` varyantlarını kullanın:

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

Gezinme merkezleri için kompakt kartlar. `<NavCard>`, `to` + `linkComponent` üzerinden gezinme sağlar (`href` değil); `icon` bir `ReactNode` değeridir. `<NavCardGrid>`, `minTileWidth` değerine göre otomatik olarak satır kaydırır (sabit bir `columns` sayısı kullanmaz):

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

Bir `data` prop'u ile yönlendirilir — her biri isteğe bağlı bir `subheader` ve bir `items` dizisi içeren bölümlerden oluşan bir dizi (aktif durum yönlendiriciden otomatik olarak türetilir):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` açık düzen varyantlarıdır.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında gösterilir. Yönlendiriciden gelen mevcut `pathname` (ve isteğe bağlı olarak `search`) değerini verin; bunlar değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100ms), hızlı geçişlerde yanıp sönmeyi önler.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="tr" />

`<Stepper>` yapılandırma odaklıdır — bir `steps` dizisi geçin (ayrı bir `<Step>` bileşeni yoktur):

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

Varsayılan olarak yataydır; dikey bir yan adım göstergesi için `orientation="vertical"` geçin. `StepperActions` + `useStepper` ileri/geri/sıfırlama bağlantılarını karşılar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. `{ value, label, content }` nesnelerinden oluşan bir `tabs` dizisi geçin ya da `<TabPanel>` alt bileşenlerini birleştirin — `<Tabs>` her panelin `value` / `label` değerlerinden sekme şeridini oluşturur ve aktif olanı işler. `onChange` doğrudan yeni değeri alır.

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

`useTabs` hook'u, bileşen dışında ihtiyacınız olduğunda aktif değer durumunu sizin için yönetir.

Kontrolsüz sekmeler etkin bir öğeyi seçer. Her öğe devre dışıysa aktif bir panel olmaz. `value` değeri eksik veya devre dışı olan kontrollü sekmeler de tüm satır içi panelleri pasif bırakır. Salt okunur bir önizleme veya hydration bekleyen bir görünüm için seçimi kontrollü `value` ve `onChange` durumunda tutarken ilk içeriği devre dışı sekme şeridinin dışında (veya harici bir `panelId` ile) oluşturun; sekmeler etkinleştirildiğinde bu seçim aktif hale gelir. `content` atlandığında bir sekmeyi harici bir panele bağlamak için `TabItem` üzerinde `panelId` geçin ve `ResizeObserver` aracılığıyla sekme şeridinin (`action` hariç) esnek yuvasını ölçüp eşiğin altında bir `NativeSelect` bileşenine geçmek için `compactBelow` (`Breakpoint | number`) ayarlayın — bu işlem mod değişiminde odağı temiz bir şekilde aktarır, `onChange` tetiklemeden seçimi korur ve panel rollerini `role="region"` olarak değiştirir (kapatılabilir sekmeler tüm genişliklerde sekme olarak kalır).

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve `onClose(value)` sağlayın. Kapatma simgesi o sekmenin bir parçasıdır ve sekme odaktayken **Delete** tuşu kapatma isteği gönderir. Kapatmaya tıklamak pasif bir sekmeyi seçmez. `closeDisabled` seçimi kullanılabilir bırakırken kapatmayı askıya alır; `closeLabel` yerelleştirilmiş bir erişilebilir ad sağlar. Aynı seçenekler `TabPanel` alt bileşenlerinde de çalışır. Kapatma bir istektir: onaylama ve kaldırma sorumluluğu ile kontrollü modda seçim yönetimi çağırana aittir. Kaldırma işleminden sonra odak bir sonraki kullanılabilir sekmeye veya son sekme kapatılıyorsa bir önceki sekmeye geçer. Tüm sekmeler kaldırıldığında çağıran, odağı kendi oluşturma denetimine veya mantıklı bir sonraki eyleme taşımalıdır. Varsayılan sekmeler kapatılamaz olarak kalır.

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

İçeriği `<ScrollSpyProvider>` içine sarın, izlenen her bölgeyi `<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinmenizi yönlendirmek için `useScrollSpy()` hook'undan görünümdeki bölümü (`activeId`) okuyun. Hepsi bir arada bir `<ScrollSpy items={…}>` gezinme bileşeni yoktur:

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

`activeId` aracılığıyla hangi bölümün görünümde olduğunu izler. Dokümantasyon sayfaları tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi tekrar en üste kaydırır — yönlendiriciden gelen mevcut `pathname` değerini geçin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinme sırasında kaydırmayı sıfırlar — yüzen bir "başa dön" düğmesi değildir. Bunun için `useBackToTop` hook'una bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas bir işaretçide, kaydırma çubuğu tutamacı boştayken şeffaftır ve kapsayıcının üzerine gelindiğinde veya içeride klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler modu yerel denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true` değerindedir; kalıcı bir tutamaç için `autoHide={false}` ayarlayın. `hideScrollbar` ise kaydırmayı korurken çubuğu açıkça gizlemeye devam eder. Paylaşılan CSS temeli, iç içe geçmiş taşma bölgelerine aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre girdilerden oluşan bir **ad alanıdır**
(namespace) — tek bir polimorfik `<Field>` öğesi yerine `<Field.Text>`,
`<Field.Select>`, `<Field.Number>` vb. bileşenleri kullanırsınız. Her alan,
kendisini çevreleyen react-hook-form `FormProvider` bağlamından `name`
değerine göre okuma yapar:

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
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` ve daha fazlası
yer alır.

Her metin alanı MUI'nin `TextField` prop'larını genişletir ve buna ek olarak şunları sunar:

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `name` | `string` | react-hook-form alanıyla eşleşir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazlı react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` bileşeninden devralınır |

Formu [`<SchemaProvider>`](./forms.md) ile sarmaladığınızda Zod
şema mesajları alanlara (i18n duyarlı olarak) aktarılır; `rules`
ise alan bazında bunları geçersiz kılar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori etiketi (HTML form `<label>` öğesi değildir).
Durum rozetleri için `color` + `variant` kullanın; `StatusLabel` ve
`BooleanLabel` hazır ayarlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

İzole giriş noktası `@omnitron-dev/prism/components/label` şeklindedir.
Varyantlar `soft` (varsayılan), `filled`, `outlined` ve `inverted` olarak
sunulur. Renkli yumuşak etiketler, kontrastı yalnızca kâğıt rengine göre
değil, temanın kâğıt yüzeyi üzerine birleştirilmiş yarı saydam dolgularına
göre ölçer. Küçük metinler için en az 4.5:1 kontrast sağlayan bir ton seçer ve
gerektiğinde Prism'in genişletilmiş ton ölçeğini kullanır. Bu yaklaşım, ters
çevrilmiş koyu mod ton rollerine sahip hazır ayarları da kapsar. `inverted`
etiketler ise karşılaştırma için beyaz yüzeylerini kullanır.

Renkler temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun bir
tona sahip olmayan düz MUI paletleri veya yalnızca tarayıcı tarafından
çözümlenebilen marka renkleri anlamsal metne geri döner. `sx` sunumu
geçersiz kılabilir; yüzey veya metin rengini değiştirirken ortaya çıkan
kontrastı kontrol edin. Rengin yanında yazılı bir durum bilgisi de bulundurun
ve ölçeklenmiş görselleştirmelerin içinde okunabilir metin boyutları kullanın.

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

`debounce > 0` olduğunda, `onChange` kullanıcı yazmayı bıraktıktan
belirtilen milisaniye kadar sonra tetiklenir (ham metni alır) — her çağrı
noktasında ayrı ayrı `useDebounce` bağlamanıza gerek kalmaz. Temizleme
düğmesi yerleşiktir. `aria-label` girdiyi yer tutucusundan bağımsız olarak
adlandırır; `clearTooltip` temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönetilen bir
iletişim kutusudur — hook'un dönüş değerini bileşene yayarak (spread)
geçirin (tarihler Day.js değerleridir):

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

`variant` değeri `'input'` (varsayılan) veya `'calendar'` olabilir; iletişim
kutusunu yerelleştirmek için `translations` geçirin (iletişim kutusu ilk
açıldığında isteğe bağlı olarak yüklenen `@mui/x-date-pickers` paketi için
`loading`, `loadError` ve `retry` dahil — yükleme sırasında Escape ve İptal
etkin kalır, Uygula alanlar yüklenip doğrulanana kadar bekler ve bir yükleme
hatası Yeniden Dene denetimi içeren bir `role="alert"` başlığı gösterir). Ayrıca
`<DateRangeInput>` bileşeni de (Enter veya Space tuşuyla iletişim kutusunu
açan ve yükleme sırasında bile harici `startDate`/`endDate` güncellemelerini
senkronize eden iki alanlı satır içi form) dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" türündeki girdiler için (TTL'ler, zaman aşımları). Değer
**saniye cinsinden** bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` bir `number | null` (saniye) alır. Birim metinlerini
yerelleştirmek için `labels` geçirin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklar ve arama özellikli ISO 3166 ülke açılır listesi. **Varlık
içermez** (asset-free) — `options` listesini (ve isteğe bağlı olarak bir
`getFlagSrc` çözümleyicisini) tüketici sağlar; Prism hiçbir ülke verisini
paketlemez:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Değer ve değişiklik olayı küçük harfli ISO 3166-1 alpha-2 kodudur.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyici ve salt okunur oluşturucu.
`toolbar` prop'u bir **hazır ayar** (`'full' | 'standard' | 'compact' |
'minimal' | 'chat' | 'inline'`) veya açık bir `{ items: [...] }`
yapılandırması alır — yalın bir dizi almaz:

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

Değişiklikler düzenleyici işlemi sırasında eşzamanlı olarak iletilir; maliyetli kalıcı kaydetme veya önizleme işlemlerini yetkili taslakta değil, barındırıcı tarafta geciktirin (debounce).
Devre dışı araç çubuğu öğeleri `disabled` özelliğini doğrudan `ButtonBase`
bileşenine iletir; böylece kullanılamayan komutlar Tab gezinmesinde atlanır ve
etkinleştirilemez; `useToolbarState`, boş bir geri alma yığınının yinelemeyi
asla devre dışı bırakmaması için `canUndo` ve `canRedo` durumlarını
birbirinden bağımsız olarak değerlendirir.

Bir rotanın sözdizimi vurgulamaya veya düzenlemeye ihtiyaç duymadığı durumlarda daha küçük paket boyutları için:

- Lowlight dilbilgisi kurallarını veya dil seçiciyi pakete dahil etmeden aynı
  araç çubuğu hazır ayarları ve düz düzenlenebilir kod blokları (kod bloğu
  dil özniteliğini koruyarak) için `Editor` bileşenini
  `@omnitron-dev/prism/components/editor/plain` yolundan içe aktarın.
- Düzenleyici bağımlılıklarını çekmeden salt okunur görüntüleme için
  `TipTapRenderer` ve `registerTipTapNode` öğelerini
  `@omnitron-dev/prism/components/tiptap-renderer` yolundan içe aktarın.

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında
taşınabilir, tam metin arama için indekslenebilir ve ham HTML'den daha
güvenlidir. (Oluşturucu dışa aktarımı `TipTapRenderer` şeklindedir — büyük T
harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriğini görüntülemek için özel giriş noktasını kullanın. İçerik vurgulanmış kod içeriyorsa stil sayfasını uygulama giriş noktasında bir kez içe aktarın. Oluşturucu, biçimi aldığı içeriğe göre seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları
istemci tarafında tutmak için yönlendirici duyarlı bir `Link` geçirin).

Sözdizimi vurgulama dilbilgisi kuralları olmadan Markdown ve temizlenmiş
(sanitized) HTML oluştururken `MarkdownView` bileşenini (`MarkdownProps` ile
birlikte) `@omnitron-dev/prism/components/markdown-view` yolundan içe aktarın
— bu bileşen `rehypeRaw` → `rehypeSanitize` → özel `rehypePlugins` ardışık
düzenini çalıştırır ve `rehype-highlight` eklentisini dışarıda bırakırken
`embeddedMedia="text"` ile isteğe bağlı `math` özelliğini destekler (`\$5`
gibi para birimi değerlerini koruyup panoya kopyalamada temiz TeX kopyalarken
`$...$`, `$$...$$`, `\(...\)`, `\[...\]` ve sınırlı `math`/`latex`/`tex`
blokları için `@omnitron-dev/prism/components/research/styles.css` ile
birlikte KaTeX'i tembel yükler; `content-renderer` içindeki `Markdown`,
`MarkdownView` bileşenini sözdizimi vurgulama ile sarmalar ve aynı `math`
prop'unu paylaşır).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık durumunu `triggerKey` (varsayılan `'k'` +
platform meta tuşu) üzerinden kendisi yönetir — yalnızca `actions` geçmeniz
yeterlidir:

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

Her eylem `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?,
onSelect }` şeklindedir. Başlık + anahtar kelimelere göre bulanık (fuzzy)
eşleştirme yapar; ok tuşları + Enter ile seçilir; Esc ile kapanır. Kontrollü
mod için `open` / `onOpenChange` geçirin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetici tablolarının üzerindeki filtre araç çubuğu — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filtre türlerini
içerir. Durum merkezileştirilmiştir: `filters` (`FilterConfig[]`) bildirin,
tek bir `values` nesnesi tutun ve tek bir `onChange` üzerinden güncelleyin:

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

Her filtre `{ key, type, label, options?, … }` şeklindedir. Modül ayrıca
yönetici tablo yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell`
öğelerini de dışa aktarır (veya tam filtre araç çubuğunu ve simge toplu dışa
aktarım dosyasını rota parçasının dışında tutmak için yalnızca
`AdminDataTable` bileşenini
`@omnitron-dev/prism/components/admin-filters/admin-data-table` yolundan ve
yalnızca `StatusChip` bileşenini
`@omnitron-dev/prism/components/admin-filters/status-chip` yolundan içe
aktarın). Satır seçimi onay kutularını ve seçim duyurularını yerelleştirmek
için `AdminDataTable` üzerinde `selectionLabels` (`selectAllOnPage`,
`selectRow`, `selectedCount`) geçirin. (`<AdminFilters>` dışa aktarımı ve
yerleşik görünüm olarak kaydetme özelliği yoktur.) Denetimler kullanılabilir
genişlik içinde alt satıra kayar. `search` filtresi boş alanı kullanmak üzere
genişler; seçim ve aralık denetimleri taşmadan önce küçülür. Araç çubuğu
başına bir adet gecikmeli (debounced) arama alanı kullanın.

Tarih aralıkları `<key>From` ve `<key>To` değerlerini; sayısal aralıklar ise
`<key>Min` ve `<key>Max` değerlerini saklar. Bir tarih aralığını güncellemek,
diğer filtre değerlerini koruyarak her iki ucu da tek bir `onChange` içinde
yayar. `date-range` girdilerini ve takvim açılır pencerelerini yerelleştirmek
için `<FilterToolbar>` üzerinde `dateRangeTranslations` ve
`dateRangePickerTranslations` geçirin; bir `date-range` girdisindeki filtre
bazlı `placeholder`, paylaşılan tarih aralığı yer tutucusunu geçersiz kılar.
Sayısal sıfır dahil olmak üzere kısmi bir aralık etkin sayılır ve
sıfırlanabilir. `onReset`, barındırıcının kendi varsayılanlarını geri
yüklemesini sağlar.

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

Sol/sağ konumlandırmalar için `width`, üst/alt konumlandırmalar için `height` kullanın
(önceden tanımlı bir `size` prop'u yoktur). `variant` prop'u ile sunulan varyantlar:
- `temporary` (varsayılan) — içeriğin üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünürdür

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın düzeninde bir içerik sarmalayıcısıdır (tutarlı bölüm `gap`
değeri ve isteğe bağlı `fill` ile). Başlık veya içerik haritası (breadcrumb)
üst bilgisi **render etmez** — üstüne `<Breadcrumbs>` + bir başlık bileşeni
yerleştirin ya da bir düzen (layout) kullanın. İçerik haritası için bağımsız
`<Breadcrumbs>` bileşenini (yukarıda) kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, geçerli sayfadaki başlıklar için ise `DocSectionNav`
kullanın. Başka bir sekmede açılabilmesi için her sayfaya kararlı bir kimlik (ID)
ve bir `href` verin. Geçerli sayfa kimliğini `activeId` olarak iletin. Yalnızca
konuları gruplayan bir bölüm için `children` değerini sağlayın ve `href` değerini
belirtmeyin.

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
(initializer) otomatik olarak kaydeder. Özel bir dizin de aynı davranışı
kullanabilir. Kök öğesini kaydırılabilir bir `nav` veya `aside` öğesinin
**içine** yerleştirin. Sunucuda ve istemcide kararlı bir başlık ve ilk öğe
kimliği kullanın.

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

Lumen her belge için tek bir başlatıcı toplar. Klavye odağına, kenar çubuğundaki
parça (fragment) hedeflerine ve okuyucunun manuel kaydırma konumuna saygı duyar.
Sunucu hook'u, toplayıcı bir render aracı olmadığında veya devre dışı
bırakıldığında boş bir nesne döndürür. Betikler devre dışıyken bile geçerli
bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma odaklıdır — bir `items` dizisi iletin
(`<Accordion.Item>` alt bileşeni yoktur). Varsayılan olarak tek panel açılır;
birden fazla panelin açık kalmasına izin vermek için `multiple` iletin:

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
Ayrıca kolaylık sağlayan bir `<SimpleAccordion>` sarmalayıcısı da dışa aktarılır;
bu bileşen, SSR ve hydration süreçleri boyunca dıştaki derin bağlantı (deep-link)
`id` değerlerini korurken `AccordionSummary` üzerinde deterministik `useId()`
tabanlı `id` ve `aria-controls` öznitelikleri atar.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü; animasyonlu gradyan kenarlığa sahip bir `Box` olan
`AnimateBorder` bileşenini ve framer-motion özelliklerini tembel yükleyen
(lazy-load) bir sağlayıcı olan `MotionLazy` bileşenini dışa aktarır (genel
amaçlı bir `<Animate type="fade-up">` giriş sarmalayıcısı yoktur):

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

Bir SVG'yi satır içi olarak yerleştirir ve CSS maskesi aracılığıyla bir renk
uygular (varsayılan olarak `currentColor` kullanır — örneğin `sx` üzerinden
bir tema belirteci gibi herhangi bir CSS rengi iletebilirsiniz):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopyalar dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayarlar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayarlar çekmecesi (tema modu, düzen, renk ön ayarı).
Uygulamayı `<SettingsProvider>` ile sarmalayın, `<SettingsDrawer>` bileşenini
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

Durum, Prism ayar deposu (`@omnitron-dev/prism/state` içindeki `useSettingsStore`)
tarafından yönetilir ve localStorage'a kaydedilir. Çekmece başlığını (paper
`aria-labelledby` özniteliğine bağlıdır), panel denetimlerini ve tema modu
adlarını yerelleştirmek için `<SettingsDrawer>` üzerine `labels` (`title`,
`reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`,
`light`, `dark`, `system`) iletin.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişikliklerden oluşan bir akış render eder (tek bir `<Changelog>`
bileşeni yoktur — `<ChangelogEntry>` alt bileşenlerinden oluşan bir
`<ChangelogTimeline>` oluşturun):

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

## Katalog genelinde erişilebilirlik {#accessibility--across-the-catalog}

Her etkileşimli bileşen:

- **Odak yönetimi** — modallarda/çekmecelerde `useFocusTrap`,
  kapanışta `useOverlayFocusReturn` (`@omnitron-dev/prism/core`).
- **Klavye ile gezinme** — menüler, sekmeler, adım göstergeleri (stepper),
  komut paleti ve lightbox için tam kapsamlı destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum
  göstergeleri için `srOnly` stil yardımcısı, `SkipLink` ve
  `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` ayarına uyar.

Düğmeler / giriş alanları / seçim kutuları, kutudan çıktığı haliyle
WCAG 2.1 AA uyumlu olan MUI v9'un erişilebilirlik temelini devralır.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni, temelindeki DOM öğesini standart `ref` prop'u
üzerinden dışa açar. React 19, `ref` değerini doğrudan prop'lar üzerinden
yönlendirir — araya katman koyacak **bir `forwardRef` sarmalayıcısı yoktur**
ve tüketici çağrı noktalarının da `React.forwardRef` kullanmasına gerek yoktur.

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

Emir tabanlı bir tutamaç (imperative handle) sunan bileşenler, tutamaç
türünü prop arayüzlerindeki `ref?: Ref<HandleType>` alanı aracılığıyla
ekler — çağrı noktasında aynı ergonomi sağlanır, tüketici tarafında
`useImperativeHandle` karmaşası gerekmez.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekli bileşenler (`<TextField>`, `<Select>`, `<Autocomplete>`, …)
için Prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır.
Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` biçimleri
geriye dönük uyumluluk için hâlâ çalışır ancak MUI v9 geliştirme modunda
kullanımdan kaldırma uyarısı verir — her bir tüketiciye dokunduğunuzda
`slotProps={{ input: { … } }}` vb. biçimlere geçin.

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

Aşağıdaki denetimler için bileşen varil (barrel) dosyasını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için özel giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ayrıca dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` üzerinden dışa aktarılır ve burada
henüz bir başlığı yoktu. Uydurma örnekler yerine gerçek imzalarıyla
listelenmiştir — eksik olan şey yalnızca var olduklarının belirtilmesiydi.

### Listeler ve düzen {#lists-and-layout}

| Bileşen | İmza | Nedir |
| ------- | ---- | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` üzerine kurulu pencereli (windowed) liste. Satırları bağlandıkları (mount) anda ölçer, dolayısıyla **değişken yükseklikler çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. Önbelleğe alınmış satır ölçümlerinin kaydırmalar ve ilgisiz üst bileşen render'ları boyunca korunması için `getKey` işlevini kararlı tutun ve yeniden sıralama sırasında yeni bir `items` dizisi iletin. Üst bileşenin yüksekliği sınırlı olmadığında, örneğin bir Dialog içindeyken `maxHeight` ayarlayın (otomatik yükseklikli görünüm alanlarının görünür kalması için `'strict'` yerine `contain: 'content'` uygular). `onEndReached`, gerçek kaydırma mesafesini `loadMoreThreshold` ile karşılaştırır ve eşiğe her ulaşıldığında bir kez tetiklenir (ve eklenen kuyruk aralık içinde kalırsa yeniden tetiklenir) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | stillendirilmiş `div` | İçerik oluşturucunun (content renderer) içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şerit (rail) içeren [Belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Nedir |
| ------- | ---- | ----- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (`content-renderer` içinde) sözdizimi vurgulama ekler; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) vurgulama gramerleri olmadan temizlenmiş (sanitized) Markdown + HTML render eder; her ikisi de tembel yüklenen KaTeX için `math` kabul eder |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçicinin veri kümesini yüklemeden bir setten tek bir emoji sunar (bağımsız alt yol `@omnitron-dev/prism/components/emoji`; Twemoji SVG hata durumu her `native` glif için yalıtılmış kalır) |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak yüklenemediğinde yedek bir simgeye dönen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Nedir |
| ------- | ---- | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içinde yer alan uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Üstünde `<PrismProvider>` bulunmayan bir yüzey için sağlayıcısız snackbar |
| `CustomPopover` | `{ … }` | `usePopover()` hook'unun kendisi için tasarlandığı açılır pencere (popover) |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayısı ile üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Nedir |
| ------- | ---- | ----- |
| `ChartLegends` | `{ … }` | Grafik dışında bağımsız olarak kullanılabilen gösterge (legend) satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik şeklinde iskelet (skeleton) yükleyici |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`,
gezinme API'sini oluşturur ve yukarıda belgelenmiştir. Bunların bir araya
getirildiği parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`,
`NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` —
bir projenin dört ön ayarın kapsamadığı bir gezinme biçimi oluşturabilmesi için
dışa aktarılmıştır. Yalnızca böyle bir durumda bunlara başvurun; erişilebilirlik
davranışını ön ayarlar taşır.

### Diğer yerler {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` bileşenlerinin kendi
sayfası vardır: [Haritalar](./maps.md). `Field.*` giriş bileşenleri ise
[Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research` kaynağı koruyan bir Markdown → tipli belge → React yolu ekler (ve Mermaid dışı motorları kaynak blokları olarak tutarken Mermaid yüklenmeden önce katı yalnızca metin akış şemalarını kabul etmek için `embeddedMedia?: 'inline' | 'text'` desteğine sahip bağımsız `ResearchDiagram` bileşenini dışa aktarır). `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapaları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık anahattını ve tanılamaları döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için `mermaid` kod bloğu ve kayıtlı bir bileşen (widget) için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` içeren `:::tabs` yönerge sözdizimini kullanır. Özel bileşenler (widget'lar), açık sürümlü prop doğrulamasına sahip sıradan, barındırıcıya ait React bileşenleridir. Kaynak; JavaScript içe aktaramaz, bileşen kaydedemez veya erişim izni veremez. Kayıt defterleri süreç genelindeki duruma değil, her belgeye ayrı ayrı aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini de dışa açar; mevcut genel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar kaynak tanılamalarıyla birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kendi kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven devre dışı bırakılmış şekilde ve genişletme/boyut sınırlarıyla çalışır. Mermaid kaynağı işleyici yapılandırmasını değiştiremez; işlenen SVG temizlenir ve sayfaya belge tarafından kontrol edilen CSS eklemeden yerleşim stillerini koruyarak yalıtılmış bir SVG görüntüsü olarak görüntülenir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görsel sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınır. Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` modülündeki `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` işlevlerini yeniden kullanabilir. Açık `{#id}` başlık çapaları, ad alanlı parça bağlantıları ve Docusaurus tarzı bilgi kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, fazladan iki nokta üst üste içeren iç içe bilgi kutuları, eşleşmeyen düz açılışlar, kod/matematik/ham HTML içindeki bozulmamış kod blokları ve eksiksiz bir HTML yorumundan veya basit eşleşmiş bir `<div>` etiketinden hemen sonra gelen bilgi kutuları) kullanan içerikleri işlerken `sourceProfile="docusaurus"` parametresini geçirin. Güvenilmeyen veya özel mesaj işleme için `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown` ve `@omnitron-dev/prism/components/markdown-view` içindeki `MarkdownView`, normal bağlantıları tıklanabilir tutarken görsel açıklamalarını göstermek amacıyla `embeddedMedia="text"` desteğine sahiptir. Kaynak/AST/blok/kenar sınırları kabul edilen girdiyi sınırlar, **yürütme süresini değil**: Mermaid, tarayıcının ana iş parçacığında çalışır. Barındırıcıya ait bileşenler (widget'lar), barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu işleyici yalnızca sunum sağlar; kanıt denetimi veya alana özgü kanıt semantiği sunmaz. Değişmez revizyon kimliği, özet doğrulaması, yetkilendirme ve yayınlama sorumluluğu barındırıcıya aittir. Bilinmeyen veya başarısız olan bloklar, başarılı doğrulama gibi görünmek yerine kaynaklarını korur.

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

`initialSource` kasıtlı olarak yalnızca başlangıç değeridir; her tuş vuruşunda denetlenen bir dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça uzlaştırırken React `key` değerini değiştirin. `onChange`, eşzamanlı ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi geciktirilmiş (debounce) bir güncellemeyi beklemez. Dahili ProseMirror JSON'unu değil, döndürülen Markdown'ı kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri, çakışmalar ve iş birliği barındırıcının sorumluluğundadır.

| Prop | Amaç |
| ---- | ---- |
| `initialSource` | Başlangıç Markdown'ı. Değişmeyen bloklar için özgün kaynak korunur. |
| `onChange` | İşlem (transaction) anlık görüntüsü; tüm uygulamanın yeniden işlenmesini önlemek için en son anlık görüntüyü bir ref içinde tutun. |
| `ref` | `getSnapshot()` ve `focus()`. |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluğu sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık, kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok tarifleri. |
| `blockControls` | Tek bir bağlamsal blok kenar boşluğu (gutter) gösterir (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Temayla uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı bileşenler ve desteklenmeyen sözdizimi; bilimsel önizleme ve kaynak iletişim kutusuyla birlikte kaynağı atomik bloklar olarak korur. Bağlamsal kenar boşluğu, üzerine gelinen veya seçilen blokta ekleme ve blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı kısayolu geçerli bloğu işaretçi olmadan taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, bayatlamış kimlikleri reddeder ve taşınan paragrafın içindeki imleci korur. Her ayrık blok işlemi, bitişik yazma eylemlerinden ayrı bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar boşluğu bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` durumuna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri ve bütçeyi aşan işlemler sessizce düzleştirilmez veya kırpılmaz, reddedilir; bir ProseMirror filtresi bir belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası yükseltir ve kullanıcının girdisini bozmadan iletişim kutusunu açık tutar.

Dokunulmamış bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen desteklenen bloklar Markdown kaçış kurallarıyla serileştirilir. Bu, her düzenlemeden sonra birebir bayt korunumu iddiası **değildir**: HTML pano aktarımı sıradan Markdown'ı kurallı hale getirebilir. Formül atomları, opak bilimsel kaynak ve desteklenen biçimlendirme korunur. Başvuru tarzı bağlantılar, hizalanmış tablolar ve bilinmeyen yapılar, yıkıcı bir yaklaşımla dönüştürülmek yerine kaynak blokları olarak kalır. Oturum blok kimlikleri kararlı yayın veya alıntı kimlikleri değildir; değişmez sürüm kimliğini ve kaynak konum belirleyicilerini uygulamanın modelinde tutun.

Bilimsel önizlemeler görünüm alanının (viewport) yakınında etkinleştirilir. React her işlem için üst belgeyi yeniden işlemez; değişmeyen blok serileştirmesi değişmez ProseMirror düğümü bazında önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belgeyle orantılı maliyetlere sahiptir ve React düğüm görünümlerinin bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı ölçün; sabit zamanlı düzenleme veya keyfi belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tipli bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki; sıralı, adlandırılmış girdi ve çıktı görünümlerine sahip birinci sınıf bir düğümdür; ilgisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi onaylamaz. İlişkinin bir alıntıyı, hipotezi, türetmeyi veya başka bir ilişkiyi temsil edip etmediğini barındırıcı belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve sarkan başvuruları reddeder. Varlık ve ilişki kimliklerinin bağımsız ad alanları vardır.

| Prop | Amaç |
| ---- | ---- |
| `data` | Varlıklar ve ilişkiler içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılamalar. |
| `onSelect` | Temizleme dahil varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrası görsel koordinatlar; anlamsal bir grafik mutasyonu değildir. |
| `renderDetails` | Seçili nesne için barındırıcı denetçisi. |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki tuval alanı cinsinden minimum boşluk; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimi cinsinden satır kaydırma öncesi maksimum etiket genişliği; varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita seçimi paylaşır. Genişletme denetimi, seçimi ve yerleşimi korurken iletişim kutusunun erişilebilir adını görünür grafik başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt iletişim kutusunu kapatır ve klavye odağını genişletme düğmesine geri yükler (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve bir liste görünümü, uzamsal gezinmeye alternatifler sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü dışarıda bırakılan ilişkileri açıkça bildirir. Büyük bir grafik, kullanıcının bir komşuluk seçtiği bir dizinle başlar; bu görünümde bir kenarın bulunmaması ilişkinin olmadığı anlamına gelmez. Yalnızca yetkili verileri aktarın: bu sunum bütçesi bir erişim denetimi, depolama sınırı veya sunucu tarafı sayfalama alternatifi değildir. Varsayılan ızgara nedensel bir sıralama değil, deterministik bir başlangıç yerleşimidir. Koordinat sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçülmüş yerleşim katmanını paylaşır. Yinelenen katılımcılar dahil her sıralı görünüm, tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri alt satıra kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzak konumlandırır. Kaydırılan etiketlerin kendi yol orta noktalarına giden noktalı bir kılavuz çizgisi vardır. Yerleşim, ölçülen geometri için deterministiktir; küresel olarak en küçük bir yerleşim olduğunu iddia etmez veya konum üzerinden anlamsal öncelik kodlamaz.

Yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde bileşen yerleşimi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdırma denetimi düğüm sınırları dışındaki etiketleri de kapsar; sonraki düzenlemeler kullanıcının görünüm penceresini korur. Kabul edilen tüm kenarlar bağlı kalır; böylece görünüm penceresi kırpması (viewport culling) rolleri sessizce atamaz veya yerleşimlerini değiştiremez. `visibleBudget`, kabul edilen ilinti (incidence) izdüşümünü sınırlamaya devam eder. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgi seçin; aranabilir dizin klavye alternatifi olarak kalır. Odağı koruyarak iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` modülündeki `useKnowledgeNavigation` kancasını kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, mevcut Tiptap/ProseMirror yığınını genişleterek uyumsuz bir ikinci belge modelinden kaçınır. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sağlar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sunar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri otomatik olarak daha hızlı değildir. Seçilen yol, Prism'in konak uygulama sahipliğindeki MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında tutar. Tiptap'ın [performans rehberi](https://tiptap.dev/docs/guides/performance), işlem (transaction) aboneliklerini ve izole React işlemesini şekillendirmiştir.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. [Performans rehberi](https://reactflow.dev/learn/advanced-use/performance), kararlı düğüm bileşenlerini, önbelleğe alınmış (memoized) projeksiyonları ve sınırlı görünümleri şekillendirir. Cytoscape veya Sigma gibi Canvas ya da WebGL işleyiciler, gerçek ölçek ölçüldükten sonra toplu genel bakışlar için konak düzeyinde olası seçenekler olarak kalır. Mevcut bileşen, sınırsız bir milyon düğümlü tuval veya anlamsal bir çıkarım motoru değildir. Her iki bileşen de uygulama sahipliğindeki etiketleri, verileri, politikaları ve uzantı kayıt defterlerini destekler; hiçbiri belirli bir alan (domain) arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık Tiptap/ProseMirror çekirdeği üzerine bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili, bir depolama biçimi veya kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık konak protokolleri gerektirir ve blok kontrolleri tarafından ima edilmez. Tarayıcı kabul paketi gerçek sürüklemeyi, klavye hareketini, dar koyu düzenleri, erişilebilirliği ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği beforeinput-animasyon-karesi zamanlamalarını kaydeder; bunlar saha INP'si veya en hızlı düzenleyici iddiası değil, yerel tanılama ölçümleridir.

### Dışa aktarılan ek bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri kümesi; rota kapsamlı tutmak için alt yolu üzerinden içe aktarın) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Seçici arama kataloğu olmadan tek emoji glifi işleyicisi |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama gramerleri olmadan arındırılmış Markdown + HTML işleyicisi (tembel yüklenen KaTeX için `math` desteğine sahiptir) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | En-boy oranlı görseller ve erişilebilir avatar/afiş işlem düğmeleri (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan izole dosya yükleme form alanları |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` için `sm` altında yeniden kullanılabilir mobil alt sayfa stilleri |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Simgeleri ve silme kontrollerini daraltmadan boşluksuz uzun etiketleri satıra saran isteğe bağlı chip stil yardımcısı |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` metin akış şeması izin listesiyle bağımsız Mermaid diyagram bloğu |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre kontrolleri etrafında öncelik sıralı, çakışmayan harita etiketi yerleşimi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur yapılandırılmış TipTap görünümü |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Belirgin SVG şekillerine sahip, erişilebilir ortak aralıklı sayısal karşılaştırma tablosu |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak korumalı, erişilebilir opak imleç (opaque-cursor) sayfalama çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Sunucudan bağımsız kesin ondalık ve coin tutarı biçimlendirme yardımcıları (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React veya MUI olmadan sunucudan bağımsız güncelleme izleyicisi fabrikası |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve üzerine gelme duyarlı kaydırma oklarına sahip CSS scroll-snap yatay öğe rayı |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ipucuyla `later` → `soon` → `urgent` → `overdue` durumları arasında geçiş yapan yerel ayar duyarlı geri sayım durum chip'i |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Düzeni koruyan yükleme durumuna sahip daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Kontrollü/kontrolsüz akordeon durum yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Zorunlu (imperative) sınır tetikleyici ve yığın çerçevesi ayrıştırma yardımcıları |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown spoiler eklentisi ve HTML↔Markdown dönüştürme yardımcıları |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Özelleştirilebilir TipTap araç çubuğu temel bileşenleri ve uzantıları |

## İsteğe bağlı bileşen içe aktarımları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları üzerinden içe aktarır. Yayınlanan derlemede her giriş hem JavaScript hem de tür bildirimlerini içerir; böylece uygulamalar haritaları veya zengin metin düzenleyicilerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (artı `content-renderer`, `knowledge-graph`, `map`, `research` ve `research-editor` için özel `*/styles.css` stil sayfası alt yolları).

`PrismProvider` ve çekirdek kancaları için `@omnitron-dev/prism/core` (veya `stylis-plugin-rtl` olmayan sabit LTR uygulamalar için `@omnitron-dev/prism/core/ltr`), hafif MUI v9 temel bileşenleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, düzen bileşimi için `@omnitron-dev/prism/layouts`, depolar (stores) için `@omnitron-dev/prism/state`, RPC ve kimlik doğrulama korumaları için `@omnitron-dev/prism/netron` ve istemci arayüzü bağımlılıklarından kaçınırken sunucudan bağımsız `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` kullanın. Kök paket (root barrel) uyumluluğunu korur, ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı bir kontrol sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulan tam sayfa bileşimler
- [Düzenler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema güdümlü formlar
- [Kancalar kataloğu](./hooks-catalog.md) — tüm 55 React kancası
- [Tema](./theme.md) — renkler, tipografi, koyu mod
