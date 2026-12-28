---
sidebar_position: 2
id: "pt-br/frontend/prism/components"
slug: "/pt-br/docs/frontend/prism/components"
title: "Catálogo de componentes"
description: "Referência por componente para os widgets do Prism."
locale: "pt-br"
canonicalId: "frontend/prism/components"
canonicalSha256: "f4023e5e312fb93b"
---

# Catálogo de componentes {#components-catalog}

Escolha uma tarefa, teste o exemplo e abra **Código-fonte** para inspecionar o TypeScript.
A referência continua disponível com o JavaScript desabilitado.

| Tarefa | Ir para |
| --- | --- |
| Explicar um erro ou mostrar progresso | [Status e feedback](#status--feedback) |
| Oferecer recarregamento sem perder um rascunho | [Avisos de atualização](#update-notices) |
| Apresentar registros | [Exibição de dados](#data-display) |
| Navegar entre telas | [Navegação](#navigation) |
| Coletar entrada de dados | [Formulários](#input--form) |
| Organizar uma página | [Utilitários de layout](#layout--utility) ou [layouts de página](./layouts.md) |
| Montar uma área de trabalho de documentos | [Layout de documento](#doclayout) ou [áreas de trabalho de pesquisa](./research.md) |

Use [blocos](./blocks.md) para seções completas de tela.
Confira as [importações](#per-component-subpaths) e o [comportamento de teclado](#accessibility--across-the-catalog)
antes de integrar um componente.

## Status e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Este exemplo começa em um estado válido. Selecione **Mostrar erro de validação** para inspecionar o
`FormAlert`; a mensagem pertence a este exemplo.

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
| `variant` | `'standard' \| 'filled' \| 'outlined' \| 'soft'` | `'standard'` | Peso visual |
| `icon` | `ReactNode \| false` | (derivado) | Substituição (ou `false` para ocultar) |
| `closable` | `boolean` | `false` | Mostra o botão de dispensar |

**`<FormAlert>`** é a superfície canônica para erros de formulário
**inline** — toast/snackbar é reservado para eventos transitórios em segundo
plano. Ele usa `severity="error"` por padrão; passe a mensagem como
**children** (não há prop `error`). Combine com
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

Mantenha o editor montado quando um novo build chegar. Crie um monitor por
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

O leitor acima apenas compara IDs de build. Para manutenção, use um endpoint
de status confiável que autorize ou encerre explicitamente a retenção. Decida como
exibir cada estado antes de habilitar uma resposta bloqueante.

| Snapshot | O que o usuário vê | Quando muda |
| --- | --- | --- |
| `current` | Nenhum aviso | Também é o snapshot inicial do servidor, antes da primeira leitura. |
| `scheduled` | Um anúncio não bloqueante | O campo opcional `checkAt` em milissegundos de época solicita outra leitura. Atingi-lo não pode iniciar uma retenção. |
| `holding` | Um modal com um `title` obrigatório | Um status verificado ou `updates.hold(data)` após uma recusa autenticada de manutenção. |
| `unconfirmed` | O aviso bloqueante permanece aberto | Uma leitura falhou ou a conectividade foi perdida durante a retenção. Ofereça `updates.refresh()`. |
| `available` / `load-error` | Um aviso não bloqueante com a ação fornecida por você | Um build diferente ou um erro de pré-carregamento do Vite. Um erro de recurso por si só não comprova uma atualização. |

`useUpdateMonitor` inicia e libera o observador junto com seu componente.
Os intervalos padrão são de 60 segundos normalmente e 5 segundos quando bloqueado.
As leituras expiram após 5 segundos. Abas ocultas ou offline interrompem o polling e
verificam novamente ao retornar. Uma leitura com falha por si só não pode limpar uma retenção. Mantenha o
formulário montado atrás do modal. Teclas Escape e cliques no backdrop não podem
dispensá-lo. O monitor nunca recarrega a aba nem tenta novamente uma operação do usuário.
Veja como o [Console lida com uma rota com falha](../../omnitron/console.md#publishing-console-updates).

### `<NotificationCenter>` {#notification-center}

`@omnitron-dev/prism/components/alert` também exporta `<NotificationCenter>`, uma
caixa de diálogo de notificações acessível por teclado usada pelo Console e por áreas de
trabalho de pesquisa colaborativa. Abrir a caixa de diálogo nunca marca os itens como lidos automaticamente;
o host fornece os dados autorizados e paginados `items: NotificationCenterItem[]`,
`unreadCount`, o estado de filtro `unreadOnly`, `onOpenItem`, `onMarkRead` e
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

Notificações globais transitórias. `<PrismProvider>` **não** monta um
host de snackbar automaticamente — envolva sua aplicação com `<SnackbarProvider>` (de
`@omnitron-dev/prism/components/snackbar` ou `@omnitron-dev/prism`) antes
de chamar `useSnackbar()`:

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

| Prop | Tipo | Padrão |
| ---- | ---- | ------ |
| `message` | `string` | — |
| `severity` | `'info' \| 'success' \| 'warning' \| 'error'` | `'info'` |
| `duration` | `number` (ms) | — |
| `action` | `ReactNode` | — |
| `position` | `{ vertical, horizontal }` (`SnackbarOrigin` do MUI) | — |
| `key` | `string \| number` | — |

`useSnackbar()` também expõe os atalhos `success` / `error` / `warning` /
`info` / `close`. Configure `defaultDuration`, `defaultPosition`,
`maxSnackbars` e `sx` em `<SnackbarProvider>`.

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pt-br" />

`<ConfirmDialog>` é um componente controlado — passe `open` /
`onClose` / `onConfirm` (não há hook `useConfirmDialog`):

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

`onConfirm` pode ser assíncrono — passe `loading` para exibir um spinner
enquanto ele é resolvido. Uma predefinição `<DeleteDialog>` também é exportada.

Para revisões operacionais longas em que o título e os botões de decisão devem permanecer
visíveis ao rolar as evidências, `@omnitron-dev/prism/components/confirm-dialog`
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
acionador após o fechamento via `useOverlayFocusReturn`.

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

Tooltip padrão do MUI integrado ao tema do Prism. Envolva um
único elemento filho (não um fragmento).

### `<LoadingScreen>` {#loadingscreen}

<PrismExample example="loading-screen" hydrate="visible" locale="pt-br" />

Barra de carregamento em tela cheia — o uso típico é como fallback de Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passe `portal` para renderizar por meio de um portal, ou substitua o
indicador de progresso via `slots.progress` / `slotProps.progress`.
`SplashScreen` (tela cheia com identidade visual) e `Spinner` (inline)
também são exportados.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pt-br" />

Placeholder animado enquanto os dados carregam.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` encapsula o Skeleton do MUI (`variant`: `text` /
`circular` / `rectangular`). Para placeholders compostos, use as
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

`illustration` e `icon` aceitam um `ReactNode` (não há
ilustrações nomeadas integradas). `icon` é renderizado dentro de um
contêiner circular colorido; `illustration` é renderizado como está.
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

Captura erros síncronos de renderização. Não captura erros assíncronos ou de
manipuladores de eventos — esses passam pelos manipuladores globais de erro da janela.
Omita `fallback` para usar a tela de erro integrada (com detalhes de stack
no modo de desenvolvimento).

Posicione um boundary de rota ao redor do outlet e mantenha os editores persistentes
fora dele. Se um novo valor de `resetKeys` causar a falha, o boundary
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
(Não existe uma exportação única `<Progress>` — escolha o
componente específico.)

`CountdownRing` faz contagem regressiva até um **prazo final** (`Date` ou string
ISO), e não por uma duração: ele sobrevive a uma remontagem e a uma
aba em segundo plano, cenários em que um temporizador por duração falha.
`totalMs` é apenas o denominador da fração preenchida — omita-o
para o anel começar cheio. Ele alterna para `warningColor` abaixo de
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
`change` (uma porcentagem, renderizada com direção), `icon`,
`color`, `subtitle` e `loading`. Ele estende
`Omit<CardProps, 'children'>`, portanto `title` é uma prop válida —
herdada de `Card` —, mas corresponde ao *cabeçalho do card*, não à
métrica. Um bloco que recebe `title` e `total` renderiza um cabeçalho com uma
métrica vazia abaixo dele, e é por isso que o par incorreto não parece
quebrado à primeira vista. Em contêineres estreitos, `StatCard` usa uma
container query inline (`containerType: 'inline-size'`, `containIntrinsicInlineSize: '12rem'`
quando `icon` é fornecido): a coluna de texto quebra a linha de forma limpa (`minWidth: 0`,
`overflowWrap: 'anywhere'`), os skeletons de carregamento são limitados a `maxWidth: '100%'` e
o wrapper decorativo de `icon` (`aria-hidden="true"`) é ocultado automaticamente abaixo de
`10rem`.

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visual |
| `title` | `ReactNode` | — | Título do cabeçalho do card |
| `subheader` | `ReactNode` | — | Subtítulo do cabeçalho do card |
| `headerAction` | `ReactNode` | — | Slot superior direito do cabeçalho |
| `actions` | `ReactNode` | — | Linha de ações do rodapé |
| `disablePadding` | `boolean` | `false` | Remove o padding do conteúdo |

Card estende `Card` do MUI, portanto as props do MUI (`onClick`, `elevation`,
`sx`, …) são repassadas. `CardSection` e `StatCard` também são
exportados. Os cards geralmente são organizados em um `<Grid>` — o `<Card>`
em si não gerencia o layout.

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
| `src` | `string` | — | URL da imagem; faz fallback para iniciais |
| `name` | `string` | — | Usado para iniciais + texto alternativo |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Ponto indicador de status |
| `badge` | `ReactNode` | — | Badge de canto (por exemplo, contagem) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

O fallback é **determinístico** — o mesmo nome sempre produz
a mesma cor + iniciais, para que os usuários sejam visualmente identificáveis
mesmo sem fotos.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pt-br" />

`<Badge>` encapsula o Badge do MUI (use `badgeContent` / `variant="dot"`).
Para uma sobreposição de contagem, o auxiliar `<CountBadge>` (com `count` /
`max`) é mais ergonômico; `<StatusDot>` renderiza um ponto de
status independente:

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

A tabela de baixo nível. Para a maioria das tabelas de aplicação, prefira
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) ou
`<AdminDataTable>` (reexportado de `components/admin-filters`),
que adicionam filtragem, ordenação, paginação e ações de linha.

`<Table>` é orientado a configuração — passe `columns` + `data` (ele não é
uma composição no estilo MUI de `<TableRow>` / `<TableCell>`):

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

A partir do Prism 0.4.13, defina `rowHeader: true` na coluna que identifica cada registro. Suas células se tornam cabeçalhos de linha nativos, para que um leitor de tela possa identificar o registro ao ler uma medição em outra coluna.
O componente também suporta as props `selectable`, `sortable`, `paginated`
e `loading` (consulte `TableProps`). Tanto `Table` quanto `AdminDataTable` usam um
`TableViewport` delimitado e focalizável por teclado, com um `scrollLabel` localizável.
A paginação permanece fora da região de rolagem e se adapta à largura do contêiner;
`maxHeight` limita as linhas. Células de cabeçalho fixas usam uma superfície opaca do tema.
Linhas com `onRowClick` aceitam Enter e Espaço quando a própria linha está em foco;
eventos de teclado de controles aninhados mantêm seu comportamento original.

Use `TableColumn.minWidth` ou o `sx` da tabela para manter colunas legíveis.
`AdminDataTable` aceita `minWidth` para a tabela e `ColumnDef.minWidth` para
colunas individuais. Para uma tabela MUI composta, reutilize o mesmo viewport diretamente:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantenha a paginação fora de `TableViewport`. Ele fornece apenas a região de rolagem, não os dados das
linhas, ordenação ou uma segunda implementação de paginação.

### `<Chart>` {#chart}

<PrismExample example="chart" deferred="true" hydrate="visible" locale="pt-br" />

Wrapper do ApexCharts com padrões sensíveis ao tema.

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

`useChart` mescla suas substituições nos padrões temáticos do Prism
(cores, linhas de grade, tooltips, fontes). Sempre passe por ele
em vez de passar opções brutas do ApexCharts — isso mantém o tema
consistente.

O ponto de entrada independente `components/chart` mantém os gráficos fora do barrel principal
de componentes da aplicação. A biblioteca de plotagem carrega de forma lazy. Alturas numéricas reservam o
espaço do gráfico durante o carregamento; o wrapper pode encolher dentro de áreas de trabalho flex/grid.
Tooltips e legendas herdam o tema ativo, incluindo prefixos de variáveis CSS
personalizados. `prefers-reduced-motion` desativa animações mesmo se quem chama as habilitar.

Para séries temporais operacionais, use linhas retas, unidades explícitas e rótulos de tempo
local/UTC. `{ x, y: null }` representa amostras ausentes; não substitua por zero nem conecte
lacunas longas. Forneça um nome acessível (`role="img"`, `aria-label`) e uma alternativa
tabular quando os valores exatos importarem. Os controles de seleção devem ser botões comuns
operáveis por teclado fora da imagem. `ChartLegends` quebra rótulos longos.

Valores de `type` suportados: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Não existe tipo `column` — use `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pt-br" />

Os slides são passados como **children** (não como uma prop de array `slides`):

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

Controle o estado de abertura/índice com `useLightbox` e então espalhe
`getLightboxProps()` em `<Lightbox>` (que recebe um array `slides`).
Não há prop `controller`:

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
contador, botões opcionais de download/compartilhamento.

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

Adiciona: contêiner com proporção via `ratio` (sem deslocamento de layout),
fallback em caso de erro (URL `fallbackSrc` ou um `fallback` ReactNode),
carregamento lazy por padrão (desative com `disableLazy`) e um
`placeholder` de carregamento opcional. (`ratio` é o nome da prop — não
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

Cada tag é `{ id, name, slug, postCount, … }`; a nuvem dimensiona
as tags proporcionalmente a `postCount`. `variant="list"` renderiza uma
lista ranqueada no lugar. `onTagClick` recebe o objeto completo da tag.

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

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `links` | `BreadcrumbLinkProps[]` (`{ name, href?, icon? }`) | — | A trilha de navegação |
| `heading` | `string` | — | Título da página acima dos breadcrumbs |
| `activeLast` | `boolean` | `false` | Mantém o último item clicável |
| `backHref` | `string` | — | Exibe uma seta de voltar antes do título |
| `action` | `ReactNode` | — | Slot de ação no lado direito |
| `linkComponent` | `ElementType` | — | `Link` do roteador para navegação no lado do cliente |

Passe `linkComponent` (por exemplo, o `Link` do react-router) para manter
os links de breadcrumb no lado do cliente. Forneça destinos reais aos itens ancestrais e deixe a página atual sem um `href`. A página atual é anunciada com `aria-current="page"`. Este site inclui a correção do Prism que mantém ambos os níveis legíveis no tema ativo antes da hidratação.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pt-br" />

Menu suspenso. Combina com `<IconButton>` ou qualquer gatilho:

`<Menu>` é orientado por configuração — passe `items` (um `MenuItemDef[]`) e
controle o estado de abertura/âncora com o hook `useMenu`. Não há
componentes filhos `<MenuItem>` / `<MenuDivider>`:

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

Menu suspenso em várias colunas para sites com navegação profunda. Ele é
orientado por configuração — passe um array `data` (não há componente filho
`<MegaMenuColumn>`). Use `MegaMenu` (automático) ou as variantes explícitas
`MegaMenuHorizontal` / `MegaMenuVertical` / `MegaMenuMobile`:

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

Cards compactos para hubs de navegação. `<NavCard>` navega via
`to` + `linkComponent` (não `href`); `icon` é um `ReactNode`.
`<NavCardGrid>` faz quebra automática de linha com base em `minTileWidth` (não em uma contagem
fixa de `columns`):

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

Construtor de navegação para barra lateral. O `<DashboardLayout>` usa este componente
internamente; você pode usá-lo de forma independente:

Orientado por uma prop `data` — um array de seções, cada uma com um
`subheader` opcional e um array `items` (o estado ativo é
derivado automaticamente do roteador):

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
são as variantes explícitas de layout.

### `<NavigationProgress>` {#navigationprogress}

<PrismExample example="navigation-progress" deferred="true" hydrate="visible" locale="pt-br" />

Barra de carregamento no topo da página — exibida durante transições de rota. Passe
para ela o `pathname` atual (e opcionalmente `search`) do
roteador; ela é concluída quando esses valores mudam:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (padrão de 100ms) evita piscar em transições rápidas.

### `<Stepper>` {#stepper}

<PrismExample example="stepper" hydrate="visible" locale="pt-br" />

`<Stepper>` é orientado por configuração — passe um array `steps` (não há
um componente `<Step>` separado):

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

Horizontal por padrão; passe `orientation="vertical"` para um stepper
lateral. `StepperActions` + `useStepper` cuidam da conexão de avançar/voltar/redefinir.

### `<Tabs>` / `<TabPanel>` {#tabs--tabpanel}

<PrismExample example="tabs" hydrate="visible" locale="pt-br" />

Não há um componente `<Tab>` separado. Você pode passar um array
`tabs` de `{ value, label, content }` ou compor filhos `<TabPanel>`
— `<Tabs>` constrói a faixa de abas a partir de `value` / `label` de cada painel
e renderiza o painel ativo. `onChange`
recebe diretamente o novo valor.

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

O hook `useTabs` gerencia o estado do valor ativo para você quando for
necessário fora do componente.

Abas não controladas selecionam um item habilitado. Se todos os itens estiverem desabilitados, não há
painel ativo. Para uma pré-visualização somente leitura ou uma visualização aguardando hidratação, mantenha a
seleção em estado controlado com `value` e `onChange`. O conteúdo selecionado permanece
legível enquanto `disabled` impede a interação; habilitar as abas preserva essa
seleção.

Para abas que podem ser fechadas individualmente, defina `closable: true` em cada item e forneça
`onClose(value)`. O ícone de fechar faz parte dessa aba, e **Delete** solicita
o fechamento quando a aba está com foco. Clicar em fechar não seleciona uma aba inativa.
`closeDisabled` suspende o fechamento mantendo a seleção disponível;
`closeLabel` fornece um nome acessível localizado. As mesmas opções funcionam em
filhos `TabPanel`. O fechamento é uma solicitação: quem chama é responsável pela confirmação e
remoção, além da seleção no modo controlado. O foco move para a próxima aba disponível
após a remoção, ou para a aba anterior ao fechar a última. Quando todas as abas
são removidas, quem chama deve mover o foco para o controle de criação ou outra ação lógica
seguinte. Por padrão, as abas permanecem não fecháveis.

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

Envolva o conteúdo em `<ScrollSpyProvider>`, marque cada região monitorada
com `<ScrollSpySection id="…">` e leia a seção visível
a partir do hook `useScrollSpy()` (`activeId`) para controlar sua própria
navegação. Não há um widget de navegação tudo-em-um `<ScrollSpy items={…}>`:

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

Acompanha qual seção está visível via `activeId`. Usado pelas páginas de
documentação.

### `<ScrollToTop>` {#scrolltotop}

<PrismExample example="scroll-to-top" deferred="true" hydrate="visible" locale="pt-br" />

Rola a janela de volta para o topo sempre que a rota muda —
passe o `pathname` atual do roteador:

```tsx
import { ScrollToTop } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

<ScrollToTop pathname={useLocation().pathname} />
```

(Isso redefine a rolagem na navegação — não é um botão flutuante
de "voltar ao topo". Para isso, veja o hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pt-br" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Estilização entre navegadores da rolagem nativa. Em um ponteiro preciso, o indicador de rolagem fica
transparente enquanto ocioso e aparece ao passar o cursor sobre o contêiner ou com foco de teclado interno.
A visibilidade não altera o tamanho da área de rolagem. Entrada por toque e o modo
forced-colors mantêm os controles nativos visíveis.

`autoHide` tem padrão `true`; defina `autoHide={false}` para manter o indicador persistente.
`hideScrollbar` ainda oculta explicitamente a barra preservando a rolagem.
A linha de base de CSS compartilhada dá às regiões de overflow aninhadas o mesmo comportamento.

## Entrada e formulário {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pt-br" />

`Field` é um **namespace** de entradas integradas ao react-hook-form —
você usa `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
e não um único elemento polimórfico `<Field>`. Cada campo lê do
`FormProvider` do react-hook-form ao redor por meio de `name`:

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
`Field.Phone`, `Field.CountrySelect`, `Field.Editor` e outros.

Cada campo de texto estende as props do `TextField` do MUI, além de:

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `name` | `string` | Mapeia para o campo do react-hook-form (obrigatório) |
| `rules` | `RegisterOptions` | Regras de validação do react-hook-form por campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Herdadas de `TextField` do MUI |

Quando você envolve o formulário em [`<SchemaProvider>`](./forms.md), as
mensagens do schema Zod fluem para os campos (com suporte a i18n); `rules`
faz a sobrescrita por campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pt-br" />

Um pequeno chip de status/categoria (não é uma `<label>` de formulário HTML). Use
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
`soft` (padrão), `filled`, `outlined` e `inverted`. Rótulos `soft` coloridos
medem o contraste em relação ao seu preenchimento translúcido composto sobre a
superfície `paper` do tema, em vez da cor `paper` isolada. Eles selecionam um tom com
pelo menos 4.5:1 de contraste para texto pequeno, usando a escala tonal estendida do Prism
quando necessário. Isso também contempla predefinições com papéis tonais invertidos no modo escuro.
Rótulos `inverted` usam sua superfície branca para a comparação.

As cores permanecem vinculadas às variáveis CSS do tema e ao prefixo personalizado. Paletas
simples do MUI sem um tom adequado, ou cores de marca que só podem ser resolvidas pelo
navegador, recorrem ao texto semântico. `sx` pode sobrescrever a apresentação;
ao alterar a cor da superfície ou do texto, verifique o contraste resultante. Mantenha um
estado escrito junto à cor e use tamanhos de texto legíveis dentro de visualizações
escaladas.

### `<SearchInput>` {#searchinput}

<PrismExample example="search" hydrate="visible" locale="pt-br" />

Entrada de busca com debounce e botão de limpar:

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

Quando `debounce > 0`, `onChange` é disparado essa quantidade de ms após o
usuário parar de digitar (ele recebe a string bruta) — evitando que você
precisa conectar `useDebounce` em cada ponto de chamada. Um botão de limpar já
vem integrado. `aria-label` nomeia a entrada de forma independente do placeholder;
`clearTooltip` nomeia o botão de limpar.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pt-br" />

`<DateRangePicker>` é um diálogo controlado pelo hook
`useDateRangePicker` — faça o spread do retorno do hook nele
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

Menu suspenso de países ISO 3166 com bandeiras + busca. Ele é
**livre de assets** — o consumidor fornece a lista `options` (e
opcionalmente um resolvedor `getFlagSrc`); o Prism não empacota nenhum
dado de país:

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

Editor de rich text baseado no TipTap e renderizador somente leitura. A
prop `toolbar` recebe uma **predefinição** (`'full' | 'standard' |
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

As alterações são entregues de forma síncrona na transação do editor; aplique debounce em persistências ou pré-visualizações custosas no host, não no rascunho autoritativo.

O formato de armazenamento é o documento JSON do TipTap — portátil entre
edição e visualização, indexável para busca de texto completo e mais seguro que HTML bruto.
(A exportação do renderizador é `TipTapRenderer` — observe o T maiúsculo.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pt-br" />

Use o ponto de entrada dedicado para exibir documentos TipTap salvos, Markdown ou HTML. Importe a folha de estilos uma vez na entrada da aplicação se o conteúdo incluir código destacado. O renderizador seleciona o formato a partir do conteúdo que recebe.

```tsx
import { ContentRenderer } from '@omnitron-dev/prism/components/content-renderer';
import '@omnitron-dev/prism/components/content-renderer/styles.css';

<ContentRenderer content={post.body} />
```

Props: `content`, `compact`, `className`, `sx`,
`markdownComponents` e `routerLinkComponent` (passe um `Link`
integrado ao roteador para manter links internos no lado do cliente).

### `<CommandPalette>` {#commandpalette}

<PrismExample example="commands" hydrate="visible" locale="pt-br" />

Paleta de comandos no estilo `Cmd+K`. Ela gerencia o estado de abertura por conta própria via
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

Cada ação tem o formato `{ id, title, subtitle?, group?, keywords?, icon?,
shortcut?, onSelect }`. Faz correspondência aproximada por título + palavras-chave; setas
+ Enter navegam e selecionam; Esc fecha. Passe `open` / `onOpenChange` para o
modo controlado.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pt-br" />

Barra de ferramentas de filtros acima de tabelas administrativas — tipos de filtro
`search`, `select`, `multi-select`, `date-range`, `boolean`, `number-range`.
O estado é centralizado: declare `filters` (um
`FilterConfig[]`), mantenha um único objeto `values` e atualize via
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
outros valores de filtro. Passe `dateRangeTranslations` e
`dateRangePickerTranslations` em `<FilterToolbar>` para localizar entradas `date-range`
e popovers de calendário; um `placeholder` por filtro em uma entrada `date-range`
sobrescreve o placeholder compartilhado de intervalo de datas. Um intervalo parcial, incluindo
zero numérico, conta como ativo e pode ser redefinido. `onReset` permite que o host restaure
seus próprios padrões.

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
(não há uma prop `size` predefinida). Variantes via prop `variant`:
- `temporary` (padrão) — sobrepõe o conteúdo e fecha ao clicar no backdrop
- `persistent` — empurra o conteúdo
- `permanent` — sempre visível

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pt-br" />

Um invólucro de conteúdo em pilha vertical (`gap` de seção consistente,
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
atual. Dê a cada página um ID estável e um `href` para que ela possa ser aberta em outra aba.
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

#### Restaure a página atual antes da ativação {#sidebar-position}

Com um layout estático do Lumen, o `DocSidebar` registra o inicializador para
a página atual automaticamente. Um índice personalizado pode usar o mesmo comportamento.
Coloque sua raiz **dentro** de um `nav` ou `aside` rolável. Use um título estável
e um primeiro ID de item estável no servidor e no cliente.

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

O Lumen coleta um inicializador por documento. Ele respeita o foco do teclado,
alvos de fragmento dentro da barra lateral e a rolagem manual do leitor. O
hook de servidor retorna um objeto vazio sem um renderizador coletor ou quando
desabilitado. Com scripts desabilitados, o link atual permanece marcado e utilizável.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pt-br" />

`<Accordion>` é orientado por configuração — passe um array `items` (não há
filho `<Accordion.Item>`). Apenas um aberto por padrão; passe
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
Um invólucro de conveniência `<SimpleAccordion>` também é exportado.

### `<AnimateBorder>` / `<MotionLazy>` {#animateborder--motionlazy}

<PrismExample example="motion" deferred="true" hydrate="visible" locale="pt-br" />

O módulo `animate` exporta `AnimateBorder` — um `Box` com uma
borda gradiente animada — e `MotionLazy`, um provedor que
carrega recursos do framer-motion sob demanda (não há um invólucro
genérico de entrada `<Animate type="fade-up">`):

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
`currentColor` por padrão — passe qualquer cor CSS, por exemplo um token de tema
via `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Permite colorir ícones sem exportar cópias por cor.

### Gaveta de configurações — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pt-br" />

Gaveta de configurações integrada ao app (modo de tema, layout, predefinição de cor).
Envolva o app em `<SettingsProvider>`, monte `<SettingsDrawer>`
uma vez e abra-a via hook `useSettingsDrawer` — não há um
único componente `<Settings>` com props `open`/`onClose`:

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

O estado é mantido pela store de configurações do Prism (`useSettingsStore`
de `@omnitron-dev/prism/state`) — persistido no localStorage.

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
  `useOverlayFocusReturn` (`@omnitron-dev/prism/core`) ao fechar.
- **Navegação por teclado** — suporte completo para menus, abas,
  steppers, paleta de comandos e lightbox.
- **Papéis ARIA** — atributos `role` / `aria-*` corretos.
- **Texto para leitores de tela** — auxiliar de estilo `srOnly`, `SkipLink` e
  `announceToScreenReader` (`@omnitron-dev/prism/core`) para botões somente com ícone
  e indicadores com estado.
- **Movimento reduzido** — animações respeitam `prefers-reduced-motion`.

Botões / entradas / seleções herdam a base de acessibilidade do MUI v9,
que já é compatível com WCAG 2.1 AA por padrão.

## Refs (React 19) {#refs-react-19}

Todo componente do Prism expõe seu elemento DOM subjacente por meio
da prop padrão `ref`. O React 19 encaminha `ref` diretamente pelas props
— **não há invólucro `forwardRef`** para atravessar em camadas,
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

Componentes que expõem um handle imperativo anexam o tipo do handle
por meio de um campo `ref?: Ref<HandleType>` em sua interface de props
— ergonomia idêntica no ponto de chamada, sem cerimônia de `useImperativeHandle`
no lado do consumidor.

## Props de slot da MUI v9 {#mui-v9-slot-props}

Para componentes com suporte a slots (`<TextField>`, `<Select>`,
`<Autocomplete>`, …), o Prism reexporta a API `slotProps` da MUI v9.
As formas legadas `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}`
ainda funcionam para compatibilidade retroativa, mas emitem um aviso de descontinuação
no modo de desenvolvimento da MUI v9 — migre para `slotProps={{ input: { … } }}`
etc. conforme você mexer em cada consumidor.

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

## Importação de componentes {#per-component-subpaths}

Use o barrel de componentes para os controles abaixo. O [índice de pacotes](../../reference/api-index.mdx) lista pontos de entrada dedicados para recursos maiores, como o mapa e o editor de pesquisa.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Também exportados {#also-exported}

Estes itens são exportados por `@omnitron-dev/prism/components` e não tinham uma
entrada aqui. Eles estão listados com suas assinaturas reais em vez de exemplos
inventados — o que faltava era registrar que eles existem.

### Listas e layout {#lists-and-layout}

| Componente | Assinatura | O que é |
| ---------- | ---------- | ------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Lista virtualizada sobre `@tanstack/react-virtual`. Mede as linhas conforme são montadas, portanto **alturas variáveis funcionam** e uma linha pode se expandir sem quebrar a rolagem. `getKey` deve ser estável — é o que sobrevive a uma reordenação. Defina `maxHeight` quando o pai não tiver altura limitada, por exemplo, dentro de um Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Envolve cada filho direto em uma célula de grade |
| `ContentRoot` | `div` estilizado | O contêiner tipográfico no qual o renderizador de conteúdo desenha |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navegação de documentos](#doclayout) com uma barra lateral compacta opcional |

### Conteúdo {#content}

| Componente | Assinatura | O que é |
| ---------- | ---------- | ------- |
| `Markdown` | `{ children, className, … }` | Renderizador de Markdown usado pelas páginas de conteúdo |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Um emoji de um conjunto, sem carregar o conjunto de dados do seletor |
| `FlagIcon` | `{ code, … }` | Bandeira de país, conforme usada por `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` que recorre a um ícone quando a origem falha |

### Feedback e sobreposições {#feedback-and-overlays}

| Componente | Assinatura | O que é |
| ---------- | ---------- | ------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerta dentro do fluxo em vez de na borda da página. Para erros de formulário, consulte a política em [Formulários](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sem o provedor — para uma superfície que não tem um `<PrismProvider>` acima dela |
| `CustomPopover` | `{ … }` | O popover para o qual `usePopover()` foi criado |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatares sobrepostos com uma contagem de excedentes |

### Gráficos {#charts}

| Componente | Assinatura | O que é |
| ---------- | ---------- | ------- |
| `ChartLegends` | `{ … }` | Linhas de legenda, utilizáveis separadamente de um gráfico |
| `ChartLoading` | `{ sx, className, type }` | Esqueleto em formato de gráfico |

### Componentes internos de navegação {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini`
são a API de navegação e estão documentados acima. As partes a partir das quais
eles são montados — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`,
`NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — são
exportadas para que um projeto possa construir um formato de navegação que os
quatro presets não cubram. Recorra a eles apenas nesse caso; os presets já incluem
o comportamento de acessibilidade.

### Em outras páginas {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` têm sua própria
página: [Mapas](./maps.md). Os campos `Field.*` estão em [Formulários](./forms.md).

## Documentos de pesquisa {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pt-br" />

`@omnitron-dev/prism/components/research` adiciona um pipeline com preservação de fonte de Markdown → documento tipado → React. Importe `@omnitron-dev/prism/components/research/styles.css` uma vez. Ele oferece suporte a GFM, âncoras de título Unicode estáveis, admonitions, abas, KaTeX e diagramas Mermaid estritos. `parseResearchMarkdown(source, documentId)` retorna a árvore do documento, a estrutura de tópicos dos títulos e diagnósticos; os atributos dos nós retêm as posições de origem.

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

Use `$...$` / `$$...$$` para matemática, um bloco cercado `mermaid` para diagramas e um bloco cercado `prism` contendo `{"type":"quantity","version":1,"props":{"value":3}}` para um widget registrado. `:::note`, `:::warning` e `:::tabs` com `:::tab{label="..."}` aninhado usam sintaxe de diretiva. Widgets personalizados são componentes React comuns pertencentes ao host com validação explícita e versionada de props. O código-fonte não pode importar JavaScript, registrar componentes nem conceder acesso. Os registros pertencem a cada documento, não a um estado global de processo. `TipTapRenderer` também expõe `nodeRenderers` e `inheritRegisteredNodes`; registros globais existentes continuam suportados por padrão, enquanto `ResearchDocument` desativa a herança.

HTML bruto e construções sem suporte permanecem inertes com diagnósticos de origem. Mecanismos de diagrama sem suporte retêm seu código-fonte; Pintora não é interpretado como Mermaid. O TeX é executado com `trust` desativado e limites de expansão/tamanho. O código-fonte do Mermaid não pode alterar a configuração do renderizador; o SVG renderizado é sanitizado e exibido como uma imagem SVG isolada, preservando os estilos de layout sem inserir CSS controlado pelo documento na página. Elementos ativos e links são removidos; o limite de imagem do navegador desativa scripts e recursos externos. Alterações de tema são serializadas. Os diagramas são centralizados até sua largura natural e encolhem até 75% em telas estreitas antes de rolar horizontalmente; renderizadores personalizados podem reutilizar `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`. Passe `sourceProfile="docusaurus"` ao renderizar conteúdo que usa âncoras de título `{#id}` explícitas e links de fragmento com namespace. Para renderização de mensagens não confiáveis ou privadas, `Markdown` de `@omnitron-dev/prism/components/content-renderer` aceita `embeddedMedia="text"` para exibir descrições de imagens mantendo links comuns clicáveis. Limites de fonte/AST/bloco/aresta limitam a entrada aceita, **não o tempo de execução**: o Mermaid é executado na thread principal do navegador. Widgets pertencentes ao host devem obedecer de forma independente às políticas de acessibilidade, recursos, rede e permissões do host. Este renderizador fornece apresentação, não verificação de provas nem semântica de prova específica de domínio. O host é responsável pela identidade de revisão imutável, verificação de digest, autorização e publicação. Blocos desconhecidos ou com falha preservam o código-fonte em vez de se passarem por uma verificação bem-sucedida.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pt-br" />

Um editor científico orientado a blocos que usa Tiptap/ProseMirror e o mesmo
contrato de Markdown, matemática, diagramas e widgets do `ResearchDocument`.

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
tecla pressionada. Substitua a `key` do React ao carregar outra edição ou
reconciliar explicitamente um conflito. `onChange` recebe um
`ResearchSnapshot` imutável e síncrono (`format`, `blocks`, `getSource()`);
uma operação de salvamento não aguarda uma atualização com debounce. Persista o
Markdown retornado, não o JSON interno do ProseMirror. O host é responsável por
revisões, autorização, solicitações de salvamento, conflitos e colaboração.

| Prop | Finalidade |
| ---- | ---------- |
| `initialSource` | Markdown inicial. O código-fonte original é mantido para blocos inalterados. |
| `onChange` | Snapshot da transação; mantenha o snapshot mais recente em uma ref para evitar renderizar novamente toda a aplicação. |
| `ref` | `getSnapshot()` e `focus()`. |
| `readOnly` | Bloqueia tanto os controles quanto a superfície editável. |
| `maxSourceLength` | Limite de comprimento do código-fonte em unidades de código UTF-16, limitado pelo limite global do analisador de pesquisa. |
| `labels`, `previewLabels` | Controles do editor e rótulos compartilhados de pré-visualização científica. |
| `widgets` | Registro `ResearchWidgets` explícito e com escopo definido. |
| `insertions` | Receitas de blocos adicionais `{ id, label, source, keywords? }` fornecidas pelo host. |
| `blockControls` | Exibe uma calha contextual de blocos (padrão `true`). Os comandos de teclado continuam disponíveis quando oculta. |
| `className`, `sx` | Personalização de apresentação compatível com o tema. |

Digite `/` em um parágrafo vazio para abrir a paleta de inserção. Títulos, listas,
listas de tarefas, código, equações em linha e tabelas GFM simples têm estrutura
editável. Equações em bloco, diagramas, widgets registrados e sintaxe sem suporte
preservam o código-fonte como blocos atômicos com uma pré-visualização científica e
um diálogo de código-fonte. A calha contextual oferece inserção e um menu de bloco
no bloco sob o cursor ou selecionado. Arraste a alça para reordenar; use o menu em
dispositivos sensíveis ao toque. Ctrl/Command + Alt + Cima/Baixo move o bloco atual
sem um ponteiro. Todos os três caminhos compartilham transações do ProseMirror
baseadas em identidade, rejeitam identidades obsoletas e preservam o cursor dentro
de um parágrafo movido. Cada operação discreta de bloco é uma etapa independente de
desfazer, separada da digitação adjacente. Os rótulos `blockMenu` e `dragBlock`
são localizáveis. Apenas uma calha é montada para o documento; o conteúdo científico
não é copiado para uma segunda árvore DOM editável. Edições de documento inteiro e
de código-fonte de bloco são operações explícitas. Mudar para `readOnly` fecha
diálogos de edição abertos e bloqueia comandos de transação. Mesclagens de células
de tabela sem suporte e operações acima do orçamento são rejeitadas, não achatadas
ou truncadas silenciosamente.

Blocos intocados preservam as quebras de linha e a sintaxe originais. Blocos
suportados editados são serializados com escape de Markdown. Isto **não** é uma
garantia de preservação exata de bytes após cada edição: a transferência pela área
de transferência HTML pode canonizar o Markdown comum. Átomos de fórmula, código-fonte
científico opaco e formatação suportada são mantidos. Links no estilo de referência,
tabelas alinhadas e construções desconhecidas permanecem como blocos de código-fonte
em vez de serem aproximados de forma destrutiva. IDs de bloco de sessão não são IDs
estáveis de publicação ou citação; mantenha a identidade imutável de edição e os
localizadores de origem no modelo da aplicação.

Pré-visualizações científicas são ativadas perto da viewport. O React não renderiza
novamente o documento pai a cada transação; a serialização de blocos inalterados é
armazenada em cache por nó imutável do ProseMirror. A serialização e a validação
estrutural ainda têm custos proporcionais ao documento, e as node views do React têm
um custo. Meça a latência de entrada do navegador separadamente da análise ou
serialização; nenhuma garantia de edição em tempo constante ou de tamanho arbitrário
de documento é feita.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pt-br" />

Uma superfície React Flow configurável para relações de conhecimento tipadas. O modelo
de dados é independente das coordenadas de nós do React Flow. Uma relação é um nó
de primeira classe com ocorrências de entrada e saída ordenadas e nomeadas; ela não é achatada em
arestas em pares não relacionadas.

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

O componente não certifica a relação. O host determina se ela
representa citação, hipótese, derivação ou outra relação. Participantes
repetidos em papéis diferentes são preservados e ciclos são permitidos. A validação
de entrada rejeita identidades duplicadas e referências pendentes. IDs de entidade e de
relação possuem namespaces independentes.

| Prop | Finalidade |
| ---- | ---------- |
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
| `className`, `sx` | Estilização e integração com tema. |

O índice pesquisável e o mapa compartilham a seleção. O controle de expandir abre um espaço de trabalho acessível em tela cheia cujo diálogo recebe seu nome acessível a partir do título visível do grafo (`aria-labelledby`), mantendo a seleção e o layout; Escape ou recolher fecha o diálogo e restaura o foco do teclado para o botão de expandir (`labels.title`, `labels.expand` e `labels.collapse` localizam esses controles). Controles de índice acessíveis por teclado
e uma visualização em lista oferecem alternativas à navegação espacial. Uma vizinhança
limitada admite uma relação apenas em conjunto com todas as suas extremidades. A UI
informa explicitamente as relações omitidas. Um grafo grande começa com um índice a partir do
qual o usuário escolhe uma vizinhança; uma aresta ausente nessa visualização não
significa uma relação ausente. Passe apenas dados autorizados: esse orçamento
de apresentação não é controle de acesso, limite de armazenamento nem substituto para paginação
no servidor. A grade padrão é um layout inicial determinístico, não uma ordenação
causal. Use `entityNodeId` e `relationNodeId` ao fornecer coordenadas.

Os rótulos de papel compartilham uma mesma camada de posicionamento medida. Cada ocorrência ordenada mantém
seu texto e identidade completos, incluindo participantes repetidos. O Prism mede a
caixa de rótulo renderizada, quebra papéis longos em linhas e posiciona as caixas sem sobrepor outros rótulos e
nós. Rótulos deslocados possuem uma linha pontilhada até o ponto médio de seu próprio caminho. O
posicionamento é determinístico para a geometria medida; ele não garante um
layout globalmente mínimo nem codifica prioridade semântica por meio da posição.

O componente recalcula o posicionamento quando caminhos, texto, fontes ou dimensões dos nós
mudam. Pan e zoom transformam a mesma geometria de mundo. O controle de ajustar à tela inclui
rótulos fora dos limites do nó; edições subsequentes preservam o viewport do usuário.
Todas as arestas admitidas permanecem montadas para que o culling de viewport não descarte
papéis silenciosamente nem altere seu posicionamento. `visibleBudget` ainda limita a
projeção de incidência admitida. Selecione uma linha para inspecionar sua relação e sua lista
completa e ordenada de portas; o índice pesquisável continua sendo uma alternativa por teclado. Use
`useKnowledgeNavigation` de `@omnitron-dev/prism/components/knowledge-graph`
para gerenciar a navegação de vizinhança aninhada (`KnowledgeLocation`,
`KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) preservando o foco.

### Escolhas de motor e escopo {#engine-choices-and-scope}

O editor científico estende a stack existente de Tiptap/ProseMirror, evitando
um segundo modelo de documento incompatível. O BlockNote oferece uma experiência em blocos
pronta sobre ProseMirror; o Lexical oferece outro estado de editor e sistema de
plugins; Slate/Plate, Milkdown, Editor.js e Quill oferecem contratos de integração
diferentes. Nenhum é automaticamente mais rápido para essa carga de trabalho. O caminho escolhido
mantém o design MUI controlado pelo host do Prism, a preservação de Markdown e a renderização científica
sob um único contrato. O
[guia de desempenho](https://tiptap.dev/docs/guides/performance) do Tiptap orientou
as assinaturas de transação e a renderização React isolada.

O React Flow é usado para diagramas de relação interativos e inspecionáveis. Seu
[guia de desempenho](https://reactflow.dev/learn/advanced-use/performance)
orienta componentes de nó estáveis, projeções memoizadas e visualizações limitadas.
Renderizadores Canvas ou WebGL como Cytoscape ou Sigma continuam sendo escolhas possíveis no nível
do host para visões gerais agregadas após medir a escala real. O componente
atual não é um canvas irrestrito de milhões de nós nem um motor de raciocínio
semântico. Ambos os componentes oferecem suporte a rótulos, dados, políticas e registros de extensão
controlados pela aplicação; nenhum exige um backend de domínio específico.

O editor de pesquisa do Prism é uma interface implementada de forma independente sobre o núcleo
aberto Tiptap/ProseMirror. Ele não inclui o template pago Tiptap Notion.
O estilo de interação em blocos não é um formato de armazenamento nem um modelo de prova. Colaboração
em tempo real, identidades duráveis de blocos, rascunhos offline, comandos semânticos específicos de domínio
e verificação de provas exigem protocolos explícitos do host e não estão implícitos nos
controles de bloco. A suíte de aceitação no navegador cobre arraste real, movimentação por
teclado, layouts escuros estreitos, acessibilidade e snapshots exatos do código-fonte serializado.
Uma amostra separada de digitação com 2000 blocos registra tempos de `beforeinput` até o frame de animação;
essas são medições de diagnóstico locais, não INP em campo nem uma afirmação de editor mais rápido.

### Componentes exportados adicionais {#additional-exported-components}

| Componente / auxiliar | Ponto de entrada | Finalidade |
| --- | --- | --- |
| `<EmojiPicker>` | `@omnitron-dev/prism/components/emoji-picker` | Seletor de emojis pesquisável (conjunto de dados de ~80 kB gz; importe pelo seu subcaminho para mantê-lo restrito à rota) |
| `<CursorPagination>` | `@omnitron-dev/prism/components/table` | Barra de paginação acessível por cursor opaco (`first`, `previous`, `next`, `pending`, `labels`, `status`) com preservação de foco |
| `<Rail>` | `@omnitron-dev/prism/components` | Trilho horizontal de itens com scroll-snap em CSS, `itemWidth` responsivo e setas de rolagem sensíveis ao hover |
| `<DeadlineChip>` / `deadlineUrgency` / `relativeTimeLeft` | `@omnitron-dev/prism/components` | Chip de status de contagem regressiva sensível à localidade com transição entre `later` → `soon` → `urgent` → `overdue` e tooltip `<time>` |
| `<SponsoredSlot>` / `DEFAULT_SPONSORED_SLOT_LABELS` | `@omnitron-dev/prism/components` | Espaço de posicionamento recolhível `tile`/`banner`/`compact` com estado de carregamento que preserva o layout |
| `useAccordion` | `@omnitron-dev/prism/components` | Auxiliar de estado controlado/não controlado para acordeão |
| `useErrorBoundary` / `parseStackTrace` / `getErrorLocation` | `@omnitron-dev/prism/components/error-boundary` | Acionamento imperativo de boundary e auxiliares de parsing de stack-frame |
| `remarkSpoiler` / `htmlToMarkdown` / `isMarkdownContent` | `@omnitron-dev/prism/components/content-renderer` | Plugin de spoiler em Markdown e auxiliares de conversão HTML↔Markdown |
| `BubbleToolbar` / `ClearFormat` / `TextTransform` / `resolveToolbar` / `useToolbarState` | `@omnitron-dev/prism/components/editor` | Primitivas e extensões personalizáveis de barra de ferramentas do TipTap |

## Importações opcionais de componentes {#opt-in-component-imports}

O Console importa seus componentes por meio de pontos de entrada dedicados do pacote. Cada entrada possui tanto JavaScript quanto declarações na compilação publicada, para que as aplicações possam usar navegação, feedback e tabelas de dados sem carregar mapas ou editores de texto rico.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Os seguintes grupos de componentes podem ser importados de forma independente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/content-renderer`, `@omnitron-dev/prism/components/doc-layout`, `@omnitron-dev/prism/components/editor`, `@omnitron-dev/prism/components/emoji-picker`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/knowledge-graph`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/map`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/research`, `@omnitron-dev/prism/components/research-editor`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs` (além de subcaminhos dedicados de folha de estilos `*/styles.css` para `chart`, `content-renderer`, `knowledge-graph`, `map`, `research` e `research-editor`).

Use `@omnitron-dev/prism/core` para `PrismProvider` e seus hooks principais, `@omnitron-dev/prism/ui` para primitivas leves do MUI v9 e `PrismDatePicker`, `@omnitron-dev/prism/layouts` para composição de layouts, `@omnitron-dev/prism/state` para stores e `@omnitron-dev/prism/netron` para RPC e guards de autenticação. O barrel raiz permanece compatível, mas importações opcionais dão ao consumidor um controle mais preciso sobre seu grafo de dependências.

## Veja também {#see-also}

- [Blocos](./blocks.md) — composições de página inteira construídas a partir de componentes
- [Layouts](./layouts.md) — componentes de shell
- [Formulários](./forms.md) — `<Field>` + formulários orientados por schema
- [Catálogo de hooks](./hooks-catalog.md) — todos os 55 hooks React
- [Tema](./theme.md) — cores, tipografia, modo escuro
