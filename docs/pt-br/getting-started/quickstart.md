---
sidebar_position: 2
id: "pt-br/getting-started/quickstart"
slug: "/pt-br/docs/getting-started/quickstart"
title: "Início rápido"
description: "Compile um serviço Titan, associe um transporte HTTP e chame-o a partir de um cliente tipado."
locale: "pt-br"
canonicalId: "getting-started/quickstart"
canonicalSha256: "500f8e26be71f49e"
---

# Seu primeiro serviço {#your-first-service}

Execute dois processos Node na sua máquina. Um escuta em `127.0.0.1:3000`.
O outro chama `signals.read()` e deve imprimir `{ status: 'online' }`.

Você precisa do **Node.js 22+**, npm e dois terminais. O [registro permite leituras públicas](./package-registry.md#access).
Este exemplo funciona sem banco de dados, Docker ou supervisor.

## Por dentro da chamada {#inside-the-call}

O cliente envia um `POST` para `/netron/invoke`. Ambas as chamadas abaixo chegaram
ao mesmo servidor. Alterne as versões para comparar as respostas gravadas do SDK
0.4.47. Esta página não envia nenhuma requisição para a sua máquina.

<RequestTrace hydrate="visible" locale="pt-br" />

Com `signals@1.0.0`, o servidor retorna HTTP 200 e o cliente resolve para
`{ status: 'online' }`. Se você solicitar `signals@2.0.0`, o servidor
retorna HTTP 404. O nome do método é válido em ambas as chamadas. A versão do serviço
decide se a requisição chega ao método.

## 1. Crie o projeto {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.47 @omnitron-dev/netron-browser@0.4.47
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Mantenha `package-lock.json` e a URL do registro do projeto juntos. Para um
workspace existente, verifique o [roteamento de escopo](./package-registry.md#project). Crie `tsconfig.json` na raiz do projeto.

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

O compilador fixado fornece `tsc6` e emite os metadados de decorator que o Titan utiliza.
A remoção nativa de TypeScript do Node não compila esses decorators.

## 2. Declare o serviço {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service` dá ao serviço a sua identidade de transmissão. `@Public()` expõe o
método para chamadores RPC. Este exemplo não possui autenticação e não aceita
argumentos; ele foi pensado para rodar na sua máquina local.

## 3. Registre o módulo e o transporte {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

Registre os transportes **antes** de `app.start()`. O registro armazena a configuração
do servidor; a inicialização abre o listener e expõe as instâncias dos serviços.
A aplicação instala manipuladores de encerramento gracioso por padrão.

Compile e execute:

```bash
npm exec -- tsc6
node dist/main.js
```

Mantenha este terminal em execução. A mensagem de prontidão aparece após a conclusão
da inicialização. Interrompa o processo com Ctrl+C quando terminar.

## 4. Faça uma chamada tipada {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

Em um segundo terminal, a partir do mesmo diretório do projeto:

```bash
npm exec -- tsc6
node dist/client.js
```

Saída esperada:

```text
{ status: 'online' }
```

O cliente importa apenas o **tipo** do serviço. A implementação de backend permanece no servidor.

Para reproduzir o 404, altere apenas a string do cliente para `signals@2.0.0`,
compile novamente e execute o cliente. O servidor deve permanecer no ar. Restaure a
versão original e execute o cliente novamente para verificar a recuperação. Pare o servidor
no primeiro terminal com Ctrl+C.

## Se algo falhar {#if-it-fails}

| Sintoma | Verificação |
| --- | --- |
| Acesso ao pacote negado | [Verifique a URL do registro e as regras de escopo](./package-registry.md#troubleshooting) antes de tentar novamente. |
| `EADDRINUSE` | Outro processo está usando a porta 3000. Escolha uma porta livre em ambos os arquivos. |
| Conexão recusada | Inicie o servidor primeiro e confirme a mensagem de prontidão. |
| Serviço não encontrado | Use exatamente `signals@1.0.0` e registre a classe como provider. |
| Erro de compilação de decorator | Use a configuração acima e compile com `tsc6`. |
| `Netron is unavailable` | Mantenha os módulos principais do Titan habilitados para este exemplo. |

## Amplie o serviço {#extend-the-service}

Adicione [validação](../titan/validation/overview.md) antes de aceitar entradas não confiáveis
e [autenticação](../titan/netron/authentication.md) antes de expor métodos protegidos.
Os tipos por si só não impõem nenhum desses limites.

Continue com o [ciclo de vida da aplicação](../titan/application/index.md),
a [referência de transportes](../titan/netron/transports.md) ou
os [bindings de React](../frontend/netron/react.md).
