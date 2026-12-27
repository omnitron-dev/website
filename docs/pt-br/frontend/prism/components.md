---
sidebar_position: 2
id: "pt-br/frontend/prism/components"
slug: "/pt-br/docs/frontend/prism/components"
title: "Catálogo de componentes"
description: "Referência por componente para os widgets do Prism."
locale: "pt-br"
canonicalId: "frontend/prism/components"
canonicalSha256: "978d64acbedfcd66"
---

# Catálogo de componentes {#components-catalog}

Escolha uma tarefa, teste o exemplo e abra **Source code** para inspecionar o TypeScript.
A referência continua disponível com o JavaScript desativado.

| Tarefa | Ir para |
| --- | --- |
| Explicar um erro ou mostrar progresso | [Status e feedback](#status--feedback) |
| Oferecer recarregamento sem perder um rascunho | [Avisos de atualização](#update-notices) |
| Apresentar registros | [Exibição de dados](#data-display) |
| Navegar entre telas | [Navegação](#navigation) |
| Coletar entradas | [Formulários](#input--form) |
| Organizar uma página | [Utilitários de layout](#layout--utility) ou [layouts de página](./layouts.md) |
| Montar uma área de trabalho de documentos | [Layout de documento](#doclayout) ou [áreas de trabalho de pesquisa](./research.md) |

Use [blocos](./blocks.md) para seções completas de tela.
Verifique as [importações](#per-component-subpaths) e o [comportamento de teclado](#accessibility--across-the-catalog)
antes de integrar um componente.

## Status e feedback {#status--feedback}

### `<Alert>` / `<FormAlert>` {#alert--formalert}

Este exemplo começa em um estado válido. Selecione **Show validation error** para inspecionar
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
| `onClose` | `() => void` | — | Renderiza o botão de fechar |
| `variant` | `'standard' \| 'filled' \| 'outlined'` | `'standard'` | Peso visual |
| `icon` | `ReactNode \| false` | (derivado) | Substituição (ou `false` para ocultar) |
| `closable` | `boolean` | `false` | Mostra o botão de fechar |

**`<FormAlert>`** é a superfície canônica para erros de formulário **inline**
— toast/snackbar é reservado para eventos transitórios em segundo plano.
Ele usa `severity="error"` por padrão; passe a mensagem como
**children** (não há uma prop `error`). Combine com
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
aplicação e renderize o aviso dele acima do roteador. O leitor pertence à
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

O leitor acima compara apenas IDs de build. Para manutenção, use um endpoint
de status confiável que autorize ou encerre explicitamente a retenção (hold). Decida como
exibir cada estado antes de habilitar uma resposta bloqueante.

| Snapshot | O que o usuário vê | Quando muda |
| --- | --- | --- |
| `current` | Nenhum aviso | Também é o snapshot inicial do servidor, antes da primeira leitura. |
| `scheduled` | Um anúncio não bloqueante | O campo opcional `checkAt` em milissegundos de época solicita outra leitura. Atingi-lo não pode iniciar uma retenção. |
| `holding` | Um modal com `title` obrigatório | Um status verificado ou `updates.hold(data)` após uma recusa de manutenção autenticada. |
| `unconfirmed` | O aviso bloqueante permanece aberto | Uma leitura falhou ou a conectividade foi perdida durante a retenção. Ofereça `updates.refresh()`. |
| `available` / `load-error` | Um aviso não bloqueante com a ação fornecida por você | Um build diferente ou um erro de pré-carregamento do Vite. Um erro de recurso isolado não comprova uma atualização. |

`useUpdateMonitor` inicia e libera o observador junto com o componente.
Os intervalos padrão são de 60 segundos normalmente e 5 segundos durante o bloqueio.
As leituras atingem o tempo limite após 5 segundos. Abas ocultas ou offline interrompem a verificação periódica e
verificam novamente ao retornar. Uma leitura com falha, por si só, não pode limpar uma retenção. Mantenha o
formulário montado atrás do modal. A tecla Escape e cliques no fundo (backdrop) não podem fechá-lo.
O monitor nunca recarrega a aba nem repete uma operação do usuário.
Veja como [o Console lida com uma rota com falha](../../omnitron/console.md#publishing-console-updates).

### `<Snackbar>` {#snackbar}

<PrismExample example="snackbar" hydrate="visible" locale="pt-br" />

Notificações globais transitórias. Montado uma única vez por `<PrismProvider>`;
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
| `position` | `{ vertical, horizontal }` (MUI `SnackbarOrigin`) | — |
| `key` | `string \| number` | — |

`useSnackbar()` também expõe atalhos de `success` / `error` / `warning` /
`info` / `close`. O limite máximo de empilhamento é configurado no
nível do provedor (`maxSnackbars`).

### `<ConfirmDialog>` {#confirmdialog}

<PrismExample example="confirm-dialog" hydrate="visible" locale="pt-br" />

`<ConfirmDialog>` é um componente controlado — passe `open` /
`onClose` / `onConfirm` (não há um hook `useConfirmDialog`):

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

`onConfirm` pode ser assíncrono — passe `loading` para mostrar um indicador giratório (spinner)
enquanto ele é resolvido. Um preset `<DeleteDialog>` também é exportado.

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

Barra de carregamento em tela cheia — o uso típico é o fallback do Suspense:

```tsx
import { LoadingScreen } from '@omnitron-dev/prism';

<Suspense fallback={<LoadingScreen />}>
  <Outlet />
</Suspense>
```

Passe `portal` para renderizar por meio de um portal, ou substitua o
indicador de progresso via `slots.progress` / `slotProps.progress`.
`SplashScreen` (tela cheia com identidade visual) e `Spinner` (inline) também são
exportados.

### `<Skeleton>` {#skeleton}

<PrismExample example="skeleton" hydrate="visible" locale="pt-br" />

Placeholder animado enquanto os dados carregam.

```tsx
import { Skeleton, CardSkeleton, TableSkeleton }
  from '@omnitron-dev/prism';

{isLoading ? <Skeleton variant="rectangular" height={200} /> : <Chart type="line" series={series} />}
```

`<Skeleton>` envolve o Skeleton do MUI (`variant`: `text` /
`circular` / `rectangular`). Para placeholders compostos, use as
exportações dedicadas `<CardSkeleton>` e `<TableSkeleton>`.

### `<EmptyContent>` {#emptycontent}

<PrismExample example="empty-content" hydrate="visible" locale="pt-br" />

Cartão amigável de estado vazio. Use em toda lista que possa ficar vazia.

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

Tanto `illustration` quanto `icon` aceitam um `ReactNode` (não há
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

Captura erros síncronos de renderização. Não captura erros assíncronos nem de
manipuladores de eventos — esses passam pelos manipuladores globais de erro de `window`.
Omita `fallback` para usar a tela de erro integrada (com detalhes da pilha de chamadas em modo dev).

Posicione um boundary de rota ao redor do outlet e mantenha editores persistentes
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

Variantes linear e circular; modos determinado e indeterminado.
(Não existe uma exportação única `<Progress>` — escolha o
componente específico.)

`CountdownRing` faz a contagem regressiva até um **prazo final** (`Date` ou string
ISO), não por uma duração: ele sobrevive a uma remontagem e a uma
aba em segundo plano, situações em que um temporizador por duração falha.
`totalMs` é apenas o denominador da fração preenchida — omita-o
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
herdada de `Card` —, mas corresponde ao *cabeçalho do card*, não à
estatística. Um bloco que recebe `title` e `total` renderiza um cabeçalho
com uma estatística vazia abaixo dele, motivo pelo qual o par errado não
parece quebrado à primeira vista.

| Prop | Tipo | Padrão | Observações |
| ---- | ---- | ------ | ----------- |
| `variant` | `'elevation' \| 'outlined' \| 'soft'` | `'elevation'` | Peso visual |
| `title` | `ReactNode` | — | Título do cabeçalho do card |
| `subheader` | `ReactNode` | — | Subtítulo do cabeçalho do card |
| `headerAction` | `ReactNode` | — | Slot superior direito do cabeçalho |
| `actions` | `ReactNode` | — | Linha de ações do rodapé |
| `disablePadding` | `boolean` | `false` | Remove o padding do conteúdo |

O `Card` estende o `Card` do MUI, portanto as props do MUI (`onClick`, `elevation`,
`sx`, …) são repassadas diretamente. `CardSection` e `StatCard` também são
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
| `src` | `string` | — | URL da imagem; recorre às iniciais como fallback |
| `name` | `string` | — | Usado para as iniciais + texto alternativo |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl'` | `'md'` | |
| `online` / `offline` | `boolean` | — | Ponto indicador de status |
| `badge` | `ReactNode` | — | Selo de canto (ex.: contagem) |
| `badgeColor` | `'primary' \| 'secondary' \| 'success' \| 'warning' \| 'error' \| 'info'` | — | |
| `shape` | `'circular' \| 'rounded' \| 'square'` | `'circular'` | |

O fallback é **determinístico** — o mesmo nome sempre produz
a mesma cor e as mesmas iniciais, permitindo identificar visualmente os usuários
mesmo sem fotos.

### `<Badge>` {#badge}

<PrismExample example="badge" hydrate="visible" locale="pt-br" />

`<Badge>` encapsula o Badge do MUI (use `badgeContent` / `variant="dot"`).
Para uma sobreposição de contagem, o auxiliar `<CountBadge>` (com `count` /
`max`) é mais ergonômico; `<StatusDot>` renderiza um ponto de status
isolado:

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

A tabela de baixo nível. Para a maioria das tabelas de aplicação, dê preferência a
[`<DataGridBlock>`](./blocks.md#datagridblock--filterable--sortable--paginated-table) ou
`<AdminDataTable>` (reexportado de `components/admin-filters`),
que adicionam filtragem, ordenação, paginação e ações por linha.

`<Table>` é orientada por configuração — passe `columns` + `data` (não é
uma composição no estilo MUI com `<TableRow>` / `<TableCell>`):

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

A partir do Prism 0.4.13, defina `rowHeader: true` na coluna que identifica cada registro. Suas células tornam-se cabeçalhos de linha nativos, permitindo que leitores de tela identifiquem o registro ao ler uma métrica em outra coluna.
O componente também aceita as props `selectable`, `sortable`, `paginated`
e `loading` (consulte `TableProps`). Tanto `Table` quanto `AdminDataTable` usam um
`TableViewport` delimitado e focável pelo teclado com um `scrollLabel` localizável.
A paginação permanece fora da região de rolagem e se adapta à largura do contêiner;
`maxHeight` limita as linhas. Células de cabeçalho fixas usam uma superfície opaca do tema.
Linhas com `onRowClick` aceitam Enter e Espaço quando a própria linha está focada;
eventos de teclado de controles aninhados mantêm seu comportamento original.

Use `TableColumn.minWidth` ou a prop `sx` da tabela para manter colunas legíveis.
`AdminDataTable` aceita `minWidth` para a tabela e `ColumnDef.minWidth` para
colunas individuais. Para uma tabela MUI composta manualmente, reutilize o mesmo viewport diretamente:

```tsx
import { TableViewport } from '@omnitron-dev/prism/components/table';
import MuiTable from '@mui/material/Table';

<TableViewport label="Deployment history" maxHeight={480}>
  <MuiTable stickyHeader sx={{ minWidth: 640 }}>{/* table sections */}</MuiTable>
</TableViewport>
```

Mantenha a paginação fora do `TableViewport`. Ele fornece a região de rolagem, não os dados
das linhas, a ordenação ou uma segunda implementação de paginação.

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

`useChart` mescla suas sobrescritas aos padrões com tema do Prism
(cores, linhas de grade, tooltips, fontes). Sempre passe por ele
em vez de fornecer opções brutas do ApexCharts — isso mantém o tema
consistente.

O ponto de entrada isolado `components/chart` mantém os gráficos fora do barrel
principal de componentes da aplicação. A biblioteca de plotagem é carregada de forma preguiçosa. Alturas numéricas reservam o
espaço do gráfico durante o carregamento; o wrapper pode encolher dentro de áreas de trabalho flex/grid.
Tooltips e legendas herdam o tema ativo, incluindo prefixos personalizados de variáveis
CSS. `prefers-reduced-motion` desativa as animações mesmo que o chamador as habilite.

Para séries temporais operacionais, use linhas retas, unidades explícitas e rótulos de horário
local/UTC. `{ x, y: null }` representa amostras ausentes; não substitua por zero nem conecte
lacunas longas. Forneça um nome acessível (`role="img"`, `aria-label`) e uma alternativa
tabular quando valores exatos forem importantes. Os controles de seleção devem ser botões
comuns operáveis por teclado fora da imagem. `ChartLegends` faz a quebra de linha para rótulos longos.

Valores de `type` suportados: `line`, `area`, `bar`, `pie`, `donut`,
`radialBar`, `scatter`, `bubble`, `heatmap`, `candlestick`,
`boxPlot`, `radar`, `polarArea`, `rangeBar`, `rangeArea`,
`treemap`. (Não existe o tipo `column` — use `bar`.)

### `<Carousel>` {#carousel}

<PrismExample example="carousel" deferred="true" hydrate="visible" locale="pt-br" />

Os slides são passados como **children** (não por uma prop de array `slides`):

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

Controle o estado de abertura e índice com `useLightbox` e, em seguida, faça o spread de
`getLightboxProps()` em `<Lightbox>` (que recebe um array `slides`).
Não existe uma prop `controller`:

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

Adiciona: contêiner com proporção de aspecto via `ratio` (sem deslocamento de layout),
fallback em caso de erro (URL em `fallbackSrc` ou um ReactNode em `fallback`),
carregamento preguiçoso por padrão (desative com `disableLazy`) e um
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

Cada tag tem o formato `{ id, name, slug, postCount, … }`; a nuvem dimensiona
as tags proporcionalmente a `postCount`. `variant="list"` renderiza uma
lista classificada em seu lugar. `onTagClick` recebe o objeto completo da tag.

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
| `heading` | `string` | — | Título da página acima da trilha |
| `activeLast` | `boolean` | `false` | Mantém o último item clicável |
| `backHref` | `string` | — | Exibe uma seta de voltar antes do título |
| `action` | `ReactNode` | — | Espaço para ação no lado direito |
| `linkComponent` | `ElementType` | — | `Link` do roteador para navegação no cliente |

Passe `linkComponent` (por exemplo, o `Link` do react-router) para manter
os links do breadcrumb no lado do cliente. Dê destinos reais aos itens ancestrais e deixe a página atual sem um `href`. A página atual é anunciada com `aria-current="page"`. Este site inclui a correção do Prism que mantém ambos os níveis legíveis no tema ativo antes da hidratação.

### `<Menu>` {#menu}

<PrismExample example="menu" hydrate="visible" locale="pt-br" />

Menu suspenso. Combina com `<IconButton>` ou qualquer gatilho:

`<Menu>` é orientado por configuração — passe `items` (um `MenuItemDef[]`) e
controle o estado de abertura/âncora com o hook `useMenu`. Não existem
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
orientado por configuração — passe um array `data` (não existe componente filho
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

Cartões compactos para centrais de navegação. `<NavCard>` navega via
`to` + `linkComponent` (não `href`); `icon` é um `ReactNode`.
`<NavCardGrid>` quebra linha automaticamente com base em `minTileWidth` (não uma contagem fixa
de `columns`):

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

Construtor de navegação da barra lateral. O `<DashboardLayout>` usa isso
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
a ela o `pathname` atual (e opcionalmente `search`) do
roteador; ela é concluída quando esses valores mudam:

```tsx
import { NavigationProgress } from '@omnitron-dev/prism';
import { useLocation } from 'react-router-dom';

const { pathname, search } = useLocation();

<NavigationProgress pathname={pathname} search={search} />
```

`delay` (padrão de 100 ms) evita cintilações em transições rápidas.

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

Não há um componente `<Tab>` separado. Passe um array `tabs`
de `{ value, label, content }` ou componha filhos `<TabPanel>`
— `<Tabs>` monta a faixa de abas a partir de `value` / `label` de cada painel
e renderiza o ativo. `onChange` recebe o novo valor diretamente.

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

O hook `useTabs` gerencia o estado do valor ativo para você quando
precisar dele fora do componente.

Abas não controladas selecionam um item habilitado. Se todos os itens estiverem desabilitados, não há
painel ativo. Para uma visualização somente leitura ou uma exibição aguardando hidratação, mantenha a
seleção no estado controlado de `value` e `onChange`. O conteúdo selecionado permanece
legível enquanto `disabled` impede a entrada; habilitar as abas preserva essa
seleção.

Para abas que podem ser fechadas individualmente, defina `closable: true` em cada item e forneça
`onClose(value)`. O ícone de fechar faz parte da aba e **Delete** solicita
o fechamento quando a aba está com foco. Clicar em fechar não seleciona uma aba inativa.
`closeDisabled` suspende o fechamento mantendo a seleção disponível;
`closeLabel` fornece um nome acessível localizado. As mesmas opções funcionam em
filhos `TabPanel`. O fechamento é uma solicitação: o chamador é responsável pela confirmação e
remoção, além da seleção no modo controlado. O foco vai para a próxima aba disponível
após a remoção, ou para a aba anterior ao fechar a última. Quando todas as abas
são removidas, o chamador deve focar o controle de criação ou outra ação seguinte
lógica. Por padrão, as abas permanecem não fecháveis.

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

Envolva o conteúdo em `<ScrollSpyProvider>`, marque cada região rastreada
com `<ScrollSpySection id="…">` e leia a seção visível
do hook `useScrollSpy()` (`activeId`) para controlar sua própria
navegação. Não há um widget de navegação completo `<ScrollSpy items={…}>`:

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

Rastreia qual seção está visível via `activeId`. Usado pelas páginas
de documentação.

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
de "voltar ao topo". Para isso, consulte o hook `useBackToTop`.)

### `<Scrollbar>` {#scrollbar}

<PrismExample example="scrollbar" hydrate="visible" locale="pt-br" />

```tsx
import { Scrollbar } from '@omnitron-dev/prism';

<Scrollbar sx={{ maxHeight: 400 }}>
  <LongContent />
</Scrollbar>
```

Estilização entre navegadores da rolagem nativa. Em um ponteiro fino, o indicador de rolagem é
transparente enquanto ocioso e aparece ao passar o mouse sobre o contêiner ou com foco do teclado interno.
A visibilidade não altera o tamanho da área de rolagem. Entrada por toque e modo de cores forçadas
mantêm os controles nativos visíveis e acessíveis.

`autoHide` tem `true` como padrão; defina `autoHide={false}` para manter o indicador persistente.
`hideScrollbar` ainda oculta explicitamente a barra enquanto preserva a rolagem.
A base compartilhada de CSS dá às regiões de overflow aninhadas o mesmo comportamento.

## Entrada e formulários {#input--form}

### `Field` (namespace: `Field.Text`, `Field.Select`, …) {#field}

<PrismExample example="field" hydrate="visible" locale="pt-br" />

`Field` é um **namespace** de entradas integradas ao react-hook-form —
você usa `<Field.Text>`, `<Field.Select>`, `<Field.Number>`, etc.,
e não um único elemento `<Field>` polimórfico. Cada campo lê do
`FormProvider` do react-hook-form envolvente pelo `name`:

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

Cada campo de texto estende as props de `TextField` do MUI além de:

| Prop | Tipo | Notas |
| ---- | ---- | ----- |
| `name` | `string` | Mapeia para o campo do react-hook-form (obrigatório) |
| `rules` | `RegisterOptions` | Regras de validação do react-hook-form por campo |
| `label` / `multiline` / `rows` / `type` / `placeholder` / `helperText` | — | Herdadas do `TextField` do MUI |

Quando você envolve o formulário em [`<SchemaProvider>`](./forms.md),
as mensagens do schema Zod fluem para os campos (com suporte a i18n);
`rules` sobrescreve por campo.

### `<Label>` {#label}

<PrismExample example="label" hydrate="visible" locale="pt-br" />

Um pequeno chip de status/categoria (não um `<label>` de formulário HTML). Use
`color` + `variant` para pílulas de status; `StatusLabel` e
`BooleanLabel` são predefinições:

```tsx
import { Label, StatusLabel, BooleanLabel }
  from '@omnitron-dev/prism';

<Label color="success" variant="soft">Active</Label>
<Label color="warning" startIcon={<ClockIcon />}>Pending</Label>
<BooleanLabel value={isEnabled} />
```

A entrada isolada é `@omnitron-dev/prism/components/label`. As variantes são
`soft` (padrão), `filled`, `outlined` e `inverted`. Rótulos `soft` coloridos
medem o contraste em relação ao seu preenchimento translúcido composto sobre a
superfície `paper` do tema, em vez da cor `paper` isolada. Eles selecionam um
tom com pelo menos 4,5:1 de contraste para texto pequeno, usando a escala tonal
estendida do Prism quando necessário. Isso também contempla predefinições com
papéis tonais invertidos no modo escuro. Rótulos `inverted` usam sua superfície
branca para a comparação.

As cores permanecem vinculadas às variáveis CSS do tema e ao prefixo
personalizado. Paletas simples do MUI sem um tom adequado, ou cores de marca
que só podem ser resolvidas pelo navegador, recorrem ao texto semântico. `sx`
pode sobrescrever a apresentação; ao alterar a cor da superfície ou do texto,
verifique o contraste resultante. Mantenha um estado escrito junto à cor e use
tamanhos de texto legíveis dentro de visualizações em escala.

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

Quando `debounce > 0`, `onChange` é disparado após essa quantidade de ms
depois que o usuário para de digitar (ele recebe a string bruta) — evitando
que você precise conectar `useDebouncedValue` em cada ponto de uso. Um botão
de limpar já vem integrado. `aria-label` nomeia o campo independentemente do seu
placeholder; `clearTooltip` nomeia o botão de limpar.

### `<DateRangePicker>` {#daterangepicker}

<PrismExample example="date-range" hydrate="visible" locale="pt-br" />

`<DateRangePicker>` é um diálogo controlado pelo hook
`useDateRangePicker` — espalhe o retorno do hook sobre ele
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

Seletor suspenso de países ISO 3166 com bandeiras + busca. Ele é
**livre de assets** — o consumidor fornece a lista `options` (e,
opcionalmente, um resolvedor `getFlagSrc`); o Prism não empacota
dados de países:

```tsx
<CountrySelect
  value={country}                    // lowercase iso2, or null
  onChange={setCountry}              // receives lowercase iso2 | null
  options={countries}               // ReadonlyArray<CountryOption>
  getFlagSrc={(iso2) => `/flags/${iso2}.svg`}
/>
```

Valor e alteração usam o código ISO 3166-1 alpha-2 em minúsculas.

### `<Editor>` + `<TipTapRenderer>` {#editor--tiptaprenderer}

<PrismExample example="editor" deferred="true" hydrate="visible" locale="pt-br" />

Editor rich-text baseado em TipTap e renderizador somente leitura. A prop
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

As alterações são entregues de forma síncrona na transação do editor; faça
debounce de persistências ou pré-visualizações custosas no host, não no
rascunho autoritativo.

O formato de armazenamento é o documento JSON do TipTap — portável entre
edição/visualização, indexável para busca de texto completo e mais seguro que
HTML bruto. (A exportação do renderizador é `TipTapRenderer` — observe o T
maiúsculo.)

### `<ContentRenderer>` {#contentrenderer}

<PrismExample example="content" hydrate="visible" locale="pt-br" />

Use o ponto de entrada dedicado para exibir documentos TipTap salvos, Markdown
ou HTML. Importe a folha de estilos uma vez na entrada da aplicação se o
conteúdo incluir código com destaque de sintaxe. O renderizador seleciona o
formato a partir do conteúdo recebido.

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

Paleta de comandos no estilo `Cmd+K`. Ela gerencia o estado de abertura por
conta própria via `triggerKey` (padrão `'k'` + a tecla meta da plataforma) —
basta passar `actions`:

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
shortcut?, onSelect }`. Faz correspondência aproximada por título +
palavras-chave; setas + Enter; Esc fecha. Passe `open` / `onOpenChange` para
modo controlado.

### `<FilterToolbar>` {#filtertoolbar}

<PrismExample example="filters" hydrate="visible" locale="pt-br" />

Barra de filtros acima de tabelas administrativas — tipos de filtro `search`,
`select`, `multi-select`, `date-range`, `boolean`, `number-range`. O estado é
centralizado: declare `filters` (um `FilterConfig[]`), mantenha um único
objeto `values` e atualize por meio de um único `onChange`:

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
recurso integrado para salvar como visualização.) Os controles quebram de linha
dentro da largura disponível. Um filtro `search` cresce para aproveitar o espaço
livre; controles de seleção e intervalo encolhem antes de transbordar. Use um
campo de busca com debounce por barra de ferramentas.

Intervalos de datas armazenam `<key>From` e `<key>To`; intervalos numéricos
armazenam `<key>Min` e `<key>Max`. Atualizar um intervalo de datas emite ambas
as extremidades em um único `onChange`, preservando os demais valores de
filtro. Um intervalo parcial, incluindo zero numérico, conta como ativo e pode
ser redefinido. `onReset` permite que o host restaure seus próprios padrões.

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
(não há uma prop predefinida `size`). Variantes via prop `variant`:
- `temporary` (padrão) — sobrepõe o conteúdo, fecha ao clicar no backdrop
- `persistent` — empurra o conteúdo
- `permanent` — sempre visível

### `<PageContent>` {#pagecontent}

<PrismExample example="page-content" hydrate="visible" locale="pt-br" />

Um invólucro de conteúdo em pilha vertical (`gap` de seção consistente,
`fill` opcional). Ele **não** renderiza um cabeçalho de título/breadcrumb —
componha `<Breadcrumbs>` + um título acima dele, ou use um layout. Para
breadcrumbs, use o componente autônomo `<Breadcrumbs>` (acima):

```tsx
<PageContent gap={3}>
  <Breadcrumbs links={[{ name: 'Home', href: '/' }, { name: 'Projects' }]} />
  <ProjectsList />
</PageContent>
```

### `<DocLayout>` {#doclayout}

<PrismExample example="doc-layout" hydrate="visible" locale="pt-br" />

Use `DocSidebar` para páginas e `DocSectionNav` para cabeçalhos dentro da
página atual. Dê a cada página um ID estável e um `href` para que ela possa
ser aberta em outra aba. Passe o ID da página atual como `activeId`. Para um
capítulo que apenas agrupa tópicos, forneça seu `children` e omita `href`.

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

Com um layout estático do Lumen, `DocSidebar` registra automaticamente o
inicializador da página atual. Um índice personalizado pode usar o mesmo
comportamento. Posicione sua raiz **dentro** de um `nav` ou `aside` rolável.
Use um título estável e um ID do primeiro item consistentes entre servidor e
cliente.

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

O Lumen coleta um inicializador por documento. Ele respeita o foco por teclado,
alvos de fragmento dentro da barra lateral e a rolagem manual do leitor. O
hook de servidor retorna um objeto vazio sem um renderizador coletor ou quando
desabilitado. Com scripts desabilitados, o link atual permanece marcado e
utilizável.

### `<Accordion>` {#accordion}

<PrismExample example="accordion" hydrate="visible" locale="pt-br" />

`<Accordion>` é orientado por configuração — passe um array `items` (não há
filho `<Accordion.Item>`). Apenas um painel aberto por padrão; passe `multiple`
para permitir vários painéis abertos:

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

O módulo `animate` exporta `AnimateBorder` — um `Box` com borda gradiente
animada — e `MotionLazy`, um provedor que faz lazy-load dos recursos do
framer-motion (não há um invólucro genérico de entrada `<Animate type="fade-up">`):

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

Incorpora um SVG inline e aplica uma cor via máscara CSS (usa
`currentColor` por padrão — passe qualquer cor CSS, por exemplo um token de
tema via `sx`):

```tsx
<SvgColor src="/icons/star.svg" sx={{ color: 'primary.main' }} size={20} />
```

Permite colorir ícones sem exportar cópias por cor.

### Drawer de configurações — `<SettingsProvider>` / `<SettingsDrawer>` {#settings-drawer--settingsprovider--settingsdrawer}

<PrismExample example="settings" deferred="true" hydrate="visible" locale="pt-br" />

Drawer de configurações no aplicativo (modo de tema, layout, predefinição de
cores). Envolva a aplicação em `<SettingsProvider>`, monte `<SettingsDrawer>`
uma vez e abra-o pelo hook `useSettingsDrawer` — não há um componente único
`<Settings>` com props `open`/`onClose`:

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

Renderiza um feed de alterações (não há um componente único `<Changelog>` —
componha uma `<ChangelogTimeline>` com filhos `<ChangelogEntry>`):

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

Todo componente interativo conta com:

- **Gerenciamento de foco** — `useFocusTrap` em modais/drawers,
  `useReturnFocus` ao fechar.
- **Navegação por teclado** — suporte completo para menus, abas,
  steppers, paleta de comandos e lightbox.
- **Papéis ARIA** — atributos `role` / `aria-*` corretos.
- **Texto para leitores de tela** — `<VisuallyHidden>` para botões apenas com
  ícone e indicadores de estado.
- **Movimento reduzido** — animações respeitam `prefers-reduced-motion`.

Botões, entradas e seletores herdam a base de acessibilidade do MUI v9, que
já é compatível com WCAG 2.1 AA por padrão.

## Refs (React 19) {#refs-react-19}

Todo componente do Prism expõe seu elemento DOM subjacente por meio da prop
padrão `ref`. O React 19 encaminha `ref` diretamente pelas props — **não há
invólucro `forwardRef`** para atravessar, e os pontos de chamada do consumidor
também não precisam de `React.forwardRef`.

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

Componentes que expõem uma alça imperativa anexam o tipo da alça por meio de
um campo `ref?: Ref<HandleType>` em sua interface de props — ergonomia idêntica
no ponto de chamada, sem cerimônia de `useImperativeHandle` no lado do
consumidor.

## Slot props do MUI v9 {#mui-v9-slot-props}

Para componentes com suporte a slots (`<TextField>`, `<Select>`, `<Autocomplete>`, …), o Prism reexporta a API `slotProps` do MUI v9. As formas legadas `InputProps={…}` / `InputLabelProps={…}` / `MenuProps={…}` ainda funcionam para compatibilidade retroativa, mas emitem um aviso de descontinuação no modo de desenvolvimento do MUI v9 — migre para `slotProps={{ input: { … } }}` etc. conforme você atualizar cada consumidor.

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

A mesma migração se aplica a Tabs (`TabIndicatorProps` → `slotProps.indicator`), Modal/Drawer/Popover (`BackdropProps` → `slotProps.backdrop`) e Autocomplete (`componentsProps` → `slotProps`).

## Importações de componentes {#per-component-subpaths}

Use o barrel de componentes para os controles abaixo. O [índice de pacotes](../../reference/api-index.mdx) lista pontos de entrada dedicados para recursos maiores, como o mapa e o editor de pesquisa.

```tsx
import { Card, Table, Drawer } from '@omnitron-dev/prism/components';
```

## Também exportados {#also-exported}

Estes são exportados por `@omnitron-dev/prism/components` e não tinham uma entrada aqui. Estão listados com suas assinaturas reais em vez de exemplos inventados — o que faltava era indicar que eles existem.

### Listas e layout {#lists-and-layout}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `VirtualList<T>` | `{ items, getKey, children, estimateSize?, overscan?, maxHeight? }` | Lista com janelamento sobre `@tanstack/react-virtual`. Mede as linhas conforme são montadas, então **alturas variáveis funcionam** e uma linha pode expandir sem quebrar a rolagem. `getKey` deve ser estável — é o que sobrevive a uma reordenação. Defina `maxHeight` quando o pai não tiver altura limitada, por exemplo, dentro de um Dialog |
| `CardGrid` | `{ children, columns = 2, gap, sx }` | Envolve cada filho direto em uma célula de grade |
| `ContentRoot` | `div` estilizada | O contêiner tipográfico no qual o renderizador de conteúdo desenha |
| `DocSidebar` | `{ items, activeId, onItemClick, title, compact }` | [Navegação de documentos](#doclayout) com um trilho compacto opcional |

### Conteúdo {#content}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `Markdown` | `{ children, className, … }` | Renderizador Markdown usado pelas páginas de conteúdo |
| `Emoji` | `{ native, set = 'twitter', size, alt }` | Um emoji de um conjunto, sem carregar o conjunto de dados do seletor |
| `FlagIcon` | `{ code, … }` | Bandeira de país, como usada por `Field.CountrySelect` |
| `ImageWithDefault` | `(props: ImageProps)` | `<Image>` que recorre a um ícone quando a origem falha |

### Feedback e sobreposições {#feedback-and-overlays}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `InlineAlert` | `{ severity = 'info', message, icon }` | Alerta dentro do fluxo em vez de na borda da página. Para erros de formulário, consulte a política em [Formulários](./forms.md) |
| `SimpleSnackbar` | `{ … }` | Snackbar sem o provedor — para uma superfície que não tem um `<PrismProvider>` acima dela |
| `CustomPopover` | `{ … }` | O popover para o qual `usePopover()` foi criado |
| `CustomAvatarGroup` | `{ avatars, size = 'sm', max = 4, sx }` | Avatares sobrepostos com contagem de excedentes |

### Gráficos {#charts}

| Componente | Assinatura | O que é |
| --------- | --------- | ---------- |
| `ChartLegends` | `{ … }` | Linhas de legenda, utilizáveis separadamente de um gráfico |
| `ChartLoading` | `{ sx, className, type }` | Esqueleto no formato de gráfico |

### Componentes internos de navegação {#navigation-internals}

`NavSection`, `NavSectionVertical`, `NavSectionHorizontal` e `NavSectionMini` formam a API de navegação e estão documentados acima. As partes com as quais eles são montados — `Nav`, `NavList`, `NavSubList`, `NavItem`, `NavItemBase`, `NavUl`, `NavLi`, `NavIcon`, `NavTexts`, `NavInfo`, `NavArrow`, `NavSubheader` — são exportadas para que um projeto possa construir um formato de navegação que as quatro predefinições não cobrem. Recorra a eles apenas nesses casos; as predefinições já trazem o comportamento de acessibilidade.

### Em outros lugares {#elsewhere}

`Map`, `MapMarker`, `MapPointPicker` e `MapCoverageLayer` têm sua própria página: [Mapas](./maps.md). Os campos de entrada `Field.*` estão em [Formulários](./forms.md).

## Documentos de pesquisa {#research-documents}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="pt-br" />

`@omnitron-dev/prism/components/research` adiciona um caminho Markdown preservando a fonte → documento tipado → React. Importe `@omnitron-dev/prism/components/research/styles.css` uma única vez. Ele oferece suporte a GFM, âncoras de título Unicode estáveis, admonições, abas, KaTeX e diagramas Mermaid estritos. `parseResearchMarkdown(source, documentId)` retorna a árvore do documento, a estrutura de tópicos e os diagnósticos; os atributos dos nós mantêm as posições de origem.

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

Use `$...$` / `$$...$$` para matemática, um bloco delimitado `mermaid` para diagramas e um bloco delimitado `prism` contendo `{"type":"quantity","version":1,"props":{"value":3}}` para um widget registrado. `:::note`, `:::warning` e `:::tabs` com `:::tab{label="..."}` aninhados usam sintaxe de diretiva. Widgets personalizados são componentes React comuns pertencentes ao host, com validação explícita de props versionadas. A fonte não pode importar JavaScript, registrar componentes nem conceder acesso. Os registros pertencem a cada documento, não ao estado global do processo. `TipTapRenderer` também expõe `nodeRenderers` e `inheritRegisteredNodes`; registros globais existentes continuam suportados por padrão, enquanto `ResearchDocument` desativa a herança.

HTML bruto e construções sem suporte permanecem inertes com diagnósticos de origem. Motores de diagramas sem suporte mantêm sua fonte; Pintora não é interpretado como Mermaid. O TeX é executado com confiança desativada e limites de expansão e tamanho. A fonte Mermaid não pode alterar a configuração do renderizador; o SVG renderizado é higienizado e exibido como uma imagem SVG isolada, preservando os estilos de layout sem inserir CSS controlado pelo documento na página. Elementos ativos e links são removidos; o limite de imagem do navegador desativa scripts e recursos externos. As alterações de tema são serializadas. Os diagramas são centralizados até sua largura natural e reduzidos para 75% em telas estreitas antes de rolarem horizontalmente; renderizadores personalizados podem reutilizar `diagramMediaStyle(viewBox, fit)` e `useDiagramFontRevision(fontFamily)` de `@omnitron-dev/prism/components/doc-layout`. Passe `sourceProfile="docusaurus"` ao renderizar conteúdo que usa âncoras de título explícitas `{#id}` e links de fragmento com namespace. Para renderização de mensagens não confiáveis ou privadas, `Markdown` de `@omnitron-dev/prism/components/content-renderer` suporta `embeddedMedia="text"` para exibir descrições de imagens mantendo links comuns clicáveis. Limites de fonte, AST, blocos e arestas limitam a entrada aceita, **não o tempo de execução**: o Mermaid é executado na thread principal do navegador. Widgets pertencentes ao host devem obedecer de forma independente às políticas de acessibilidade, recursos, rede e permissões do host. Este renderizador fornece apresentação, não verificação de provas ou semântica de prova específica de domínio. O host é responsável pela identidade de revisão imutável, verificação de digest, autorização e publicação. Blocos desconhecidos ou com falha preservam a fonte em vez de se passarem por verificação bem-sucedida.

### `<ResearchEditor>` {#researcheditor}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="pt-br" />

Um editor científico orientado a blocos que usa Tiptap/ProseMirror e o mesmo contrato de Markdown, matemática, diagramas e widgets que `ResearchDocument`.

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

`initialSource` é intencionalmente inicial, não uma string controlada a cada tecla pressionada. Substitua a `key` do React ao carregar outra edição ou ao conciliar explicitamente um conflito. `onChange` recebe um `ResearchSnapshot` imutável síncrono (`format`, `blocks`, `getSource()`); uma operação de salvamento não aguarda uma atualização com debounce. Persista o Markdown retornado, não o JSON interno do ProseMirror. O host é responsável por revisões, autorização, requisições de salvamento, conflitos e colaboração.

| Prop | Finalidade |
| ---- | ---------- |
| `initialSource` | Markdown inicial. A fonte original é mantida para blocos não alterados. |
| `onChange` | Snapshot da transação; mantenha o snapshot mais recente em uma ref para evitar renderizar novamente toda a aplicação. |
| `ref` | `getSnapshot()` e `focus()`. |
| `readOnly` | Bloqueia tanto os controles quanto a superfície editável. |
| `maxSourceLength` | Limite de comprimento da fonte em unidades de código UTF-16, limitado pelo limite global do parser de pesquisa. |
| `labels`, `previewLabels` | Controles do editor e rótulos compartilhados de pré-visualização científica. |
| `widgets` | Registro `ResearchWidgets` explícito e com escopo definido. |
| `insertions` | Receitas de bloco adicionais `{ id, label, source, keywords? }` fornecidas pelo host. |
| `blockControls` | Exibe uma calha contextual de bloco (padrão `true`). Os comandos de teclado permanecem disponíveis quando oculta. |
| `className`, `sx` | Personalização de apresentação compatível com o tema. |

Digite `/` em um parágrafo vazio para abrir a paleta de inserção. Títulos, listas, listas de tarefas, código, equações em linha e tabelas GFM simples têm estrutura editável. Equações em bloco, diagramas, widgets registrados e sintaxe sem suporte preservam a fonte como blocos atômicos com uma pré-visualização científica e um diálogo de código-fonte. A calha contextual oferece inserção e um menu de bloco no bloco sob o ponteiro ou selecionado. Arraste a alça para reordenar; use o menu em dispositivos sensíveis ao toque. Ctrl/Command + Alt + Seta para cima/para baixo move o bloco atual sem um ponteiro. Todos os três caminhos compartilham transações ProseMirror baseadas em identidade, rejeitam identidades obsoletas e preservam o cursor dentro de um parágrafo movido. Cada operação discreta de bloco é uma etapa independente de desfazer, separada da digitação adjacente. Os rótulos `blockMenu` e `dragBlock` são localizáveis. Apenas uma calha é montada para o documento; o conteúdo científico não é copiado para uma segunda árvore DOM editável. Edições do documento inteiro e da fonte de um bloco são operações explícitas. Alternar para `readOnly` fecha diálogos de edição abertos e bloqueia comandos de transação. Mesclagens de tabela sem suporte e operações acima do orçamento são rejeitadas, não achatadas ou truncadas silenciosamente.

Blocos intactos preservam quebras de linha e sintaxe originais. Blocos suportados editados são serializados com escape de Markdown. Isto **não** é uma garantia de preservação exata de bytes após cada edição: a transferência via área de transferência HTML pode canonizar Markdown comum. Átomos de fórmula, código-fonte científico opaco e formatação suportada são preservados. Links no estilo de referência, tabelas alinhadas e construções desconhecidas permanecem como blocos de fonte em vez de serem aproximados de forma destrutiva. Os IDs de bloco de sessão não são IDs estáveis de publicação ou citação; mantenha a identidade imutável da edição e os localizadores de fonte no modelo da aplicação.

Pré-visualizações científicas são ativadas perto da viewport. O React não renderiza novamente o documento pai a cada transação; a serialização de blocos inalterados é armazenada em cache por nó imutável do ProseMirror. A serialização e a validação estrutural ainda têm custos proporcionais ao documento, e as node views do React têm um custo. Meça a latência de entrada do navegador separadamente da análise ou serialização; nenhuma garantia de edição em tempo constante ou de tamanho arbitrário de documento é feita.

### `<KnowledgeGraph>` {#knowledgegraph}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="pt-br" />

Uma superfície React Flow configurável para relações de conhecimento tipadas. O modelo de dados é independente das coordenadas dos nós do React Flow. Uma relação é um nó de primeira classe com ocorrências de entrada e saída ordenadas e nomeadas; ela não é achatada em arestas entre pares não relacionadas.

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

O componente não certifica a relação. O host determina se ela representa citação, hipótese, derivação ou outra relação. Participantes repetidos em papéis diferentes são preservados, e ciclos são permitidos. A validação de entrada rejeita identidades duplicadas e referências pendentes. Os IDs de entidade e de relação possuem namespaces independentes.

| Prop | Finalidade |
| ---- | ---------- |
| `data` | `KnowledgeGraphData` com entidades e relações. |
| `visibleBudget` | Máximo de nós visíveis de entidade + relação; padrão 300. |
| `labels` | Controles, instruções e diagnósticos localizados. |
| `onSelect` | Seleção de entidade ou relação, incluindo limpeza da seleção. |
| `layout` | Coordenadas fornecidas pelo host para uma `KnowledgeProjection`. |
| `onLayoutChange` | Coordenadas visuais após um arrasto; não é uma mutação semântica do grafo. |
| `renderDetails` | Inspetor do host para o objeto selecionado. |
| `height` | Altura do mapa, padrão 560px. |
| `edgeLabelGap` | Espaçamento mínimo no espaço do canvas entre rótulos de papel medidos e nós; padrão 8. |
| `edgeLabelMaxWidth` | Largura máxima do rótulo antes da quebra de linha, em unidades do canvas; padrão 240. |
| `className`, `sx` | Estilização e integração com o tema. |

O índice pesquisável e o mapa compartilham a seleção. O controle de expandir abre um espaço de trabalho em tela cheia acessível cujo diálogo obtém seu nome acessível a partir do título visível do grafo (`aria-labelledby`), mantendo a seleção e o layout; Escape ou Recolher fecha o diálogo e restaura o foco do teclado para o botão de expandir (`labels.title`, `labels.expand` e `labels.collapse` localizam esses controles). Controles de índice acessíveis por teclado e uma visualização em lista oferecem alternativas à navegação espacial. Uma vizinhança limitada admite uma relação apenas em conjunto com todas as suas extremidades. A interface relata explicitamente as relações omitidas. Um grafo grande começa com um índice a partir do qual o usuário escolhe uma vizinhança; uma aresta ausente nessa visualização não significa um relacionamento ausente. Passe apenas dados autorizados: este orçamento de apresentação não é controle de acesso, limite de armazenamento nem substituto para paginação no lado do servidor. A grade padrão é um layout inicial determinístico, não uma ordenação causal. Use `entityNodeId` e `relationNodeId` ao fornecer coordenadas.

Os rótulos de papel compartilham uma única camada de posicionamento medida. Cada ocorrência ordenada mantém seu texto completo e identidade, incluindo participantes repetidos. O Prism mede a caixa do rótulo renderizado, quebra papéis longos em várias linhas e posiciona as caixas longe de outros rótulos e nós. Rótulos deslocados têm uma linha guia pontilhada até o ponto médio de seu próprio caminho. O posicionamento é determinístico para a geometria medida; ele não afirma um layout globalmente mínimo nem codifica prioridade semântica por meio da posição.

O componente recalcula o posicionamento quando caminhos, texto, fontes ou dimensões dos nós mudam. Pan e zoom transformam a mesma geometria de mundo. O controle de ajustar inclui rótulos fora dos limites dos nós; edições subsequentes preservam a viewport do usuário. Todas as arestas admitidas permanecem montadas para que o culling da viewport não descarte papéis silenciosamente nem altere seu posicionamento. `visibleBudget` ainda limita a projeção de incidência admitida. Selecione uma linha para inspecionar sua relação e sua lista completa ordenada de portas; o índice pesquisável permanece como uma alternativa por teclado.

### Escolhas de motor e escopo {#engine-choices-and-scope}

O editor científico estende a pilha Tiptap/ProseMirror existente, evitando um segundo modelo de documento incompatível. O BlockNote oferece uma experiência de blocos pronta sobre o ProseMirror; o Lexical oferece outro estado de editor e sistema de plugins; Slate/Plate, Milkdown, Editor.js e Quill oferecem contratos de integração diferentes. Nenhum é automaticamente mais rápido para essa carga de trabalho. O caminho selecionado mantém o design MUI pertencente ao host do Prism, a preservação de Markdown e a renderização científica sob um único contrato. As [orientações de desempenho](https://tiptap.dev/docs/guides/performance) do Tiptap embasaram as assinaturas de transação e a renderização isolada em React.

O React Flow é usado para diagramas de relação interativos e inspecionáveis. Suas [orientações de desempenho](https://reactflow.dev/learn/advanced-use/performance) embasam componentes de nó estáveis, projeções memoizadas e visualizações limitadas. Renderizadores Canvas ou WebGL, como Cytoscape ou Sigma, continuam sendo escolhas possíveis no nível do host para visões gerais agregadas após medir a escala real. O componente atual não é um canvas irrestrito de milhões de nós nem um motor de raciocínio semântico. Ambos os componentes oferecem suporte a rótulos, dados, políticas e registros de extensão pertencentes à aplicação; nenhum exige um backend de domínio específico.

O editor de pesquisa do Prism é uma interface implementada de forma independente sobre o núcleo aberto do Tiptap/ProseMirror. Ele não inclui o modelo pago Tiptap Notion. O estilo de interação por blocos não é um formato de armazenamento nem um modelo de prova. Colaboração em tempo real, identidades duráveis de blocos, rascunhos offline, comandos semânticos específicos de domínio e verificação de provas exigem protocolos explícitos do host e não estão implícitos nos controles de bloco. A suíte de aceitação no navegador cobre arrasto real, movimentação por teclado, layouts escuros estreitos, acessibilidade e snapshots exatos de fonte serializada. Uma amostra separada de digitação com 2000 blocos registra tempos de beforeinput até o quadro de animação; essas são medições diagnósticas locais, não INP de campo nem uma alegação de editor mais rápido.

## Importações opcionais de componentes {#opt-in-component-imports}

O Console importa seus componentes por meio de pontos de entrada dedicados do pacote. Cada ponto de entrada possui tanto JavaScript quanto declarações na compilação publicada, permitindo que as aplicações utilizem navegação, feedback e tabelas de dados sem carregar mapas ou editores de texto rico.

```tsx
import { Breadcrumbs } from '@omnitron-dev/prism/components/breadcrumbs';
import { SnackbarProvider, useSnackbar } from '@omnitron-dev/prism/components/snackbar';
import { LoadingScreen } from '@omnitron-dev/prism/components/loading-screen';
import { AdminDataTable } from '@omnitron-dev/prism/components/admin-filters';
```

Os seguintes grupos de componentes podem ser importados de forma independente:

`@omnitron-dev/prism/components/admin-filters`, `@omnitron-dev/prism/components/alert`, `@omnitron-dev/prism/components/animate`, `@omnitron-dev/prism/components/breadcrumbs`, `@omnitron-dev/prism/components/card`, `@omnitron-dev/prism/components/chart`, `@omnitron-dev/prism/components/command-palette`, `@omnitron-dev/prism/components/confirm-dialog`, `@omnitron-dev/prism/components/empty-content`, `@omnitron-dev/prism/components/error-boundary`, `@omnitron-dev/prism/components/label`, `@omnitron-dev/prism/components/loading-screen`, `@omnitron-dev/prism/components/navigation-progress`, `@omnitron-dev/prism/components/page-content`, `@omnitron-dev/prism/components/popover`, `@omnitron-dev/prism/components/search-input`, `@omnitron-dev/prism/components/scroll-to-top`, `@omnitron-dev/prism/components/skeleton`, `@omnitron-dev/prism/components/snackbar`, `@omnitron-dev/prism/components/stepper`, `@omnitron-dev/prism/components/table`, `@omnitron-dev/prism/components/tabs`.

Use `@omnitron-dev/prism/core` para `PrismProvider` e seus hooks principais, `@omnitron-dev/prism/layouts` para composição de layout, `@omnitron-dev/prism/state` para stores e `@omnitron-dev/prism/auth` para guards. Mapas e editores mantêm seus subcaminhos explícitos existentes e podem ser carregados apenas nas rotas que precisarem deles. O barrel raiz continua compatível, mas as importações opcionais oferecem ao consumidor um controle mais preciso sobre seu grafo de dependências.

## Veja também {#see-also}

- [Blocos](./blocks.md) — composições de página inteira construídas a partir de componentes
- [Layouts](./layouts.md) — componentes de shell
- [Formulários](./forms.md) — `<Field>` + formulários orientados por esquema
- [Catálogo de hooks](./hooks-catalog.md) — mais de 25 hooks React
- [Tema](./theme.md) — cores, tipografia e modo escuro
