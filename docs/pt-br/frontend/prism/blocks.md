---
sidebar_position: 3
id: "pt-br/frontend/prism/blocks"
slug: "/pt-br/docs/frontend/prism/blocks"
title: "Blocos"
description: "Composições de página inteira — adicione uma, preencha os slots e publique uma tela."
locale: "pt-br"
canonicalId: "frontend/prism/blocks"
canonicalSha256: "776a5541088ddb55"
---

# Blocos {#blocks}

Os blocos ficam um nível acima dos [layouts](./layouts.md) e dos componentes.
São composições de mais alto nível — formulários de autenticação + guards, um
painel de dashboard recolhível, uma tabela de dados completa — que você
adiciona a uma rota, conecta aos callbacks de dados e publica.

Importe `AuthBlock`, `DashboardBlock` e `DataGridBlock` de `@omnitron-dev/prism/blocks`.

## `AuthBlock` — formulários de autenticação + guards de rota {#authblock}

`AuthBlock` é um **namespace** de formulários de autenticação prontos para uso —
`AuthBlock.Login`, `AuthBlock.Register`, `AuthBlock.ForgotPassword`,
`AuthBlock.ResetPassword`, `AuthBlock.VerifyCode` (os mesmos componentes também
são exportados individualmente como `LoginForm`, `RegisterForm`, etc.). Não
existe um único componente `<AuthBlock mode="…">` — renderize o formulário que
precisar e conecte o `onSubmit` dele:

```tsx
import { AuthBlock } from '@omnitron-dev/prism/blocks';

function SignInPage() {
  return (
    <AuthBlock.Login
      onSubmit={async ({ email, password, rememberMe }) => {
        await authService.signIn({ email, password });
        navigate('/');
      }}
      showRememberMe
      showForgotPassword
      onForgotPassword={() => navigate('/recover')}
      showSocialLogin
      socialProviders={[
        { id: 'google', name: 'Google', icon: <GoogleIcon />, onClick: oauthGoogle },
        { id: 'github', name: 'GitHub', icon: <GithubIcon />, onClick: oauthGithub },
      ]}
    />
  );
}
```

<PrismExample example="auth-login" deferred="true" hydrate="visible" locale="pt-br" />

### Os formulários {#the-forms}

| Membro (namespace) | Exportação independente | Payload de envio |
| ------------------ | ----------------------- | ---------------- |
| `AuthBlock.Login` | `LoginForm` | `{ email, password, rememberMe? }` |
| `AuthBlock.Register` | `RegisterForm` | `RegisterFormData` |
| `AuthBlock.ForgotPassword` | `ForgotPasswordForm` | `{ email }` |
| `AuthBlock.ResetPassword` | `ResetPasswordForm` | `ResetPasswordFormData` |
| `AuthBlock.VerifyCode` | `VerifyCodeForm` | `{ code }` |

### Props comuns dos formulários {#common-form-props}

| Prop | Tipo | Observações |
| ---- | ---- | ----------- |
| `onSubmit` | `(data) => Promise<void> \| void` | Handler de envio do formulário |
| `loading` | `boolean` | Desabilita e exibe progresso. Opcional — veja abaixo |
| `disabled` | `boolean` | Desabilita o formulário |
| `schema` | `z.ZodSchema` | Sobrescreve a validação Zod integrada |
| `labels` | sobrescrita de rótulos por campo | i18n / personalização de texto |
| `sx` | `SxProps<Theme>` | Estilos para o wrapper do formulário |
| `slotProps` | `{ wrapper, submitButton, textField }` | Sobrescritas de slots do MUI |

Os formulários utilizam react-hook-form + Zod internamente — você recebe
validação de e-mail e erros por campo sem esforço extra.

**Você não precisa passar `loading` para evitar um envio duplo.**
O componente espera a resolução de `onSubmit` e recorre ao próprio
`isSubmitting` do react-hook-form, mantendo todos os controles desabilitados
enquanto a promise estiver pendente. Passe `loading` quando o *pai* controlar
um estado pendente que o formulário não enxerga — por exemplo, um
redirecionamento após o login, em que o botão deve permanecer desabilitado
depois que `onSubmit` for resolvido.

**Mensagens de erro de `onSubmit` são exibidas de forma sanitizada.** Uma
rejeição é capturada e a mensagem é renderizada acima do formulário, a menos
que pareça conteúdo interno — um stack frame, um errno, um fragmento de SQL, um
caminho de arquivo ou o valor de uma credencial vazada. A verificação analisa o
*valor*, então "A senha deve conter pelo menos 2 dígitos" e "Token de
redefinição expirado" chegam ao usuário; `password=hunter2` e um JWT não
chegam.

### Props específicas por formulário {#per-form-props}

| Formulário | Prop | Observações |
| ---------- | ---- | ----------- |
| Login | `showRememberMe`, `showForgotPassword`, `onForgotPassword` | |
| Login | `showSocialLogin`, `socialProviders` | `{ id, name, icon, onClick }[]` |
| Register | `showNameFields`, `requireTerms`, `onTermsClick`, `onPrivacyClick` | |
| Register / ResetPassword | `minPasswordLength` | Alimenta o schema integrado |
| ForgotPassword | `onBackToLogin` | |
| VerifyCode | `codeLength` | Padrão 6 |
| VerifyCode | `onResendCode`, `resendCooldown` | Segundos antes de Reenviar ser reabilitado (padrão 60) |

A ação de reenvio é protegida contra um segundo clique enquanto a primeira
requisição ainda está aberta, de modo que um clique duplo envia apenas um código
em vez de dois — o que faz diferença em um endpoint com limite de taxa, onde a
segunda tentativa é justamente o que bloqueia o usuário no fluxo que está
concluindo.

### Guards de rota {#route-guards}

O bloco também exporta guards de rota componíveis (cada um recebe um hook
`useAuth` para que você possa conectar a própria store de autenticação):

```tsx
import { AuthGuard, GuestGuard, RoleBasedGuard }
  from '@omnitron-dev/prism/blocks';

<AuthGuard useAuth={useAuth} onUnauthenticated={() => navigate('/sign-in')}>
  <Dashboard />
</AuthGuard>

<RoleBasedGuard
  useAuth={useAuth}
  roles={['admin', 'moderator']}
  roleMatchStrategy="any"
  accessDeniedComponent={<Forbidden />}
>
  <AdminPanel />
</RoleBasedGuard>
```

Os helpers `hasRole` / `hasPermission` / `createConditionalRender` são
exportados para verificações inline.

## `<DashboardBlock>` — painel de conteúdo recolhível {#dashboardblock--collapsible-content-panel}

Use `DashboardBlock` para uma seção com título que carrega, falha ou se recolhe
de forma independente das vizinhas. Forneça o conteúdo e coloque comandos
secundários em `actions`.

```tsx
import Button from '@mui/material/Button';
import { DashboardBlock } from '@omnitron-dev/prism/blocks';

function RequestsPanel({ count, loading, onRefresh }: {
  count: number;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <DashboardBlock
      title="Requests"
      subtitle="Last 24 hours"
      actions={<Button onClick={onRefresh}>Refresh</Button>}
      loading={loading}
      collapsible
    >
      {count.toLocaleString()} requests
    </DashboardBlock>
  );
}
```

<PrismExample example="dashboard-block" deferred="true" hydrate="visible" locale="pt-br" />

| Prop | Tipo | Finalidade |
| ---- | ---- | ---------- |
| `title` / `subtitle` | `string` | Texto do cabeçalho |
| `icon` | `ReactNode` | Ícone inicial do cabeçalho |
| `actions` | `ReactNode` | Slot superior direito do cabeçalho |
| `children` | `ReactNode` | Corpo do painel |
| `footer` | `ReactNode` | Slot do rodapé |
| `variant` / `size` | `DashboardBlockVariant` / `…Size` | Estilo visual |
| `loading` | `boolean` | Exibe o skeleton de carregamento |
| `error` | `boolean` | Exibe o estado de erro (`errorConfig`) |
| `collapsible` | `boolean` | Habilita os controles de recolhimento; padrão `false` |
| `defaultCollapsed` | `boolean` | Estado inicial para um bloco não controlado |
| `mountOnEnter` | `boolean` | Monta na primeira expansão e preserva o estado ao recolher depois |
| `slotProps.header.headingComponent` | `h1` a `h6` | Escolhe o nível semântico do título independentemente do tamanho visual |
| `collapsed` / `onCollapseChange` | `boolean` / callback | Estado controlado e alterações solicitadas |

A partir do Prism 0.4.13, o título e a seta formam um único botão. Clique em
qualquer um deles, toque na linha do cabeçalho ou foque com Tab e pressione
Enter ou Espaço. Em seguida, Tab avança para ações secundárias, como
**Atualizar**, que mantêm o painel no estado atual. Leitores de tela anunciam o
título e o estado expandido. A mesma versão adiciona `mountOnEnter` e
`slotProps.header.headingComponent`.

`DashboardBlockHeader`, `DashboardBlockContent` e `DashboardBlockFooter` são
exportados para composição totalmente personalizada, e `useDashboardBlock`
controla o estado de carregamento e recolhimento.

Capacidade e estado são separados: sem `collapsible`, o bloco permanece
expandido, não renderiza botão de recolher e ignora ações de recolhimento do
contexto, mesmo que um estado recolhido tenha sido informado. Cabeçalhos
personalizados leem a mesma flag `collapsible` de `useDashboardBlockContext`. Um
bloco habilitado recolhe todo o corpo, incluindo os estados de carregamento, erro
e vazio; o cabeçalho continua disponível.

Use `defaultCollapsed` para estado interno ou combine `collapsed` com
`onCollapseChange` para estado gerenciado por quem chama o componente. O
callback reporta as alterações solicitadas em ambos os modos. O hook público
fornece as props de estado, portanto habilite a capacidade explicitamente ao
fazer spread delas:

```tsx
import { DashboardBlock, useDashboardBlock } from '@omnitron-dev/prism/blocks';

function ActivityPanel() {
  const { blockProps } = useDashboardBlock({ defaultCollapsed: false });
  return (
    <DashboardBlock title="Activity" collapsible {...blockProps}>
      <ActivityFeed />
    </DashboardBlock>
  );
}
```

Controles externos podem usar `actions.expand()`, `actions.collapse()` e
`actions.toggleCollapse()` do hook para atualizar esse mesmo estado controlado.

## `<DataGridBlock>` — tabela filtrável, ordenável e paginada {#datagridblock--filterable--sortable--paginated-table}

O bloco mais utilizado. Ele envolve o **MUI X DataGrid** e adiciona uma barra de
ferramentas, ações de linha, seleção e estados vazio/de erro por trás de uma
única API de props. As colunas são definições `GridColDef` do MUI e as linhas
são passadas diretamente pela prop `rows`:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';

type UserRow = { id: string; email: string; role: string; status: string; createdAt: string };

function UsersPage({ users, loading }: { users: UserRow[]; loading: boolean }) {
  return (
    <DataGridBlock<UserRow>
      rows={users}
      getRowId={(row) => row.id}
      loading={loading}
      columns={[
        { field: 'email',  headerName: 'Email', flex: 1, sortable: true },
        { field: 'role',   headerName: 'Role' },
        { field: 'status', headerName: 'Status',
          renderCell: (p) => <StatusChip status={p.value} /> },
        { field: 'createdAt', headerName: 'Created',
          renderCell: (p) => <DateCell value={p.value} /> },
      ]}
      onRowClick={(params) => navigate(`/users/${params.id}`)}
      rowActions={[
        { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row) => navigate(`/users/${row.id}/edit`) },
        { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error', onClick: handleRemove },
      ]}
      selection={{ enabled: true, checkboxSelection: true }}
      onSelectionChange={(model) => setSelected(model)}
      toolbar={{
        quickFilter:      { enabled: true, placeholder: 'Search by email' },
        export:           { csv: true },
        columnVisibility: { enabled: true },
        densitySelector:  true,
      }}
      pagination={{ defaultPageSize: 25, pageSizeOptions: [25, 50, 100] }}
      empty={{
        title:       'No users yet',
        description: 'Invite your first user.',
        action:      { label: 'Invite', onClick: onInvite },
      }}
    />
  );
}
```

<PrismExample example="data-grid-block" deferred="true" hydrate="visible" locale="pt-br" />

### Colunas {#columns}

As colunas são `GridColDef` padrão do MUI X — `field`, `headerName`,
`flex` / `width`, `sortable`, `renderCell`, `valueGetter`, etc. (Não é uma
`ColumnDef` personalizada.) A visibilidade das colunas é controlada por
`columnVisibilityModel` / `onColumnVisibilityChange`, ou pelo alternador
`columnVisibility` da barra de ferramentas.

### Ações de linha {#row-actions}

`rowActions` são renderizadas em um menu por linha — cada item tem uma chave e
recebe a linha e o evento:

```tsx
rowActions={[
  { key: 'edit',   label: 'Edit',   icon: <EditIcon />,  onClick: (row, e) => { /* … */ } },
  { key: 'view',   label: 'View',   icon: <EyeIcon />,   onClick: (row, e) => { /* … */ } },
  { key: 'remove', label: 'Remove', icon: <TrashIcon />, color: 'error',
    disabled: (row) => row.locked,
    divider: true,
    onClick: (row, e) => { /* … */ },
  },
]}
```

As ações aceitam `disabled` / `hidden` (booleano ou `(row) => boolean`),
`color` e um `divider`. (Não existe um campo `confirm` integrado — abra seu
próprio `<ConfirmDialog>` dentro de `onClick`.)

### Seleção e operações em lote {#selection--bulk-operations}

```tsx
<DataGridBlock
  selection={{ enabled: true, mode: 'multiple', checkboxSelection: true }}
  onSelectionChange={(model) => setSelected(model)}
  // …
/>
```

`onSelectionChange` reporta o `GridRowSelectionModel` do MUI; controle a sua
própria barra de ações em lote a partir dessa seleção.

### Configuração da barra de ferramentas {#toolbar-config}

```typescript
interface DataGridToolbarConfig {
  show?:             boolean;
  quickFilter?:      { enabled?, placeholder?, debounceMs? };
  export?:           { csv?, excel?, print?, fileName? };
  columnVisibility?: { enabled?, defaultModel? };
  densitySelector?:  boolean;
  actions?:          ReactNode;          // custom toolbar actions
  startContent?:     ReactNode;          // left-aligned custom content
  endContent?:       ReactNode;          // right-aligned custom content
}
```

### Dados no servidor — `useDataGridBlock` {#server-side-data--usedatagridblock}

Para paginação, ordenação e filtragem conduzidas pelo servidor, utilize o hook
`useDataGridBlock`: passe um `fetcher` e faça spread do retorno no bloco (modo
de paginação no servidor):

```tsx
import { DataGridBlock, useDataGridBlock } from '@omnitron-dev/prism/blocks';

function UsersPage() {
  const grid = useDataGridBlock({
    fetcher: async ({ page, pageSize, sortModel, filterModel, quickFilterValue }) => {
      const res = await usersService.list({ page, pageSize, sortModel, filterModel, q: quickFilterValue });
      return { rows: res.items, total: res.total };   // DataGridFetchResult
    },
    initialPageSize: 25,
  });

  return (
    <DataGridBlock
      columns={columns}
      rows={grid.rows}
      loading={grid.loading}
      pagination={{ mode: 'server', rowCount: grid.total }}
      paginationModel={grid.paginationModel}
      onPaginationChange={grid.onPaginationChange}
      sortModel={grid.sortModel}
      onSortChange={grid.onSortChange}
      filterModel={grid.filterModel}
      onFilterChange={grid.onFilterChange}
    />
  );
}
```

A barra de ferramentas aplica termos de pesquisa separados por espaço a
`filterModel.quickFilterValues`. Grids no cliente filtram suas linhas
imediatamente após a janela de debounce. Grids no servidor passam os mesmos
termos ao fetcher, com `quickFilterValue` disponível como texto concatenado.
Repasse o `signal` da requisição ao cliente HTTP para cancelar trabalhos
substituídos por requisições mais novas. O grid exibe apenas a resposta mais
recente, mesmo quando o servidor conclui uma requisição antiga depois. Escape
limpa a pesquisa. Passe `toolbar={{ show: false }}` para omiti-la.

O hook também retorna `refresh()` e `reset()`. Para dados no cliente, basta
passar o array `rows` completo e manter o modo de paginação padrão (`'client'`).

## Quando usar um bloco vs compor o seu {#when-to-use-a-block-vs-compose-your-own}

| Escolha um bloco quando… | Componha componentes quando… |
| ------------------------ | ---------------------------- |
| A tela segue um padrão conhecido | O layout difere do modelo |
| Você quer consistência entre várias telas semelhantes | A tela é única |
| Velocidade de iteração importa mais do que controle | Precisão em nível de pixel importa mais do que velocidade |
| Você está construindo interfaces administrativas / de operação | Você está construindo uma página institucional / de marketing |

Os blocos são composições de componentes públicos + hooks, então sair do padrão
é barato. Se o `<DataGridBlock>` ficar pequeno demais para o que você precisa,
passe diretamente para o `<DataGrid>` do MUI X (ou `<FilterToolbar>` + o
`<Table>` do Prism) sem alterar o restante da página.

## Importações por subpath {#subpath-imports}

```tsx
import { AuthBlock, DashboardBlock, DataGridBlock } from '@omnitron-dev/prism/blocks';
```

## Ponto de entrada apenas para guards {#guard-only-entry-point}

Use `@omnitron-dev/prism/auth` quando precisar de guards sem dependências de
formulários ou layout:

```tsx
import { RoleBasedGuard, hasPermission, type AuthState } from '@omnitron-dev/prism/auth';

function TerminalArea() {
  return (
    <RoleBasedGuard useAuth={useConsoleAuthorization} permissions={['OmnitronTerminal.open']}
      loadingComponent={<p>Checking access…</p>}
      accessDeniedComponent={<p>Access unavailable</p>}>
      <TerminalWorkspace />
    </RoleBasedGuard>
  );
}
```

Essa entrada exporta `AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`,
`hasPermission`, `createConditionalRender` e seus tipos. Os guards são
independentes de roteador. Forneça um hook de autenticação conectado à sessão da
aplicação e à política atual do servidor. `RoleBasedGuard` avalia as permissões
durante a renderização, impedindo que filhos revogados apareçam em uma
renderização desatualizada enquanto um effect atualiza o estado. Guards de UI
nunca substituem a autorização no backend.

O Omnitron usa essa entrada com [capacidades derivadas de RPC](../../omnitron/access.md), preservando a mesma política de papéis no Console e na CLI.

## Veja também {#see-also}

- [Catálogo de componentes](./components.md) — do que os blocos são compostos
- [Layouts](./layouts.md) — shells que hospedam blocos
- [Formulários](./forms.md) — o `<AuthBlock>` usa essas primitivas
