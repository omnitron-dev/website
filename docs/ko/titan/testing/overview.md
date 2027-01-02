---
sidebar_position: 1
id: "ko/titan/testing/overview"
slug: "/ko/docs/titan/testing/overview"
title: "테스트"
description: "단위, 통합, 종단 간(E2E) — 확장 가능한 테스트 패턴입니다."
locale: "ko"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# 테스트 {#testing}

Titan은 각각 뚜렷한 목적을 가진 세 가지 계층에서 테스트할 수 있도록 설계되었습니다:

| 계층 | 테스트 대상 | 속도 |
| --- | --- | --- |
| 단위 (Unit) | 의존성을 모킹(mocking)한 단일 클래스 | 테스트당 1ms 미만 |
| 통합 (Integration) | 컨테이너를 거치는 여러 클래스, 실제 페이크(fake) 구현체 | 테스트당 10ms |
| 종단 간 (End-to-end) | 실제 트랜스포트와 실제 백엔드를 통한 전체 앱 | 테스트당 100ms |

피라미드 구조는 다음과 같습니다: 단위 테스트를 가장 많이, 통합 테스트는 그보다 적게, E2E 테스트는 가장 적게 작성합니다.

이 페이지는 테스트 가이드의 시작점입니다. 자세한 내용은 다음 문서를 참고하세요:

- [DI 오버라이드](./di-overrides.md) — 컨테이너를 통해 모킹하는 패턴을 다룹니다.
- [통합 테스트](./integration.md) — 부분적인 앱 부팅, 실제 ConfigModule 및 LoggerModule 사용, 나머지 요소에 대한 페이크 구현 패턴을 다룹니다.

## 단위 테스트 패턴 {#the-unit-test-pattern}

`@Service`는 그저 일반 클래스일 뿐입니다. 일반 클래스처럼 테스트하세요:

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

컨테이너도, 애플리케이션도, Netron도 필요 없습니다. 오직 클래스와 그 의존성만 있으면 됩니다.

이 계층은 **비즈니스 로직** 테스트에 적합합니다. 마이크로초 단위로 실행되므로 수천 개의 테스트를 작성할 수 있습니다.

## 컨테이너를 사용해야 하는 경우 {#when-to-use-the-container}

다음과 같은 경우에는 컨테이너(와 실제 `Application`)를 사용하세요:

- **와이어링(wiring)**을 테스트할 때 — 이 모듈이 실제로 올바른 프로바이더를 내보내는지 확인합니다.
- **생명주기(lifecycle)**를 테스트할 때 — `onInit`이 데이터베이스 연결 이후에 실행되는지 확인합니다.
- **데코레이터(decorators)**를 테스트할 때 — (`@omnitron-dev/titan-cache`의) `@Cacheable`이 캐시 히트 시 실제로 단락(short-circuit) 동작을 하는지 확인합니다.

이 모든 경우에 대한 자세한 내용은 [DI 오버라이드](./di-overrides.md) 및 [통합 테스트](./integration.md)를 참고하세요.

## 종단 간 테스트가 필요한 경우 {#when-to-go-end-to-end}

종단 간(End-to-end) 테스트는 실제 `Application`을 부팅하고, 실제 트랜스포트를 바인딩한 뒤, 클라이언트 역할을 하는 두 번째 `Netron`으로 요청을 보냅니다. 단위 테스트가 놓치는 와이어 포맷(wire-format) 및 트랜스포트 버그를 잡아내지만 속도가 느리므로 꼭 필요한 경우에만 사용하세요.

(`@omnitron-dev/netron-browser`의 `NetronClient`는 *브라우저*용 클라이언트입니다. 동일한 서버를 대상으로 동작하지만 Node 테스트에서는 필요하지 않으며 불필요한 추가 의존성을 갖게 됩니다.)

패턴:

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

디버깅하기 전에 알아두면 좋은 두 가지 세부 사항이 있습니다:

- **`transportServers.get('http')!.port`**는 바인딩된 포트입니다 — `port: 0`을 설정하면 OS가 선택한 포트가 됩니다. 서버에는 `address` 속성도 있지만 이는 **호스트를 담고 있는 문자열**이지 `net.Server` 스타일의 `address()` 메서드가 아니므로, 함수처럼 호출하면 예외가 발생합니다.
- **등록 순서는 매우 중요합니다.** `app.start()`가 Netron을 시작하므로, 그 이후에 등록된 트랜스포트는 바인딩되지 않으며 `netron.start()`는 `Netron already started`를 보고합니다.

## 적절한 비율 {#the-right-ratio}

일반적인 Titan 서비스의 테스트 비율은 다음과 같습니다:

- **80% 단위 테스트** — 빠르고, 집중적이며, 비즈니스 로직만 다룹니다.
- **15% 통합 테스트** — 와이어링, 생명주기, 모듈 구성을 검증합니다.
- **5% E2E 테스트** — 실제 네트워크 전송을 거치는 정상 경로(happy path)를 검증합니다.

단일 서비스에 대해 너무 많은 통합 테스트를 작성하고 있다면, 해당 서비스가 너무 많은 역할을 하고 있다는 신호입니다. 서비스를 분리하세요.

[통합 테스트](./integration.md)에서는 페이크 인프라와 함께 실제 `Application`을 부팅하고 컨테이너를 통해 서비스를 테스트하는 방법을 다룹니다.
