---
sidebar_position: 0
id: "pt-br/getting-started/package-registry"
slug: "/pt-br/docs/getting-started/package-registry"
title: "Registro de pacotes"
description: "Instale pacotes publicados sem um token, verifique a origem dos pacotes e resolva erros de roteamento ou integridade."
locale: "pt-br"
canonicalId: "getting-started/package-registry"
canonicalSha256: "aafaac4d580e0424"
---

# Conecte-se ao registro do Omnitron {#connect-to-the-omnitron-registry}

**Você pode instalar pacotes sem fazer login.** Use `https://registry.omnitron.dev/` para Omnitron, Xec, Kysera e suas dependências de terceiros. Apenas quem publica precisa de acesso especial.

| O que você precisa | Por onde começar |
| --- | --- |
| Verificar o primeiro pacote | [Ler a versão publicada](#access) |
| Configurar uma aplicação | [Definir o registro do projeto](#project) |
| Fazer build no CI | [Usar o lockfile congelado](#ci) |
| Publicar uma versão da plataforma | [Processo de lançamento](../community/contributing.md#release-process) |

## 1. Verifique o acesso aos pacotes {#access}

Antes de alterar qualquer configuração do projeto, verifique a versão exata do Titan usada no [guia de início rápido](./quickstart.md).

```bash
npm view @omnitron-dev/titan@0.4.43 version --registry=https://registry.omnitron.dev/
```

O retorno esperado é `0.4.43`. Isso verifica os metadados publicados de um pacote específico. A raiz do registro ou um ping isolado não consegue confirmar que essa versão está disponível.

## 2. Defina o registro do projeto {#project}

Esse registro disponibiliza pacotes dos escopos `@omnitron-dev`, `@xec-sh` e `@kysera` e atua como proxy para dependências de terceiros. Configure tanto a rota padrão quanto as rotas específicas por escopo para manter esses downloads juntos.

### npm {#npm}

Adicione as entradas a seguir ao arquivo `.npmrc` do projeto. O npm ignora o arquivo do projeto em instalações globais, portanto passe `--registry=https://registry.omnitron.dev/` ao instalar uma CLI global.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Mescle este mapeamento no arquivo `pnpm-workspace.yaml` na raiz do workspace. Mantenha os pacotes do workspace existentes e as demais configurações. A entrada `@` define o registro padrão. As outras entradas roteiam explicitamente os três escopos próprios.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Verifique a rota a partir do workspace antes de instalar. A URL do tarball deve começar com `https://registry.omnitron.dev/`.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Instale e verifique {#verify}

Para um projeto novo, siga o [guia de início rápido](./quickstart.md). Para um checkout existente, use o gerenciador fixado e o lockfile correspondente. Com `pnpm-lock.yaml`, execute `pnpm install --frozen-lockfile`. Com `package-lock.json`, execute `npm ci`.

Um commit do código-fonte, um pacote publicado e um daemon em execução podem ter versões diferentes. Compare o pacote instalado com a tag do registro antes de diagnosticar uma atualização.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Para uma versão exata, compare o `dist.integrity` dela com o lockfile e o SHA-512 do [arquivo baixado](../omnitron/releases.md#promoting-a-dependency-from-npm). Para um nó em execução, [inspecione cada função](../omnitron/cli.md#check-a-running-node).

## Leia pacotes no CI {#ci}

Faça commit do roteamento do registro, da versão fixada do gerenciador de pacotes e do lockfile. Instale usando o mesmo comando congelado que você executa localmente. Mantenha credenciais de publicação fora de jobs de build, caches e logs.

O [build do site](../lumen/this-site.md) verifica o arquivo compactado do gerenciador de pacotes em relação ao lockfile antes de instalar. A publicação usa um [fluxo de lançamento](../community/contributing.md#release-process) separado.

## Diagnostique uma instalação {#troubleshooting}

| Sintoma | Próxima verificação |
| --- | --- |
| `401` ou `E401` na instalação | Verifique a URL efetiva e eventuais credenciais obsoletas do registro na sua configuração de usuário. Repita [a verificação do pacote](#access) em um ambiente limpo. |
| `403` | Verifique o escopo e a operação. O acesso público de leitura não concede permissões de publicação. |
| `404` | Verifique o pacote e a versão exatos com `npm view`. Confirme se a versão foi publicada. |
| Uma requisição vai para um registro antigo | Verifique o mapeamento do workspace, as sobrescritas de ambiente e as URLs explícitas de arquivo no lockfile. Valide o digest do arquivo antes de alterar uma URL travada no lockfile. |
| O pnpm informa que um pacote é recente demais | Um arquivo compactado importado pode ter um timestamp de publicação recente. Aguarde a janela de maturidade ou solicite uma exceção temporária para a versão exata após a verificação SHA-512. Mantenha a política do workspace habilitada. |
| Divergência de integridade | Pare. Compare a versão exata, a resposta do registro, o lockfile e o comprovante de lançamento antes de tentar novamente. |

O registro não possui um endpoint de auditoria. O [build do site](../lumen/this-site.md) verifica as versões travadas no lockfile separadamente. O acesso aos pacotes e as verificações de avisos de segurança podem falhar de forma independente.
