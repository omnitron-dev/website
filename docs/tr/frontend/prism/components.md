---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism içindeki arayüz bileşenleri için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "5bbfee8e7783f50d"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Kaynak kodu** bölümünü açın.
Başvuru belgeleri JavaScript devre dışıyken de erişilebilir kalır.

| Görev | İlgili bölüm |
| --- | --- |
| Bir hatayı açıklamak veya ilerleme durumunu göstermek | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunmak | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunmak | [Veri görüntüleme](#data-display) |
| Ekranlar arasında gezinmek | [Gezinme](#navigation) |
| Girdi toplamak | [Formlar](#input--form) |
| Bir sayfayı düzenlemek | [Yerleşim yardımcıları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Bir belge çalışma alanı oluşturmak | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [blokları](./blocks.md) kullanın.
Bir bileşeni entegre etmeden önce [içe aktarmaları](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog)
kontrol edin.

## Durum ve geri bildirim {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Bu örnek geçerli bir durumla başlar. `FormAlert` bileşenini incelemek için
**Doğrulama hatasını göster** seçeneğini seçin; mesaj bu örneğe aittir.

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
| `onClose` | `() => void` | — | Kapatma düğmesini oluşturur |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilir) | Geçersiz kılma (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini gösterir |

**`<FormAlert>`**, **satır içi** form hataları için standart yüzeydir —
toast/snackbar geçici arka plan olayları için ayrılmıştır. Varsayılan olarak
`severity="error"` kullanır; mesajı **children** olarak geçirin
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

Yeni bir derleme geldiğinde düzenleyiciyi bağlı (mounted) tutun. Uygulama
başına bir izleyici oluşturun ve bildirimini yönlendiricinin (router) üzerinde
işleyin. Okuyucu uygulamanıza aittir. Bu örnekte sunucu `/build.json`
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
bekletmeyi (hold) açıkça yetkilendiren veya sonlandıran güvenilir bir durum
uç noktası kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her
durumun nasıl görüntüleneceğine karar verin.

| Anlık durum | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık durumu da budur. |
| `scheduled` | Engelleyici olmayan bir duyuru | İsteğe bağlı milisaniye cinsinden epoch `checkAt` değeri yeni bir okuma ister. Bu zamana ulaşılması bir bekletme başlatamaz. |
| `holding` | Zorunlu bir `title` içeren modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinden sonra `updates.hold(data)` çağrısı. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` seçeneğini sunun. |
| `available` / `load-error` | Sizin sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya bir Vite ön yükleme hatası. Tek başına bir kaynak hatası bir güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi kendi bileşeniyle birlikte başlatır ve
serbest bırakır. Varsayılan aralıklar normalde 60 saniye, engellendiğinde
ise 5 saniyedir. Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya
çevrimdışı sekmeler yoklamayı durdurur ve geri dönüldüğünde yeniden
kontrol eder. Tek başına başarısız bir okuma bir bekletmeyi temizleyemez.
Formu modalın arkasında bağlı tutun. Escape tuşu ve arka plan tıklamaları
modalı kapatamaz. İzleyici hiçbir zaman sekmeyi yeniden yüklemez veya bir
kullanıcı işlemini yeniden denemez.
[Console'ın başarısız bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` ayrıca Console ve ortak çalışma
araştırma çalışma alanları tarafından kullanılan, klavye ile erişilebilir bir
bildirim iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa
aktarır. İletişim kutusunu açmak öğeleri hiçbir zaman otomatik olarak
okundu şeklinde işaretlemez; ana uygulama yetkilendirilmiş, sayfalandırılmış
`items: NotificationCenterItem[]`, `unreadCount`, `unreadOnly` filtre durumu,
`onOpenItem`, `onMarkRead` ve isteğe bağlı `onMarkAllRead` geri çağırmalarını
sağlar.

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

Geçici genel bildirimler. `<PrismProvider>` bir snackbar barındırıcısını
otomatik olarak **bağlamaz** — `useSnackbar()` işlevini çağırmadan önce
uygulamanızı (`@omnitron-dev/prism/components/snackbar` veya
`@omnitron-dev/prism` içinden) `<SnackbarProvider>` ile sarmalayın:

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
`info` / `close` kısayollarını da dışa açar. `<SnackbarProvider>` üzerinde
`defaultDuration`, `defaultPosition`, `maxSnackbars` ve `sx` değerlerini
yapılandırın.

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

`onConfirm` asenkron olabilir — çözümlenirken bir döndürücü (spinner)
göstermek için `loading` geçirin. Bir `<DeleteDialog>` ön ayarı da dışa
aktarılır.

Kanıtlar arasında gezinirken başlığın ve karar düğmelerinin görünür
kalması gereken uzun operasyonel incelemeler için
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

Bir inceleme güvenli bir şekilde kapatılamıyorken `onClose` prop'unu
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

Prism tema entegrasyonuna sahip standart MUI araç ipucu. Tek bir alt
öğeyi (fragment değil) sarmalayın.

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı (viewport) yükleme çubuğu — tipik kullanımı Suspense
yedek (fallback) bileşenidir:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden işlemek için `portal` geçirin veya ilerleme
göstergesini `slots.progress` / `slotProps.progress` aracılığıyla
geçersiz kılın. `SplashScreen` (markalı tam ekran) ve `Spinner`
(satır içi) bileşenleri de dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veriler yüklenirken animasyonlu yer tutucu.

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

`illustration` ve `icon` prop'larının her ikisi de `ReactNode` alır
(yerleşik adlandırılmış illüstrasyonlar yoktur). `icon` dairesel renkli
bir sarmalayıcı içinde işlenir; `illustration` ise olduğu gibi işlenir.
`SearchEmptyContent` ve `LoadingEmptyContent` hazır varyantlardır.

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

Senkron işleme (render) hatalarını yakalar. Asenkron / olay işleyici
hatalarını yakalamaz — bunlar genel pencere hata işleyicilerinden geçer.
Yerleşik hata ekranını (geliştirme modu yığın ayrıntılarıyla) kullanmak
için `fallback` prop'unu atlayın.

Outlet çevresine bir rota sınırı yerleştirin ve kalıcı düzenleyicileri
bunun dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa,
sınır yedek (fallback) görünümü bir kez gösterir. Anahtarlardaki sonraki
bir değişiklik, halihazırda görünür olan bir yedeği sıfırlar. Bu, aynı
güncelleme sırasında başarısız olan rotanın yeniden denenmesini önler.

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
(indeterminate) modlar. (Tek bir `<Progress>` dışa aktarımı yoktur —
belirli bileşeni seçin.)

`CountdownRing`, bir süre boyunca değil bir **son teslim tarihine**
(`Date` veya ISO dizesi) doğru geri sayar: bir süre zamanlayıcısının
yanlış yönettiği yeniden bağlama (remount) ve arka plana atılmış sekme
durumlarının her ikisinde de doğru çalışmayı sürdürür. `totalMs` yalnızca
doldurulan kısım için paydadır — bunu atlarsanız halka dolu başlar.
`warningThresholdMs` değerinin altında `warningColor` rengine, son teslim
tarihini geçtikten sonra ise `expiredColor` rengine geçer.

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

`StatCard`, `label` ve `value` (her ikisi de zorunlu) özelliklerinin yanı sıra
`change` (yön göstergesiyle birlikte render edilen bir yüzde), `icon`,
`color`, `subtitle` ve `loading` özelliklerini alır.
`Omit<CardProps, 'children'>` türünü genişlettiği için `title` da `Card`
bileşeninden miras alınan geçerli bir özelliktir — ancak istatistik değeri
değil *kart başlığı*dır. `title` ve `total` verilen bir kart, altında boş
bir istatistik alanı bulunan bir başlık render eder; bu yüzden yanlış özellik
çifti ilk bakışta bozuk görünmez.

| Özellik | Tür | Varsayılan | Notlar |
| ------- | --- | ---------- | ------ |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart üst bilgi başlığı |
| `subheader` | `ReactNode` | — | Kart üst bilgi alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst başlık yuvası |
| `actions` | `ReactNode` | — | Alt bilgi eylem satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu kaldırır |

Card, MUI'nin `Card` bileşenini genişletir; bu nedenle MUI özellikleri
(`onClick`, `elevation`, `sx`, …) doğrudan aktarılır. `CardSection` ve
`StatCard` da dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde
düzenlenir — `<Card>` tek başına yerleşim düzenini yönetmez.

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

| Özellik | Tür | Varsayılan | Notlar |
| ------- | --- | ---------- | ------ |
| `src` | `string` | — | Görsel URL'si; başarısız olursa baş harflere döner |
| `name` | `string` | — | Baş harfler ve alt metni için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayaç) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Yedek görünüm **belirleyicidir** — aynı ad her zaman aynı renk + baş
harfleri üretir, böylece kullanıcılar fotoğrafları olmadan da görsel
olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"`
kullanın). Sayı bindirmesi için `<CountBadge>` yardımcısı (`count` / `max`
ile) daha ergonomiktir; `<StatusDot>` ise tek başına bir durum noktası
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

Düşük seviyeli tablo bileşenidir. Çoğu uygulama tablosu için filtreleme,
sıralama, sayfalama ve satır eylemleri ekleyen
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya
(`components/admin-filters` içinden yeniden dışa aktarılan) `<AdminDataTable>`
bileşenini tercih edin.

`<Table>` yapılandırma odaklıdır — `columns` + `data` geçin
(`<TableRow>` / `<TableCell>` kullanan MUI tarzı bir bileşim değildir):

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

Prism 0.4.13 sürümünden itibaren, her kaydı tanımlayan sütunda `rowHeader: true` ayarlayın. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece ekran okuyucu başka bir sütundaki ölçümü okurken kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated` ve `loading` özelliklerini
destekler (`TableProps` türüne bakın). Hem `Table` hem de `AdminDataTable`,
yerelleştirilebilir bir `scrollLabel` özelliğine sahip, sınırlandırılmış ve
klavyeyle odaklanabilen bir `TableViewport` kullanır. Sayfalama kaydırma
bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar; `maxHeight`
satırları sınırlar. Yapışkan üst bilgi hücreleri opak bir tema yüzeyi
kullanır. `onRowClick` tanımlı satırlar, satırın kendisi odaktayken Enter ve
Space tuşlarını kabul eder; iç içe geçmiş kontrollerden gelen klavye olayları
özgün davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx`
özelliğini kullanın. `AdminDataTable`, tablo için `minWidth` ve tekil
sütunlar için `ColumnDef.minWidth` özelliklerini kabul eder. Bileşenlerden
oluşan bir MUI tablosu için aynı görünüm alanını doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. Bu bileşen satır verisi,
sıralama veya ikinci bir sayfalama uygulaması değil, yalnızca kaydırma
bölgesini sağlar.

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
seçeneklerini doğrudan geçmek yerine her zaman bunu kullanın — tema
tutarlılığını korur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana
bileşen barrel dosyasının dışında tutar. Grafik çizim kütüphanesi tembel
olarak yüklenir. Sayısal yükseklikler, yükleme sırasında grafiğin alanını
rezerve eder; sarmalayıcı flex/grid çalışma alanları içinde küçülebilir.
İpuçları ve göstergeler, özel CSS değişkeni önekleri dahil olmak üzere etkin
temayı devralır. `prefers-reduced-motion`, çağıran taraf animasyonları
etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC
zaman etiketleri kullanın. `{ x, y: null }` eksik örnekleri temsil eder;
bunun yerine sıfır koymayın veya uzun boşlukları birleştirmeyin. Kesin
değerlerin önemli olduğu durumlarda erişilebilir bir ad (`role="img"`,
`aria-label`) ve tablo biçiminde bir alternatif sunun. Seçim kontrolleri,
görselin dışında yer alan ve klavyeyle kullanılabilen olağan düğmeler
olmalıdır. `ChartLegends` uzun etiketleri alt satıra sarar.

Desteklenen `type` değerleri: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (`column` türü yoktur — `bar` kullanın.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="tr" />

Slaytlar **children** olarak geçirilir (`slides` dizi özelliği olarak değil):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Özellik | Tür | Varsayılan |
| ------- | --- | ---------- |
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

Açık/kapalı ve indeks durumunu `useLightbox` ile yönetin, ardından
`getLightboxProps()` çıktısını (`slides` dizisi alan) `<Lightbox>`
bileşenine yayın. `controller` özelliği yoktur:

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

Klavye gezinimi (ok tuşları, Esc), yakınlaştırma kontrolleri, küçük
resimler, sayaç ve isteğe bağlı indirme/paylaşım düğmeleri sunar.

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

Eklenen özellikler: `ratio` ile en-boy oranı kapsayıcısı (düzen kayması
olmaz), hata durumunda yedek görünüm (`fallbackSrc` URL'si veya bir
`fallback` ReactNode), varsayılan olarak tembel yükleme (`disableLazy` ile
devre dışı bırakılabilir) ve isteğe bağlı bir yükleme `placeholder` alanı.
(Özellik adı `aspectRatio` değil `ratio` şeklindedir.)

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
`variant="list"` bunun yerine sıralı bir liste render eder. `onTagClick`,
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
| ---- | ---- | ------- | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinme izi |
| `heading` | `string` | — | İzin üzerindeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tutar |
| `backHref` | `string` | — | Başlıktan önce bir geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem alanı |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

İçerik izi bağlantılarını istemci tarafında tutmak için `linkComponent` (örneğin react-router'ın `Link` bileşeni) geçirin. Üst öğelere gerçek hedefler verin ve mevcut sayfayı `href` olmadan bırakın. Mevcut sayfa `aria-current="page"` ile duyurulur. Bu site, hidrasyon öncesinde aktif temada her iki seviyenin de okunabilir kalmasını sağlayan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile birlikte kullanılır:

`<Menu>` yapılandırma odaklıdır — `items` (`MenuItemDef[]`) geçirin ve açık/bağlantı (open/anchor) durumunu `useMenu` hook'u ile yönetin. `<MenuItem>` / `<MenuDivider>` alt bileşenleri yoktur:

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

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü. Yapılandırma odaklıdır — bir `data` dizisi geçirin (`<MegaMenuColumn>` alt bileşeni yoktur). `MegaMenu` (otomatik) veya açık `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` varyantlarını kullanın:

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

Gezinme merkezleri için kompakt kartlar. `<NavCard>`, (`href` ile değil) `to` + `linkComponent` aracılığıyla gezinir; `icon` bir `ReactNode`'dur. `<NavCardGrid>`, (sabit bir `columns` sayısına göre değil) `minTileWidth` değerine göre otomatik olarak satıra sığdırır:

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

İsteğe bağlı bir `subheader` ve bir `items` dizisi içeren bölümlerden oluşan `data` prop'u ile yönetilir (aktif durum yönlendiriciden otomatik olarak türetilir):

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

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında gösterilir. Yönlendiriciden mevcut `pathname` (ve isteğe bağlı olarak `search`) değerini verin; bunlar değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100ms) hızlı geçişlerde çubuğun anlık yanıp sönmesini önler.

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

Varsayılan olarak yataydır; yan adım göstergesi için `orientation="vertical"` geçirin. `StepperActions` + `useStepper` ileri/geri/sıfırlama bağlantılarını karşılar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. Ya `{ value, label, content }` nesnelerinden oluşan bir `tabs` dizisi geçirin ya da `<TabPanel>` alt bileşenlerini birleştirin — `<Tabs>`, her panelin `value` / `label` değerinden sekme şeridini oluşturur ve aktif olanı işler (render eder). `onChange` doğrudan yeni değeri alır.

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

Bileşen dışında ihtiyaç duyduğunuzda `useTabs` hook'u aktif değer durumunu sizin yerinize yönetir.

Kontrolsüz sekmeler etkin bir öğeyi seçer. Tüm öğeler devre dışıysa aktif bir panel olmaz. Salt okunur bir önizleme veya hidrasyon bekleyen bir görünüm için seçimi kontrollü `value` ve `onChange` durumunda tutun. `disabled` girdi alımını engellerken seçili içerik okunabilir kalır; sekmeler etkinleştirildiğinde ise bu seçim korunur.

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve `onClose(value)` sağlayın. Kapatma simgesi o sekmenin bir parçasıdır ve sekme odaklandığında **Delete** tuşu kapatma isteği gönderir. Kapatmaya tıklamak aktif olmayan bir sekmeyi seçmez. `closeDisabled`, seçimi kullanılabilir bırakırken kapatmayı askıya alır; `closeLabel` yerelleştirilmiş bir erişilebilir ad sağlar. Aynı seçenekler `TabPanel` alt bileşenlerinde de çalışır. Kapatma bir istektir: onaylama ve kaldırma işlemlerinin yanı sıra kontrollü modda seçimin yönetimi de çağırana aittir. Kaldırma işleminden sonra odak bir sonraki kullanılabilir sekmeye, son sekme kapatıldığında ise bir önceki sekmeye geçer. Tüm sekmeler kaldırıldığında çağıran, oluşturma denetimine veya mantıksal bir sonraki eyleme odaklanmalıdır. Varsayılan sekmeler kapatılamaz olarak kalır.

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

Rota her değiştiğinde pencereyi en üste kaydırır — yönlendiriciden mevcut `pathname` değerini geçirin:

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

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas işaretçide (fine pointer) kaydırma tutamacı boştayken saydamdır ve kapsayıcı üzerine gelindiğinde veya içeride klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının (scrollport) boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler (forced-colors) modu yerel denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true` değerindedir; kalıcı bir tutamaç için `autoHide={false}` ayarlayın. `hideScrollbar`, kaydırmayı korurken çubuğu açıkça gizlemeye devam eder. Paylaşılan CSS temeli, iç içe taşma (overflow) bölgelerine de aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre girdilerden oluşan bir **ad alanıdır (namespace)** —
tek bir polimorfik `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`, `<Field.Number>` vb.
kullanırsınız. Her alan, çevresindeki react-hook-form `FormProvider`'dan `name` aracılığıyla
okuma yapar:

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

Her metin alanı MUI'nin `TextField` prop'larını genişletir ve şunları ekler:

| Prop | Tür | Notlar |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form alanıyla eşleşir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazında react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField`'dan devralınır |

Formu [`<SchemaProvider>`](./forms.md) ile sarmaladığınızda Zod
şema mesajları alanlara aktarılır (i18n uyumludur); `rules` ise
alan bazında geçersiz kılar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori etiketi (HTML form `<label>` öğesi değildir). Durum
etiketleri için `color` + `variant` kullanın; `StatusLabel` ve
`BooleanLabel` hazır ayarlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Yalıtılmış giriş noktası `@omnitron-dev/prism/components/label` şeklindedir. Varyantlar
`soft` (varsayılan), `filled`, `outlined` ve `inverted` olarak sunulur. Renkli soft
etiketler, kontrastı yalnızca paper rengine göre değil, temanın paper yüzeyi üzerine
birleştirilmiş yarı saydam dolgularına göre ölçer. Küçük metinler için en az 4.5:1
kontrast sağlayan bir ton seçerler ve gerektiğinde Prism'in genişletilmiş ton ölçeğini
kullanırlar. Bu, ters çevrilmiş karanlık mod ton rollerine sahip hazır ayarları da kapsar.
Ters çevrilmiş (`inverted`) etiketler karşılaştırma için beyaz yüzeylerini kullanır.

Renkler temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun bir tonu
olmayan düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen marka
renkleri, anlamsal metin rengine geri döner. `sx` sunumu geçersiz kılabilir;
yüzey veya metin rengini değiştirirken ortaya çıkan kontrastı kontrol edin. Rengin
yanında yazılı bir durum bilgisi bulundurun ve ölçeklenmiş görselleştirmelerin içinde
okunaklı metin boyutları kullanın.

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

`debounce > 0` olduğunda `onChange`, kullanıcı yazmayı bıraktıktan o kadar ms
sonra tetiklenir (ham dizeyi alır) — her çağrı noktasında `useDebounce`
bağlama zahmetinden kurtarır. Yerleşik bir temizleme düğmesi bulunur. `aria-label`
girdiyi yer tutucusundan bağımsız olarak adlandırır; `clearTooltip` ise temizleme
düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönlendirilen bir
iletişim kutusudur — hook'un dönüş değerini üzerine yayın (tarihler Day.js değerleridir):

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
kutusunu yerelleştirmek için `translations` geçin. `<DateRangeInput>` (iki
alanlı satır içi form) da dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" girdileri içindir (TTL'ler, zaman aşımları). Değer **saniye cinsinden**
bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` bir `number | null` (saniye) alır. Birim dizelerini yerelleştirmek
için `labels` geçin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklı ve aramalı ISO 3166 ülke açılır listesi. **Varlık içermez (asset-free)** —
tüketici `options` listesini (ve isteğe bağlı olarak bir `getFlagSrc` çözümleyicisini)
sağlar; Prism herhangi bir ülke verisi paketlemez:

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

TipTap tabanlı zengin metin düzenleyici ve salt okunur işleyici.
`toolbar` prop'u yalın bir dizi değil, bir **hazır ayar** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) veya açık bir `{ items: [...] }`
yapılandırması alır:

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

Değişiklikler düzenleyici işlemi (transaction) sırasında eşzamanlı olarak iletilir;
maliyetli kalıcılaştırma veya önizleme işlemlerini yetkili taslakta değil, barındırıcı (host)
uygulamada geciktirin (debounce).

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında taşınabilir,
tam metin araması için dizinlenebilir ve ham HTML'den daha güvenlidir.
(İşleyici dışa aktarımı `TipTapRenderer` biçimindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown'ı veya HTML'yi görüntülemek için özel giriş
noktasını kullanın. İçerik vurgulanmış kod içeriyorsa stil sayfasını uygulama giriş
noktasında bir kez içe aktarın. İşleyici, aldığı içeriğe göre biçimi otomatik seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları istemci
tarafında tutmak için yönlendirici uyumlu bir `Link` geçin).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık durumunu `triggerKey` (varsayılan `'k'` +
platform meta tuşu) aracılığıyla kendi yönetir — yalnızca `actions` geçmeniz yeterlidir:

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

Her eylem `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }`
yapısındadır. Başlık + anahtar sözcükler üzerinden bulanık eşleştirme yapar; ok tuşları +
Enter ile gezinilir; Esc ile kapanır. Kontrollü mod için `open` / `onOpenChange` geçin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetim tablolarının üzerindeki filtre araç çubuğu — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filtre türlerini destekler.
Durum merkezîdir: `filters` (`FilterConfig[]`) bildirin, tek bir `values` nesnesi
tutun ve tek bir `onChange` üzerinden güncelleyin:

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

Her filtre `{ key, type, label, options?, … }` şeklindedir. Modül ayrıca yönetim
tablosu yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell` bileşenlerini
de dışa aktarır. (`<AdminFilters>` dışa aktarımı ve yerleşik bir görünüm olarak
kaydetme özelliği yoktur.) Denetimler kullanılabilir genişlik içinde alt satıra sarılır.
`search` filtresi boş alanı kullanmak üzere genişler; select ve aralık denetimleri ise
taşmadan önce daralır. Araç çubuğu başına bir adet gecikmeli (debounced) arama alanı kullanın.

Tarih aralıkları `<key>From` ve `<key>To` değerlerini; sayısal aralıklar ise
`<key>Min` ve `<key>Max` değerlerini saklar. Bir tarih aralığını güncellemek, diğer filtre
değerlerini koruyarak her iki ucu tek bir `onChange` çağrısında yayınlar. Sayısal sıfır
dahil olmak üzere kısmi bir aralık etkin sayılır ve sıfırlanabilir. `onReset`, barındırıcının
kendi varsayılanlarını geri yüklemesine olanak tanır.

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

Sol/sağ konumlandırmalar için `width`, üst/alt konumlandırmalar için `height`
kullanın (hazır ayar `size` prop'u yoktur). `variant` prop'u ile varyantlar:
- `temporary` (varsayılan) — üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünür

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın içerik sarmalayıcısı (tutarlı bölüm `gap` değeri,
isteğe bağlı `fill`). Başlık/içerik haritası (breadcrumb) üstbilgisi **oluşturmaz** —
üzerine `<Breadcrumbs>` + bir başlık bileşeni yerleştirin veya bir yerleşim
kullanın. İçerik haritaları için bağımsız `<Breadcrumbs>` bileşenini (yukarıda)
kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, geçerli sayfa içindeki başlıklar için `DocSectionNav`
kullanın. Başka bir sekmede açılabilmesi için her sayfaya kararlı bir ID ve `href`
verin. Geçerli sayfa ID'sini `activeId` olarak geçin. Yalnızca konuları gruplayan
bir bölüm için `children` sağlayın ve `href` alanını atlayın.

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

Statik bir Lumen yerleşiminde `DocSidebar`, geçerli sayfa için başlatıcıyı
otomatik olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir.
Kökünü kaydırılabilir bir `nav` veya `aside` öğesinin **içine** yerleştirin.
Sunucuda ve istemcide kararlı bir başlık ve ilk öğe ID'si kullanın.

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

Lumen belge başına bir başlatıcı toplar. Klavye odağına, kenar çubuğu içindeki
parça (fragment) hedeflerine ve okuyucunun manuel kaydırma konumuna saygı gösterir.
Sunucu hook'u, toplayıcı bir işleyici olmadığında veya devre dışı bırakıldığında
boş bir nesne döndürür. Betikler devre dışı bırakıldığında geçerli bağlantı
işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma odaklıdır — bir `items` dizisi geçin (`<Accordion.Item>`
alt bileşeni yoktur). Varsayılan olarak tekli açılır; birden fazla panelin açık
olmasına izin vermek için `multiple` geçin:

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

Öğe biçimi: `{ id, title, subtitle?, content, icon?, disabled? }`.
`<SimpleAccordion>` kolaylık sarmalayıcısı da dışa aktarılır.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü, animasyonlu gradyan kenarlığa sahip bir `Box` olan
`AnimateBorder` ve framer-motion özelliklerini tembel yükleyen (lazy-load) bir
sağlayıcı olan `MotionLazy` bileşenlerini dışa aktarır (genel bir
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

Bir SVG'yi satır içi yerleştirir ve CSS maskesi aracılığıyla renk uygular (varsayılan
olarak `currentColor` kullanır — herhangi bir CSS rengi geçebilirsiniz, örn. `sx`
üzerinden bir tema belirteci):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopyalar dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayarlar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayarlar çekmecesi (tema modu, yerleşim, renk hazır ayarı).
Uygulamayı `<SettingsProvider>` ile sarmalayın, `<SettingsDrawer>` bileşenini
bir kez bağlayın (mount) ve `useSettingsDrawer` hook'u aracılığıyla açın —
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
tarafından desteklenir ve localStorage'da kalıcı olarak saklanır.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişiklik akışını işler (tek bir `<Changelog>` bileşeni yoktur —
`<ChangelogEntry>` alt bileşenlerinden oluşan bir `<ChangelogTimeline>` oluşturun):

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
- **Klavye gezinimi** — menüler, sekmeler, adım göstergeleri (stepper),
  komut paleti ve lightbox için tam kapsamlı destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum göstergeleri
  için `srOnly` stil yardımcısı, `SkipLink` ve `announceToScreenReader`
  (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` ayarına uyar.

Düğmeler / girdiler / seçimler MUI v9'un erişilebilirlik temelini
devralır; bu temel kutudan çıktığı haliyle WCAG 2.1 AA uyumludur.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni temelindeki DOM öğesini standart `ref` prop'u
aracılığıyla dışa açar. React 19, `ref` prop'unu doğrudan prop'lar
üzerinden yönlendirir — içinden geçilecek bir **`forwardRef` sarmalayıcısı yoktur**
ve tüketici çağrı noktalarının da `React.forwardRef` kullanmasına gerek kalmaz.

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

Buyruksal bir tutamaç (imperative handle) dışa açan bileşenler, tutamaç türünü
prop arayüzlerindeki `ref?: Ref<HandleType>` alanı üzerinden bağlar —
çağrı noktasında aynı ergonomi, tüketici tarafında `useImperativeHandle`
formalitesi olmadan sağlanır.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekleyen bileşenler (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) için prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır.
Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
biçimleri geriye dönük uyumluluk için hâlâ çalışır ancak MUI v9 geliştirme
modunda kullanımdan kaldırma uyarısı üretir; her tüketiciye dokunduğunuzda
`slotProps={{ input: { … } }}` ve benzeri yapıya geçirin.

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

## Bileşen içe aktarımları {#per-component-subpaths}

Aşağıdaki kontroller için bileşen barrel dosyasını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için özel giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ayrıca dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` altından dışa aktarılır ve burada henüz
bir başlığı yoktu. Uydurma örnekler yerine gerçek imzalarıyla listelenmiştir — eksik
olan şey yalnızca var olduklarının bilinmesiydi.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` üzerinde pencereli liste. Satırları mount edildikçe ölçer; bu nedenle **değişken yükseklikler çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. `getKey` kararlı olmalıdır — yeniden sıralamada korunan değer budur. Üst öğe yükseklikle sınırlandırılmadığında (ör. bir Dialog içinde) `maxHeight` ayarlayın |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | stil verilmiş `div` | İçerik oluşturucunun içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şerit içeren [belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | İçerik sayfaları tarafından kullanılan Markdown oluşturucu |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçicinin veri kümesini yüklemeden bir setten tek bir emoji |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak başarısız olduğunda bir simgeye geri dönen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içindeki uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcı olmadan Snackbar — üzerinde `<PrismProvider>` bulunmayan bir yüzey için |
| `CustomPopover` | `{ … }` | `usePopover()` kancasının kendisi için geliştirildiği açılır pencere |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayacına sahip üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Bir grafikten bağımsız olarak kullanılabilen gösterge satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik biçimli iskelet yükleyici |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`
gezinme API'sidir ve yukarıda belgelenmiştir. Bunları oluşturan
parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir
projenin dört hazır ayarın kapsamadığı bir gezinme yapısı oluşturabilmesi için
dışa aktarılır. Yalnızca böyle bir durumda bunlara başvurun; erişilebilirlik
davranışını hazır ayarlar taşır.

### Başka sayfalarda {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` bileşenlerinin kendi
sayfası vardır: [Haritalar](./maps.md). `Field.*` girdileri [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tipli belge → React hattı ekler. `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık bağlantıları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hattını ve tanılama bilgilerini döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için bir `mermaid` kod bloğu ve kayıtlı bir widget için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` içeren `:::tabs` yapıları yönerge sözdizimini kullanır. Özel widget'lar, açık ve sürümlendirilmiş prop doğrulamasına sahip sıradan, ana uygulama sahipliğindeki React bileşenleridir. Kaynak metin JavaScript içe aktaramaz, bileşen kaydedemez veya erişim izni veremez. Kayıt defterleri süreç genelindeki duruma değil, her belgeye ayrı ayrı aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` prop'larını da sunar; mevcut genel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar kaynak tanılama bilgileriyle birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven modu devre dışı ve genişletme/boyut sınırlarıyla çalışır. Mermaid kaynağı oluşturucu yapılandırmasını değiştiremez; oluşturulan SVG temizlenir ve sayfaya belge kontrollü CSS eklemeden yerleşim stillerini koruyarak yalıtılmış bir SVG görseli olarak görüntülenir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcının görsel sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınır. Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür; özel oluşturucular `@omnitron-dev/prism/components/doc-layout` modülünden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` yardımcılarını yeniden kullanabilir. Açık `{#id}` başlık bağlantıları ve ad alanlı parça bağlantıları kullanan içerikleri oluştururken `sourceProfile="docusaurus"` geçirin. Güvenilmeyen veya özel mesaj oluşturma için `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown`, sıradan bağlantıları tıklanabilir tutarken görsel açıklamalarını görüntülemek üzere `embeddedMedia="text"` seçeneğini destekler. Kaynak/AST/blok/kenar sınırları kabul edilen girdiyi sınırlar, **yürütme süresini değil**: Mermaid tarayıcının ana iş parçacığında çalışır. Ana uygulama sahipliğindeki widget'lar, ana uygulamanın erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu oluşturucu yalnızca sunum sağlar; ispat denetimi veya alana özgü ispat semantiği sunmaz. Değişmez revizyon kimliği, özet doğrulaması, yetkilendirme ve yayımlama ana uygulamaya aittir. Bilinmeyen veya başarısız olan bloklar başarılı bir doğrulama gibi görünmek yerine kaynağı korur.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Tiptap/ProseMirror kullanan ve `ResearchDocument` ile aynı Markdown, matematik,
diyagram ve widget sözleşmesini paylaşan blok tabanlı bilimsel düzenleyici.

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

`initialSource` bilinçli olarak yalnızca başlangıç değeridir; her tuş vuruşunda
denetlenen bir dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça
çözerken React `key` değerini değiştirin. `onChange` eşzamanlı ve değişmez bir
`ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi
gecikmeli bir güncellemeyi beklemez. Dahili ProseMirror JSON'ını değil, döndürülen
Markdown'ı kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri,
çakışmalar ve iş birliği ana uygulamaya aittir.

| Prop | Amaç |
| ---- | ------- |
| `initialSource` | Başlangıç Markdown metni. Değiştirilmemiş bloklar için özgün kaynak korunur. |
| `onChange` | İşlem anlık görüntüsü; tüm uygulamanın yeniden oluşturulmasını önlemek için en son anlık görüntüyü bir ref içinde saklayın. |
| `ref` | `getSnapshot()` ve `focus()`. |
| `readOnly` | Hem kontrolleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluk sınırı. |
| `labels`, `previewLabels` | Düzenleyici kontrolleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık ve kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Ana uygulama tarafından sağlanan ek `{ id, label, source, keywords? }` blok tarifleri. |
| `blockControls` | Tek bir bağlamsal blok kenar boşluğu (gutter) gösterir (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Tema uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler,
görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir yapıya
sahiptir. Blok denklemleri, diyagramlar, kayıtlı widget'lar ve desteklenmeyen
sözdizimi, bilimsel bir önizleme ve bir kaynak iletişim kutusuyla birlikte kaynağı
atomik bloklar olarak korur. Bağlamsal kenar boşluğu, üzerine gelinen veya seçilen
blokta ekleme seçeneği ve bir blok menüsü sunar. Yeniden sıralamak için tutamacı
sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Up/Down,
işaretçi olmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror
işlemlerini paylaşır, bayat kimlikleri reddeder ve taşınan bir paragrafın içindeki
imleci korur. Her ayrı blok işlemi, bitişik yazma işlemlerinden ayrılmış bağımsız bir
geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge
için yalnızca tek bir kenar boşluğu mount edilir; bilimsel içerik ikinci bir
düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık
işlemlerdir. `readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve
işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri ve bütçe aşan
işlemler sessizce düzleştirilmek veya kesilmek yerine reddedilir.

Dokunulmamış bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen
desteklenen bloklar Markdown kaçış kurallarıyla serileştirilir. Bu, her
düzenlemeden sonra birebir bayt koruma iddiası **değildir**: HTML pano aktarımı
sıradan Markdown'ı kurallı biçime dönüştürebilir. Formül atomları, opak bilimsel
kaynak ve desteklenen biçimlendirme korunur. Başvuru tarzı bağlantılar,
hizalanmış tablolar ve bilinmeyen yapılar yıkıcı biçimde yakınsanmak yerine kaynak
blok olarak kalır. Oturum blok kimlikleri kararlı yayın veya alıntı kimlikleri
değildir; değişmez sürüm kimliğini ve kaynak konumlandırıcılarını uygulamanın
modelinde tutun.

Bilimsel önizlemeler görüntü alanına yaklaştığında etkinleştirilir. React her işlem
için üst belgeyi yeniden oluşturmaz; değişmemiş blokların serileştirilmesi değişmez
ProseMirror düğümüne göre önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de
belgeyle orantılı maliyetlere sahiptir ve React düğüm görünümlerinin de bir maliyeti
vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı ölçün; sabit
zamanlı düzenleme veya sınırsız belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tiplendirilmiş bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli, React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki, sıralı ve adlandırılmış girdi ile çıktı görünümlerine sahip birinci sınıf bir düğümdür; birbiriyle ilgisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi doğrulamaz. İlişkinin bir atıf, hipotez, türetim veya başka bir ilişkiyi temsil edip etmediğini barındırıcı uygulama belirler. Farklı rollerde tekrarlanan katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan referansları reddeder. Varlık ve ilişki kimlikleri bağımsız ad alanlarına sahiptir.

| Prop | Amaç |
| ---- | ---- |
| `data` | Varlıkları ve ilişkileri içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanı bilgileri. |
| `onSelect` | Temizleme dahil olmak üzere varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrasındaki görsel koordinatlar; anlamsal bir grafik mutasyonu değildir. |
| `renderDetails` | Seçili nesne için barındırıcı denetçisi. |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki minimum tuval alanı boşluğu; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimi cinsinden satır kaydırma öncesi maksimum etiket genişliği; varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita seçimi paylaşır. Genişletme denetimi, seçimi ve yerleşimi korurken iletişim kutusunun erişilebilir adını görünür grafik başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt iletişim kutusunu kapatır ve klavye odağını genişletme düğmesine geri yükler (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve bir liste görünümü, uzamsal gezinmeye alternatif sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü dışarıda bırakılan ilişkileri açıkça bildirir. Büyük bir grafik, kullanıcının bir komşuluk seçtiği bir dizinle başlar; bu görünümde eksik olan bir kenar, ilişkinin olmadığı anlamına gelmez. Yalnızca yetkili verileri iletin: bu sunum bütçesi bir erişim kontrolü, depolama sınırı veya sunucu taraflı sayfalamanın yerini tutan bir mekanizma değildir. Varsayılan ızgara deterministik bir başlangıç yerleşimidir, nedensel bir sıralama değildir. Koordinatları sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçümlenmiş yerleşim katmanını paylaşır. Tekrarlanan katılımcılar dahil her sıralı görünüm tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri satıra kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzak tutacak şekilde yerleştirir. Kaydırılan etiketlerin kendi yol orta noktalarına uzanan noktalı bir kılavuz çizgisi bulunur. Yerleşim, ölçülen geometri için deterministiktir; küresel olarak minimal bir yerleşim iddiasında bulunmaz veya konum üzerinden anlamsal öncelik kodlamaz.

Bileşen; yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde yerleşimi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdır denetimi düğüm sınırlarının dışındaki etiketleri de kapsar; sonraki düzenlemeler kullanıcının görünüm penceresini korur. Kabul edilen tüm kenarlar bağlı kalır, böylece görünüm penceresi kırpması rolleri sessizce atamaz veya yerleşimlerini değiştiremez. `visibleBudget` kabul edilen insidans izdüşümünü sınırlamaya devam eder. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgi seçin; aranabilir dizin klavye alternatifi olmaya devam eder. Odağı koruyarak iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içindeki `useKnowledgeNavigation` kancasını kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, uyumsuz ikinci bir belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sunar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sağlar; Slate/Plate, Milkdown, Editor.js ve Quill farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri otomatik olarak daha hızlı değildir. Seçilen yol, Prism'in barındırıcıya ait MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında tutar. Tiptap'ın [performans rehberi](https://tiptap.dev/docs/guides/performance), işlem aboneliklerini ve izole React işlemesini şekillendirmiştir.

Denetlenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. [Performans rehberi](https://reactflow.dev/learn/advanced-use/performance), kararlı düğüm bileşenlerini, önbelleğe alınmış (memoized) izdüşümleri ve sınırlı görünümleri şekillendirir. Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri, gerçek ölçek ölçüldükten sonra toplu genel bakışlar için barındırıcı düzeyinde olası seçimler olarak kalır. Mevcut bileşen, sınırsız bir milyon düğümlü tuval veya anlamsal bir çıkarım motoru değildir. Her iki bileşen de uygulamaya ait etiketleri, verileri, politikaları ve uzantı kayıtlarını destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık kaynaklı Tiptap/ProseMirror çekirdeği üzerinde bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık barındırıcı protokolleri gerektirir ve blok denetimleri tarafından ima edilmez. Tarayıcı kabul paketi; gerçek sürükleme, klavyeyle hareket, dar koyu yerleşimler, erişilebilirlik ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği, beforeinput ile animasyon karesi arasındaki zamanlamaları kaydeder; bunlar yerel tanı ölçümleridir, saha INP değeri veya en hızlı düzenleyici iddiası değildir.

### Dışa aktarılan ek bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri kümesi; rota kapsamında tutmak için alt yolu üzerinden içe aktarın) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak korumalı, erişilebilir opak imleçli sayfalama çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve üzerine gelmeye duyarlı kaydırma oklarına sahip, CSS scroll-snap destekli yatay öğe rayı |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ipucuyla birlikte `later` → `soon` → `urgent` → `overdue` durumları arasında geçiş yapan yerel ayar duyarlı geri sayım durum çipi |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Yerleşimi koruyan yükleme durumuna sahip, daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Kontrollü/kontrolsüz akordeon durum yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Zorunlu sınır tetikleyicisi ve yığın çerçevesi ayrıştırma yardımcıları |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown spoiler eklentisi ve HTML↔Markdown dönüştürme yardımcıları |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Özelleştirilebilir TipTap araç çubuğu temel bileşenleri ve uzantıları |

## İsteğe bağlı bileşen içe aktarımları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları aracılığıyla içe aktarır. Yayınlanan derlemede her giriş noktası hem JavaScript hem de tür bildirimleri içerir; böylece uygulamalar haritaları veya zengin metin düzenleyicilerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (ayrıca `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` ve `research-editor` için özel `*/styles.css` stil sayfası alt yolları).

`PrismProvider` ve çekirdek kancaları için `@omnitron-dev/prism/core`, hafif MUI v9 temel bileşenleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, yerleşim kompozisyonu için `@omnitron-dev/prism/layouts`, depolar için `@omnitron-dev/prism/state` ve RPC ile kimlik doğrulama korumaları için `@omnitron-dev/prism/netron` kullanın. Kök varil dosyası uyumlu kalmaya devam eder, ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı kontrol sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulmuş tam sayfa bileşimleri
- [Yerleşimler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema güdümlü formlar
- [Kancalar kataloğu](./hooks-catalog.md) — tüm 55 React kancası
- [Tema](./theme.md) — renkler, tipografi, koyu mod
