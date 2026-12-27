---
sidebar_position: 3
id: "pt-br/titan/modules-system/module-discovery"
slug: "/pt-br/docs/titan/modules-system/module-discovery"
title: "Descoberta de Módulos"
description: "Como os módulos são encontrados, carregados e ordenados."
locale: "pt-br"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Descoberta de Módulos {#module-discovery}

A descoberta de módulos é **explícita**. O Titan não faz varredura no sistema de arquivos em busca de módulos na inicialização. Todo módulo carregado pela aplicação é acessível a partir do grafo de `imports` do módulo raiz.

## O percurso de descoberta {#the-discovery-walk}

Quando `Application.create(RootModule)` é executado:

1. O módulo raiz é adicionado ao registro.
2. Cada `import` do módulo raiz é percorrido.
3. Para cada módulo importado, seus `import`s são percorridos.
4. A descoberta continua em largura (breadth-first) até que nenhum novo módulo apareça.
5. Cada módulo único é registrado exatamente uma vez.

O resultado é uma lista de módulos ordenada topologicamente. Os provedores são registrados no contêiner nessa ordem, para que as dependências precedam os dependentes.

## Por que isso é explícito {#why-this-is-explicit}

A alternativa — varredura automática no sistema de arquivos — apresenta três problemas sérios:

- **Surpresa.** Adicionar um arquivo no diretório errado carrega código silenciosamente. Renomear um arquivo altera o tempo de execução de maneiras que o `git diff` não mostra.
- **Fragilidade nos testes.** Testes que carregam um conjunto parcial de módulos divergem da produção na inicialização.
- **Inicialização lenta.** Varreduras no sistema de arquivos escalam mal; importações explícitas são O(módulos-realmente-carregados), e não O(tamanho-do-repositório).

O grafo explícito representa apenas algumas linhas extras de `imports: [...]` em troca de um ambiente de execução que reflete exatamente o que o seu código diz.

## O conjunto registrado {#the-registered-set}

Após a descoberta, o registro mantém:

| Propriedade                                      | Tipo                  |
| ------------------------------------------------ | --------------------- |
| Referência da classe do módulo                   | `Function`            |
| Nome do módulo (padrão é o nome da classe)       | `string`              |
| Versão do módulo (opcional)                      | `string`              |
| Flag de estático ou dinâmico                     | `boolean`             |
| Imports resolvidos (após deduplicação)           | `IModule[]`           |
| Provedores resolvidos                            | `Provider[]`          |
| Exports resolvidos                               | `Token[]`             |

Inspecione por meio do evento `module:registered` ou programaticamente através de `app.modules`.

## Detecção de ciclos {#detecting-cycles}

O percurso de descoberta detecta ciclos entre módulos. Um ciclo lança um erro na inicialização com o caminho completo do ciclo:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Ciclos de importação de módulos aparecem como um `TitanError`. Ciclos de dependência em nível de provedor dentro do contêiner de DI são um `CircularDependencyError` separado do Nexus.)

A correção é estrutural — extraia a parte compartilhada para um terceiro módulo ou inverta uma das dependências (geralmente por meio de um callback ou interface). Veja [Dependências Circulares](../di/circular-dependencies.md).

## Carregamento sob demanda (lazy loading) {#lazy-loading}

Algumas aplicações precisam carregar módulos sob demanda (recursos administrativos incluídos em produção que não devem rodar em toda inicialização, integrações opcionais habilitadas por feature flag).

O Titan não possui carregamento sob demanda nativo de módulos em tempo de execução. Os padrões recomendados são:

- **Imports condicionais.** Construa o array `imports` do módulo raiz condicionalmente na inicialização:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Provedores condicionais.** Dentro de um módulo, registre provedores somente se uma flag de configuração estiver definida, usando o tipo `ConditionalProvider` do Nexus:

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

  Os campos condicionais são `condition` (um predicado sobre o `ResolutionContext`) e `fallback` (um provedor usado quando a condição é falsa). O helper `createConditionalProvider` de `@omnitron-dev/titan/nexus` produz a mesma estrutura.

Essas decisões são tomadas no momento de `Application.create`. O carregamento e descarregamento verdadeiramente dinâmicos em tempo de execução são uma responsabilidade multi-app; use o orquestrador do Omnitron para isso.

Veja [injeção de dependência](../di/overview.md) para registro e resolução de provedores.
