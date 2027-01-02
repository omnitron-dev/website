---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism'deki widget'lar için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "5b82015ce77cad4e"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Source code** bölümünü açın.
Bu başvuru kılavuzu JavaScript devre dışıyken de kullanılabilir durumdadır.

| Görev | Şuraya git |
| --- | --- |
| Bir hatayı açıklayın veya ilerleme durumunu gösterin | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden sayfa yenileme seçeneği sunun | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunun | [Veri görüntüleme](#data-display) |
| Ekranlar arasında geçiş yapın | [Gezinme](#navigation) |
| Girdi toplayın | [Formlar](#input--form) |
| Bir sayfayı düzenleyin | [Düzen yardımcı bileşenleri](#layout--utility) veya [sayfa düzenleri](./layouts.md) |
| Bir belge çalışma alanı oluşturun | [Belge düzeni](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [blokları](./blocks.md) kullanın.
Bir bileşeni entegre etmeden önce [içe aktarmaları](#per-component-subpaths) ve
[klavye davranışını](#accessibility--across-the-catalog) kontrol edin.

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
| ---- | --- | ---------- | ------ |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Simge ve rengi belirler |
| `title` | `ReactNode` | — | Kalın başlangıç satırı |
| `onClose` | `() => void` | — | Kapatma geri çağrısı (kapatma düğmesini yalnızca `closable={true}` olduğunda oluşturur) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilir) | Geçersiz kılma (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini göster (`onClose` işlevinin bir düğme oluşturması için gereklidir) |

**`<FormAlert>`**, **satır içi** form hataları için standart yüzeydir —
toast/snackbar bileşenleri geçici arka plan olayları için ayrılmıştır.
Varsayılan olarak `severity="error"` kullanır; mesajı **children** olarak
iletebilirsiniz (`error` prop'u yoktur). `autoScroll` etkinleştirildiğinde
`prefers-reduced-motion: reduce` tercihine saygı duyar (`'smooth'` yerine
`behavior: 'instant'` kullanır). `react-hook-form` ile birlikte kullanımı:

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

Yeni bir derleme (build) geldiğinde düzenleyiciyi bağlı (mounted) tutun. Uygulama başına
bir izleyici (monitor) oluşturun ve bildirimini yönlendiricinin (router) üstünde oluşturun.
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

Yukarıdaki okuyucu yalnızca derleme kimliklerini karşılaştırır. Bakım için, bekletmeyi (hold)
açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç noktası kullanın. Engelleyici bir
yanıtı etkinleştirmeden önce her durumu nasıl görüntüleyeceğinize karar verin.

| Anlık görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsü de budur. |
| `scheduled` | Engelleyici olmayan bir duyuru | İsteğe bağlı milisaniye cinsinden epoch değeri olan `checkAt`, yeni bir okuma ister. Bu zamana ulaşmak bir bekletme başlatamaz. |
| `holding` | Zorunlu bir `title` içeren modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinden sonra `updates.hold(data)`. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` seçeneğini sunun. |
| `available` / `load-error` | Sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya bir Vite ön yükleme hatası. Tek başına bir kaynak hatası bir güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi bileşeniyle birlikte başlatır ve serbest bırakır.
Varsayılan aralıklar normalde 60 saniye, engellendiğinde ise 5 saniyedir.
Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya çevrimdışı sekmeler yoklamayı
durdurur ve geri dönüldüğünde tekrar kontrol eder. Tek başına başarısız bir okuma bir
bekletmeyi temizleyemez. Formu modalın arkasında bağlı tutun. Escape ve arka plan (backdrop)
tıklamaları modalı kapatamaz. İzleyici hiçbir zaman sekmeyi yeniden yüklemez veya bir
kullanıcı işlemini yeniden denemez.
React veya MUI'yi dahil etmeden erken bir önyükleme (bootstrap) modülünde veya sunucudan
bağımsız kodda izleyiciyi başlatmak için `createUpdateMonitor` işlevini (ve
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`
türlerini) `@omnitron-dev/prism/update-monitor` paketinden içe aktarın — `useUpdateMonitor`
ve `UpdateNotice` bileşenlerini UI giriş noktasında tutarken `@omnitron-dev/prism/components/alert`
ile tamamen aynı fabrikayı dışa aktarır.
[Console'un başarısız bir rotayı nasıl ele aldığına](../../omnitron/console.md#publishing-console-updates) bakın.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` ayrıca Console ve iş birlikçi araştırma
çalışma alanları tarafından kullanılan, klavyeyle erişilebilir bir bildirimler
iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa aktarır. İletişim
kutusunu açmak öğeleri hiçbir zaman otomatik olarak okundu işaretlemez; ana uygulama
yetkilendirilmiş, sayfalanmış `items: NotificationCenterItem[]`, `unreadCount`,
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
barındırıcısı **bağlamaz** — `useSnackbar()` işlevini çağırmadan önce
uygulamanızı `<SnackbarProvider>` (kaynağı `@omnitron-dev/prism/components/snackbar`
veya `@omnitron-dev/prism`) ile sarmalayın:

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
kısayollarını da sunar. `<SnackbarProvider>` üzerinde `defaultDuration`,
`defaultPosition` ve `sx` değerlerini yapılandırın (`maxSnackbars` uyumluluk
amacıyla props türünde tanımlanmıştır ancak çalışma zamanında yok sayılır: aynı
anda en fazla bir snackbar oluşturulur ve her `show()` çağrısı mevcut olanı
değiştirir).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` kontrollü bir bileşendir — `open` / `onClose` / `onConfirm`
prop'larını iletin (`useConfirmDialog` hook'u yoktur):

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

`onConfirm` asenkron olabilir — çözümlenirken bir döndürücü (spinner) göstermek
için `loading` iletin. `<ConfirmDialog>` dahili olarak hem `onConfirm` hem de
`onClose` işlevlerini senkron bir `acting` ref'i ile korur; böylece React devre
dışı durumunu işlemeden önce hızlı çift tıklamalar veya yeniden girişli (re-entrant)
geri çağrılar yok sayılır, `DialogActions` üzerinde basılı tutulan `Enter`
tekrarlarını (`event.repeat`) bastırır ve `open && loading` odaklanmış bir eylem
düğmesini devre dışı bıraktığında — ya da **Confirm** odağa sahipken `disabled`
onayı iptal ettiğinde (odağı **Cancel** üzerindeyse **Cancel**'da bırakarak) —
odağı `useLayoutEffect` içinde `[role="dialog"]` üzerine taşır; böylece odak
hiçbir zaman `document.body` öğesine düşmez (anlık reddetme veya inceleme ortası
izin değişikliklerinde bile `Escape` tuşunu iletişim kutusu içinde tutar). Bir
`<DeleteDialog>` ön ayarı da dışa aktarılır. Masaüstünü, `fullScreen` ve
`scroll="body"` modlarını değiştirmeden `sm` altında bir alt sayfa (bottom sheet —
`90dvh` yüksekliğe kadar, safe-area ve `env(keyboard-inset-height)` duyarlı,
kaydırılabilir içerikli ve sarmalanan eylemli) oluşturmak için `<ConfirmDialog>` veya
`<DeleteDialog>` üzerinde `mobileSheet` (varsayılan `false`) iletin ya da
`@omnitron-dev/prism/components/confirm-dialog` paketinden dışa aktarılan
`mobileDialogSheetSx` yardımcısını özel bir MUI `<Dialog scroll="paper" sx={mobileDialogSheetSx}>`
bileşenine uygulayın.

Kanıtları kaydırırken başlık ve karar düğmelerinin görünür kalması gereken uzun
operasyonel incelemeler için `@omnitron-dev/prism/components/confirm-dialog` ayrıca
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

Bir inceleme güvenli bir şekilde kapatılamadığında `onClose` prop'unu vermeyin;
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

Prism tema entegrasyonuna sahip standart MUI ipucu (tooltip). Tek bir alt öğeyi
sarmalayın (fragment değil).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı yükleme çubuğu — tipik kullanım alanı Suspense yedek (fallback) görünümüdür:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden oluşturmak için `portal` iletin veya ilerleme göstergesini
`slots.progress` / `slotProps.progress` ile geçersiz kılın. `SplashScreen`
(markalı tam ekran) ve `Spinner` (satır içi) bileşenleri de dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veri yüklenirken animasyonlu yer tutucu.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>`, MUI Skeleton bileşenini (`variant`: `text` / `circular` /
`rectangular`) sarmalar. Bileşik yer tutucular için özel `<CardSkeleton>` ve
`<TableSkeleton>` dışa aktarımlarını kullanın.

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

`illustration` ve `icon` her ikisi de bir `ReactNode` alır (yerleşik adlandırılmış
illüstrasyonlar yoktur). `icon` dairesel renkli bir sarmalayıcı içinde oluşturulur;
`illustration` olduğu gibi oluşturulur. `SearchEmptyContent` ve `LoadingEmptyContent`
önceden tanımlanmış varyantlardır.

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

Senkron oluşturma (render) hatalarını yakalar. Asenkron / olay işleyici (event-handler)
hatalarını yakalamaz — bunlar genel window hata işleyicilerinden geçer. Yerleşik
hata ekranını (geliştirme modu yığın ayrıntılarıyla birlikte) kullanmak için
`fallback` prop'unu vermeyin.

Outlet etrafına bir rota sınırı (route boundary) yerleştirin ve kalıcı düzenleyicileri
bunun dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa, sınır yedek
görünümü bir kez gösterir. Anahtarlardaki sonraki bir değişiklik, halihazırda görünür
olan bir yedek görünümü sıfırlar. Bu, aynı güncelleme sırasında başarısız rotanın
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

Doğrusal ve dairesel varyantlar; belirli (determinate) ve belirsiz (indeterminate)
modlar. (Tek bir `<Progress>` dışa aktarımı yoktur — ilgili bileşeni seçin.)

`CountdownRing` bir süre boyunca değil, bir **son tarihe** (`Date` veya ISO
dizesi) doğru geri sayar: bir yeniden bağlama (remount) ve arka plana alınan bir
sekme durumunu atlatır; bir süre zamanlayıcısı her iki durumda da hatalı sonuç verir.
`totalMs` yalnızca dolu kesir için paydadır — belirtmezseniz halka dolu başlar.
`warningThresholdMs` değerinin altında `warningColor` rengine, son tarihin
geçmesiyle birlikte `expiredColor` rengine geçer.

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

`StatCard`, (her ikisi de zorunlu olan) `label` ve `value` ile birlikte `change` (yön göstergesiyle birlikte işlenen bir yüzde değeri), `icon`, `color`, `subtitle` ve `loading` prop'larını alır. `Omit<CardProps, 'children'>` arayüzünü genişlettiği için `title` geçerli bir prop'tur — `Card` bileşeninden miras alınır — ancak istatistiği değil *kart başlığını* temsil eder. Kendisine `title` ve `total` verilen bir kart, altında boş bir istatistik bulunan bir başlık render eder; bu yüzden yanlış prop çifti ilk bakışta bozuk görünmez. Dar kapsayıcılarda `StatCard` satır içi bir container query (`containerType: 'inline-size'`, `icon` sağlandığında `containIntrinsicInlineSize: '12rem'`) kullanır: metin sütunu düzgünce alt satıra sarılır (`minWidth: 0`, `overflowWrap: 'anywhere'`), yükleme iskeletleri `maxWidth: '100%'` ile sınırlandırılır ve dekoratif `icon` sarmalayıcısı (`aria-hidden="true"`) `10rem` genişliğin altında otomatik olarak gizlenir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | --- | ---------- | ------ |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart üst bilgi başlığı |
| `subheader` | `ReactNode` | — | Kart üst bilgi alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst bilgi yuvası |
| `actions` | `ReactNode` | — | Alt bilgi eylemler satırı |
| `disablePadding` | `boolean` | `false` | İçerik dolgusunu kaldırır |

`Card`, MUI'nin `Card` bileşenini genişletir; dolayısıyla MUI prop'ları (`onClick`, `elevation`, `sx`, …) doğrudan iletilir. `CardSection` ve `StatCard` da dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde düzenlenir — `<Card>` bileşeninin kendisi yerleşimi yönetmez.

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
| `name` | `string` | — | Baş harfler ve `alt` metni için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (örn. sayaç) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Yedek görünüm **deterministiktir** — aynı ad her zaman aynı renk ve baş harf kombinasyonunu üretir; böylece kullanıcılar fotoğrafları olmasa bile görsel olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"` kullanın). Sayı bindirmesi için (`count` / `max` prop'larına sahip) `<CountBadge>` yardımcısı daha ergonomiktir; `<StatusDot>` ise tek başına bir durum noktası render eder:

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

Alt seviye tablo bileşenidir. Çoğu uygulama tablosu için filtreleme, sıralama, sayfalama ve satır eylemleri ekleyen [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya (`components/admin-filters` altından yeniden dışa aktarılan) `<AdminDataTable>` bileşenini tercih edin.

`<Table>` yapılandırma odaklıdır — `columns` ve `data` prop'larını geçirin (MUI tarzı `<TableRow>` / `<TableCell>` bileşimi değildir):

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

Prism 0.4.13 sürümünden itibaren her kaydı tanımlayan sütunda `rowHeader: true` ayarlayın. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece ekran okuyucu başka bir sütundaki ölçümü okurken kaydı da tanımlayabilir. Bileşen ayrıca `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — geçerli sayfadaki her grup için etiketli bir `<tbody>` render eder; seçilemeyen `data-group-header` satırları `TableViewport` ok tuşu gezinmesi tarafından atlanır, sayfalama sayımlarının dışında tutulur ve satır geri çağrılarında özgün sayfa indekslerini korur) ve `loading` prop'larını da destekler (bkz. `TableProps`). Hem `Table` hem de `AdminDataTable`, yerelleştirilebilir bir `scrollLabel` özelliğine sahip, sınırlandırılmış ve klavyeyle odaklanabilir bir `TableViewport` kullanır. Sayfalama, kaydırma bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar (`onRowsPerPageChange` belirtilmediğinde sayfa başına satır seçicisini gizler, etkin sayfa boyutunu tekilleştirir ve yeniden açıldığında sayfalama menüsünün gezici odağını sıfırlar); `maxHeight` satırları sınırlar. Yapışkan üst bilgi hücreleri opak bir tema yüzeyi kullanır. `onRowClick` tanımlı satırlar, satırın kendisi odaktayken tekrarlanmayan `Enter` ve `Space` tuşlarını kabul eder (basılı tutulan tuşun `event.repeat` olaylarını yoksayar); iç içe etkileşimli denetimlerden (`[role="combobox"]` ve `[role="option"]` dahil) gelen klavye olayları özgün davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu kullanın. `AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için `ColumnDef.minWidth` kabul eder. Bileşenlerden oluşturulmuş bir MUI tablosu için aynı görünüm alanını doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. Bu bileşen yalnızca kaydırma bölgesini sağlar; satır verilerini, sıralamayı veya ikinci bir sayfalama uygulamasını sunmaz.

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

`ComparisonScale`, satır başlıkları, dekoratif bir SVG nokta grafiği izi (`aria-hidden="true"`) ve `<bdi>` değerleri içeren yerel bir `<table>` render eder. Her satır dört farklı işaretçi şeklinden birini (`'circle' | 'square' | 'diamond' | 'triangle'`) kullanır; `0` değerleri aralığın başlangıcında gösterilir, `null` değerleri işaretçisiz olarak `missingLabel` (varsayılan `'—'`) render eder; geçersiz sınırlar, yinelenen kimlikler, desteklenmeyen şekiller veya aralık dışı değerler ise `RangeError` fırlatır.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` ve `@omnitron-dev/prism` altından da yeniden dışa aktarılır), sorgu veya yetkilendirme değişiklikleri arasında bayat satırların ve erken hesaplanmış toplamların asla sızmaması için açık okuma durumu ayrımına sahip, `TableViewport` üzerine kurulmuş, sunucu taraflı sayfalanabilen, sıralanabilen ve seçilebilen bir yönetim tablosu sunar.

| Durum | Prop'lar | Render edilen davranış |
| --- | --- | --- |
| İlk okuma veya kapsam değişikliği | `loading={true}` (`refreshing` değerine göre önceliklidir) | Tabloda `aria-busy="true"` ayarlar, meşgul tablonun dışında `role="status"` etiketini (`loadingLabel`, varsayılan `'Loading data…'`) render eder, `aria-hidden` iskelet satırlarını gösterir ve önceki satırları, `loadError`, `renderExpanded`, `bulkActions` ve `TablePagination` bileşenlerini gizler (erken `0–0 of 0` toplamlarını bastırır). |
| Aynı yetkili sayfanın yenilenmesi | Onaylanmış `data` ile `refreshing={true}` (`loading={false}`) | `aria-busy="true"` ayarlar, tablonun dışında `refreshingLabel` (varsayılan `'Refreshing data…'`, dar görünüm alanlarında düzgünce alt satıra sarılır) duyurur, mevcut satırları ve aralığı salt okunur olarak görünür tutar, sıralamayı, seçimi, `TableViewport` klavye gezinmesini ve sayfalamayı devre dışı bırakır (`<TablePagination key={busy ? 'pending' : 'ready'}>` aracılığıyla açık olan portallı sayfa başına satır menüsünü anında kapatır), `bulkActions` ve kısmi `loadError` öğelerini gizler, `<tbody>` üzerinde `inert` ayarlar, genişletilmiş ayrıntı satırlarını düz kardeş `<TableRow key="detail:...">` öğeleri olarak render eder (böylece satırları genişletmek, daraltmak veya sıralamak birincil satırı yeniden bağlamadan odaktaki denetimleri ve kaydedilmemiş düzenlemeleri korur), anahtarlı bir satırdan, genişletilmiş anahtarlı ayrıntı satırından (`rowKey` veya `row.id != null` / `data-keyed`, etkileşimli satırları `tabIndex={-1}` olarak tutar), devre dışı bırakılmış üst bilgi denetiminden (`<StyledTableHead>`) veya kaybolan bir toplu eylemden klavye odağını `TableViewport` (`[role="region"]`) üzerine park eder — toplu eylemlerden açılan portallı iletişim kutularına odak geri yüklemeyi açık bırakırken — ve temiz bir yenilemeden sonra odağı tam olarak o DOM düğümüne geri yükler (sayfalama/sıralama değişikliklerinde, kullanıcı etkileşiminde veya eksik satır durumunda geri yüklemeyi iptal eder) ve hücreler veya genişletilmiş satırlar içindeki **React portallarından** gelen işaretçi, tıklama, değişiklik, gönderim ve klavye etkinleştirmesini engeller (odak hareketi ve kapatma için `Tab` ve `Escape` tuşlarını etkin bırakır). |
| Kullanılabilir satır olmadan yenileme | `data={[]}` ile `refreshing={true}` | Yalnızca `refreshingLabel` durumunu ve `aria-hidden` iskeletlerini render eder; `emptyMessage`, `loadError`, sayfalama ve `Previous page` düğmesini gizler. |
| Onaylanmış boş sorgu | `data={[]}`, `total={0}`, `!loading && !refreshing`, `loadError` yok | Sayfalama aralığı ve etkileşimli olmayan düz sıralama üst bilgileri olmadan `<EmptyIcon />` ve `emptyMessage` (`role="status"`) render eder. |
| Boş sonraki sayfa | `data={[]}`, `total > 0`, `!loading && !refreshing`, `loadError` yok | `paginationLabels.emptyPage` (varsayılan `'No rows on this page'`) duyurur ve yanıltıcı bir aralık göstermeden `page > 0` olduğunda odaklanabilir bir `Previous page` düğmesi (`paginationLabels.previousPage`) render eder. |
| Okuma başarısız oldu | Boş olmayan `loadError`, `!loading && !refreshing` | `data={[]}` ile: `loadErrorLabels.empty` (`'Could not load this data'`) + hata ayrıntısını görüntüler, `emptyMessage` ve sayfalamayı bastırır ve `page > 0` olduğunda `Previous page` düğmesini etkin tutar. `data.length > 0` ile: mevcut satırların üzerinde bir uyarı bandı (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) render eder. |

`AdminDataTable`, önceki sayfalara ait dahili bir önbellek tutmaz. Yükleme, yenileme, boş ve hata durumları boyunca kalıcı `TableViewport` kaydırma bölgesine (sayfalama hariç) başvurmak için `viewportRef` (`Ref<HTMLDivElement>`) geçirin — örneğin, bir ayrıntı çekmecesi açıkken açıcı satır tablodan ayrıldığında bir katman `fallbackFocusRef` değeri olarak kullanabilirsiniz. Yatay olarak kaydırılabilir bir `TableViewport` içinde, kutusu veya odak halkası yatay kenarların herhangi birinde kırpılan `:focus-visible` denetimleri (`button`, `a[href]`, `[role="button"]`), sayfayı kaydırmadan veya odağı tekrar taşımadan yatay olarak görünüm alanına kaydırılır (`behavior: 'instant'`, hem LTR hem de RTL yönlerinde; programatik yenileme odak geri yüklemesi sırasında atlanır). Toplu eylem araç çubuğu, seçili sayacında `marginInlineEnd: 'auto'` ve toplu eylem çubuğu ile sayfalama denetimlerinde `scrollMarginBlock: '6px'` ile flex sarma kullanır; böylece toplu eylemler `320px` genişlikte ve %200 metin boyutunda odak halkalarını kırpmadan LTR ve RTL düzenlerinde düzgünce alt satıra sarılır ve seçimi temizlemek, tüm satırları silmek veya yenilemek, odak başka bir yere taşınmadığı sürece kaldırılan bir toplu eylem düğmesinden odağı `TableViewport` bileşenine geri döndürür. Sayfalama denetimi, `onPageSizeChange` belirtilmediğinde sayfa boyutu seçicisini gizler, etkin `pageSize` değerini tekilleştirir, yeniden açıldığında menü odağını sıfırlar, bir okuma işlemi araya girerse açık sayfa boyutu menülerini kapatır, `busy`/`loading` durumundayken klavyeyle başlatılan sayfalama odağını `TableViewport` üzerine park eder ve istenen sayfa ulaştığında odağı eşleşen sayfalama düğmesine (veya sonraki bir sayfa boşaldığında boş sayfadaki **Previous page** düğmesine) geri yükler. `refreshing` seçeneğini **yalnızca** kimliği doğrulanmış kullanıcı, izinler, çalışma alanı, filtreler, sıralama ve sayfa değişmediğinde kullanın. Bunlardan herhangi biri değiştiğinde önceki `data`, `total`, `selectedKeys`, açık satır menülerini ve `loadError` değerlerini temizleyin, `loading={true}` ayarlayın ve geçersiz kılınmış isteklerden gelen geç yanıtları yoksayın.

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
(renkler, ızgara çizgileri, ipuçları, yazı tipleri) birleştirir. Tema tutarlılığını
korumak için ham ApexCharts seçeneklerini geçirmek yerine her zaman bu kanca
üzerinden ilerleyin.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana
bileşen varilinden (barrel) ayrı tutar. Çizim kütüphanesi tembel (lazy) olarak yüklenir. Sayısal yükseklikler,
yükleme sırasında grafiğin alanını rezerve eder; sarmalayıcı flex/grid çalışma alanları içinde küçülebilir.
İpuçları (tooltip) ve göstergeler (legend), özel CSS değişkeni ön ekleri de dahil olmak üzere
etkin temayı devralır. `prefers-reduced-motion`, çağıran taraf etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman
etiketleri kullanın. `ChartSeries`; `Array<number | null>`, `number[][]`,
`Array<{ x: string | number; y: number | null }>` ve
`Array<{ x: string | number; y: [number, number] | null }>` (`rangeBar` ve
`rangeArea` aralıkları için; üst düzey `number[]` ise pasta/halka grafikler için sayısal
kalır) türlerini kabul eder. Eksik örnekler için `null` (`y: null`) kullanın; sıfır koymayın veya uzun
boşlukları birbirine bağlamayın. Tam değerlerin önemli olduğu durumlarda erişilebilir bir ad (`role="img"`, `aria-label`) ve tablo biçiminde bir
alternatif sağlayın. Seçim denetimleri, görselin dışında yer alan sıradan,
klavye ile çalıştırılabilen düğmeler olmalıdır. `ChartLegends` uzun etiketleri alt satıra kaydırır.

Desteklenen `type` değerleri: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (`column` türü yoktur — `bar` kullanın.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="tr" />

Slaytlar (`slides` dizisi prop'u olarak değil) **children** olarak geçirilir:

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
`getLightboxProps()` çıktısını `<Lightbox>` üzerine yayın (bileşen bir `slides`
dizisi alır). `controller` prop'u yoktur:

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

Klavye ile gezinme (ok tuşları, Esc), yakınlaştırma denetimleri, küçük resimler,
sayaç, isteğe bağlı indirme/paylaşma düğmeleri sunar.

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

Şunları ekler: `ratio` üzerinden en-boy oranı kapsayıcısı (düzen kayması olmadan),
hata durumunda yedek görünüm (`fallbackSrc` URL'si veya bir `fallback` ReactNode),
`overlay` (`ReactNode | ((loaded: boolean) => ReactNode)`; `fallback` gösterilirken veya
`src`/`srcSet` boşken bile işlenir),
varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılır) ve
isteğe bağlı yükleme yer tutucusu (`placeholder`). (`aspectRatio` değil, prop adı
`ratio` şeklindedir.) Kaynak güncellemeleri (`src`, `srcSet`, `sizes`, `crossOrigin`,
`referrerPolicy`), alttaki `<img>` öğesini eşzamanlı olarak yeniden bağlayan dahili bir render neslini ilerletir
ve yerini başka isteklere bırakmış eski `onLoad`/`onError` geri çağrılarını yoksayarak hızlı `A → B → A`
geçişlerinde eski piksel parlamalarını önler.

Etkileşimli avatar veya afiş yükleme/değiştirme yüzeyleri için
`@omnitron-dev/prism/components/image` yolundan (`Image` ve `ImageWithDefault` ile birlikte) `<ImageAction>` bileşenini
içe aktarın:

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

`ImageAction`, `<Image>` bileşenini ortalanmış bir `CameraIcon` içeren tek bir erişilebilir `ButtonBase` içine sarar
(`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`,
`aria-controls`/`aria-describedby`/`aria-haspopup`); kaldırma eylemlerini içine etkileşimli öğeler
yerleştirmek yerine kardeş bir düğme olarak tutun.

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

Her etiket `{ id, name, slug, postCount, … }` biçimindedir; etiket bulutu,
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
| ---- | --- | ---------- | ------ |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Bağlantı izi |
| `heading` | `string` | — | Bağlantı izinin üzerindeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir bırak |
| `backHref` | `string` | — | Başlıktan önce geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem yuvası |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

İçerik haritası bağlantılarını istemci tarafında tutmak için `linkComponent` (ör. react-router'ın `Link` bileşeni) geçirin. Üst öğelere gerçek hedefler verin ve geçerli sayfayı `href` olmadan bırakın. Geçerli sayfa `aria-current="page"` ile duyurulur. Geri, bağlantı izi ve daraltılmış taşma bağlantıları en az `24 × 24` px etkileşimli hedef boyutu zorunlu kılar. Bu site, hidrasyondan önce etkin temada her iki seviyenin de okunabilir kalmasını sağlayan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile eşleşir:

`<Menu>` yapılandırma odaklıdır — `items` (bir `MenuItemDef[]`) geçirin ve
açık/çapa durumunu `useMenu` kancası ile yönetin. `<MenuItem>` / `<MenuDivider>` alt
bileşenleri yoktur:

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

Öğe biçimi: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Sağ tık menüleri için bir `<ContextMenu>` çeşidi de dışa aktarılır.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="tr" />

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü.
Yapılandırma odaklıdır — bir `data` dizisi geçirin (`<MegaMenuColumn>` alt bileşeni
yoktur). `MegaMenu` (otomatik) veya açıkça
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`
çeşitlerini kullanın:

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
`to` + `linkComponent` üzerinden gezinir; `icon` bir `ReactNode` türüdür.
`<NavCardGrid>`, sabit bir `columns` sayısı yerine `minTileWidth` değerine göre
otomatik olarak satıra sığdırır:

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

Kenar çubuğu gezinme oluşturucusu. `<DashboardLayout>` bunu dahili olarak kullanır;
bağımsız olarak da kullanabilirsiniz:

Her biri isteğe bağlı bir `subheader` ve bir `items` dizisi içeren bölümlerden oluşan
bir `data` prop'u ile yönlendirilir (etkin durum yönlendiriciden otomatik olarak
türetilir):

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

React simge öğelerini doğrudan geçirin veya dize simge anahtarlarını
`render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` eşlemesiyle birlikte geçirin
(`render.navIcon` olmadan dize anahtarları düz metin olarak işlenir).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini`
açık yerleşim çeşitleridir.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında gösterilir.
Yönlendiriciden geçerli `pathname` (ve isteğe bağlı olarak `search`) değerini verin;
bunlar değiştiğinde tamamlanır:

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

Varsayılan olarak yataydır; yan adım gösterici için `orientation="vertical"` geçirin.
`StepperActions` + `useStepper` sonraki/geri/sıfırlama bağlantılarını kapsar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. Ya `{ value, label, content }` öğelerinden oluşan bir `tabs`
dizisi geçirin ya da `<TabPanel>` alt bileşenlerini birleştirin — `<Tabs>` her panelin
`value` / `label` değerinden sekme şeridini oluşturur ve etkin olanı işler. `onChange`
yeni değeri doğrudan alır.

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

Bileşen dışında ihtiyacınız olduğunda `useTabs` kancası etkin değer durumunu
sizin için yönetir. Prism'in `MuiTab` tema geçersiz kılmaları, odak halkalarının tıklama hedeflerini
değiştirmeden kaydırılabilir sekme şeritlerinin (`.MuiTabs-scroller`) her iki kenarında da
kesilmeden kalması için `:focus-visible` / `.Mui-focusVisible` üzerinde içe doğru bir klavye odak ana hat çizgisi (`outlineOffset: -4`) uygular.

Kontrolsüz sekmeler etkin olan bir öğeyi seçer. Her öğe devre dışıysa, etkin bir
panel olmaz. `value` değeri eksik veya devre dışı olan kontrollü sekmeler de tüm
satır içi panelleri etkin olmayan durumda bırakır. Salt okunur bir önizleme veya hidrasyon bekleyen bir görünüm için,
ilk içeriği devre dışı bırakılmış sekme şeridinin dışında (veya harici bir `panelId` aracılığıyla) işlerken
seçimi kontrollü `value` ve `onChange` durumunda tutun; sekmeleri etkinleştirmek o seçimi aktif hale getirir.
`content` atlandığında bir sekmeyi harici bir panele bağlamak için `TabItem` üzerinde `panelId` geçirin ve
sekme şeridinin esnek yuvasını (`action` hariç) `ResizeObserver` ile ölçüp eşiğin altında `NativeSelect` bileşenine geçmek için `compactBelow` (`Breakpoint | number`) ayarlayın — bu, mod değişiminde odağı temiz bir şekilde aktarır, `onChange` tetiklemeden seçimi korur ve panel rollerini `role="region"` olarak değiştirir (kapatılabilir sekmeler tüm genişliklerde sekme olarak kalır).

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve `onClose(value)` sağlayın.
Kapatma simgesi o sekmenin parçasıdır ve sekme odaktayken **Delete** tuşu kapatma isteğinde bulunur.
Kapatmaya tıklamak etkin olmayan bir sekmeyi seçmez. `closeDisabled`, seçimi kullanılabilir tutarken kapatmayı askıya alır;
`closeLabel` yerelleştirilmiş bir erişilebilir ad sağlar. Aynı seçenekler `TabPanel` alt bileşenlerinde de çalışır.
Kapatma bir istektir: onaylama ve kaldırma işleminin yanı sıra kontrollü moddaki seçim de çağırana aittir.
Kaldırma işleminden sonra odak bir sonraki kullanılabilir sekmeye veya son sekme kapatıldığında bir önceki sekmeye taşınır — yalnızca odak kapanan sekmede veya `document.body` üzerinde kaldıysa.
Odağı başka bir yere taşımak (veya ertelenmiş bir kapatmayı iptal etmek) bekleyen sekme odak geri yüklemesini iptal eder, böylece daha sonraki bir kaldırma asla odağı çalmaz.
Tüm sekmeler kaldırıldığında, çağıran taraf oluşturma denetimine veya başka bir mantıksal sonraki eyleme odaklanmalıdır. Varsayılan sekmeler kapatılamaz olarak kalır.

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
`<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinmenizi yönlendirmek için
`useScrollSpy()` kancasından (`activeId`) görünüm alanındaki bölümü okuyun.
Hepsi bir arada bir `<ScrollSpy items={…}>` gezinme bileşeni yoktur:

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

`activeId` aracılığıyla hangi bölümün görünüm alanında olduğunu izler. Belge
sayfaları tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi tekrar en üste kaydırır —
yönlendiriciden geçerli `pathname` değerini geçirin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinmede kaydırma konumunu sıfırlar — kayan bir
"başa dön" düğmesi değildir. Bunun için `useBackToTop` kancasına bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirmesi. Hassas bir işaretçide (fare gibi), kaydırma tutamacı
boştayken saydamdır ve kapsayıcı üzerine gelindiğinde veya içeride klavye odağı olduğunda görünür.
Görünürlük, kaydırma alanının (scrollport) boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler (forced-colors)
modu yerel denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true` değerindedir; kalıcı bir tutamaç için `autoHide={false}` ayarlayın.
`hideScrollbar`, kaydırmayı korurken çubuğu açıkça gizlemeye devam eder.
Paylaşılan CSS taban çizgisi, iç içe taşma bölgelerine de aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre girdilerden oluşan bir **ad alanıdır** (namespace) —
tek bir çok biçimli `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` vb. bileşenleri kullanırsınız. Her alan, çevresindeki
react-hook-form `FormProvider`'dan `name` aracılığıyla veri okur:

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

Her metin alanı MUI'nin `TextField` prop'larını ve ek olarak şunları genişletir:

| Prop | Tür | Notlar |
| ---- | --- | ------ |
| `name` | `string` | react-hook-form alanıyla eşlenir (zorunlu) |
| `rules` | `RegisterOptions` | Alan başına react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` üzerinden devralınır |

Formu [`<SchemaProvider>`](./forms.md) ile sarmaladığınızda Zod
şema mesajları alanlara aktarılır (i18n uyumlu); `rules` ise
alan bazında bunları geçersiz kılar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori çipi (bir HTML formu `<label>` öğesi değildir). Durum
etiketleri için `color` + `variant` kullanın; `StatusLabel` ve
`BooleanLabel` hazır ön ayarlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

Yalıtılmış giriş noktası `@omnitron-dev/prism/components/label` şeklindedir. Varyantlar
`soft` (varsayılan), `filled`, `outlined` ve `inverted`'dır. Renkli yumuşak (`soft`) etiketler
kontrastı yalnızca kağıt (paper) rengine göre değil, temanın paper yüzeyi üzerine
bindirilmiş yarı saydam dolgularına göre ölçer. Gerektiğinde Prism'in genişletilmiş
ton ölçeğini kullanarak küçük metinler için en az 4.5:1 kontrast sağlayan bir ton seçerler.
Bu, ters çevrilmiş karanlık mod ton rollerine sahip ön ayarları da kapsar. Ters çevrilmiş (`inverted`)
etiketler karşılaştırma için kendi beyaz yüzeylerini kullanır.

Renkler temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun bir tonu
olmayan düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen marka renkleri
anlamsal (semantic) metne geri döner. `sx` sunumu geçersiz kılabilir; yüzey veya metin
rengini değiştirirken ortaya çıkan kontrastı kontrol edin. Rengin yanında yazılı bir
durum bulundurun ve ölçeklenmiş görselleştirmelerin içinde okunabilir metin boyutları kullanın.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="tr" />

Temizleme düğmeli, debounce uygulanmış arama girdisi:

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
belirtilen milisaniye kadar sonra tetiklenir (ham string değerini alır) — böylece her
çağrı noktasında `useDebounce` bağlamanıza gerek kalmaz. Temizleme düğmesi
yerleşiktir. `aria-label` girdiyi yer tutucusundan (placeholder) bağımsız olarak adlandırır;
`clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönetilen bir
iletişim kutusudur — hook'un dönüş değerini prop olarak yayın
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

`variant` değeri `'input'` (varsayılan) veya `'calendar'` olabilir; iletişim kutusunu
yerelleştirmek için `translations` geçin (iletişim kutusu ilk açıldığında isteğe bağlı
olarak yüklenen `@mui/x-date-pickers` paketi için `loading`, `loadError` ve
`retry` dahil — yükleme sırasında Escape ve İptal etkin kalır, Uygula ise
alanlar yüklenip doğrulanana kadar bekler ve bir yükleme hatası Yeniden Dene denetimi içeren
bir `role="alert"` başlığı gösterir). Ayrıca iki alanlı satır içi form olan,
Enter veya Space ile iletişim kutusunu açan ve yükleme sırasında bile harici
`startDate`/`endDate` güncellemelerini senkronize eden `<DateRangeInput>` da dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" girdileri içindir (TTL'ler, zaman aşımları). Değer **saniye cinsinden**
bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
  onValidityChange={setDurationValid}
/>
```

`onChange`, `number | null` (saniye) alır. Özel miktarlar `1..9999` (`/^\d+$/`)
aralığında bir tam sayı gerektirir; boş, sıfır, negatif, ondalıklı, bilimsel gösterimli veya
aralık dışı taslaklar `onChange` tetiklemeden geçersiz kalır — odak kaybı veya
zaman biriminin değiştirilmesi eski bir geçerli değeri canlandırmaz. Geçersiz taslaklar,
`aria-describedby` ile bağlanan görünür bir `role="alert"` mesajı oluşturur, `setCustomValidity`
aracılığıyla yerel kısıtlama geçerliliğini ayarlar (`Enter` ile form gönderimini engeller) ve
üst formların ve iletişim kutularının değer `false` iken onayı devre dışı bırakabilmesi için
`onValidityChange?: (valid: boolean) => void` geri çağrısını eşzamanlı olarak bilgilendirir.
Yansıtılan üst bileşen güncellemeleri, saniye değeri bir ön ayarla eşleşse bile özel modu
düzenlenebilir tutar; harici bir `value` değişikliği ise temsil edilemeyen değerleri
yuvarlamadan taslağı değiştirir (örneğin, `1.5` saat `1.5` olarak görüntülenir ve düzeltilene
veya bir ön ayarla değiştirilene kadar `onValidityChange(false)` bildirir).

Birim seçici, uzun çevrilmiş birim etiketlerinin ve `role="alert"` doğrulama mesajlarının
`320px` genişlikte ve %200 metin boyutunda yatay taşma olmadan düzgünce alt satıra kayması için
duyarlı `min(...)` boyutlandırma ve `whiteSpace: 'normal'` / `overflowWrap: 'anywhere'`
stilleriyle Prism'in odağı sıfırlayan `Select` bileşenini kullanır (böylece `Escape` ile iptal edip
yeniden açtığınızda gezici odak etkin seçeneğe sıfırlanır). Ön ayar grubu
`aria-label={labels?.title ?? 'Duration'}` özniteliğini taşır ve `rem` tabanlı esnek (flex)
satır kaydırma, kontrollerin kırpılmasını önler. Ön ayar başlıklarını (`presets`), özel
birim metinlerini (`hours`, `days`, `weeks`, `months`), alan erişilebilirlik adlarını
(`amount`, `unit`) ve doğrulama mesajını (`invalidAmount`, varsayılan
`'Enter a whole number from 1 to 9999.'`) yerelleştirmek için `labels`
(`DurationPickerLabels`) geçin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklar ve arama içeren ISO 3166 ülke açılır listesi. **Varlık (asset) içermez** —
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

Değer ve değişiklik olayı küçük harfli ISO 3166-1 alpha-2 kodudur (temizlemek için `null`,
küresel bir seçenek için ise isteğe bağlı `worldwideValue` / `worldwideLabel` geçin). Seçici
içinde her ülke adı, alan değerinden ve görünür seçenek metninden **bir kez** duyurulur
(bayrak ve küre sarmalayıcıları `alt=""` ile `aria-hidden="true"` taşır), seçenek etiketleri
`320px` genişlikte ve %200 metin boyutunda düzgünce alt satıra kayar (`overflowWrap: 'anywhere'`)
ve ISO kodu alt yazıları `text.secondary` kontrastını kullanır.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyici ve salt okunur işleyici (renderer).
`toolbar` prop'u yalın bir dizi değil, bir **ön ayar** (`'full' | 'standard' |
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

Değişiklikler düzenleyici işlemi (transaction) üzerinde eşzamanlı olarak iletilir; maliyetli kalıcı kayıtları veya önizlemeleri yetkili taslakta değil, ana uygulamada debounce edin.
Devre dışı bırakılmış araç çubuğu öğeleri `disabled` prop'unu doğrudan `ButtonBase`'e iletir,
böylece kullanılamayan komutlar Tab gezinmesinde atlanır ve etkinleştirilemez;
`useToolbarState`, boş bir geri alma (undo) yığınının yinelemeyi (redo) asla devre dışı
bırakmaması için `canUndo` ve `canRedo` değerlerini bağımsız olarak değerlendirir.

Bir rota sözdizimi vurgulama veya düzenleme gerektirmediğinde daha küçük paketler için:

- Lowlight dil bilgilerini veya dil seçiciyi paketlemeden aynı araç çubuğu ön ayarları ve
  düz düzenlenebilir kod blokları (kod bloğu dil özniteliğini koruyarak) için `Editor`
  bileşenini `@omnitron-dev/prism/components/editor/plain` üzerinden içe aktarın.
- Düzenleyici bağımlılıklarını çekmeden salt okunur görüntüleme için `TipTapRenderer` ve
  `registerTipTapNode` öğelerini `@omnitron-dev/prism/components/tiptap-renderer`
  üzerinden içe aktarın.

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında taşınabilir,
tam metin araması için dizinlenebilir ve ham HTML'den daha güvenlidir.
(İşleyici dışa aktarımı `TipTapRenderer` şeklindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriğini görüntülemek için özel giriş noktasını kullanın. İçerik vurgulanmış kod içeriyorsa stil sayfasını uygulama girişinde bir kez içe aktarın. İşleyici, aldığı içeriğe göre biçimi seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları istemci tarafında
tutmak için yönlendirici duyarlı bir `Link` geçin).

Sözdizimi vurgulama dil bilgileri olmadan Markdown ve sterilize edilmiş HTML işlerken
`MarkdownView` bileşenini (`MarkdownProps` ile birlikte)
`@omnitron-dev/prism/components/markdown-view` üzerinden içe aktarın — `rehypeRaw` →
`rehypeSanitize` → özel `rehypePlugins` ardışık düzenini çalıştırır ve `embeddedMedia="text"` ile
isteğe bağlı `math` özelliğini destekler (`\$5` gibi para birimi değerlerini korurken ve
panoya kopyalamada temiz TeX kopyalarken `$...$`, `$$...$$`, `\(...\)`, `\[...\]` ve
çitli `math`/`latex`/`tex` blokları için `@omnitron-dev/prism/components/research/styles.css`
ile birlikte KaTeX'i tembel yükler) ve `rehype-highlight` eklentisini hariç tutar (`content-renderer`
içindeki `Markdown`, `MarkdownView` bileşenini sözdizimi vurgulama ile sarmalar ve aynı `math` prop'unu paylaşır).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık durumunu `triggerKey`
(varsayılan olarak `'k'` + platform meta tuşu) aracılığıyla kendi yönetir — yalnızca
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
shortcut?, onSelect }` biçimindedir. Başlık + anahtar sözcüklere göre bulanık (fuzzy)
eşleştirme yapar; ok tuşları + Enter ile seçilir; Esc ile kapanır. Kontrollü mod için
`open` / `onOpenChange` geçin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetici tablolarının üzerindeki filtre araç çubuğu — `search`, `select`,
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
bileşenlerini de dışa aktarır (veya tam filtre araç çubuğunu ve simge paketini bir rota
parçasının dışında tutmak için yalnızca `AdminDataTable` bileşenini
`@omnitron-dev/prism/components/admin-filters/admin-data-table` üzerinden ve yalnızca
`StatusChip` bileşenini `@omnitron-dev/prism/components/admin-filters/status-chip` üzerinden
içe aktarın). Satır seçimi onay kutularını ve seçim duyurularını yerelleştirmek için
`AdminDataTable` üzerinde `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`)
geçin. (Bir `<AdminFilters>` dışa aktarımı ve yerleşik "görünüm olarak kaydet" özelliği yoktur.)
Kontroller kullanılabilir genişlik içinde alt satıra kayar. Bir `search` filtresi boş alanı
kullanmak için büyür; seçim ve aralık kontrolleri taşmadan önce küçülür. Araç çubuğu başına
bir adet debounce uygulanmış arama alanı kullanın — bekleyen debounce düzenlemeleri kendi
`searchKey` anahtarlarına bağlıdır, bu nedenle arama alanını değiştirmek, harici `values`
güncellemeleri almak veya sıfırlamayı çağırmak bekleyen eski düzenlemeleri hemen iptal eder,
yansıtılan gönderimler daha yeni tuş vuruşlarına dokunmaz ve tetikleme, ilgisiz filtre
işlemelerinde debounce zamanlayıcısını yeniden başlatmadan en son arama dışı filtre değerlerini
birleştirir.

Tarih aralıkları `<key>From` ve `<key>To` değerlerini; sayısal aralıklar `<key>Min` ve
`<key>Max` değerlerini depolar. Bir tarih aralığını güncellemek her iki ucu tek bir
`onChange` içinde yayar ve diğer filtre değerlerini korur. `date-range` girdilerini ve
takvim açılır pencerelerini yerelleştirmek için `<FilterToolbar>` üzerinde
`dateRangeTranslations` ve `dateRangePickerTranslations` geçin; bir `date-range`
girdisindeki filtre bazlı `placeholder`, paylaşılan tarih aralığı yer tutucusunu geçersiz kılar.
`boolean` geçiş çipleri `aria-pressed` özniteliğini sunar ve `multilineChipSx`
(`minHeight: '2rem'`) aracılığıyla düzgünce alt satıra kayar; `number-range` filtreleri ise
`320px` genişlikte ve %200 metin boyutunda okunaklı kalan otomatik sığdırmalı (auto-fit) bir
`min`/`max` alanları ızgarasıyla (`aria-label="<label> min"` / `"<label> max"`) anlamsal bir
`<fieldset>`/`<legend>` oluşturur. Sayısal sıfır dahil kısmi bir aralık etkin sayılır ve
sıfırlanabilir. `onReset`, ana uygulamanın kendi varsayılanlarını geri yüklemesine olanak tanır.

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

Sol/sağ sabitlemeler için `width`, üst/alt için `height` kullanın (hazır bir `size` prop'u yoktur). `variant` prop'u üzerinden varyantlar:
- `temporary` (varsayılan) — içeriğin üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünür

`PaperProps['aria-label']` veya `PaperProps['aria-labelledby']` sağlanmadığı sürece geçici çekmeceler `aria-labelledby` özniteliğini otomatik olarak görünür `title` başlığına ayarlar. `44×44` boyutundaki başlık kapatma düğmesini yerelleştirmek için `closeLabel` (varsayılan `'Close drawer'`) geçirin; `prefers-reduced-motion: reduce` etkin olduğunda `transitionDuration={0}` otomatik olarak uygulanır. Kapatma sırasındaki odak geri yüklemesini `useOverlayFocusReturn` işlevine devretmek için `returnFocusRef` ve `fallbackFocusRef` (tek bir ref ya da `[viewportRef, searchRef]` gibi sıralı bir ref dizisi) geçirin; bu kanca, ilk görünür hedefi seçmeden önce `visualViewport`, kırpıcı kaydırma ataları ve örtüşen kardeş öğelere karşı görünürlüğü kontrol eder.

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın içerik sarmalayıcısı (tutarlı bölüm `gap` değeri, isteğe bağlı `fill`). Başlık/içerik haritası (breadcrumb) üst bilgisi **oluşturmaz** — üzerine `<Breadcrumbs>` + bir başlık yerleştirin veya bir yerleşim bileşeni kullanın. İçerik haritası için bağımsız `<Breadcrumbs>` bileşenini (yukarıda) kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, geçerli sayfa içindeki başlıklar için ise `DocSectionNav` kullanın. Başka bir sekmede açılabilmesi için her sayfaya kararlı bir ID ve bir `href` verin. Geçerli sayfa ID'sini `activeId` olarak geçirin. Yalnızca konuları gruplayan bir bölüm için `children` sağlayın ve `href` değerini belirtmeyin.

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

#### Etkinleştirme öncesinde geçerli sayfayı geri yükleme {#sidebar-position}

Statik bir Lumen yerleşiminde `DocSidebar`, geçerli sayfa için başlatıcıyı otomatik olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir. Kök öğesini kaydırılabilir bir `nav` veya `aside` **içine** yerleştirin. Sunucuda ve istemcide kararlı bir başlık ve ilk öğe ID'si kullanın.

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

Lumen, belge başına bir başlatıcı toplar. Klavye odağına, kenar çubuğu içindeki parça (fragment) hedeflerine ve okuyucunun manuel kaydırma konumuna saygı duyar. Sunucu kancası, toplayıcı bir oluşturucu olmadan veya devre dışı bırakıldığında boş bir nesne döndürür. Betikler devre dışı bırakıldığında geçerli bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma odaklıdır — bir `items` dizisi geçirin (alt bileşen olarak `<Accordion.Item>` yoktur). Varsayılan olarak tekil açılır; birden fazla panelin aynı anda açık kalmasına izin vermek için `multiple` geçirin:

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
Ayrıca bir `<SimpleAccordion>` kolaylık sarmalayıcısı da dışa aktarılır; SSR ve hidrasyon boyunca dıştaki tüm derin bağlantı `id` değerlerini korurken `AccordionSummary` üzerinde deterministik `useId()` tabanlı `id` ve `aria-controls` atar.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü, animasyonlu gradyan kenarlığa sahip bir `Box` olan `AnimateBorder` bileşenini ve framer-motion özelliklerini tembel yükleyen bir sağlayıcı olan `MotionLazy` bileşenini dışa aktarır (genel amaçlı bir `<Animate type="fade-up">` giriş sarmalayıcısı yoktur):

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

Bir SVG'yi satır içi olarak yerleştirir ve CSS maskesi aracılığıyla bir renk uygular (varsayılan olarak `currentColor` kullanır — herhangi bir CSS rengi geçirebilirsiniz, örn. `sx` üzerinden bir tema belirteci):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopyalar dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayarlar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayarlar çekmecesi (tema modu, yerleşim, renk ön ayarı). Uygulamayı `<SettingsProvider>` ile sarmalayın, `<SettingsDrawer>` bileşenini bir kez bağlayın ve `useSettingsDrawer` kancası üzerinden açın — `open`/`onClose` prop'larına sahip tek bir `<Settings>` bileşeni yoktur:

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

Durum, Prism ayarlar deposu (`@omnitron-dev/prism/state` içindeki `useSettingsStore`) tarafından desteklenir ve `localStorage` üzerinde kalıcı olarak saklanır. Çekmece başlığını (paper `aria-labelledby` özniteliğine bağlıdır), panel kontrollerini ve tema modu adlarını yerelleştirmek için `<SettingsDrawer>` üzerinde `labels` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`) geçirin.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişiklik akışını oluşturur (tek bir `<Changelog>` bileşeni yoktur — `<ChangelogEntry>` alt öğelerinden oluşan bir `<ChangelogTimeline>` oluşturun):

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

## Erişilebilirlik — tüm katalog genelinde {#accessibility--across-the-catalog}

Her etkileşimli bileşen:

- **Odak yönetimi** — modallarda/çekmecelerde `useFocusTrap`, kapanışta `useOverlayFocusReturn` (`@omnitron-dev/prism/core`).
- **Klavye gezinmesi** — menüler, sekmeler, adım göstergeleri (stepper), komut paleti ve lightbox için tam özellikli destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum göstergeleri için `srOnly` stil yardımcısı, `SkipLink` ve `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` ayarına uyar.

Düğmeler / giriş alanları / seçim kutuları, kutudan çıktığı haliyle WCAG 2.1 AA uyumlu olan MUI v9'un erişilebilirlik temelini miras alır.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni temel DOM öğesini standart `ref` prop'u üzerinden dışa açar. React 19 `ref` değerini doğrudan prop'lar üzerinden iletir — katmanlanacak **bir `forwardRef` sarmalayıcısı yoktur** ve tüketici çağrı noktalarının da `React.forwardRef` kullanması gerekmez.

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

Zorunlu (imperative) bir tutamaç dışa açan bileşenler, prop arayüzlerindeki `ref?: Ref<HandleType>` alanı üzerinden tutamaç türünü ekler — tüketici tarafında `useImperativeHandle` seremonisi olmadan birebir aynı çağrı noktası ergonomisi sunulur.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekli bileşenler (`<TextField>`, `<Select>`, `<Autocomplete>`, …) için Prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır. Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` biçimleri geriye dönük uyumluluk için çalışmaya devam eder ancak MUI v9 geliştirme modunda kullanımdan kaldırma uyarısı verir — her tüketiciye dokundukça `slotProps={{ input: { … } }}` vb. biçimine geçirin.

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

Aşağıdaki kontroller için bileşen varil (barrel) dosyasını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için özel giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ayrıca dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` tarafından dışa aktarılır ve burada ayrı bir girdiye sahip değildi. Uydurma örnekler yerine gerçek imzalarıyla listelenmiştir — eksik olan yalnızca var olduklarının belirtilmesiydi.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` üzerinde pencerelenmiş liste. Satırları bağlandıkları anda ölçer; bu nedenle **değişken yükseklikler çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. Önbelleğe alınmış satır ölçümlerinin kaydırmalar ve ilgisiz üst bileşen yeniden oluşturmaları boyunca korunması için `getKey` işlevini kararlı tutun ve yeniden sıralamada yeni bir `items` dizisi geçirin. Üst öğe yükseklikle sınırlandırılmadığında, örn. bir Dialog içinde, `maxHeight` ayarlayın (otomatik yükseklikli görünüm alanlarının görünür kalması için `'strict'` yerine `contain: 'content'` uygular). `onEndReached`, gerçek kaydırma mesafesini `loadMoreThreshold` değerine göre ölçer ve eşiğe her ulaşıldığında bir kez (ve sona eklenen bir kuyruk aralık içinde kaldığında tekrar) tetiklenir |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | styled `div` | İçerik oluşturucunun içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şerit içeren [belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (`@omnitron-dev/prism/components` ve `content-renderer` içinde) söz dizimi vurgulaması ekler; `MarkdownView` **yalnızca** `@omnitron-dev/prism/components/markdown-view` altından dışa aktarılır (`@omnitron-dev/prism/components` üzerinden değil) ve dil bilgisi vurgulaması olmadan temizlenmiş Markdown + HTML oluşturur; her ikisi de tembel yüklenen KaTeX için `math` kabul eder |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçici veri kümesini yüklemeden bir setten tek bir emoji (`@omnitron-dev/prism/components/emoji` bağımsız alt yolu; Twemoji SVG hata durumu her `native` glif için ayrı tutulur) |
| `FlagIcon` | `{ code?, src?, alt?, … }` | `CountrySelect` / `Field.CountrySelect` tarafından kullanılan ülke bayrağı. Bağımsız kullanım için yerelleştirilmiş `alt` ayarlayın (belirtilmemesi büyük harfli `code` değerine geri döner, açık `alt=""` ise `code` varken bile simgeyi dekoratif tutar); `src` yoksa veya yüklenemezse adlandırılmış bir bayrak, `aria-hidden="true" focusable="false"` küre SVG'si ile yedek `<span>` üzerinde `role="img"` ve `aria-label` değerlerini korur ve `src` değiştiğinde hata durumu sıfırlanır |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak başarısız olduğunda bir simgeye geri dönen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içindeki uyarı. Form hataları için [Formlar](./forms.md) içindeki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcısız bildirim çubuğu — üzerinde `<PrismProvider>` bulunmayan bir yüzey için |
| `CustomPopover` | `{ … }` | `usePopover()` kancasının kendisi için tasarlandığı açılır pencere (popover) |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayısı içeren üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Grafik dışında da kullanılabilen gösterge satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik biçimli yükleme iskeleti |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`, gezinme API'sidir ve yukarıda belgelenmiştir. Bunları oluşturan parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir projenin dört ön ayarın kapsamadığı bir gezinme yapısı kurabilmesi için dışa aktarılır. Yalnızca böyle bir durumda bunlara başvurun; erişilebilirlik davranışını ön ayarlar üstlenir.

### Diğer yerlerde {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` kendi sayfalarına sahiptir: [Haritalar](./maps.md). `Field.*` giriş bileşenleri ise [Formlar](./forms.md) içindedir.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tiplenmiş belge → React yolu ekler (ve Mermaid dışı motorları kaynak blokları olarak tutarken Mermaid yüklenmeden önce katı yalnızca metin akış şemalarını kabul etmek için `embeddedMedia?: 'inline' | 'text'` destekleyen bağımsız `ResearchDiagram` bileşenini dışa aktarır). `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapaları, uyarı kutuları (admonitions), sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hatlarını ve tanılamaları döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için `mermaid` kod bloğu ve kayıtlı bir widget için `{"type":"quantity","version":1,"props":{"value":3}}` içeren `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` içeren `:::tabs` yapıları yönerge sözdizimini kullanır. Özel widget'lar, açık sürümlenmiş prop doğrulamasına sahip sıradan, barındırıcı (host) sahipliğindeki React bileşenleridir. Kaynak JavaScript içe aktaramaz, bileşen kaydedemez veya erişim yetkisi veremez. Kayıt defterleri süreç genelindeki duruma değil, her bir belgeye aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini de sunar; mevcut genel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar kaynak tanılamalarıyla birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kendi kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven (trust) devre dışı bırakılmış ve genişletme/boyut sınırlarıyla çalışır. Mermaid kaynağı işleyici yapılandırmasını değiştiremez; işlenen SVG temizlenir (sanitized) ve sayfaya belge kontrollü CSS eklemeden düzen stillerini koruyarak yalıtılmış bir SVG görüntüsü olarak görüntülenir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görüntü sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınır (serialized). Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` içinden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` yardımcılarını yeniden kullanabilir. Açık `{#id}` başlık çapaları, ad alanlı parça bağlantıları ve Docusaurus tarzı açıklama kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, fazladan iki nokta üst üste işaretli iç içe açıklama kutuları, eşleşmeyen düz metin açıcılar, kod/matematik/ham HTML içindeki bozulmamış kod blokları ve tam bir HTML yorumunun veya basit eşleşmiş `<div>` etiketinin hemen ardından gelen açıklama kutuları) kullanan içerikleri işlerken `sourceProfile="docusaurus"` geçin. Güvenilmeyen veya özel mesaj işleme için `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown` ve `@omnitron-dev/prism/components/markdown-view` içindeki `MarkdownView`, normal bağlantıları tıklanabilir tutarken görsel açıklamalarını görüntülemek üzere `embeddedMedia="text"` özelliğini destekler. Kaynak/AST/blok/kenar sınırları kabul edilen girdiyi sınırlar, **yürütme süresini değil**: Mermaid tarayıcının ana iş parçacığında çalışır. Barındırıcı sahipliğindeki widget'lar barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu işleyici sunum sağlar; ispat denetimi veya alana özgü ispat semantiği sağlamaz. Değişmez revizyon kimliği, özet (digest) doğrulaması, yetkilendirme ve yayınlama barındırıcıya aittir. Bilinmeyen veya başarısız bloklar, başarılı doğrulama gibi görünmek yerine kaynaklarını korur.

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

`initialSource` kasıtlı olarak yalnızca başlangıç değeridir, her tuş vuruşunda denetlenen bir dize değildir. Başka bir sürüm yüklerken veya bir çakışmayı açıkça çözümlerken React `key` değerini değiştirin. `onChange` eşzamanlı ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi gecikmeli (debounced) bir güncellemeyi beklemez. Dahili ProseMirror JSON'unu değil, döndürülen Markdown'ı kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri, çakışmalar ve iş birliği barındırıcıya aittir.

| Prop | Amaç |
| ---- | ---- |
| `initialSource` | Başlangıç Markdown'ı. Değiştirilmemiş bloklar için özgün kaynak korunur. |
| `onChange` | İşlem (transaction) anlık görüntüsü; tüm uygulamanın yeniden işlenmesini önlemek için en son anlık görüntüyü bir ref içinde saklayın. |
| `ref` | `getSnapshot()`, `focus()` ve `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı olmak üzere UTF-16 kod birimi cinsinden kaynak uzunluğu sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık, kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok tarifleri. |
| `blockControls` | Tek bir bağlamsal blok kenar şeridi gösterir (varsayılan `true`). Gizliyken klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Tema uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir bir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı widget'lar ve desteklenmeyen sözdizimi, bilimsel bir önizleme ve bir kaynak iletişim kutusu ile atomik bloklar olarak kaynaklarını korur. Bağlamsal kenar şeridi, üzerine gelinen veya seçilen blokta ekleme seçeneği ve bir blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı, işaretçi kullanmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, bayatlamış kimlikleri reddeder ve taşınan paragraf içindeki imleci korur. Her ayrı blok işlemi, bitişik yazım işlemlerinden ayrılmış bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar şeridi bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri (spans) ve bütçe aşımı işlemleri sessizce düzleştirilmez veya kırpılmaz, reddedilir; bir ProseMirror filtresi belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası yükseltir ve kullanıcının girdisini bozmadan iletişim kutusunu açık tutar.

Dokunulmamış bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen desteklenen bloklar Markdown kaçış karakterleriyle serileştirilir. Bu, her düzenlemeden sonra bire bir bayt koruması iddiası **değildir**: HTML pano aktarımı sıradan Markdown'ı kurallı hale (canonicalize) getirebilir. Formül atomları, opak bilimsel kaynak ve desteklenen biçimlendirme korunur. Başvuru tarzı bağlantılar, hizalanmış tablolar ve bilinmeyen yapılar yıkıcı biçimde yaklaşıklaştırılmak yerine kaynak blokları olarak kalır. Oturum blok kimlikleri kararlı yayın veya atıf kimlikleri değildir; uygulamanın modelinde değişmez sürüm kimliğini ve kaynak konum belirleyicilerini saklayın.

Bilimsel önizlemeler görüntü alanına (viewport) yakınken etkinleştirilir. React her işlem için üst belgeyi yeniden işlemez; değişmeyen blokların serileştirmesi değişmez ProseMirror düğümüne göre önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belgeyle orantılı maliyetlere sahiptir ve React düğüm görünümlerinin bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı ölçün; sabit zamanlı düzenleme veya keyfi belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tiplenmiş bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki, sıralı ve adlandırılmış girdi ve çıktı görünümlerine sahip birinci sınıf bir düğümdür; ilgisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi onaylamaz. İlişkinin atıf, hipotez, türetme veya başka bir ilişkiyi temsil edip etmediğini barındırıcı belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan (dangling) başvuruları reddeder. Varlık ve ilişki kimliklerinin bağımsız ad alanları vardır.

| Prop | Amaç |
| ---- | ---- |
| `data` | Varlıkları ve ilişkileri içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür en fazla varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılamalar. |
| `onSelect` | Seçimi temizleme dahil varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrası görsel koordinatlar; semantik bir grafik mutasyonu değildir. |
| `renderDetails` | Seçili nesne için barındırıcı denetçisi (inspector). |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki tuval alanı cinsinden en az boşluk; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimi cinsinden satır kaydırma öncesi en fazla etiket genişliği; varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita seçimi paylaşır. Genişletme denetimi, seçimi ve düzeni korurken erişilebilir adını görünür grafik başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt iletişim kutuyu kapatır ve klavye odağını genişlet düğmesine geri yükler (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve liste görünümü, uzamsal gezinmeye alternatifler sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü dışarıda bırakılan ilişkileri açıkça bildirir. Büyük bir grafik, kullanıcının içinden bir komşuluk seçtiği bir dizinle başlar; o görünümde eksik olan bir kenar, eksik bir ilişki olduğu anlamına gelmez. Yalnızca yetkili verileri geçin: bu sunum bütçesi bir erişim denetimi, depolama sınırı veya sunucu tarafı sayfalama yerine geçen bir mekanizma değildir. Varsayılan ızgara nedensel bir sıralama değil, deterministik bir başlangıç düzenidir. Koordinat sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri ölçülen tek bir yerleştirme katmanını paylaşır. Her sıralı görünüm, yinelenen katılımcılar dahil olmak üzere tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzak olacak şekilde yerleştirir. Kaydırılan etiketlerin kendi yol orta noktalarına uzanan noktalı bir kılavuz çizgisi vardır. Yerleştirme, ölçülen geometri için deterministiktir; küresel olarak en küçük bir düzen iddiasında bulunmaz veya konum aracılığıyla semantik öncelik kodlamaz.

Yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde bileşen yerleştirmeyi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdırma denetimi düğüm sınırları dışındaki etiketleri de içerir; sonraki düzenlemeler kullanıcının görüntü alanını korur. Görüntü alanı kırpmasının (viewport culling) rolleri sessizce atamaması veya yerleşimlerini değiştirmemesi için kabul edilen tüm kenarlar bağlı (mounted) kalır. `visibleBudget` kabul edilen geliş (incidence) projeksiyonunu yine de sınırlar. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgi seçin; aranabilir dizin klavye alternatifi olmaya devam eder. Odağı koruyarak iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içinden `useKnowledgeNavigation` kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, uyumsuz ikinci bir belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sağlar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sunar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri kendiliğinden daha hızlı değildir. Seçilen yol, Prism'in barındırıcıya ait MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında tutar. Tiptap'in [performans rehberi](https://tiptap.dev/docs/guides/performance), işlem aboneliklerinin ve yalıtılmış React işlemenin tasarımına yön vermiştir.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. React Flow'un [performans rehberi](https://reactflow.dev/learn/advanced-use/performance); kararlı düğüm bileşenlerinin, memoize edilmiş projeksiyonların ve sınırlandırılmış görünümlerin tasarımına yön verir. Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri, gerçek ölçek ölçüldükten sonra toplu genel bakışlar için barındırıcı düzeyinde olası seçenekler olarak kalır. Mevcut bileşen, sınırsız bir milyon düğümlü tuval veya anlamsal bir çıkarım motoru değildir. Her iki bileşen de uygulamaya ait etiketleri, verileri, ilkeleri ve uzantı kayıt defterlerini destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık Tiptap/ProseMirror çekirdeği üzerinde bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt denetimi açık barındırıcı protokolleri gerektirir ve blok denetimleri tarafından zımnen sağlanmaz. Tarayıcı kabul paketi gerçek sürüklemeyi, klavye ile gezinmeyi, dar koyu düzenleri, erişilebilirliği ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği, beforeinput'tan animasyon karesine kadar olan zamanlamaları kaydeder; bunlar yerel tanılama ölçümleridir, saha INP değeri veya en hızlı düzenleyici iddiası değildir.

### Dışa aktarılan ek bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri kümesi; rota kapsamında tutmak için alt yolu üzerinden içe aktarın) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Seçici arama kataloğu olmadan tekil emoji glifi işleyicisi |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama dilbilgileri olmadan sterilize edilmiş Markdown + HTML işleyicisi (tembel yüklenen KaTeX için `math` destekler) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | En-boy oranlı görseller ve erişilebilir avatar/afiş eylem düğmeleri (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan yalıtılmış dosya yükleme form alanları |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` için `sm` kırılma noktasının altında yeniden kullanılabilir mobil alt sayfa stilleri |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Simgeleri/silme denetimlerini küçültmeden boşluksuz uzun etiketleri satıra sığdırmak için isteğe bağlı çip stil yardımcısı |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` metin akış şeması izin listesine sahip bağımsız Mermaid diyagram bloğu |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre denetimleri çevresinde öncelik sırasına göre çakışmayan harita etiketi yerleşimi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur yapılandırılmış TipTap görünümü |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Farklı SVG şekillerine sahip erişilebilir ortak aralıklı sayısal karşılaştırma tablosu |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak korumalı erişilebilir opak imleçli sayfalandırma çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Sunucudan bağımsız kesin ondalık ve coin tutarı biçimlendirme yardımcıları (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React veya MUI olmadan sunucudan bağımsız güncelleme izleyici fabrikası |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve üzerine gelmeyi algılayan kaydırma oklarına sahip CSS kaydırma kilitli yatay öğe şeridi |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ipucu ile `later` → `soon` → `urgent` → `overdue` durumları arasında geçiş yapan yerel ayara duyarlı geri sayım durum çipi |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Düzeni koruyan yükleme durumuna sahip daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Denetimli/denetimsiz akordeon durum yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Zorunlu sınır tetikleyicisi ve yığın çerçevesi ayrıştırma yardımcıları |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown sürprizbozan eklentisi ve HTML↔Markdown dönüştürme yardımcıları |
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

`PrismProvider` ve çekirdek hook'ları için `@omnitron-dev/prism/core` (veya `stylis-plugin-rtl` içermeyen sabit LTR uygulamalar için `@omnitron-dev/prism/core/ltr`), hafif MUI v9 temel bileşenleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, düzen bileşimi için `@omnitron-dev/prism/layouts`, depolar için `@omnitron-dev/prism/state`, RPC ve kimlik doğrulama korumaları için `@omnitron-dev/prism/netron`, istemci kullanıcı arayüzü bağımlılıklarından kaçınırken ise sunucudan bağımsız `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` alt yollarını kullanın. Kök dışa aktarım dosyası (root barrel) uyumluluğunu korur, ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı bir denetim sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulan tam sayfa bileşimler
- [Düzenler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema odaklı formlar
- [Hook kataloğu](./hooks-catalog.md) — tüm 55 React hook'u
- [Tema](./theme.md) — renkler, tipografi, koyu mod
