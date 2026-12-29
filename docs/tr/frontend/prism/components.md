---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism içindeki arayüz bileşenleri için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "7872f54437ee52d5"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Source code** bölümünü açın.
Başvuru kılavuzu, JavaScript devre dışı bırakıldığında da erişilebilir durumdadır.

| Görev | Git |
| --- | --- |
| Bir hatayı açıklayın veya ilerleme durumunu gösterin | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunun | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunun | [Veri görüntüleme](#data-display) |
| Ekranlar arasında geçiş yapın | [Gezinme](#navigation) |
| Girdi toplayın | [Formlar](#input--form) |
| Bir sayfayı düzenleyin | [Yerleşim araçları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Bir belge çalışma alanı oluşturun | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [blokları](./blocks.md) kullanın.
Bir bileşeni entegre etmeden önce [içe aktarmaları](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog)
kontrol edin.

## Durum ve geri bildirim {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Bu örnek geçerli bir durumda başlar. `FormAlert` bileşenini incelemek için
**Show validation error** seçeneğini belirleyin; mesaj bu örneğe aittir.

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
| `onClose` | `() => void` | — | Kapatma düğmesini işler |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilmiş) | Geçersiz kılma (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini göster |

**`<FormAlert>`**, **satır içi** form hataları için standart yüzeydir —
toast/snackbar bileşenleri yalnızca geçici arka plan olayları için ayrılmıştır.
Varsayılan olarak `severity="error"` değerini alır; mesajı
**children** olarak geçirin (`error` prop'u yoktur).
`react-hook-form` ile birlikte kullanın:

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
bir izleyici oluşturun ve bildirimini yönlendiricinin (router) üstünde işleyin.
Okuyucu (reader) uygulamanıza aittir. Bu örnekte sunucu `/build.json` adresinde
`{ "version": "…" }` yayınlar ve HTML eşleşen bir `<meta name="build">` etiketi içerir.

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

Yukarıdaki okuyucu yalnızca derleme kimliklerini karşılaştırır. Bakım işlemleri için,
beklemeyi (hold) açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç noktası
kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her durumun nasıl
görüntüleneceğine karar verin.

| Anlık görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsü de böyledir. |
| `scheduled` | Engelleyici olmayan bir duyuru | Epoch milisaniyesi cinsinden isteğe bağlı `checkAt` değeri başka bir okuma ister. Bu zamana ulaşılması bir bekleme (hold) başlatamaz. |
| `holding` | Zorunlu bir `title` içeren modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinden sonra `updates.hold(data)`. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekleme sırasındayken bir okuma başarısız olduğunda veya bağlantı kesildiğinde. `updates.refresh()` seçeneğini sunun. |
| `available` / `load-error` | Sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya bir Vite ön yükleme hatası. Tek başına bir kaynak hatası bir güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi bileşeniyle birlikte başlatır ve serbest bırakır.
Varsayılan aralıklar normalde 60 saniye, engellendiğinde ise 5 saniyedir.
Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya çevrimdışı sekmeler
yoklamayı durdurur ve geri dönüldüğünde tekrar kontrol eder. Başarısız bir okuma
tek başına bir beklemeyi temizleyemez. Formu modalın arkasında bağlı tutun.
Escape tuşu ve arka plan (backdrop) tıklamaları modalı kapatamaz. İzleyici
hiçbir zaman sekmeyi yeniden yüklemez veya bir kullanıcı işlemini yeniden denemez.
İzleyiciyi React veya MUI bağımlılıklarını çekmeden erken bir önyükleme
modülünde veya sunucu-bağımsız kodda başlatmak için `createUpdateMonitor` işlevini
(ve `UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`
türlerini) `@omnitron-dev/prism/update-monitor` içinden içe aktarın — bu paket,
`useUpdateMonitor` ve `UpdateNotice` bileşenlerini UI giriş noktasında tutarken
`@omnitron-dev/prism/components/alert` ile birebir aynı fabrikayı dışa aktarır.
[Console'un başarısız bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` ayrıca Console ve iş birlikçi
araştırma çalışma alanları tarafından kullanılan, klavye ile erişilebilir bir
bildirimler iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa aktarır.
İletişim kutusunu açmak öğeleri hiçbir zaman otomatik olarak okundu olarak işaretlemez;
barındırıcı uygulama yetkilendirilmiş, sayfalandırılmış `items: NotificationCenterItem[]`,
`unreadCount`, `unreadOnly` filtre durumunu, `onOpenItem`, `onMarkRead` ve
isteğe bağlı `onMarkAllRead` geri çağrılarını sağlar.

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
otomatik olarak **bağlamaz** — `useSnackbar()` çağrısından önce uygulamanızı
(`<SnackbarProvider>` bileşenini `@omnitron-dev/prism/components/snackbar` veya
`@omnitron-dev/prism` üzerinden içe aktararak) `<SnackbarProvider>` ile sarmalayın:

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
`defaultDuration`, `defaultPosition`, `maxSnackbars` ve `sx` değerlerini yapılandırın.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` kontrollü bir bileşendir — `open` /
`onClose` / `onConfirm` prop'larını iletin (`useConfirmDialog` kancası yoktur):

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
göstermek için `loading` geçirin. Bir `<DeleteDialog>` ön ayarı da dışa aktarılır.

Kanıtlar arasında gezinirken başlığın ve karar düğmelerinin görünür kalması gereken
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

Prism tema entegrasyonuna sahip standart MUI araç ipucu. Tek bir
alt öğeyi sarmalayın (fragment değil).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı (viewport) yükleme çubuğu — tipik kullanımı Suspense geri dönüşüdür (fallback):

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden işlemek için `portal` geçirin veya ilerleme
göstergesini `slots.progress` / `slotProps.progress` aracılığıyla geçersiz kılın.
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
`circular` / `rectangular`) sarmalar. Bileşik yer tutucular için
özel `<CardSkeleton>` ve `<TableSkeleton>` dışa aktarmalarını kullanın.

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

`illustration` ve `icon` prop'larının her ikisi de bir `ReactNode` alır (yerleşik
adlandırılmış çizimler yoktur). `icon` dairesel renkli bir sarmalayıcı
içinde işlenir; `illustration` olduğu gibi işlenir.
`SearchEmptyContent` ve `LoadingEmptyContent` önceden tanımlı
varyantlardır.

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

Eşzamanlı işleme (render) hatalarını yakalar. Eşzamansız veya olay işleyici
hatalarını yakalamaz — bunlar genel window hata işleyicilerine gider.
Yerleşik hata ekranını (geliştirme modu yığın ayrıntılarıyla) kullanmak
için `fallback` prop'unu atlayın.

Çıkış (outlet) etrafına bir rota sınırı (route boundary) yerleştirin ve kalıcı
düzenleyicileri bunun dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa,
sınır geri dönüşü bir kez gösterir. Anahtarlardaki sonraki bir değişiklik, halihazırda
görünür olan geri dönüşü sıfırlar. Bu, aynı güncelleme sırasında başarısız olan rotanın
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

Doğrusal (linear) ve dairesel (circular) varyantlar; belirli (determinate) ve belirsiz
(indeterminate) modlar. (Tek bir `<Progress>` dışa aktarımı yoktur —
spesifik bileşeni seçin.)

`CountdownRing` belirli bir süreye göre değil, bir **son zamana** (`Date` veya ISO
dizesi) doğru geri sayar: bir süre zamanlayıcısının yanlış hesapladığı yeniden bağlanma (remount)
ve arka plana alınan sekme durumlarında doğru çalışmaya devam eder.
`totalMs` yalnızca dolu kesir için paydadır — atlanırsa halka dolu olarak başlar.
`warningThresholdMs` değerinin altında `warningColor` rengine, son zaman geçildiğinde ise
`expiredColor` rengine geçer.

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

`StatCard`, `label` ve `value` (her ikisi de zorunludur) prop'larının yanı sıra `change` (yönüyle birlikte görüntülenen bir yüzde), `icon`, `color`, `subtitle` ve `loading` prop'larını alır. `Omit<CardProps, 'children'>` türünden türetilir; bu nedenle `Card`'dan miras alınan `title` geçerli bir prop'tur, ancak istatistiğin kendisi değil *kart başlığı*dır. `title` ve `total` verilen bir kutucuk, altında boş bir istatistik bulunan bir başlık oluşturur; bu da yanlış çiftin ilk bakışta bozuk görünmemesinin nedenidir. Dar kapsayıcılarda `StatCard` satır içi bir kapsayıcı sorgusu (`containerType: 'inline-size'`, `icon` sağlandığında `containIntrinsicInlineSize: '12rem'`) kullanır: metin sütunu düzgün biçimde alt satıra geçer (`minWidth: 0`, `overflowWrap: 'anywhere'`), yükleme iskeletleri en fazla `maxWidth: '100%'` ile sınırlanır ve dekoratif `icon` sarmalayıcısı (`aria-hidden="true"`) `10rem` altında otomatik olarak gizlenir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart üst başlığı |
| `subheader` | `ReactNode` | — | Kart alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst başlık alanı |
| `actions` | `ReactNode` | — | Alt bilgi eylemleri satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu kaldır |

`Card`, MUI'nin `Card` bileşenini genişletir; bu sayede MUI prop'ları (`onClick`, `elevation`, `sx`, …) doğrudan iletilir. `CardSection` ve `StatCard` da dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde düzenlenir — `<Card>` tek başına yerleşimi yönetmez.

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
| `src` | `string` | — | Görsel URL'si; başarısız olursa baş harflere döner |
| `name` | `string` | — | Baş harfler ve `alt` metni için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayı) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Yedek görünüm **deterministiktir** — aynı ad her zaman aynı rengi ve baş harfleri üretir; böylece kullanıcılar fotoğrafları olmadan bile görsel olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"` kullanın). Sayı katmanı için `<CountBadge>` yardımcısı (`count` / `max` ile) daha ergonomiktir; `<StatusDot>` ise tek başına bir durum noktası oluşturur:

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

`max`, görüntülenen değeri `+` son ekiyle sınırlar (`99+`); `variant="dot"` ise sayı olmadan renkli bir nokta gösterir.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="tr" />

Düşük seviyeli tablo bileşeni. Çoğu uygulama tablosu için filtreleme, sıralama, sayfalama ve satır eylemleri ekleyen [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya `<AdminDataTable>` (`components/admin-filters` üzerinden yeniden dışa aktarılır) bileşenlerini tercih edin.

`<Table>` yapılandırma odaklıdır — `columns` + `data` geçirin (MUI tarzı `<TableRow>` / `<TableCell>` bileşimi değildir):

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

Prism 0.4.13 sürümünden itibaren, her kaydı tanımlayan sütunda `rowHeader: true` ayarını yapın. Hücreleri yerel satır başlıklarına dönüşür; böylece ekran okuyucu başka bir sütundaki ölçümü okurken kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated` ve `loading` prop'larını da destekler (bkz. `TableProps`). Hem `Table` hem de `AdminDataTable`, yerelleştirilebilir `scrollLabel` özelliğine sahip, sınırlandırılmış ve klavyeyle odaklanabilir bir `TableViewport` kullanır. Sayfalama kaydırma bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar; `maxHeight` satırları sınırlar. Yapışkan başlık hücreleri opak bir tema yüzeyi kullanır. `onRowClick` özelliğine sahip satırlar, satırın kendisine odaklanıldığında Enter ve Space tuşlarını kabul eder; iç içe kontrollerden gelen klavye olayları özgün davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu kullanın. `AdminDataTable`, tablo için `minWidth` ve tek tek sütunlar için `ColumnDef.minWidth` kabul eder. Bileşenlerden oluşturulmuş bir MUI tablosu için aynı görünüm alanını doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. Bu bileşen yalnızca kaydırma bölgesini sağlar; satır verilerini, sıralamayı veya ikinci bir sayfalama uygulamasını sağlamaz.

Ekran okuyucu kullanıcılarının ve gören okuyucuların görsel işaretçilerin yanında kesin değerlere ihtiyaç duyduğu ortak aralıklı sayısal karşılaştırmalar için `@omnitron-dev/prism/components/table` (`@omnitron-dev/prism/components` ve kök paketten de yeniden dışa aktarılır), `ComparisonScale` bileşenini (`ComparisonScaleProps` ve `ComparisonScaleRow` ile birlikte) dışa aktarır:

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

`ComparisonScale`, satır başlıkları, dekoratif bir SVG nokta grafiği izi (`aria-hidden="true"`) ve `<bdi>` değerleri içeren yerel bir `<table>` oluşturur. Her satır dört farklı işaretçi şeklinden birini (`'circle' | 'square' | 'diamond' | 'triangle'`) kullanır; `0` aralığın başlangıcında görüntülenir, `null` işaretçi olmadan `missingLabel` (varsayılan `'—'`) metnini görüntüler; geçersiz sınırlar, yinelenen kimlikler, desteklenmeyen şekiller veya aralık dışı değerler `RangeError` fırlatır.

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

`useChart`, geçersiz kılmalarınızı Prism temalı varsayılanlarla (renkler, ızgara çizgileri, ipuçları, yazı tipleri) birleştirir. Temanın tutarlı kalması için ham ApexCharts seçeneklerini geçirmek yerine her zaman bu hook üzerinden ilerleyin.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana bileşen paketinden (barrel) ayrı tutar. Çizim kütüphanesi tembel olarak yüklenir. Sayısal yükseklikler yükleme sırasında grafiğin alanını ayırır; sarmalayıcı flex/grid çalışma alanları içinde küçülebilir. İpuçları ve göstergeler, özel CSS değişkeni ön ekleri dahil olmak üzere etkin temayı devralır. `prefers-reduced-motion`, çağıran taraf etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman etiketleri kullanın. `ChartSeries`; `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` ve `Array<{ x: string | number; y: [number, number] | null }>` (`rangeBar` ve `rangeArea` aralıkları için; üst düzey `number[]` ise pasta/halka grafikler için sayısal kalır) türlerini kabul eder. Eksik örnekler için `null` (`y: null`) kullanın; yerine sıfır koymayın veya uzun boşlukları birleştirmeyin. Erişilebilir bir ad (`role="img"`, `aria-label`) ve kesin değerlerin önemli olduğu durumlarda tablo biçiminde bir alternatif sağlayın. Seçim kontrolleri, görselin dışında yer alan sıradan, klavyeyle çalıştırılabilir düğmeler olmalıdır. `ChartLegends` uzun etiketleri alt satıra geçirir.

Desteklenen `type` değerleri: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (`column` türü yoktur — `bar` kullanın.)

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

Açık/kapalı ve indeks durumunu `useLightbox` ile yönetin, ardından `getLightboxProps()` dönüşünü `<Lightbox>` bileşenine (`slides` dizisi alır) yayın. `controller` prop'u yoktur:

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

Klavye gezinmesi (ok tuşları, Esc), yakınlaştırma kontrolleri, küçük resimler, sayaç, isteğe bağlı indirme/paylaşma düğmeleri.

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

Eklediği özellikler: `ratio` üzerinden en-boy oranı kapsayıcısı (yerleşim kayması olmadan), hata durumunda yedek görünüm (`fallbackSrc` URL'si veya bir `fallback` ReactNode), varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılabilir) ve isteğe bağlı yükleme yer tutucusu (`placeholder`). (Prop adı `aspectRatio` değil `ratio`dur.) Kaynak güncellemeleri (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`), alttaki `<img>` öğesini senkron biçimde yeniden bağlayan dahili bir render neslini ilerletir ve geçersiz kılınmış isteklerden gelen eski `onLoad`/`onError` geri çağrılarını yoksayarak hızlı `A → B → A` geçişlerinde eski piksel parlamalarını önler.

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

Her etiket `{ id, name, slug, postCount, … }` biçimindedir; bulut, etiketleri `postCount` değeriyle orantılı olarak boyutlandırır. `variant="list"` ise bunun yerine sıralı bir liste oluşturur. `onTagClick`, tam etiket nesnesini alır.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinme yolu |
| `heading` | `string` | — | Gezinme yolunun üzerindeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tut |
| `backHref` | `string` | — | Başlıktan önce bir geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem yuvası |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

Breadcrumb bağlantılarını istemci tarafında tutmak için `linkComponent` (ör. react-router'ın `Link` bileşeni) geçin. Üst öğelere gerçek hedefler verin ve geçerli sayfayı `href` olmadan bırakın. Geçerli sayfa `aria-current="page"` ile duyurulur. Geri, breadcrumb ve daraltılmış taşma bağlantıları en az `24 × 24` px etkileşimli hedef boyutunu zorunlu kılar. Bu site, hidrasyon öncesinde aktif temada her iki düzeyi de okunabilir tutan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyiciyle eşleşir:

`<Menu>` yapılandırma odaklıdır — `items` (`MenuItemDef[]`) geçin ve açık/çapa (anchor) durumunu `useMenu` hook'u ile yönetin. Alt bileşen olarak `<MenuItem>` / `<MenuDivider>` bulunmaz:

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

Öğe yapısı: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`. Sağ tık menüleri için `<ContextMenu>` varyantı da dışa aktarılır.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="tr" />

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü. Yapılandırma odaklıdır — bir `data` dizisi geçin (`<MegaMenuColumn>` alt bileşeni yoktur). `MegaMenu` (otomatik) veya açık `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` varyantlarını kullanın:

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

Gezinme merkezleri için kompakt kartlar. `<NavCard>`, `to` + `linkComponent` üzerinden gezinir (`href` değil); `icon` bir `ReactNode` değeridir. `<NavCardGrid>`, sabit bir `columns` sayısına göre değil `minTileWidth` değerine göre otomatik olarak satır kaydırır:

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

Bir `data` prop'u ile yönetilir — her biri isteğe bağlı bir `subheader` ve bir `items` dizisi içeren bölümlerden oluşan bir dizidir (aktif durum yönlendiriciden otomatik olarak türetilir):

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

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında görünür. Yönlendiriciden geçerli `pathname` (ve isteğe bağlı olarak `search`) değerini verin; bunlar değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100 ms), hızlı geçişlerde yanıp sönmeyi önler.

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

Varsayılan olarak yataydır; dikey bir adım göstergesi için `orientation="vertical"` geçin. `StepperActions` + `useStepper`, ileri/geri/sıfırlama bağlantılarını kapsar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. `{ value, label, content }` biçiminde bir `tabs` dizisi geçebilir ya da `<TabPanel>` alt bileşenlerini bir araya getirebilirsiniz — `<Tabs>`, her panelin `value` / `label` değerinden sekme şeridini oluşturur ve aktif olanı render eder. `onChange` yeni değeri doğrudan alır.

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

`useTabs` hook'u, bileşen dışında ihtiyaç duyduğunuzda aktif değer durumunu sizin için yönetir.

Kontrolsüz sekmeler etkin bir öğeyi seçer. Tüm öğeler devre dışıysa aktif bir panel olmaz. Salt okunur bir önizleme veya hidrasyon bekleyen bir görünüm için seçimi kontrollü `value` ve `onChange` durumunda tutun. `disabled` girdi almayı engellerken seçili içerik okunabilir kalır; sekmeler etkinleştirildiğinde bu seçim korunur.

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve `onClose(value)` sağlayın. Kapatma simgesi o sekmenin bir parçasıdır ve sekme odaktayken **Delete** tuşu kapatma isteği gönderir. Kapatmaya tıklamak etkin olmayan bir sekmeyi seçmez. `closeDisabled`, seçimi kullanılabilir bırakırken kapatmayı askıya alır; `closeLabel` yerelleştirilmiş erişilebilir bir ad sağlar. Aynı seçenekler `TabPanel` alt bileşenlerinde de çalışır. Kapatma bir istektir: onaylama ve kaldırma işlemlerinin yanı sıra kontrollü modda seçim yönetimi de çağırana aittir. Kaldırmanın ardından odak bir sonraki kullanılabilir sekmeye, son sekme kapatıldığında ise bir önceki sekmeye geçer. Tüm sekmeler kaldırıldığında çağıran, oluşturma denetimine veya mantıklı bir sonraki eyleme odaklanmalıdır. Varsayılan sekmeler kapatılamaz olarak kalır.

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

İçeriği `<ScrollSpyProvider>` içine sarın, izlenen her bölgeyi `<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinme bileşeninizi yönlendirmek için görünümdeki bölümü `useScrollSpy()` hook'undan (`activeId`) okuyun. Hepsi bir arada `<ScrollSpy items={…}>` gezinme bileşeni yoktur:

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

Görünümde hangi bölümün olduğunu `activeId` aracılığıyla izler. Dokümantasyon sayfaları tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi en üste kaydırır — yönlendiriciden geçerli `pathname` değerini geçin:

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

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas işaretçilerde kaydırma tutamacı boştayken saydamdır ve kapsayıcı üzerine gelindiğinde veya içinde klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler (forced-colors) modu yerel denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true` değerini alır; kalıcı bir kaydırma tutamacı için `autoHide={false}` ayarlayın. `hideScrollbar` kaydırmayı korurken çubuğu açıkça gizlemeye devam eder. Paylaşılan CSS temeli, iç içe taşma bölgelerine de aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre edilmiş girdilerden oluşan bir **ad alanıdır** —
tek bir çok biçimli `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`, `<Field.Number>` vb. kullanırsınız. Her alan,
çevreleyen react-hook-form `FormProvider` bileşeninden `name` aracılığıyla okur:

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
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` ve daha fazlası bulunur.

Her metin alanı MUI'nin `TextField` prop'larını genişletir ve ek olarak şunları içerir:

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `name` | `string` | react-hook-form alanıyla eşleşir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazında react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` bileşeninden miras alınır |

Formu [`<SchemaProvider>`](./forms.md) ile sardığınızda, Zod
şema mesajları alanlara aktarılır (i18n uyumludur); `rules`
alan bazında geçersiz kılma sağlar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori etiketi (HTML form `<label>` öğesi değildir). Durum rozetleri için
`color` + `variant` kullanın; `StatusLabel` ve
`BooleanLabel` hazır ayarlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

İzole giriş noktası `@omnitron-dev/prism/components/label` şeklindedir. Varyantlar
`soft` (varsayılan), `filled`, `outlined` ve `inverted` değerleridir. Renkli `soft` etiketler,
kontrastı yalnızca paper rengine göre değil, temanın paper yüzeyi üzerine birleştirilmiş yarı saydam dolgularına göre ölçer.
Küçük metinler için en az 4.5:1 kontrast sağlayan bir ton seçerler ve gerektiğinde Prism'in genişletilmiş ton ölçeğini kullanırlar.
Bu aynı zamanda ters çevrilmiş karanlık mod ton rollerine sahip hazır ayarları da kapsar. `inverted` etiketler
karşılaştırma için beyaz yüzeylerini kullanır.

Renkler, temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun bir tonu olmayan düz MUI
paletleri veya yalnızca tarayıcı tarafından çözümlenebilen marka renkleri anlamsal metne geri döner. `sx` görünümü geçersiz kılabilir;
yüzey veya metin rengini değiştirirken ortaya çıkan kontrastı kontrol edin. Rengin yanında
yazılı bir durum bilgisi bulundurun ve ölçeklenmiş görselleştirmelerin içinde okunaklı metin boyutları kullanın.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="tr" />

Temizleme düğmeli, debounce destekli arama girdisi:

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
belirtilen ms kadar sonra tetiklenir (ham dizeyi alır) — her çağrı noktasında
ayrıca `useDebounce` bağlamanıza gerek kalmaz. Dahili bir temizleme düğmesi
mevcuttur. `aria-label` girdiyi yer tutucusundan bağımsız olarak adlandırır;
`clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönlendirilen bir iletişim penceresidir —
hook'un dönüş değerini bileşene spread edin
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

`variant` değeri `'input'` (varsayılan) veya `'calendar'` şeklindedir; iletişim penceresini
yerelleştirmek için `translations` geçin (iletişim penceresi ilk açıldığında isteğe bağlı olarak yüklenen
`@mui/x-date-pickers` paketi için `loading`, `loadError` ve `retry` dahil — yükleme sırasında Escape ve İptal
etkin kalır, Uygula ise alanlar yüklenip doğrulanana kadar bekler ve bir yükleme hatası Yeniden Dene denetimine sahip bir `role="alert"`
bandı gösterir). Ayrıca bir `<DateRangeInput>` (Enter veya Space ile iletişim penceresini açan ve yükleme sırasında bile harici
`startDate`/`endDate` güncellemelerini senkronize eden iki alanlı satır içi form) da dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" girdileri (TTL'ler, zaman aşımları) içindir. Değer **saniye cinsinden** bir süredir
(`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` bir `number | null` (saniye) alır. Birim dizelerini yerelleştirmek için
`labels` geçin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklar ve arama içeren ISO 3166 ülke açılır listesi.
**Varlık içermez** — tüketici `options` listesini (ve
isteğe bağlı olarak bir `getFlagSrc` çözümleyicisini) sağlar; Prism paketinde ülke
verisi yer almaz:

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

TipTap tabanlı zengin metin düzenleyici ve salt okunur işleyici.
`toolbar` prop'u bir **hazır ayar** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) veya açık bir
`{ items: [...] }` yapılandırması alır — salt bir dizi almaz:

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

Değişiklikler düzenleyici işlemi sırasında eşzamanlı olarak iletilir; maliyetli kalıcı kayıt veya önizlemeleri ana taslakta değil, barındırıcı tarafta debounce edin.
Devre dışı bırakılmış araç çubuğu öğeleri `disabled` değerini doğrudan `ButtonBase` bileşenine iletir; böylece
kullanılamayan komutlar Tab gezinmesinde atlanır ve etkinleştirilemez;
`useToolbarState`, `canUndo` ve `canRedo` değerlerini bağımsız olarak değerlendirir, böylece boş bir
geri alma yığını yinelemeyi asla devre dışı bırakmaz.

Bir rotada sözdizimi vurgulama veya düzenleme gerekmediğinde daha küçük paket boyutları için:

- Lowlight dilbilgilerini veya dil seçiciyi pakete dahil etmeden aynı araç çubuğu hazır ayarları ve
  düz düzenlenebilir kod blokları (kod bloğu dil özniteliğini koruyarak) için
  `@omnitron-dev/prism/components/editor/plain` üzerinden `Editor` içe aktarın.
- Düzenleyici bağımlılıklarını çekmeden salt okunur görüntüleme için
  `@omnitron-dev/prism/components/tiptap-renderer` üzerinden `TipTapRenderer` ve
  `registerTipTapNode` içe aktarın.

Depolama formatı TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında taşınabilir,
tam metin araması için indekslenebilir ve ham HTML'den daha güvenlidir.
(İşleyici dışa aktarımı `TipTapRenderer` şeklindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown'ı veya HTML'i görüntülemek için ayrılmış giriş noktasını kullanın. İçerik vurgulanmış kod içeriyorsa stil sayfasını uygulama girişinde bir kez içe aktarın. İşleyici, aldığı içeriğe göre formatı seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (iç bağlantıları istemci tarafında tutmak için
yönlendirici uyumlu bir `Link` geçin).

Sözdizimi vurgulama dilbilgileri olmadan Markdown ve temizlenmiş HTML işlerken,
`@omnitron-dev/prism/components/markdown-view` üzerinden `MarkdownView` (ve `MarkdownProps`) içe aktarın —
`rehypeRaw` → `rehypeSanitize` → özel `rehypePlugins` hattını çalıştırır ve `rehype-highlight` paketini hariç tutarken
`embeddedMedia="text"` desteğini sunar (`content-renderer` içindeki `Markdown`,
`MarkdownView` bileşenini sözdizimi vurgulama ile sarar).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık durumunu
`triggerKey` (varsayılan `'k'` + platformun meta tuşu) üzerinden kendi yönetir — yalnızca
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
shortcut?, onSelect }` biçimindedir. Başlık + anahtar sözcüklere göre bulanık eşleştirme yapar; ok
tuşları + Enter ile seçilir; Esc kapatır. Kontrollü mod için `open` / `onOpenChange` geçin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetim tablolarının üstündeki filtre araç çubuğu — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filtre
türleri. Durum merkezlidir: `filters` (`FilterConfig[]`) bildirin,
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

Her filtre `{ key, type, label, options?, … }` biçimindedir. Modül
ayrıca yönetim tablosu yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell` bileşenlerini dışa aktarır
(veya tam filtre araç çubuğu ile simge barrel dosyasını bir rota chunk'ının dışında tutmak için
`@omnitron-dev/prism/components/admin-filters/admin-data-table` üzerinden yalnızca `AdminDataTable` ve
`@omnitron-dev/prism/components/admin-filters/status-chip` üzerinden yalnızca `StatusChip` içe aktarın).
Satır seçimi onay kutularını ve seçim duyurularını yerelleştirmek için `AdminDataTable` üzerinde
`selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) geçin.
(`<AdminFilters>` dışa aktarımı ve yerleşik görünüm olarak kaydetme özelliği yoktur.) Denetimler kullanılabilir genişlik içinde alt satıra sarar. Bir `search`
filtresi boş alanı kullanmak üzere genişler; seçme ve aralık denetimleri taşmadan önce
küçülür. Araç çubuğu başına bir debounce destekli arama alanı kullanın.

Tarih aralıkları `<key>From` ve `<key>To`; sayısal aralıklar ise `<key>Min` ve
`<key>Max` değerlerini saklar. Bir tarih aralığını güncellemek, diğer filtre değerlerini koruyarak her iki ucu tek bir `onChange` içinde yayar. `date-range`
girdilerini ve takvim açılır pencerelerini yerelleştirmek için `<FilterToolbar>` üzerinde `dateRangeTranslations` ve
`dateRangePickerTranslations` geçin; bir `date-range` girdisindeki filtre bazlı `placeholder`,
ortak tarih aralığı yer tutucusunu geçersiz kılar. Sayısal sıfır dahil olmak üzere kısmi bir aralık etkin sayılır ve sıfırlanabilir. `onReset`, barındırıcının kendi varsayılanlarını geri yüklemesini sağlar.

## Yerleşim ve yardımcı bileşenler {#layout--utility}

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

Sol/sağ bağlantılar için `width`, üst/alt bağlantılar için `height` kullanın (hazır bir `size` prop'u yoktur). `variant` prop'u ile sunulan varyantlar:
- `temporary` (varsayılan) — katman olarak açılır, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünürdür

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın içerik sarmalayıcısı (tutarlı bölüm `gap` değeri, isteğe bağlı `fill`). Başlık veya gezinme yolu (breadcrumb) üst bilgisi **render etmez** — üstüne `<Breadcrumbs>` + bir başlık yerleştirin ya da bir yerleşim (layout) kullanın. Gezinme yolu için bağımsız `<Breadcrumbs>` bileşenini (yukarıda) kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, mevcut sayfadaki başlıklar için ise `DocSectionNav` kullanın. Başka bir sekmede açılabilmesi için her sayfaya kararlı bir ID ve `href` verin. Mevcut sayfa ID'sini `activeId` olarak geçin. Yalnızca konuları gruplayan bir bölüm için `children` değerini sağlayın ve `href` alanını eklemeyin.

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

#### Etkinleştirme öncesinde mevcut sayfayı geri yükleme {#sidebar-position}

Statik bir Lumen yerleşiminde `DocSidebar`, mevcut sayfa için başlatıcıyı otomatik olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir. Kök öğesini kaydırılabilir bir `nav` veya `aside` öğesinin **içine** yerleştirin. Sunucu ve istemcide kararlı bir başlık ve ilk öğe ID'si kullanın.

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

Lumen, belge başına bir başlatıcı toplar. Klavye odağına, kenar çubuğu içindeki parça (fragment) hedeflerine ve okuyucunun manuel kaydırma konumuna saygı duyar. Sunucu kancası (hook), toplayıcı bir renderer olmadığında veya devre dışı bırakıldığında boş bir nesne döndürür. Betikler devre dışı bırakıldığında mevcut bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma tabanlıdır — bir `items` dizisi geçin (`<Accordion.Item>` alt bileşeni yoktur). Varsayılan olarak aynı anda tek panel açılır; birden fazla panelin açık kalmasına izin vermek için `multiple` geçin:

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

Öğe yapısı: `{ id, title, subtitle?, content, icon?, disabled? }`. Ayrıca kolaylık sağlayan bir `<SimpleAccordion>` sarmalayıcısı da dışa aktarılır.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü, animasyonlu gradyan kenarlığa sahip bir `Box` olan `AnimateBorder` bileşenini ve framer-motion özelliklerini tembel yükleyen (lazy-load) bir sağlayıcı olan `MotionLazy` bileşenini dışa aktarır (genel amaçlı bir `<Animate type="fade-up">` giriş sarmalayıcısı yoktur):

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

Bir SVG'yi satır içi (inline) olarak yerleştirir ve CSS maskesi aracılığıyla renk uygular (varsayılan olarak `currentColor` kullanır — örneğin `sx` üzerinden herhangi bir CSS rengi veya tema belirteci geçebilirsiniz):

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

Durum, Prism ayarlar deposu (`@omnitron-dev/prism/state` içindeki `useSettingsStore`) tarafından desteklenir ve localStorage üzerinde kalıcı olarak saklanır.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişikliklerden oluşan bir akış render eder (tek bir `<Changelog>` bileşeni yoktur — `<ChangelogEntry>` alt bileşenlerinden oluşan bir `<ChangelogTimeline>` oluşturun):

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
- **Klavye gezinmesi** — menüler, sekmeler, adım göstergeleri, komut paleti ve lightbox için tam özellikli destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum göstergeleri için `srOnly` stil yardımcısı, `SkipLink` ve `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` tercihine saygı duyar.

Düğmeler, girdi alanları ve seçim kutuları, kutudan çıktığı haliyle WCAG 2.1 AA uyumlu olan MUI v9 erişilebilirlik temelini miras alır.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni, temelindeki DOM öğesini standart `ref` prop'u üzerinden dışa açar. React 19, `ref` değerini doğrudan prop'lar üzerinden iletir — katmanlanması gereken **bir `forwardRef` sarmalayıcısı yoktur** ve kullanan çağrı noktalarının da `React.forwardRef` kullanması gerekmez.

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

İmperatif bir tutamak (handle) dışa açan bileşenler, tutamak türünü kendi props arayüzlerindeki `ref?: Ref<HandleType>` alanıyla ekler — çağrı noktasında aynı ergonomi sağlanır ve tüketici tarafında `useImperativeHandle` seremonisine gerek kalmaz.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekleyen bileşenler (`<TextField>`, `<Select>`, `<Autocomplete>`, …) için Prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır. Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` biçimleri geriye dönük uyumluluk için hâlâ çalışır ancak MUI v9 geliştirme modunda kullanımdan kaldırma uyarısı verir — her bir tüketiciye dokunduğunuzda `slotProps={{ input: { … } }}` vb. biçime geçin.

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

Aynı geçiş Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) ve Autocomplete (`componentsProps` → `slotProps`) için de geçerlidir.

## Bileşen içe aktarımları {#per-component-subpaths}

Aşağıdaki kontroller için bileşen varil (barrel) dosyasını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için özel giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ayrıca dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` içinden dışa aktarılır ve burada ayrı bir girdisi yoktu. Uydurma örnekler yerine gerçek imzalarıyla listelenmiştir — eksik olan yalnızca var olduklarının belirtilmesiydi.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` üzerine kurulu pencereli liste. Satırları bağlandıkça ölçer; bu sayede **değişken yükseklikler çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. Önbelleğe alınmış satır ölçümlerinin kaydırma ve ilgisiz üst bileşen yeniden render'larında korunması için `getKey` değerini kararlı tutun ve sıralama değiştiğinde yeni bir `items` dizisi geçin. Üst bileşen yükseklikle sınırlandırılmadığında, örneğin bir Dialog içinde `maxHeight` ayarlayın (otomatik yükseklikli görünüm alanlarının görünür kalması için `'strict'` yerine `contain: 'content'` uygular). `onEndReached`, gerçek kaydırma mesafesini `loadMoreThreshold` değerine göre ölçer ve eşiğe her ulaşıldığında bir kez (ve sona eklenen öğeler aralık içinde kaldığında tekrar) tetiklenir |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara (grid) hücresine sarar |
| `ContentRoot` | styled `div` | İçerik oluşturucunun içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şerit (rail) içeren [Belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, … }` | `Markdown` (`content-renderer` içinde) sözdizimi vurgulama ekler; `MarkdownView` (`@omnitron-dev/prism/components/markdown-view`) vurgulama gramerleri olmadan temizlenmiş (sanitized) Markdown + HTML render eder |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçicinin veri kümesini yüklemeden bir setten tek bir emoji (bağımsız alt yol `@omnitron-dev/prism/components/emoji`; Twemoji SVG hata durumu her `native` glif için izole kalır) |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak başarısız olduğunda bir simgeye geri düşen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içinde gösterilen uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcı olmadan Snackbar — üstünde `<PrismProvider>` bulunmayan bir yüzey için |
| `CustomPopover` | `{ … }` | `usePopover()` kancasının kendisi için oluşturulduğu açılır pencere (popover) |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayısı ile üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Grafiklerden bağımsız olarak da kullanılabilen gösterge (legend) satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik biçiminde yükleme iskeleti |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini` gezinme API'sini oluşturur ve yukarıda belgelenmiştir. Bunların bir araya getirildiği parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir projenin dört ön ayarın kapsamadığı bir gezinme biçimi oluşturabilmesi için dışa aktarılır. Yalnızca böyle bir durumda bunlara başvurun; erişilebilirlik davranışını ön ayarlar taşır.

### Diğer yerler {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` bileşenlerinin kendi sayfası vardır: [Haritalar](./maps.md). `Field.*` girdi bileşenleri ise [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tipli belge → React akışı ekler. `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapaları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hattını ve tanılamaları döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için `mermaid` kod bloğu ve kayıtlı bir widget için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` içeren `:::tabs` yapıları yönerge sözdizimini kullanır. Özel widget'lar, açık ve sürümlü prop doğrulamasına sahip sıradan, barındırıcıya ait React bileşenleridir. Kaynak metin JavaScript içe aktaramaz, bileşen kaydedemez veya erişim yetkisi veremez. Kayıt defterleri süreç genelindeki duruma değil, her belgeye ayrı ayrı aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini de sunar; mevcut küresel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar, kaynak tanılamalarıyla birlikte etkisiz olarak kalır. Desteklenmeyen diyagram motorları kendi kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven devre dışı bırakılarak ve genişletme/boyut sınırlarıyla çalıştırılır. Mermaid kaynağı işleyici yapılandırmasını değiştiremez; oluşturulan SVG temizlenir ve sayfaya belge kontrollü CSS eklemeden yerleşim stillerini koruyarak yalıtılmış bir SVG görseli olarak gösterilir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görsel sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınarak uygulanır. Diyagramlar doğal genişliklerine kadar ortalanır ve yatay kaydırmaya geçmeden önce dar ekranlarda %75 oranına kadar küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` içinden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` işlevlerini yeniden kullanabilir. Açık `{#id}` başlık çapaları, ad alanlı parça bağlantıları ve Docusaurus tarzı çağrı kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, fazladan iki nokta üst üste işaretli iç içe çağrı kutuları, eşleşmeyen düz açılış işaretleri, kod/matematik/ham HTML içindeki bozulmamış kod blokları ve tam bir HTML yorumunun veya basit bir eşleşmiş `<div>` etiketinin hemen ardından gelen çağrı kutuları) kullanan içerikleri işlerken `sourceProfile="docusaurus"` geçin. Güvenilmeyen veya özel mesaj işleme senaryolarında `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown` ve `@omnitron-dev/prism/components/markdown-view` içindeki `MarkdownView`, sıradan bağlantıları tıklanabilir tutarken görsel açıklamalarını göstermek için `embeddedMedia="text"` seçeneğini destekler. Kaynak/AST/blok/kenar sınırları kabul edilen girdiyi sınırlar, **yürütme süresini değil**: Mermaid tarayıcının ana iş parçacığında çalışır. Barındırıcıya ait widget'lar, barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu işleyici yalnızca sunum sağlar; kanıt denetimi veya alana özgü kanıt semantiği sunmaz. Değişmez revizyon kimliği, özet doğrulaması, yetkilendirme ve yayınlama barındırıcının sorumluluğundadır. Bilinmeyen veya başarısız olan bloklar, başarılı bir doğrulama gibi görünmek yerine kaynaklarını korur.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Tiptap/ProseMirror kullanan ve `ResearchDocument` ile aynı Markdown, matematik, diyagram ve widget sözleşmesini paylaşan blok tabanlı bir bilimsel düzenleyici.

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

`initialSource` bilinçli olarak yalnızca başlangıç değeridir; her tuş vuruşunda denetlenen bir dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça çözerken React `key` değerini değiştirin. `onChange` eşzamanlı ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi geciktirilmiş bir güncellemeyi beklemez. Dahili ProseMirror JSON'ını değil, döndürülen Markdown'ı kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri, çakışmalar ve iş birliği barındırıcının sorumluluğundadır.

| Prop | Amaç |
| ---- | ------- |
| `initialSource` | Başlangıç Markdown içeriği. Değiştirilmeyen bloklar için özgün kaynak korunur. |
| `onChange` | İşlem anlık görüntüsü; tüm uygulamanın yeniden işlenmesini önlemek için en son anlık görüntüyü bir ref içinde tutun. |
| `ref` | `getSnapshot()` ve `focus()`. |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluk sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık ve kapsamlı `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok tarifleri. |
| `blockControls` | Tek bir bağlamsal blok kenar çubuğu gösterir (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Tema uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir bir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı widget'lar ve desteklenmeyen sözdizimleri, bilimsel önizleme ve kaynak iletişim kutusuyla birlikte atomik bloklar olarak kaynaklarını korur. Bağlamsal kenar çubuğu, üzerine gelinen veya seçili olan blokta ekleme ve blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı kısayolu işaretçi olmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, bayat kimlikleri reddeder ve taşınan bir paragrafın içindeki imleci korur. Her ayrık blok işlemi, bitişik yazma işlemlerinden ayrı bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar çubuğu bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri ve bütçe aşan işlemler sessizce düzleştirilmez veya kırpılmaz, reddedilir; bir ProseMirror filtresi bir belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası üretir ve kullanıcının girdisini bozmadan iletişim kutusunu açık tutar.

Dokunulmayan bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen destekli bloklar Markdown kaçış karakterleriyle serileştirilir. Bu, her düzenlemeden sonra **birebir bayt koruma** iddiası değildir: HTML pano aktarımı sıradan Markdown'ı kurallı biçime dönüştürebilir. Formül atomları, opak bilimsel kaynaklar ve desteklenen biçimlendirmeler korunur. Başvuru tarzı bağlantılar, hizalanmış tablolar ve bilinmeyen yapılar yıkıcı biçimde yaklaşıklaştırılmak yerine kaynak blokları olarak kalır. Oturum blok kimlikleri kararlı yayın veya alıntı kimlikleri değildir; değişmez sürüm kimliğini ve kaynak konum belirleyicilerini uygulamanın modelinde saklayın.

Bilimsel önizlemeler görünüm alanına yakınken etkinleştirilir. React her işlem için üst belgeyi yeniden işlemez; değiştirilmeyen blokların serileştirmesi değişmez ProseMirror düğümüne göre önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belge boyutuyla orantılı maliyetlere sahiptir ve React düğüm görünümlerinin de bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı olarak ölçün; sabit zamanlı düzenleme veya keyfi belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tipli bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli, React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki, sıralı ve adlandırılmış girdi ile çıktı geçişlerine sahip birinci sınıf bir düğümdür; ilgisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi onaylamaz. İlişkinin bir alıntı, hipotez, türetme veya başka bir ilişkiyi temsil edip etmediğini barındırıcı belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan başvuruları reddeder. Varlık ve ilişki kimliklerinin bağımsız ad alanları vardır.

| Prop | Amaç |
| ---- | ------- |
| `data` | Varlıkları ve ilişkileri içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılamalar. |
| `onSelect` | Seçimi temizleme dahil varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrası görsel koordinatlar; anlamsal bir grafik mutasyonu değildir. |
| `renderDetails` | Seçili nesne için barındırıcı denetçisi. |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki minimum tuval alanı boşluğu; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimi cinsinden satır kaydırmadan önceki maksimum etiket genişliği; varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita seçimi paylaşır. Genişletme denetimi, seçimi ve yerleşimi korurken erişilebilir adını görünür grafik başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt iletişim kutusunu kapatır ve klavye odağını genişletme düğmesine geri döndürür (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilir dizin denetimleri ve bir liste görünümü, uzamsal gezinmeye alternatifler sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü atlanan ilişkileri açıkça bildirir. Büyük bir grafik, kullanıcının bir komşuluk seçtiği bir dizinle başlar; bu görünümde eksik olan bir kenar, eksik bir ilişki anlamına gelmez. Yalnızca yetkili verileri geçirin: bu sunum bütçesi erişim denetimi, depolama sınırı veya sunucu tarafı sayfalama yerine geçen bir mekanizma değildir. Varsayılan ızgara, nedensel bir sıralama değil belirlenimci bir başlangıç yerleşimidir. Koordinat sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçülmüş yerleştirme katmanını paylaşır. Her sıralı geçiş, yinelenen katılımcılar da dahil olmak üzere tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzağa yerleştirir. Kaydırılan etiketlerin kendi yol orta noktalarına uzanan noktalı bir kılavuz çizgisi vardır. Yerleştirme, ölçülen geometri için belirlenimcidir; küresel olarak en küçük bir yerleşim olduğunu iddia etmez veya konum üzerinden anlamsal öncelik kodlamaz.

Bileşen; yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde yerleşimi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdırma denetimi düğüm sınırları dışındaki etiketleri de kapsar; sonraki düzenlemeler kullanıcının görünüm alanını korur. Kabul edilen tüm kenarlar bağlı kalır; böylece görünüm alanı kırpma rolleri sessizce atamaz veya yerleşimlerini değiştiremez. `visibleBudget` yine de kabul edilen oluşum projeksiyonunu sınırlar. İlişkisini ve tam sıralı port listesini incelemek için bir çizgi seçin; aranabilir dizin klavye alternatifi olarak kalır. Odağı koruyarak iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içindeki `useKnowledgeNavigation` kancasını kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel editör, uyumsuz ikinci bir belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sunar; Lexical başka bir editör durumu ve eklenti sistemi sağlar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri kendiliğinden daha hızlı değildir. Seçilen yol, Prism'in barındırıcıya ait MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında tutar. Tiptap'ın [performans rehberi](https://tiptap.dev/docs/guides/performance), işlem aboneliklerine ve yalıtılmış React işlemesine yön vermiştir.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. React Flow'un [performans rehberi](https://reactflow.dev/learn/advanced-use/performance), kararlı düğüm bileşenlerine, önbelleğe alınmış (memoized) projeksiyonlara ve sınırlandırılmış görünümlere yön verir. Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri, gerçek ölçek ölçüldükten sonra toplu genel bakışlar için barındırıcı düzeyinde olası seçenekler olmaya devam eder. Mevcut bileşen sınırsız milyon düğümlü bir tuval veya anlamsal çıkarım motoru değildir. Her iki bileşen de uygulamaya ait etiketleri, verileri, politikaları ve uzantı kayıt defterlerini destekler; ikisi de belirli bir alan arka ucu gerektirmez.

Prism araştırma editörü, açık Tiptap/ProseMirror çekirdeği üzerine bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama formatı veya kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık barındırıcı protokolleri gerektirir ve blok denetimleri tarafından ima edilmez. Tarayıcı kabul paketi gerçek sürüklemeyi, klavye ile taşımayı, dar koyu düzenleri, erişilebilirliği ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği beforeinput-to-animation-frame zamanlamalarını kaydeder; bunlar saha INP ölçümü veya en hızlı editör iddiası değil, yerel tanılama ölçümleridir.

### Ek dışa aktarılan bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri seti; rota kapsamında tutmak için alt yolu üzerinden içe aktarın) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Seçici arama kataloğu olmadan tekil emoji glifi işleyicisi |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama gramerleri olmadan temizlenmiş Markdown + HTML işleyicisi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Editör bağımlılıkları olmadan salt okunur yapılandırılmış TipTap görünümü |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Farklı SVG şekillerine sahip erişilebilir ortak aralıklı sayısal karşılaştırma tablosu |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak korumalı erişilebilir opak imleç sayfalama çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Sunucudan bağımsız kesin ondalık ve coin tutarı biçimlendirme yardımcıları (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React veya MUI olmadan sunucudan bağımsız güncelleme izleyici fabrikası |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve üzerine gelme duyarlı kaydırma oklarına sahip CSS kaydırma kilitli yatay öğe rayı |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ipucuyla birlikte `later` → `soon` → `urgent` → `overdue` durumları arasında geçiş yapan yerel ayar duyarlı geri sayım durum çipi |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Düzeni koruyan yükleme durumuna sahip daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Denetimli/denetimsiz akordeon durum yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Zorunlu sınır tetikleyici ve yığın izi ayrıştırma yardımcıları |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown spoiler eklentisi ve HTML↔Markdown dönüştürme yardımcıları |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Özelleştirilebilir TipTap araç çubuğu ilkelleri ve uzantıları |

## İsteğe bağlı bileşen içe aktarmaları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları aracılığıyla içe aktarır. Yayınlanan derlemede her girişin hem JavaScript hem de tür bildirimleri bulunur; böylece uygulamalar haritaları veya zengin metin editörlerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ayrıca `content-renderer`, `knowledge-graph`, `map`, `research` ve `research-editor` için özel `*/styles.css` stil sayfası alt yolları).

`PrismProvider` ve çekirdek kancaları için `@omnitron-dev/prism/core` (`stylis-plugin-rtl` olmayan sabit LTR uygulamalar için `@omnitron-dev/prism/core/ltr`), hafif MUI v9 ilkelleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, düzen bileşimi için `@omnitron-dev/prism/layouts`, depolar için `@omnitron-dev/prism/state`, RPC ve kimlik doğrulama korumaları için `@omnitron-dev/prism/netron` ve istemci arayüzü bağımlılıklarından kaçınırken sunucudan bağımsız `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` giriş noktalarını kullanın. Kök barrel dosyası uyumlu kalmaya devam eder, ancak isteğe bağlı içe aktarmalar tüketiciye bağımlılık grafiği üzerinde daha sıkı bir denetim sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulmuş tam sayfa bileşikleri
- [Düzenler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema odaklı formlar
- [Kanca kataloğu](./hooks-catalog.md) — tüm 55 React kancası
- [Tema](./theme.md) — renkler, tipografi, koyu mod
