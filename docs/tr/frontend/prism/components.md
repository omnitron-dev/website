---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism'deki widget'lar için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "d2d4a7372837a278"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Kaynak kodu** bölümünü açın.
Bu başvuru kılavuzu JavaScript devre dışıyken de kullanılabilir.

| Görev | Şuraya git |
| --- | --- |
| Bir hatayı açıklayın veya ilerleme gösterin | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunun | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunun | [Veri görüntüleme](#data-display) |
| Ekranlar arasında gezinin | [Gezinme](#navigation) |
| Girdi toplayın | [Formlar](#input--form) |
| Bir sayfayı düzenleyin | [Yerleşim araçları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Bir belge çalışma alanı oluşturun | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Eksiksiz ekran bölümleri için [blokları](./blocks.md) kullanın.
Bir bileşeni entegre etmeden önce [içe aktarmaları](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog)
kontrol edin.

## Durum ve geri bildirim {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Bu örnek geçerli bir durumda başlar. `FormAlert` bileşenini incelemek için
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
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Simgeyi ve rengi belirler |
| `title` | `ReactNode` | — | Kalın başlangıç satırı |
| `onClose` | `() => void` | — | Kapatma geri çağrısı (kapatma düğmesini yalnızca `closable={true}` olduğunda render eder) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilmiş) | Geçersiz kılma (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini göster (`onClose` işlevinin bir düğme render etmesi için gereklidir) |

**`<FormAlert>`**, **satır içi** form hataları için standart
yüzeydir; toast/snackbar ise geçici arka plan olayları için
ayrılmıştır. Varsayılan olarak `severity="error"` kullanır; mesajı
**children** olarak geçirin (`error` prop'u yoktur). `react-hook-form`
ile birlikte kullanımı:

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

Yeni bir derleme (build) geldiğinde düzenleyiciyi mount edilmiş halde tutun.
Uygulama başına bir izleyici oluşturun ve bildirimini yönlendiricinin (router)
üstünde render edin. Okuyucu (reader) uygulamanıza aittir. Bu örnekte sunucu
`/build.json` adresinde `{ "version": "…" }` yayınlar ve HTML eşleşen bir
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
bekletmeyi açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç noktası
kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her durumun nasıl
görüntüleneceğine karar verin.

| Anlık Görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | Ayrıca ilk okumadan önceki başlangıç sunucu anlık görüntüsüdür. |
| `scheduled` | Engelleyici olmayan bir duyuru | Epoch milisaniyesi cinsinden isteğe bağlı `checkAt` değeri başka bir okuma ister. Bu zamana ulaşılması tek başına bir bekletme başlatamaz. |
| `holding` | Zorunlu `title` içeren bir modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinden sonra `updates.hold(data)` çağrısı. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` seçeneğini sunun. |
| `available` / `load-error` | Sizin sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya Vite önyükleme (preload) hatası. Kaynak hatası tek başına bir güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi kendi bileşeniyle birlikte başlatır ve serbest
bırakır. Varsayılan yoklama aralıkları normalde 60 saniye, engellendiğinde ise
5 saniyedir. Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya çevrimdışı
sekmeler yoklamayı durdurur ve geri dönüldüğünde yeniden kontrol eder. Başarısız
bir okuma tek başına bir bekletmeyi temizleyemez. Formu modalın arkasında mount
edilmiş halde tutun. Escape tuşu ve arka plan (backdrop) tıklamaları modalı
kapatamaz. İzleyici hiçbir zaman sekmeyi yeniden yüklemez veya bir kullanıcı
işlemini yeniden denemez. React veya MUI'yi içeri çekmeden izleyiciyi erken bir
önyükleme modülünde veya sunucudan bağımsız kodda başlatmak için
`createUpdateMonitor` işlevini (ve `UpdateMonitor`, `UpdateMonitorOptions`,
`UpdateObservation`, `UpdateSnapshot` türlerini)
`@omnitron-dev/prism/update-monitor` üzerinden içe aktarın; bu modül,
`useUpdateMonitor` ve `UpdateNotice` öğelerini UI giriş noktasında tutarken
`@omnitron-dev/prism/components/alert` ile birebir aynı fabrika işlevini dışa
aktarır.
[Console'un başarısız bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` ayrıca Console ve iş birlikçi
araştırma çalışma alanları tarafından kullanılan, klavyeyle erişilebilir bir
bildirim iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa aktarır.
İletişim kutusunu açmak öğeleri hiçbir zaman otomatik olarak okundu işaretlemez;
ana uygulama (host), yetkilendirilmiş ve sayfalanmış `items: NotificationCenterItem[]`,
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

Geçici genel bildirimler. `<PrismProvider>` otomatik olarak bir snackbar
barındırıcısı (host) mount **etmez**; `useSnackbar()` işlevini çağırmadan
önce uygulamanızı `<SnackbarProvider>` (`@omnitron-dev/prism/components/snackbar`
veya `@omnitron-dev/prism` üzerinden) ile sarmalayın:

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
    <SnackbarProvider defaultDuration={4_000}>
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
`info` / `close` kısayollarını da sunar. `defaultDuration`, `defaultPosition`
ve `sx` seçeneklerini `<SnackbarProvider>` üzerinde yapılandırın (`maxSnackbars`
uyumluluk amacıyla prop türünde tanımlanmıştır ancak çalışma zamanında yoksayılır:
aynı anda en fazla bir snackbar render edilir ve her `show()` çağrısı mevcut
olanı değiştirir).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` kontrollü bir bileşendir — `open` /
`onClose` / `onConfirm` prop'larını bağlayın (`useConfirmDialog` hook'u yoktur):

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

`onConfirm` eşzamansız (async) olabilir; çözümlenirken bir yükleme göstergesi
göstermek için `loading` geçirin. `<ConfirmDialog>` dahili olarak hem
`onConfirm` hem de `onClose` işlevlerini eşzamanlı bir `acting` ref'i ile korur;
böylece React devre dışı (disabled) durumu işlemeden önce hızlı çift tıklamalar
veya yeniden giren (re-entrant) geri çağrılar yoksayılır ve `loading` etkinken
eşzamansız işlemler kilitli tutulur. Ayrıca bir `<DeleteDialog>` ön ayarı da dışa
aktarılır. Masaüstü, `fullScreen` ve `scroll="body"` davranışlarını değiştirmeden
`sm` kırılma noktasının altında bir alt sayfa (bottom sheet; `90dvh`'ye kadar,
safe-area ve `env(keyboard-inset-height)` uyumlu, kaydırılabilir içerik ve alt
satıra sarılabilen eylemler) render etmek için `<ConfirmDialog>` veya
`<DeleteDialog>` üzerinde `mobileSheet` (varsayılan `false`) geçirin — ya da
`@omnitron-dev/prism/components/confirm-dialog` üzerinden dışa aktarılan
`mobileDialogSheetSx` yardımcısını özel bir MUI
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

Bir incelemenin güvenli bir şekilde kapatılamadığı durumlarda `onClose` prop'unu
vermeyin; kapanıştan sonra odak `useOverlayFocusReturn` aracılığıyla tetikleyiciye
geri döner.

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
alt öğeyi sarmalayın (fragment değil).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı (viewport) yükleme çubuğu — tipik kullanım alanı Suspense fallback'idir:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden render etmek için `portal` geçirin veya ilerleme
göstergesini `slots.progress` / `slotProps.progress` aracılığıyla geçersiz
kılın. `SplashScreen` (markalı tam ekran) ve `Spinner` (satır içi) de
dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veri yüklenirken gösterilen animasyonlu yer tutucu.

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
adlandırılmış illüstrasyonlar yoktur). `icon` dairesel renkli bir sarmalayıcı
içinde render edilir; `illustration` ise olduğu gibi render edilir.
`SearchEmptyContent` ve `LoadingEmptyContent` ön ayarlı varyantlardır.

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
hatalarını yakalamaz — bunlar genel pencere (window) hata işleyicilerinden
geçer. Yerleşik hata ekranını (geliştirme modu yığın ayrıntılarıyla birlikte)
kullanmak için `fallback` prop'unu vermeyin.

Outlet çevresine bir rota sınırı yerleştirin ve kalıcı düzenleyicileri bunun
dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa, sınır fallback'i
bir kez gösterir. Anahtarlardaki sonraki bir değişiklik, halihazırda görünür olan
bir fallback'i sıfırlar. Bu, aynı güncelleme sırasında başarısız olan rotanın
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

Doğrusal (linear) ve dairesel (circular) varyantlar; belirli (determinate) ve
belirsiz (indeterminate) modlar. (Tek bir `<Progress>` dışa aktarımı yoktur —
ilgili bileşeni seçin.)

`CountdownRing` bir süre boyunca değil, bir **son zamana** (`Date` veya ISO
dizesi) doğru geri sayar: yeniden mount edilme ve sekmenin arka plana alınması
durumlarında bile doğruluğunu korur; bir süre zamanlayıcısı bu iki durumda da
yanılır. `totalMs` yalnızca dolu kesir için paydadır — belirtmezseniz halka
dolu olarak başlar. `warningThresholdMs` değerinin altında `warningColor`
rengine, son zaman geçildiğinde ise `expiredColor` rengine geçer.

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

`StatCard`, `label` ve `value` (her ikisi de zorunlu) ile birlikte `change`
(yön göstergesiyle render edilen yüzde değeri), `icon`, `color`, `subtitle`
ve `loading` prop'larını alır. `Omit<CardProps, 'children'>` türünü
genişlettiği için `title` geçerli bir prop'tur — `Card` bileşeninden miras
alınır — ancak istatistik değerinin değil *kart başlığının* yerini tutar.
`title` ve `total` verilen bir kutucuk, altında boş bir istatistik alanı olan
bir başlık render eder; bu yüzden yanlış prop çifti ilk bakışta bozuk
görünmeyebilir. Dar kapsayıcılarda `StatCard` satır içi bir container query
kullanır (`containerType: 'inline-size'`, `icon` sağlandığında
`containIntrinsicInlineSize: '12rem'`): metin sütunu düzgün biçimde alt
satıra kayar (`minWidth: 0`, `overflowWrap: 'anywhere'`), yükleme iskeletleri
`maxWidth: '100%'` ile sınırlandırılır ve dekoratif `icon` sarmalayıcısı
(`aria-hidden="true"`) `10rem` altında otomatik olarak gizlenir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart üst başlığı |
| `subheader` | `ReactNode` | — | Kart üst alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst başlık yuvası |
| `actions` | `ReactNode` | — | Alt bilgi (footer) eylem satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu (padding) kaldırır |

`Card`, MUI'nin `Card` bileşenini genişletir; bu nedenle MUI prop'ları
(`onClick`, `elevation`, `sx`, …) doğrudan iletilir. `CardSection` ve
`StatCard` da dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde
düzenlenir — `<Card>` tek başına yerleşim (layout) yönetmez.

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
| `src` | `string` | — | Görsel URL'si; başarısız olursa baş harflere düşer |
| `name` | `string` | — | Baş harfler ve alt metni için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayaç) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Yedek gösterim **deterministiktir** — aynı ad her zaman aynı renk + baş
harfleri üretir; böylece kullanıcılar fotoğraf olmasa bile görsel olarak
ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"`
kullanın). Sayı bindirmesi (count overlay) için (`count` / `max` ile)
`<CountBadge>` yardımcısı daha ergonomiktir; `<StatusDot>` ise tek başına bir
durum noktası render eder:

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

`max`, görüntülenen değeri `+` ekiyle sınırlar (`99+`); `variant="dot"` sayı
olmadan renkli bir nokta gösterir.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="tr" />

Düşük seviyeli tablo bileşenidir. Çoğu uygulama tablosu için filtreleme,
sıralama, sayfalama ve satır eylemleri ekleyen
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya
`<AdminDataTable>` (`components/admin-filters` altından yeniden dışa aktarılır)
tercih edilmelidir.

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

Prism 0.4.13 sürümünden itibaren her kaydı tanımlayan sütuna `rowHeader: true` verin. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece ekran okuyucu başka bir sütundaki ölçümü okurken ilgili kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — geçerli sayfadaki her
grup için etiketli bir `<tbody>` render eder; seçilemeyen `data-group-header`
satırları `TableViewport` ok tuşu gezinmesinde atlanır, sayfalama sayımlarının
dışında tutulur ve satır geri çağırmalarında orijinal sayfa indeksleri korunur)
ve `loading` prop'larını destekler (bkz. `TableProps`). Hem `Table` hem de
`AdminDataTable`, yerelleştirilebilir bir `scrollLabel` ile sınırlandırılmış ve
klavyeyle odaklanabilen bir `TableViewport` kullanır. Sayfalama kaydırma
bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar
(`onRowsPerPageChange` verilmediğinde sayfa başına satır seçicisini gizler,
etkin sayfa boyutunu tekilleştirir ve yeniden açıldığında sayfalama menüsünün
gezinen odağını sıfırlar); `maxHeight` satır yüksekliğini sınırlar. Yapışkan
başlık hücreleri opak bir tema yüzeyi kullanır. `onRowClick` tanımlı satırlar,
satırın kendisi odaktayken Enter ve Space tuşlarını kabul eder; iç içe
kontrollerden gelen klavye olayları kendi varsayılan davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu
kullanın. `AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için
`ColumnDef.minWidth` kabul eder. Bileşenlerden oluşturulmuş bir MUI tablosu
için aynı viewport'u doğrudan yeniden kullanabilirsiniz:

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

Ekran okuyucu kullanıcılarının ve gören okuyucuların görsel işaretçilerin
yanında kesin değerlere ihtiyaç duyduğu ortak aralıklı sayısal karşılaştırmalar
için `@omnitron-dev/prism/components/table` (ayrıca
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
eder. Her satır dört farklı işaretçi şeklinden birini kullanır (`'circle' | 'square' | 'diamond' | 'triangle'`);
`0` aralığın başlangıcında render edilir, `null` işaretsiz olarak
`missingLabel` (varsayılan `'—'`) değerini gösterir ve geçersiz sınırlar,
yinelenen kimlikler, desteklenmeyen şekiller veya aralık dışı değerler
`RangeError` fırlatır.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (ayrıca
`@omnitron-dev/prism/components/admin-filters`,
`@omnitron-dev/prism/components` ve `@omnitron-dev/prism` üzerinden yeniden
dışa aktarılır), `TableViewport` üzerine inşa edilmiş sunucu sayfalamalı,
sıralanabilir, seçilebilir bir yönetim tablosu sağlar ve sorgu veya
yetkilendirme değişiklikleri arasında bayat satırların ve erken hesaplanmış
toplamların sızmasını önlemek için açık okuma durumu ayrımına sahiptir.

| Durum | Prop'lar | Render edilen davranış |
| --- | --- | --- |
| İlk okuma veya kapsam değişikliği | `loading={true}` (`refreshing`'e göre önceliklidir) | Tabloda `aria-busy="true"` ayarlar, meşgul tablonun dışında bir `role="status"` etiketi (`loadingLabel`, varsayılan `'Loading data…'`) render eder, `aria-hidden` iskelet satırları gösterir ve önceki satırları, `loadError`, `renderExpanded`, `bulkActions` ve `TablePagination` öğelerini gizler (erken `0–0 of 0` toplamlarının görünmesini engeller). |
| Aynı yetkili sayfanın yenilenmesi | Onaylanmış `data` ile `refreshing={true}` (`loading={false}`) | `aria-busy="true"` ayarlar, tablonun dışında `refreshingLabel` (varsayılan `'Refreshing data…'`) bildirimini duyurur, mevcut satırları ve aralığı salt okunur biçimde görünür tutar, sıralamayı, seçimi, `TableViewport` klavye gezinmesini ve sayfalamayı devre dışı bırakır, `bulkActions` ile kısmi `loadError`'ı gizler, `<tbody>` üzerinde `inert` ayarlar, anahtarlı bir satırdan (`rowKey` veya `row.id != null` / `data-keyed`, etkileşimli satırları `tabIndex={-1}` tutarak) klavye odağını `TableViewport` (`[role="region"]`) üzerine park eder ve temiz bir yenilemeden sonra odağı tam olarak o DOM düğümüne geri yükler (sayfalama/sıralama değişikliklerinde, kullanıcı etkileşiminde veya kayıp satırda geri yüklemeyi iptal eder) ve hücreler veya genişletilmiş satırlar içindeki **React portal'larından** gelen işaretçi, tıklama, değişiklik, gönderim ve klavye etkinleştirmelerini engeller (`Tab` ve `Escape` odak hareketi ve kapatma için etkin kalır). |
| Kullanılabilir satır olmadan yenileme | `data={[]}` ile `refreshing={true}` | Yalnızca `refreshingLabel` durumunu ve `aria-hidden` iskeletleri render eder; `emptyMessage`, `loadError`, sayfalama ve `Previous page` öğelerini gizler. |
| Onaylanmış boş sorgu | `data={[]}`, `total={0}`, `!loading && !refreshing`, `loadError` yok | Sayfalama aralığı olmadan ve etkileşimsiz düz sıralama başlıklarıyla `<EmptyIcon />` ve `emptyMessage` (`role="status"`) render eder. |
| Boş sonraki sayfa | `data={[]}`, `total > 0`, `!loading && !refreshing`, `loadError` yok | `paginationLabels.emptyPage` (varsayılan `'No rows on this page'`) duyurusunu yapar ve yanıltıcı bir aralık göstermeden `page > 0` olduğunda odaklanabilir bir `Previous page` düğmesi (`paginationLabels.previousPage`) render eder. |
| Okuma başarısız | Boş olmayan `loadError`, `!loading && !refreshing` | `data={[]}` ile: `loadErrorLabels.empty` (`'Could not load this data'`) + hata ayrıntısını gösterir, `emptyMessage` ve sayfalamayı bastırır ve `page > 0` olduğunda `Previous page` düğmesini etkin tutar. `data.length > 0` ile: mevcut satırların üzerinde bir uyarı bandı (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) render eder. |

`AdminDataTable`, önceki sayfalar için dahili bir önbellek tutmaz. Sayfalama
denetimi, `onPageSizeChange` verilmediğinde sayfa boyutu seçicisini gizler,
etkin `pageSize` değerini tekilleştirir ve yeniden açıldığında menü odağını
sıfırlar. `refreshing` seçeneğini **yalnızca** kimliği doğrulanmış kullanıcı,
izinler, çalışma alanı, filtreler, sıralama ve sayfa değişmediğinde
etkinleştirin. Bunlardan herhangi biri değiştiğinde önceki `data`, `total`,
`selectedKeys`, açık satır menüleri ve `loadError` değerlerini temizleyin,
`loading={true}` ayarlayın ve yerini almış eski isteklerden geç gelen
yanıtları yoksayın.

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

Tema duyarlı varsayılanlarla ApexCharts sarmalayıcısı.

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

`useChart`, geçersiz kılmalarınızı Prism temalı varsayılanlarla (renkler, ızgara
çizgileri, ipuçları, yazı tipleri) birleştirir. Ham ApexCharts seçeneklerini
doğrudan iletmek yerine her zaman bu hook üzerinden ilerleyin — tema
tutarlılığını korur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana bileşen
varil (barrel) dosyasının dışında tutar. Çizim kütüphanesi tembel olarak
yüklenir. Sayısal yükseklikler yükleme sırasında grafiğin alanını ayırır;
sarmalayıcı flex/grid çalışma alanları içinde küçülebilir. İpuçları ve
açıklamalar, özel CSS değişkeni önekleri de dahil olmak üzere etkin temayı
miras alır. `prefers-reduced-motion`, çağıran taraf etkinleştirse bile
animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman
etiketleri kullanın. `ChartSeries`, `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` ve
`Array<{ x: string | number; y: [number, number] | null }>` türlerini kabul eder
(`rangeBar` ve `rangeArea` aralıkları için; üst düzey `number[]` ise pasta/halka
grafikler için sayısal kalır). Eksik örneklemler için `null` (`y: null`)
kullanın; yerine sıfır koymayın veya uzun boşlukları birleştirmeyin. Erişilebilir
bir ad (`role="img"`, `aria-label`) ve kesin değerlerin önemli olduğu
durumlarda tablo biçiminde bir alternatif sağlayın. Seçim kontrolleri, görselin
dışında yer alan ve klavyeyle kullanılabilen sıradan düğmeler olmalıdır.
`ChartLegends` uzun etiketleri alt satıra kaydırır.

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
| ---- | --- | ---------- |
| `children` | `ReactNode` (slaytlar) | — |
| `autoplay` | `boolean` | `false` |
| `autoplayInterval` | `number` (ms) | `4000` |
| `pauseOnHover` | `boolean` | `true` |
| `loop` | `boolean` | `false` |
| `dots` | `boolean` | `false` |
| `arrows` | `boolean` | `true` |
| `slidesToShow` | `number` | `1` |
| `spacing` | `number` (px) | `0` |
| `responsive` | `CarouselBreakpoint[]` | — |

### `<Lightbox>` {#lightbox}

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="tr" />

Açılma ve indeks durumunu `useLightbox` ile yönetin, ardından
`getLightboxProps()` sonucunu (`slides` dizisi alan) `<Lightbox>` üzerine
yayın (spread). `controller` prop'u yoktur:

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

Klavye gezinmesi (ok tuşları, Esc), yakınlaştırma kontrolleri, küçük resimler
(thumbnails), sayaç, isteğe bağlı indirme/paylaşım düğmeleri.

### Harita nokta seçicisi {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="tr" />

Yerel GeoJSON katmanında bir nokta seçin, haritayı kaydırın veya seçimi temizleyin. Örnek, paketlenmiş harita worker'ı ve kendi verileriyle çalışır.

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

Şunları ekler: `ratio` üzerinden en-boy oranı kapsayıcısı (düzen kayması olmadan),
hata durumunda geri dönüş (`fallbackSrc` URL'si veya bir `fallback` ReactNode'u),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`; `fallback` gösterilirken
veya `src`/`srcSet` boşken bile render edilir),
varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılabilir) ve
isteğe bağlı bir yükleme `placeholder`'ı. (Prop adı `aspectRatio` değil, `ratio`'dur.)
Kaynak güncellemeleri (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`), alttaki `<img>` öğesini eşzamanlı olarak yeniden bağlayan dahili bir render neslini ilerletir ve yerini alan isteklerden gelen bayat `onLoad`/`onError` geri çağrılarını yoksayar; böylece hızlı `A → B → A` geçişlerinde eski piksel parlamalarını önler.

Etkileşimli avatar veya afiş yükleme/değiştirme yüzeyleri için
`@omnitron-dev/prism/components/image` içinden (`Image` ve `ImageWithDefault` ile birlikte) `<ImageAction>` bileşenini içe aktarın:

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

`ImageAction`, `<Image>` bileşenini ortalanmış bir `CameraIcon` (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`) ile erişilebilir tek bir `ButtonBase` içine sarar; etkileşimli öğeleri içine yuvalamak yerine kaldırma eylemini kardeş bir düğme olarak tutun.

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

Her etiket `{ id, name, slug, postCount, … }` şeklindedir; etiket bulutu,
etiketleri `postCount` değerine orantılı olarak boyutlandırır. `variant="list"` bunun yerine
sıralı bir liste render eder. `onTagClick` tam etiket nesnesini alır.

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
| `heading` | `string` | — | Gezinme izinin üstündeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tut |
| `backHref` | `string` | — | Başlıktan önce bir geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem alanı |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

Gezinme izi bağlantılarını istemci tarafında tutmak için `linkComponent` (ör. react-router'ın `Link` bileşeni) geçirin. Üst öğelere gerçek hedefler verin ve geçerli sayfayı `href` olmadan bırakın. Geçerli sayfa `aria-current="page"` ile duyurulur. Geri, gezinme izi ve daraltılmış taşma bağlantıları en az `24 × 24` px etkileşimli hedef boyutu uygular. Bu site, hidrasyon öncesinde her iki düzeyi de etkin temada okunabilir tutan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile eşleşir:

`<Menu>` yapılandırma odaklıdır — `items` (bir `MenuItemDef[]`) geçirin ve
açık/çapa durumunu `useMenu` hook'u ile yönetin. Alt bileşen olarak
`<MenuItem>` / `<MenuDivider>` yoktur:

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

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü. Yapılandırma
odaklıdır — bir `data` dizisi geçirin (alt bileşen olarak `<MegaMenuColumn>`
yoktur). `MegaMenu` (otomatik) veya açıkça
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
değerine göre otomatik olarak alt satıra sarar:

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

Bir `data` prop'u ile yönetilir — her biri isteğe bağlı bir `subheader`
ve bir `items` dizisi içeren bölümlerden oluşan bir dizi (etkin durum
yönlendiriciden otomatik olarak türetilir):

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

React simge öğelerini doğrudan geçirin veya
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` eşlemesiyle birlikte string simge anahtarları geçirin (`render.navIcon` olmadan string anahtarlar düz metin olarak render edilir).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
açık yerleşim varyantlarıdır.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında görünür. Yönlendiriciden
gelen güncel `pathname` (ve isteğe bağlı olarak `search`) değerini verin;
bunlar değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100 ms), hızlı geçişlerde anlık parlamaları önler.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="tr" />

`<Stepper>` yapılandırma odaklıdır — bir `steps` dizisi geçirin (ayrı bir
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

Varsayılan olarak yataydır; yan adımlayıcı için `orientation="vertical"` geçirin.
`StepperActions` + `useStepper` ileri/geri/sıfırlama bağlantılarını kapsar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. Ya `{ value, label, content }` nesnelerinden
oluşan bir `tabs` dizisi geçirin ya da `<TabPanel>` alt öğelerini birleştirin —
`<Tabs>` her panelin `value` / `label` değerinden sekme şeridini oluşturur ve
etkin olanı render eder. `onChange` doğrudan yeni değeri alır.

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

Kontrolsüz sekmeler etkin bir öğeyi seçer. Her öğe devre dışıysa etkin panel olmaz.
`value` değeri eksik veya devre dışı olan kontrollü sekmeler de tüm satır içi
panelleri devre dışı bırakır. Salt okunur bir önizleme veya hidrasyon bekleyen
bir görünüm için, ilk içeriği devre dışı sekme şeridinin dışında (veya harici bir
`panelId` üzerinden) render ederken seçimi kontrollü `value` ve `onChange`
durumunda tutun; sekmeler etkinleştirildiğinde bu seçim aktif hale gelir.
`content` atlandığında bir sekmeyi harici bir panele bağlamak için bir `TabItem`
üzerinde `panelId` geçirin ve sekme şeridinin flex yuvasını (`action` hariç)
`ResizeObserver` ile ölçüp eşik değerinin altında `NativeSelect`'e geçmek için
`compactBelow` (`Breakpoint | number`) ayarlayın — bu, mod değişiminde odağı
temiz bir şekilde aktarır, `onChange` tetiklemeden seçimi korur ve panel
rollerini `role="region"` olarak değiştirir (kapatılabilir sekmeler tüm
genişliklerde sekme olarak kalır).

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve
`onClose(value)` sağlayın. Kapatma simgesi o sekmenin parçasıdır ve sekme
odaktayken **Delete** tuşu kapatma isteği gönderir. Kapatmaya tıklamak etkin
olmayan bir sekmeyi seçmez. `closeDisabled`, seçimi kullanılabilir bırakırken
kapatmayı askıya alır; `closeLabel` yerelleştirilmiş bir erişilebilir ad sağlar.
Aynı seçenekler `TabPanel` alt öğelerinde de çalışır. Kapatma bir istektir:
onaylama ve kaldırma işleminin yanı sıra kontrollü modda seçim sorumluluğu da
çağırana aittir. Kaldırmadan sonra odak bir sonraki kullanılabilir sekmeye,
son sekme kapatıldığında ise bir önceki sekmeye taşınır. Tüm sekmeler
kaldırıldığında, çağıran taraf oluşturma denetimine veya mantıklı başka bir
sonraki eyleme odaklanmalıdır. Varsayılan sekmeler kapatılamaz olarak kalır.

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
yönlendirmek için görünümdeki bölümü `useScrollSpy()` hook'undan (`activeId`)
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

`activeId` aracılığıyla hangi bölümün görünümde olduğunu izler. Belge sayfaları
tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi tekrar en üste kaydırır —
yönlendiriciden gelen güncel `pathname` değerini geçirin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinme sırasında kaydırmayı sıfırlar — yüzen bir "başa dön" düğmesi
değildir. Bunun için `useBackToTop` hook'una bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas işaretçilerde
kaydırma çubuğu tutamacı boştayken saydamdır ve kapsayıcı üzerine gelindiğinde
veya içeride klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının
boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler (forced-colors) modu
yerel denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true`'dur; kalıcı bir tutamaç için `autoHide={false}`
ayarlayın. `hideScrollbar`, kaydırmayı korurken çubuğu yine açıkça gizler.
Paylaşılan CSS tabanı, iç içe taşma bölgelerine de aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre girdilerden oluşan bir **ad alanıdır** (namespace) —
tek bir polimorfik `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` vb. bileşenleri kullanırsınız. Her alan, kendisini çevreleyen
react-hook-form `FormProvider` bağlamından `name` prop'u üzerinden okuma yapar:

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

Mevcut üyeler arasında `Field.Text`, `Field.Select`,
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
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` üzerinden devralınır |

Formu [`<SchemaProvider>`](./forms.md) ile sardığınızda, Zod
şema mesajları alanlara aktarılır (i18n duyarlıdır); `rules`
alan bazında bunları geçersiz kılar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori etiketi (HTML form `<label>` öğesi değildir). Durum
rozetleri için `color` + `variant` kullanın; `StatusLabel` ve
`BooleanLabel` hazır ön ayarlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Yalıtılmış giriş noktası `@omnitron-dev/prism/components/label` yoludur. Varyantlar
`soft` (varsayılan), `filled`, `outlined` ve `inverted` şeklindedir. Renkli soft
etiketler, kontrastı yalnızca kâğıt rengine göre değil, temanın kâğıt yüzeyi
üzerine bindirilmiş yarı saydam dolgularına göre ölçer. Gerektiğinde Prism'in
genişletilmiş ton ölçeğini kullanarak küçük metinler için en az 4.5:1 kontrast
sağlayan bir ton seçerler. Bu yaklaşım, ters çevrilmiş karanlık mod ton rollerine
sahip ön ayarları da kapsar. Inverted etiketler karşılaştırma için kendi beyaz
yüzeylerini kullanır.

Renkler temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun bir tonu
bulunmayan düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen
marka renkleri anlamsal (semantic) metne geri döner. `sx`, görünümü geçersiz
kılabilir; yüzey veya metin rengini değiştirirken ortaya çıkan kontrastı kontrol
edin. Rengin yanında yazılı bir durum bilgisi de bulundurun ve ölçeklendirilmiş
görselleştirmeler içinde okunaklı metin boyutları kullanın.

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

`debounce > 0` olduğunda, `onChange` kullanıcı yazmayı bıraktıktan
bu değer kadar milisaniye sonra tetiklenir (ham dizeyi alır) — her
çağrı noktasında ayrı ayrı `useDebounce` bağlama zahmetinden kurtarır.
Temizleme düğmesi yerleşiktir. `aria-label`, girdiyi yer tutucusundan
bağımsız olarak adlandırır; `clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından
yönetilen bir iletişim kutusudur — hook'un dönüş değerini bileşene
yayın (tarihler Day.js değerleridir):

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
açıldığında isteğe bağlı yüklenen `@mui/x-date-pickers` paketi için `loading`,
`loadError` ve `retry` dahil — yükleme sırasında Escape ve İptal etkin kalır,
Uygula alanlar yüklenip doğrulanana kadar bekler ve yükleme hatası Yeniden Dene
denetimi içeren bir `role="alert"` başlığı gösterir). Ayrıca bir `<DateRangeInput>`
(Enter veya Space ile iletişim kutusunu açan ve yükleme sırasında bile harici
`startDate`/`endDate` güncellemelerini senkronize eden iki alanlı satır içi form)
da dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" girdileri (TTL'ler, zaman aşımları) içindir. Değer
**saniye cinsinden** bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange`, `number | null` (saniye) türünde bir değer alır. Birim
dizelerini yerelleştirmek için `labels` geçirin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklar ve arama özelliği içeren ISO 3166 ülke açılır listesi.
**Varlık içermez (asset-free)** — `options` listesini (ve isteğe bağlı
olarak bir `getFlagSrc` çözümleyicisini) tüketici sağlar; Prism
herhangi bir ülke verisini paketlemez:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Değer ve değişiklik olayı, küçük harfli ISO 3166-1 alpha-2 kodudur.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyicisi ve salt okunur işleyici.
`toolbar` prop'u bir **ön ayar** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) veya açık bir
`{ items: [...] }` yapılandırması alır — yalın bir dizi kabul etmez:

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

Değişiklikler düzenleyici işlemi (transaction) sırasında eşzamanlı olarak iletilir; maliyetli kalıcı kayıtları veya önizlemeleri yetkili taslakta değil, barındırıcı (host) katmanda debounce edin.
Devre dışı bırakılmış araç çubuğu öğeleri `disabled` özelliğini doğrudan `ButtonBase` bileşenine iletir; böylece kullanılamayan komutlar Tab gezintisinde atlanır ve etkinleştirilemez;
`useToolbarState`, `canUndo` ve `canRedo` durumlarını bağımsız olarak değerlendirir, böylece boş bir geri alma (undo) yığını yinelemeyi (redo) asla devre dışı bırakmaz.

Bir rota sözdizimi vurgulama veya düzenlemeye ihtiyaç duymadığında daha küçük paketler için:

- lowlight dilbilgilerini veya dil seçiciyi pakete dahil etmeden aynı araç
  çubuğu ön ayarları ve düz düzenlenebilir kod blokları (kod bloğu dil
  özniteliğini koruyarak) için `Editor` bileşenini
  `@omnitron-dev/prism/components/editor/plain` yolundan içe aktarın.
- Düzenleyici bağımlılıklarını çekmeden salt okunur görüntüleme için
  `TipTapRenderer` ve `registerTipTapNode` öğelerini
  `@omnitron-dev/prism/components/tiptap-renderer` yolundan içe aktarın.

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında
taşınabilirdir, tam metin araması için indekslenebilir ve ham HTML'den daha
güvenlidir.
(İşleyici dışa aktarımı `TipTapRenderer` şeklindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriklerini görüntülemek için özel giriş noktasını kullanın. İçerik vurgulanmış kod barındırıyorsa stil sayfasını uygulama girişinde bir kez içe aktarın. İşleyici, aldığı içeriğe göre biçimi otomatik seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları
istemci tarafında tutmak için yönlendirici duyarlı bir `Link` geçirin).

Sözdizimi vurgulama dilbilgileri olmadan Markdown ve temizlenmiş (sanitized) HTML
işlerken, `@omnitron-dev/prism/components/markdown-view` yolundan `MarkdownView`
(ile `MarkdownProps`) içe aktarın — `rehypeRaw` → `rehypeSanitize` → özel
`rehypePlugins` sırasını çalıştırır ve `rehype-highlight` eklentisini dışarıda
bırakırken `embeddedMedia="text"` ile isteğe bağlı `math` desteğini sunar
(`\$5` gibi para birimi değerlerini koruyup panoya kopyalama sırasında temiz TeX
kopyalayarak `$...$`, `$$...$$`, `\(...\)`, `\[...\]` ve sınırlı
`math`/`latex`/`tex` blokları için KaTeX'i
`@omnitron-dev/prism/components/research/styles.css` ile birlikte tembel yükler;
`content-renderer` içindeki `Markdown`, `MarkdownView` bileşenini sözdizimi
vurgulama ile sarar ve aynı `math` prop'unu paylaşır).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık durumunu `triggerKey` (varsayılan `'k'` +
platform meta tuşu) üzerinden kendi yönetir — yalnızca `actions`
geçirmeniz yeterlidir:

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
shortcut?, onSelect }` şeklindedir. Başlık + anahtar sözcüklere göre bulanık
eşleştirme (fuzzy-match) yapar; ok tuşları + Enter ile seçilir; Esc ile kapanır.
Kontrollü mod için `open` / `onOpenChange` geçirin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetici tablolarının üzerinde yer alan filtre araç çubuğu — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filtre
türlerini destekler. Durum merkezileştirilmiştir: `filters` (`FilterConfig[]`)
tanımlayın, tek bir `values` nesnesi tutun ve tek bir `onChange` üzerinden
güncelleyin:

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

Her filtre `{ key, type, label, options?, … }` biçimindedir. Modül ayrıca
yönetici tablo yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell`
bileşenlerini de dışa aktarır (veya tam filtre araç çubuğunu ve simge barrel'ını
bir rota parçasının dışında tutmak için yalnızca `AdminDataTable` bileşenini
`@omnitron-dev/prism/components/admin-filters/admin-data-table` yolundan,
yalnızca `StatusChip` bileşenini ise
`@omnitron-dev/prism/components/admin-filters/status-chip` yolundan içe aktarın).
Satır seçimi onay kutularını ve seçim duyurularını yerelleştirmek için
`AdminDataTable` üzerinde `selectionLabels` (`selectAllOnPage`, `selectRow`,
`selectedCount`) geçirin.
(Bir `<AdminFilters>` dışa aktarımı veya yerleşik bir görünüm olarak kaydetme
özelliği yoktur.) Denetimler kullanılabilir genişlik içinde alt satıra sarılır.
Bir `search` filtresi boş alanı kullanmak üzere genişler; select ve aralık
denetimleri taşmaya yol açmadan önce küçülür. Araç çubuğu başına bir adet
debounce uygulanmış arama alanı kullanın.

Tarih aralıkları `<key>From` ve `<key>To` değerlerini; sayısal aralıklar ise
`<key>Min` ve `<key>Max` değerlerini saklar. Bir tarih aralığını güncellemek,
diğer filtre değerlerini koruyarak her iki ucu tek bir `onChange` içinde yayar.
`date-range` girdilerini ve takvim açılır pencerelerini yerelleştirmek için
`<FilterToolbar>` üzerinde `dateRangeTranslations` ve
`dateRangePickerTranslations` geçirin; bir `date-range` girdisindeki filtre
bazlı `placeholder`, paylaşılan tarih aralığı yer tutucusunu geçersiz kılar.
Sayısal sıfır dahil olmak üzere kısmi bir aralık etkin sayılır ve sıfırlanabilir.
`onReset`, barındırıcının kendi varsayılanlarını geri yüklemesine olanak tanır.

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

Sol/sağ yerleşimler için `width`, üst/alt yerleşimler için `height` kullanın
(önceden tanımlı bir `size` prop'u yoktur). `variant` prop'u ile sunulan varyantlar:
- `temporary` (varsayılan) — içeriğin üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünürdür

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın düzeninde bir içerik sarmalayıcısı (tutarlı bölüm `gap` değeri,
isteğe bağlı `fill`). Başlık veya içerik haritası üst bilgisi **oluşturmaz** —
üstüne bir `<Breadcrumbs>` + başlık bileşeni yerleştirin veya bir sayfa
yerleşimi kullanın. İçerik haritası için bağımsız `<Breadcrumbs>` bileşenini
(yukarıdaki) kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, geçerli sayfa içindeki başlıklar için ise
`DocSectionNav` kullanın. Her sayfaya kararlı bir kimlik ve başka bir sekmede
açılabilmesi için bir `href` verin. Geçerli sayfa kimliğini `activeId` olarak
aktarın. Yalnızca konuları gruplayan bir bölüm için `children` alanını sağlayın
ve `href` belirtmeyin.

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
Kök öğesini kaydırılabilir bir `nav` veya `aside` **içine** yerleştirin.
Sunucuda ve istemcide kararlı bir başlık ve ilk öğe kimliği kullanın.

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

Lumen belge başına bir başlatıcı toplar. Klavye odağını, kenar çubuğu
içindeki parça (fragment) hedeflerini ve okuyucunun manuel kaydırma konumunu
korur. Toplayıcı bir oluşturucu olmadan veya devre dışı bırakıldığında sunucu
kancası boş bir nesne döndürür. Betikler devre dışı bırakıldığında geçerli
bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma odaklıdır — bir `items` dizisi aktarın
(`<Accordion.Item>` alt bileşeni yoktur). Varsayılan olarak tek panel açılır;
birden fazla panelin açık kalmasına izin vermek için `multiple` prop'unu ekleyin:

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
Ayrıca bir `<SimpleAccordion>` kolaylık sarmalayıcısı da dışa aktarılır; bu
bileşen, `AccordionSummary` üzerinde deterministik `useId()` tabanlı `id` ve
`aria-controls` atarken dıştaki tüm derin bağlantı `id` değerlerini SSR ve
hidrasyon boyunca korur.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü, animasyonlu gradyan kenarlıklı bir `Box` olan
`AnimateBorder` bileşenini ve framer-motion özelliklerini tembel yükleyen bir
sağlayıcı olan `MotionLazy` bileşenini dışa aktarır (genel bir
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

Bir SVG'yi satır içi olarak yerleştirir ve CSS maskesi aracılığıyla renk
uygular (varsayılan olarak `currentColor` kullanır — `sx` üzerinden bir tema
belirteci gibi herhangi bir CSS rengi aktarabilirsiniz):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopya dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayarlar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayarlar çekmecesi (tema modu, yerleşim, renk ön ayarı).
Uygulamayı `<SettingsProvider>` ile sarmalayın, `<SettingsDrawer>` bileşenini
bir kez bağlayın ve `useSettingsDrawer` kancası üzerinden açın — `open`/`onClose`
prop'larına sahip tek bir `<Settings>` bileşeni yoktur:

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
`useSettingsStore`) tarafından yönetilir ve localStorage'da kalıcı olarak
saklanır. Çekmece başlığını (paper `aria-labelledby` özelliğine bağlıdır),
panel denetimlerini ve tema modu adlarını yerelleştirmek için
`<SettingsDrawer>` üzerine `labels` (`title`, `reset`, `resetSettings`,
`closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`)
aktarın.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişiklik akışını oluşturur (tek bir `<Changelog>` bileşeni yoktur —
`<ChangelogEntry>` alt öğelerinden oluşan bir `<ChangelogTimeline>`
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

Her etkileşimli bileşen şunları destekler:

- **Odak yönetimi** — modal ve çekmecelerde `useFocusTrap`, kapanışta
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`).
- **Klavye ile gezinme** — menüler, sekmeler, adım göstergeleri, komut
  paleti ve ışık kutusu için tam kapsamlı destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum bildiren
  göstergeler için `srOnly` stil yardımcısı, `SkipLink` ve
  `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` ayarına uyar.

Düğmeler, girdi alanları ve seçim kutuları, kutudan çıktığı haliyle WCAG 2.1
AA uyumlu olan MUI v9 erişilebilirlik temelini miras alır.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni, altta yatan DOM öğesini standart `ref` prop'u üzerinden
dışa sunar. React 19, `ref` prop'unu doğrudan prop'lar üzerinden iletir —
araya katman eklenecek bir **`forwardRef` sarmalayıcısı yoktur** ve tüketici
çağrı noktalarının da `React.forwardRef` kullanması gerekmez.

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

Buyruk tabanlı (imperative) bir tutamaç sunan bileşenler, prop arayüzlerine
`ref?: Ref<HandleType>` alanı aracılığıyla tutamaç türünü ekler — aynı çağrı
noktası ergonomisi sunulur ve tüketici tarafında `useImperativeHandle`
zahmeti ortadan kalkar.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekleyen bileşenler (`<TextField>`, `<Select>`,
`<Autocomplete>`, …) için Prism, MUI v9'un `slotProps` API'sini yeniden dışa
aktarır. Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
biçimleri geriye dönük uyumluluk için çalışmaya devam etse de MUI v9 geliştirme
modunda kullanımdan kaldırma uyarısı üretir — her tüketiciye dokundukça
`slotProps={{ input: { … } }}` vb. biçime geçirin.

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

Aşağıdaki denetimler için bileşen varil (barrel) dosyasını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için ayrılmış giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Diğer dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` tarafından dışa aktarılır ve burada
henüz bir girdiye sahip değildi. Uydurulmuş örnekler yerine gerçek imzalarıyla
listelenmiştir — eksik olan yalnızca var olduklarının belirtilmesiydi.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` üzerinde pencerelenmiş liste. Satırları bağlandıkları anda ölçer; bu nedenle **değişken yükseklikler sorunsuz çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. Önbelleğe alınmış satır ölçümlerinin kaydırmalarda ve ilgisiz üst bileşen yeniden oluşturmalarında korunması için `getKey` değerini kararlı tutun ve yeniden sıralamada yeni bir `items` dizisi aktarın. Üst bileşen yükseklikle sınırlı olmadığında (ör. bir Dialog içinde) `maxHeight` ayarlayın (otomatik yükseklikli görünüm alanlarının görünür kalması için `'strict'` yerine `contain: 'content'` uygular). `onEndReached`, gerçek kaydırma mesafesini `loadMoreThreshold` ile karşılaştırır ve eşiğe her ulaşıldığında bir kez (ve sona eklenen öğeler aralık içinde kaldığında yeniden) tetiklenir |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | stillendirilmiş `div` | İçerik oluşturucunun içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şeritli [belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (`@omnitron-dev/prism/components` ve `content-renderer` içinde) söz dizimi vurgulama ekler; `MarkdownView` **yalnızca** `@omnitron-dev/prism/components/markdown-view` içinden dışa aktarılır (`@omnitron-dev/prism/components` içinde yoktur) ve vurgulama gramerleri olmadan sterilize edilmiş Markdown + HTML oluşturur; her ikisi de tembel yüklenen KaTeX için `math` kabul eder |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçicinin veri kümesini yüklemeden bir setten tek bir emoji (bağımsız alt yol `@omnitron-dev/prism/components/emoji`; Twemoji SVG hata durumu her `native` glif için ayrı tutulur) |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak yüklenemediğinde bir simgeye geri düşen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içinde gösterilen uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcısız snackbar — üstünde `<PrismProvider>` bulunmayan bir yüzey için |
| `CustomPopover` | `{ … }` | `usePopover()` kancasının kendisi için tasarlandığı popover bileşeni |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayısı ile üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Bir grafikten bağımsız olarak kullanılabilen gösterge satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik biçimli iskelet yükleyici |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`
gezinme API'sini oluşturur ve yukarıda belgelenmiştir. Bunları oluşturan
parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir
projenin dört ön ayarın kapsamadığı bir gezinme biçimi oluşturabilmesi için dışa
aktarılır. Yalnızca o durumda bunlara başvurun; erişilebilirlik davranışını ön
ayarlar taşır.

### Diğer sayfalarda {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` bileşenlerinin kendi
sayfası vardır: [Haritalar](./maps.md). `Field.*` girdi bileşenleri [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tiplenmiş belge → React akışı ekler (ve Mermaid dışı motorları kaynak blokları olarak korurken Mermaid yüklenmeden önce katı biçimde yalnızca metin içeren akış şemalarını kabul etmek için `embeddedMedia?: 'inline' | 'text'` seçeneğini destekleyen bağımsız `ResearchDiagram` bileşenini dışa aktarır). `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapaları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hatlarını ve tanılama bilgilerini döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için `mermaid` kod bloğu ve kayıtlı bir widget için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` ile birlikte `:::tabs` direktif sözdizimini kullanır. Özel widget'lar, açık ve sürümlendirilmiş prop doğrulamasına sahip sıradan, barındırıcıya ait React bileşenleridir. Kaynak metin JavaScript içe aktaramaz, bileşen kaydedemez veya erişim izni veremez. Kayıt defterleri süreç geneli duruma değil, her belgenin kendisine aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini dışa açar; mevcut global kayıtlar varsayılan olarak desteklenmeye devam ederken, `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar, kaynak tanılama bilgileriyle birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kendi kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven (trust) ayarı devre dışı ve genişletme/boyut sınırlarıyla çalıştırılır. Mermaid kaynağı işleyici (renderer) yapılandırmasını değiştiremez; oluşturulan SVG sterilize edilir ve sayfaya belge kontrollü CSS eklemeden yerleşim stillerini koruyarak yalıtılmış bir SVG görüntüsü olarak gösterilir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görüntü sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınır. Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmaya geçmeden önce %75'e kadar küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` modülündeki `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` yardımcılarını yeniden kullanabilir. Açık `{#id}` başlık çapaları, ad alanlı parça bağlantıları ve Docusaurus tarzı belirtme kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, fazladan iki nokta üst üste içeren iç içe belirtme kutuları, eşleşmeyen düz açılış ifadeleri, kod/matematik/ham HTML içinde bozulmadan kalan kod blokları ve eksiksiz bir HTML yorumundan ya da basit bir `<div>` çiftinden hemen sonra gelen belirtme kutuları) kullanan içerikleri işlerken `sourceProfile="docusaurus"` parametresini geçirin. Güvenilmeyen veya özel mesajları işlemek için `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown` ve `@omnitron-dev/prism/components/markdown-view` içindeki `MarkdownView`, normal bağlantıları tıklanabilir tutarken görsel açıklamalarını göstermek üzere `embeddedMedia="text"` seçeneğini destekler. Kaynak/AST/blok/kenar sınırları kabul edilen girdiyi sınırlar, **çalışma süresini değil**: Mermaid tarayıcının ana iş parçacığında çalışır. Barındırıcıya ait widget'lar, barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymak zorundadır. Bu işleyici yalnızca sunum sağlar; kanıt denetimi veya alana özgü kanıt semantiği sunmaz. Değişmez revizyon kimliği, özet (digest) doğrulaması, yetkilendirme ve yayınlama barındırıcının sorumluluğundadır. Bilinmeyen veya başarısız olan bloklar, başarılı bir doğrulama gibi görünmek yerine kaynaklarını korur.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Tiptap/ProseMirror kullanan ve `ResearchDocument` ile aynı Markdown, matematik, diyagram ve widget sözleşmesini paylaşan blok odaklı bilimsel bir düzenleyici.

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

`initialSource` bilinçli olarak yalnızca başlangıç değeridir; her tuş vuruşunda denetlenen (controlled) bir dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça uzlaştırırken React `key` değerini değiştirin. `onChange` senkron ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi geciktirilmiş (debounced) bir güncellemeyi beklemez. Dahili ProseMirror JSON'unu değil, döndürülen Markdown'ı kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri, çakışmalar ve iş birliği barındırıcının sorumluluğundadır.

| Prop | Amaç |
| ---- | ------- |
| `initialSource` | Başlangıç Markdown içeriği. Değiştirilmeyen bloklar için özgün kaynak korunur. |
| `onChange` | İşlem (transaction) anlık görüntüsü; tüm uygulamanın yeniden işlenmesini önlemek için en son anlık görüntüyü bir ref içinde saklayın. |
| `ref` | `getSnapshot()`, `focus()` ve `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluk sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık ve kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok tarifleri. |
| `blockControls` | Tek bir bağlamsal blok kenar boşluğu (gutter) gösterir (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Tema uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı widget'lar ve desteklenmeyen sözdizimleri, bilimsel bir önizleme ve bir kaynak iletişim kutusuyla birlikte kaynağı atomik bloklar olarak korur. Bağlamsal kenar boşluğu, üzerine gelinen veya seçilen blokta ekleme seçeneği ve bir blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı kısayolları, işaretçi olmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, bayat kimlikleri reddeder ve taşınan bir paragrafın içindeki imleci korur. Her ayrık blok işlemi, bitişik yazma eylemlerinden ayrı, bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar boşluğu bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` durumuna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri (spans) ve bütçeyi aşan işlemler sessizce düzleştirilmez veya kırpılmaz, doğrudan reddedilir; bir ProseMirror filtresi bir belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası fırlatır ve kullanıcının girdisini bozmadan iletişim kutusunu açık tutar.

Dokunulmayan bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen desteklenen bloklar Markdown kaçış karakterleriyle serileştirilir. Bu, her düzenlemeden sonra **birebir bayt koruma iddiası değildir**: HTML pano aktarımı sıradan Markdown'ı kurallı hale getirebilir. Formül atomları, opak bilimsel kaynak ve desteklenen biçimlendirme korunur. Başvuru stili (reference-style) bağlantılar, hizalı tablolar ve bilinmeyen yapılar, yıkıcı biçimde yaklaşık olarak dönüştürülmek yerine kaynak blokları olarak kalır. Oturum blok kimlikleri kararlı yayın veya atıf kimlikleri değildir; değişmez sürüm kimliğini ve kaynak konum belirleyicilerini uygulamanın kendi modelinde tutun.

Bilimsel önizlemeler görünüm alanına yaklaşıldığında etkinleştirilir. React her işlem için üst belgeyi yeniden işlemez; değiştirilmeyen blokların serileştirmesi değişmez ProseMirror düğümüne göre önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belge boyutuyla orantılı maliyetlere sahiptir ve React düğüm görünümlerinin bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı ölçün; sabit zamanlı düzenleme veya keyfi belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tiplenmiş bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki, sıralı ve adlandırılmış girdi ve çıktı görünümlerine sahip birinci sınıf bir düğümdür; birbirinden bağımsız ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi doğrulamaz. Bunun bir atıf, hipotez, türetme veya başka bir ilişkiyi temsil edip etmediğini barındırıcı belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan başvuruları reddeder. Varlık ve ilişki kimlikleri bağımsız ad alanlarına sahiptir.

| Prop | Amaç |
| ---- | ------- |
| `data` | Varlıkları ve ilişkileri içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılama mesajları. |
| `onSelect` | Temizleme işlemi dahil varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrasındaki görsel koordinatlar; anlamsal bir grafik mutasyonu değildir. |
| `renderDetails` | Seçilen nesne için barındırıcı denetçisi. |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki minimum tuval alanı boşluğu; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimi cinsinden satır kaydırmadan önceki maksimum etiket genişliği; varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita seçimi paylaşır. Genişletme denetimi, seçimi ve yerleşimi korurken iletişim kutusunun erişilebilir adını görünür grafik başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt iletişim kutusunu kapatır ve klavye odağını genişlet düğmesine geri yükler (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve bir liste görünümü, uzamsal gezinmeye alternatif sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü dışarıda bırakılan ilişkileri açıkça bildirir. Büyük bir grafik, kullanıcının içinden bir komşuluk seçtiği bir dizinle başlar; bu görünümde bulunmayan bir kenar, ilişkinin var olmadığı anlamına gelmez. Yalnızca yetkilendirilmiş verileri geçirin: bu sunum bütçesi erişim denetimi, depolama sınırı veya sunucu tarafı sayfalama yerine geçmez. Varsayılan ızgara, nedensel bir sıralama değil, deterministik bir başlangıç yerleşimidir. Koordinatları sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçülmüş yerleşim katmanını paylaşır. Yinelenen katılımcılar dahil her sıralı görünüm tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri alt satıra kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzak yerleştirir. Kaydırılan etiketlerin kendi yol orta noktalarına giden noktalı bir kılavuz çizgisi vardır. Yerleşim, ölçülen geometri için deterministiktir; küresel olarak en küçük yerleşimi iddia etmez veya konum üzerinden anlamsal öncelik kodlamaz.

Yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde bileşen yerleşimi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdırma denetimi düğüm sınırlarının dışındaki etiketleri de kapsar; sonraki düzenlemeler kullanıcının görünüm penceresini korur. Görünüm alanı kırpmasının rolleri sessizce atmaması veya yerleşimlerini değiştirmemesi için kabul edilen tüm kenarlar bağlı kalır. `visibleBudget` yine de kabul edilen etki projeksiyonunu sınırlar. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgiyi seçin; aranabilir dizin klavye alternatifi olarak kalır. Odağı koruyarak iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içindeki `useKnowledgeNavigation` kancasını kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, uyumsuz ikinci bir belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sunar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sağlar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Hiçbiri bu iş yükü için kendiliğinden daha hızlı değildir. Seçilen yol, Prism'in konak uygulama tarafından sahiplenilen MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında tutar. İşlem abonelikleri ve yalıtılmış React işlemesi, Tiptap'ın [performans rehberliği](https://tiptap.dev/docs/guides/performance) doğrultusunda şekillendirilmiştir.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. React Flow'un [performans rehberliği](https://reactflow.dev/learn/advanced-use/performance); kararlı düğüm bileşenlerini, önbelleğe alınmış (memoized) projeksiyonları ve sınırlandırılmış görünümleri yönlendirir. Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri, gerçek ölçek ölçüldükten sonra toplu genel görünümler için konak düzeyinde olası seçimler olmayı sürdürür. Mevcut bileşen, sınırsız bir milyon düğümlü tuval veya anlamsal bir çıkarım motoru değildir. Her iki bileşen de uygulama tarafından sahiplenilen etiketleri, verileri, politikaları ve uzantı kayıtlarını destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık Tiptap/ProseMirror çekirdeği üzerine bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya bir kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık konak protokolleri gerektirir ve blok denetimleri tarafından ima edilmez. Tarayıcı kabul paketi; gerçek sürükleme, klavye hareketi, dar koyu düzenler, erişilebilirlik ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği, beforeinput-to-animation-frame zamanlamalarını kaydeder; bunlar yerel tanılama ölçümleridir, saha INP değeri veya en hızlı düzenleyici iddiası değildir.

### Dışa aktarılan ek bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri kümesi; rota kapsamlı tutmak için alt yolu üzerinden içe aktarın) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Seçici arama kataloğu olmadan tek emoji glif işleyicisi |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama gramerleri olmadan arındırılmış Markdown + HTML işleyicisi (tembel yüklemeli KaTeX için `math` desteğine sahiptir) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | En-boy oranlı görseller ve erişilebilir avatar/afiş eylem düğmeleri (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan yalıtılmış dosya yükleme form alanları |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` için `sm` altında yeniden kullanılabilir mobil alt sayfa stilleri |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Simgeleri ve silme denetimlerini küçültmeden uzun boşluksuz etiketleri satıra sığdırmak için isteğe bağlı çip stil yardımcısı |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` metin akış şeması izin listesine sahip bağımsız Mermaid diyagram bloğu |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre denetimleri etrafında öncelik sıralı, çakışmayan harita etiketi yerleşimi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur yapılandırılmış TipTap gösterimi |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Ayırt edici SVG şekillerine sahip erişilebilir ortak aralıklı sayısal karşılaştırma tablosu |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak korumalı erişilebilir opak imleçli sayfalandırma çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Sunucudan bağımsız kesin ondalık ve coin tutarı biçimlendirme yardımcıları (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React veya MUI olmadan sunucudan bağımsız güncelleme izleyicisi fabrikası |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve üzerine gelmeye duyarlı kaydırma oklarına sahip CSS kaydırma kilitli yatay öğe rayı |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ipucuyla `later` → `soon` → `urgent` → `overdue` durumları arasında geçiş yapan yerel ayara duyarlı geri sayım durum çipi |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Düzeni koruyan yükleme durumuna sahip daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Kontrollü/kontrolsüz akordeon durum yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Programatik sınır tetikleyici ve yığın çerçevesi ayrıştırma yardımcıları |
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

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ayrıca `content-renderer`, `knowledge-graph`, `map`, `research` ve `research-editor` için özel `*/styles.css` stil sayfası alt yolları).

`PrismProvider` ve temel kancaları için `@omnitron-dev/prism/core` (veya `stylis-plugin-rtl` içermeyen sabit LTR uygulamalar için `@omnitron-dev/prism/core/ltr`), hafif MUI v9 temel bileşenleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, düzen oluşturma için `@omnitron-dev/prism/layouts`, depolar için `@omnitron-dev/prism/state`, RPC ve kimlik doğrulama korumaları için `@omnitron-dev/prism/netron`, istemci arayüzü bağımlılıklarından kaçınırken ise sunucudan bağımsız `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` kullanın. Kök varil (barrel) dışa aktarımı uyumlu kalmaya devam eder, ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı kontrol sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulan tam sayfa birleşimleri
- [Düzenler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema güdümlü formlar
- [Kanca kataloğu](./hooks-catalog.md) — tüm 55 React kancası
- [Tema](./theme.md) — renkler, tipografi, koyu mod
