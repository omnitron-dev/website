---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşenler kataloğu"
description: "Prism içindeki widget'lar için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "3abe5bbd711c4523"
---

# Bileşenler kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Source code** bölümünü açın.
Bu başvuru kılavuzu, JavaScript devre dışı bırakıldığında da erişilebilir kalır.

| Görev | Git |
| --- | --- |
| Bir hatayı açıklamak veya ilerlemeyi göstermek | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunmak | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunmak | [Veri gösterimi](#data-display) |
| Ekranlar arasında geçiş yapmak | [Gezinme](#navigation) |
| Girdi toplamak | [Formlar](#input--form) |
| Bir sayfayı düzenlemek | [Yerleşim yardımcıları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Bir belge çalışma alanı oluşturmak | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [bloklar](./blocks.md) sayfasını kullanın.
Bir bileşeni entegre etmeden önce [içe aktarma yollarını](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog)
kontrol edin.

## Durum ve geri bildirim {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Bu örnek geçerli bir durumda başlar. `FormAlert` bileşenini incelemek için
**Show validation error** seçeneğini seçin; gösterilen mesaj bu örneğe aittir.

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
| `icon` | `ReactNode \| false` | (türetilir) | Geçersiz kılma (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini gösterir |

**`<FormAlert>`**, **satır içi** form hataları için standart yüzeydir —
toast/snackbar geçici arka plan olayları için ayrılmıştır. Varsayılan olarak
`severity="error"` değerini alır; mesajı **children** olarak iletin
(`error` prop'u yoktur). `react-hook-form` ile birlikte kullanın:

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
bir izleyici oluşturun ve bildirimini yönlendiricinin (router) üstünde render edin.
Okuyucu (reader) uygulamanıza aittir. Bu örnekte sunucu `/build.json` adresinde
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
bekletmeyi (hold) açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç
noktası kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her durumu nasıl
göstereceğinize karar verin.

| Anlık Görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsü de budur. |
| `scheduled` | Engelleyici olmayan bir duyuru | Epoch milisaniyesi cinsinden isteğe bağlı `checkAt`, başka bir okuma ister. Bu zamana ulaşılması bekletme başlatamaz. |
| `holding` | Zorunlu `title` içeren bir modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinin ardından `updates.hold(data)`. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` sunun. |
| `available` / `load-error` | Sizin sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya Vite ön yükleme hatası. Tek başına bir kaynak hatası güncellemeyi kanıtlayamaz. |

`useUpdateMonitor` gözlemciyi kendi bileşeniyle birlikte başlatır ve serbest bırakır.
Varsayılan aralıklar normalde 60 saniye, engellendiğinde ise 5 saniyedir.
Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya çevrimdışı sekmeler yoklamayı
durdurur ve geri dönüldüğünde tekrar kontrol eder. Başarısız bir okuma tek başına
bekletmeyi kaldıramaz. Formu modalın arkasında bağlı (mounted) tutun. Escape ve
arka plan (backdrop) tıklamaları modalı kapatamaz. İzleyici hiçbir zaman sekmeyi
yeniden yüklemez veya bir kullanıcı işlemini yeniden denemez.
React veya MUI'yi dahil etmeden erken bir önyükleme (bootstrap) modülünde veya
sunucudan bağımsız kodda izleyiciyi başlatmak için `createUpdateMonitor` işlevini
(ve `UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`
türlerini) `@omnitron-dev/prism/update-monitor` üzerinden içe aktarın — bu yol,
`useUpdateMonitor` ve `UpdateNotice` bileşenlerini UI girişinde tutarken
`@omnitron-dev/prism/components/alert` ile birebir aynı fabrikayı dışa aktarır.
[Console'un başarısız olan bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` ayrıca Console ve işbirliğine dayalı
araştırma çalışma alanları tarafından kullanılan, klavyeyle erişilebilir bir
bildirim iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa aktarır.
İletişim kutusunun açılması öğeleri hiçbir zaman otomatik olarak okundu olarak
işaretlemez; ana uygulama yetkilendirilmiş, sayfalandırılmış `items: NotificationCenterItem[]`,
`unreadCount`, `unreadOnly` filtre durumu, `onOpenItem`, `onMarkRead` ve isteğe
bağlı `onMarkAllRead` geri çağırmalarını sağlar.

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

Geçici genel bildirimler. `<PrismProvider>` otomatik olarak bir snackbar ana
taşıyıcısı bağlamaz — `useSnackbar()` işlevini çağırmadan önce uygulamanızı
(`@omnitron-dev/prism/components/snackbar` veya `@omnitron-dev/prism` içinden
gelen) `<SnackbarProvider>` ile sarmalayın:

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

`useSnackbar()` ayrıca `success` / `error` / `warning` /
`info` / `close` kısayollarını da sunar. `<SnackbarProvider>` üzerinde
`defaultDuration`, `defaultPosition`, `maxSnackbars` ve `sx` özelliklerini yapılandırın.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` denetimli (controlled) bir bileşendir — `open` /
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

`onConfirm` eşzamansız (async) olabilir — çözümlenirken bir döndürücü (spinner)
göstermek için `loading` iletin. Ayrıca bir `<DeleteDialog>` ön ayarı da dışa
aktarılır. Masaüstü, `fullScreen` ve `scroll="body"` davranışlarını değiştirmeden
`sm` altında bir alt sayfa (bottom sheet; `90dvh`'ye kadar, safe-area ve
`env(keyboard-inset-height)` duyarlı, kaydırılabilir içerikli ve satır saran
eylemli) render etmek için `<ConfirmDialog>` veya `<DeleteDialog>` üzerinde
`mobileSheet` (varsayılan `false`) iletin — ya da `@omnitron-dev/prism/components/confirm-dialog`
içinden dışa aktarılan `mobileDialogSheetSx` yardımcısını özel bir MUI
`<Dialog scroll="paper" sx={mobileDialogSheetSx}>` bileşenine uygulayın.

Kanıtlar kaydırılırken başlığın ve karar düğmelerinin görünür kalması gereken
uzun operasyonel incelemeler için `@omnitron-dev/prism/components/confirm-dialog`
ayrıca `<ReviewDialog>` bileşenini de dışa aktarır:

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
çıkıştan sonra odak `useOverlayFocusReturn` aracılığıyla tetikleyiciye geri döner.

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

Prism tema entegrasyonuna sahip standart MUI ipucu (tooltip). Tek bir
alt öğeyi sarmalayın (fragment değil).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı (viewport) yükleme çubuğu — tipik kullanımı Suspense geri dönüşüdür:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden render etmek için `portal` iletin veya ilerleme göstergesini
`slots.progress` / `slotProps.progress` aracılığıyla geçersiz kılın.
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

`<Skeleton>` bileşeni MUI'nin Skeleton bileşenini (`variant`: `text` /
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

`illustration` ve `icon` her ikisi de `ReactNode` alır (yerleşik
adlandırılmış çizimler yoktur). `icon` dairesel renkli bir sarmalayıcı
içinde render edilir; `illustration` olduğu gibi render edilir.
`SearchEmptyContent` ve `LoadingEmptyContent` hazır ön ayar
varyantlarıdır.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="tr" />

`fallback` tek bir `FallbackProps` nesnesi alır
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

Eşzamanlı render hatalarını yakalar. Eşzamansız / olay işleyici
hatalarını yakalamaz — bunlar genel pencere hata işleyicilerinden geçer.
Yerleşik hata ekranını (geliştirme modu yığın ayrıntılarıyla birlikte)
kullanmak için `fallback` prop'unu atlayın.

Outlet etrafına bir rota sınırı yerleştirin ve kalıcı düzenleyicileri bunun
dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa, sınır geri
dönüşü bir kez gösterir. Anahtarlarda yapılacak sonraki bir değişiklik, halihazırda
görünür olan geri dönüşü sıfırlar. Bu, aynı güncelleme sırasında başarısız olan
rotanın yeniden denenmesini önler.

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

`CountdownRing` bir süre için değil, bir **son teslim zamanına** (`Date` veya ISO
dizesi) doğru geri sayar: yeniden bağlanmaya (remount) ve arka plana alınan bir
sekmeye dayanır; süre tabanlı bir zamanlayıcı ise her iki durumda da yanılır.
`totalMs` yalnızca dolu kesir için paydadır — atlandığında halka dolu başlar.
`warningThresholdMs` altında `warningColor` rengine, son teslim zamanı geçtikten
sonra `expiredColor` rengine geçer.

## Veri gösterimi {#data-display}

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

`StatCard`, `label` ve `value` (her ikisi de zorunlu) ile birlikte
`change` (yönüyle birlikte render edilen bir yüzde), `icon`,
`color`, `subtitle` ve `loading` alır. `Omit<CardProps, 'children'>` türünü
genişletir; bu nedenle `title` geçerli bir prop'tur — `Card` bileşeninden
miras alınır — ancak bu *kart başlığıdır*, istatistik değildir. `title` ve
`total` verilen bir kutucuk, altında boş bir istatistik bulunan bir başlık
render eder; bu yüzden yanlış eşleşme ilk bakışta bozuk görünmez. Dar
kapsayıcılarda `StatCard` satır içi bir kapsayıcı sorgusu (`containerType: 'inline-size'`,
`icon` sağlandığında `containIntrinsicInlineSize: '12rem'`) kullanır: metin
sütunu temiz bir şekilde kaydırılır (`minWidth: 0`, `overflowWrap: 'anywhere'`),
yükleme iskeletleri `maxWidth: '100%'` ile sınırlandırılır ve dekoratif `icon`
sarmalayıcısı (`aria-hidden="true"`) `10rem` altında otomatik olarak gizlenir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart başlığı |
| `subheader` | `ReactNode` | — | Kart alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst başlık yuvası |
| `actions` | `ReactNode` | — | Alt bilgi eylemleri satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu kaldır |

Card, MUI'nin `Card` bileşenini genişletir; bu sayede MUI prop'ları (`onClick`, `elevation`,
`sx`, …) doğrudan aktarılır. `CardSection` ve `StatCard` da dışa
aktarılır. Kartlar genellikle bir `<Grid>` içinde düzenlenir — `<Card>`
tek başına yerleşimi yönetmez.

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
| `src` | `string` | — | Görsel URL'si; baş harflere geri döner |
| `name` | `string` | — | Baş harfler + alt metin için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayı) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Geri dönüş **belirlenimcidir** — aynı ad her zaman aynı rengi ve baş harfleri
üretir, böylece kullanıcılar fotoğrafları olmadan bile görsel olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"` kullanın).
Bir sayı katmanı için (`count` / `max` ile) `<CountBadge>` yardımcısı daha
ergonomiktir; `<StatusDot>` ise tek başına bir durum noktası render eder:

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
`variant="dot"` sayı olmadan renkli bir nokta gösterir.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="tr" />

Düşük seviyeli tablo bileşeni. Çoğu uygulama tablosu için filtreleme, sıralama, sayfalama ve satır aksiyonları ekleyen
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya
(`components/admin-filters` altından yeniden dışa aktarılan) `<AdminDataTable>` bileşenini tercih edin.

`<Table>` yapılandırma odaklıdır — `columns` + `data` geçin (MUI tarzı bir `<TableRow>` / `<TableCell>` kompozisyonu değildir):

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

Prism 0.4.13 sürümünden itibaren, her kaydı tanımlayan sütunda `rowHeader: true` ayarını yapın. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece ekran okuyucu başka bir sütundaki ölçümü okurken kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — geçerli sayfadaki her grup için etiketli bir `<tbody>` oluşturur; seçilemeyen `data-group-header` satırları `TableViewport` ok tuşu gezinmesi tarafından atlanır, sayfalama sayımlarının dışında tutulur ve satır geri çağrımlarında orijinal sayfa indekslerini korur)
ve `loading` prop'larını da destekler (bkz. `TableProps`). Hem `Table` hem de `AdminDataTable`, yerelleştirilebilir bir `scrollLabel` ile sınırlandırılmış, klavye ile odaklanabilir `TableViewport` kullanır.
Sayfalama kaydırma bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar;
`maxHeight` satırları sınırlar. Sabit (sticky) başlık hücreleri opak bir tema yüzeyi kullanır.
`onRowClick` özelliğine sahip satırlar, satırın kendisi odaklandığında Enter ve Space tuşlarını kabul eder;
iç içe kontrollerden gelen klavye olayları ise orijinal davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu kullanın.
`AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için `ColumnDef.minWidth` kabul eder. Bileşenlerle oluşturulmuş bir MUI tablosu için aynı viewport'u doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. `TableViewport` yalnızca kaydırma bölgesini sağlar; satır verisi, sıralama veya ikinci bir sayfalama uygulaması sağlamaz.

Ekran okuyucu kullanıcılarının ve gören okuyucuların görsel işaretçilerin yanında kesin değerlere ihtiyaç duyduğu ortak aralıklı sayısal karşılaştırmalar için `@omnitron-dev/prism/components/table`
(ayrıca `@omnitron-dev/prism/components` ve kök paketten de yeniden dışa aktarılır) `ComparisonScale` bileşenini (`ComparisonScaleProps` ve `ComparisonScaleRow` ile birlikte) dışa aktarır:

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

`ComparisonScale`, satır başlıkları, dekoratif bir SVG nokta grafiği izi (`aria-hidden="true"`) ve `<bdi>` değerleri içeren yerel bir `<table>` oluşturur. Her satır dört farklı işaretçi şeklinden birini (`'circle' | 'square' | 'diamond' | 'triangle'`) kullanır;
`0` aralığın başlangıcında konumlanır, `null` işaretçi olmadan `missingLabel` (varsayılan `'—'`) değerini gösterir ve geçersiz sınırlar, yinelenen kimlikler, desteklenmeyen şekiller veya aralık dışı değerler `RangeError` fırlatır.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (ayrıca
`@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` ve `@omnitron-dev/prism` altından yeniden dışa aktarılır); eski satırların ve erken toplamların sorgu veya yetkilendirme değişiklikleri arasında asla sızmaması için açık okuma durumu ayrımına sahip, `TableViewport` üzerine inşa edilmiş sunucu taraflı sayfalanabilir, sıralanabilir ve seçilebilir bir yönetim tablosu sunar.

| Durum | Prop'lar | İşlenen davranış |
| --- | --- | --- |
| İlk okuma veya kapsam değişikliği | `loading={true}` (`refreshing` üzerinde önceliğe sahiptir) | Tabloda `aria-busy="true"` ayarlar, meşgul tablonun dışında bir `role="status"` etiketi (`loadingLabel`, varsayılan `'Loading data…'`) işler, `aria-hidden` iskelet satırları gösterir ve önceki satırları, `loadError`, `renderExpanded`, `bulkActions` ve `TablePagination` bileşenlerini gizler (erken `0–0 of 0` toplamlarını bastırır). |
| Aynı yetkili sayfanın yenilenmesi | Onaylanmış `data` ile `refreshing={true}` (`loading={false}`) | `aria-busy="true"` ayarlar, tablonun dışında `refreshingLabel` (varsayılan `'Refreshing data…'`) duyurur, mevcut satırları ve aralığı salt okunur olarak görünür tutar, sıralamayı, seçimi, `TableViewport` klavye gezinmesini ve sayfalamayı devre dışı bırakır, `bulkActions` ve kısmi `loadError` alanlarını gizler, `<tbody>` üzerinde `inert` ayarlar ve hücrelerin veya genişletilmiş satırların içindeki **React portal**'larından gelen işaretçi, tıklama, değişiklik, gönderim ve klavye etkinleştirme olaylarını engeller (`Tab` ve `Escape` odak hareketi ve kapatma için etkin kalır). |
| Kullanılabilir satır olmadan yenileme | `data={[]}` ile `refreshing={true}` | Yalnızca `refreshingLabel` durumunu ve `aria-hidden` iskeletlerini işler; `emptyMessage`, `loadError`, sayfalama ve `Previous page` düğmesini gizler. |
| Onaylanmış boş sorgu | `data={[]}`, `total={0}`, `!loading && !refreshing`, `loadError` yok | Sayfalama aralığı olmadan ve etkileşimsiz düz sıralama başlıklarıyla `<EmptyIcon />` ve `emptyMessage` (`role="status"`) işler. |
| Boş sonraki sayfa | `data={[]}`, `total > 0`, `!loading && !refreshing`, `loadError` yok | `paginationLabels.emptyPage` (varsayılan `'No rows on this page'`) duyurusunu yapar ve `page > 0` olduğunda yanıltıcı bir aralık göstermeden odaklanabilir bir `Previous page` düğmesi (`paginationLabels.previousPage`) işler. |
| Okuma başarısız | Boş olmayan `loadError`, `!loading && !refreshing` | `data={[]}` iken: `loadErrorLabels.empty` (`'Could not load this data'`) + hata ayrıntısını gösterir, `emptyMessage` ve sayfalamayı bastırır ve `page > 0` olduğunda `Previous page` düğmesini etkin tutar. `data.length > 0` iken: mevcut satırların üzerinde bir uyarı bandı (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) işler. |

`AdminDataTable` önceki sayfaların dahili bir önbelleğini tutmaz. `refreshing` seçeneğini
**yalnızca** kimliği doğrulanmış kullanıcı, izinler, çalışma alanı,
filtreler, sıralama ve sayfa değişmediğinde etkinleştirin. Bunlardan herhangi biri değiştiğinde, önceki
`data`, `total`, `selectedKeys`, açık satır menülerini ve `loadError` değerini temizleyin,
`loading={true}` ayarlayın ve geçersiz kılınan isteklerden gelen geç yanıtları yok sayın.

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
(renkler, kılavuz çizgileri, ipuçları, yazı tipleri) birleştirir. Ham ApexCharts seçeneklerini
geçirmek yerine her zaman bu hook üzerinden ilerleyin — tema
tutarlılığını korur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana
bileşen barrel'ının dışında tutar. Çizim kütüphanesi tembel (lazy) olarak yüklenir. Sayısal yükseklikler yükleme sırasında grafik alanını rezerve eder; sarmalayıcı flex/grid çalışma alanlarının içinde daralabilir.
İpuçları ve göstergeler, özel CSS değişkeni önekleri dahil olmak üzere etkin temayı devralır. `prefers-reduced-motion`, çağıran taraf etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman etiketleri kullanın. `ChartSeries`; `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` ve
`Array<{ x: string | number; y: [number, number] | null }>` türlerini kabul eder (`rangeBar` ve
`rangeArea` aralıkları için; üst düzey `number[]` ise pie/donut
grafikleri için sayısal kalır). Eksik örnekler için `null` (`y: null`) kullanın; yerine sıfır koymayın veya uzun boşlukları birleştirmeyin. Erişilebilir bir ad (`role="img"`, `aria-label`) ve kesin değerlerin önemli olduğu durumlarda tablo biçiminde bir alternatif sağlayın. Seçim kontrolleri, görselin dışında yer alan ve klavye ile çalıştırılabilen standart düğmeler olmalıdır. `ChartLegends` uzun etiketleri satıra sığacak şekilde kaydırır.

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

Açık/indeks durumunu `useLightbox` ile yönetin, ardından
`getLightboxProps()` dönüşünü `<Lightbox>` bileşenine (`slides`
dizisi alır) yayın. `controller` prop'u yoktur:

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
sayaç, isteğe bağlı indirme/paylaşma düğmeleri.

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

Ekledikleri: `ratio` üzerinden en-boy oranı kapsayıcısı (düzen kayması olmadan),
hata durumunda yedek görüntü (`fallbackSrc` URL'si veya bir `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`,
`fallback` gösterilirken veya `src`/`srcSet` boşken bile işlenir),
varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılır) ve
isteğe bağlı bir yükleme `placeholder`'ı. (Prop adı `aspectRatio` değil
`ratio`'dur.) Kaynak güncellemeleri (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`), alttaki `<img>` öğesini eşzamanlı olarak yeniden bağlayan ve geçersiz kılınan isteklerden gelen eski `onLoad`/`onError` geri çağrımlarını yok sayan dahili bir işleme neslini ilerletir; böylece hızlı `A → B → A` geçişlerinde eski piksel parlamalarını önler.

Etkileşimli avatar veya afiş yükleme/değiştirme yüzeyleri için `@omnitron-dev/prism/components/image` paketinden
(`Image` ve `ImageWithDefault` ile birlikte) `<ImageAction>` bileşenini içe aktarın:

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
`aria-controls`/`aria-describedby`/`aria-haspopup`) içeren tek bir erişilebilir `ButtonBase` içine sarar; herhangi bir kaldırma aksiyonunu
içine etkileşimli öğeler yerleştirmek yerine kardeş düğme olarak tutun.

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

Her etiket `{ id, name, slug, postCount, … }` biçimindedir; bulut, etiketleri
`postCount` ile orantılı olarak boyutlandırır. `variant="list"` bunun yerine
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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinme izi |
| `heading` | `string` | — | İzlerin üzerindeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tutar |
| `backHref` | `string` | — | Başlıktan önce bir geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem alanı |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

Breadcrumb bağlantılarını istemci tarafında tutmak için `linkComponent` (ör. react-router'ın `Link` bileşeni) geçirin. Üst öğelere gerçek hedefler verin ve mevcut sayfayı `href` olmadan bırakın. Mevcut sayfa `aria-current="page"` ile bildirilir. Geri, breadcrumb ve daraltılmış taşma bağlantıları en az `24 × 24` px etkileşimli hedef boyutu uygular. Bu site, hidrasyon öncesinde aktif temada her iki düzeyin de okunabilir kalmasını sağlayan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile eşleşir:

`<Menu>` yapılandırma odaklıdır — `items` (bir `MenuItemDef[]`) geçirin ve
açılma/çapa durumunu `useMenu` hook'u ile yönetin. `<MenuItem>` /
`<MenuDivider>` alt bileşenleri yoktur:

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

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü.
Yapılandırma odaklıdır — bir `data` dizisi geçirin (`<MegaMenuColumn>`
alt bileşeni yoktur). `MegaMenu` (otomatik) veya açıkça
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
`to` + `linkComponent` üzerinden gezinir; `icon` bir `ReactNode`'dur.
`<NavCardGrid>`, sabit bir `columns` sayısı yerine `minTileWidth`
değerine göre otomatik olarak satıra sığdırır:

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

Kenar çubuğu gezinme oluşturucusu. `<DashboardLayout>` bunu
dahili olarak kullanır; tek başına da kullanabilirsiniz:

Her biri isteğe bağlı bir `subheader` ve bir `items` dizisi içeren
bölümlerden oluşan `data` prop'u ile yönetilir (aktif durum
yönlendiriciden otomatik olarak türetilir):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
açık düzen varyantlarıdır.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında gösterilir.
Yönlendiriciden mevcut `pathname` (ve isteğe bağlı olarak `search`)
değerini iletin; bunlar değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100ms), hızlı geçişlerde anlık parlamayı önler.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="tr" />

`<Stepper>` yapılandırma odaklıdır — bir `steps` dizisi geçirin
(ayrı bir `<Step>` bileşeni yoktur):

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

Varsayılan olarak yataydır; yan adım çubuğu için `orientation="vertical"`
geçirin. `StepperActions` + `useStepper` ileri/geri/sıfırlama
bağlantılarını kapsar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. Ya `{ value, label, content }`
nesnelerinden oluşan bir `tabs` dizisi geçirin ya da `<TabPanel>`
alt bileşenlerini birleştirin — `<Tabs>`, sekme şeridini her panelin
`value` / `label` değerlerinden oluşturur ve aktif olanı işler.
`onChange` doğrudan yeni değeri alır.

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

`useTabs` hook'u, bileşen dışında ihtiyaç duyduğunuzda aktif değer
durumunu sizin için yönetir.

Kontrolsüz sekmeler etkin bir öğeyi seçer. Tüm öğeler devre dışıysa aktif
panel olmaz. `value` değeri eksik veya devre dışı olan kontrollü sekmeler
de tüm satır içi panelleri devre dışı bırakır. Salt okunur bir önizleme
veya hidrasyonu bekleyen bir görünüm için, ilk içeriği devre dışı bırakılmış
sekme şeridinin dışında (veya harici bir `panelId` üzerinden) işlerken
seçimi kontrollü `value` ve `onChange` durumunda tutun; sekmeleri
etkinleştirmek bu seçimi aktif hale getirir. `content` atlandığında bir
sekmeyi harici bir panele bağlamak için bir `TabItem` üzerinde `panelId`
geçirin ve sekme şeridinin esnek yuvasını (`action` hariç) `ResizeObserver`
aracılığıyla ölçmek ve eşik değerinin altında bir `NativeSelect` bileşenine
geçmek için `compactBelow` (`Breakpoint | number`) ayarlayın — mod
değişiminde odağı temiz bir şekilde aktarır, `onChange` tetiklemeden seçimi
korur ve panel rollerini `role="region"` olarak değiştirir (kapatılabilir
sekmeler tüm genişliklerde sekme olarak kalır).

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın
ve `onClose(value)` sağlayın. Kapatma simgesi o sekmenin bir parçasıdır ve
sekme odaktayken **Delete** tuşu kapatma ister. Kapatmaya tıklamak aktif
olmayan bir sekmeyi seçmez. `closeDisabled`, seçimi kullanılabilir bırakırken
kapatmayı askıya alır; `closeLabel` yerelleştirilmiş bir erişilebilir ad
sağlar. Aynı seçenekler `TabPanel` alt bileşenlerinde de çalışır. Kapatma
bir istektir: onay ve kaldırma ile birlikte kontrollü modda seçim
sorumluluğu çağırana aittir. Kaldırmanın ardından odak bir sonraki
kullanılabilir sekmeye veya sonuncusu kapatıldığında bir önceki sekmeye
geçer. Tüm sekmeler kaldırıldığında çağıran, oluşturma denetimine veya
başka bir mantıksal sonraki eyleme odaklanmalıdır. Varsayılan sekmeler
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

İçeriği `<ScrollSpyProvider>` içine sarın, izlenen her bölgeyi
`<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinme menünüzü
yönetmek için `useScrollSpy()` hook'undan görünümdeki bölümü
(`activeId`) okuyun. Hepsi bir arada bir `<ScrollSpy items={…}>`
gezinme bileşeni yoktur:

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

`activeId` üzerinden hangi bölümün görünümde olduğunu izler.
Dokümantasyon sayfaları tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi tekrar en üste kaydırır —
yönlendiriciden mevcut `pathname` değerini geçirin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinme sırasında kaydırmayı sıfırlar — yüzen bir "en üste
kaydır" düğmesi değildir. Bunun için `useBackToTop` hook'una bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas bir
işaretçide kaydırma tutamacı boştayken saydamdır ve kapsayıcı üzerine
gelindiğinde veya içeride klavye odağı olduğunda görünür. Görünürlük,
kaydırma alanının boyutunu değiştirmez. Dokunmatik giriş ve zorunlu
renkler modu yerel denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true` değerindedir; kalıcı bir tutamaç
için `autoHide={false}` ayarlayın. `hideScrollbar` kaydırmayı korurken
çubuğu yine de açıkça gizler. Paylaşılan CSS temeli, iç içe taşma
bölgelerine de aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre girdilerden oluşan bir **ad alanıdır** —
tek bir polimorfik `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` vb. bileşenleri kullanırsınız. Her alan, kendisini çevreleyen
react-hook-form `FormProvider` bileşeninden `name` aracılığıyla okuma yapar:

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

Her metin alanı, MUI `TextField` prop'larını genişletir ve ek olarak şunları sunar:

| Prop | Tür | Notlar |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form alanıyla eşlenir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazında react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` bileşeninden miras alınır |

Formu [`<SchemaProvider>`](./forms.md) ile sarmaladığınızda Zod
şema mesajları alanlara aktarılır (i18n duyarlıdır); `rules` ise
alan bazında bu davranışı geçersiz kılar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori yongasıdır (HTML form `<label>` öğesi değildir).
Durum hapları için `color` + `variant` kullanın; `StatusLabel` ve
`BooleanLabel` hazır ön tanımlı varyantlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

İzole giriş noktası `@omnitron-dev/prism/components/label` şeklindedir. Varyantlar
`soft` (varsayılan), `filled`, `outlined` ve `inverted` olarak sunulur. Renkli soft
etiketler kontrastı yalnızca kağıt rengine göre değil, temanın kağıt yüzeyi üzerine
birleştirilmiş yarı saydam dolgularına göre ölçer. Küçük metinler için en az
4.5:1 kontrast sağlayan bir ton seçerler ve gerektiğinde Prism'in genişletilmiş
tonal ölçeğini kullanırlar. Bu yaklaşım, ters çevrilmiş koyu mod tonal rollerine
sahip ön tanımlı ayarları da kapsar. Inverted etiketler karşılaştırma için kendi
beyaz yüzeylerini kullanır.

Renkler temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun tona
sahip olmayan düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen
marka renkleri, anlamsal metin rengine geri döner. `sx` görünümü geçersiz kılabilir;
yüzey veya metin rengini değiştirirken ortaya çıkan kontrastı kontrol edin. Rengin
yanında yazılı bir durum bilgisi bulundurun ve ölçeklendirilmiş görselleştirmelerin
içinde okunabilir metin boyutları kullanın.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="tr" />

Temizleme düğmeli ve debounce destekli arama girdisi:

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

`debounce > 0` olduğunda `onChange`, kullanıcı yazmayı bıraktıktan
belirtilen milisaniye sonra tetiklenir (ham dizeyi alır) — her çağrı noktasında
ayrıca `useDebounce` bağlama zahmetinden kurtarır. Dahili bir temizleme düğmesi
bulunur. `aria-label` girdiyi yer tutucusundan bağımsız olarak adlandırır;
`clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönlendirilen
bir iletişim kutusudur — hook'un dönüş değerini bileşene yayarak geçirin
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
kutusunu yerelleştirmek için `translations` geçirin (iletişim kutusu ilk
açıldığında isteğe bağlı olarak yüklenen `@mui/x-date-pickers` paketi için
`loading`, `loadError` ve `retry` dahil — yükleme sırasında Escape ve İptal
etkin kalır, Uygula alanlar yüklenip doğrulanana kadar bekler ve yükleme hatası
durumunda Yeniden Dene denetimi içeren bir `role="alert"` başlığı görüntülenir).
Ayrıca bir `<DateRangeInput>` bileşeni de (iki alanlı satır içi form; Enter veya
Space tuşuyla iletişim kutusunu açar ve harici `startDate`/`endDate` güncellemelerini
yükleme sırasında bile senkronize eder) dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" türündeki girdiler (TTL'ler, zaman aşımları) içindir. Değer
**saniye cinsinden** bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange`, bir `number | null` (saniye) değeri alır. Birim dizelerini
yerelleştirmek için `labels` geçirin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklı ve arama özellikli ISO 3166 ülke açılır listesidir.
**Varlık içermez (asset-free)** — tüketici `options` listesini (ve
isteğe bağlı olarak bir `getFlagSrc` çözümleyicisini) sağlar; Prism paket içinde
herhangi bir ülke verisi barındırmaz:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Değer ve değişiklik çıktısı, küçük harfli ISO 3166-1 alpha-2 kodudur.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyici ve salt okunur oluşturucudur.
`toolbar` prop'u bir **ön tanımlı ayar** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) veya açık bir
`{ items: [...] }` yapılandırması alır — doğrudan düz bir dizi almaz:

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

Değişiklikler düzenleyici işlemi (transaction) sırasında eşzamanlı olarak iletilir; maliyetli kalıcı kayıt veya önizleme işlemlerine debounce uygulamasını asıl taslak üzerinde değil, barındırıcı katmanında yapın.
Devre dışı araç çubuğu öğeleri `disabled` özelliğini doğrudan `ButtonBase` bileşenine
iletir; böylece kullanılamayan komutlar Tab gezinmesinde atlanır ve etkinleştirilemez;
`useToolbarState`, `canUndo` ve `canRedo` durumlarını bağımsız olarak değerlendirir,
böylece boş bir geri alma yığını yinelemeyi (redo) asla devre dışı bırakmaz.

Bir rotada sözdizimi vurgulama veya düzenleme gerekmediğinde daha küçük paket boyutları elde etmek için:

- Lowlight dil bilgilerini veya dil seçiciyi pakete dahil etmeden aynı araç çubuğu
  ön tanımlı ayarları ve düz düzenlenebilir kod blokları (kod bloğu dil özniteliğini
  koruyarak) için `Editor` bileşenini `@omnitron-dev/prism/components/editor/plain`
  üzerinden içe aktarın.
- Düzenleyici bağımlılıklarını projeye çekmeden salt okunur görüntüleme için
  `TipTapRenderer` ve `registerTipTapNode` öğelerini
  `@omnitron-dev/prism/components/tiptap-renderer` üzerinden içe aktarın.

Depolama biçimi TipTap'in JSON belgesidir — düzenleme ve görüntüleme arasında
taşınabilirdir, tam metin araması için dizinlenebilir ve ham HTML'den daha güvenlidir.
(Oluşturucu dışa aktarımı `TipTapRenderer` şeklindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriklerini görüntülemek için özel giriş noktasını kullanın. İçerik vurgulanmış kod içeriyorsa stil dosyasını uygulama giriş noktasında bir kez içe aktarın. Oluşturucu, aldığı içeriğe göre biçimi otomatik olarak seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları
istemci tarafında tutmak için yönlendirici duyarlı bir `Link` geçirin).

Sözdizimi vurgulama dil bilgileri olmadan Markdown ve arındırılmış HTML oluştururken
`@omnitron-dev/prism/components/markdown-view` üzerinden `MarkdownView` bileşenini
(`MarkdownProps` ile birlikte) içe aktarın — bu bileşen `rehypeRaw` →
`rehypeSanitize` → özel `rehypePlugins` ardışık düzenini çalıştırır;
`embeddedMedia="text"` ve isteğe bağlı `math` desteğini sunar (`$...$`, `$$...$$`,
`\(...\)`, `\[...\]` ifadeleri ve çitli `math`/`latex`/`tex` blokları için KaTeX'i
`@omnitron-dev/prism/components/research/styles.css` ile birlikte tembel yüklerken
`\$5` gibi para birimi değerlerini korur ve panoya kopyalamada temiz TeX kopyalar)
ve `rehype-highlight` paketini hariç tutar (`content-renderer` içindeki `Markdown`,
`MarkdownView` bileşenini sözdizimi vurgulama ile sarmalar ve aynı `math` prop'unu paylaşır).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paletidir. Açık durumunu `triggerKey` (varsayılan `'k'` +
platform meta tuşu) aracılığıyla kendi yönetir — yalnızca `actions` geçmeniz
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

Her eylem `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }` yapısındadır. Başlık + anahtar sözcüklere göre
bulanık eşleme yapar; ok tuşları + Enter ile seçilir; Esc ile kapanır.
Kontrollü mod için `open` / `onOpenChange` geçirin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetim tablolarının üzerinde yer alan filtre araç çubuğudur — `search`,
`select`, `multi-select`, `date-range`, `boolean`, `number-range` filtre
türlerini destekler. Durum merkezlidir: `filters` (`FilterConfig[]`) bildirin,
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

Her filtre `{ key, type, label, options?, … }` yapısındadır. Modül ayrıca
yönetim tablosu yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell`
bileşenlerini de dışa aktarır (veya tam filtre araç çubuğunu ve simge varil
dosyasını rota parçasının dışında tutmak için yalnızca `AdminDataTable` bileşenini
`@omnitron-dev/prism/components/admin-filters/admin-data-table` üzerinden ve
yalnızca `StatusChip` bileşenini `@omnitron-dev/prism/components/admin-filters/status-chip`
üzerinden içe aktarın). Satır seçimi onay kutularını ve seçim duyurularını
yerelleştirmek için `AdminDataTable` üzerinde `selectionLabels`
(`selectAllOnPage`, `selectRow`, `selectedCount`) geçirin. (`<AdminFilters>` adlı
bir dışa aktarım ve yerleşik "görünüm olarak kaydet" özelliği yoktur.) Denetimler
kullanılabilir genişlik içinde alt satıra sarılır. `search` filtresi boş alanı
kullanmak üzere genişler; seçim ve aralık denetimleri taşmadan önce daralır.
Araç çubuğu başına bir adet debounce destekli arama alanı kullanın.

Tarih aralıkları `<key>From` ve `<key>To` değerlerini; sayısal aralıklar ise
`<key>Min` ve `<key>Max` değerlerini saklar. Bir tarih aralığının güncellenmesi,
diğer filtre değerlerini koruyarak her iki ucu tek bir `onChange` çağrısında yayar.
`date-range` girdilerini ve takvim açılır pencerelerini yerelleştirmek için
`<FilterToolbar>` üzerinde `dateRangeTranslations` ve
`dateRangePickerTranslations` geçirin; bir `date-range` girdisindeki filtre bazlı
`placeholder`, paylaşılan tarih aralığı yer tutucusunu geçersiz kılar. Sayısal
sıfır dahil olmak üzere kısmi bir aralık etkin sayılır ve sıfırlanabilir.
`onReset`, barındırıcının kendi varsayılanlarını geri yüklemesine olanak tanır.

## Yerleşim ve yardımcı araçlar {#layout--utility}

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

Sol/sağ yerleşimler için `width`, üst/alt yerleşimler için `height` kullanın (önceden tanımlı bir `size` prop'u yoktur). `variant` prop'u üzerinden sunulan varyantlar:
- `temporary` (varsayılan) — içeriğin üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünür

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın düzeninde bir içerik sarmalayıcısı (tutarlı bölüm `gap` değeri, isteğe bağlı `fill`). Başlık/içerik haritası (breadcrumb) üst bilgisi **oluşturmaz** — üzerine `<Breadcrumbs>` + bir başlık bileşeni yerleştirin veya bir yerleşim kullanın. İçerik haritası için bağımsız `<Breadcrumbs>` bileşenini (yukarıda) kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, mevcut sayfa içindeki başlıklar için ise `DocSectionNav` kullanın. Başka bir sekmede açılabilmesi için her sayfaya kararlı bir ID ve bir `href` verin. Mevcut sayfa ID'sini `activeId` olarak geçin. Yalnızca konuları gruplayan bir bölüm için `children` prop'unu sağlayın ve `href` değerini atlayın.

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

#### Etkinleştirmeden önce mevcut sayfayı geri yükleme {#sidebar-position}

Statik bir Lumen yerleşiminde `DocSidebar`, mevcut sayfa için başlatıcıyı (initializer) otomatik olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir. Kök öğesini kaydırılabilir bir `nav` veya `aside` **içine** yerleştirin. Sunucuda ve istemcide kararlı bir başlık ve ilk öğe ID'si kullanın.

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

Lumen belge başına bir başlatıcı toplar. Klavye odağına, kenar çubuğu içindeki parça (fragment) hedeflerine ve okuyucunun manuel kaydırma konumuna saygı gösterir. Sunucu hook'u, toplayıcı bir oluşturucu (renderer) olmadan veya devre dışı bırakıldığında boş bir nesne döndürür. Betikler devre dışı bırakıldığında bile mevcut bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma tabanlıdır — bir `items` dizisi geçin (`<Accordion.Item>` alt bileşeni yoktur). Varsayılan olarak tek panel açılır; birden fazla panelin açık kalmasına izin vermek için `multiple` prop'unu geçin:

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

Öğe yapısı: `{ id, title, subtitle?, content, icon?, disabled? }`. Kolaylık sağlayan `<SimpleAccordion>` sarmalayıcısı da dışa aktarılır; SSR ve hidrasyon boyunca dıştaki derin bağlantı `id` değerini korurken `AccordionSummary` üzerine deterministik `useId()` tabanlı `id` ve `aria-controls` atar.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü, animasyonlu gradyan kenarlığa sahip bir `Box` olan `AnimateBorder` ile framer-motion özelliklerini tembel yükleyen (lazy-load) bir sağlayıcı olan `MotionLazy` bileşenlerini dışa aktarır (genel bir `<Animate type="fade-up">` giriş sarmalayıcısı yoktur):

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

Bir SVG'yi satır içi olarak yerleştirir ve CSS maskesi aracılığıyla renk uygular (varsayılan olarak `currentColor` kullanır — örneğin `sx` üzerinden bir tema belirteci gibi herhangi bir CSS rengi geçebilirsiniz):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopyalar dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayarlar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayarlar çekmecesi (tema modu, yerleşim, renk ön ayarı). Uygulamayı `<SettingsProvider>` ile sarmalayın, `<SettingsDrawer>` bileşenini bir kez bağlayın ve `useSettingsDrawer` hook'u aracılığıyla açın — `open`/`onClose` prop'larına sahip tek bir `<Settings>` bileşeni yoktur:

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

Durum, Prism ayarlar deposu (`@omnitron-dev/prism/state` içindeki `useSettingsStore`) tarafından desteklenir ve localStorage'da kalıcı olarak saklanır. Çekmece başlığını (paper `aria-labelledby` özelliğine bağlıdır), panel kontrollerini ve tema modu adlarını yerelleştirmek için `<SettingsDrawer>` üzerine `labels` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`) geçin.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişiklik akışını oluşturur (tek bir `<Changelog>` bileşeni yoktur — `<ChangelogEntry>` alt bileşenlerinden oluşan bir `<ChangelogTimeline>` oluşturun):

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

- **Odak yönetimi** — modal ve çekmecelerde `useFocusTrap`, kapanışta `useOverlayFocusReturn` (`@omnitron-dev/prism/core`).
- **Klavye ile gezinme** — menüler, sekmeler, adım göstergeleri (stepper), komut paleti ve lightbox için tam özellikli destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum göstergeleri için `srOnly` stil yardımcısı, `SkipLink` ve `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` tercihine uyar.

Düğmeler, girdi alanları ve seçim kutuları; MUI v9'un kutudan çıktığı haliyle WCAG 2.1 AA uyumlu erişilebilirlik temelini miras alır.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni, altta yatan DOM öğesini standart `ref` prop'u aracılığıyla dışa açar. React 19, `ref` değerini doğrudan prop'lar üzerinden iletir — araya eklenmiş **hiçbir `forwardRef` sarmalayıcısı yoktur** ve bileşeni kullanan çağrı noktalarının da `React.forwardRef` kullanması gerekmez.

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

Zorunlu (imperative) bir tutamaç (handle) dışa açan bileşenler, tutamaç türünü prop arayüzlerindeki `ref?: Ref<HandleType>` alanıyla ekler — çağrı noktasında aynı kullanım kolaylığı sağlanır ve tüketici tarafında `useImperativeHandle` zahmeti ortadan kalkar.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekli bileşenler (`<TextField>`, `<Select>`, `<Autocomplete>`, …) için Prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır. Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` biçimleri geriye dönük uyumluluk için hâlâ çalışır ancak MUI v9 geliştirme modunda kullanımdan kaldırma uyarısı üretir — her kullanım noktasına dokundukça `slotProps={{ input: { … } }}` vb. biçime geçin.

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

Aynı geçiş Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) ve Autocomplete (`componentsProps` → `slotProps`) bileşenleri için de geçerlidir.

## Bileşen içe aktarmaları {#per-component-subpaths}

Aşağıdaki kontroller için bileşen barrel'ını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için özel giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ayrıca dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` içinden dışa aktarılır ve burada ayrı bir başlığı yoktu. Uydurma örnekler yerine gerçek imzalarıyla listelenmiştir — eksik olan bilgi, bunların mevcut olduğudur.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` üzerine kurulu pencereli (windowed) liste. Satırları bağlandıkları anda ölçer; bu sayede **değişken yükseklikler sorunsuz çalışır** ve bir satır kaydırma düzenini bozmadan genişleyebilir. Önbelleğe alınmış satır ölçümlerinin kaydırma işlemleri ve ilgisiz üst bileşen yeniden oluşturmaları boyunca korunması için `getKey` değerini kararlı tutun ve sıralama değiştiğinde yeni bir `items` dizisi geçin. Üst kapsayıcı yükseklikle sınırlandırılmamışsa (örneğin bir Dialog içindeyse) `maxHeight` ayarlayın (otomatik yükseklikli görünüm alanlarının görünür kalması için `'strict'` yerine `contain: 'content'` uygular). `onEndReached`, gerçek kaydırma mesafesini `loadMoreThreshold` değerine göre ölçer ve eşik ziyaret edildiğinde bir kez tetiklenir (eklenen kuyruk menzil içinde kaldığında yeniden tetiklenir) |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara (grid) hücresine sarar |
| `ContentRoot` | stilize edilmiş `div` | İçerik oluşturucunun içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şeride sahip [belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (`content-renderer` içinde) sözdizimi vurgulama ekler; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) vurgulama gramerleri olmadan temizlenmiş (sanitized) Markdown + HTML oluşturur; her ikisi de tembel yüklenen KaTeX için `math` kabul eder |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçici veri kümesini yüklemeden bir setten tek bir emoji (bağımsız alt yol `@omnitron-dev/prism/components/emoji`; Twemoji SVG hata durumu her `native` glif için yalıtılmış kalır) |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak başarısız olduğunda yedek bir simgeye dönen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içinde gösterilen uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki ilkeye bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcı olmadan Snackbar — üzerinde `<PrismProvider>` bulunmayan bir yüzey için |
| `CustomPopover` | `{ … }` | `usePopover()` hook'unun kendisi için oluşturulduğu popover |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayacına sahip üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Bir grafikten bağımsız olarak da kullanılabilen gösterge (legend) satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik biçiminde iskelet yükleyici |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini` gezinme API'sidir ve yukarıda belgelenmiştir. Bunları oluşturan parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir projenin dört ön ayarın kapsamadığı bir gezinme yapısı oluşturabilmesi için dışa aktarılır. Bunlara yalnızca bu durumda başvurun; ön ayarlar erişilebilirlik davranışını hazır olarak taşır.

### Diğer sayfalarda {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` bileşenlerinin kendi sayfası vardır: [Haritalar](./maps.md). `Field.*` girdi bileşenleri [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tiplenmiş belge → React yolu ekler (ve Mermaid dışı motorları kaynak blokları olarak tutarken Mermaid'i yüklemeden önce katı yalnızca-metin akış şemalarını kabul etmek için `embeddedMedia?: 'inline' | 'text'` özelliğini destekleyen bağımsız `ResearchDiagram` bileşenini dışa aktarır). `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapaları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hattını ve tanılamaları döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için bir `mermaid` kod bloğu ve kayıtlı bir bileşen (widget) için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` içeren `:::tabs` yönerge sözdizimini kullanır. Özel bileşenler (widget'lar), açık ve sürümlenmiş prop doğrulamasına sahip sıradan, barındırıcıya ait React bileşenleridir. Kaynak, JavaScript içe aktaramaz, bileşen kaydedemez veya erişim veremez. Kayıt defterleri işlem genelindeki duruma değil, her belgeye ayrı ayrı aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini dışa açar; mevcut global kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar kaynak tanılamalarıyla birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kendi kaynağını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven modu devre dışı bırakılmış ve genişletme/boyut sınırlarıyla çalışır. Mermaid kaynağı işleyici yapılandırmasını değiştiremez; işlenen SVG temizlenir ve sayfaya belge tarafından kontrol edilen CSS eklemeden yerleşim stillerini koruyarak yalıtılmış bir SVG görseli olarak görüntülenir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görsel sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınarak işlenir. Diyagramlar doğal genişliklerine kadar ortalanır ve yatay kaydırma başlamadan önce dar ekranlarda %75'e kadar küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` içinden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` yardımcılarını yeniden kullanabilir. Açık `{#id}` başlık çapaları, ad alanlı parça bağlantıları ve Docusaurus tarzı belirtme kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, fazladan iki nokta üst üste içeren iç içe belirtme kutuları, eşleşmeyen harfi harfine açılışlar, kod/matematik/ham HTML içindeki bozulmamış kod blokları ve tam bir HTML yorumunun veya basit eşleşmiş `<div>` etiketinin hemen ardından gelen belirtme kutuları) kullanan içerikleri işlerken `sourceProfile="docusaurus"` parametresini geçin. Güvenilmeyen veya özel mesajların işlenmesinde, `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown` ve `@omnitron-dev/prism/components/markdown-view` içindeki `MarkdownView`, sıradan bağlantıları tıklanabilir tutarken görsel açıklamalarını göstermek için `embeddedMedia="text"` özelliğini destekler. Kaynak/AST/blok/kenar sınırları yalnızca kabul edilen girdiyi sınırlar, **çalışma süresini değil**: Mermaid tarayıcının ana iş parçacığında çalışır. Barındırıcıya ait bileşenler (widget'lar), barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu işleyici yalnızca sunum sağlar; kanıt denetimi veya alana özgü kanıt semantiği sunmaz. Değişmez revizyon kimliği, özet doğrulama, yetkilendirme ve yayınlama sorumluluğu barındırıcıya aittir. Bilinmeyen veya başarısız olan bloklar, başarılı doğrulama gibi görünmek yerine kaynaklarını korur.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Tiptap/ProseMirror ile `ResearchDocument` ile aynı Markdown, matematik, diyagram ve bileşen (widget) sözleşmesini kullanan blok odaklı bir bilimsel düzenleyici.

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

`initialSource` kasıtlı olarak yalnızca başlangıç değeridir; her tuş vuruşunda güncellenen kontrollü bir dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça çözümlerken React `key` değerini değiştirin. `onChange`, eşzamanlı ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi gecikmeli (debounced) bir güncellemeyi beklemez. Dahili ProseMirror JSON'ını değil, döndürülen Markdown'ı kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri, çakışmalar ve iş birliği barındırıcının sorumluluğundadır.

| Prop | Amaç |
| ---- | ------- |
| `initialSource` | Başlangıç Markdown'ı. Değişmemiş bloklar için özgün kaynak korunur. |
| `onChange` | İşlem (transaction) anlık görüntüsü; tüm uygulamanın yeniden işlenmesini önlemek için en son anlık görüntüyü bir ref içinde tutun. |
| `ref` | `getSnapshot()` ve `focus()`. |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluğu sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık, kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok tarifleri. |
| `blockControls` | Tek bir bağlamsal blok kenar boşluğu gösterir (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Tema uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir bir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı bileşenler (widget'lar) ve desteklenmeyen sözdizimleri, bilimsel önizleme ve kaynak iletişim kutusuyla birlikte kaynağı atomik bloklar olarak korur. Bağlamsal kenar boşluğu, üzerine gelinen veya seçilen blokta ekleme seçeneği ve bir blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı kısayolu, işaretçi olmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, güncel olmayan kimlikleri reddeder ve imleci taşınan paragrafın içinde korur. Her ayrık blok işlemi, bitişik yazma işlemlerinden ayrı bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar boşluğu bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri (span) ve bütçeyi aşan işlemler sessizce düzleştirilmez veya kırpılmaz, reddedilir; bir ProseMirror filtresi bir belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası yükseltir ve kullanıcının girdisini bozmadan iletişim kutusunu açık tutar.

Dokunulmamış bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen desteklenen bloklar Markdown kaçış karakterleriyle serileştirilir. Bu, her düzenlemeden sonra **birebir bayt koruma iddiası değildir**: HTML pano aktarımı sıradan Markdown'ı kurallı biçime dönüştürebilir. Formül atomları, opak bilimsel kaynak ve desteklenen biçimlendirmeler korunur. Başvuru tarzı bağlantılar, hizalanmış tablolar ve bilinmeyen yapılar, yıkıcı bir şekilde yaklaştırılmak yerine kaynak blokları olarak kalır. Oturum blok kimlikleri kararlı yayın veya alıntı kimlikleri değildir; değişmez sürüm kimliğini ve kaynak konum belirleyicilerini uygulamanın modelinde tutun.

Bilimsel önizlemeler görünüm alanına yaklaşıldığında etkinleştirilir. React her işlem için üst belgeyi yeniden işlemez; değişmemiş blok serileştirmesi değişmez ProseMirror düğümüne göre önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belge boyutuyla orantılı maliyetlere sahiptir ve React düğüm görünümlerinin bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı olarak ölçün; sabit zamanlı düzenleme veya keyfi belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tiplenmiş bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki, sıralı ve adlandırılmış girdi ve çıktı görünümlerine sahip birinci sınıf bir düğümdür; ilişkisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi doğrulamaz (sertifikalamaz). İlişkinin bir alıntıyı, hipotezi, türetmeyi veya başka bir ilişkiyi temsil edip etmediğini barındırıcı belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan başvuruları reddeder. Varlık ve ilişki kimliklerinin bağımsız ad alanları vardır.

| Prop | Amaç |
| ---- | ------- |
| `data` | Varlıklar ve ilişkiler içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılamalar. |
| `onSelect` | Temizleme dahil olmak üzere varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrasındaki görsel koordinatlar; anlamsal bir grafik mutasyonu değildir. |
| `renderDetails` | Seçili nesne için barındırıcı denetçisi. |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki minimum tuval alanı boşluğu; varsayılan 8. |
| `edgeLabelMaxWidth` | Satır kaydırmadan önceki maksimum etiket genişliği, tuval birimi cinsinden; varsayılan 240. |
| `className`, `sx` | Biçimlendirme ve tema entegrasyonu. |

Aranabilir dizin ve harita aynı seçimi paylaşır. Genişlet denetimi, seçimi ve yerleşimi korurken iletişim kutusu erişilebilir adını görünür grafik başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt iletişim kutusunu kapatır ve klavye odağını genişlet düğmesine geri döndürür (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve liste görünümü, uzamsal gezinmeye alternatifler sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü, dışarıda bırakılan ilişkileri açıkça bildirir. Büyük bir grafik, kullanıcının bir komşuluk seçtiği bir dizinle başlar; bu görünümde bulunmayan bir kenar, ilişkinin olmadığı anlamına gelmez. Yalnızca yetkilendirilmiş verileri geçin: bu sunum bütçesi bir erişim kontrolü, depolama sınırı veya sunucu taraflı sayfalama yerine geçmez. Varsayılan ızgara nedensel bir sıralama değil, deterministik bir başlangıç yerleşimidir. Koordinat sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçülmüş yerleşim katmanını paylaşır. Yinelenen katılımcılar dahil her sıralı görünüm, tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzak konumlandırır. Kaydırılan etiketlerin kendi yol orta noktalarına uzanan noktalı bir kılavuz çizgisi bulunur. Yerleşim, ölçülen geometri için deterministiktir; küresel olarak en küçük yerleşimi iddia etmez veya konum üzerinden anlamsal öncelik kodlamaz.

Bileşen; yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde yerleşimi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdır denetimi düğüm sınırlarının dışındaki etiketleri de kapsar; sonraki düzenlemeler kullanıcının görünüm penceresini korur. Görünüm alanı kırpmasının rolleri sessizce atamaması veya yerleşimlerini değiştirmemesi için kabul edilen tüm kenarlar bağlı kalır. `visibleBudget` kabul edilen insidans projeksiyonunu sınırlamaya devam eder. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgiyi seçin; aranabilir dizin klavye alternatifi olarak kalır. Odağı korurken iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içinden `useKnowledgeNavigation` kancasını kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, ikinci bir uyumsuz belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sağlar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sunar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri otomatik olarak daha hızlı değildir. Seçilen yol, Prism'in konak uygulama tarafından sahiplenilen MUI tasarımını, Markdown korumayı ve bilimsel işlemeyi tek bir sözleşme altında tutar. İşlem abonelikleri ve izole React işlemesi konusunda Tiptap'ın [performans rehberinden](https://tiptap.dev/docs/guides/performance) yararlanılmıştır.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. React Flow'un [performans rehberi](https://reactflow.dev/learn/advanced-use/performance); kararlı düğüm bileşenleri, önbelleğe alınmış (memoized) projeksiyonlar ve sınırlandırılmış görünümler için temel alınmıştır. Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri, gerçek ölçek ölçüldükten sonra toplu genel bakışlar için konak düzeyinde olası seçenekler olmaya devam etmektedir. Mevcut bileşen, sınırsız bir milyon düğümlü tuval veya anlamsal bir akıl yürütme motoru değildir. Her iki bileşen de uygulama tarafından sahiplenilen etiketleri, verileri, politikaları ve uzantı kayıt defterlerini destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık Tiptap/ProseMirror çekirdeği üzerinde bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya bir kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık konak protokolleri gerektirir ve blok kontrolleri tarafından ima edilmez. Tarayıcı kabul paketi gerçek sürüklemeyi, klavye hareketini, dar koyu düzenleri, erişilebilirliği ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği beforeinput-to-animation-frame zamanlamalarını kaydeder; bunlar yerel tanılama ölçümleridir, saha INP değeri veya en hızlı düzenleyici iddiası değildir.

### Dışa aktarılan ek bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri kümesi; rota kapsamında tutmak için alt yolu üzerinden içe aktarın) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Seçici arama kataloğu olmadan tekil emoji glif işleyicisi |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama gramerleri olmadan temizlenmiş (sanitized) Markdown + HTML işleyicisi (gecikmeli yüklenen KaTeX için `math` destekler) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | En-boy oranlı görseller ve erişilebilir avatar/afiş eylem düğmeleri (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan izole dosya yükleme form alanları |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` için `sm` kırılımının altında yeniden kullanılabilir mobil alt sayfa (bottom-sheet) stilleri |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Simgeleri/silme kontrollerini küçültmeden uzun boşluksuz etiketleri kaydırmak için isteğe bağlı çip stili yardımcısı |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` metin akış şeması izin listesine sahip tek başına Mermaid diyagram bloğu |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre kontrolleri etrafında öncelik sıralı, çakışmayan harita etiketi yerleşimi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur yapılandırılmış TipTap görünümü |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Farklı SVG şekillerine sahip erişilebilir, ortak aralıklı sayısal karşılaştırma tablosu |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak korumalı, erişilebilir opak imleç (opaque-cursor) sayfalama çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Sunucudan bağımsız kesin ondalık ve coin miktarı biçimlendirme yardımcıları (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React veya MUI olmadan sunucudan bağımsız güncelleme izleyicisi fabrikası |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve üzerine gelmeye duyarlı kaydırma oklarıyla CSS kaydırma kilitlemeli (scroll-snapped) yatay öğe şeridi |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ipucuyla birlikte `later` → `soon` → `urgent` → `overdue` durumları arasında geçiş yapan yerel ayara duyarlı geri sayım durum çipi |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Düzeni koruyan yükleme durumuna sahip daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Kontrollü/kontrolsüz akordeon durum yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Zorunlu (imperative) sınır tetikleyici ve yığın çerçevesi (stack-frame) ayrıştırma yardımcıları |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown sürprizbozan (spoiler) eklentisi ve HTML↔Markdown dönüştürme yardımcıları |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Özelleştirilebilir TipTap araç çubuğu ilkelleri ve uzantıları |

## İsteğe bağlı bileşen içe aktarımları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları üzerinden içe aktarır. Her giriş noktası yayımlanan derlemede hem JavaScript hem de tür bildirimlerine sahiptir; böylece uygulamalar harita veya zengin metin düzenleyicilerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ayrıca `content-renderer`, `knowledge-graph`, `map`, `research` ve `research-editor` için özel `*/styles.css` stil sayfası alt yolları).

`PrismProvider` ve çekirdek kancaları için `@omnitron-dev/prism/core` (veya `stylis-plugin-rtl` olmayan sabit LTR uygulamaları için `@omnitron-dev/prism/core/ltr`), hafif MUI v9 ilkelleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, düzen bileşimi için `@omnitron-dev/prism/layouts`, depolar (stores) için `@omnitron-dev/prism/state`, RPC ve kimlik doğrulama korumaları için `@omnitron-dev/prism/netron` ve istemci arayüzü bağımlılıklarından kaçınırken sunucudan bağımsız `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` kullanın. Kök varil dosyası (root barrel) uyumlu kalmaya devam eder; ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı kontrol sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulan tam sayfa birleşik yapılar
- [Düzenler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema odaklı formlar
- [Kancalar kataloğu](./hooks-catalog.md) — 55 React kancasının tamamı
- [Tema](./theme.md) — renkler, tipografi, koyu mod
