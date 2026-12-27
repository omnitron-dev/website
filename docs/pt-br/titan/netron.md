---
sidebar_position: 1
id: "pt-br/titan/netron"
slug: "/pt-br/docs/titan/netron"
title: "RPC do Netron"
description: "Um plano RPC agnóstico a transporte — a mesma superfície de serviço em HTTP, WebSocket, TCP e Unix."
locale: "pt-br"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# RPC do Netron {#netron-rpc}

O Netron é o plano RPC que acompanha o Titan. Ele faz uma única coisa: pega uma classe TypeScript, expõe seus métodos pela rede e despacha as chamadas recebidas de volta para os métodos. O formato na rede é msgpack binário; o contrato é a interface TypeScript.

Esta página é o ponto de entrada do Netron. Os detalhes de funcionamento ficam em:

| Página                                            | Tópico                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| [Serviços](./netron/services.md)                  | Definição de classes `@Service`, descritores e peers                      |
| [Transportes](./netron/transports.md)             | HTTP / WebSocket / TCP / Unix — quando escolher qual                      |
| [Middleware](./netron/middleware.md)              | Encapsulamento por chamada (autenticação, limite de taxa, rastreamento)   |
| [Autenticação](./netron/authentication.md)        | Identidade, claims, políticas                                             |
| [Streaming](./netron/streaming.md)                | Métodos AsyncIterable, contrapressão                                      |
| [Multi-backend](./netron/multi-backend.md)        | Cliente → muitos servidores, failover, balanceamento de carga             |
| [Serialização](./netron/serialization.md)         | Formato na rede, msgpack, codecs personalizados                           |

## Visão geral rápida {#the-short-tour}

Servidor — defina o serviço e, em seguida, vincule um servidor de transporte à instância em execução do `Netron`:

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

Essa é a superfície principal da API. Versionamento, roteamento, serialização, mapeamento de erros e propagação de traces acontecem nos bastidores.

> O cliente no navegador é um pacote separado
> (`@omnitron-dev/netron-browser`) com sua própria API de conexão; esta
> página aborda o runtime de servidor `@omnitron-dev/titan/netron`.

## O que o Netron é {#what-netron-is}

Algumas coisas específicas, cada uma com um escopo deliberado:

- **Um sistema de descritores de serviço.** `@Service` registra um contrato
  tipado; os clientes o resolvem por nome e versão.
- **Uma abstração de transporte.** Quatro transportes integrados, todos
  compartilhando a mesma superfície de serviço; extensível para transportes
  personalizados.
- **Um pipeline de middleware (transporte HTTP).** Encapsulamento por
  chamada para interesses transversais — autenticação, limitação de taxa,
  rastreamento e registro em log. Os transportes persistentes (WS/TCP/Unix)
  aplicam a autenticação diretamente no despacho, em vez de passar pelo
  pipeline.
- **Um framework de políticas de autenticação.** Autenticação e autorização
  são interesses separados, com políticas combináveis via `BuiltInPolicies`
  (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Um cliente multi-backend.** Um único cliente pode rotear para vários
  servidores com failover sensível à saúde, circuit breaking e regras de
  roteamento por serviço.
- **Uma primitiva de streaming.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams) transportam dados de longa
  duração sobre WebSocket / TCP / Unix. Um método gerador `async *` é
  encapsulado automaticamente em um stream para chamadores remotos.

## O que o Netron não é {#what-netron-is-not}

- **Não é um service mesh.** Descoberta, mTLS e controle de tráfego em
  escopo de cluster estão fora de escopo. Use um mesh dedicado (Linkerd,
  Istio, Consul Connect) para isso.
- **Não é uma fila.** Chamadas do Netron seguem o modelo
  requisição/resposta; a resposta pode ser um stream. Para trabalho
  desacoplado, use [`titan-events`](./modules/events) ou
  [`titan-notifications`](./modules/notifications).
- **Não é uma linguagem de esquema.** A interface TypeScript é o esquema.
  Sem arquivos `.proto`, sem YAML de OpenAPI.

## Características de desempenho {#performance-characteristics}

Custo por chamada em uma conexão aquecida (HTTP/1.1, localhost,
sem middleware):

| Operação                                    | Custo aproximado  |
| ------------------------------------------- | ----------------- |
| Codificação msgpack (payload pequeno)       | 5–10 µs           |
| Consulta ao descritor de serviço            | <1 µs             |
| Validação (esquema típico)                  | 1–5 µs            |
| Invocação do método (seu código)            | varia             |
| Decodificação msgpack                       | 5–10 µs           |
| Enquadramento HTTP                          | 50–200 µs         |

Para vazão sustentada, use WebSocket (sem custo de enquadramento HTTP por
chamada) ou TCP. Para clientes de curta duração em rajadas, HTTP funciona bem
e opera através de qualquer proxy reverso.
