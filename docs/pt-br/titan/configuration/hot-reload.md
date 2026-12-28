---
sidebar_position: 4
id: "pt-br/titan/configuration/hot-reload"
slug: "/pt-br/docs/titan/configuration/hot-reload"
title: "Hot Reload de configuração"
description: "Altere configurações sem reiniciar — quando usar, como configurar e os pontos de atenção."
locale: "pt-br"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "3d55795078fd0cd0"
---

# Hot Reload de configuração {#configuration-hot-reload}

O `ConfigWatcherService` monitora fontes de arquivo em busca de alterações. Quando ocorre uma alteração, ele dispara `ConfigService.reload()`, que recarrega **todas** as fontes, opcionalmente revalida contra o schema e notifica os assinantes registrados via `ConfigService.onChange()`.

O modelo é deliberadamente simples, e vale a pena conhecer sua estrutura antes de construir sobre ele:

- A inscrição é feita pelo callback `onChange(listener)` — **não** existe evento `config:changed` no barramento da aplicação.
- O observador usa o `fs.watch` do Node; **não** há opções de polling ou debounce.
- Uma alteração em arquivo recarrega e revalida **toda** a configuração e dispara **um único** evento — não há comparação (diff) por chave individual.

O restante desta página detalha cada um desses pontos, com referências ao código-fonte em [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.42/packages/titan/src/modules/config).

## Quando o hot reload é a ferramenta certa {#when-hot-reload-is-the-right-tool}

Ele economiza um ciclo de reinicialização. É útil para:

- **Feature flags.** Ative ou desative um recurso sem fazer novo deploy.
- **Limites de rate limiting.** Restrinja ou afrouxe durante um incidente.
- **Níveis de log.** Aumente para `debug` para investigar um problema em produção.
- **TTLs de cache.** Ajuste sem invalidar o cache.

Ele é a ferramenta **errada** para:

- **Strings de conexão com banco de dados.** Um pool de conexões ativo não pode ser trocado sem derrubar chamadas em andamento.
- **Identidades de serviço.** Renomear `users@1.0.0` em plena execução quebra todos os clientes conectados.
- **Alterações de schema.** O framework espera que o schema permaneça estável entre a inicialização e o encerramento.

Nos casos de "ferramenta errada", reinicie o processo.

## Habilitação {#enabling}

O monitoramento de arquivos é **opcional (opt-in)**. Ative-o com `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Omita a opção (ou defina como `false`) para desativar o monitoramento. Em `onInit`, o `ConfigService` só anexa o observador quando `watchForChanges` é verdadeiro (truthy) e um serviço de observação está presente; o manipulador de alterações do observador é quem chama `reload()` (a conexão do observador em `ConfigService.initialize` e `ConfigService.handleConfigChange`). Apenas fontes `file` são monitoradas — o `ConfigWatcherService` filtra a lista de fontes para `type === 'file'` e ignora o restante (`ConfigWatcherService.watch`).

## Inscrição em alterações {#subscribing-to-changes}

Registre um listener com `ConfigService.onChange()`. Ele adiciona o listener a um `Set` interno e retorna uma função de cancelamento de inscrição que o remove (`ConfigService.onChange`) — chame-a em `onDestroy` para evitar vazamentos. **Não** existe evento `config:changed` no barramento da aplicação; o callback é o único caminho de inscrição.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

O listener recebe um `IConfigChangeEvent`:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## O que é emitido {#what-gets-emitted}

Uma alteração de arquivo dispara um `reload()` completo, que emite **um único** evento com `path: ''`, `source: 'reload'` e `oldValue` / `newValue` contendo todo o objeto de configuração anterior / novo — ele **não** faz diff nem emite por chave folha (em `ConfigService.reload`). Um `config.set(path, value)` programático é o outro caminho de emissão: ele dispara um evento direcionado para aquele `path` com `source: 'runtime'`, trazendo o valor antigo e o novo naquele caminho (`ConfigService.set`).

Portanto, dentro de um manipulador `onChange`, faça a ramificação com base em `event.source` (ou em `event.path === ''`) e releia as chaves específicas que importam para você a partir do `ConfigService`, em vez de depender de um payload por chave vindo de um recarregamento de arquivo.

## Validação ao recarregar {#validation-on-reload}

O `reload()` só revalida quando `validateOnStartup` está definido e um schema está presente (`validateOnStartup` em `ConfigService`). Nesse caso, um recarregamento que falha na validação é **rejeitado** — o `reload()` restaura a configuração anterior e lança uma exceção, de modo que a aplicação em execução mantém seus últimos valores válidos conhecidos (o ramo de validação de `ConfigService.reload`). O recarregamento é disparado a partir do manipulador de alterações do observador (`handleConfigChange`), que executa `await` em `reload()` dentro de um `try/catch` e registra a falha nos logs em vez de propagá-la (`ConfigService.handleConfigChange`).

Isso significa que um erro de digitação em um arquivo de configuração não derruba a aplicação em execução. Você vê o erro nos logs, corrige o arquivo e a próxima alteração é aplicada.

> Nota: se `validateOnStartup` **não** estiver habilitado, um recarregamento substitui a configuração pela nova incondicionalmente. Habilite `validateOnStartup` se quiser que recarregamentos inválidos sejam rejeitados.

## Atomicidade {#atomicity}

O `reload()` recarrega e mescla *toda a configuração*, executa a validação e então faz a troca do resultado de forma atômica. Não existe um estado intermediário em que metade das chaves está atualizada e a outra metade não. Um único evento `onChange` de configuração inteira é disparado após a troca.

## Mecanismo de observação {#watch-mechanism}

O observador resolve o caminho de cada fonte de arquivo e abre um `fs.watch` do Node sobre ele, deduplicando caminhos já monitorados (`ConfigWatcherService.watch`). Ele reage a eventos de `fs.watch` cujo `eventType` é `'change'`, chamando de volta o `ConfigService` para recarregar. Não há opções de intervalo de polling ou debounce — o evento de alteração dispara um recarregamento diretamente, portanto uma rajada rápida de gravações pode gerar vários recarregamentos. O método `unwatch()` fecha todos os `FSWatcher` e limpa o conjunto rastreado (`ConfigWatcherService.unwatch`); o `ConfigService` o chama tanto em `onStop` quanto em `onDestroy`. Em sistemas de arquivos nos quais o `fs.watch` não é confiável (algumas montagens NFS), prefira um deploy com reinicialização ao alterar ou uma fonte `remote`.

## Considerações para múltiplos pods {#multi-pod-considerations}

O hot reload altera a configuração **apenas no pod onde o arquivo foi modificado**. Para deploys com múltiplos pods:

- Use uma ferramenta de configuração que envie alterações para todos os pods (por exemplo, ConfigMap do K8s + reinicialização de pods, ou uma fonte `remote` que faça polling).
- Ou reinicie os pods quando houver alteração de configuração — perdendo o benefício do hot reload, mas ganhando consistência entre pods.

O tipo de fonte `remote` (experimental) foi feito para o caso de envio para todos os pods; ele faz polling em um servidor central.

## Antipadrões {#anti-patterns}

- **Tratar o callback `onChange` como transacional.** Se o seu manipulador falhar no meio, você ficará com um estado inconsistente. Torne os manipuladores idempotentes.
- **Reiniciar um pool a cada evento de recarregamento.** Um recarregamento de arquivo dispara um evento de configuração inteira mesmo quando a chave que importa para você não mudou. Compare o valor lido com o atual antes de agir.
- **Singletons mutáveis lendo configuração em caminhos críticos (hot paths).** Leia uma vez em `onInit` e atualize dentro de `onChange`. Ler a cada chamada paga o custo da busca continuamente.
- **Esquecer de cancelar a inscrição.** `onChange` retorna uma função de descarte; chame-a em `onDestroy`.

→ Voltar para [Visão geral da configuração](./overview.md).
