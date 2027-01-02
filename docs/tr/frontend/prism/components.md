---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism içindeki widget'lar için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "6d5991d519077381"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Source code** seçeneğini açın.
Bu başvuru kılavuzu JavaScript devre dışıyken de kullanılabilir durumdadır.

| Görev | Git |
| --- | --- |
| Bir hatayı açıklamak veya ilerleme göstermek | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunmak | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunmak | [Veri gösterimi](#data-display) |
| Ekranlar arasında geçiş yapmak | [Gezinme](#navigation) |
| Girdi toplamak | [Formlar](#input--form) |
| Sayfayı düzenlemek | [Yerleşim yardımcıları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Belge çalışma alanı oluşturmak | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [blokları](./blocks.md) kullanın.
Bir bileşeni entegre etmeden önce [içe aktarımları](#per-component-subpaths) ve
[klavye davranışını](#accessibility--across-the-catalog) kontrol edin.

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
| ---- | --- | ---------- | ------ |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Simgeyi ve rengi belirler |
| `title` | `ReactNode` | — | Kalın başlangıç satırı |
| `onClose` | `() => void` | — | Kapatma geri çağrısı (kapatma düğmesini yalnızca `closable={true}` olduğunda render eder) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilir) | Geçersiz kılma (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini gösterir (`onClose` işlevinin bir düğme render etmesi için gereklidir) |

**`<FormAlert>`**, **satır içi** form hataları için standart
yüzeydir — toast/snackbar geçici arka plan olayları için ayrılmıştır.
Varsayılan olarak `severity="error"` değerini alır; mesajı **children** olarak
iletin (`error` prop'u yoktur). `autoScroll` etkinleştirildiğinde
`prefers-reduced-motion: reduce` ayarına uyar (`'smooth'` yerine
`behavior: 'instant'` kullanır). `react-hook-form` ile birlikte
kullanın:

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

Yeni bir derleme geldiğinde düzenleyiciyi bağlı (mounted) tutun. Uygulama başına bir
izleyici oluşturun ve bildirimini yönlendiricinin üstünde render edin. Okuyucu
uygulamanıza aittir. Bu örnekte sunucu `/build.json` adresinde `{ "version": "…" }`
yayımlar ve HTML eşleşen bir `<meta name="build">` etiketi içerir.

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

Yukarıdaki okuyucu yalnızca derleme kimliklerini karşılaştırır. Bakım için, bekletmeyi
açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç noktası kullanın. Engelleyici
bir yanıtı etkinleştirmeden önce her durumun nasıl görüntüleneceğine karar verin.

| Anlık Görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsüdür. |
| `scheduled` | Engelleyici olmayan bir duyuru | Epoch milisaniyesi cinsinden isteğe bağlı `checkAt`, yeni bir okuma ister. Bu zamana ulaşılması tek başına bir bekletme başlatamaz. |
| `holding` | Zorunlu bir `title` içeren modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinden sonra `updates.hold(data)`. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasındayken bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` sunun. |
| `available` / `load-error` | Sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya bir Vite ön yükleme hatası. Tek başına bir kaynak hatası güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi kendi bileşeniyle birlikte başlatır ve serbest bırakır.
Varsayılan yoklama aralıkları normalde 60 saniye, engellendiğinde ise 5 saniyedir.
Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya çevrimdışı sekmeler yoklamayı
durdurur ve geri dönüldüğünde tekrar kontrol eder. Tek başına başarısız bir okuma
bekletmeyi temizleyemez. Formu modalın arkasında bağlı tutun. Escape tuşu ve arka
plan tıklamaları modalı kapatamaz. İzleyici hiçbir zaman sekmeyi yeniden yüklemez veya
bir kullanıcı işlemini yeniden denemez. React veya MUI'yi içeri çekmeden izleyiciyi
erken bir önyükleme modülünde veya sunucudan bağımsız kodda başlatmak için
`createUpdateMonitor` işlevini (ve `UpdateMonitor`, `UpdateMonitorOptions`,
`UpdateObservation`, `UpdateSnapshot` türlerini) `@omnitron-dev/prism/update-monitor`
modülünden içe aktarın — bu modül `useUpdateMonitor` ve `UpdateNotice` öğelerini UI
giriş noktasında tutarken `@omnitron-dev/prism/components/alert` ile birebir aynı
fabrika işlevini dışa aktarır.
[Console'un başarısız bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` ayrıca Console ve ortak araştırma
çalışma alanları tarafından kullanılan, klavyeyle erişilebilir bir bildirim
iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa aktarır. İletişim
kutusunu açmak öğeleri hiçbir zaman otomatik olarak okundu işaretlemez; ana uygulama
yetkilendirilmiş ve sayfalanmış `items: NotificationCenterItem[]`, `unreadCount`,
`unreadOnly` filtre durumunu, `onOpenItem`, `onMarkRead` ve isteğe bağlı
`onMarkAllRead` geri çağrılarını sağlar.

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
barındırıcısı **bağlamaz** — `useSnackbar()` çağrısından önce uygulamanızı
`<SnackbarProvider>` (`@omnitron-dev/prism/components/snackbar` veya
`@omnitron-dev/prism` üzerinden) ile sarmalayın:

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
| ---- | --- | ---------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` ayrıca `success` / `error` / `warning` / `info` / `close`
kısayollarını sunar. `<SnackbarProvider>` üzerinde `defaultDuration`,
`defaultPosition` ve `sx` yapılandırın (`maxSnackbars` uyumluluk amacıyla prop
türünde tanımlanmıştır ancak çalışma zamanında yoksayılır: aynı anda en fazla
bir snackbar render edilir ve her `show()` çağrısı mevcut olanı değiştirir).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` denetimli bir bileşendir — `open` / `onClose` / `onConfirm`
prop'larını iletin (`useConfirmDialog` kancası yoktur):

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

`onConfirm` eşzamansız olabilir — çözümlenirken bir döndürücü göstermek için
`loading` iletin. Dahili olarak `<ConfirmDialog>`, React devre dışı durumunu
işlemeden önce hızlı çift tıklamaların veya yeniden girişli geri çağrıların
yoksayılması için hem `onConfirm` hem de `onClose` işlevlerini senkron bir
`acting` ref ile korur, `DialogActions` üzerinde basılı tutulan `Enter`
tekrarlarını (`event.repeat`) bastırır ve `open && loading` odaklı bir eylem
düğmesini devre dışı bıraktığında — veya **Confirm** odaktayken `disabled` onayı
iptal ettiğinde (**Cancel** odaktaysa **Cancel** odakta kalacak şekilde) —
`useLayoutEffect` içinde odağı `[role="dialog"]` öğesine taşır; böylece odak
hiçbir zaman `document.body` üzerine düşmez (anında reddetme veya inceleme
ortasındaki izin değişikliklerinde bile `Escape` tuşunun iletişim kutusu içinde
yakalanmasını sağlar). Ayrıca bir `<DeleteDialog>` hazır ayarı da dışa aktarılır.
Masaüstü, `fullScreen` ve `scroll="body"` davranışını değiştirmeden `sm`
kırılma noktasının altında bir alt sayfa (`90dvh` yüksekliğe kadar, güvenli alan
ve `env(keyboard-inset-height)` uyumlu, kaydırılabilir içerik ve alt satıra
kayabilen eylemler) render etmek için `<ConfirmDialog>` veya `<DeleteDialog>`
üzerinde `mobileSheet` (varsayılan `false`) iletin — ya da
`@omnitron-dev/prism/components/confirm-dialog` modülünden dışa aktarılan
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

Bir inceleme güvenli bir şekilde kapatılamıyorken `onClose` prop'unu vermeyin;
çıkış sonrasında odak `useOverlayFocusReturn` aracılığıyla tetikleyiciye geri döner.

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

Prism tema entegrasyonuna sahip standart MUI ipucu bileşeni. Tek bir alt
öğeyi sarmalayın (fragment değil).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı yükleme çubuğu — tipik kullanım alanı Suspense yedek görünümüdür:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden render etmek için `portal` iletin veya ilerleme göstergesini
`slots.progress` / `slotProps.progress` aracılığıyla geçersiz kılın. `SplashScreen`
(markalı tam ekran) ve `Spinner` (satır içi) bileşenleri de dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veriler yüklenirken gösterilen animasyonlu yer tutucu.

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

`illustration` ve `icon` ikisi de bir `ReactNode` alır (yerleşik
adlandırılmış illüstrasyon yoktur). `icon` dairesel renkli bir
sarmalayıcı içinde render edilir; `illustration` olduğu gibi render edilir.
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

Senkron render hatalarını yakalar. Eşzamansız veya olay işleyici
hatalarını yakalamaz — bunlar genel pencere hata işleyicilerinden geçer.
Yerleşik hata ekranını (geliştirme modu yığın izi ayrıntılarıyla) kullanmak
için `fallback` prop'unu vermeyin.

Outlet çevresine bir rota sınırı yerleştirin ve kalıcı düzenleyicileri bunun
dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa, sınır yedek
görünümü bir kez gösterir. Anahtarlardaki sonraki bir değişiklik ise zaten
görünür olan yedek görünümü sıfırlar. Bu, aynı güncelleme sırasında başarısız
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

Doğrusal ve dairesel varyantlar; belirli ve belirsiz modlar.
(Tek bir `<Progress>` dışa aktarımı yoktur — ilgili bileşeni seçin.)

`CountdownRing` bir süre için değil, bir **son zamana** (`Date` veya ISO
dizesi) doğru geri sayar: yeniden bağlama (remount) ve arka plana alınan sekme
durumlarını korur; oysa süre tabanlı bir zamanlayıcı bu durumların ikisinde de
hatalı sonuç verir. `totalMs` yalnızca dolu kesrin paydasıdır — belirtmezseniz
halka dolu başlar. `warningThresholdMs` değerinin altında `warningColor` rengine,
son zaman geçildiğinde ise `expiredColor` rengine geçer.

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

`StatCard`, `label` ve `value` (her ikisi de zorunlu) ile birlikte `change` (yön göstergesiyle birlikte oluşturulan bir yüzde değeri), `icon`, `color`, `subtitle` ve `loading` prop'larını alır. `Omit<CardProps, 'children'>` türünü genişlettiği için `title` — `Card` bileşeninden miras alınan — geçerli bir prop'tur; ancak bu prop istatistiği değil *kart başlığını* temsil eder. `title` ve `total` verilen bir kutucuk, altında boş bir istatistik alanı bulunan bir başlık oluşturur; bu nedenle yanlış prop çifti ilk bakışta bozuk görünmez. Dar kapsayıcılarda `StatCard` satır içi bir kapsayıcı sorgusu (`containerType: 'inline-size'`, `icon` sağlandığında `containIntrinsicInlineSize: '12rem'`) kullanır: metin sütunu düzgün bir şekilde alt satıra geçer (`minWidth: 0`, `overflowWrap: 'anywhere'`), yükleme iskeletleri `maxWidth: '100%'` ile sınırlandırılır ve dekoratif `icon` sarmalayıcısı (`aria-hidden="true"`) `10rem` genişliğinin altında otomatik olarak gizlenir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart üst bilgisi başlığı |
| `subheader` | `ReactNode` | — | Kart üst bilgisi alt başlığı |
| `headerAction` | `ReactNode` | — | Üst sağ üst bilgi yuvası |
| `actions` | `ReactNode` | — | Alt bilgi eylemler satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu kaldırır |

Card, MUI'ın `Card` bileşenini genişletir; bu nedenle MUI prop'ları (`onClick`, `elevation`, `sx`, …) doğrudan aktarılır. `CardSection` ve `StatCard` da dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde düzenlenir — `<Card>` bileşeninin kendisi yerleşimi yönetmez.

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
| `src` | `string` | — | Görsel URL'si; başarısız olursa baş harflere geri döner |
| `name` | `string` | — | Baş harfler + alt metin için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayaç) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Geri dönüş davranışı **belirlenimcidir (deterministic)** — aynı ad her zaman aynı rengi ve baş harfleri üretir; böylece kullanıcılar fotoğrafları olmadan da görsel olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"` kullanın). Sayaç katmanı için `<CountBadge>` yardımcısı (`count` / `max` ile) daha ergonomiktir; `<StatusDot>` ise tek başına duran bir durum noktası oluşturur:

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

Düşük seviyeli tablodur. Çoğu uygulama tablosu için filtreleme, sıralama, sayfalama ve satır eylemleri ekleyen [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya `<AdminDataTable>` (`components/admin-filters` altından yeniden dışa aktarılır) bileşenlerini tercih edin.

`<Table>` yapılandırma odaklıdır — `columns` + `data` geçin (MUI tarzı `<TableRow>` / `<TableCell>` bileşimi değildir):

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

Prism 0.4.13 sürümünden itibaren her kaydı tanımlayan sütunda `rowHeader: true` ayarlayın. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece ekran okuyucu başka bir sütundaki ölçümü okurken kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated`,
`rowGroup` (`{ key, label, header, collapsed? }` — geçerli sayfadaki her grup için etiketli bir `<tbody>` oluşturur; `TableViewport` ok tuşu gezintisi tarafından atlanan ve satır geri çağrılarında orijinal sayfa indekslerini korurken sayfalama sayımlarından hariç tutulan seçilemez `data-group-header` satırlarıyla)
ve `loading` prop'larını da destekler (bkz. `TableProps`). Hem `Table` hem de `AdminDataTable`, yerelleştirilebilir `scrollLabel` özelliğine sahip, sınırlandırılmış ve klavyeyle odaklanabilir bir `TableViewport` kullanır.
Sayfalama, kaydırma bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar (`onRowsPerPageChange` verilmediğinde sayfa başına satır seçiciyi gizler, etkin sayfa boyutunu tekilleştirir ve yeniden açıldığında sayfalama menüsünün gezinen odağını sıfırlar);
`maxHeight` satır yüksekliğini sınırlar. Sabit üst bilgi hücreleri opak bir tema yüzeyi kullanır.
`onRowClick` özelliğine sahip satırlar, satırın kendisine odaklanıldığında tekrarlanmayan `Enter` ve `Space` tuşlarını kabul eder (basılı tutulan tuşların `event.repeat` olaylarını yok sayar); iç içe geçmiş etkileşimli denetimlerden (`[role="combobox"]` ve `[role="option"]` dahil) gelen klavye olayları özgün davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu kullanın.
`AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için `ColumnDef.minWidth` kabul eder. Bileşenlerden oluşan bir MUI tablosu için aynı görünüm alanını doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. `TableViewport` yalnızca kaydırma bölgesini sağlar; satır verisi, sıralama veya ikinci bir sayfalama uygulaması sunmaz.

Ekran okuyucu kullanıcılarının ve gören okuyucuların görsel işaretçilerin yanında kesin değerlere ihtiyaç duyduğu ortak aralıklı sayısal karşılaştırmalar için `@omnitron-dev/prism/components/table`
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

`ComparisonScale`; satır başlıkları, dekoratif bir SVG nokta grafiği izi (`aria-hidden="true"`) ve `<bdi>` değerleriyle yerel bir `<table>` oluşturur. Her satır dört farklı işaretçi şeklinden birini (`'circle' | 'square' | 'diamond' | 'triangle'`) kullanır;
`0` değer aralığının başlangıcında oluşturulur, `null` değeri işaretçi olmadan `missingLabel` (varsayılan `'—'`) gösterir ve geçersiz sınırlar, yinelenen kimlikler, desteklenmeyen şekiller veya aralık dışı değerler `RangeError` fırlatır.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (ayrıca `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` ve `@omnitron-dev/prism` altından da yeniden dışa aktarılır), sorgu veya yetkilendirme değişiklikleri arasında bayat satırların ve erken hesaplanmış toplamların asla sızmaması için açık okuma durumu ayrımına sahip, `TableViewport` üzerine inşa edilmiş, sunucu tarafında sayfalanabilen, sıralanabilen ve seçilebilen bir yönetim tablosu sağlar.

| Durum | Prop'lar | Oluşturulan davranış |
| --- | --- | --- |
| İlk okuma veya kapsam değişikliği | `loading={true}` (`refreshing` prop'una göre önceliklidir) | Tabloda `aria-busy="true"` ayarlar, meşgul tablonun dışında `role="status"` etiketini (`loadingLabel`, varsayılan `'Loading data…'`) oluşturur, `aria-hidden` iskelet satırlarını gösterir ve önceki satırları, `loadError`, `renderExpanded`, `bulkActions` ve `TablePagination` bileşenlerini gizler (erken `0–0 of 0` toplamlarını bastırır). |
| Aynı yetkili sayfanın yenilenmesi | Onaylanmış `data` ile `refreshing={true}` (`loading={false}`) | `aria-busy="true"` ayarlar, tablonun dışında `refreshingLabel` (varsayılan `'Refreshing data…'`, dar görünüm alanlarında düzgün şekilde alt satıra geçer) bilgisini duyurur, mevcut satırları ve aralığı salt okunur olarak görünür tutar, sıralamayı, seçimi, `TableViewport` klavye gezintisini ve sayfalamayı devre dışı bırakır (`<TablePagination key={busy ? 'pending' : 'ready'}>` aracılığıyla portala aktarılmış açık sayfa başına satır menülerini hemen kapatır), `bulkActions` ve kısmi `loadError` bileşenlerini gizler, `<tbody>` üzerinde `inert` ayarlar, anahtarlı bir satırdan veya genişletilmiş anahtarlı ayrıntı satırından (`rowKey` veya `row.id != null` / `data-keyed`, etkileşimli satırları `tabIndex={-1}` değerinde tutar ve grup parçası anahtarlarının önüne `group:` ekler) klavye odağını `TableViewport` (`[role="region"]`) üzerine park eder ve temiz bir yenileme sonrasında odağı tam olarak o DOM düğümüne geri yükler (sayfalama/sıralama değişikliklerinde, kullanıcı etkileşiminde veya eksik satır durumunda geri yüklemeyi iptal eder) ve hücrelerin veya genişletilmiş satırların içindeki **React portallarından** gelen işaretçi, tıklama, değişiklik, gönderme ve klavye etkinleştirmelerini engeller (odak hareketi ve kapatma için `Tab` ve `Escape` tuşlarını etkin bırakır). |
| Kullanılabilir satır olmadan yenileme | `data={[]}` ile `refreshing={true}` | Yalnızca `refreshingLabel` durumunu ve `aria-hidden` iskeletlerini oluşturur; `emptyMessage`, `loadError`, sayfalama ve `Previous page` düğmesini gizler. |
| Onaylanmış boş sorgu | `data={[]}`, `total={0}`, `!loading && !refreshing`, `loadError` yok | Sayfalama aralığı olmadan ve etkileşimsiz düz sıralama başlıklarıyla `<EmptyIcon />` ve `emptyMessage` (`role="status"`) oluşturur. |
| Boş sonraki sayfa | `data={[]}`, `total > 0`, `!loading && !refreshing`, `loadError` yok | `paginationLabels.emptyPage` (varsayılan `'No rows on this page'`) mesajını duyurur ve yanıltıcı bir aralık göstermeden `page > 0` olduğunda odaklanabilir bir `Previous page` düğmesi (`paginationLabels.previousPage`) oluşturur. |
| Okuma başarısız | Boş olmayan `loadError`, `!loading && !refreshing` | `data={[]}` ile: `loadErrorLabels.empty` (`'Could not load this data'`) + hata ayrıntısını gösterir, `emptyMessage` ve sayfalamayı bastırır ve `page > 0` olduğunda `Previous page` düğmesini etkin tutar. `data.length > 0` ile: mevcut satırların üzerinde bir uyarı bandı (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) oluşturur. |

`AdminDataTable`, önceki sayfalar için dahili bir önbellek tutmaz. Yükleme, yenileme, boş ve hata durumları boyunca kalıcı `TableViewport` kaydırma bölgesine (sayfalama hariç) başvurmak için — örneğin bir ayrıntı çekmecesi açıkken açılış satırı tablodan ayrıldığında bir katman `fallbackFocusRef` değeri olarak — `viewportRef` (`Ref<HTMLDivElement>`) geçin. Yatay olarak kaydırılabilir bir `TableViewport` içinde, kutusu veya odak halkası yatay kenarlardan herhangi birinde kırpılan `:focus-visible` denetimleri (`button`, `a[href]`, `[role="button"]`), sayfayı kaydırmadan veya odağı yeniden taşımadan yatay olarak görünür alana kaydırılır (hem LTR hem de RTL düzenlerinde `behavior: 'instant'` ile; programatik yenileme odak geri yüklemesi sırasında atlanır). Toplu eylem araç çubuğu, seçili öğe sayısında `marginInlineEnd: 'auto'` ile esnek satır kaydırma (flex wrapping) kullanır; böylece toplu eylemler `320px` genişlikte ve %200 metin boyutunda hem LTR hem de RTL düzenlerinde odak halkalarını kırpmadan düzgün bir şekilde alt satıra geçer. Sayfalama denetimi, `onPageSizeChange` verilmediğinde sayfa boyutu seçiciyi gizler, etkin `pageSize` değerini tekilleştirir, yeniden açıldığında menü odağını sıfırlar, bir okuma işlemi açık sayfa boyutu menülerini kesintiye uğratırsa onları kapatır, `busy`/`loading` durumundayken klavyeyle başlatılan sayfalama odağını `TableViewport` üzerine park eder ve istenen sayfa geldiğinde odağı eşleşen sayfalama düğmesine (veya sonraki bir sayfa boşaldığında boş sayfadaki **Previous page** düğmesine) geri yükler. `refreshing` modunu **yalnızca** kimliği doğrulanmış kullanıcı, izinler, çalışma alanı, filtreler, sıralama ve sayfa değişmediğinde kullanın. Bunlardan herhangi biri değiştiğinde önceki `data`, `total`, `selectedKeys`, açık satır menülerini ve `loadError` değerini temizleyin, `loading={true}` ayarlayın ve geçersiz kılınan isteklerden gelen gecikmiş yanıtları yok sayın.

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
(renkler, ızgara çizgileri, araç ipuçları, yazı tipleri) birleştirir. Ham ApexCharts
seçeneklerini doğrudan geçirmek yerine her zaman bu hook üzerinden ilerleyin — tema
tutarlılığını korur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana bileşen
barrel'ının dışında tutar. Çizim kütüphanesi gerektiğinde (lazy) yüklenir. Sayısal
yükseklikler yükleme sırasında grafiğin alanını rezerve eder; sarmalayıcı flex/grid
çalışma alanları içinde küçülebilir. Araç ipuçları ve göstergeler, özel CSS değişkeni
ön ekleri dahil olmak üzere etkin temayı devralır. `prefers-reduced-motion`, çağıran
taraf etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman
etiketleri kullanın. `ChartSeries`; `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` ve
`Array<{ x: string | number; y: [number, number] | null }>` biçimlerini kabul eder
(`rangeBar` ve `rangeArea` aralıkları için; pie/donut grafiklerinde ise üst düzey
`number[]` sayısal kalır). Eksik örnekler için `null` (`y: null`) kullanın; sıfır
koymayın veya uzun boşlukları birleştirmeyin. Kesin değerlerin önemli olduğu
durumlarda erişilebilir bir ad (`role="img"`, `aria-label`) ve tablo biçiminde bir
alternatif sağlayın. Seçim kontrolleri görüntünün dışında, klavyeyle çalıştırılabilen
sıradan düğmeler olmalıdır. `ChartLegends` uzun etiketleri satıra sarar.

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

Açık/kapalı ve dizin durumunu `useLightbox` ile yönetin, ardından
`getLightboxProps()` çıktısını `<Lightbox>` bileşenine yayın (`slides`
dizisini alır). `controller` prop'u yoktur:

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

Klavye ile gezinme (ok tuşları, Esc), yakınlaştırma kontrolleri, küçük resimler,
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

Eklediği özellikler: `ratio` üzerinden en-boy oranı kapsayıcısı (düzen kayması olmadan),
hata durumunda yedek görünüm (`fallbackSrc` URL'si veya bir `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)` — `fallback` gösterilirken
veya `src`/`srcSet` boşken bile işlenir),
varsayılan olarak geç yükleme (`disableLazy` ile devre dışı bırakılabilir) ve
isteğe bağlı yükleme `placeholder` alanı. (Prop adı `ratio`'dur — `aspectRatio` değil.)
Kaynak güncellemeleri (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`) dahili bir
render neslini ilerletir; bu da alttaki `<img>` öğesini eşzamanlı olarak yeniden bağlar
ve geçersiz kılınmış isteklerden gelen bayat `onLoad`/`onError` geri çağrılarını yok sayarak
hızlı `A → B → A` geçişlerinde eski piksel parlamalarını önler.

Etkileşimli avatar veya afiş yükleme/değiştirme yüzeyleri için
`@omnitron-dev/prism/components/image` yolundan (`Image` ve `ImageWithDefault` ile birlikte)
`<ImageAction>` bileşenini içe aktarın:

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

`ImageAction`, `<Image>` bileşenini ortalanmış bir `CameraIcon` içeren tek bir
erişilebilir `ButtonBase` içine sarar (`dimEmpty`, `open`, `dragging`, `disabled`,
`fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); kaldırma eylemlerini
içine etkileşimli öğeler yerleştirmek yerine kardeş bir düğme olarak tutun.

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
| ---- | --- | ---------- | ------ |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinti yolu izi |
| `heading` | `string` | — | Bağlantıların üzerindeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tut |
| `backHref` | `string` | — | Başlığın önünde geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraf eylem yuvası |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

Gezinti yolu bağlantılarını istemci tarafında tutmak için `linkComponent` (ör. react-router'ın `Link` bileşeni)
geçirin. Üst öğelere gerçek hedefler verin ve geçerli sayfayı `href` olmadan bırakın. Geçerli sayfa
`aria-current="page"` ile duyurulur. Geri, gezinti yolu ve daraltılmış taşma bağlantıları en az
`24 × 24` px etkileşimli hedef boyutu zorunlu kılar. Bu site, hidrasyondan önce her iki seviyenin de
etkin temada okunabilir kalmasını sağlayan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile eşleşir:

`<Menu>` yapılandırma odaklıdır — `items` (`MenuItemDef[]`) geçirin ve
açılma/bağlanma durumunu `useMenu` hook'u ile yönetin. `<MenuItem>` /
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

Öğe şekli: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Sağ tık menüleri için bir `<ContextMenu>` varyantı da dışa aktarılır.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="tr" />

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü.
Yapılandırma odaklıdır — bir `data` dizisi geçirin (`<MegaMenuColumn>`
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

Gezinme merkezleri için kompakt kartlar. `<NavCard>`, `to` + `linkComponent`
üzerinden gezinir (`href` değil); `icon` bir `ReactNode`'dur.
`<NavCardGrid>`, sabit bir `columns` sayısı yerine `minTileWidth` değerine
göre otomatik satır kaydırma yapar:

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
oluşan `data` prop'u ile yönlendirilir (etkin durum yönlendiriciden otomatik
olarak türetilir):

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

Doğrudan React simge öğeleri geçirin ya da `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}`
eşlemesiyle birlikte string simge anahtarları kullanın (`render.navIcon` olmadan
string anahtarlar düz metin olarak işlenir).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
açık yerleşim varyantlarıdır.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında görünür. Yönlendiriciden
geçerli `pathname` (ve isteğe bağlı olarak `search`) değerini verin; bunlar
değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100ms), hızlı geçişlerde yanıp sönmeyi önler.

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

Varsayılan olarak yataydır; yan adım göstergesi için `orientation="vertical"`
geçirin. `StepperActions` + `useStepper`, ileri/geri/sıfırlama bağlantılarını
kapsar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. Ya `{ value, label, content }` öğelerinden
oluşan bir `tabs` dizisi geçirin ya da `<TabPanel>` alt öğelerini birleştirin —
`<Tabs>` her panelin `value` / `label` değerinden sekme şeridini oluşturur ve
etkin olanı işler. `onChange` doğrudan yeni değeri alır.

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

`useTabs` hook'u, bileşen dışında ihtiyacınız olduğunda etkin değer durumunu
sizin için yönetir. Prism'in `MuiTab` tema geçersiz kılmaları, `:focus-visible` /
`.Mui-focusVisible` üzerine içe dönük bir klavye odak dış çizgisi (`outlineOffset: -4`)
uygular; böylece odak halkaları kaydırılabilir sekme şeritlerinin (`.MuiTabs-scroller`)
her iki kenarında da tıklama hedeflerini değiştirmeden kesilmeden kalır.

Kontrolsüz sekmeler etkin bir öğeyi seçer. Tüm öğeler devre dışıysa etkin panel
olmaz. `value` değeri eksik veya devre dışı olan kontrollü sekmeler de tüm satır içi
panelleri pasif bırakır. Salt okunur bir önizleme veya hidrasyon bekleyen bir görünüm
için seçimi kontrollü `value` ve `onChange` durumunda tutarken başlangıç içeriğini
devre dışı bırakılmış sekme şeridinin dışında (veya harici bir `panelId` üzerinden)
işleyin; sekmeleri etkinleştirmek ardından o seçimi etkinleştirir. `content`
belirtilmediğinde bir sekmeyi harici bir panele bağlamak için `TabItem` üzerinde
`panelId` geçirin ve `compactBelow` (`Breakpoint | number`) ayarlayarak sekme
şeridinin esnek yuvasını (`action` hariç) `ResizeObserver` ile ölçüp eşik altında
bir `NativeSelect` bileşenine geçin — mod geçişinde odağı temiz şekilde aktarır,
`onChange` tetiklemeden seçimi korur ve panel rollerini `role="region"` olarak
değiştirir (kapatılabilir sekmeler tüm genişliklerde sekme olarak kalır).

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve
`onClose(value)` sağlayın. Kapatma simgesi o sekmenin parçasıdır ve sekme odak
aldığında **Delete** tuşu kapatma ister. Kapatmaya tıklamak pasif bir sekmeyi
seçmez. `closeDisabled` seçimi kullanılabilir bırakırken kapatmayı askıya alır;
`closeLabel` yerelleştirilmiş bir erişilebilir ad sağlar. Aynı seçenekler
`TabPanel` alt öğelerinde de çalışır. Kapatma bir istektir: onaylama ve kaldırma
ile kontrollü modda seçimi çağıran taraf yönetir. Kaldırmanın ardından odak bir
sonraki kullanılabilir sekmeye, son sekme kapatıldığında ise bir önceki sekmeye
taşınır — yalnızca odak kapanan sekmede veya `document.body` üzerinde kaldıysa.
Odağı başka bir yere taşımak (veya ertelenmiş bir kapatmayı iptal etmek) bekleyen
sekme odak geri yüklemesini iptal eder, böylece sonraki bir kaldırma işlemi asla
odak çalmaz. Tüm sekmeler kaldırıldığında çağıran taraf oluşturma kontrolüne veya
mantıklı başka bir sonraki eyleme odaklanmalıdır. Varsayılan sekmeler kapatılamaz
olarak kalır.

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
`<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinmenizi yönlendirmek
için `useScrollSpy()` hook'undan görünümdeki bölümü (`activeId`) okuyun.
Hepsi bir arada `<ScrollSpy items={…}>` gezinme aracı yoktur:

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

`activeId` üzerinden hangi bölümün görünümde olduğunu izler. Belge sayfaları
tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi tekrar en üste kaydırır —
yönlendiriciden geçerli `pathname` değerini geçirin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinmede kaydırmayı sıfırlar — yüzen bir "başa dön" düğmesi
değildir. Bunun için `useBackToTop` hook'una bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas bir işaretçide,
kaydırma tutamacı boştayken saydamdır ve kapsayıcı üzerine gelindiğinde ya da
içeride klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının (scrollport)
boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler modu yerel kontrolleri
keşfedilebilir tutar.

`autoHide` varsayılan olarak `true` değerini alır; kalıcı bir tutamaç için
`autoHide={false}` ayarlayın. `hideScrollbar`, kaydırmayı korurken çubuğu açıkça
gizlemeye devam eder. Paylaşılan CSS temeli, iç içe taşma bölgelerine aynı davranışı
kazandırır.

## Giriş ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre çalışan girdi bileşenlerinden oluşan bir **ad alanıdır (namespace)** —
tek bir polimorfik `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`, `<Field.Number>` vb. kullanırsınız. Her alan,
kendisini çevreleyen react-hook-form `FormProvider` bileşeninden `name` ile veri okur:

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
| `name` | `string` | react-hook-form alanıyla eşlenir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazlı react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` üzerinden devralınır |

Formu [`<SchemaProvider>`](./forms.md) ile sarmaladığınızda, Zod
şema mesajları alanlara aktarılır (i18n duyarlıdır); `rules`
ise alan bazında bunları geçersiz kılar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori etiketi (HTML form `<label>` öğesi değildir). Durum hapları (pill) için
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
`soft` (varsayılan), `filled`, `outlined` ve `inverted` değerleridir. Renkli soft etiketler
kontrastı tek başına kağıt (paper) rengine göre değil, temanın kağıt yüzeyi üzerine bindirilmiş
yarı saydam dolgularına göre ölçer. Gerektiğinde Prism'in genişletilmiş ton ölçeğini kullanarak
küçük metinler için en az 4.5:1 kontrast sağlayan bir ton seçerler. Bu durum, ters çevrilmiş
koyu mod ton rollerine sahip hazır ayarları da kapsar. Inverted etiketler ise karşılaştırma için
kendi beyaz yüzeylerini kullanır.

Renkler, temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun bir tona sahip olmayan
düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen marka renkleri anlamsal metne
geri döner. `sx` sunumu geçersiz kılabilir; yüzey veya metin rengini değiştirirken ortaya çıkan
kontrastı kontrol edin. Rengin yanında yazılı bir durum bilgisi bulundurun ve ölçeklenmiş
görselleştirmelerin içinde okunaklı metin boyutları kullanın.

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

`debounce > 0` olduğunda `onChange`, kullanıcı yazmayı bıraktıktan belirtilen ms süresi sonra
tetiklenir (ham dizeyi alır) — böylece her çağrı noktasında ayrı ayrı `useDebounce` bağlamanıza
gerek kalmaz. Yerleşik bir temizleme düğmesi bulunur. `aria-label` girdiyi yer tutucusundan (placeholder)
bağımsız olarak adlandırır; `clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönetilen bir iletişim kutusudur (dialog) —
hook'un dönüş değerini üzerine yayarak (spread) kullanın (tarihler Day.js değerleridir):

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

`variant` değeri `'input'` (varsayılan) veya `'calendar'` olabilir; iletişim kutusunu yerelleştirmek
için `translations` geçin (iletişim kutusu ilk açıldığında isteğe bağlı olarak yüklenen
`@mui/x-date-pickers` paketi için `loading`, `loadError` ve `retry` dahil — yükleme sırasında
Escape ve Cancel etkin kalır, Apply alanların yüklenip doğrulanmasını bekler ve bir yükleme hatası
durumunda Retry denetimine sahip bir `role="alert"` başlığı görüntülenir). Ayrıca `<DateRangeInput>`
(iki alanlı satır içi form; Enter veya Space ile iletişim kutusunu açar ve yükleme sırasında bile
harici `startDate`/`endDate` güncellemelerini senkronize eder) da dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" girdileri (TTL'ler, zaman aşımları) içindir. Değer, **saniye cinsinden**
bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange` bir `number | null` (saniye) alır. Özel miktarlar `1..9999` (`/^\d+$/`) aralığında
bir tam sayı gerektirir; boş, sıfır, negatif, ondalıklı, bilimsel gösterimli veya aralık dışı
taslaklar `onChange` yaymadan geçersiz kalır — odak kaybı (blur) da zaman birimini değiştirmek de
eski bir geçerli değeri yeniden canlandırmaz. Geçersiz taslaklar `aria-describedby` ile bağlanan
görünür bir `role="alert"` mesajı oluşturur, `setCustomValidity` aracılığıyla yerel kısıtlama
geçerliliğini ayarlar (`Enter` ile form gönderimini engeller) ve üst formlar ile iletişim
kutularının değer `false` iken onayı devre dışı bırakabilmesi için `onValidityChange?: (valid: boolean) => void`
geri çağırımını eşzamanlı olarak bilgilendirir. Üst bileşenden yankılanan güncellemeler, saniye
değeri bir hazır ayarla eşleşse bile özel modu düzenlenebilir tutar; harici bir `value` değişikliği
ise temsil edilemeyen değerleri yuvarlamadan taslağı değiştirir (örneğin `1.5` saat `1.5` olarak
görüntülenir ve düzeltilene veya bir hazır ayarla değiştirilene kadar `onValidityChange(false)` bildirir).

Birim seçici Prism'in odağı sıfırlayan `Select` bileşenini kullanır (böylece `Escape` ile iptal
edip yeniden açıldığında gezici odak etkin seçeneğe sıfırlanır), hazır ayar grubu
`aria-label={labels?.title ?? 'Duration'}` taşır ve `rem` tabanlı esnek satır kaydırma (flex wrapping),
denetimlerin `320px` genişlikte ve %200 metin boyutunda kırpılmamasını sağlar. Hazır ayar başlıklarını
(`presets`), özel birim dizelerini (`hours`, `days`, `weeks`, `months`), alan erişilebilir adlarını
(`amount`, `unit`) ve doğrulama mesajını (`invalidAmount`, varsayılan `'Enter a whole number from 1 to 9999.'`)
yerelleştirmek için `labels` (`DurationPickerLabels`) geçin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklı ve aramalı ISO 3166 ülke açılır listesi. **Varlık içermez (asset-free)** —
tüketici `options` listesini (ve isteğe bağlı olarak bir `getFlagSrc` çözümleyicisini) sağlar;
Prism herhangi bir ülke verisi paketlemez:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Değer / değişiklik küçük harfli ISO 3166-1 alpha-2 kodudur.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyicisi ve salt okunur işleyici.
`toolbar` prop'u yalın bir dizi değil, bir **hazır ayar** (`'full' | 'standard' | 'compact' | 'minimal' | 'chat' | 'inline'`)
veya açık bir `{ items: [...] }` yapılandırması alır:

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

Değişiklikler düzenleyici işlemi (transaction) sırasında eşzamanlı olarak iletilir; maliyetli kalıcı
kayıtları veya önizlemeleri yetkili taslakta değil, barındırıcı (host) katmanında geciktirin (debounce).
Devre dışı bırakılan araç çubuğu öğeleri `disabled` özelliğini doğrudan `ButtonBase` bileşenine iletir;
böylece kullanılamayan komutlar Tab gezintisinde atlanır ve etkinleştirilemez. `useToolbarState`,
boş bir geri alma yığınının yinelemeyi asla devre dışı bırakmaması için `canUndo` ve `canRedo`
durumlarını bağımsız olarak değerlendirir.

Bir rotanın sözdizimi vurgulamaya veya düzenlemeye ihtiyaç duymadığı durumlarda daha küçük paket boyutları için:

- Lowlight dil bilgilerini veya dil seçiciyi pakete dahil etmeden aynı araç çubuğu hazır ayarları ve
  düz düzenlenebilir kod blokları (kod bloğu dil özniteliğini koruyarak) için `Editor` bileşenini
  `@omnitron-dev/prism/components/editor/plain` üzerinden içe aktarın.
- Düzenleyici bağımlılıklarını çekmeden salt okunur görüntüleme için `TipTapRenderer` ve
  `registerTipTapNode` öğelerini `@omnitron-dev/prism/components/tiptap-renderer` üzerinden içe aktarın.

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında taşınabilir,
tam metin araması için indekslenebilir ve ham HTML'den daha güvenlidir.
(İşleyici dışa aktarımı `TipTapRenderer` şeklindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriklerini görüntülemek için ayrılmış giriş
noktasını kullanın. İçerikte vurgulanmış kod varsa stil sayfasını uygulama girişinde bir kez içe
aktarın. İşleyici, aldığı içeriğe göre biçimi seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları istemci tarafında tutmak için
yönlendirici uyumlu bir `Link` geçin).

Sözdizimi vurgulama dil bilgilerini dahil etmeden Markdown ve sterilize edilmiş HTML işlerken
`@omnitron-dev/prism/components/markdown-view` üzerinden `MarkdownView` bileşenini (`MarkdownProps` ile birlikte)
içe aktarın — bu bileşen `rehypeRaw` → `rehypeSanitize` → özel `rehypePlugins` ardışık düzenini
çalıştırır ve `embeddedMedia="text"` ile isteğe bağlı `math` özelliğini destekler (`\$5` gibi para birimi
değerlerini koruyup panoya kopyalamada temiz TeX kopyalarken `$...$`, `$$...$$`, `\(...\)`, `\[...\]`
ve çitli `math`/`latex`/`tex` blokları için `@omnitron-dev/prism/components/research/styles.css` ile
birlikte KaTeX'i tembel yükler); bunu yaparken `rehype-highlight` paketini dışarıda bırakır
(`content-renderer` içindeki `Markdown`, `MarkdownView` bileşenini sözdizimi vurgulama ile sarmalar ve
aynı `math` prop'unu paylaşır).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık durumunu `triggerKey` (varsayılan `'k'` + platform meta tuşu)
üzerinden kendi yönetir — yalnızca `actions` geçmeniz yeterlidir:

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

Her eylem `{ id, title, subtitle?, group?, keywords?, icon?, shortcut?, onSelect }` biçimindedir.
Başlık + anahtar kelimelere göre bulanık eşleştirme (fuzzy-match) yapar; ok tuşları + Enter ile
gezinilir; Esc ile kapanır. Kontrollü mod için `open` / `onOpenChange` geçin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetici tablolarının üzerindeki filtre araç çubuğu — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filtre türlerini destekler.
Durum merkezileştirilmiştir: `filters` (`FilterConfig[]`) bildirin, tek bir `values` nesnesi
tutun ve tek bir `onChange` aracılığıyla güncelleyin:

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

Her filtre `{ key, type, label, options?, … }` yapısındadır. Modül ayrıca yönetici tablo
yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell` bileşenlerini de dışa aktarır
(veya tam filtre araç çubuğunu ve simge paketini bir rota yığınının dışında tutmak için
`AdminDataTable` bileşenini tek başına `@omnitron-dev/prism/components/admin-filters/admin-data-table`
üzerinden ve `StatusChip` bileşenini tek başına `@omnitron-dev/prism/components/admin-filters/status-chip`
üzerinden içe aktarabilirsiniz). Satır seçimi onay kutularını ve seçim duyurularını yerelleştirmek için
`AdminDataTable` üzerinde `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) geçin.
(`<AdminFilters>` dışa aktarımı veya yerleşik "görünüm olarak kaydet" özelliği yoktur.) Denetimler
kullanılabilir genişlik içinde satır kaydırır. `search` filtresi boş alanı kullanmak için büyür;
seçim ve aralık denetimleri taşmadan önce küçülür. Araç çubuğu başına bir gecikmeli (debounced) arama
alanı kullanın — bekleyen gecikmeli düzenlemeler kendi `searchKey` değerine bağlıdır; bu nedenle arama
alanlarını değiştirmek, harici `values` güncellemeleri almak veya sıfırlamayı çağırmak bekleyen eski
düzenlemeleri anında iptal eder, yankılanan gönderimler daha yeni tuş vuruşlarına dokunmaz ve tetiklenme
sırasında ilgisiz filtre işlemelerinde gecikme zamanlayıcısını yeniden başlatmadan en güncel arama dışı
filtre değerleri birleştirilir.

Tarih aralıkları `<key>From` ve `<key>To` olarak; sayısal aralıklar ise `<key>Min` ve `<key>Max`
olarak saklanır. Bir tarih aralığını güncellemek, diğer filtre değerlerini koruyarak her iki ucu tek
bir `onChange` içinde yayar. `date-range` girdilerini ve takvim açılır pencerelerini yerelleştirmek
için `<FilterToolbar>` üzerinde `dateRangeTranslations` ve `dateRangePickerTranslations` geçin; bir
`date-range` girdisindeki filtre bazlı `placeholder`, paylaşılan tarih aralığı yer tutucusunu geçersiz
kılar. `boolean` açma/kapama çipleri `aria-pressed` sunar ve `multilineChipSx` (`minHeight: '2rem'`)
aracılığıyla düzgünce satır kaydırır; `number-range` filtreleri ise `320px` genişlikte ve %200 metin
boyutunda okunaklı kalan, otomatik sığan (auto-fit) bir `min`/`max` alan ızgarasıyla
(`aria-label="<label> min"` / `"<label> max"`) anlamsal bir `<fieldset>`/`<legend>` oluşturur.
Sayısal sıfır dahil olmak üzere kısmi bir aralık etkin sayılır ve sıfırlanabilir. `onReset`,
barındırıcının kendi varsayılanlarını geri yüklemesine olanak tanır.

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

Sol/sağ yerleşimler için `width`, üst/alt yerleşimler için `height` kullanın (önceden tanımlı bir `size` prop'u yoktur). `variant` prop'u ile sunulan varyantlar:
- `temporary` (varsayılan) — içeriğin üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünürdür

Geçici (temporary) çekmeceler, `PaperProps['aria-label']` veya `PaperProps['aria-labelledby']` sağlanmadığı sürece görünür `title` başlığına otomatik olarak `aria-labelledby` atar. `44×44` boyutundaki başlık kapatma düğmesini yerelleştirmek için `closeLabel` (varsayılan `'Close drawer'`) geçin; `prefers-reduced-motion: reduce` etkin olduğunda `transitionDuration={0}` otomatik olarak uygulanır. Kapanış anındaki odak geri yüklemesini `useOverlayFocusReturn` hook'una devretmek için `returnFocusRef` ve `fallbackFocusRef` (tek bir ref veya `[viewportRef, searchRef]` gibi sıralı bir ref dizisi) geçin; bu hook, ilk görünür hedefi seçmeden önce `visualViewport`'a göre görünürlüğü, kırpan kaydırma ata öğelerini ve çakışan kardeş öğeleri kontrol eder.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın içerik sarmalayıcısı (tutarlı bölüm `gap` değeri, isteğe bağlı `fill`). Başlık/breadcrumb üst bilgisi **oluşturmaz** — üzerinde `<Breadcrumbs>` + bir başlık birleştirin veya bir yerleşim (layout) kullanın. Breadcrumb'lar için yukarıdaki bağımsız `<Breadcrumbs>` bileşenini kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, geçerli sayfa içindeki başlıklar için `DocSectionNav` kullanın. Her sayfaya başka bir sekmede açılabilmesi için kararlı bir ID ve bir `href` verin. Geçerli sayfa ID'sini `activeId` olarak geçin. Yalnızca konuları gruplayan bir bölüm için `children` sağlayın ve `href` alanını atlayın.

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

Statik bir Lumen yerleşiminde `DocSidebar`, geçerli sayfa için başlatıcıyı otomatik olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir. Kök öğesini kaydırılabilir bir `nav` veya `aside` **içine** yerleştirin. Sunucu ve istemcide kararlı bir başlık ve ilk öğe ID'si kullanın.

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

Lumen belge başına bir başlatıcı toplar. Klavye odağına, kenar çubuğu içindeki parça (fragment) hedeflerine ve okuyucunun manuel kaydırmasına saygı duyar. Sunucu hook'u, toplayıcı bir işleyici (renderer) olmadığında veya devre dışı bırakıldığında boş bir nesne döndürür. Betikler devre dışı bırakıldığında geçerli bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma tabanlıdır — bir `items` dizisi geçin (`<Accordion.Item>` alt bileşeni yoktur). Varsayılan olarak tek öğe açılır; birden fazla panelin aynı anda açık kalmasına izin vermek için `multiple` geçin:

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
Ayrıca bir `<SimpleAccordion>` kolaylık sarmalayıcısı da dışa aktarılır; SSR ve hidrasyon boyunca dıştaki derin bağlantı (deep-link) `id` değerini korurken `AccordionSummary` üzerinde deterministik `useId()` tabanlı `id` ve `aria-controls` atar.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü animasyonlu gradyan kenarlıklı bir `Box` olan `AnimateBorder` ve framer-motion özelliklerini tembel yükleyen (lazy-load) bir sağlayıcı olan `MotionLazy` bileşenlerini dışa aktarır (genel bir `<Animate type="fade-up">` giriş sarmalayıcısı yoktur):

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

Bir SVG'yi satır içi (inline) yerleştirir ve CSS maskesi aracılığıyla bir renk uygular (varsayılan olarak `currentColor` kullanır — örneğin `sx` üzerinden bir tema belirteci gibi herhangi bir CSS rengi geçebilirsiniz):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopya dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayar çekmecesi (tema modu, yerleşim, renk ön ayarı). Uygulamayı `<SettingsProvider>` ile sarmalayın, `<SettingsDrawer>` bileşenini bir kez bağlayın (mount) ve `useSettingsDrawer` hook'u aracılığıyla açın — `open`/`onClose` prop'larına sahip tek bir `<Settings>` bileşeni yoktur:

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

Durum, Prism ayar deposu (`@omnitron-dev/prism/state` içindeki `useSettingsStore`) tarafından desteklenir ve `localStorage` üzerinde kalıcı olarak saklanır. Çekmece başlığını (`aria-labelledby` ile paper öğesine bağlanır), panel kontrollerini ve tema modu adlarını yerelleştirmek için `<SettingsDrawer>` üzerinde `labels` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`) geçin.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişiklik akışını işler (tek bir `<Changelog>` bileşeni yoktur — `<ChangelogEntry>` alt öğelerinden oluşan bir `<ChangelogTimeline>` oluşturun):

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

Her etkileşimli bileşen şunları içerir:

- **Odak yönetimi** — modallarda/çekmecelerde `useFocusTrap`, kapanışta `useOverlayFocusReturn` (`@omnitron-dev/prism/core`).
- **Klavye gezintisi** — menüler, sekmeler, adım göstergeleri (steppers), komut paleti ve ışık kutusu (lightbox) için tam özellikli destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum bildiren göstergeler için `srOnly` stil yardımcısı, `SkipLink` ve `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` ayarına uyar.

Düğmeler / girdiler / seçiciler, kutudan çıktığı haliyle WCAG 2.1 AA uyumlu olan MUI v9 erişilebilirlik temelini devralır.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni, altta yatan DOM öğesini standart `ref` prop'u üzerinden dışa açar. React 19 `ref` değerini doğrudan prop'lar üzerinden iletir — katmanlanacak bir **`forwardRef` sarmalayıcısı yoktur** ve tüketici çağrı noktalarının da `React.forwardRef` kullanmasına gerek yoktur.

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

İmperatif bir tutamaç (imperative handle) sunan bileşenler, tutamaç türünü prop arayüzlerindeki `ref?: Ref<HandleType>` alanı üzerinden ekler — aynı çağrı noktası ergonomisi sunulur, tüketici tarafında `useImperativeHandle` formalitesine gerek kalmaz.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekli bileşenler (`<TextField>`, `<Select>`, `<Autocomplete>`, …) için Prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır. Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` biçimleri geriye dönük uyumluluk için hâlâ çalışır ancak MUI v9 geliştirme modunda kullanımdan kaldırma (deprecation) uyarısı verir — her tüketiciyi güncelledikçe `slotProps={{ input: { … } }}` vb. kullanıma geçin.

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

## Bileşen içe aktarmaları {#per-component-subpaths}

Aşağıdaki kontroller için bileşen varil (barrel) dosyasını kullanın. [paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için ayrılmış giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ayrıca dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` modülünden dışa aktarılır ve burada ayrı bir girdisi yoktu. Uydurma örnekler yerine gerçek imzalarıyla listelenmişlerdir — eksik olan yalnızca var olduklarının belirtilmesiydi.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Nedir |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` üzerinde pencerelenmiş (windowed) liste. Satırları bağlandıkça (mount) ölçer; bu sayede **değişken yükseklikler çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. Önbelleğe alınmış satır ölçümlerinin kaydırmalar ve ilgisiz üst bileşen yeniden işlemeleri boyunca korunması için `getKey` işlevini kararlı tutun ve yeniden sıralamada yeni bir `items` dizisi geçin. Üst öğenin yüksekliği sınırlı olmadığında (örneğin bir Dialog içinde) `maxHeight` ayarlayın (otomatik yükseklikli görünüm alanlarının görünür kalması için `'strict'` yerine `contain: 'content'` uygular). `onEndReached`, gerçek kaydırma mesafesini `loadMoreThreshold` değerine göre ölçer ve eşik ziyaretinde bir kez (ve eklenen bir kuyruk aralık içinde kaldığında yeniden) tetiklenir |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | stillendirilmiş `div` | İçerik işleyicisinin (content renderer) içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şerit içeren [Belge gezintisi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Nedir |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (`@omnitron-dev/prism/components` ve `content-renderer` içinde) sözdizimi vurgulama ekler; `MarkdownView` **yalnızca** `@omnitron-dev/prism/components/markdown-view` alt yolundan dışa aktarılır (`@omnitron-dev/prism/components` içinde değildir) ve vurgulama gramerleri olmadan temizlenmiş (sanitized) Markdown + HTML işler; her ikisi de tembel yüklenen KaTeX için `math` kabul eder |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçicinin veri kümesini yüklemeden bir setten tek bir emoji (bağımsız `@omnitron-dev/prism/components/emoji` alt yolu; Twemoji SVG hata durumu her `native` glif için izole kalır) |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak başarısız olduğunda bir simgeye geri düşen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Nedir |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içinde yer alan uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcısız snackbar — üzerinde `<PrismProvider>` bulunmayan bir yüzey için |
| `CustomPopover` | `{ … }` | `usePopover()` hook'unun hedeflendiği açılır pencere (popover) |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayacıyla üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Nedir |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Bir grafikten bağımsız olarak kullanılabilen gösterge (legend) satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik biçiminde yükleme iskeleti (skeleton) |

### Gezinti iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`
gezinti API'sidir ve yukarıda belgelenmiştir. Bunların bir araya getirildiği
parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir projenin
dört ön ayarın kapsamadığı bir gezinti şekli oluşturabilmesi için dışa aktarılır.
Bunlara yalnızca bu durumda başvurun; erişilebilirlik davranışını ön ayarlar taşır.

### Diğer yerler {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` bileşenlerinin kendi
sayfaları vardır: [Haritalar](./maps.md). `Field.*` girdileri ise [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tiplenmiş belge → React yolu ekler (ve Mermaid dışı motorları kaynak blokları olarak tutarken Mermaid'i yüklemeden önce yalnızca katı metin tabanlı akış şemalarını kabul etmek için `embeddedMedia?: 'inline' | 'text'` desteğine sahip bağımsız `ResearchDiagram` bileşenini dışa aktarır). `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapaları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık taslağını ve tanılamaları döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için bir `mermaid` kod bloğu ve kayıtlı bir widget için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` içeren `:::tabs` yapıları yönerge sözdizimini kullanır. Özel widget'lar, açık ve sürümlendirilmiş prop doğrulamasına sahip sıradan, barındırıcıya ait React bileşenleridir. Kaynak metin JavaScript içe aktaramaz, bileşen kaydedemez veya erişim izni veremez. Kayıt defterleri süreç genelindeki duruma değil, her belgeye ayrı ayrı aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini dışa açar; mevcut genel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar kaynak tanılamalarıyla birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kendi kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven (`trust`) ayarı devre dışı bırakılmış ve genişletme/boyut sınırları uygulanmış şekilde çalışır. Mermaid kaynağı işleyici yapılandırmasını değiştiremez; işlenen SVG sterilize edilir ve sayfaya belge kontrollü CSS eklemeden yerleşim stillerini koruyarak yalıtılmış bir SVG görseli olarak görüntülenir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görsel sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınır. Diyagramlar doğal genişliklerine kadar ortalanır ve yatay kaydırmadan önce dar ekranlarda %75'e kadar küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` içindeki `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` işlevlerini yeniden kullanabilir. Açık `{#id}` başlık çapaları, ad alanlı parça bağlantıları ve Docusaurus tarzı belirtme kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, fazladan iki nokta üst üste içeren iç içe belirtme kutuları, eşleşmeyen birebir açılışlar, kod/matematik/ham HTML içindeki bozulmamış bloklar ve eksiksiz bir HTML yorumundan veya basit eşleşmiş `<div>` etiketinden hemen sonra gelen belirtme kutuları) kullanan içerikleri işlerken `sourceProfile="docusaurus"` parametresini geçirin. Güvenilmeyen veya gizli mesajların işlenmesi için `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown` ve `@omnitron-dev/prism/components/markdown-view` içindeki `MarkdownView`, sıradan bağlantıları tıklanabilir tutarken görsel açıklamalarını göstermek üzere `embeddedMedia="text"` desteğini sunar. Kaynak/AST/blok/kenar sınırları **çalışma süresini değil**, kabul edilen girdiyi sınırlar: Mermaid tarayıcı ana iş parçacığında çalışır. Barındırıcıya ait widget'lar, barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu işleyici kanıt doğrulaması veya alana özgü kanıt semantiği değil, yalnızca sunum sağlar. Değişmez revizyon kimliği, özet (digest) doğrulaması, yetkilendirme ve yayınlama barındırıcıya aittir. Bilinmeyen veya başarısız olan bloklar başarılı bir doğrulama gibi görünmek yerine kaynak metni korur.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Tiptap/ProseMirror ile `ResearchDocument` ile aynı Markdown, matematik, diyagram ve widget sözleşmesini kullanan blok odaklı bir bilimsel düzenleyici.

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

`initialSource` kasıtlı olarak yalnızca başlangıç değeridir; her tuş vuruşunda denetlenen (controlled) bir dize değildir. Başka bir sürüm yüklerken veya bir çakışmayı açıkça çözümlerken React `key` değerini değiştirin. `onChange` eşzamanlı ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi geciktirilmiş (debounced) bir güncellemeyi beklemez. Dahili ProseMirror JSON verisini değil, döndürülen Markdown çıktısını kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri, çakışmalar ve iş birliği barındırıcının sorumluluğundadır.

| Prop | Amaç |
| ---- | ---- |
| `initialSource` | Başlangıç Markdown içeriği. Değiştirilmeyen bloklar için özgün kaynak korunur. |
| `onChange` | İşlem (transaction) anlık görüntüsü; tüm uygulamanın yeniden işlenmesini önlemek için en son anlık görüntüyü bir ref içinde tutun. |
| `ref` | `getSnapshot()`, `focus()` ve `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluğu sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık ve kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok şablonları. |
| `blockControls` | Bağlamsal bir blok kenar şeridi gösterir (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Temayla uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir bir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı widget'lar ve desteklenmeyen sözdizimi, bilimsel bir önizleme ve bir kaynak iletişim kutusuyla birlikte kaynağı atomik bloklar olarak korur. Bağlamsal kenar şeridi, üzerine gelinen veya seçilen blokta ekleme seçeneği ve bir blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı kısayolu, işaretçi olmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, güncel olmayan kimlikleri reddeder ve taşınan bir paragrafın içindeki imleci korur. Her ayrık blok işlemi, bitişik yazım işlemlerinden ayrılmış bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar şeridi bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri (span) ve bütçeyi aşan işlemler sessizce düzleştirilmez veya kırpılmaz, doğrudan reddedilir; bir ProseMirror filtresi belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` olayını tetikler ve kullanıcının girdisini bozmadan iletişim kutusunu açık tutar.

Dokunulmayan bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen desteklenen bloklar Markdown kaçış karakterleriyle serileştirilir. Bu, her düzenlemeden sonra birebir bayt koruması sağlandığı iddiası **değildir**: HTML pano aktarımı sıradan Markdown'ı standartlaştırabilir. Formül atomları, opak bilimsel kaynak ve desteklenen biçimlendirmeler korunur. Başvuru tarzı bağlantılar, hizalı tablolar ve bilinmeyen yapılar, tahrip edici bir şekilde yaklaşıklaştırılmak yerine kaynak blokları olarak kalır. Oturum blok kimlikleri kararlı yayın veya atıf kimlikleri değildir; değişmez sürüm kimliğini ve kaynak konum belirleyicilerini uygulamanın kendi modelinde tutun.

Bilimsel önizlemeler görünüm alanı yakınında etkinleştirilir. React her işlem için üst belgeyi yeniden işlemez; değişmeyen blokların serileştirmesi değişmez ProseMirror düğümü bazında önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belge boyutuyla orantılı bir maliyete sahiptir ve React düğüm görünümlerinin (node views) bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı olarak ölçün; sabit zamanlı düzenleme veya sınırsız belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tiplenmiş bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli, React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki, sıralı ve adlandırılmış girdi ve çıktı görünümlerine sahip birinci sınıf bir düğümdür; ilişkisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi onaylamaz (sertifikalandırmaz). İlişkinin bir atıf, hipotez, türetme veya başka bir ilişkiyi temsil edip etmediğini barındırıcı belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan başvuruları reddeder. Varlık ve ilişki kimliklerinin bağımsız ad alanları vardır.

| Prop | Amaç |
| ---- | ---- |
| `data` | Varlıkları ve ilişkileri içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılamalar. |
| `onSelect` | Seçimi temizleme dahil olmak üzere varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrası görsel koordinatlar; anlamsal bir graf mutasyonu değildir. |
| `renderDetails` | Seçili nesne için barındırıcı inceleyicisi. |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki tuval alanı cinsinden minimum boşluk; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimi cinsinden satır kaydırmadan önceki maksimum etiket genişliği; varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita aynı seçimi paylaşır. Genişletme denetimi, seçimi ve yerleşimi korurken iletişim kutusunun erişilebilir adını görünür graf başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt (Collapse) iletişim kutusunu kapatır ve klavye odağını genişletme düğmesine geri döndürür (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve bir liste görünümü, uzamsal gezinmeye alternatifler sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü hariç tutulan ilişkileri açıkça bildirir. Büyük bir graf, kullanıcının bir komşuluk seçtiği bir dizinle başlar; bu görünümde bir kenarın bulunmaması bir ilişkinin olmadığı anlamına gelmez. Yalnızca yetkilendirilmiş verileri geçirin: bu sunum bütçesi bir erişim denetimi, depolama sınırı veya sunucu tarafı sayfalama yerine geçen bir mekanizma değildir. Varsayılan ızgara nedensel bir sıralama değil, deterministik bir başlangıç yerleşimidir. Koordinat sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçülmüş yerleşim katmanını paylaşır. Yinelenen katılımcılar dahil her sıralı görünüm tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri alt satıra kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzak konumlandırır. Kaydırılan etiketlerin kendi yollarının orta noktasına uzanan noktalı bir kılavuz çizgisi vardır. Yerleşim, ölçülen geometri için deterministiktir; küresel olarak en küçük yerleşimi iddia etmez veya konum aracılığıyla anlamsal öncelik kodlamaz.

Bileşen; yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde yerleşimi yeniden hesaplar. Kaydırma (pan) ve yakınlaştırma (zoom) aynı dünya geometrisini dönüştürür. Sığdırma (fit) denetimi düğüm sınırlarının dışındaki etiketleri de içerir; sonraki düzenlemeler kullanıcının görünüm penceresini korur. Görünüm alanı kırpmasının (viewport culling) rolleri sessizce atamaması veya yerleşimlerini değiştirmemesi için kabul edilen tüm kenarlar bağlı (mounted) kalır. `visibleBudget` yine de kabul edilen insidans izdüşümünü sınırlar. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgi seçin; aranabilir dizin klavye alternatifi olarak kalır. Odağı koruyarak iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içindeki `useKnowledgeNavigation` kancasını kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, uyumsuz bir ikinci belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sunar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sağlar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri otomatik olarak daha hızlı değildir. Seçilen yol; Prism'in konak uygulama tarafından sahiplenilen MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında tutar. İşlem abonelikleri ve izole React işlemesi konusunda Tiptap'ın [performans rehberi](https://tiptap.dev/docs/guides/performance) esas alınmıştır.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. Kararlı düğüm bileşenleri, önbelleğe alınmış (memoized) projeksiyonlar ve sınırlı görünümler için onun [performans rehberi](https://reactflow.dev/learn/advanced-use/performance) esas alınmıştır. Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri, gerçek ölçek ölçüldükten sonra toplu genel görünümler için konak düzeyinde olası seçenekler olmaya devam etmektedir. Mevcut bileşen sınırsız milyon düğümlü bir tuval veya anlamsal bir çıkarım motoru değildir. Her iki bileşen de uygulama tarafından sahiplenilen etiketleri, verileri, politikaları ve uzantı kayıt defterlerini destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık Tiptap/ProseMirror çekirdeği üzerine bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık konak protokolleri gerektirir ve blok kontrolleri tarafından ima edilmez. Tarayıcı kabul paketi gerçek sürüklemeyi, klavye hareketini, dar koyu düzenleri, erişilebilirliği ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği, beforeinput ile animasyon karesi arasındaki zamanlamaları kaydeder; bunlar yerel tanılama ölçümleridir, saha INP değeri veya en hızlı düzenleyici iddiası değildir.

### Dışa aktarılan ek bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri kümesi; rota kapsamlı tutmak için alt yolu üzerinden içe aktarın) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Seçici arama kataloğu olmadan tek emoji glif işleyicisi |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama gramerleri olmadan temizlenmiş Markdown + HTML işleyicisi (tembel yüklenen KaTeX için `math` destekler) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | En-boy oranlı görseller ve erişilebilir avatar/afiş eylem düğmeleri (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan izole dosya yükleme form alanları |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` için `sm` altında yeniden kullanılabilir mobil alt sayfa stilleri |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Simgeleri/silme kontrollerini küçültmeden boşluksuz uzun etiketleri sarmak için isteğe bağlı çip stil yardımcısı |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` metin akış şeması izin listesiyle tek başına Mermaid diyagram bloğu |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre kontrolleri etrafında öncelik sıralı, çakışmayan harita etiketi yerleşimi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur yapılandırılmış TipTap görünümü |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Belirgin SVG şekillerine sahip, erişilebilir paylaşılan aralıklı sayısal karşılaştırma tablosu |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak korumalı, erişilebilir opak imleçli sayfalandırma çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Sunucudan bağımsız kesin ondalık ve coin miktarı biçimlendirme yardımcıları (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React veya MUI olmadan sunucudan bağımsız güncelleme izleyici fabrikası |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve üzerine gelmeyi algılayan kaydırma oklarıyla CSS scroll-snap özellikli yatay öğe rayı |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` araç ipucuyla `later` → `soon` → `urgent` → `overdue` arasında geçiş yapan yerel ayar duyarlı geri sayım durum çipi |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Düzeni koruyan yükleme durumuyla daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Kontrollü/kontrolsüz akordeon durum yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Programatik sınır tetikleyici ve yığın çerçevesi ayrıştırma yardımcıları |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown spoiler eklentisi ve HTML↔Markdown dönüştürme yardımcıları |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Özelleştirilebilir TipTap araç çubuğu temel öğeleri ve uzantıları |

## İsteğe bağlı bileşen içe aktarmaları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları üzerinden içe aktarır. Her giriş yayımlanan derlemede hem JavaScript hem de tür bildirimlerine sahiptir; böylece uygulamalar harita veya zengin metin düzenleyicilerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ayrıca `content-renderer`, `knowledge-graph`, `map`, `research` ve `research-editor` için özel `*/styles.css` stil sayfası alt yolları).

`PrismProvider` ve çekirdek hook'ları için `@omnitron-dev/prism/core` (veya `stylis-plugin-rtl` olmayan sabit LTR uygulamalar için `@omnitron-dev/prism/core/ltr`), hafif MUI v9 temel öğeleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, düzen bileşimi için `@omnitron-dev/prism/layouts`, store'lar için `@omnitron-dev/prism/state`, RPC ve kimlik doğrulama korumaları için `@omnitron-dev/prism/netron` ve istemci arayüzü bağımlılıklarından kaçınırken sunucudan bağımsız `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` kullanın. Kök varil dosyası uyumlu kalmaya devam eder, ancak isteğe bağlı içe aktarmalar tüketiciye bağımlılık grafiği üzerinde daha sıkı kontrol sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulan tam sayfa birleşimleri
- [Düzenler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema odaklı formlar
- [Hook kataloğu](./hooks-catalog.md) — tüm 55 React hook'u
- [Tema](./theme.md) — renkler, tipografi, koyu mod
