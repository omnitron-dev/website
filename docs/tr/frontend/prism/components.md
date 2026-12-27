---
sidebar_position: 2
id: "tr/frontend/prism/components"
slug: "/tr/docs/frontend/prism/components"
title: "Bileşen kataloğu"
description: "Prism içindeki widget'lar için bileşen bazlı başvuru kaynağı."
locale: "tr"
canonicalId: "frontend/prism/components"
canonicalSha256: "ad7d30b82411651b"
---

# Bileşen kataloğu {#components-catalog}

Bir görev seçin, örneği deneyin ve TypeScript kodunu incelemek için **Source code** bölümünü açın.
Bu başvuru kaynağı JavaScript devre dışı bırakıldığında da erişilebilir kalır.

| Görev | Git |
| --- | --- |
| Bir hatayı açıklayın veya ilerlemeyi gösterin | [Durum ve geri bildirim](#status--feedback) |
| Taslağı kaybetmeden yeniden yükleme sunun | [Güncelleme bildirimleri](#update-notices) |
| Kayıtları sunun | [Veri görüntüleme](#data-display) |
| Ekranlar arasında geçiş yapın | [Gezinme](#navigation) |
| Girdi toplayın | [Formlar](#input--form) |
| Bir sayfayı düzenleyin | [Yerleşim yardımcıları](#layout--utility) veya [sayfa yerleşimleri](./layouts.md) |
| Bir belge çalışma alanı oluşturun | [Belge yerleşimi](#doclayout) veya [araştırma çalışma alanları](./research.md) |

Eksiksiz ekran bölümleri için [blokları](./blocks.md) kullanın.
Bir bileşeni entegre etmeden önce [içe aktarmaları](#per-component-subpaths) ve [klavye davranışını](#accessibility--across-the-catalog) kontrol edin.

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
| ---- | --- | ---------- | ------ |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Simge ve rengi belirler |
| `title` | `ReactNode` | — | Kalın başlangıç satırı |
| `onClose` | `() => void` | — | Kapatma düğmesini render eder |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Görsel ağırlık |
| `icon` | `ReactNode \| false` | (türetilir) | Geçersiz kılın (veya gizlemek için `false`) |
| `closable` | `boolean` | `false` | Kapatma düğmesini göster |

**`<FormAlert>`**, **satır içi** form hataları için kanonik yüzeydir; toast/snackbar geçici arka plan olayları için ayrılmıştır. Varsayılan olarak `severity="error"` değerini alır; mesajı **children** olarak geçirin (`error` prop'u yoktur). `react-hook-form` ile birlikte kullanın:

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

Yeni bir derleme geldiğinde düzenleyiciyi mount edilmiş halde tutun. Uygulama başına bir izleyici oluşturun ve bildirimini yönlendiricinin (router) üzerinde render edin. Okuyucu uygulamanıza aittir. Bu örnekte sunucu `/build.json` adresinde `{ "version": "…" }` yayınlar ve HTML eşleşen bir `<meta name="build">` içerir.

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

Yukarıdaki okuyucu yalnızca derleme kimliklerini karşılaştırır. Bakım için, bekletmeyi açıkça yetkilendiren veya sonlandıran güvenilir bir durum uç noktası kullanın. Engelleyici bir yanıtı etkinleştirmeden önce her durumun nasıl görüntüleneceğine karar verin.

| Anlık Görüntü | Kullanıcının gördüğü | Ne zaman değişir |
| --- | --- | --- |
| `current` | Bildirim yok | İlk okumadan önceki başlangıç sunucu anlık görüntüsüdür. |
| `scheduled` | Engelleyici olmayan bir duyuru | Milisaniye cinsinden isteğe bağlı `checkAt` yeni bir okuma ister. Bu zamana ulaşılması tek başına bir bekletme başlatamaz. |
| `holding` | Zorunlu bir `title` içeren modal | Doğrulanmış bir durum veya kimliği doğrulanmış bir bakım reddinin ardından `updates.hold(data)` çağrısı. |
| `unconfirmed` | Engelleyici bildirim açık kalır | Bekletme sırasında bir okuma başarısız oldu veya bağlantı koptu. `updates.refresh()` sunun. |
| `available` / `load-error` | Sağladığınız eylemi içeren engelleyici olmayan bir bildirim | Farklı bir derleme veya Vite ön yükleme hatası. Tek başına bir kaynak hatası güncellemeyi kanıtlayamaz. |

`useUpdateMonitor`, gözlemciyi kendi bileşeniyle birlikte başlatır ve serbest bırakır. Varsayılan aralıklar normalde 60 saniye, engellendiğinde ise 5 saniyedir. Okumalar 5 saniye sonra zaman aşımına uğrar. Gizli veya çevrimdışı sekmeler yoklamayı durdurur ve geri dönüldüğünde tekrar kontrol eder. Tek başına başarısız bir okuma bekletmeyi kaldıramaz. Formu modalın arkasında mount edilmiş halde tutun. Escape ve arka plan (backdrop) tıklamaları modalı kapatamaz. İzleyici hiçbir zaman sekmeyi yeniden yüklemez veya bir kullanıcı işlemini yeniden denemez. [Console'un başarısız bir rotayı nasıl ele aldığını görün](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="tr" />

Geçici genel bildirimler. `<PrismProvider>` tarafından bir kez mount edilir; her yerden tetiklenebilir:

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
| ---- | --- | ---------- |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` ayrıca `success` / `error` / `warning` / `info` / `close` kısayollarını da sunar. Maksimum yığın sayısı provider düzeyinde (`maxSnackbars`) yapılandırılır.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="tr" />

`<ConfirmDialog>` kontrollü bir bileşendir — `open` / `onClose` / `onConfirm` prop'larını bağlayın (`useConfirmDialog` hook'u yoktur):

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

`onConfirm` asenkron olabilir — çözümlenirken bir döndürücü (spinner) göstermek için `loading` geçirin. Bir `<DeleteDialog>` ön ayarı da dışa aktarılır.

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

Prism tema entegrasyonuna sahip standart MUI ipucu. Tek bir alt öğeyi sarın (fragment değil).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="tr" />

Tam görünüm alanı yükleme çubuğu — tipik kullanımı Suspense fallback'idir:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Bir portal üzerinden render etmek için `portal` geçirin veya `slots.progress` / `slotProps.progress` aracılığıyla ilerleme göstergesini geçersiz kılın. `SplashScreen` (markalı tam ekran) ve `Spinner` (satır içi) da dışa aktarılır.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="tr" />

Veri yüklenirken animasyonlu yer tutucu.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>`, MUI'nin Skeleton bileşenini (`variant`: `text` / `circular` / `rectangular`) sarar. Bileşik yer tutucular için özel `<CardSkeleton>` ve `<TableSkeleton>` dışa aktarımlarını kullanın.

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

Hem `illustration` hem de `icon` bir `ReactNode` alır (yerleşik adlandırılmış illüstrasyonlar yoktur). `icon` dairesel renkli bir sarmalayıcı içinde render edilir; `illustration` olduğu gibi render edilir. `SearchEmptyContent` ve `LoadingEmptyContent` hazır varyantlardır.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="tr" />

`fallback` tek bir `FallbackProps` nesnesi alır (`{ error, errorInfo, parsedStack, resetErrorBoundary }`):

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

Senkron render hatalarını yakalar. Asenkron / olay işleyici hatalarını yakalamaz — bunlar genel pencere hata işleyicilerinden geçer. Yerleşik hata ekranını (geliştirme modu yığın ayrıntılarıyla birlikte) kullanmak için `fallback` prop'unu atlayın.

Outlet çevresine bir rota sınırı yerleştirin ve kalıcı düzenleyicileri bunun dışında tutun. Yeni bir `resetKeys` değeri hataya neden olursa, sınır fallback'i bir kez gösterir. Anahtarlardaki sonraki bir değişiklik, halihazırda görünür olan bir fallback'i sıfırlar. Bu, aynı güncelleme sırasında başarısız olan rotanın yeniden denenmesini önler.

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

Doğrusal ve dairesel varyantlar; belirli (determinate) ve belirsiz (indeterminate) modlar. (Tek bir `<Progress>` dışa aktarımı yoktur — ilgili bileşeni seçin.)

`CountdownRing` bir süre için değil, bir **bitiş zamanına** (`Date` veya ISO dizesi) doğru geri sayar: bir süre zamanlayıcısının yanlış hesapladığı yeniden mount etme ve arka plana alınan sekme durumlarında da doğru çalışmaya devam eder. `totalMs` yalnızca dolu kesir için paydadır — atlanırsa halka dolu başlar. `warningThresholdMs` değerinin altında `warningColor` rengine, bitiş zamanı geçtikten sonra ise `expiredColor` rengine geçer.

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

`StatCard`, `label` ve `value` (her ikisi de zorunludur) ile birlikte `change` (yön göstergesiyle render edilen bir yüzde), `icon`, `color`, `subtitle` ve `loading` proplarını alır. `Omit<CardProps, 'children'>` türünü genişlettiği için `title` geçerli bir proptur (`Card` bileşeninden miras alınır), ancak bu istatistik değerini değil *kart başlığını* ifade eder. `title` ve `total` verilen bir kart, altında boş bir istatistik bulunan bir başlık render eder; bu nedenle yanlış prop çifti ilk bakışta bozuk görünmez.

| Prop | Tür | Varsayılan | Notlar |
| ---- | ---- | ------- | ----- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Görsel ağırlık |
| `title` | `ReactNode` | — | Kart üstbilgi başlığı |
| `subheader` | `ReactNode` | — | Kart üstbilgi alt başlığı |
| `headerAction` | `ReactNode` | — | Sağ üst başlık alanı |
| `actions` | `ReactNode` | — | Altbilgi eylemler satırı |
| `disablePadding` | `boolean` | `false` | İçerik iç boşluğunu (padding) kaldır |

Card, MUI'nin `Card` bileşenini genişletir; dolayısıyla MUI propları (`onClick`, `elevation`, `sx`, …) doğrudan iletilir. `CardSection` ve `StatCard` da dışa aktarılır. Kartlar genellikle bir `<Grid>` içinde düzenlenir — `<Card>` tek başına yerleşim (layout) yönetmez.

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
| `src` | `string` | — | Görsel URL'si; başarısız olursa baş harflere düşer |
| `name` | `string` | — | Baş harfler + alt metni için kullanılır |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Durum göstergesi noktası |
| `badge` | `ReactNode` | — | Köşe rozeti (ör. sayı) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

Yedek gösterim **belirlenimcidir (deterministic)** — aynı ad her zaman aynı renk ve baş harfleri üretir, böylece kullanıcılar fotoğrafları olmasa bile görsel olarak ayırt edilebilir.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="tr" />

`<Badge>`, MUI Badge bileşenini sarmalar (`badgeContent` / `variant="dot"` kullanın). Sayı gösterimi için (`count` / `max` ile) `<CountBadge>` yardımcısı daha ergonomiktir; `<StatusDot>` ise tek başına bir durum noktası render eder:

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

`max`, görüntülenen değeri `+` sonekiyle sınırlar (`99+`); `variant="dot"` sayı olmadan renkli bir nokta gösterir.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="tr" />

Alt düzey tablo bileşenidir. Çoğu uygulama tablosu için filtreleme, sıralama, sayfalama ve satır eylemleri ekleyen [`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) veya (`components/admin-filters` içinden yeniden dışa aktarılan) `<AdminDataTable>` bileşenini tercih edin.

`<Table>` yapılandırma odaklıdır — `columns` + `data` proplarını geçin (MUI tarzı `<TableRow>` / `<TableCell>` bileşimi değildir):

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

Prism 0.4.13 sürümünden itibaren, her kaydı tanımlayan sütunda `rowHeader: true` ayarlayın. Bu sütunun hücreleri yerel satır başlıklarına dönüşür; böylece ekran okuyucu başka bir sütundaki bir ölçümü okurken kaydı tanımlayabilir.
Bileşen ayrıca `selectable`, `sortable`, `paginated` ve `loading` proplarını da destekler (bkz. `TableProps`). Hem `Table` hem de `AdminDataTable`, yerelleştirilebilir `scrollLabel` özelliğine sahip, sınırlandırılmış ve klavyeyle odaklanabilir bir `TableViewport` kullanır. Sayfalama, kaydırma bölgesinin dışında kalır ve kapsayıcı genişliğine uyum sağlar; `maxHeight` satırları sınırlar. Yapışkan (sticky) üstbilgi hücreleri opak bir tema yüzeyi kullanır. `onRowClick` içeren satırlar, satırın kendisi odaklandığında Enter ve Space tuşlarını kabul eder; iç içe geçmiş kontrollerden gelen klavye olayları özgün davranışlarını korur.

Okunabilir sütunlar için `TableColumn.minWidth` veya tablonun `sx` propunu kullanın. `AdminDataTable`, tablo için `minWidth` ve tekil sütunlar için `ColumnDef.minWidth` kabul eder. Bileşenlerden oluşan bir MUI tablosu için aynı viewport'u doğrudan yeniden kullanın:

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

`useChart`, geçersiz kılmalarınızı Prism temalı varsayılanlarla (renkler, kılavuz çizgileri, araç ipuçları, yazı tipleri) birleştirir. Ham ApexCharts seçeneklerini doğrudan iletmek yerine her zaman bu hook üzerinden geçin — tema tutarlılığını korur.

Bağımsız `components/chart` giriş noktası, grafikleri uygulamanın ana bileşen barrel dosyasının dışında tutar. Çizim kütüphanesi tembel (lazy) yüklenir. Sayısal yükseklik değerleri yükleme sırasında grafik alanını rezerve eder; sarmalayıcı flex/grid çalışma alanları içinde küçülebilir. Araç ipuçları ve göstergeler (legend), özel CSS değişkeni önekleri dahil olmak üzere etkin temayı devralır. `prefers-reduced-motion`, çağıran taraf etkinleştirse bile animasyonları devre dışı bırakır.

Operasyonel zaman serileri için düz çizgiler, açık birimler ve yerel/UTC zaman etiketleri kullanın. `{ x, y: null }` eksik örnekleri temsil eder; bunun yerine sıfır koymayın veya uzun boşlukları birleştirmeyin. Kesin değerlerin önemli olduğu durumlarda erişilebilir bir ad (`role="img"`, `aria-label`) ve tablo biçiminde bir alternatif sağlayın. Seçim kontrolleri, görselin dışında yer alan sıradan, klavyeyle çalıştırılabilir düğmeler olmalıdır. `ChartLegends` uzun etiketleri alt satıra sarar.

Desteklenen `type` değerleri: `line`, `area`, `bar`, `pie`, `donut`, `radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`, `boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`, `treemap`. (`column` türü yoktur — bunun yerine `bar` kullanın.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="tr" />

Slaytlar **children** olarak geçirilir (bir `slides` dizi propu olarak değil):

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

Açık/indeks durumunu `useLightbox` ile yönetin, ardından `getLightboxProps()` çıktısını (`slides` dizisi alan) `<Lightbox>` bileşenine spread edin. `controller` propu yoktur:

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

Klavye ile gezinme (ok tuşları, Esc), yakınlaştırma kontrolleri, küçük resimler, sayaç, isteğe bağlı indirme/paylaşma düğmeleri.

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

Eklenen özellikler: `ratio` aracılığıyla en-boy oranı kapsayıcısı (düzen kayması olmadan), hata durumunda yedek (`fallbackSrc` URL'si veya `fallback` ReactNode), varsayılan olarak tembel yükleme (`disableLazy` ile devre dışı bırakılabilir) ve isteğe bağlı bir yükleme `placeholder`'ı. (Prop adı `aspectRatio` değil `ratio`'dur.)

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

Her etiket `{ id, name, slug, postCount, … }` biçimindedir; etiket bulutu, etiketleri `postCount` değeriyle orantılı olarak boyutlandırır. `variant="list"` ise bunun yerine sıralı bir liste render eder. `onTagClick` tam etiket nesnesini alır.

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
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | Gezinme yolu bağlantıları |
| `heading` | `string` | — | Bağlantıların üzerindeki sayfa başlığı |
| `activeLast` | `boolean` | `false` | Son öğeyi tıklanabilir tut |
| `backHref` | `string` | — | Başlıktan önce geri oku gösterir |
| `action` | `ReactNode` | — | Sağ taraftaki eylem yuvası |
| `linkComponent` | `ElementType` | — | İstemci tarafı gezinme için yönlendirici `Link` bileşeni |

İçerik haritası (breadcrumb) bağlantılarını istemci tarafında tutmak için
`linkComponent` (ör. react-router'ın `Link` bileşeni) geçirin. Üst düzey öğelere gerçek hedefler verin ve mevcut sayfayı `href` olmadan bırakın. Mevcut sayfa `aria-current="page"` ile duyurulur. Bu site, hidrasyon öncesinde etkin temada her iki düzeyin de okunabilir kalmasını sağlayan Prism düzeltmesini içerir.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="tr" />

Açılır menü. `<IconButton>` veya herhangi bir tetikleyici ile eşleşir:

`<Menu>` yapılandırma odaklıdır — `items` (`MenuItemDef[]`) geçirin ve
açık/bağlantı noktası durumunu `useMenu` hook'u ile yönetin. `<MenuItem>` /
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
Sağ tık menüleri için bir `<ContextMenu>` varyantı da dışa aktarılır.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="tr" />

Derin gezinme yapısına sahip siteler için çok sütunlu açılır menü.
Yapılandırma odaklıdır — bir `data` dizisi geçirin (`<MegaMenuColumn>` alt
bileşeni yoktur). `MegaMenu` (otomatik) veya açıkça belirtilen
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile` varyantlarını
kullanın:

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
`to` + `linkComponent` üzerinden gezinir; `icon` bir `ReactNode` değeridir.
`<NavCardGrid>`, sabit bir `columns` sayısı yerine `minTileWidth` değerine
göre otomatik olarak satır kaydırır:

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

Bir `data` prop'u ile yönlendirilir — her biri isteğe bağlı bir `subheader`
ve bir `items` dizisi içeren bölümlerden oluşan bir dizi (etkin durum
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
açıkça belirtilen yerleşim varyantlarıdır.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="tr" />

Sayfa üstü yükleme çubuğu — rota geçişleri sırasında gösterilir. Yönlendiriciden
mevcut `pathname` (ve isteğe bağlı olarak `search`) değerini iletin; bunlar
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

Varsayılan olarak yataydır; dikey bir yan adım göstergesi için
`orientation="vertical"` geçirin. `StepperActions` + `useStepper`,
ileri/geri/sıfırlama bağlantılarını karşılar.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="tr" />

Ayrı bir `<Tab>` bileşeni yoktur. `{ value, label, content }` öğelerinden
oluşan bir `tabs` dizisi geçirin ya da `<TabPanel>` alt bileşenlerini
birleştirin — `<Tabs>`, her panelin `value` / `label` değerinden sekme
şeridini oluşturur ve etkin olanı işler. `onChange` doğrudan yeni değeri alır.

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
sizin için yönetir.

Kontrolsüz sekmeler, etkin bir öğeyi seçer. Tüm öğeler devre dışı bırakılmışsa
etkin bir panel olmaz. Salt okunur bir önizleme veya hidrasyonu bekleyen bir
görünüm için seçimi kontrollü `value` ve `onChange` durumunda tutun.
`disabled` girişi engellerken seçili içerik okunabilir kalır; ardından
sekmeleri etkinleştirmek bu seçimi korur.

Tek tek kapatılabilir sekmeler için her öğede `closable: true` ayarlayın ve
`onClose(value)` sağlayın. Kapatma simgesi o sekmenin bir parçasıdır ve sekme
odaktayken **Delete** tuşu kapatma isteği gönderir. Kapatmaya tıklamak etkin
olmayan bir sekmeyi seçmez. `closeDisabled`, seçimi kullanılabilir bırakırken
kapatmayı askıya alır; `closeLabel` yerelleştirilmiş bir erişilebilir ad
sağlar. Aynı seçenekler `TabPanel` alt bileşenlerinde de çalışır. Kapatma
bir istektir: onaylama ve kaldırma işlemlerinin yanı sıra kontrollü modda
seçim de çağırana aittir. Kaldırmadan sonra odak bir sonraki kullanılabilir
sekmeye veya son sekme kapatıldığında bir önceki sekmeye geçer. Tüm sekmeler
kaldırıldığında çağıran, odaklanmayı oluşturma denetimine veya başka bir
mantıksal sonraki eyleme taşımalıdır. Varsayılan sekmeler kapatılamaz olarak kalır.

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

İçeriği `<ScrollSpyProvider>` ile sarmalayın, izlenen her bölgeyi
`<ScrollSpySection id="…">` ile işaretleyin ve kendi gezinme bileşeninizi
yönlendirmek için `useScrollSpy()` hook'undan (`activeId`) görünümdeki
bölümü okuyun. Hepsi bir arada `<ScrollSpy items={…}>` gezinme aracı yoktur:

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

`activeId` aracılığıyla hangi bölümün görünümde olduğunu izler. Belge
sayfaları tarafından kullanılır.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="tr" />

Rota her değiştiğinde pencereyi en üste kaydırır — yönlendiriciden mevcut
`pathname` değerini geçirin:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Bu, gezinmede kaydırmayı sıfırlar — yüzen bir "başa dön" düğmesi değildir.
Bunun için `useBackToTop` hook'una bakın.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="tr" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Yerel kaydırmanın tarayıcılar arası stillendirilmesi. Hassas bir işaretçide
kaydırma çubuğu tutamacı boştayken saydamdır ve kapsayıcı üzerine gelindiğinde
veya içinde klavye odağı olduğunda görünür. Görünürlük, kaydırma alanının
boyutunu değiştirmez. Dokunmatik giriş ve zorunlu renkler modu yerel
denetimleri keşfedilebilir tutar.

`autoHide` varsayılan olarak `true` değerindedir; kalıcı bir tutamaç için
`autoHide={false}` ayarlayın. `hideScrollbar`, kaydırmayı korurken çubuğu
açıkça gizlemeye devam eder. Paylaşılan CSS temeli, iç içe taşma bölgelerine
aynı davranışı kazandırır.

## Girdi ve form {#input--form}

### `Field` (ad alanı: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="tr" />

`Field`, react-hook-form ile entegre girdilerden oluşan bir **ad alanıdır**;
tek bir çok biçimli `<Field>` öğesi yerine `<Field.Text>`, `<Field.Select>`,
`<Field.Number>` vb. bileşenleri kullanırsınız. Her alan, çevresindeki
react-hook-form `FormProvider` içinden `name` aracılığıyla veri okur:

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
| ---- | --- | ------ |
| `name` | `string` | react-hook-form alanıyla eşlenir (zorunlu) |
| `rules` | `RegisterOptions` | Alan bazında react-hook-form doğrulama kuralları |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | MUI `TextField`'dan devralınır |

Formu [`<SchemaProvider>`](./forms.md) ile sarmaladığınızda, Zod
şema mesajları alanlara aktarılır (i18n duyarlıdır); `rules` ise
alan bazında geçersiz kılma sağlar.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="tr" />

Küçük bir durum/kategori yongasıdır (HTML form `<label>` öğesi değildir). Durum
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
birleştirilen yarı saydam dolgularına göre ölçer. Gerektiğinde Prism'in genişletilmiş
ton ölçeğini kullanarak küçük metinler için en az 4.5:1 kontrast oranına sahip bir
ton seçerler. Bu davranış, ters çevrilmiş koyu mod ton rollerine sahip hazır ayarları da
kapsar. Ters çevrilmiş (`inverted`) etiketler karşılaştırma için beyaz yüzeylerini kullanır.

Renkler, temanın CSS değişkenlerine ve özel ön ekine bağlı kalır. Uygun bir tonu
olmayan düz MUI paletleri veya yalnızca tarayıcı tarafından çözümlenebilen marka
renkleri anlamsal metin rengine geri döner. `sx` sunumu geçersiz kılabilir; yüzey veya
metin rengini değiştirirken ortaya çıkan kontrastı kontrol edin. Rengin yanında yazılı
bir durum bilgisi bulundurun ve ölçeklendirilmiş görselleştirmelerin içinde okunabilir
metin boyutları kullanın.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="tr" />

Temizleme düğmeli, gecikmeli (debounced) arama girdisi:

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
bulunur. `aria-label` girdiyi yer tutucusundan bağımsız olarak adlandırır;
`clearTooltip` ise temizleme düğmesini adlandırır.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="tr" />

`<DateRangePicker>`, `useDateRangePicker` hook'u tarafından yönlendirilen bir
iletişim kutusudur — hook'un dönüş değerini üzerine yayın (tarihler Day.js
değerleridir):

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
kutusunu yerelleştirmek için `translations` geçirin. İki alanlı satır içi form olan
`<DateRangeInput>` bileşeni de dışa aktarılır.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="tr" />

"Ne kadar süre" girdileri (TTL'ler, zaman aşımları) içindir. Değer, **saniye
cinsinden** bir süredir (`null` = kalıcı/süresiz):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` bir `number | null` (saniye) değeri alır. Birim dizelerini
yerelleştirmek için `labels` geçirin.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="tr" />

Bayraklar ve arama özelliği içeren ISO 3166 ülke açılır listesi.
**Varlık içermez** — tüketici `options` listesini (ve isteğe bağlı olarak
bir `getFlagSrc` çözümleyicisini) sağlar; Prism paketinde ülke verisi
barındırmaz:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Değer / değişiklik olayları küçük harfli ISO 3166-1 alpha-2 kodudur.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="tr" />

TipTap tabanlı zengin metin düzenleyicisi ve salt okunur oluşturucu.
`toolbar` prop'u yalın bir dizi değil, bir **hazır ayar** (`'full' | 'standard' |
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

Değişiklikler düzenleyici işlemi (transaction) üzerinde senkron olarak iletilir; maliyetli kalıcı kayıt veya önizlemeleri yetkili taslakta değil, barındırıcı (host) katmanda gecikmeli (debounce) hale getirin.

Depolama biçimi TipTap'in JSON belgesidir — düzenleme/görüntüleme arasında taşınabilirdir,
tam metin araması için indekslenebilir ve ham HTML'den daha güvenlidir.
(Oluşturucu dışa aktarımı `TipTapRenderer` şeklindedir — büyük T harfine dikkat edin.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="tr" />

Kaydedilmiş TipTap belgelerini, Markdown veya HTML içeriklerini görüntülemek için özel giriş noktasını kullanın. İçerik vurgulanmış kod içeriyorsa stil sayfasını uygulama girişinde bir kez içe aktarın. Oluşturucu, aldığı içeriğe göre biçimi otomatik olarak seçer.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Prop'lar: `content`, `compact`, `className`, `sx`,
`markdownComponents` ve `routerLinkComponent` (dahili bağlantıları istemci
tarafında tutmak için yönlendirici duyarlı bir `Link` geçirin).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="tr" />

`Cmd+K` tarzı komut paleti. Açık durumunu `triggerKey` (varsayılan olarak
`'k'` + platform meta tuşu) aracılığıyla kendisi yönetir — yalnızca `actions`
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
shortcut?, onSelect }` biçimindedir. Başlık + anahtar kelimelere göre bulanık
eşleştirme (fuzzy-match) yapar; ok tuşları + Enter ile gezinilir; Esc ile kapatılır.
Kontrollü mod için `open` / `onOpenChange` geçirin.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="tr" />

Yönetim tablolarının üzerinde yer alan filtre araç çubuğu — `search`, `select`,
`multi-select`, `date-range`, `boolean`, `number-range` filtre türlerini destekler.
Durum merkezileştirilmiştir: `filters` (`FilterConfig[]`) bildirin, tek bir
`values` nesnesi tutun ve tek bir `onChange` üzerinden güncelleyin:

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
yönetim tablosu yüzeyleri için `AdminDataTable`, `StatusChip` ve `AmountCell`
bileşenlerini de dışa aktarır. (`<AdminFilters>` dışa aktarımı ve yerleşik
görünüm olarak kaydetme özelliği yoktur.) Kontroller kullanılabilir genişlik içinde
alt satıra kayar. Bir `search` filtresi boş alanı kullanmak için genişler; seçim
ve aralık kontrolleri taşmadan önce daralır. Araç çubuğu başına bir adet
gecikmeli (debounced) arama alanı kullanın.

Tarih aralıkları `<key>From` ve `<key>To`; sayısal aralıklar ise `<key>Min` ve
`<key>Max` olarak saklanır. Bir tarih aralığının güncellenmesi diğer filtre
değerlerini koruyarak her iki ucu tek bir `onChange` çağrısında yayar. Sayısal
sıfır dahil kısmi bir aralık etkin sayılır ve sıfırlanabilir. `onReset`,
barındırıcının kendi varsayılanlarını geri yüklemesini sağlar.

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

Sol/sağ bağlantıları için `width`, üst/alt bağlantıları için `height` kullanın
(hazır bir `size` prop'u yoktur). `variant` prop'u aracılığıyla sunulan varyantlar:
- `temporary` (varsayılan) — üzerine biner, arka plana tıklandığında kapanır
- `persistent` — içeriği iter
- `permanent` — her zaman görünürdür

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="tr" />

Dikey yığınlı bir içerik sarmalayıcısıdır (tutarlı bölüm `gap` değeri,
isteğe bağlı `fill`). Başlık/breadcrumb üst bilgisi **oluşturmaz** — üzerine
`<Breadcrumbs>` + bir başlık bileşeni ekleyin veya bir yerleşim kullanın.
Breadcrumb'lar için bağımsız `<Breadcrumbs>` bileşenini (yukarıdaki) kullanın:

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Sayfalar için `DocSidebar`, mevcut sayfa içindeki başlıklar için ise `DocSectionNav`
kullanın. Başka bir sekmede açılabilmesi için her sayfaya kararlı bir ID ve bir `href`
verin. Mevcut sayfa ID'sini `activeId` olarak geçirin. Yalnızca konuları gruplayan
bir bölüm için `children` sağlayın ve `href` değerini atlayın.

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

Statik bir Lumen yerleşiminde `DocSidebar`, mevcut sayfa için başlatıcıyı otomatik
olarak kaydeder. Özel bir dizin de aynı davranışı kullanabilir. Kök öğesini
kaydırılabilir bir `nav` veya `aside` öğesinin **içine** yerleştirin. Sunucu ve
istemcide kararlı bir başlık ve ilk öğe ID'si kullanın.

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
parça (fragment) hedeflerine ve okuyucunun manuel kaydırmasına saygı duyar. Sunucu
hook'u, toplayıcı bir oluşturucu olmadığında veya devre dışı bırakıldığında boş bir
nesne döndürür. Betikler devre dışı bırakıldığında mevcut bağlantı işaretli ve
kullanılabilir kalır.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="tr" />

`<Accordion>` yapılandırma odaklıdır — bir `items` dizisi geçirin (`<Accordion.Item>`
alt öğesi yoktur). Varsayılan olarak tek panel açık kalır; birden fazla panelin
açık kalmasına izin vermek için `multiple` geçirin:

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
Kolaylık sağlayan `<SimpleAccordion>` sarmalayıcısı da dışa aktarılır.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="tr" />

`animate` modülü, animasyonlu gradyan kenarlığa sahip bir `Box` olan `AnimateBorder`
bileşenini ve framer-motion özelliklerini tembel yükleyen (lazy-load) bir sağlayıcı
olan `MotionLazy` bileşenini dışa aktarır (genel bir `<Animate type="fade-up">`
giriş sarmalayıcısı yoktur):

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

Bir SVG'yi satır içi hale getirir ve CSS maskesi aracılığıyla bir renk uygular
(varsayılan olarak `currentColor` kullanır — örneğin `sx` üzerinden bir tema
belirteci gibi herhangi bir CSS rengi geçirin):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Renk başına kopyalar dışa aktarmadan simgeleri renklendirmenizi sağlar.

### Ayar çekmecesi — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="tr" />

Uygulama içi ayar çekmecesi (tema modu, yerleşim, renk hazır ayarı).
Uygulamayı `<SettingsProvider>` ile sarmalayın, `<SettingsDrawer>` bileşenini
bir kez bağlayın ve `useSettingsDrawer` hook'u aracılığıyla açın — `open`/`onClose`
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

Durum, Prism ayar deposu (`@omnitron-dev/prism/state` içinden `useSettingsStore`)
tarafından desteklenir ve `localStorage`'da kalıcı olarak saklanır.

### Değişiklik günlüğü — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="tr" />

Değişikliklerin bir akışını oluşturur (tek bir `<Changelog>` bileşeni yoktur —
`<ChangelogEntry>` alt öğelerinden oluşan bir `<ChangelogTimeline>` oluşturun):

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

Her etkileşimli bileşen şunları sunar:

- **Odak yönetimi** — modallarda/çekmecelerde `useFocusTrap`,
  kapatıldığında `useReturnFocus`.
- **Klavye gezinmesi** — menüler, sekmeler, adım göstergeleri,
  komut paleti ve lightbox için tam kapsamlı destek.
- **ARIA rolleri** — doğru `role` / `aria-*` öznitelikleri.
- **Ekran okuyucu metni** — yalnızca simge içeren düğmeler ve
  durum göstergeleri için `<VisuallyHidden>`.
- **Azaltılmış hareket** — animasyonlar `prefers-reduced-motion` ayarına saygı duyar.

Düğmeler / girdiler / seçimler, kutudan çıktığı haliyle WCAG 2.1 AA uyumlu olan
MUI v9'un erişilebilirlik temelini devralır.

## Ref'ler (React 19) {#refs-react-19}

Her prism bileşeni, altta yatan DOM öğesini standart `ref` prop'u üzerinden
dışa sunar. React 19 `ref` değerini doğrudan prop'lar üzerinden yönlendirir —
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

Zorunlu bir tutamaç (imperative handle) sunan bileşenler, prop arayüzlerine
bir `ref?: Ref<HandleType>` alanı üzerinden tutamaç türünü ekler — aynı
çağrı noktası ergonomisini korur ve tüketici tarafında `useImperativeHandle`
zahmetini ortadan kaldırır.

## MUI v9 slot prop'ları {#mui-v9-slot-props}

Slot destekleyen bileşenler (`<TextField>`, `<Select>`, `<Autocomplete>`, …) için Prism, MUI v9'un `slotProps` API'sini yeniden dışa aktarır. Eski `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` biçimleri geriye dönük uyumluluk için hâlâ çalışır, ancak MUI v9 geliştirme modunda kullanımdan kaldırma uyarısı verir — her bir tüketiciye dokundukça `slotProps={{ input: { … } }}` vb. biçimlere geçin.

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

Aşağıdaki kontroller için bileşen barrel dosyasını kullanın. [Paket dizini](../../reference/api-index.mdx), harita ve araştırma düzenleyicisi gibi daha büyük özellikler için özel giriş noktalarını listeler.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Dışa aktarılan diğer bileşenler {#also-exported}

Bunlar `@omnitron-dev/prism/components` üzerinden dışa aktarılır ve burada henüz bir girişleri yoktu. Uydurma örnekler yerine gerçek imzalarıyla listelenmişlerdir — eksik olan tek şey var olduklarının belirtilmesiydi.

### Listeler ve yerleşim {#lists-and-layout}

| Bileşen | İmza | Nedir |
| ------- | ---- | ----- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | `@tanstack/react-virtual` üzerinde pencereli liste. Satırları mount edildikleri anda ölçer, bu nedenle **değişken yükseklikler çalışır** ve bir satır kaydırmayı bozmadan genişleyebilir. `getKey` kararlı olmalıdır — yeniden sıralamada korunan anahtar budur. Üst öğe yükseklikle sınırlandırılmamışsa (örneğin bir Dialog içinde) `maxHeight` ayarlayın |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Her doğrudan alt öğeyi bir ızgara hücresine sarar |
| `ContentRoot` | stilli `div` | İçerik oluşturucunun içine çizim yaptığı tipografik kapsayıcı |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | İsteğe bağlı kompakt şeride sahip [belge gezintisi](#doclayout) |

### İçerik {#content}

| Bileşen | İmza | Nedir |
| ------- | ---- | ----- |
| `Markdown` | `{ children, className, … }` | İçerik sayfaları tarafından kullanılan Markdown oluşturucu |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Seçicinin veri kümesini yüklemeden bir setten tek bir emoji |
| `FlagIcon` | `{ code, … }` | `Field.CountrySelect` tarafından kullanılan ülke bayrağı |
| `ImageWithDefault` | `(props: ImageProps)` | Kaynak yüklenemediğinde simgeye geri dönen `<Image>` |

### Geri bildirim ve katmanlar {#feedback-and-overlays}

| Bileşen | İmza | Nedir |
| ------- | ---- | ----- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Sayfa kenarı yerine akış içinde yer alan uyarı. Form hataları için [Formlar](./forms.md) sayfasındaki politikaya bakın |
| `SimpleSnackbar` | `{ … }` | Sağlayıcı olmadan snackbar — üzerinde `<PrismProvider>` bulunmayan bir yüzey için |
| `CustomPopover` | `{ … }` | `usePopover()` için geliştirilmiş popover |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Taşma sayısıyla birlikte üst üste binen avatarlar |

### Grafikler {#charts}

| Bileşen | İmza | Nedir |
| ------- | ---- | ----- |
| `ChartLegends` | `{ … }` | Grafikten bağımsız olarak kullanılabilen gösterge satırları |
| `ChartLoading` | `{ sx, className, type }` | Grafik şeklinde iskelet yükleyici |

### Gezinti iç bileşenleri {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` ve `NavSectionMini`, gezinti API'sini oluşturur ve yukarıda belgelenmiştir. Bunları oluşturan parçalar — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — bir projenin dört hazır ayarın kapsamadığı bir gezinti yapısı oluşturabilmesi için dışa aktarılmıştır. Yalnızca böyle bir durumda bunlara başvurun; hazır ayarlar erişilebilirlik davranışını yerleşik olarak sağlar.

### Diğer bileşenler {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` ve `MapCoverageLayer` kendi sayfalarına sahiptir: [Haritalar](./maps.md). `Field.*` girdileri ise [Formlar](./forms.md) sayfasındadır.

## Araştırma belgeleri {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

`@omnitron-dev/prism/components/research`, kaynağı koruyan bir Markdown → tipli belge → React yolu ekler. `@omnitron-dev/prism/components/research/styles.css` dosyasını bir kez içe aktarın. GFM, kararlı Unicode başlık çapa bağlantılarını, uyarı kutularını, sekmeleri, KaTeX ve katı Mermaid diyagramlarını destekler. `parseResearchMarkdown(source, documentId)` belge ağacını, başlık ana hattını ve tanılama bilgilerini döndürür; düğüm öznitelikleri kaynak konumlarını korur.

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

Matematik ifadeleri için `$...$` / `$$...$$`, diyagramlar için `mermaid` kod bloğu ve kayıtlı bir widget için `{"type":"quantity","version":1,"props":{"value":3}}` içeren bir `prism` kod bloğu kullanın. `:::note`, `:::warning` ve iç içe `:::tab{label="..."}` içeren `:::tabs` yönerge sözdizimini kullanır. Özel widget'lar, açık sürümlü prop doğrulamasına sahip sıradan, barındırıcıya ait React bileşenleridir. Kaynak metin JavaScript içe aktaramaz, bileşen kaydedemez veya erişim izni veremez. Kayıt defterleri süreç genelindeki duruma değil, her belgeye ayrı ayrı aittir. `TipTapRenderer` ayrıca `nodeRenderers` ve `inheritRegisteredNodes` özelliklerini de sunar; mevcut genel kayıtlar varsayılan olarak desteklenmeye devam ederken `ResearchDocument` kalıtımı devre dışı bırakır.

Ham HTML ve desteklenmeyen yapılar kaynak tanılama bilgileriyle birlikte etkisiz kalır. Desteklenmeyen diyagram motorları kendi kaynaklarını korur; Pintora, Mermaid olarak yorumlanmaz. TeX, güven modu devre dışı ve genişletme/boyut sınırlarıyla çalışır. Mermaid kaynağı işleyici yapılandırmasını değiştiremez; işlenen SVG temizlenir ve sayfaya belge kontrollü CSS eklemeden yerleşim stillerini koruyarak yalıtılmış bir SVG görüntüsü olarak görüntülenir. Etkin öğeler ve bağlantılar kaldırılır; tarayıcı görüntü sınırı betik çalıştırmayı ve harici kaynakları devre dışı bırakır. Tema değişiklikleri sıraya alınır. Kaynak/AST/blok/kenar sınırları **çalışma süresini değil**, kabul edilen girdiyi sınırlar: Mermaid tarayıcının ana iş parçacığında çalışır. Barındırıcıya ait widget'lar barındırıcının erişilebilirlik, kaynak, ağ ve izin politikalarına bağımsız olarak uymalıdır. Bu işleyici kanıt denetimi veya Noesis semantiği değil, sunum sağlar. Değişmez revizyon kimliği, özet doğrulaması, yetkilendirme ve yayınlama barındırıcıya aittir. Bilinmeyen veya başarısız olan bloklar başarılı bir doğrulama gibi görünmek yerine kaynağını korur.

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

`initialSource` bilinçli olarak yalnızca başlangıç değeridir; her tuş vuruşunda denetlenen bir dize değildir. Başka bir sürümü yüklerken veya bir çakışmayı açıkça uzlaştırırken React `key` değerini değiştirin. `onChange` eşzamanlı ve değişmez bir `ResearchSnapshot` (`format`, `blocks`, `getSource()`) alır; kaydetme işlemi gecikmeli (debounced) bir güncellemeyi beklemez. Dahili ProseMirror JSON verisini değil, döndürülen Markdown içeriğini kalıcı olarak saklayın. Revizyonlar, yetkilendirme, kaydetme istekleri, çakışmalar ve iş birliği barındırıcıya aittir.

| Prop | Amaç |
| ---- | ------- |
| `initialSource` | Başlangıç Markdown içeriği. Değiştirilmemiş bloklar için özgün kaynak korunur. |
| `onChange` | İşlem anlık görüntüsü (snapshot); tüm uygulamanın yeniden işlenmesini önlemek için en son anlık görüntüyü bir ref içinde tutun. |
| `ref` | `getSnapshot()` ve `focus()`. |
| `readOnly` | Hem denetimleri hem de düzenlenebilir yüzeyi kilitler. |
| `maxSourceLength` | Araştırma ayrıştırıcısının genel sınırıyla kısıtlı, UTF-16 kod birimi cinsinden kaynak uzunluk sınırı. |
| `labels`, `previewLabels` | Düzenleyici denetimleri ve paylaşılan bilimsel önizleme etiketleri. |
| `widgets` | Açık ve kapsamı belirlenmiş `ResearchWidgets` kayıt defteri. |
| `insertions` | Barındırıcı tarafından sağlanan ek `{ id, label, source, keywords? }` blok şablonları. |
| `blockControls` | Tek bir bağlamsal blok kenar çubuğu gösterir (varsayılan `true`). Gizlendiğinde de klavye komutları kullanılabilir kalır. |
| `className`, `sx` | Tema uyumlu sunum özelleştirmesi. |

Ekleme paletini açmak için boş bir paragrafta `/` yazın. Başlıklar, listeler, görev listeleri, kod, satır içi denklemler ve düz GFM tabloları düzenlenebilir bir yapıya sahiptir. Blok denklemler, diyagramlar, kayıtlı widget'lar ve desteklenmeyen sözdizimi, bilimsel önizleme ve kaynak iletişim kutusuyla birlikte kaynağı atomik bloklar olarak korur. Bağlamsal kenar çubuğu, üzerine gelinen veya seçilen blokta ekleme seçeneği ve bir blok menüsü sunar. Yeniden sıralamak için tutamacı sürükleyin; dokunmatik cihazlarda menüyü kullanın. Ctrl/Command + Alt + Yukarı/Aşağı tuşları, işaretçi olmadan geçerli bloğu taşır. Her üç yol da kimlik tabanlı ProseMirror işlemlerini paylaşır, güncel olmayan kimlikleri reddeder ve taşınan paragrafın içindeki imleci korur. Her ayrık blok işlemi, bitişik yazma işlemlerinden ayrı, bağımsız bir geri alma adımıdır. `blockMenu` ve `dragBlock` etiketleri yerelleştirilebilir. Belge için yalnızca tek bir kenar çubuğu bağlanır; bilimsel içerik ikinci bir düzenlenebilir DOM ağacına kopyalanmaz. Tüm belge ve blok kaynağı düzenlemeleri açık işlemlerdir. `readOnly` moduna geçmek açık düzenleme iletişim kutularını kapatır ve işlem komutlarını kilitler. Desteklenmeyen tablo birleştirmeleri (span) ve bütçe aşımı işlemleri sessizce düzleştirilmez veya kırpılmaz; reddedilir.

Dokunulmamış bloklar özgün satır sonlarını ve sözdizimini korur. Düzenlenen desteklenen bloklar Markdown kaçış kurallarıyla serileştirilir. Bu, her düzenlemeden sonra bayt düzeyinde birebir koruma iddiası **değildir**: HTML pano aktarımı sıradan Markdown'ı kurallı biçime dönüştürebilir. Formül atomları, opak bilimsel kaynak ve desteklenen biçimlendirme korunur. Başvuru tarzı bağlantılar, hizalanmış tablolar ve bilinmeyen yapılar yıkıcı bir şekilde yakınsanmak yerine kaynak blok olarak kalır. Oturum blok kimlikleri kararlı yayın veya alıntı kimlikleri değildir; değişmez sürüm kimliğini ve kaynak konum belirleyicilerini uygulamanın modelinde tutun.

Bilimsel önizlemeler görünüm alanına yaklaşıldığında etkinleştirilir. React, her işlem için üst belgeyi yeniden işlemez; değişmemiş blokların serileştirmesi değişmez ProseMirror düğümüne göre önbelleğe alınır. Serileştirme ve yapısal doğrulama yine de belge boyutuyla orantılı bir maliyete sahiptir ve React düğüm görünümlerinin bir maliyeti vardır. Tarayıcı girdi gecikmesini ayrıştırma veya serileştirmeden ayrı ölçün; sabit zamanlı düzenleme veya sınırsız belge boyutu garantisi verilmez.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

Tipli bilgi ilişkileri için yapılandırılabilir bir React Flow yüzeyi. Veri modeli React Flow düğüm koordinatlarından bağımsızdır. Bir ilişki, sıralı ve adlandırılmış girdi ile çıktı görünümlerine sahip birinci sınıf bir düğümdür; ilgisiz ikili kenarlara düzleştirilmez.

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

Bileşen ilişkiyi doğrulamaz. İlişkinin bir alıntıyı, hipotezi, türetimi veya başka bir ilişkiyi temsil edip etmediğini barındırıcı belirler. Farklı rollerdeki yinelenen katılımcılar korunur ve döngülere izin verilir. Girdi doğrulaması yinelenen kimlikleri ve askıda kalan (dangling) başvuruları reddeder. Varlık ve ilişki kimliklerinin bağımsız ad alanları vardır.

| Prop | Amaç |
| ---- | ------- |
| `data` | Varlıkları ve ilişkileri içeren `KnowledgeGraphData`. |
| `visibleBudget` | Görünür maksimum varlık + ilişki düğümü sayısı; varsayılan 300. |
| `labels` | Yerelleştirilmiş denetimler, yönergeler ve tanılama bilgileri. |
| `onSelect` | Temizleme dahil varlık veya ilişki seçimi. |
| `layout` | Bir `KnowledgeProjection` için barındırıcı tarafından sağlanan koordinatlar. |
| `onLayoutChange` | Sürükleme sonrasındaki görsel koordinatlar; anlamsal bir grafik mutasyonu değildir. |
| `renderDetails` | Seçili nesne için barındırıcı denetçisi. |
| `height` | Harita yüksekliği, varsayılan 560px. |
| `edgeLabelGap` | Ölçülen rol etiketleri ile düğümler arasındaki tuval alanı cinsinden minimum boşluk; varsayılan 8. |
| `edgeLabelMaxWidth` | Tuval birimi cinsinden satır kaydırma öncesi maksimum etiket genişliği; varsayılan 240. |
| `className`, `sx` | Stil ve tema entegrasyonu. |

Aranabilir dizin ve harita seçimi paylaşır. Genişletme denetimi, seçimi ve yerleşimi koruyarak erişilebilir bir tam ekran çalışma alanı açar; Escape tuşuyla kapatılır. Klavyeyle erişilebilen dizin denetimleri ve liste görünümü, uzamsal gezinmeye alternatif sunar. Sınırlı bir komşuluk, bir ilişkiyi yalnızca tüm uç noktalarıyla birlikte kabul eder. Kullanıcı arayüzü dışarıda bırakılan ilişkileri açıkça bildirir. Büyük bir grafik, kullanıcının bir komşuluk seçtiği bir dizinle başlar; bu görünümde bulunmayan bir kenar, ilişkinin var olmadığı anlamına gelmez. Yalnızca yetkilendirilmiş verileri aktarın: bu sunum bütçesi bir erişim denetimi, depolama sınırı veya sunucu tarafı sayfalamanın yerini tutan bir mekanizma değildir. Varsayılan ızgara nedensel bir sıralama değil, deterministik bir başlangıç yerleşimidir. Koordinatları sağlarken `entityNodeId` ve `relationNodeId` kullanın.

Rol etiketleri tek bir ölçümlü yerleşim katmanını paylaşır. Yinelenen katılımcılar da dahil olmak üzere her sıralı görünüm tam metnini ve kimliğini korur. Prism işlenen etiket kutusunu ölçer, uzun rolleri alt satıra kaydırır ve kutuları diğer etiketler ile düğümlerden uzak konumlandırır. Kaydırılan etiketlerin kendi yol orta noktalarına uzanan noktalı bir kılavuz çizgisi vardır. Yerleşim ölçülen geometri için deterministiktir; küresel olarak en küçük bir yerleşim iddiasında bulunmaz ve konum üzerinden anlamsal öncelik kodlamaz.

Bileşen; yollar, metin, yazı tipleri veya düğüm boyutları değiştiğinde yerleşimi yeniden hesaplar. Kaydırma ve yakınlaştırma aynı dünya geometrisini dönüştürür. Sığdırma denetimi düğüm sınırlarının dışındaki etiketleri de kapsar; sonraki düzenlemeler kullanıcının görünüm alanını korur. Görünüm alanı kırpmasının (viewport culling) rolleri sessizce atamaması veya yerleşimlerini değiştirememesi için kabul edilen tüm kenarlar bağlı kalır. `visibleBudget`, kabul edilen olay (incidence) projeksiyonunu sınırlamaya devam eder. İlişkisini ve eksiksiz sıralı port listesini incelemek için bir çizgi seçin; aranabilir dizin klavye alternatifi olarak kalır.

### Motor seçimleri ve kapsam {#engine-choices-and-scope}

Bilimsel düzenleyici, ikinci bir uyumsuz belge modelinden kaçınarak mevcut Tiptap/ProseMirror yığınını genişletir. BlockNote, ProseMirror üzerinde hazır bir blok deneyimi sunar; Lexical başka bir düzenleyici durumu ve eklenti sistemi sağlar; Slate/Plate, Milkdown, Editor.js ve Quill ise farklı entegrasyon sözleşmeleri sunar. Bu iş yükü için hiçbiri otomatik olarak daha hızlı değildir. Seçilen yol; Prism'in barındırıcıya ait MUI tasarımını, Markdown korumasını ve bilimsel işlemeyi tek bir sözleşme altında tutar. Tiptap'ın [performans kılavuzu](https://tiptap.dev/docs/guides/performance), işlem abonelikleri ve yalıtılmış React işleme kararlarına rehberlik etmiştir.

İncelenebilir etkileşimli ilişki diyagramları için React Flow kullanılır. React Flow'un [performans kılavuzu](https://reactflow.dev/learn/advanced-use/performance); kararlı düğüm bileşenlerine, önbelleğe alınmış (memoized) projeksiyonlara ve sınırlı görünümlere rehberlik eder. Cytoscape veya Sigma gibi Canvas ya da WebGL işleyicileri, gerçek ölçek ölçüldükten sonra toplu genel bakışlar için barındırıcı düzeyinde olası seçenekler olmaya devam eder. Mevcut bileşen, sınırsız bir milyon düğümlü tuval veya anlamsal bir akıl yürütme motoru değildir. Her iki bileşen de uygulamaya ait etiketleri, verileri, politikaları ve uzantı kayıt defterlerini destekler; hiçbiri belirli bir alan arka ucu gerektirmez.

Prism araştırma düzenleyicisi, açık Tiptap/ProseMirror çekirdeği üzerine bağımsız olarak geliştirilmiş bir arayüzdür. Ücretli Tiptap Notion şablonunu içermez. Blok etkileşim stili bir depolama biçimi veya kanıt modeli değildir. Gerçek zamanlı iş birliği, kalıcı blok kimlikleri, çevrimdışı taslaklar, Noesis anlamsal komutları ve kanıt denetimi açık barındırıcı protokolleri gerektirir ve blok denetimleri tarafından ima edilmez. Tarayıcı kabul paketi; gerçek sürüklemeyi, klavyeyle taşımayı, dar koyu yerleşimleri, erişilebilirliği ve birebir serileştirilmiş kaynak anlık görüntülerini kapsar. Ayrı bir 2000 blokluk yazma örneği, beforeinput-animasyon karesi zamanlamalarını kaydeder; bunlar yerel tanılama ölçümleridir, saha INP değeri veya en hızlı düzenleyici iddiası değildir.

## İsteğe bağlı bileşen içe aktarımları {#opt-in-component-imports}

Console, bileşenlerini özel paket giriş noktaları üzerinden içe aktarır. Yayınlanan derlemede her giriş noktası hem JavaScript dosyalarını hem de tür bildirimlerini içerir; böylece uygulamalar haritaları veya zengin metin düzenleyicilerini yüklemeden gezinme, geri bildirim ve veri tablolarını kullanabilir.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Aşağıdaki bileşen grupları bağımsız olarak içe aktarılabilir:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

`PrismProvider` ve çekirdek hook'ları için `@omnitron-dev/prism/core`, yerleşim kompozisyonu için `@omnitron-dev/prism/layouts`, store'lar için `@omnitron-dev/prism/state` ve korumalar için `@omnitron-dev/prism/auth` kullanın. Haritalar ve düzenleyiciler mevcut açık alt yollarını korur ve yalnızca ihtiyaç duyulan rotalarda yüklenebilir. Kök dışa aktarım dosyası uyumlu kalmaya devam eder; ancak isteğe bağlı içe aktarımlar tüketiciye bağımlılık grafiği üzerinde daha sıkı bir kontrol sağlar.

## Ayrıca bakınız {#see-also}

- [Bloklar](./blocks.md) — bileşenlerden oluşturulan tam sayfa kompozitler
- [Yerleşimler](./layouts.md) — kabuk bileşenleri
- [Formlar](./forms.md) — `<Field>` + şema odaklı formlar
- [Hook kataloğu](./hooks-catalog.md) — 25'ten fazla React hook'u
- [Tema](./theme.md) — renkler, tipografi, karanlık mod
