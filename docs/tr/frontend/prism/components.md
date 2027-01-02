---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism içindeki arayüz öğeleri için bileşen bazlı başvuru kılavuzu."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "cb4d08c7a2b727eb"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Kaynak kodu** bölümünü açın.
Bu başvuru kılavuzu JavaScript devre dışı bırakıldığında da kullanılabilir durumdadır.

| Görev | İlgili bölüm |
| --- | --- |
| Bir hatayı açıklamak veya ilerleme göstermek | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunmak | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunmak | [Veri görüntüleme](#data-display) |
| Ekranlar arasında gezinmek | [Gezinme](#navigation) |
| Girdi toplamak | [Formlar](#input--form) |
| Bir sayfayı düzenlemek | [Yerleşim yardımcıları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Bir belge çalışma alanı oluşturmak | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Tam ekran bölümleri için [blokları](./blocks.md) kullanın.
Bir bileşeni entegre etmeden önce [içe aktarma yollarını](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog)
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
| ---- | --- | ---------- | ------ |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Simge ve rengi belirler |
| `title` | `ReactNode` | — | Kalın başlık satırı |
| `onClose` | `() => void` | — | Kapatma geri çağırımı (kapatma düğmesi yalnızca `closable={true}` olduğunda oluşturulur) |
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilmiş) | Geçersiz kılma (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini göster (`onClose` işlevinin bir düğme oluşturması için gereklidir) |

**`<FormAlert>`**, **satır içi** form hataları için standart yüzeydir;
toast/snackbar bileşenleri ise geçici arka plan olayları için ayrılmıştır.
Varsayılan değeri `severity="error"` şeklindedir; mesajı **children** olarak
iletin (`error` prop'u yoktur). `react-hook-form` ile birlikte kullanın:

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
oluşturun. Okuyucu uygulamanıza aittir. Bu örnekte sunucu `/build.json`
adresinde `{ "version": "…" }` yayınlar ve HTML eşleşen bir `<meta name="build">`
etiketi içerir.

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

Yukarıdaki okuyucu yalnızca derleme kimliklerini karşılaştırır. Bakım işlemleri
için bekletmeyi açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç
noktası kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her bir durumun
nasıl görüntüleneceğine karar verin.

| Anlık görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsüdür. |
| `scheduled` | Engelleyici olmayan bir duyuru | Epoch milisaniyesi cinsinden isteğe bağlı `checkAt`, yeni bir okuma ister. Bu zamana ulaşılması tek başına bir bekletme başlatamaz. |
| `holding` | Zorunlu `title` içeren bir modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinden sonra `updates.hold(data)` çağrısı. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı kesildi. `updates.refresh()` seçeneğini sunun. |
| `available` / `load-error` | Sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya Vite ön yükleme hatası. Tek başına bir kaynak hatası güncellemeyi kanıtlayamaz. |

`useUpdateMonitor` gözlemciyi kendi bileşeniyle birlikte başlatır ve serbest
bırakır. Varsayılan yoklama aralıkları normalde 60 saniye, engellenmiş
durumdayken 5 saniyedir. Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli
veya çevrimdışı sekmeler yoklamayı durdurur ve geri dönüldüğünde tekrar
kontrol eder. Başarısız bir okuma tek başına bekletmeyi temizleyemez. Formu
modalın arkasında bağlı (mounted) tutun. Escape tuşu ve arka plan tıklamaları
modalı kapatamaz. İzleyici hiçbir zaman sekmeyi yeniden yüklemez veya bir
kullanıcı işlemini yeniden denemez.
React veya MUI'yi dahil etmeden izleyiciyi erken bir önyükleme modülünde veya
sunucudan bağımsız kodda başlatmak için `createUpdateMonitor` işlevini (ve
`UpdateMonitor`, `UpdateMonitorOptions`, `UpdateObservation`, `UpdateSnapshot`
türlerini) `@omnitron-dev/prism/update-monitor` üzerinden içe aktarın — bu
modül, `useUpdateMonitor` ve `UpdateNotice` öğelerini UI giriş noktasında
tutarken `@omnitron-dev/prism/components/alert` ile birebir aynı fabrika
işlevini dışa aktarır.
[Console'un başarısız bir rotayı nasıl ele aldığını](../../omnitron/console.md#publishing-console-updates) inceleyin.

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` ayrıca Console ve ortak araştırma
çalışma alanları tarafından kullanılan, klavyeyle erişilebilen bir bildirim
iletişim kutusu olan `<NotificationCenter>` bileşenini de dışa aktarır. İletişim
kutusunu açmak öğeleri hiçbir zaman otomatik olarak okundu işaretlemez; ana
uygulama yetkilendirilmiş ve sayfalandırılmış `items: NotificationCenterItem[]`,
`unreadCount`, `unreadOnly` filtre durumunu, `onOpenItem`, `onMarkRead` ve
isteğe bağlı `onMarkAllRead` geri çağırımlarını sağlar.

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
`defaultPosition` ve `sx` özelliklerini yapılandırın (`maxSnackbars`,
uyumluluk amacıyla props türünde tanımlanmıştır ancak çalışma zamanında
yoksayılır: aynı anda en fazla bir snackbar oluşturulur ve her `show()`
çağrısı mevcut olanın yerini alır).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` kontrollü (controlled) bir bileşendir — `open` /
`onClose` / `onConfirm` prop'larını aktarın (`useConfirmDialog` kancası
yoktur):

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

`onConfirm` asenkron olabilir — çözümlenirken bir yükleme göstergesi (spinner)
göstermek için `loading` iletin. `<ConfirmDialog>`, dahili olarak hem
`onConfirm` hem de `onClose` çağrılarını eşzamanlı bir `acting` ref ile korur;
böylece hızlı çift tıklamalar veya yeniden giren (re-entrant) geri çağırımlar
React devre dışı (disabled) durumu işlemeden önce yoksayılır. Ayrıca
`DialogActions` üzerinde basılı tutulan `Enter` tekrarlarını (`event.repeat`)
bastırır ve `open && loading` durumu odaktaki bir eylem düğmesini devre dışı
bıraktığında `useLayoutEffect` içinde odağı `[role="dialog"]` öğesine taşır;
böylece odak hiçbir zaman `document.body` üzerine düşmez (anında reddedilme
durumunda bile `Escape` tuşunun iletişim kutusu içinde tutulmasını sağlar).
`<DeleteDialog>` hazır ayarı da dışa aktarılır. Masaüstü, `fullScreen` ve
`scroll="body"` davranışlarını değiştirmeden `sm` kırılma noktasının altında
bir alt sayfa (bottom sheet — `90dvh` yüksekliğe kadar, güvenli alan ve
`env(keyboard-inset-height)` uyumlu, kaydırılabilir içerik ve alt satıra
sarılabilen eylemler) oluşturmak için `<ConfirmDialog>` veya `<DeleteDialog>`
üzerinde `mobileSheet` (varsayılan `false`) prop'unu iletin ya da
`@omnitron-dev/prism/components/confirm-dialog` içinden dışa aktarılan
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

Bir inceleme güvenli bir şekilde kapatılamıyorken `onClose` prop'unu
vermeyin; çıkıştan sonra odak `useOverlayFocusReturn` aracılığıyla tetikleyiciye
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

Prism tema entegrasyonuna sahip standart MUI ipucu (tooltip) bileşeni. Tek
bir alt öğeyi sarmalayın (fragment kullanmayın).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı (full-viewport) yükleme çubuğu — tipik kullanımı Suspense
geri dönüşüdür (fallback):

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden oluşturmak için `portal` iletin veya ilerleme
göstergesini `slots.progress` / `slotProps.progress` üzerinden geçersiz kılın.
`SplashScreen` (markalı tam ekran) ve `Spinner` (satır içi) bileşenleri de
dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veri yüklenirken gösterilen animasyonlu yer tutucu.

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

Hem `illustration` hem de `icon` bir `ReactNode` alır (yerleşik adlandırılmış
illüstrasyonlar yoktur). `icon` dairesel renkli bir sarmalayıcı içinde
oluşturulur; `illustration` olduğu gibi oluşturulur. `SearchEmptyContent` ve
`LoadingEmptyContent` önceden tanımlı varyantlardır.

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

Eşzamanlı oluşturma (render) hatalarını yakalar. Asenkron hataları veya olay
işleyici hatalarını yakalamaz — bunlar genel window hata işleyicilerine gider.
Yerleşik hata ekranını (geliştirme modu yığın izi ayrıntılarıyla birlikte)
kullanmak için `fallback` prop'unu vermeyin.

Outlet çevresine bir rota sınırı (route boundary) yerleştirin ve kalıcı
düzenleyicileri bunun dışında tutun. Yeni bir `resetKeys` değeri hataya neden
olursa, sınır geri dönüş ekranını bir kez gösterir. Anahtarlardaki sonraki bir
değişiklik, zaten görünür olan geri dönüş ekranını sıfırlar. Bu, aynı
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
(indeterminate) modlar. (Tek bir `<Progress>` dışa aktarımı yoktur — ilgili
bileşeni doğrudan seçin.)

`CountdownRing` bir süre için değil, belirli bir **son tarihe** (`Date` veya
ISO dizesi) doğru geri sayar: yeniden bağlama (remount) ve arka plana alınan
sekme durumlarında çalışmaya devam eder; süre tabanlı bir zamanlayıcı ise her
iki durumda da hatalı sonuç verir. `totalMs` yalnızca dolu kesir için payda
görevi görür — belirtmezseniz halka dolu olarak başlar. `warningThresholdMs`
altına düştüğünde `warningColor` rengine, son tarih geçildiğinde ise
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

`StatCard`, `label` ve `value` (ikisi de zorunlu) prop'larının yanı sıra `change` (yönüyle birlikte işlenen bir yüzde değeri), `icon`, `color`, `subtitle` ve `loading` prop'larını alır. `Omit<CardProps, 'children'>` türünü genişletir; bu nedenle `Card`'dan miras alınan `title` geçerli bir prop'tur, ancak istatistiği değil *kart başlığını* ifade eder. `title` ve `total` verilen bir kutucuk, altında boş bir istatistikle birlikte bir başlık işler; bu yüzden yanlış eşleşme ilk bakışta bozuk görünmez. Dar kapsayıcılarda `StatCard`, satır içi bir kapsayıcı sorgusu (`icon` sağlandığında `containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`) kullanır: metin sütunu düzgün biçimde alt satıra geçer (`minWidth: 0`, `overflowWrap: 'anywhere'`), yükleme iskeletleri `maxWidth: '100%'` ile sınırlanır ve dekoratif `icon` sarmalayıcısı (`aria-hidden="true"`) `10rem` altında otomatik olarak gizlenir.

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart üst bilgi başlığı |
| `subheader` | `ReactNode` | — | Kart üst bilgi alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst bilgi alanı |
| `actions` | `ReactNode` | — | Alt bilgi eylemler satırı |
| `disablePadding` | `boolean` | `false` | İçerik iç boşluğunu kaldırır |

Card, MUI'nin `Card` bileşenini genişletir; dolayısıyla MUI prop'ları (`onClick`, `elevation`, `sx`, …) doğrudan aktarılır. `CardSection` ve `StatCard` da dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde düzenlenir — `<Card>` bileşeninin kendisi yerleşimi yönetmez.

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
| `name` | `string` | — | Baş harfler ve alternatif metin için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayaç) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Geri dönüş değeri **belirlenimlidir (deterministic)** — aynı ad her zaman aynı rengi ve baş harfleri üretir, böylece kullanıcılar fotoğrafları olmadan bile görsel olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"` kullanın). Bir sayaç katmanı için (`count` / `max` ile) `<CountBadge>` yardımcısı daha ergonomiktir; `<StatusDot>` ise tek başına bir durum noktası işler:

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

`max`, görüntülenen değeri `+` sonekiyle sınırlar (`99+`); `variant="dot"` ise sayı olmadan renkli bir nokta gösterir.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="tr" />

Alt seviye tablo bileşeni. Çoğu uygulama tablosu için filtreleme, sıralama, sayfalama ve satır eylemleri ekleyen [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya `<AdminDataTable>` (`components/admin-filters` altından yeniden dışa aktarılır) bileşenlerini tercih edin.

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

Prism 0.4.13 sürümünden itibaren her kaydı tanımlayan sütunda `rowHeader: true` ayarlayın. Bu sütunun hücreleri yerel satır başlıklarına dönüşür, böylece bir ekran okuyucu başka bir sütundaki ölçümü okurken kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated`, `rowGroup` (`{ key, label, header, collapsed? }` — geçerli sayfadaki her grup için etiketli bir `<tbody>` işler; seçilemeyen `data-group-header` satırları `TableViewport` ok tuşu gezintisi tarafından atlanır, sayfalama sayımlarına dahil edilmez ve satır geri çağırmalarında özgün sayfa dizinlerini korur) ve `loading` prop'larını destekler (bkz. `TableProps`). Hem `Table` hem de `AdminDataTable`, yerelleştirilebilir bir `scrollLabel` ile sınırlandırılmış, klavyeyle odaklanabilir bir `TableViewport` kullanır. Sayfalama kaydırma bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar (`onRowsPerPageChange` verilmediğinde sayfa başına satır seçicisini gizler, etkin sayfa boyutunu tekilleştirir ve yeniden açıldığında sayfalama menüsünün gezici odağını sıfırlar); `maxHeight` satırları sınırlar. Yapışkan üst bilgi hücreleri opak bir tema yüzeyi kullanır. `onRowClick` özelliğine sahip satırlar, satırın kendisi odaktayken tekrarlanmayan `Enter` ve `Space` tuşlarını kabul eder (basılı tutulan tuşlardaki `event.repeat` olaylarını yoksayar); iç içe etkileşimli denetimlerden (`[role="combobox"]` ve `[role="option"]` dahil) gelen klavye olayları özgün davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` prop'unu kullanın. `AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için `ColumnDef.minWidth` kabul eder. Bileşenlerle oluşturulmuş bir MUI tablosu için aynı görünüm alanını doğrudan yeniden kullanın:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Sayfalamayı `TableViewport` dışında tutun. Bu bileşen yalnızca kaydırma bölgesini sağlar; satır verisi, sıralama veya ikinci bir sayfalama uygulaması sunmaz.

Ekran okuyucu kullanıcıları ile gören okuyucuların görsel işaretçilerin yanında kesin değerlere de ihtiyaç duyduğu paylaşılan aralıklı sayısal karşılaştırmalar için `@omnitron-dev/prism/components/table` (ayrıca `@omnitron-dev/prism/components` ve kök paketten de yeniden dışa aktarılır) `ComparisonScale` bileşenini (`ComparisonScaleProps` ve `ComparisonScaleRow` ile birlikte) dışa aktarır:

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

`ComparisonScale`, satır başlıkları, dekoratif bir SVG nokta grafiği izi (`aria-hidden="true"`) ve `<bdi>` değerleri içeren yerel bir `<table>` işler. Her satır dört farklı işaretçi şeklinden birini (`'circle' | 'square' | 'diamond' | 'triangle'`) kullanır; `0` aralığın başlangıcında işlenir, `null` değerinde işaretçi olmadan `missingLabel` (varsayılan `'—'`) işlenir ve geçersiz sınırlar, yinelenen kimlikler, desteklenmeyen şekiller veya aralık dışı değerler `RangeError` fırlatır.

### `<AdminDataTable>` {#admindatatable}

`@omnitron-dev/prism/components/admin-filters/admin-data-table` (ayrıca `@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components` ve `@omnitron-dev/prism` üzerinden de yeniden dışa aktarılır), sorgu veya yetkilendirme değişiklikleri arasında bayat satırların ve erken toplamların asla sızmaması için açık okuma durumu ayrımına sahip, `TableViewport` üzerine kurulmuş, sunucu tarafında sayfalanabilen, sıralanabilen ve seçilebilen bir yönetim tablosu sağlar.

| Durum | Prop'lar | İşlenen davranış |
| --- | --- | --- |
| İlk okuma veya kapsam değişikliği | `loading={true}` (`refreshing` prop'una göre önceliklidir) | Tabloda `aria-busy="true"` ayarlar, meşgul tablonun dışında `role="status"` etiketini (`loadingLabel`, varsayılan `'Loading data…'`) işler, `aria-hidden` iskelet satırları gösterir ve önceki satırları, `loadError`, `renderExpanded`, `bulkActions` ile `TablePagination` bileşenlerini gizler (erken `0–0 of 0` toplamlarını bastırır). |
| Aynı yetkili sayfa yenileniyor | Onaylanmış `data` ile `refreshing={true}` (`loading={false}`) | `aria-busy="true"` ayarlar, tablonun dışında `refreshingLabel` (varsayılan `'Refreshing data…'`, dar görünüm alanlarında düzgünce alt satıra geçer) duyurusunu yapar, geçerli satırları ve aralığı salt okunur olarak görünür tutar, sıralamayı, seçimi, `TableViewport` klavye gezintisini ve sayfalamayı devre dışı bırakır (açık olan tüm portal tabanlı sayfa başına satır menülerini `<TablePagination key={busy ? 'pending' : 'ready'}>` aracılığıyla hemen kapatır), `bulkActions` ve kısmi `loadError` alanlarını gizler, `<tbody>` üzerinde `inert` ayarlar, anahtarlı bir satırdan veya genişletilmiş anahtarlı ayrıntı satırından (`rowKey` veya `row.id != null` / `data-keyed`, etkileşimli satırları `tabIndex={-1}` düzeyinde tutarak ve grup parçası anahtarlarının önüne `group:` ekleyerek) klavye odağını `TableViewport` (`[role="region"]`) üzerine park eder ve temiz bir yenilemeden sonra odağı tam olarak o DOM düğümüne geri yükler (sayfalama/sıralama değişikliklerinde, kullanıcı etkileşiminde veya eksik satırda geri yüklemeyi iptal eder) ve hücrelerin veya genişletilmiş satırların içindeki **React portallarından** gelen işaretçi, tıklama, değişiklik, gönderim ve klavye etkinleştirmesini engeller (odak hareketi ve kapatma için `Tab` ve `Escape` tuşlarını etkin bırakır). |
| Kullanılabilir satır olmadan yenileme | `data={[]}` ile `refreshing={true}` | Yalnızca `refreshingLabel` durumunu ve `aria-hidden` iskeletleri işler; `emptyMessage`, `loadError`, sayfalama ve `Previous page` düğmesini gizler. |
| Onaylanmış boş sorgu | `data={[]}`, `total={0}`, `!loading && !refreshing`, `loadError` yok | Sayfalama aralığı olmadan ve etkileşimli olmayan düz sıralama başlıklarıyla `<EmptyIcon />` ve `emptyMessage` (`role="status"`) işler. |
| Boş sonraki sayfa | `data={[]}`, `total > 0`, `!loading && !refreshing`, `loadError` yok | `paginationLabels.emptyPage` (varsayılan `'No rows on this page'`) duyurusunu yapar ve yanıltıcı bir aralık göstermeden `page > 0` olduğunda odaklanabilir bir `Previous page` düğmesi (`paginationLabels.previousPage`) işler. |
| Okuma başarısız oldu | Boş olmayan `loadError`, `!loading && !refreshing` | `data={[]}` durumunda: `loadErrorLabels.empty` (`'Could not load this data'`) + hata ayrıntısını görüntüler, `emptyMessage` ve sayfalamayı bastırır ve `page > 0` olduğunda `Previous page` düğmesini etkin tutar. `data.length > 0` durumunda: mevcut satırların üzerinde bir uyarı bandı (`loadErrorLabels.partial`, `'Some of this data could not be loaded'`) işler. |

`AdminDataTable`, önceki sayfalara ait dahili bir önbellek tutmaz. Sayfalama denetimi `onPageSizeChange` verilmediğinde sayfa boyutu seçicisini gizler, etkin `pageSize` değerini tekilleştirir, yeniden açıldığında menü odağını sıfırlar, bir okuma işlemi araya girerse açık sayfa boyutu menülerini kapatır, `busy`/`loading` sırasında klavyeyle başlatılan sayfalama odağını `TableViewport` üzerine park eder ve istenen sayfa geldiğinde odağı eşleşen sayfalama düğmesine (veya sonraki bir sayfa boşaldığında boş sayfa **Previous page** düğmesine) geri yükler. `refreshing` seçeneğini **yalnızca** kimliği doğrulanmış kullanıcı, izinler, çalışma alanı, filtreler, sıralama ve sayfa değişmediğinde etkinleştirin. Bunlardan herhangi biri değiştiğinde önceki `data`, `total`, `selectedKeys`, açık satır menüleri ve `loadError` değerlerini temizleyin, `loading={true}` ayarlayın ve yerini yenisi almış isteklerden gelen geç yanıtları yoksayın.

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

`useChart`, geçersiz kılmalarınızı Prism temalı varsayılanlarla (renkler, kılavuz çizgileri, araç ipuçları, yazı tipleri) birleştirir. Ham ApexCharts seçeneklerini doğrudan iletmek yerine her zaman bu hook üzerinden ilerleyin — böylece tema tutarlılığı korunur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana bileşen barrel'ının dışında tutar. Çizim kütüphanesi tembel (lazy) olarak yüklenir. Sayısal yükseklikler, yükleme sırasında grafik için yer ayırır; sarmalayıcı flex/grid çalışma alanları içinde küçülebilir. Araç ipuçları ve göstergeler, özel CSS değişkeni önekleri dahil olmak üzere etkin temayı devralır. `prefers-reduced-motion`, çağıran taraf animasyonları etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman etiketleri kullanın. `ChartSeries`; `Array<number | null>`, `number[][]`, `Array<{ x: string | number; y: number | null }>` ve `Array<{ x: string | number; y: [number, number] | null }>` (`rangeBar` ve `rangeArea` aralıkları için; pasta/halka grafikler için üst düzey `number[]` sayısal kalır) türlerini kabul eder. Eksik örnekler için `null` (`y: null`) kullanın; yerine sıfır koymayın veya uzun boşlukları birleştirmeyin. Kesin değerler önemli olduğunda erişilebilir bir ad (`role="img"`, `aria-label`) ve tablo biçiminde bir alternatif sağlayın. Seçim denetimleri, görselin dışında klavyeyle kullanılabilen normal düğmeler olmalıdır. `ChartLegends` uzun etiketleri alt satıra kaydırır.

Desteklenen `type` değerleri: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (`column` türü yoktur — bunun yerine `bar` kullanın.)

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

Açılma/indeks durumunu `useLightbox` ile yönetin, ardından `getLightboxProps()` çıktısını `<Lightbox>` üzerine yayın (`slides` dizisi alır). `controller` prop'u yoktur:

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

Klavye ile gezinme (ok tuşları, Esc), yakınlaştırma denetimleri, küçük resimler, sayaç, isteğe bağlı indirme/paylaşma düğmeleri.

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

Ekledikleri: `ratio` ile en-boy oranı kapsayıcısı (düzen kayması olmadan), hata durumunda geri dönüş (`fallbackSrc` URL'si veya bir `fallback` ReactNode), `overlay` (`ReactNode | ((loaded: boolean) => ReactNode)` — `fallback` gösterilirken veya `src`/`srcSet` boşken bile işlenir), varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılabilir) ve isteğe bağlı yükleme `placeholder`'ı. (Prop adı `aspectRatio` değil `ratio`'dur.) Kaynak güncellemeleri (`src`, `srcSet`, `sizes`, `crossOrigin`, `referrerPolicy`), alttaki `<img>` öğesini eşzamanlı olarak yeniden bağlayan ve yerini başka bir isteğe bırakmış eski isteklerden gelen bayat `onLoad`/`onError` geri çağrılarını yok sayan dahili bir işleme neslini ilerletir; böylece hızlı `A → B → A` geçişlerinde eski piksel parlamalarını önler.

Etkileşimli avatar veya afiş yükleme/değiştirme yüzeyleri için `@omnitron-dev/prism/components/image` içinden (`Image` ve `ImageWithDefault` ile birlikte) `<ImageAction>` bileşenini içe aktarın:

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

`ImageAction`, `<Image>` bileşenini ortalanmış bir `CameraIcon` içeren tek bir erişilebilir `ButtonBase` içine sarar (`dimEmpty`, `open`, `dragging`, `disabled`, `fallback`, `aria-controls`/`aria-describedby`/`aria-haspopup`); kaldırma eylemini ise içine etkileşimli öğeler yerleştirmek yerine kardeş bir düğme olarak tutun.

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

Her etiket `{ id, name, slug, postCount, … }` biçimindedir; etiket bulutu, etiketleri `postCount` değeriyle orantılı olarak boyutlandırır. `variant="list"` bunun yerine sıralı bir liste oluşturur. `onTagClick`, tam etiket nesnesini alır.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinme yolu dizisi |
| `heading` | `string` | — | Gezinme yolunun üzerindeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir bırak |
| `backHref` | `string` | — | Başlığın önünde geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraf eylem yuvası |
| `linkComponent` | `ElementType` | — | İstemci taraflı gezinme için yönlendirici `Link` bileşeni |

Gezinme yolu bağlantılarını istemci tarafında tutmak için `linkComponent` (örneğin react-router'ın `Link` bileşeni) geçirin. Üst öğelere gerçek hedefler verin ve mevcut sayfayı `href` olmadan bırakın. Mevcut sayfa `aria-current="page"` ile duyurulur. Geri, gezinme yolu ve daraltılmış taşma bağlantıları en az `24 × 24` px etkileşimli hedef boyutu zorunlu kılar. Bu site, hidrasyondan önce her iki düzeyin de etkin temada okunabilir kalmasını sağlayan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile eşleşir:

`<Menu>` yapılandırma odaklıdır — `items` (bir `MenuItemDef[]`) geçirin ve açılma/çapa durumunu `useMenu` hook'u ile yönetin. `<MenuItem>` / `<MenuDivider>` alt bileşenleri yoktur:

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

Gezinme merkezleri için kompakt kartlar. `<NavCard>`, `href` yerine `to` + `linkComponent` üzerinden gezinir; `icon` bir `ReactNode`'dur. `<NavCardGrid>` sabit bir `columns` sayısı yerine `minTileWidth` değerine göre otomatik olarak satır kaydırır:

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

Bir `data` prop'u ile yönetilir — her biri isteğe bağlı bir `subheader` ve bir `items` dizisi içeren bölümler dizisidir (etkin durum yönlendiriciden otomatik olarak türetilir):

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

React simge öğelerini doğrudan geçirin veya metin simge anahtarlarını `render={{ navIcon: { home: <MenuIcon />, settings: <FilterIcon /> } }}` eşlemesiyle birlikte geçirin (`render.navIcon` olmadan metin anahtarları düz metin olarak işlenir).

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` açık düzen varyantlarıdır.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında görünür. Yönlendiriciden mevcut `pathname` (ve isteğe bağlı olarak `search`) değerini besleyin; bunlar değiştiğinde tamamlanır:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (varsayılan 100ms) hızlı geçişlerde parlamayı önler.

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

Varsayılan olarak yataydır; yan adım gösterici için `orientation="vertical"` geçirin. `StepperActions` + `useStepper` ileri/geri/sıfırlama bağlantılarını kapsar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. Ya `{ value, label, content }` öğelerinden oluşan bir `tabs` dizisi geçirin ya da `<TabPanel>` alt bileşenlerini birleştirin — `<Tabs>` her panelin `value` / `label` değerinden sekme şeridini oluşturur ve etkin olanı işler. `onChange` doğrudan yeni değeri alır.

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

`useTabs` hook'u, bileşen dışında ihtiyaç duyduğunuzda etkin değer durumunu sizin için yönetir. Prism'in `MuiTab` tema geçersiz kılmaları, `:focus-visible` / `.Mui-focusVisible` üzerinde içe dönük bir klavye odak ana hat çizgisi (`outlineOffset: -4`) uygular; böylece odak halkaları, tıklama hedeflerini değiştirmeden her iki kenardaki kaydırılabilir sekme şeritlerinin (`.MuiTabs-scroller`) içinde kırpılmadan kalır.

Kontrolsüz sekmeler etkin bir öğeyi seçer. Tüm öğeler devre dışı bırakılmışsa etkin panel olmaz. `value` değeri eksik veya devre dışı olan kontrollü sekmeler de tüm satır içi panelleri devre dışı bırakır. Salt okunur bir önizleme veya hidrasyon bekleyen bir görünüm için seçimi kontrollü `value` ve `onChange` durumunda tutarken ilk içeriği devre dışı bırakılmış sekme şeridinin dışında (veya harici bir `panelId` aracılığıyla) işleyin; sekmeleri etkinleştirmek bu seçimi aktif hale getirir. `content` atlandığında bir sekmeyi harici bir panele bağlamak için bir `TabItem` üzerinde `panelId` geçirin ve sekme şeridinin esnek yuvasını (`action` hariç) `ResizeObserver` ile ölçüp eşiğin altında `NativeSelect` bileşenine geçmek için `compactBelow` (`Breakpoint | number`) ayarlayın — mod geçişinde odağı temiz bir şekilde aktarır, `onChange` tetiklemeden seçimi korur ve panel rollerini `role="region"` olarak değiştirir (kapatılabilir sekmeler her genişlikte sekme olarak kalır).

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve `onClose(value)` sağlayın. Kapatma simgesi o sekmenin bir parçasıdır ve sekme odaklandığında **Delete** tuşu kapatma ister. Kapatmaya tıklamak etkin olmayan bir sekmeyi seçmez. `closeDisabled`, seçimi kullanılabilir bırakırken kapatmayı askıya alır; `closeLabel` yerelleştirilmiş erişilebilir bir ad sağlar. Aynı seçenekler `TabPanel` alt bileşenlerinde de çalışır. Kapatma bir istektir: onaylama ve kaldırma işlemlerinin yanı sıra kontrollü modda seçim de çağırana aittir. Kaldırmanın ardından odak bir sonraki kullanılabilir sekmeye veya son sekme kapatıldığında bir önceki sekmeye taşınır. Tüm sekmeler kaldırıldığında, çağıran taraf oluşturma denetimine veya mantıklı başka bir sonraki eyleme odaklanmalıdır. Varsayılan sekmeler kapatılamaz olarak kalır.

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

İçeriği `<ScrollSpyProvider>` içine sarın, izlenen her bölgeyi `<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinme menünüzü yönlendirmek için `useScrollSpy()` hook'undan (`activeId`) görünümdeki bölümü okuyun. Hepsi bir arada `<ScrollSpy items={…}>` gezinme aracı yoktur:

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

`activeId` üzerinden hangi bölümün görünümde olduğunu izler. Belge sayfaları tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi en üste kaydırır — yönlendiriciden mevcut `pathname` değerini geçirin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinmede kaydırmayı sıfırlar — yüzen bir "başa dön" düğmesi değildir. Bunun için `useBackToTop` hook'una bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas işaretçide kaydırma tutamacı boştayken saydamdır ve kapsayıcı üzerine gelindiğinde veya içeride klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler modu yerel denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true`'dur; kalıcı bir tutamaç için `autoHide={false}` ayarlayın. `hideScrollbar` kaydırmayı koruyarak çubuğu açıkça gizlemeye devam eder. Paylaşılan CSS temeli, iç içe taşma bölgelerine de aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre girdilerden oluşan bir **ad alanıdır** —
tek bir polimorfik `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` vb. bileşenleri kullanırsınız. Her alan, çevresindeki
react-hook-form `FormProvider` bağlamından `name` üzerinden okuma yapar:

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

Her metin alanı, MUI'nin `TextField` prop'larını genişletir ve ek olarak şunları sunar:

| Prop | Tür | Notlar |
| ---- | ---- | ----- |
| `name` | `string` | react-hook-form alanıyla eşlenir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazında react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField` üzerinden devralınır |

Formu [`<SchemaProvider>`](./forms.md) ile sardığınızda Zod
şema mesajları alanlara aktarılır (i18n uyumlu olarak); `rules`
ise alan bazında geçersiz kılma sağlar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori yongasıdır (HTML form `<label>` öğesi değildir). Durum
etiketleri için `color` + `variant` kullanın; `StatusLabel` ve
`BooleanLabel` hazır ön ayarlardır:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

İzole giriş noktası `@omnitron-dev/prism/components/label` şeklindedir. Varyantlar
`soft` (varsayılan), `filled`, `outlined` ve `inverted` olarak sunulur. Renkli `soft` etiketler,
kontrastı yalnızca temanın paper rengine göre değil, temanın paper yüzeyi üzerine
birleştirilmiş yarı saydam dolgularına göre ölçer. Gerektiğinde Prism'in genişletilmiş ton ölçeğini
kullanarak küçük metinler için en az 4.5:1 kontrast sağlayan bir ton seçerler. Bu davranış,
ters çevrilmiş koyu mod ton rollerine sahip ön ayarları da kapsar. `inverted`
etiketler ise karşılaştırma için beyaz yüzeylerini kullanır.

Renkler temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun bir tona sahip olmayan
düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen marka renkleri anlamsal metin
rengine geri döner. `sx` görünümü geçersiz kılabilir; yüzey veya metin rengini değiştirirken
ortaya çıkan kontrastı kontrol edin. Rengin yanında yazılı bir durum bilgisi bulundurun ve
ölçeklendirilmiş görselleştirmelerin içinde okunabilir metin boyutları kullanın.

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

`debounce > 0` olduğunda `onChange`, kullanıcı yazmayı bıraktıktan belirtilen
milisaniye sonra tetiklenir (ham dizeyi alır) — her çağrı noktasında ayrıca
`useDebounce` bağlamanıza gerek kalmaz. Yerleşik bir temizleme düğmesi
içerir. `aria-label` girdiyi yer tutucusundan bağımsız olarak adlandırır;
`clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönetilen bir
iletişim kutusudur — hook'un dönüş değerini bileşene yayın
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
yerelleştirmek için `translations` geçirin (iletişim kutusu ilk kez açıldığında isteğe bağlı olarak
yüklenen `@mui/x-date-pickers` paketi için `loading`, `loadError` ve
`retry` dahil — yükleme sırasında Escape ve İptal etkin kalır, Uygula alanlar
yüklenip doğrulanana kadar bekler ve bir yükleme hatasında Yeniden Dene denetimi içeren
bir `role="alert"` bandı gösterilir). Ayrıca `<DateRangeInput>` (iki alanlı satır içi form;
Enter veya Space tuşuyla iletişim kutusunu açar ve yükleme sırasında bile harici
`startDate`/`endDate` güncellemelerini senkronize eder) da dışa aktarılır.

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

`onChange`, `number | null` (saniye) alır. Birim dizelerini yerelleştirmek
için `labels` geçirin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklı ve aramalı ISO 3166 ülke açılır listesi. **Varlık içermez (asset-free)** —
tüketici `options` listesini (ve isteğe bağlı olarak bir `getFlagSrc` çözümleyicisini)
sağlar; Prism paketine hiçbir ülke verisi dahil edilmez:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Değer ve değişiklik çıktıları küçük harfli ISO 3166-1 alpha-2 kodudur.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyici ve salt okunur işleyici.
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

Değişiklikler düzenleyici işlemi (transaction) sırasında eşzamanlı olarak iletilir; maliyetli kalıcı kaydetme veya önizleme işlemlerine debounce uygulamasını yetkili taslakta değil ana uygulamada yapın.
Devre dışı araç çubuğu öğeleri `disabled` prop'unu doğrudan `ButtonBase` bileşenine iletir;
böylece kullanılamayan komutlar Tab gezintisinde atlanır ve etkinleştirilemez;
`useToolbarState`, `canUndo` ve `canRedo` durumlarını bağımsız olarak değerlendirir,
bu sayede boş bir geri alma yığını yinelemeyi asla devre dışı bırakmaz.

Bir rotanın sözdizimi vurgulamaya veya düzenlemeye ihtiyaç duymadığı durumlarda daha küçük paket boyutları için:

- Lowlight gramerlerini veya dil seçiciyi pakete dahil etmeden aynı araç çubuğu ön ayarları
  ve düz düzenlenebilir kod blokları (kod bloğu dil özniteliğini koruyarak) için
  `Editor` bileşenini `@omnitron-dev/prism/components/editor/plain` adresinden içe aktarın.
- Düzenleyici bağımlılıklarını çekmeden salt okunur görüntüleme için
  `TipTapRenderer` ve `registerTipTapNode` öğelerini
  `@omnitron-dev/prism/components/tiptap-renderer` adresinden içe aktarın.

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında taşınabilir,
tam metin araması için indekslenebilir ve ham HTML'den daha güvenlidir.
(İşleyici dışa aktarımının adı `TipTapRenderer`'dır — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriklerini görüntülemek için özel giriş noktasını kullanın. İçerik vurgulanmış kod barındırıyorsa stil dosyasını uygulama girişinde bir kez içe aktarın. İşleyici, biçimi aldığı içeriğe göre seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları
istemci tarafında tutmak için yönlendirici uyumlu bir `Link` geçirin).

Sözdizimi vurgulama gramerleri olmadan Markdown ve sterilize edilmiş HTML işlerken
`MarkdownView` bileşenini (`MarkdownProps` ile birlikte)
`@omnitron-dev/prism/components/markdown-view` adresinden içe aktarın — bu bileşen
`rehypeRaw` → `rehypeSanitize` → özel `rehypePlugins` hattını çalıştırır,
`rehype-highlight` paketini dışarıda bırakırken `embeddedMedia="text"` ile isteğe bağlı `math`
desteğini sunar (`$...$`, `$$...$$`, `\(...\)`, `\[...\]` ifadeleri ve çitli `math`/`latex`/`tex`
blokları için KaTeX'i `@omnitron-dev/prism/components/research/styles.css` ile birlikte tembel
yükler; `\$5` gibi para birimi değerlerini korur ve panoya kopyalamada temiz TeX kopyalar).
(`content-renderer` içindeki `Markdown`, `MarkdownView` bileşenini sözdizimi vurgulamasıyla
sarmalar ve aynı `math` prop'unu paylaşır.)

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık olma durumunu `triggerKey` (varsayılan olarak `'k'` +
platform meta tuşu) üzerinden kendisi yönetir — yalnızca `actions` geçirmeniz yeterlidir:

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
shortcut?, onSelect }` şeklindedir. Başlık + anahtar kelimelere göre bulanık eşleme yapar;
ok tuşları + Enter ile seçilir; Esc ile kapanır. Kontrollü mod için `open` / `onOpenChange`
geçirin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetim tablolarının üzerinde yer alan filtre araç çubuğu — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filtre türlerini destekler.
Durum merkezi olarak yönetilir: `filters` (`FilterConfig[]`) tanımını yapın,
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

Her filtre `{ key, type, label, options?, … }` biçimindedir. Modül ayrıca
yönetim tablosu yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell`
bileşenlerini de dışa aktarır (veya tam filtre araç çubuğunu ve simge varilini rota yığınının
dışında tutmak için yalnızca `AdminDataTable` bileşenini
`@omnitron-dev/prism/components/admin-filters/admin-data-table` adresinden ve yalnızca `StatusChip`
bileşenini `@omnitron-dev/prism/components/admin-filters/status-chip` adresinden içe aktarabilirsiniz).
Satır seçimi onay kutularını ve seçim duyurularını yerelleştirmek için `AdminDataTable`
üzerinde `selectionLabels` (`selectAllOnPage`, `selectRow`, `selectedCount`) geçirin.
(`<AdminFilters>` dışa aktarımı ve yerleşik bir görünüm olarak kaydetme özelliği yoktur.)
Denetimler kullanılabilir genişlik içinde alt satıra sarılır. Bir `search` filtresi boş alanı
kullanmak üzere genişler; seçim ve aralık denetimleri taşmadan önce daralır. Araç çubuğu başına
bir adet debounce uygulanmış arama alanı kullanın — bekleyen debounce düzenlemeleri kendi
`searchKey` anahtarlarına bağlıdır; bu nedenle arama alanlarını değiştirmek, harici `values`
güncellemeleri almak veya sıfırlamayı çağırmak eski bekleyen düzenlemeleri anında iptal eder,
yankılanan gönderimler daha yeni tuş vuruşlarına dokunmaz ve tetikleme, ilgisiz filtre yeniden
işlemelerinde debounce zamanlayıcısını yeniden başlatmadan en güncel arama dışı filtre değerlerini birleştirir.

Tarih aralıkları `<key>From` ve `<key>To` değerlerini; sayısal aralıklar ise `<key>Min` ve
`<key>Max` değerlerini saklar. Bir tarih aralığını güncellemek, diğer filtre değerlerini koruyarak
her iki ucu da tek bir `onChange` çağrısında yayar. `date-range` girdilerini ve takvim açılır
pencerelerini yerelleştirmek için `<FilterToolbar>` üzerine `dateRangeTranslations` ve
`dateRangePickerTranslations` geçirin; bir `date-range` girdisindeki filtre bazlı `placeholder`,
paylaşılan tarih aralığı yer tutucusunu geçersiz kılar. Sayısal sıfır dahil olmak üzere kısmi bir
aralık etkin sayılır ve sıfırlanabilir. `onReset`, ana uygulamanın kendi varsayılanlarını geri
yüklemesine olanak tanır.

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

Sol/sağ konumlandırma için `width`, üst/alt için `height` kullanın (ön tanımlı bir `size` prop'u yoktur). `variant` prop'u üzerinden varyantlar:
- `temporary` (varsayılan) — içeriğin üzerine binen katman olarak açılır, arka plana tıklandığında kapanır
- `persistent` — içeriği yana iter
- `permanent` — her zaman görünürdür

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığın düzeninde bir içerik sarmalayıcısıdır (tutarlı bölüm `gap` değeri ve isteğe bağlı `fill` ile). Başlık veya breadcrumb üst bilgisi **oluşturmaz** — bunun için üzerine `<Breadcrumbs>` + bir başlık yerleştirin ya da bir yerleşim (layout) kullanın. Breadcrumb'lar için bağımsız `<Breadcrumbs>` bileşenini (yukarıda) kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, geçerli sayfadaki başlıklar için ise `DocSectionNav` kullanın. Başka bir sekmede açılabilmesi için her sayfaya kararlı bir kimlik (ID) ve bir `href` verin. Geçerli sayfa kimliğini `activeId` olarak iletin. Yalnızca konuları gruplayan bir bölüm için `children` alanını sağlayın ve `href` değerini belirtmeyin.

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

Statik bir Lumen yerleşiminde `DocSidebar`, geçerli sayfa için başlatıcıyı otomatik olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir. Kök öğesini kaydırılabilir bir `nav` veya `aside` **içine** yerleştirin. Sunucu ve istemcide kararlı bir başlık ve ilk öğe kimliği kullanın.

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

Lumen belge başına tek bir başlatıcı toplar. Klavye odağına, kenar çubuğu içindeki parça (fragment) hedeflerine ve okuyucunun manuel kaydırma konumuna saygı duyar. Sunucu hook'u, toplayıcı bir işleyici olmadan veya devre dışı bırakıldığında boş bir nesne döndürür. Betikler devre dışıyken bile geçerli bağlantı işaretli ve kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma odaklıdır — bir `items` dizisi iletin (alt bileşen olarak `<Accordion.Item>` yoktur). Varsayılan olarak aynı anda tek panel açılır; birden fazla panelin açık kalmasına izin vermek için `multiple` iletin:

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

Öğe yapısı: `{ id, title, subtitle?, content, icon?, disabled? }`. Kolaylık sağlayan `<SimpleAccordion>` sarmalayıcısı da dışa aktarılır; SSR ve hidrasyon boyunca dıştaki tüm derin bağlantı (deep-link) `id` değerlerini korurken `AccordionSummary` üzerinde deterministik `useId()` tabanlı `id` ve `aria-controls` öznitelikleri atar.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü animasyonlu gradyan kenarlığa sahip bir `Box` olan `AnimateBorder` bileşenini ve framer-motion özelliklerini tembel yükleyen (lazy-load) bir sağlayıcı olan `MotionLazy` bileşenini dışa aktarır (genel amaçlı bir `<Animate type="fade-up">` giriş sarmalayıcısı yoktur):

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

Bir SVG'yi satır içi yerleştirir ve CSS maskesi aracılığıyla renk uygular (varsayılan olarak `currentColor` kullanır — örneğin `sx` üzerinden bir tema belirteci gibi herhangi bir CSS rengi iletebilirsiniz):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Her renk için ayrı kopyalar dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayarlar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayarlar çekmecesi (tema modu, yerleşim, renk ön ayarı). Uygulamayı `<SettingsProvider>` içine sarın, `<SettingsDrawer>` bileşenini bir kez bağlayın ve `useSettingsDrawer` hook'u aracılığıyla açın — `open`/`onClose` prop'larına sahip tekil bir `<Settings>` bileşeni yoktur:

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

Durum, Prism ayar deposu (`@omnitron-dev/prism/state` içindeki `useSettingsStore`) tarafından yönetilir ve localStorage'da kalıcı olarak saklanır. Çekmece başlığını (paper `aria-labelledby` ile bağlantılıdır), panel denetimlerini ve tema modu adlarını yerelleştirmek için `<SettingsDrawer>` bileşenine `labels` (`title`, `reset`, `resetSettings`, `closeSettings`, `close`, `mode`, `colorMode`, `light`, `dark`, `system`) iletin.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişiklik akışını işler (tekil bir `<Changelog>` bileşeni yoktur — `<ChangelogEntry>` alt öğelerinden oluşan bir `<ChangelogTimeline>` oluşturun):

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

- **Odak yönetimi** — modal'larda/çekmecelerde `useFocusTrap`, kapanışta `useOverlayFocusReturn` (`@omnitron-dev/prism/core`).
- **Klavye gezinmesi** — menüler, sekmeler, adım göstergeleri, komut paleti ve lightbox için tam kapsamlı destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve durum bildiren göstergeler için `srOnly` stil yardımcısı, `SkipLink` ve `announceToScreenReader` (`@omnitron-dev/prism/core`).
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` tercihine uyar.

Düğmeler, girdi alanları ve seçim kutuları, kutudan çıktığı haliyle WCAG 2.1 AA uyumlu olan MUI v9'un erişilebilirlik temelini miras alır.

## Ref'ler (React 19) {#refs-react-19}

Her Prism bileşeni temel aldığı DOM öğesini standart `ref` prop'u üzerinden dışa açar. React 19, `ref` değerini doğrudan prop'lar üzerinden yönlendirir — araya girecek bir **`forwardRef` sarmalayıcısı yoktur** ve kullanan tarafların da `React.forwardRef` kullanmasına gerek yoktur.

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

Imperatif bir tutamaç (imperative handle) sunan bileşenler, prop arayüzlerine `ref?: Ref<HandleType>` alanıyla tutamaç türünü ekler — kullanım noktasında aynı ergonomi sağlanır ve tüketici tarafında `useImperativeHandle` kurulumu gerekmez.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekli bileşenler (`<TextField>`, `<Select>`, `<Autocomplete>`, …) için Prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır. Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` biçimleri geriye dönük uyumluluk için hâlâ çalışır ancak MUI v9 geliştirici modunda kullanımdan kaldırma uyarısı üretir — dokunduğunuz her kullanım noktasında `slotProps={{ input: { … } }}` vb. biçimlere geçin.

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

Aşağıdaki denetimler için bileşen barrel içe aktarımını kullanın. Harita ve araştırma düzenleyicisi gibi daha büyük özelliklere yönelik özel giriş noktaları [paket dizininde](../../reference/api-index.mdx) listelenmiştir.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Ayrıca dışa aktarılanlar {#also-exported}

Bunlar `@omnitron-dev/prism/components` üzerinden dışa aktarılır ve burada ayrı bir başlıkları yoktu. Uydurma örnekler yerine gerçek imzalarıyla listelenmişlerdir — eksik olan yalnızca var olduklarının belirtilmesiydi.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight?, onEndReached?, loadMoreThreshold? }` | `@tanstack/react-virtual` üzerine kurulu pencereli (windowed) liste. Satırları bağlandıkça ölçer; bu nedenle **değişken yükseklikler desteklenir** ve bir satır kaydırmayı bozmadan genişleyebilir. Önbelleğe alınmış satır ölçümlerinin kaydırmalar ve ilgisiz üst bileşen yeniden işlemeleri (re-render) boyunca korunması için `getKey` işlevini kararlı tutun ve yeniden sıralamada yeni bir `items` dizisi iletin. Üst öğenin yüksekliği sınırlı olmadığında, örneğin bir Dialog içinde `maxHeight` ayarlayın (otomatik yükseklikli görünümlerin görünür kalması için `'strict'` yerine `contain: 'content'` uygular). `onEndReached`, gerçek kaydırma mesafesini `loadMoreThreshold` değerine karşı ölçer ve eşik her aşıldığında (ve eklenen kuyruk aralık içinde kaldığında yeniden) bir kez tetiklenir |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | styled `div` | İçerik işleyicisinin içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şeritli [belge gezinmesi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `Markdown` / `MarkdownView` | `{ children, className, embeddedMedia?, math?, … }` | `Markdown` (`@omnitron-dev/prism/components` ve `content-renderer` içinde) sözdizimi vurgulama ekler; `MarkdownView` **yalnızca** `@omnitron-dev/prism/components/markdown-view` alt yolundan dışa aktarılır (`@omnitron-dev/prism/components` içinden değil) ve dilbilgisi vurgulaması olmadan temizlenmiş (sanitized) Markdown + HTML işler; her ikisi de tembel KaTeX için `math` kabul eder |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçici veri kümesini yüklemeden bir setten tek bir emoji gösterir (bağımsız alt yol `@omnitron-dev/prism/components/emoji`; Twemoji SVG hata durumu her `native` glif için yalıtılmış kalır) |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından da kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak yüklenemediğinde yedek simgeye düşen `<Image>` bileşeni |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içinde gösterilen uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcısı olmayan snackbar — üzerinde `<PrismProvider>` bulunmayan yüzeyler için |
| `CustomPopover` | `{ … }` | `usePopover()` hook'unun üzerine kurulduğu popover bileşeni |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayısı gösteren üst üste bindirilmiş avatar grubu |

### Grafikler {#charts}

| Bileşen | İmza | Ne işe yarar |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Grafiklerden bağımsız olarak da kullanılabilen gösterge (legend) satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik biçiminde yükleme iskeleti |

### Gezinme iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`, gezinme API'sini oluşturur ve yukarıda belgelenmiştir. Bunların bir araya getirildiği parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir projenin dört ön ayarın kapsamadığı özel bir gezinme yapısı kurabilmesi için dışa aktarılmıştır. Yalnızca bu durumda bunlara başvurun; erişilebilirlik davranışını ön ayarlar taşır.

### Diğer yerlerde {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` kendi sayfalarına sahiptir: [Haritalar](./maps.md). `Field.*` girdi bileşenleri ise [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tiplenmiş belge → React yolu ekler (ve Mermaid dışı motorları kaynak blokları olarak tutarken Mermaid'i yüklemeden önce yalnızca katı metin tabanlı akış şemalarını kabul etmek için `embeddedMedia?: 'inline' | 'text'` seçeneğini destekleyen bağımsız `ResearchDiagram` bileşenini dışa aktarır). `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapaları, uyarı kutuları, sekmeler, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hattını ve tanılama bilgilerini döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için bir `mermaid` kod bloğu ve kayıtlı bir bileşen (widget) için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` ile birlikte `:::tabs` yönerge sözdizimini kullanın. Özel bileşenler (widget'lar), açık sürümlü prop doğrulamasına sahip sıradan, barındırıcıya ait React bileşenleridir. Kaynak; JavaScript içe aktaramaz, bileşen kaydedemez veya erişim izni veremez. Kayıt defterleri işlem geneli duruma değil, her bir belgeye aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini de sunar; mevcut genel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar kaynak tanılama bilgileriyle birlikte etkisiz (inert) kalır. Desteklenmeyen diyagram motorları kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven devre dışı bırakılmış şekilde ve genişletme/boyut sınırlarıyla çalışır. Mermaid kaynağı işleyici (renderer) yapılandırmasını değiştiremez; işlenen SVG temizlenir ve sayfaya belge kontrollü CSS eklemeden yerleşim stillerini koruyarak yalıtılmış bir SVG görüntüsü olarak gösterilir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görüntü sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınır (serialized). Diyagramlar doğal genişliklerine kadar ortalanır ve yatay kaydırmadan önce dar ekranlarda %75 oranında küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` içindeki `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` yardımcılarını yeniden kullanabilir. Açık `{#id}` başlık çapaları, ad alanlı parça bağlantıları (namespaced fragment links) ve Docusaurus tarzı bilgi kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, fazladan iki nokta üst üste içeren iç içe bilgi kutuları, eşleşmeyen düz açılışlar, kod/matematik/ham HTML içindeki bozulmamış kod blokları ve eksiksiz bir HTML yorumunun veya basit bir eşleşmiş `<div>` etiketinin hemen ardından gelen bilgi kutuları) kullanan içerikleri işlerken `sourceProfile="docusaurus"` parametresini geçirin. Güvenilmeyen veya özel mesajların işlenmesi için `@omnitron-dev/prism/components/content-renderer` içindeki `Markdown` ve `@omnitron-dev/prism/components/markdown-view` içindeki `MarkdownView`, sıradan bağlantıları tıklanabilir tutarken görsel açıklamalarını göstermek için `embeddedMedia="text"` seçeneğini destekler. Kaynak/AST/blok/kenar sınırları kabul edilen girdiyi sınırlar, **çalışma süresini değil**: Mermaid tarayıcının ana iş parçacığında çalışır. Barındırıcıya ait bileşenler (widget'lar), barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu işleyici alana özgü kanıt semantiği veya kanıt doğrulaması değil, yalnızca sunum sağlar. Değişmez revizyon kimliği, özet (digest) doğrulaması, yetkilendirme ve yayınlama sorumluluğu barındırıcıya aittir. Bilinmeyen veya başarısız olan bloklar, başarılı doğrulama gibi görünmek yerine kaynaklarını korur.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Tiptap/ProseMirror ve `ResearchDocument` ile aynı Markdown, matematik, diyagram ve bileşen (widget) sözleşmesini kullanan blok odaklı bir bilimsel düzenleyici.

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

`initialSource` bilinçli olarak yalnızca başlangıç değeridir; her tuş vuruşunda denetlenen bir dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça uzlaştırırken React `key` değerini değiştirin. `onChange`, eşzamanlı ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi gecikmeli (debounced) bir güncellemeyi beklemez. Dahili ProseMirror JSON'unu değil, döndürülen Markdown'ı kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri, çakışmalar ve işbirliği sorumluluğu barındırıcıya aittir.

| Prop | Amaç |
| ---- | ------- |
| `initialSource` | Başlangıç Markdown içeriği. Değiştirilmeyen bloklar için özgün kaynak korunur. |
| `onChange` | İşlem (transaction) anlık görüntüsü; tüm uygulamanın yeniden işlenmesini (rerender) önlemek için en son anlık görüntüyü bir ref içinde tutun. |
| `ref` | `getSnapshot()`, `focus()` ve `getCaretOffset()` (`number \| undefined`). |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluğu sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık, kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok şablonları. |
| `blockControls` | Tek bir bağlamsal blok kenar çubuğu (gutter) göster (varsayılan `true`). Gizlendiğinde klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Tema uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı bileşenler (widget'lar) ve desteklenmeyen sözdizimleri; bilimsel bir önizleme ve kaynak iletişim kutusu ile kaynağı atomik bloklar olarak korur. Bağlamsal kenar çubuğu (gutter), üzerine gelinen veya seçilen blokta ekleme ve blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı kısayolu, işaretçi kullanmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, güncel olmayan kimlikleri reddeder ve imleci taşınan paragrafın içinde korur. Her ayrık blok işlemi, bitişik yazma işlemlerinden ayrılmış bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar çubuğu bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri (spans) ve bütçeyi aşan işlemler sessizce düzleştirilmez veya kırpılmaz, reddedilir; bir ProseMirror filtresi bir belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası yükseltir ve kullanıcının girdisini bozmadan iletişim kutusunu açık tutar.

Dokunulmamış bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen desteklenen bloklar Markdown kaçış karakterleriyle serileştirilir. Bu, her düzenlemeden sonra birebir bayt koruması iddiası **değildir**: HTML pano aktarımı sıradan Markdown'ı kurallı (canonical) biçime dönüştürebilir. Formül atomları, opak bilimsel kaynak ve desteklenen biçimlendirmeler korunur. Referans tarzı bağlantılar, hizalanmış tablolar ve bilinmeyen yapılar, yıkıcı bir şekilde yakınsanmak yerine kaynak blokları olarak kalır. Oturum blok kimlikleri kararlı yayın veya atıf kimlikleri değildir; değişmez sürüm kimliğini ve kaynak konum belirleyicilerini uygulamanın modelinde tutun.

Bilimsel önizlemeler görünüm alanının (viewport) yakınında etkinleştirilir. React, her işlem için üst belgeyi yeniden işlemez (rerender); değişmeyen blokların serileştirmesi değişmez ProseMirror düğümüne göre önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belgeyle orantılı maliyetlere sahiptir ve React düğüm görünümlerinin de bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı olarak ölçün; sabit zamanlı düzenleme veya keyfi belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tiplenmiş bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli, React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki, sıralı ve adlandırılmış girdi ile çıktı görünümlerine sahip birinci sınıf bir düğümdür; ilgisiz ikili kenarlara düzleştirilmez.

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

Bileşen, ilişkiyi onaylamaz (certify). İlişkinin bir atıf, hipotez, türetme veya başka bir ilişkiyi temsil edip etmediğini barındırıcı belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan (dangling) referansları reddeder. Varlık ve ilişki kimliklerinin bağımsız ad alanları vardır.

| Prop | Amaç |
| ---- | ------- |
| `data` | Varlıkları ve ilişkileri içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılama bilgileri. |
| `onSelect` | Seçimi temizleme dahil olmak üzere varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrasındaki görsel koordinatlar; anlamsal bir grafik mutasyonu değildir. |
| `renderDetails` | Seçilen nesne için barındırıcı denetçisi (inspector). |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki tuval alanı cinsinden minimum boşluk; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimi cinsinden satır kaydırma öncesi maksimum etiket genişliği; varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita aynı seçimi paylaşır. Genişletme denetimi, seçimi ve yerleşimi korurken iletişim kutusunun erişilebilir adını görünür grafik başlığından (`aria-labelledby`) alan erişilebilir bir tam ekran çalışma alanı açar; Escape veya Daralt iletişim kutusunu kapatır ve klavye odağını genişletme düğmesine geri yükler (`labels.title`, `labels.expand` ve `labels.collapse` bu denetimleri yerelleştirir). Klavyeyle erişilebilen dizin denetimleri ve bir liste görünümü, uzamsal gezinmeye alternatifler sunar. Sınırlı bir komşuluk (bounded neighbourhood), bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü, hariç tutulan ilişkileri açıkça bildirir. Büyük bir grafik, kullanıcının bir komşuluk seçtiği bir dizinle başlar; bu görünümde bir kenarın bulunmaması, ilişkinin olmadığı anlamına gelmez. Yalnızca yetkili verileri aktarın: bu sunum bütçesi bir erişim denetimi, depolama sınırı veya sunucu tarafı sayfalama yerine geçen bir mekanizma değildir. Varsayılan ızgara nedensel bir sıralama değil, deterministik bir başlangıç yerleşimidir. Koordinat sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri ölçülmüş tek bir yerleştirme katmanını paylaşır. Yinelenen katılımcılar dahil her sıralı görünüm, tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri alt satıra kaydırır ve kutuları diğer etiketlerden ve düğümlerden uzak olacak şekilde yerleştirir. Kaydırılan etiketlerin kendi yol orta noktalarına uzanan noktalı bir kılavuz çizgisi vardır. Yerleştirme, ölçülen geometri için deterministiktir; küresel olarak minimal bir yerleşim iddiasında bulunmaz veya konum aracılığıyla anlamsal öncelik kodlamaz.

Yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde bileşen yerleştirmeyi yeniden hesaplar. Kaydırma (pan) ve yakınlaştırma (zoom) aynı dünya geometrisini dönüştürür. Sığdırma denetimi düğüm sınırlarının dışındaki etiketleri de içerir; sonraki düzenlemeler kullanıcının görünüm alanını (viewport) korur. Kabul edilen tüm kenarlar bağlı (mounted) kalır; böylece görünüm alanı kırpması (viewport culling) rolleri sessizce atamaz veya yerleşimlerini değiştiremez. `visibleBudget` yine de kabul edilen gelişim (incidence) projeksiyonunu sınırlar. İlişkisini ve tam sıralı bağlantı noktası (port) listesini incelemek için bir çizgi seçin; aranabilir dizin bir klavye alternatifi olarak kalır. Odağı korurken iç içe komşuluk gezinmesini (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) yönetmek için `@omnitron-dev/prism/components/knowledge-graph` içindeki `useKnowledgeNavigation` kancasını kullanın.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, ikinci bir uyumsuz belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sunar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sağlar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri kendiliğinden daha hızlı değildir. Seçilen yaklaşım, Prism'in barındırıcıya ait MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında bir arada tutar. İşlem (transaction) abonelikleri ve izole React işlemesi, Tiptap'in [performans kılavuzu](https://tiptap.dev/docs/guides/performance) doğrultusunda şekillendirilmiştir.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. Kararlı düğüm bileşenleri, belleğe alınmış (memoized) projeksiyonlar ve sınırlandırılmış görünümler, React Flow'un [performans kılavuzu](https://reactflow.dev/learn/advanced-use/performance) doğrultusunda tasarlanmıştır. Gerçek ölçek ölçüldükten sonra toplu genel görünümler için Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri barındırıcı düzeyinde olası seçenekler olmaya devam eder. Mevcut bileşen, sınırsız bir milyon düğümlü tuval ya da anlamsal bir çıkarım motoru değildir. Her iki bileşen de uygulamaya ait etiketleri, verileri, politikaları ve uzantı kayıtlarını destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık Tiptap/ProseMirror çekirdeği üzerinde bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, alana özgü anlamsal komutlar ve kanıt doğrulama açık barındırıcı protokolleri gerektirir ve blok denetimleri tarafından zımnen sağlanmaz. Tarayıcı kabul paketi; gerçek sürükleme, klavye ile hareket, dar koyu temalı düzenler, erişilebilirlik ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği, beforeinput ile animasyon karesi arasındaki zamanlamaları kaydeder; bunlar yerel tanılama ölçümleridir, saha INP değeri veya en hızlı düzenleyici iddiası değildir.

### Dışa aktarılan ek bileşenler {#additional-exported-components}

| Bileşen / yardımcı | Giriş noktası | Amaç |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Aranabilir emoji seçici (~80 kB gz veri kümesi; rota kapsamlı tutmak için alt yolu üzerinden içe aktarın) |
| `<Emoji>` | `@omnitron-dev/prism/components/emoji` | Seçici arama kataloğu olmadan tek emoji glifi işleyicisi |
| `<MarkdownView>` | `@omnitron-dev/prism/components/markdown-view` | Sözdizimi vurgulama gramerleri olmadan sterilize edilmiş Markdown + HTML işleyicisi (tembel yüklenen KaTeX için `math` destekler) |
| `<ImageAction>` / `<Image>` / `<ImageWithDefault>` | `@omnitron-dev/prism/components/image` | En-boy oranlı görseller ve erişilebilir avatar/afiş eylem düğmeleri (`CameraIcon`, `dimEmpty`, `dragging`) |
| `FieldUpload` / `FieldUploadBox` / `FieldUploadAvatar` | `@omnitron-dev/prism/components/field/upload` | Tarih/saat seçicileri veya düzenleyici paketleri olmadan izole dosya yükleme form alanları |
| `mobileDialogSheetSx` | `@omnitron-dev/prism/components/confirm-dialog` | `<Dialog scroll="paper">` için `sm` altında yeniden kullanılabilir mobil alt sayfa (bottom-sheet) stilleri |
| `multilineChipSx` | `@omnitron-dev/prism/ui` | Simgeleri/silme denetimlerini küçültmeden boşluksuz uzun etiketleri alt satıra sarmak için isteğe bağlı chip stil yardımcısı |
| `<ResearchDiagram>` | `@omnitron-dev/prism/components/research` | `embeddedMedia="text"` metin akış şeması izin listesine sahip tek başına Mermaid diyagram bloğu |
| `placeMapLabels` / `placeMapLabelsOnMap` | `@omnitron-dev/prism/components/map` | MapLibre denetimlerinin etrafında öncelik sıralı, çakışmayan harita etiketi yerleşimi |
| `<TipTapRenderer>` / `registerTipTapNode` | `@omnitron-dev/prism/components/tiptap-renderer` | Düzenleyici bağımlılıkları olmadan salt okunur yapılandırılmış TipTap gösterimi |
| `<ComparisonScale>` | `@omnitron-dev/prism/components/table` | Belirgin SVG şekilleriyle erişilebilir, ortak aralıklı sayısal karşılaştırma tablosu |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Odak koruma özellikli, erişilebilir opak imleçli sayfalandırma çubuğu (`first`, `previous`, `next`, `pending`, `labels`, `status`) |
| `formatCoinAmount` / `formatDecimalString` / `toScaledInteger` / `fromScaledInteger` | `@omnitron-dev/prism/utils/format-crypto` | Sunucudan bağımsız kesin ondalık ve coin tutarı biçimlendirme yardımcıları (`COIN_DISPLAY_DECIMALS`, `COIN_WIRE_DECIMALS`, `getCoinDecimals`, `getCoinWireDecimals`, `sumDecimalStrings`, `subtractDecimalStrings`, `formatCoinAmountList`) |
| `createUpdateMonitor` | `@omnitron-dev/prism/update-monitor` | React veya MUI olmadan sunucudan bağımsız güncelleme izleyicisi fabrikası |
| `<Rail>` | `@omnitron-dev/prism/components` | Duyarlı `itemWidth` ve üzerine gelme duyarlı kaydırma oklarına sahip, CSS scroll-snap destekli yatay öğe rayı |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | `<time>` ipucuyla `later` → `soon` → `urgent` → `overdue` arasında geçiş yapan yerel ayar duyarlı geri sayım durum çipi |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Düzeni koruyan yükleme durumuna sahip, daraltılabilir `tile`/`banner`/`compact` yerleşim yuvası |
| `useAccordion` | `@omnitron-dev/prism/components` | Kontrollü/kontrolsüz akordeon durum yardımcısı |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Programatik sınır tetikleyicisi ve yığın çerçevesi ayrıştırma yardımcıları |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Markdown spoiler eklentisi ve HTML↔Markdown dönüştürme yardımcıları |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Özelleştirilebilir TipTap araç çubuğu temel bileşenleri ve uzantıları |

## İsteğe bağlı bileşen içe aktarımları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları üzerinden içe aktarır. Yayımlanan derlemede her giriş hem JavaScript hem de tür bildirimlerini içerir; böylece uygulamalar, haritaları veya zengin metin düzenleyicilerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/admin-filters/admin-data-table`, `@omnitron-dev/prism/components/admin-filters/status-chip`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/editor/plain`, `@omnitron-dev/prism/components/emoji`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/field/upload`, `@omnitron-dev/prism/components/image`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/markdown-view`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`, `@omnitron-dev/prism/components/tiptap-renderer` (ayrıca `content-renderer`, `knowledge-graph`, `map`, `research` ve `research-editor` için özel `*/styles.css` stil sayfası alt yolları).

`PrismProvider` ve temel kancaları için `@omnitron-dev/prism/core` (veya `stylis-plugin-rtl` olmadan sabit LTR uygulamalar için `@omnitron-dev/prism/core/ltr`), hafif MUI v9 temel bileşenleri ve `PrismDatePicker` için `@omnitron-dev/prism/ui`, düzen bileşimi için `@omnitron-dev/prism/layouts`, depolar için `@omnitron-dev/prism/state`, RPC ve kimlik doğrulama korumaları için `@omnitron-dev/prism/netron` ve istemci arayüzü bağımlılıklarından kaçınırken sunucudan bağımsız `@omnitron-dev/prism/update-monitor` / `@omnitron-dev/prism/utils/format-crypto` / `@omnitron-dev/prism/http` kullanın. Kök barrel dosyası uyumluluğunu korur, ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı bir kontrol sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulmuş tam sayfa bileşimleri
- [Düzenler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema odaklı formlar
- [Kancalar kataloğu](./hooks-catalog.md) — tüm 55 React kancası
- [Tema](./theme.md) — renkler, tipografi, koyu mod
