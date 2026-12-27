---
sidebar_position: 2
id: "pt-br/frontend/prism/components"
slug: "/pt-br/docs/frontend/prism/components"
title: "Catálogo de componentes"
description: "Referência por componente para os widgets no Prism."
locale: "pt-br"
canonicalId: "frontend/prism/components"
canonicalSha256: "88dd242d3d87f241"
---

# Catálogo de componentes {#components-catalog}

Escolha uma tarefa, teste o exemplo e abra **Código-fonte** para inspecionar o TypeScript.
A referência permanece disponível com o JavaScript desabilitado.

| Tarefa | Ir para |
| --- | --- |
| Explicar um erro ou mostrar progresso | [Status e feedback](#status--feedback) |
| Oferecer um recarregamento sem perder um rascunho | [Avisos de atualização](#update-notices) |
| Apresentar registros | [Exibição de dados](#data-display) |
| Navegar entre telas | [Navegação](#navigation) |
| Coletar entrada de dados | [Formulários](#input--form) |
| Organizar uma página | [Utilitários de layout](#layout--utility) ou [layouts de página](./layouts.md) |
| Montar um espaço de trabalho de documentos | [Layout de documento](#doclayout) ou [espaços de trabalho de pesquisa](./research.md) |

Use [blocos](./blocks.md) para seções de tela completas.
Verifique as [importações](#per-component-subpaths) e o [comportamento de teclado](#accessibility--across-the-catalog)
antes de integrar um componente.

## Status e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Este exemplo começa em um estado válido. Selecione **Mostrar erro de validação** para inspecionar
o `FormAlert`; a mensagem pertence a este exemplo.

<PrismExample example="alert" hydrate="visible" locale="pt-br" />

```tsx
import { Alert, FormAlert } from '@omnitron-dev/prism';

<Alert severity="warning" title="Storage low">
  90% of the bucket quota is in use.
</Alert>

<FormAlert title="Invalid email">
  Please enter a valid email address.
</FormAlert>
```

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` | Define o ícone e a cor |
| `title` | `ReactNode` | — | Linha inicial em negrito |
| `onClose` | `() => void` | — | Renderiza o botão de dispensar |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Peso visual |
| `icon` | `ReactNode \| false` | (derivado) | Substituição (ou `false` para ocultar) |
| `closable` | `boolean` | `false` | Mostra o botão de dispensar |

**`<FormAlert>`** é a superfície canônica para erros de formulário **em linha**
— toast/snackbar é reservado para eventos transitórios em segundo plano.
Ele usa `severity="error"` por padrão; passe a mensagem como
**children** (não existe uma prop `error`). Combine com
`react-hook-form`:

```tsx
const { formState, register } = useForm();

<form>
  {formState.errors.root && (
    <FormAlert>{formState.errors.root.message}</FormAlert>
  )}
  <input {...register('email')} />
</form>
```

### Avisos de atualização {#update-notices}

Mantenha o editor montado quando uma nova compilação chegar. Crie um monitor por
aplicação e renderize o aviso acima do roteador. O leitor pertence à
sua aplicação. Neste exemplo, o servidor publica `{ "version": "…" }`
em `/build.json` e o HTML contém uma tag `<meta name="build">` correspondente.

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

O leitor acima compara apenas IDs de compilação. Para manutenção, use um endpoint
de status confiável que autorize ou encerre explicitamente a retenção. Decida como
exibir cada estado antes de habilitar uma resposta de bloqueio.

| Snapshot | O que o usuário vê | Quando muda |
| --- | --- | --- |
| `current` | Nenhum aviso | Também é o snapshot inicial do servidor, antes da primeira leitura. |
| `scheduled` | Um anúncio não bloqueante | O campo opcional `checkAt` em milissegundos epoch solicita outra leitura. Atingi-lo não pode iniciar uma retenção. |
| `holding` | Um modal com um `title` obrigatório | Um status verificado ou `updates.hold(data)` após uma recusa de manutenção autenticada. |
| `unconfirmed` | O aviso bloqueante permanece aberto | Uma leitura falhou ou a conectividade foi perdida durante a retenção. Ofereça `updates.refresh()`. |
| `available` / `load-error` | Um aviso não bloqueante com a ação que você fornecer | Uma compilação diferente ou um erro de pré-carregamento do Vite. Um erro de recurso sozinho não prova uma atualização. |

`useUpdateMonitor` inicia e libera o observador junto com seu componente.
Os intervalos padrão são de 60 segundos normalmente e 5 segundos enquanto bloqueado.
As leituras atingem o tempo limite após 5 segundos. Abas ocultas ou offline param o polling e
verificam novamente ao retornar. Uma leitura com falha sozinha não pode limpar uma retenção. Mantenha o
formulário montado atrás do modal. A tecla Escape e cliques no backdrop não podem dispensá-lo.
O monitor nunca recarrega a aba nem tenta novamente uma operação do usuário.
Veja como [o Console trata uma rota com falha](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` também exporta `<NotificationCenter>`, um
diálogo de notificações acessível por teclado usado pelo Console e por espaços de trabalho
colaborativos de pesquisa. Abrir o diálogo nunca marca os itens como lidos automaticamente;
o host fornece os itens autorizados e paginados `items: NotificationCenterItem[]`,
`unreadCount`, o estado de filtro `unreadOnly`, `onOpenItem`, `onMarkRead` e os
callbacks opcionais `onMarkAllRead`.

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

<PrismExample example="snackbar" hydrate="visible" locale="pt-br" />

Notificações globais transitórias. Montado uma vez por `<PrismProvider>`;
dispare de qualquer lugar:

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

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` do MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` também expõe os atalhos `success` / `error` / `warning` /
`info` / `close`. O limite máximo de pilha é configurado no nível do
provedor (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pt-br" />

`<ConfirmDialog>` é um componente controlado — passe `open` /
`onClose` / `onConfirm` (não existe um hook `useConfirmDialog`):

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

`onConfirm` pode ser assíncrono — passe `loading` para mostrar um spinner
enquanto ele é resolvido. Uma predefinição `<DeleteDialog>` também é exportada.

Para revisões operacionais longas em que o título e os botões de decisão devem permanecer
visíveis ao rolar pelas evidências, `@omnitron-dev/prism/components/confirm-dialog`
também exporta `<ReviewDialog>`:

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

Omita `onClose` enquanto uma revisão não puder ser dispensada com segurança; o foco retorna ao
acionador após a saída via `useOverlayFocusReturn`.

### `<Tooltip>` {#tooltip}

<PrismExample example="tooltip" hydrate="visible" locale="pt-br" />

```tsx
import { Tooltip } from '@omnitron-dev/prism';

<Tooltip title="Restart this app" placement="top">
  <IconButton onClick={restart}>
    <RefreshIcon />
  </IconButton>
</Tooltip>
```

Tooltip padrão do MUI com integração ao tema do Prism. Envolva um
único elemento filho (não um fragmento).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pt-br" />

Barra de carregamento em viewport inteira — o uso típico é o fallback de Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passe `portal` para renderizar através de um portal, ou substitua o
indicador de progresso via `slots.progress` / `slotProps.progress`.
`SplashScreen` (tela cheia com marca) e `Spinner` (em linha) também
são exportados.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pt-br" />

Espaço reservado animado enquanto os dados carregam.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` envolve o Skeleton do MUI (`variant`: `text` /
`circular` / `rectangular`). Para espaços reservados compostos, use as
exportações dedicadas `<CardSkeleton>` e `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="pt-br" />

Card amigável de estado vazio. Use em toda lista que possa ficar vazia.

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

`illustration` e `icon` aceitam ambos um `ReactNode` (não existem
ilustrações nomeadas integradas). `icon` é renderizado dentro de um
invólucro circular colorido; `illustration` é renderizado como está.
`SearchEmptyContent` e `LoadingEmptyContent` são variantes
predefinidas.

### `<ErrorBoundary>` {#errorboundary}

<PrismExample example="error-boundary" hydrate="visible" locale="pt-br" />

`fallback` recebe um único objeto `FallbackProps`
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

Captura erros síncronos de renderização. Não captura erros assíncronos ou de manipuladores
de eventos — esses vão para os manipuladores globais de erro da janela.
Omita `fallback` para usar a tela de erro integrada (com detalhes de
pilha no modo de desenvolvimento).

Coloque um limite de rota ao redor do outlet e mantenha editores persistentes
fora dele. Se um novo valor de `resetKeys` causar a falha, o limite
exibe o fallback uma vez. Uma alteração subsequente nas chaves redefine um
fallback já visível. Isso evita tentar novamente a rota com falha durante
a mesma atualização.

### `<LinearProgress>` / `<CircularProgress>` / `<ProgressBar>` / `<CountdownRing>` {#linearprogress--circularprogress--progressbar--countdownring}

<PrismExample example="progress" hydrate="visible" locale="pt-br" />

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

Variantes lineares e circulares; modos determinado e indeterminado.
(Não há uma única exportação `<Progress>` — escolha o
componente específico.)

`CountdownRing` faz contagem regressiva até um **prazo final** (`Date` ou string
ISO), não por uma duração: ele sobrevive a uma remontagem e a uma
aba em segundo plano, situações em que um temporizador de duração falha.
`totalMs` é apenas o denominador para a fração preenchida — omita-o
e o anel começa cheio. Ele muda para `warningColor` abaixo de
`warningThresholdMs` e para `expiredColor` após o prazo final.

## Exibição de dados {#data-display}

### `<Card>` {#card}

<PrismExample example="card" hydrate="visible" locale="pt-br" />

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

`StatCard` recebe `label` e `value` (ambos obrigatórios), além de
`change` (uma porcentagem, renderizada com indicação de direção), `icon`,
`color`, `subtitle` e `loading`. Ele estende
`Omit<CardProps, 'children'>`, portanto `title` é uma prop válida —
herdada de `Card` —, mas corresponde ao *cabeçalho do card*, e não à
métrica. Um bloco que recebe `title` e `total` renderiza um cabeçalho com uma
métrica vazia abaixo dele, razão pela qual o par errado não parece
quebrado à primeira vista.

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visual |
| `title` | `ReactNode` | — | Título do cabeçalho do card |
| `subheader` | `ReactNode` | — | Subtítulo do cabeçalho do card |
| `headerAction` | `ReactNode` | — | Espaço no canto superior direito do cabeçalho |
| `actions` | `ReactNode` | — | Linha de ações no rodapé |
| `disablePadding` | `boolean` | `false` | Remove o espaçamento interno do conteúdo |

O `Card` estende o `Card` do MUI, portanto as props do MUI (`onClick`, `elevation`,
`sx`, …) são repassadas diretamente. `CardSection` e `StatCard` também são
exportados. Os cards normalmente são organizados em um `<Grid>` — o próprio `<Card>`
não cuida do layout.

### `<Avatar>` {#avatar}

<PrismExample example="avatar" hydrate="visible" locale="pt-br" />

```tsx
import { Avatar, CustomAvatarGroup } from '@omnitron-dev/prism';

<Avatar src={user.avatarUrl} name={user.name} size="md" />
<Avatar name="Alice" online />
<CustomAvatarGroup
  max={3}
  avatars={team.map(u => ({ name: u.name, src: u.avatarUrl }))}
/>
```

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `src` | `string` | — | URL da imagem; usa as iniciais como fallback |
| `name` | `string` | — | Usado para as iniciais + texto alternativo |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Ponto indicador de status |
| `badge` | `ReactNode` | — | Selo no canto (por exemplo, contagem) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

O fallback é **determinístico** — o mesmo nome sempre produz
a mesma cor + iniciais, para que os usuários sejam visualmente identificáveis
mesmo sem fotos.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pt-br" />

`<Badge>` encapsula o Badge do MUI (use `badgeContent` / `variant="dot"`).
Para sobreposição de contagem, o auxiliar `<CountBadge>` (com `count` /
`max`) é mais ergonômico; `<StatusDot>` renderiza um ponto de status
independente:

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

`max` limita o valor exibido com um sufixo `+` (`99+`);
`variant="dot"` mostra um ponto colorido sem número.

### `<Table>` {#table}

<PrismExample example="table" hydrate="visible" locale="pt-br" />

A tabela de baixo nível. Para a maioria das tabelas da aplicação, dê preferência a
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) ou
`<AdminDataTable>` (reexportado de `components/admin-filters`),
que adicionam filtragem, ordenação, paginação e ações por linha.

`<Table>` é orientada por configuração — passe `columns` + `data` (ela não é
uma composição no estilo do MUI com `<TableRow>` / `<TableCell>`):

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

A partir do Prism 0.4.13, defina `rowHeader: true` na coluna que identifica cada registro. Suas células tornam-se cabeçalhos de linha nativos, permitindo que um leitor de tela identifique o registro ao ler uma medição em outra coluna.
O componente também aceita as props `selectable`, `sortable`, `paginated`
e `loading` (consulte `TableProps`). Tanto `Table` quanto `AdminDataTable` usam uma
`TableViewport` delimitada e focalizável por teclado, com uma `scrollLabel` localizável.
A paginação permanece fora da região de rolagem e se adapta à largura do contêiner;
`maxHeight` limita as linhas. As células de cabeçalho fixas usam uma superfície opaca do tema.
Linhas com `onRowClick` aceitam Enter e Espaço quando a própria linha está em foco;
eventos de teclado vindos de controles aninhados mantêm seu comportamento original.

Use `TableColumn.minWidth` ou a prop `sx` da tabela para manter as colunas legíveis.
`AdminDataTable` aceita `minWidth` para a tabela e `ColumnDef.minWidth` para
colunas individuais. Para uma tabela MUI composta, reutilize diretamente a mesma viewport:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantenha a paginação fora de `TableViewport`. Ele fornece a região de rolagem, e não os dados
das linhas, a ordenação ou uma segunda implementação de paginação.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="pt-br" />

Wrapper para ApexCharts com padrões integrados ao tema.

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

`useChart` mescla suas sobrescritas aos padrões do tema do Prism
(cores, linhas de grade, tooltips, fontes). Sempre passe por ele
em vez de enviar opções brutas do ApexCharts — isso mantém o tema
consistente.

O ponto de entrada independente `components/chart` mantém os gráficos fora do
barrel principal de componentes da aplicação. A biblioteca de plotagem é carregada sob demanda. Alturas numéricas reservam o
espaço do gráfico durante o carregamento; o wrapper pode encolher dentro de áreas de trabalho flex/grid.
Tooltips e legendas herdam o tema ativo, incluindo prefixos personalizados de variáveis
CSS. `prefers-reduced-motion` desativa as animações mesmo que um chamador as ative.

Para séries temporais operacionais, use linhas retas, unidades explícitas e rótulos de horário
local/UTC. `{ x, y: null }` representa amostras ausentes; não substitua por zero nem conecte
lacunas longas. Forneça um nome acessível (`role="img"`, `aria-label`) e uma alternativa
tabular quando os valores exatos importarem. Os controles de seleção devem ser botões comuns
operáveis por teclado fora da imagem. `ChartLegends` faz a quebra de linha em rótulos longos.

Valores suportados para `type`: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Não há um tipo `column` — use `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pt-br" />

Os slides são passados como **children** (e não por meio de uma prop de array `slides`):

```tsx
import { Carousel } from '@omnitron-dev/prism';

<Carousel autoplay autoplayInterval={5000} dots arrows>
  {images.map((src) => <img key={src} src={src} />)}
</Carousel>
```

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `children` | `ReactNode` (slides) | — |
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

<PrismExample example="lightbox" deferred="true" hydrate="visible" locale="pt-br" />

Controle o estado de abertura e índice com `useLightbox` e, em seguida, faça spread de
`getLightboxProps()` em `<Lightbox>` (que recebe um array `slides`). Não existe uma prop `controller`:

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

Navegação por teclado (setas, Esc), controles de zoom, miniaturas,
contador e botões opcionais de download/compartilhamento.

### Seletor de ponto no mapa {#map-point-picker}

<PrismExample example="map" deferred="true" hydrate="visible" locale="pt-br" />

Escolha um ponto na camada GeoJSON local, mova o mapa ou limpe a seleção. O exemplo é executado com o worker de mapa empacotado e seus próprios dados.

### `<Image>` {#image}

<PrismExample example="image" hydrate="visible" locale="pt-br" />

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

Adiciona: contêiner com proporção fixa via `ratio` (sem deslocamento de layout),
fallback em caso de erro (URL em `fallbackSrc` ou um `ReactNode` em `fallback`),
carregamento sob demanda por padrão (desative com `disableLazy`) e um
`placeholder` opcional de carregamento. (`ratio` é o nome da prop — e não
`aspectRatio`.)

### `<TagCloud>` {#tagcloud}

<PrismExample example="tags" hydrate="visible" locale="pt-br" />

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

Cada tag tem o formato `{ id, name, slug, postCount, … }`; a nuvem dimensiona
as tags proporcionalmente a `postCount`. `variant="list"` renderiza uma
lista ranqueada em vez da nuvem. `onTagClick` recebe o objeto completo da tag.

## Navegação {#navigation}

### `<Breadcrumbs>` {#breadcrumbs}

<PrismExample example="breadcrumbs" hydrate="visible" locale="pt-br" />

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

| Prop | Tipo | Padrão | Notas |
| ---- | ---- | ------ | ----- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | A trilha de navegação |
| `heading` | `string` | — | Título da página acima da trilha |
| `activeLast` | `boolean` | `false` | Mantém o último item clicável |
| `backHref` | `string` | — | Exibe uma seta de voltar antes do título |
| `action` | `ReactNode` | — | Slot de ação à direita |
| `linkComponent` | `ElementType` | — | `Link` do roteador para navegação no lado do cliente |

Passe `linkComponent` (por exemplo, o `Link` do react-router) para manter os links de navegação no lado do cliente. Defina destinos reais para os itens ancestrais e deixe a página atual sem `href`. A página atual é anunciada com `aria-current="page"`. Este site inclui a correção do Prism que mantém ambos os níveis legíveis no tema ativo antes da hidratação.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pt-br" />

Menu suspenso. Combina com `<IconButton>` ou qualquer gatilho:

O `<Menu>` é orientado a configuração — passe `items` (um `MenuItemDef[]`) e controle o estado de abertura e âncora com o hook `useMenu`. Não há componentes filhos `<MenuItem>` / `<MenuDivider>`:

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

Formato do item: `{ key, label, icon?, onClick?, danger?, shortcut?, type? }`.
Uma variante `<ContextMenu>` também é exportada para menus de clique com o botão direito.

### `<MegaMenu>` {#megamenu}

<PrismExample example="mega-menu" hydrate="visible" locale="pt-br" />

Menu suspenso em várias colunas para sites com navegação profunda. Ele é orientado a configuração — passe um array `data` (não há componente filho `<MegaMenuColumn>`). Use `MegaMenu` (automático) ou as variantes explícitas `MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

<PrismExample example="nav-card" hydrate="visible" locale="pt-br" />

Cartões compactos para centrais de navegação. `<NavCard>` navega por meio de `to` + `linkComponent` (não `href`); `icon` é um `ReactNode`. `<NavCardGrid>` quebra linha automaticamente com base em `minTileWidth` (não em uma contagem fixa de `columns`):

```tsx
import { Link as RouterLink } from 'react-router-dom';

<NavCardGrid minTileWidth={260} gap={3}>
  <NavCard title="Apps"     to="/apps"     linkComponent={RouterLink} icon={<BoxIcon />}  description="Manage applications" />
  <NavCard title="Infra"    to="/infra"    linkComponent={RouterLink} icon={<GridIcon />} description="Containers + services" />
  <NavCard title="Settings" to="/settings" linkComponent={RouterLink} icon={<CogIcon />}  description="Per-user preferences" />
</NavCardGrid>
```

### `<NavSection>` {#navsection}

<PrismExample example="nav-section" hydrate="visible" locale="pt-br" />

Construtor de navegação para barra lateral. O `<DashboardLayout>` o utiliza internamente; você pode usá-lo de forma independente:

Orientado pela prop `data` — um array de seções, cada uma com um `subheader` opcional e um array `items` (o estado ativo é derivado do roteador automaticamente):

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

`NavSectionVertical` / `NavSectionHorizontal` / `NavSectionMini` são as variantes explícitas de layout.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pt-br" />

Barra de carregamento no topo da página — exibida durante transições de rota. Informe o `pathname` atual (e opcionalmente `search`) do roteador; ela é concluída quando esses valores mudam:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (padrão de 100ms) evita cintilação em transições rápidas.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="pt-br" />

`<Stepper>` é orientado a configuração — passe um array `steps` (não há um componente `<Step>` separado):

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

Horizontal por padrão; passe `orientation="vertical"` para um stepper lateral. `StepperActions` + `useStepper` cuidam da ligação de avançar/voltar/redefinir.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pt-br" />

Não há um componente `<Tab>` separado. Você pode passar um array `tabs` com `{ value, label, content }` ou compor filhos `<TabPanel>` — `<Tabs>` monta a faixa de abas a partir do `value` / `label` de cada painel e renderiza o ativo. `onChange` recebe o novo valor diretamente.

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

O hook `useTabs` gerencia o estado do valor ativo para você quando for necessário fora do componente.

Abas não controladas selecionam um item habilitado. Se todos os itens estiverem desabilitados, não haverá painel ativo. Para uma pré-visualização somente leitura ou uma visualização aguardando hidratação, mantenha a seleção no estado controlado de `value` e `onChange`. O conteúdo selecionado permanece legível enquanto `disabled` impede a interação; ao habilitar as abas, essa seleção é preservada.

Para abas que podem ser fechadas individualmente, defina `closable: true` em cada item e forneça `onClose(value)`. O ícone de fechar faz parte da aba, e **Delete** solicita o fechamento quando a aba está com o foco. Clicar em fechar não seleciona uma aba inativa. `closeDisabled` suspende o fechamento enquanto mantém a seleção disponível; `closeLabel` fornece um nome acessível localizado. As mesmas opções funcionam em filhos `TabPanel`. O fechamento é uma solicitação: quem chama é responsável pela confirmação e remoção, além da seleção no modo controlado. O foco vai para a próxima aba disponível após a remoção, ou para a aba anterior ao fechar a última. Quando todas as abas são removidas, quem chama deve mover o foco para o controle de criação ou para outra próxima ação lógica. Por padrão, as abas permanecem não fecháveis.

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

<PrismExample example="scroll-spy" hydrate="visible" locale="pt-br" />

Envolva o conteúdo em `<ScrollSpyProvider>`, marque cada região rastreada com `<ScrollSpySection id="…">` e leia a seção visível no hook `useScrollSpy()` (`activeId`) para controlar sua própria navegação. Não há um widget de navegação tudo-em-um `<ScrollSpy items={…}>`:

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

Rastreia qual seção está visível por meio de `activeId`. Usado pelas páginas de documentação.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pt-br" />

Rola a janela de volta ao topo sempre que a rota muda — passe o `pathname` atual do roteador:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Isso redefine a rolagem na navegação — não é um botão flutuante de "voltar ao topo". Para isso, consulte o hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pt-br" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Estilização entre navegadores para a rolagem nativa. Em um ponteiro fino, o indicador da barra fica transparente quando ocioso e aparece ao passar o cursor sobre o contêiner ou ao focar via teclado internamente. A visibilidade não altera o tamanho da área de rolagem. A entrada por toque e o modo de cores forçadas mantêm os controles nativos visíveis.

`autoHide` tem `true` como padrão; defina `autoHide={false}` para manter o indicador persistente. `hideScrollbar` ainda oculta explicitamente a barra preservando a rolagem. A base de CSS compartilhada dá o mesmo comportamento às regiões aninhadas com overflow.

## Entrada e formulário {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pt-br" />

`Field` é um **namespace** de campos integrados ao react-hook-form —
você usa `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
e não um único elemento polimórfico `<Field>`. Cada campo lê do
`FormProvider` do react-hook-form envolvente por `name`:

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

Os membros disponíveis incluem `Field.Text`, `Field.Select`,
`Field.Checkbox`, `Field.Switch`, `Field.Number`, `Field.Radio`,
`Field.Autocomplete`, `Field.MultiSelect`, `Field.Rating`,
`Field.Slider`, `Field.DatePicker`, `Field.TimePicker`,
`Field.DateTimePicker`, `Field.Code`, `Field.Upload`,
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` e mais.

Cada campo de texto estende as props de `TextField` do MUI mais:

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `name` | `string` | Mapeia para o campo do react-hook-form (obrigatório) |
| `rules` | `RegisterOptions` | Regras de validação por campo do react-hook-form |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Herdadas do `TextField` do MUI |

Quando você envolve o formulário em [`<SchemaProvider>`](./forms.md), as
mensagens do schema Zod fluem para os campos (com suporte a i18n); `rules`
sobrescreve por campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pt-br" />

Um pequeno chip de status/categoria (não é um `<label>` de formulário HTML). Use
`color` + `variant` para pílulas de status; `StatusLabel` e
`BooleanLabel` são predefinições:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

O ponto de entrada isolado é `@omnitron-dev/prism/components/label`. As variantes são
`soft` (padrão), `filled`, `outlined` e `inverted`. Rótulos suaves coloridos
medem o contraste em relação ao seu preenchimento translúcido composto sobre a
superfície de papel do tema, em vez da cor do papel isoladamente. Eles selecionam
um tom com pelo menos 4,5:1 de contraste para texto pequeno, usando a escala tonal
estendida do Prism quando necessário. Isso também lida com predefinições que
possuem papéis tonais invertidos no modo escuro. Rótulos invertidos usam sua
superfície branca para a comparação.

As cores permanecem vinculadas às variáveis CSS do tema e ao prefixo personalizado.
Paletas simples do MUI sem um tom adequado, ou cores de marca que só podem ser
resolvidas pelo navegador, recorrem ao texto semântico. `sx` pode sobrescrever a
apresentação; ao alterar a cor da superfície ou do texto, verifique o contraste
resultante. Mantenha um estado escrito ao lado da cor e use tamanhos de texto
legíveis dentro de visualizações em escala.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="pt-br" />

Campo de busca com debounce e botão de limpar:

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

Quando `debounce > 0`, `onChange` dispara após essa quantidade de ms depois
que o usuário para de digitar (recebe a string bruta) — poupa você de
conectar `useDebouncedValue` em cada ponto de chamada. Um botão de limpar já
vem integrado. `aria-label` nomeia o campo independentemente do seu placeholder;
`clearTooltip` nomeia o botão de limpar.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pt-br" />

`<DateRangePicker>` é um diálogo controlado pelo hook
`useDateRangePicker` — espalhe o retorno do hook nele
(as datas são valores Day.js):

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

`variant` é `'input'` (padrão) ou `'calendar'`; passe
`translations` para localizar o diálogo. Um `<DateRangeInput>` (o
formulário inline de dois campos) também é exportado.

### `<DurationPicker>` {#durationpicker}

<PrismExample example="duration" hydrate="visible" locale="pt-br" />

Para entradas de "quanto tempo" (TTLs, timeouts). O valor é uma duração
**em segundos** (`null` = permanente/indefinido):

```tsx
<DurationPicker
  value={seconds}
  onChange={(seconds) => setDuration(seconds)}
/>
```

`onChange` recebe um `number | null` (segundos). Passe `labels`
para localizar as strings de unidade.

### `<CountrySelect>` {#countryselect}

<PrismExample example="country" hydrate="visible" locale="pt-br" />

Dropdown de países ISO 3166 com bandeiras + busca. É
**livre de assets** — o consumidor fornece a lista `options` (e
opcionalmente um resolvedor `getFlagSrc`); o Prism não empacota dados
de países:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

O valor e a alteração correspondem ao código ISO 3166-1 alpha-2 em minúsculas.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pt-br" />

Editor de texto rico baseado em TipTap e renderizador somente leitura. A prop
`toolbar` aceita uma **predefinição** (`'full' | 'standard' |
'compact' | 'minimal' | 'chat' | 'inline'`) ou uma configuração explícita
`{ items: [...] }` — não um array simples:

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

As alterações são entregues de forma síncrona na transação do editor; aplique debounce a persistências ou pré-visualizações custosas no host, não ao rascunho autoritativo.

O formato de armazenamento é o documento JSON do TipTap — portátil entre
edição e visualização, indexável para busca em texto completo e mais seguro que HTML bruto.
(A exportação do renderizador é `TipTapRenderer` — observe o T maiúsculo.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pt-br" />

Use o ponto de entrada dedicado para exibir documentos TipTap salvos, Markdown ou HTML. Importe a folha de estilos uma vez na entrada da aplicação se o conteúdo incluir código com destaque de sintaxe. O renderizador seleciona o formato a partir do conteúdo que recebe.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` e `routerLinkComponent` (passe um
`Link` integrado ao roteador para manter os links internos no lado do cliente).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pt-br" />

Paleta de comandos no estilo `Cmd+K`. Ela gerencia o próprio estado de abertura via
`triggerKey` (padrão `'k'` + a tecla meta da plataforma) — basta passar
`actions`:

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

Cada ação é `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Faz correspondência aproximada por título + palavras-chave;
teclas de seta + Enter; Esc fecha. Passe `open` / `onOpenChange` para o
modo controlado.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pt-br" />

Barra de ferramentas de filtros acima de tabelas administrativas — tipos de filtro `search`, `select`,
`multi-select`, `date-range`, `boolean` e `number-range`.
O estado é centralizado: declare `filters` (um
`FilterConfig[]`), mantenha um único objeto `values` e atualize por meio de
um único `onChange`:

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

Cada filtro é `{ key, type, label, options?, … }`. O módulo
também exporta `AdminDataTable`, `StatusChip` e `AmountCell` para
superfícies de tabelas administrativas. (Não há exportação `<AdminFilters>` nem
recurso integrado de salvar como visualização.) Os controles quebram linha dentro da largura disponível. Um filtro `search`
cresce para aproveitar o espaço livre; controles de seleção e intervalo encolhem antes que
possam transbordar. Use um campo de busca com debounce por barra de ferramentas.

Intervalos de datas armazenam `<key>From` e `<key>To`; intervalos numéricos armazenam `<key>Min` e
`<key>Max`. Atualizar um intervalo de datas emite ambas as extremidades em um único `onChange`, preservando
outros valores de filtro. Um intervalo parcial, incluindo zero numérico, conta como ativo
e pode ser redefinido. `onReset` permite que o host restaure seus próprios padrões.

## Layout e utilitários {#layout--utility}

### `<Drawer>` {#drawer}

<PrismExample example="drawer" hydrate="visible" locale="pt-br" />

Painel lateral — esquerda, direita, topo, base:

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

Use `width` para âncoras à esquerda/direita e `height` para topo/base
(não há prop predefinida `size`). Variantes por meio da prop `variant`:
- `temporary` (padrão) — sobrepõe o conteúdo, fecha ao clicar no backdrop
- `persistent` — empurra o conteúdo
- `permanent` — sempre visível

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pt-br" />

Um wrapper de conteúdo em pilha vertical (`gap` consistente entre seções,
`fill` opcional). Ele **não** renderiza um cabeçalho de título/breadcrumb
— componha `<Breadcrumbs>` + um título acima dele, ou use um
layout. Para breadcrumbs, use o componente autônomo `<Breadcrumbs>`
(acima):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pt-br" />

Use `DocSidebar` para páginas e `DocSectionNav` para títulos dentro da página
atual. Dê a cada página um ID estável e um `href` para que possa abrir em outra aba.
Passe o ID da página atual como `activeId`. Para um capítulo que apenas agrupa tópicos,
forneça seus `children` e omita `href`.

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

#### Restaurar a página atual antes da ativação {#sidebar-position}

Com um layout estático do Lumen, `DocSidebar` registra o inicializador para
a página atual automaticamente. Um índice personalizado pode usar o mesmo comportamento.
Coloque sua raiz **dentro** de um `nav` ou `aside` rolável. Use um título
e um ID do primeiro item estáveis no servidor e no cliente.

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

O Lumen coleta um inicializador por documento. Ele respeita o foco de teclado,
os alvos de fragmento dentro da barra lateral e a rolagem manual do leitor. O
hook do servidor retorna um objeto vazio sem um renderizador coletor ou quando
desabilitado. Com scripts desabilitados, o link atual permanece marcado e utilizável.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pt-br" />

`<Accordion>` é orientado a configuração — passe um array `items` (não há
filho `<Accordion.Item>`). Aberto individualmente por padrão; passe
`multiple` para permitir vários painéis abertos:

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

Formato do item: `{ id, title, subtitle?, content, icon?, disabled? }`.
Um wrapper de conveniência `<SimpleAccordion>` também é exportado.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pt-br" />

O módulo `animate` exporta `AnimateBorder` — um `Box` com
borda gradiente animada — e `MotionLazy`, um provedor que realiza o
carregamento tardio das funcionalidades da biblioteca framer-motion (não há
um wrapper genérico de entrada `<Animate type="fade-up">`):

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

<PrismExample example="svg" hydrate="visible" locale="pt-br" />

Insere um SVG inline e aplica uma cor via máscara CSS (usa
`currentColor` por padrão — passe qualquer cor CSS, por exemplo, um token
do tema via `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Permite tingir ícones sem exportar cópias para cada cor.

### Gaveta de configurações — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pt-br" />

Gaveta de configurações no aplicativo (modo do tema, layout, predefinição de cor).
Envolva o aplicativo em `<SettingsProvider>`, monte `<SettingsDrawer>`
uma vez e abra-o por meio do hook `useSettingsDrawer` — não há
um único componente `<Settings>` com props `open`/`onClose`:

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

O estado é respaldado pela store de configurações do Prism (`useSettingsStore`
de `@omnitron-dev/prism/state`) — persistido em localStorage.

### Changelog — `<ChangelogTimeline>` / `<ChangelogEntry>` {#changelog--changelogtimeline--changelogentry}

<PrismExample example="changelog" hydrate="visible" locale="pt-br" />

Renderiza um feed de alterações (não há um único componente `<Changelog>`
— componha um `<ChangelogTimeline>` com filhos
`<ChangelogEntry>`):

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

## Acessibilidade — em todo o catálogo {#accessibility--across-the-catalog}

Todo componente interativo:

- **Gerenciamento de foco** — `useFocusTrap` em modais/gavetas,
  `useReturnFocus` ao fechar.
- **Navegação por teclado** — suporte completo para menus, abas,
  steppers, paleta de comandos e lightbox.
- **Papéis ARIA** — atributos `role` / `aria-*` corretos.
- **Texto para leitores de tela** — `<VisuallyHidden>` para botões somente
  com ícone e indicadores com estado.
- **Movimento reduzido** — animações respeitam `prefers-reduced-motion`.

Botões / campos de entrada / seletores herdam a base de acessibilidade do MUI v9,
que já vem em conformidade com WCAG 2.1 AA por padrão.

## Refs (React 19) {#refs-react-19}

Todo componente do Prism expõe seu elemento DOM subjacente por meio da
prop padrão `ref`. O React 19 encaminha `ref` diretamente pelas props
— **não há wrapper `forwardRef`** para atravessar camadas,
e os pontos de chamada do consumidor também não precisam de `React.forwardRef`.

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

Componentes que expõem uma alça imperativa anexam o tipo da alça
por meio de um campo `ref?: Ref<HandleType>` em sua interface de props
— ergonomia idêntica no ponto de chamada, sem cerimônia de `useImperativeHandle`
no lado do consumidor.

## Props de slot no MUI v9 {#mui-v9-slot-props}

Para componentes que aceitam slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), o Prism reexporta a API `slotProps` do MUI v9.
As formas legadas `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
ainda funcionam por compatibilidade retroativa, mas emitem um aviso de descontinuação
no modo de desenvolvimento do MUI v9 — migre para `slotProps={{ input: { … } }}`,
entre outros, conforme você atualizar cada consumidor.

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

A mesma migração se aplica a Tabs (`TabIndicatorProps` →
`slotProps.indicator`), Modal/Drawer/Popover
(`BackdropProps` → `slotProps.backdrop`) e Autocomplete
(`componentsProps` → `slotProps`).

## Importações de componentes {#per-component-subpaths}

Use o barrel de componentes para os controles abaixo. O [índice de pacotes](../../reference/api-index.mdx) lista pontos de entrada dedicados para recursos maiores, como o mapa e o editor de pesquisa.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Também exportados {#also-exported}

Estes itens são exportados de `@omnitron-dev/prism/components` e não tinham uma entrada
aqui. Eles estão listados com suas assinaturas reais em vez de exemplos inventados — o que
faltava documentar é que eles existem.

### Listas e layout {#lists-and-layout}

| Componente | Assinatura | O que é |
| ---------- | ---------- | ------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Lista virtualizada baseada em `@tanstack/react-virtual`. Mede as linhas conforme são montadas, portanto **alturas variáveis funcionam** e uma linha pode expandir sem quebrar a rolagem. `getKey` deve ser estável — é o que sobrevive a uma reordenação. Defina `maxHeight` quando o elemento pai não tiver altura limitada, por exemplo, dentro de um Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Envolve cada filho direto em uma célula de grade |
| `ContentRoot` | `div` estilizado | O contêiner tipográfico no qual o renderizador de conteúdo renderiza |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navegação de documentos](#doclayout) com um trilho compacto opcional |

### Conteúdo {#content}

| Componente | Assinatura | O que é |
| ---------- | ---------- | ------- |
| `Markdown` | `{ children, className, … }` | Renderizador de Markdown usado pelas páginas de conteúdo |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Um emoji de um conjunto, sem carregar o conjunto de dados do seletor |
| `FlagIcon` | `{ code, … }` | Bandeira de país, conforme usada por `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` que recorre a um ícone como fallback quando a origem falha |

### Feedback e sobreposições {#feedback-and-overlays}

| Componente | Assinatura | O que é |
| ---------- | ---------- | ------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerta dentro do fluxo em vez de na borda da página. Para erros de formulário, consulte a política em [Formulários](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sem o provedor — para uma superfície que não possui um `<PrismProvider>` acima dela |
| `CustomPopover` | `{ … }` | O popover para o qual `usePopover()` foi criado |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatares sobrepostos com contagem de excedentes |

### Gráficos {#charts}

| Componente | Assinatura | O que é |
| ---------- | ---------- | ------- |
| `ChartLegends` | `{ … }` | Linhas de legenda, utilizáveis separadamente de um gráfico |
| `ChartLoading` | `{ sx, className, type }` | Skeleton em formato de gráfico |

### Componentes internos de navegação {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
formam a API de navegação e estão documentados acima. As partes a partir das quais
eles são montados — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — são
exportadas para que um projeto possa construir um formato de navegação que as quatro predefinições não
cubram. Recorra a elas apenas nesse caso; as predefinições já trazem o comportamento
de acessibilidade.

### Em outros lugares {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` têm sua própria
página: [Mapas](./maps.md). Os campos `Field.*` estão em [Formulários](./forms.md).

## Documentos de pesquisa {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pt-br" />

`@omnitron-dev/prism/components/research` adiciona um pipeline de Markdown preservando a origem → documento tipado → React. Importe `@omnitron-dev/prism/components/research/styles.css` uma vez. Ele oferece suporte a GFM, âncoras de título Unicode estáveis, admoestações, abas, KaTeX e diagramas Mermaid estritos. `parseResearchMarkdown(source, documentId)` retorna a árvore do documento, a estrutura de títulos e diagnósticos; os atributos dos nós mantêm as posições de origem.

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

Use `$...$` / `$$...$$` para fórmulas matemáticas, um bloco cercado `mermaid` para diagramas e um bloco cercado `prism` contendo `{"type":"quantity","version":1,"props":{"value":3}}` para um widget registrado. `:::note`, `:::warning` e `:::tabs` com `:::tab{label="..."}` aninhado usam sintaxe de diretivas. Widgets personalizados são componentes React comuns pertencentes ao host, com validação explícita e versionada de props. O código-fonte não pode importar JavaScript, registrar componentes nem conceder acesso. Os registros pertencem a cada documento, não a um estado global do processo. `TipTapRenderer` também expõe `nodeRenderers` e `inheritRegisteredNodes`; registros globais existentes continuam suportados por padrão, enquanto `ResearchDocument` desabilita a herança.

HTML bruto e construções sem suporte permanecem inertes com diagnósticos de origem. Mecanismos de diagrama sem suporte mantêm seu código-fonte; Pintora não é interpretado como Mermaid. O TeX é executado com `trust` desabilitado e limites de expansão e tamanho. O código-fonte Mermaid não pode alterar a configuração do renderizador; o SVG renderizado é sanitizado e exibido como uma imagem SVG isolada, preservando os estilos de layout sem inserir CSS controlado pelo documento na página. Elementos ativos e links são removidos; a fronteira de imagem do navegador desabilita scripts e recursos externos. Alterações de tema são serializadas. Os diagramas são centralizados até sua largura natural e encolhem para 75% em telas estreitas antes de rolar horizontalmente; renderizadores personalizados podem reutilizar `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`. Passe `sourceProfile="docusaurus"` ao renderizar conteúdo que usa âncoras de título explícitas `{#id}` e links de fragmento com namespace. Para renderização de mensagens não confiáveis ou privadas, `Markdown` de `@omnitron-dev/prism/components/content-renderer` oferece suporte a `embeddedMedia="text"` para exibir descrições de imagens mantendo os links comuns clicáveis. Limites de código-fonte, AST, blocos e arestas delimitam a entrada aceita, **não o tempo de execução**: o Mermaid é executado na thread principal do navegador. Widgets pertencentes ao host devem obedecer de forma independente às políticas de acessibilidade, recursos, rede e permissão do host. Este renderizador fornece apresentação, não verificação de provas ou semântica de provas específica de domínio. O host é responsável pela identidade imutável da revisão, verificação de digest, autorização e publicação. Blocos desconhecidos ou com falha preservam o código-fonte em vez de se passarem por uma verificação bem-sucedida.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pt-br" />

Um editor científico orientado a blocos que usa Tiptap/ProseMirror e o mesmo
contrato de Markdown, fórmulas matemáticas, diagramas e widgets que `ResearchDocument`.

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

`initialSource` é intencionalmente inicial, não uma string controlada a cada
digitação. Substitua a `key` do React ao carregar outra edição ou ao reconciliar
explicitamente um conflito. `onChange` recebe um `ResearchSnapshot` imutável e síncrono
(`format`, `blocks`, `getSource()`); uma operação de salvamento não
aguarda uma atualização com debounce. Persista o Markdown retornado, não o JSON
interno do ProseMirror. O host é responsável por revisões, autorização, requisições de salvamento,
conflitos e colaboração.

| Prop | Finalidade |
| ---- | ---------- |
| `initialSource` | Markdown inicial. O código-fonte original é mantido para blocos inalterados. |
| `onChange` | Snapshot da transação; mantenha o snapshot mais recente em uma ref para evitar rerrenderizar toda a aplicação. |
| `ref` | `getSnapshot()` e `focus()`. |
| `readOnly` | Bloqueia tanto os controles quanto a superfície editável. |
| `maxSourceLength` | Limite de comprimento do código-fonte em unidades de código UTF-16, limitado pelo limite global do parser de pesquisa. |
| `labels`, `previewLabels` | Controles do editor e rótulos compartilhados de pré-visualização científica. |
| `widgets` | Registro `ResearchWidgets` explícito e com escopo definido. |
| `insertions` | Modelos de bloco `{ id, label, source, keywords? }` adicionais fornecidos pelo host. |
| `blockControls` | Exibe uma calha contextual de bloco (padrão `true`). Os comandos de teclado permanecem disponíveis quando oculta. |
| `className`, `sx` | Personalização de apresentação compatível com o tema. |

Digite `/` em um parágrafo vazio para abrir a paleta de inserção. Títulos, listas,
listas de tarefas, código, equações em linha e tabelas GFM simples têm estrutura editável.
Equações em bloco, diagramas, widgets registrados e sintaxe sem suporte preservam
o código-fonte como blocos atômicos com pré-visualização científica e caixa de diálogo do código-fonte. A
calha contextual oferece inserção e um menu de bloco no bloco sob o ponteiro ou selecionado.
Arraste a alça para reordenar; use o menu em dispositivos sensíveis ao toque. Ctrl/Command +
Alt + Up/Down move o bloco atual sem precisar de um ponteiro. Todos os três caminhos compartilham
transações ProseMirror baseadas em identidade, rejeitam identidades obsoletas e preservam
o cursor dentro de um parágrafo movido. Cada operação discreta de bloco é uma
etapa independente de desfazer, separada da digitação adjacente. Os rótulos `blockMenu` e `dragBlock`
podem ser localizados. Apenas uma calha é montada para o documento; o conteúdo
científico não é copiado para uma segunda árvore DOM editável. Edições de documento inteiro e
de código-fonte de bloco são operações explícitas. Alternar para `readOnly` fecha caixas de diálogo
de edição abertas e bloqueia comandos de transação. Mesclagens de tabela sem suporte e
operações acima do limite são rejeitadas,
não achatadas ou truncadas silenciosamente.

Blocos intocados preservam as quebras de linha e a sintaxe originais. Blocos compatíveis
editados são serializados com escape de Markdown. Isso **não** é uma garantia de preservação exata
de bytes após cada edição: a transferência via área de transferência em HTML pode canonizar
o Markdown comum. Átomos de fórmula, código-fonte científico opaco e formatação compatível
são mantidos. Links no estilo de referência, tabelas alinhadas e construções
desconhecidas permanecem como blocos de código-fonte em vez de serem aproximados de forma destrutiva.
Os IDs de bloco da sessão não são IDs estáveis de publicação ou citação; mantenha a identidade
imutável da edição e os localizadores de origem no modelo da aplicação.

As pré-visualizações científicas são ativadas próximo à janela de visualização. O React não rerrenderiza
o documento pai a cada transação; a serialização de blocos inalterados é
armazenada em cache por nó imutável do ProseMirror. A serialização e a validação estrutural
ainda têm custos proporcionais ao documento, e as visualizações de nós React têm um
custo. Meça a latência de entrada do navegador separadamente da análise sintática ou da serialização;
nenhuma garantia de edição em tempo constante ou de tamanho arbitrário de documento é feita.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pt-br" />

Uma superfície React Flow configurável para relações de conhecimento tipadas. O modelo de dados é independente das coordenadas de nó do React Flow. Uma relação é um nó de primeira classe com ocorrências de entrada e saída ordenadas e nomeadas; ela não é achatada em arestas pareadas isoladas.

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

O componente não certifica a relação. O host determina se ela representa citação, hipótese, derivação ou outra relação. Participantes repetidos em papéis diferentes são preservados e ciclos são permitidos. A validação de entrada rejeita identidades duplicadas e referências pendentes. IDs de entidade e de relação têm namespaces independentes.

| Prop | Propósito |
| ---- | --------- |
| `data` | `KnowledgeGraphData` com entidades e relações. |
| `visibleBudget` | Máximo de nós visíveis de entidade + relação; padrão 300. |
| `labels` | Controles, instruções e diagnósticos localizados. |
| `onSelect` | Seleção de entidade ou relação, incluindo limpeza da seleção. |
| `layout` | Coordenadas fornecidas pelo host para uma `KnowledgeProjection`. |
| `onLayoutChange` | Coordenadas visuais após um arraste; não é uma mutação semântica do grafo. |
| `renderDetails` | Inspetor do host para o objeto selecionado. |
| `height` | Altura do mapa, padrão 560px. |
| `edgeLabelGap` | Espaçamento mínimo no espaço do canvas entre rótulos de papel medidos e nós; padrão 8. |
| `edgeLabelMaxWidth` | Largura máxima do rótulo antes da quebra de linha, em unidades do canvas; padrão 240. |
| `className`, `sx` | Estilização e integração com o tema. |

O índice pesquisável e o mapa compartilham a seleção. O controle de expandir abre um espaço de trabalho em tela cheia acessível cujo diálogo obtém seu nome acessível a partir do título visível do grafo (`aria-labelledby`), mantendo a seleção e o layout; Escape ou Recolher fecha o diálogo e restaura o foco do teclado para o botão de expandir (`labels.title`, `labels.expand` e `labels.collapse` localizam esses controles). Controles de índice acessíveis por teclado e uma visualização em lista fornecem alternativas à navegação espacial. Uma vizinhança limitada admite uma relação apenas em conjunto com todas as suas extremidades. A interface relata relações omitidas explicitamente. Um grafo grande começa com um índice a partir do qual o usuário escolhe uma vizinhança; uma aresta ausente nessa visualização não significa um relacionamento ausente. Passe apenas dados autorizados: esse orçamento de apresentação não é controle de acesso, limite de armazenamento nem substituto para paginação no servidor. A grade padrão é um layout inicial determinístico, não uma ordenação causal. Use `entityNodeId` e `relationNodeId` ao fornecer coordenadas.

Os rótulos de papel compartilham uma única camada de posicionamento medido. Cada ocorrência ordenada mantém seu texto completo e sua identidade, incluindo participantes repetidos. O Prism mede a caixa do rótulo renderizado, quebra linhas em papéis longos e posiciona as caixas livres de outros rótulos e nós. Rótulos deslocados têm uma linha guia pontilhada até o ponto médio do próprio caminho. O posicionamento é determinístico para a geometria medida; ele não afirma um layout globalmente mínimo nem codifica prioridade semântica por meio da posição.

O componente recalcula o posicionamento quando caminhos, texto, fontes ou dimensões dos nós mudam. Pan e zoom transformam a mesma geometria de mundo. O controle de ajustar inclui rótulos fora dos limites dos nós; edições subsequentes preservam a viewport do usuário. Todas as arestas admitidas permanecem montadas para que o recorte da viewport não possa descartar papéis silenciosamente nem alterar seu posicionamento. `visibleBudget` ainda limita a projeção de incidência admitida. Selecione uma linha para inspecionar sua relação e sua lista completa e ordenada de portas; o índice pesquisável continua sendo uma alternativa por teclado. Use `useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph` para gerenciar a navegação em vizinhanças aninhadas (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando o foco.

### Escolhas de motor e escopo {#engine-choices-and-scope}

O editor científico estende a pilha Tiptap/ProseMirror existente, evitando um segundo modelo de documento incompatível. O BlockNote oferece uma experiência de blocos pronta sobre o ProseMirror; o Lexical oferece outro estado de editor e sistema de plugins; Slate/Plate, Milkdown, Editor.js e Quill oferecem contratos de integração diferentes. Nenhum é automaticamente mais rápido para essa carga de trabalho. O caminho escolhido mantém o design MUI de propriedade do host do Prism, a preservação de Markdown e a renderização científica sob um único contrato. O [guia de desempenho](https://tiptap.dev/docs/guides/performance) do Tiptap orientou as assinaturas de transação e a renderização React isolada.

O React Flow é usado para diagramas de relação interativos e inspecionáveis. Seu [guia de desempenho](https://reactflow.dev/learn/advanced-use/performance) orienta componentes de nó estáveis, projeções memoizadas e visualizações limitadas. Renderizadores Canvas ou WebGL, como Cytoscape ou Sigma, continuam sendo escolhas possíveis em nível de host para visões gerais agregadas após medir a escala real. O componente atual não é um canvas irrestrito de milhões de nós nem um motor de raciocínio semântico. Ambos os componentes oferecem suporte a rótulos, dados, políticas e registros de extensão de propriedade da aplicação; nenhum exige um backend de domínio específico.

O editor de pesquisa do Prism é uma interface implementada de forma independente sobre o núcleo aberto do Tiptap/ProseMirror. Ele não inclui o modelo pago Notion do Tiptap. O estilo de interação por blocos não é um formato de armazenamento nem um modelo de prova. Colaboração em tempo real, identidades duráveis de blocos, rascunhos offline, comandos semânticos específicos de domínio e verificação de provas exigem protocolos explícitos do host e não são implícitos pelos controles de bloco. A suíte de aceitação no navegador cobre arraste real, movimentação por teclado, layouts escuros estreitos, acessibilidade e snapshots exatos de código-fonte serializado. Uma amostra separada de digitação com 2000 blocos registra os tempos entre beforeinput e o quadro de animação; essas são medições locais de diagnóstico, não INP de campo nem uma alegação de editor mais rápido.

## Importações opcionais de componentes {#opt-in-component-imports}

O Console importa seus componentes por meio de pontos de entrada dedicados do pacote. Cada ponto de entrada possui tanto JavaScript quanto declarações no build publicado, para que as aplicações possam usar navegação, feedback e tabelas de dados sem carregar mapas ou editores de texto rico.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Os seguintes grupos de componentes podem ser importados de forma independente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Use `@omnitron-dev/prism/core` para `PrismProvider` e seus hooks principais, `@omnitron-dev/prism/layouts` para composição de layouts, `@omnitron-dev/prism/state` para stores e `@omnitron-dev/prism/auth` para guards. Mapas e editores mantêm seus subcaminhos explícitos existentes e podem ser carregados apenas nas rotas que precisarem deles. O barrel raiz permanece compatível, mas as importações opcionais dão ao consumidor um controle mais rígido sobre seu grafo de dependências.

## Veja também {#see-also}

- [Blocos](./blocks.md) — composições de página inteira construídas a partir de componentes
- [Layouts](./layouts.md) — componentes de shell
- [Formulários](./forms.md) — `<Field>` + formulários orientados a esquema
- [Catálogo de hooks](./hooks-catalog.md) — mais de 25 hooks React
- [Tema](./theme.md) — cores, tipografia, modo escuro
