---
sidebar_position: 4
id: "pt-br/titan/configuration/hot-reload"
slug: "/pt-br/docs/titan/configuration/hot-reload"
title: "Hot Reload de Configuração"
description: "Altere a configuração sem reiniciar — quando usar, como fazer e as armadilhas."
locale: "pt-br"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "58dcceec6939f495"
---

# Hot Reload de Configuração {#configuration-hot-reload}

O `ConfigWatcherService` monitora alterações em fontes baseadas em arquivo. Ao detectar uma alteração, ele aciona `ConfigService.reload()`, que recarrega **todas** as fontes, opcionalmente revalida contra o schema e notifica os inscritos registrados via `ConfigService.onChange()`.

O modelo é deliberadamente simples, e vale a pena conhecer seu formato antes de construir sobre ele:

- A inscrição é feita pelo callback `onChange(listener)` — os recarregamentos do `ConfigService` notificam `onChange()` e **não** emitem `ApplicationEvent.ConfigChanged` no barramento da aplicação (`ApplicationEvent.ConfigChanged` é emitido apenas por `app.configure()` / `app.setConfig()`).
- O observador usa o `fs.watch` do Node; **não** há opções de polling ou debounce.
- Uma alteração de arquivo recarrega e revalida **toda** a configuração e dispara **um** evento — não há comparação (diffing) por chave folha.

O restante desta página detalha cada um desses pontos, com referências ao código-fonte em [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.48/packages/titan/src/modules/config).

## Quando o hot reload é a ferramenta certa {#when-hot-reload-is-the-right-tool}

Ele economiza um ciclo de reinicialização. É útil para:

- **Feature flags.** Ativar ou desativar um recurso sem fazer redeploy.
- **Limites de rate limit.** Apertar ou afrouxar durante um incidente.
- **Níveis de log.** Aumentar para `debug` para investigar um problema em produção.
- **TTLs de cache.** Ajustar sem invalidar o cache.

Ele é a ferramenta **errada** para:

- **Strings de conexão com banco de dados.** Um pool de conexões ativo não pode ser trocado sem derrubar chamadas em andamento.
- **Identidades de serviço.** Renomear `users@1.0.0` em plena execução quebra todos os clientes conectados.
- **Alterações de schema.** O framework espera que o schema permaneça estável entre a inicialização e o encerramento.

Para os casos de "ferramenta errada", reinicie o processo.

## Habilitando {#enabling}

O monitoramento de arquivos é **opt-in**. Ative-o com `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Omita-o (ou defina como `false`) para desativar o monitoramento. Em `onInit`, o `ConfigService` só anexa o observador quando tanto `watchForChanges` é verdadeiro (truthy) quanto um serviço observador está presente; o manipulador de alterações do observador é o responsável por chamar `reload()` (a conexão do observador em `ConfigService.onInit` e `ConfigService.handleConfigChange`). Apenas fontes `file` são monitoradas — o `ConfigWatcherService` filtra a lista de fontes para `type === 'file'` e ignora o restante (`ConfigWatcherService.watch`).

## Inscrevendo-se em alterações {#subscribing-to-changes}

Registre um listener com `ConfigService.onChange()`. Ele adiciona o listener a um `Set` interno e retorna uma função de cancelamento de inscrição que o remove (`ConfigService.onChange`) — chame-a em `onDestroy` para evitar vazamentos. O `ConfigService` não emite `ApplicationEvent.ConfigChanged`, portanto `onChange()` é o caminho de inscrição para recarregamentos de arquivo e atualizações via `config.set()`.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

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

Uma alteração de arquivo aciona um `reload()` completo, que dispara **um** evento com `path: ''`, `source: 'reload'` e `oldValue` / `newValue` contendo todo o objeto de configuração anterior / novo — ele **não** faz diff nem emite por chave folha (em `ConfigService.reload`). Um `config.set(path, value)` programático é o outro caminho de emissão: ele dispara um evento direcionado para aquele `path` com `source: 'runtime'`, carregando o valor antigo e o novo naquele caminho (`ConfigService.set`).

Portanto, dentro de um manipulador `onChange`, ramifique com base em `event.source` (ou em `event.path === ''`) e releia do `ConfigService` as chaves específicas que interessam a você, em vez de depender de um payload por chave vindo de um recarregamento de arquivo.

## Validação no recarregamento {#validation-on-reload}

`reload()` só revalida quando `validateOnStartup` está definido e um schema está presente (`validateOnStartup` em `ConfigService`). Nesse caso, um recarregamento que falha na validação é **rejeitado** — `reload()` restaura a configuração anterior e lança um erro, de modo que a aplicação em execução mantém seus últimos valores válidos conhecidos (o ramo de validação de `ConfigService.reload`). O recarregamento é acionado a partir do manipulador de alterações do observador (`handleConfigChange`), que usa `await` em `reload()` dentro de um `try/catch` e registra a falha no log em vez de propagá-la (`ConfigService.handleConfigChange`).

Isso significa que um erro de digitação em um arquivo de configuração não derruba a aplicação em execução. Você vê o erro nos logs, corrige o arquivo e a próxima alteração é aplicada.

> Nota: se `validateOnStartup` **não** estiver habilitado, um recarregamento substitui pela nova configuração incondicionalmente. Habilite `validateOnStartup` se quiser que recarregamentos inválidos sejam rejeitados.

## Atomicidade {#atomicity}

`reload()` recarrega e mescla *toda a configuração*, executa a validação e então substitui o resultado atomicamente. Não há estado intermediário em que metade das chaves esteja atualizada e metade não. Um único evento `onChange` de configuração completa é disparado após a troca.

## Mecanismo de monitoramento {#watch-mechanism}

O observador resolve o caminho de cada fonte de arquivo e abre um `fs.watch` do Node nele, desduplicando caminhos já monitorados (`ConfigWatcherService.watch`). Ele reage a eventos de `fs.watch` cujo `eventType` é `'change'`, chamando de volta o `ConfigService` para recarregar. Não há opções de intervalo de polling ou debounce — o evento de alteração aciona um recarregamento diretamente, portanto uma rajada rápida de gravações pode gerar vários recarregamentos. `unwatch()` fecha todos os `FSWatcher` e limpa o conjunto rastreado (`ConfigWatcherService.unwatch`); o `ConfigService` o chama tanto em `onStop` quanto em `onDestroy`. Em sistemas de arquivos onde `fs.watch` não é confiável (algumas montagens NFS), prefira um deploy com reinicialização ao alterar ou uma fonte `remote`.

## Considerações sobre múltiplos pods {#multi-pod-considerations}

O hot reload altera a configuração **apenas no pod onde o arquivo foi modificado**. Para implantações com múltiplos pods:

- Use uma ferramenta de configuração que envie alterações para todos os pods (por exemplo, ConfigMap do K8s + reinicialização de pods), ou combine uma fonte `remote` com uma chamada explícita a `config.reload()` agendada ou acionada por webhook.
- Ou reinicie os pods quando houver alteração de configuração — perdendo o benefício do hot reload, mas ganhando consistência entre pods.

Observe que o tipo de fonte `remote` busca os dados uma vez por `load()` / `reload()` (ele **não** faz polling automaticamente, e o `ConfigWatcherService` ignora fontes que não sejam `file`).

## Antipadrões {#anti-patterns}

- **Tratar o callback `onChange` como transacional.** Se o seu manipulador falhar no meio do caminho, você terá um estado inconsistente. Torne os manipuladores idempotentes.
- **Reiniciar um pool a cada evento de recarregamento.** Um recarregamento de arquivo dispara um evento de configuração completa mesmo quando a chave que você observa não mudou. Compare o valor lido com o atual antes de agir.
- **Singletons mutáveis lendo a configuração em caminhos quentes (hot paths).** Leia uma vez em `onInit` e atualize dentro de `onChange`. Ler a cada chamada paga o custo da busca para sempre.
- **Esquecer de cancelar a inscrição.** `onChange` retorna uma função de descarte; chame-a em `onDestroy`.

→ Voltar para [Visão Geral da Configuração](./overview.md).
