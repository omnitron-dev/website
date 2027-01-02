---
sidebar_position: 1
id: "pt-br/titan/netron"
slug: "/pt-br/docs/titan/netron"
title: "RPC do Netron"
description: "Um plano RPC independente de transporte — a mesma superfície de serviço em HTTP, WebSocket, TCP e Unix."
locale: "pt-br"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# RPC do Netron {#netron-rpc}

O Netron é o plano RPC que acompanha o Titan. Ele faz uma única coisa: pega uma
classe TypeScript, expõe seus métodos pela rede e despacha as chamadas
recebidas de volta para esses métodos. Transportes persistentes baseados em pacotes (WebSocket, TCP, Unix)
usam msgpack binário, enquanto o HTTP usa JSON; o contrato é a interface
TypeScript.

Esta página é o ponto de entrada do Netron. Os detalhes de funcionamento estão em:

| Página                                              | Tópico                                                         |
| --------------------------------------------------- | -------------------------------------------------------------- |
| [Serviços](./netron/services.md)                    | Definição de classes `@Service`, descritores e peers           |
| [Transportes](./netron/transports.md)               | HTTP / WebSocket / TCP / Unix — quando escolher cada um        |
| [Middleware](./netron/middleware.md)                | Encapsulamento por chamada (autenticação, rate limit, tracing) |
| [Autenticação](./netron/authentication.md)          | Identidade, claims e políticas                                 |
| [Streaming](./netron/streaming.md)                  | Métodos AsyncIterable e backpressure                           |
| [Multi-backend](./netron/multi-backend.md)          | Cliente → vários servidores, failover e balanceamento de carga |
| [Serialização](./netron/serialization.md)           | Formato de transmissão, msgpack e codecs personalizados        |

## Visão rápida {#the-short-tour}

Servidor — defina o serviço e, em seguida, vincule um servidor de transporte na
instância `Netron` em execução:

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

Cliente — conecte-se para obter um `RemotePeer` e, em seguida, resolva um proxy tipado:

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Essa é a superfície principal da API. Versionamento, roteamento, serialização e mapeamento de
erros acontecem por baixo dos panos (para propagação de rastreamento distribuído, conecte
`@omnitron-dev/titan/tracing` explicitamente no middleware e nos chamadores de saída).

> O cliente no navegador é um pacote separado
> (`@omnitron-dev/netron-browser`) com sua própria API de conexão; esta
> página aborda o runtime de servidor `@omnitron-dev/titan/netron`.

## O que o Netron é {#what-netron-is}

Algumas coisas específicas, cada uma com um escopo deliberado:

- **Um sistema de descritores de serviço.** `@Service` registra um contrato
  tipado; os clientes o resolvem por nome e versão.
- **Uma abstração de transporte.** Quatro transportes integrados, todos compartilhando
  a mesma superfície de serviço; extensível para transportes personalizados.
- **Um pipeline de middleware (transporte HTTP).** Encapsulamento por chamada para
  preocupações transversais — autenticação, limitação de taxa, tracing e logging. Os
  transportes persistentes (WS/TCP/Unix) aplicam a autenticação inline no despacho,
  em vez de passarem pelo pipeline.
- **Um framework de políticas de autenticação.** Autenticação e autorização são
  responsabilidades separadas, com políticas combináveis via `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Um cliente multi-backend.** Um único cliente pode rotear para vários servidores
  com failover sensível à integridade, circuit breaking e regras de roteamento
  por serviço.
- **Uma primitiva de streaming.** `NetronReadableStream` /
  `NetronWritableStream` (streams do Node em modo objeto via `readable-stream`) transportam
  dados de longa duração por WebSocket / TCP / Unix. Um método gerador `async *` é
  automaticamente encapsulado em um stream para chamadores remotos.

## O que o Netron não é {#what-netron-is-not}

- **Não é um service mesh.** Descoberta, mTLS e controle de tráfego em
  nível de cluster estão fora do escopo. Use um mesh dedicado (Linkerd, Istio,
  Consul Connect) para isso.
- **Não é uma fila.** As chamadas do Netron seguem o modelo requisição/resposta; a resposta
  pode ser um stream. Para trabalho desacoplado, use
  [`titan-events`](./modules/events) ou
  [`titan-notifications`](./modules/notifications).
- **Não é uma linguagem de esquema.** A interface TypeScript é o esquema.
  Sem arquivos `.proto`, sem OpenAPI YAML.

## Características de desempenho {#performance-characteristics}

Custo por chamada em uma conexão já aquecida (HTTP/1.1 com JSON, localhost,
sem middleware — codificação/decodificação em msgpack binário no WebSocket/TCP/Unix leva ~5–10 µs):

| Operação                                | Custo aproximado  |
| --------------------------------------- | ----------------- |
| Codificação JSON (payload pequeno)      | 5–15 µs           |
| Consulta de descritor de serviço        | <1 µs             |
| Validação (esquema típico)              | 1–5 µs            |
| Invocação de método (seu código)        | varia             |
| Decodificação JSON                      | 5–15 µs           |
| Enquadramento HTTP                      | 50–200 µs         |

Para throughput contínuo, use WebSocket (sem custo de enquadramento HTTP por
chamada) ou TCP. Para clientes de vida curta com rajadas de tráfego, HTTP atende bem e funciona
através de qualquer proxy reverso.
