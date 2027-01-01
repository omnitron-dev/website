---
sidebar_position: 3
id: "pt-br/titan/modules-system/module-discovery"
slug: "/pt-br/docs/titan/modules-system/module-discovery"
title: "Descoberta de Módulos"
description: "Como os módulos são encontrados, carregados e ordenados."
locale: "pt-br"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Descoberta de Módulos {#module-discovery}

A descoberta de módulos é **explícita por padrão** em `Application.create(...)`.
Todo módulo que a aplicação carrega é alcançável a partir do grafo de
`imports` do módulo raiz, a menos que você opte pela descoberta no sistema de arquivos via
`autoDiscovery: true` / `scanPaths` ou `app.discoverModules()` (note que a
API simples `titan()` habilita `autoDiscovery: true` por padrão).

## A travessia de descoberta {#the-discovery-walk}

Quando `Application.create(RootModule)` é executado:

1. O módulo raiz é adicionado ao registro.
2. Cada `import` do módulo raiz é percorrido.
3. Para cada módulo importado, seus `import`s são percorridos.
4. A descoberta continua em largura até que nenhum novo módulo apareça.
5. Cada módulo único é registrado exatamente uma vez.

O resultado é uma lista de módulos ordenada topologicamente. Os providers são
registrados no contêiner nessa ordem para que as dependências precedam
os dependentes.

## Por que isso é explícito {#why-this-is-explicit}

A alternativa — varredura automática do sistema de arquivos — tem três problemas
sérios:

- **Surpresa.** Adicionar um arquivo no diretório errado carrega código
  silenciosamente. Renomear um arquivo altera o runtime de maneiras que o `git diff`
  não mostra.
- **Fragilidade nos testes.** Testes que carregam um conjunto parcial de módulos divergem
  da produção na inicialização.
- **Inicialização lenta.** Travessias no sistema de arquivos escalam mal; importações explícitas
  são O(módulos-realmente-carregados), não O(tamanho-do-repositório).

O grafo explícito consiste em algumas linhas extras de `imports: [...]` em
troca de um runtime que é exatamente o que o seu código diz.

## O conjunto registrado {#the-registered-set}

Após a descoberta, o registro mantém:

| Propriedade                                | Tipo        |
| ------------------------------------------ | ----------- |
| Referência da classe do módulo             | `Function`  |
| Nome do módulo (padrão é o nome da classe) | `string`    |
| Versão do módulo (opcional)                | `string`    |
| Flag estática ou dinâmica                  | `boolean`   |
| Imports resolvidos (após deduplicação)     | `IModule[]` |
| Providers resolvidos                       | `Provider[]`|
| Exports resolvidos                         | `Token[]`   |

Inspecione por meio do evento `module:registered` ou programaticamente através de
`app.modules`.

## Detectando ciclos {#detecting-cycles}

A travessia de descoberta detecta ciclos entre módulos. Um ciclo lança um erro na
inicialização com o caminho completo do ciclo:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Ciclos de importação de módulos aparecem como um `TitanError`. Ciclos de dependência
no nível de providers dentro do contêiner de DI são um
`CircularDependencyError` separado do Nexus.)

A correção é estrutural — extraia a parte compartilhada para um terceiro módulo,
ou inverta uma das dependências (geralmente por meio de um callback ou interface).
Veja [Dependências Circulares](../di/circular-dependencies.md).

## Carregamento sob demanda {#lazy-loading}

Algumas aplicações querem carregar módulos sob demanda (recursos administrativos que
vão para produção, mas não devem rodar em toda inicialização, integrações
opcionais habilitadas por feature flag).

Para o registro dinâmico de módulos após a inicialização, `Application` expõe
`app.registerDynamic(module)`. Para seleção no momento da inicialização, os padrões
preferidos são:

- **Imports condicionais.** Construa o array `imports` do módulo raiz
  condicionalmente na inicialização:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Providers condicionais.** Dentro de um módulo, registre providers
  apenas se uma flag de configuração estiver definida, usando o tipo `ConditionalProvider`
  do Nexus:

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  Os campos condicionais são `condition` (um predicado sobre o
  `ResolutionContext`) e `fallback` (um provider usado quando a
  condição é falsa). O helper `createConditionalProvider` de
  `@omnitron-dev/titan/nexus` produz o mesmo formato.

Esses são decididos no momento de `Application.create`. O carregamento/descarregamento
verdadeiramente dinâmico em tempo de execução é uma responsabilidade multi-app; use o orquestrador
Omnitron para isso.

Veja [injeção de dependência](../di/overview.md) para registro e resolução de providers.
