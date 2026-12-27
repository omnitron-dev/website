---
sidebar_position: 1
id: "ko/utilities/index"
slug: "/ko/docs/utilities"
title: "개요"
description: "프로미스, ID, 이벤트, 바이너리 데이터 또는 검색 가능한 지식 베이스를 위한 유틸리티를 선택합니다."
locale: "ko"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# 유틸리티 {#utilities}

이 패키지들은 개별적으로 설치할 수 있으며 동일한 Omnitron 릴리스 버전을 공유합니다. 애플리케이션에 맞는 패키지를 선택하여 사용하세요.

| 작업 | 패키지 | 제공 기능 |
| --- | --- | --- |
| 비동기 작업 조율 | [Common](./common.md) | 프로미스 헬퍼, 제한된 동시성, 타입 술어 및 자료 구조 |
| URL에 안전한 식별자 생성 | [Cuid](./cuid.md) | 충돌 방지 문자열 ID |
| 프로세스 내부 이벤트 전달 | [EventEmitter](./eventemitter.md) | 병렬, 직렬 및 리덕션 모드를 지원하는 리스너 |
| 저장 또는 전송을 위한 값 인코딩 | [MessagePack](./msgpack.md) | 추가 타입용 등록 확장 기능을 갖춘 바이너리 직렬화 |
| 검색을 위한 코드베이스 인덱싱 | [KB](./kb.md) | 소스 추출, 인덱싱 및 쿼리 |

## 사용처 {#where-theyre-used}

Titan Events는 이벤트 버스에 EventEmitter를 사용합니다. Netron의 패킷 직렬화기는 바이너리 RPC를 위해 MessagePack을 사용합니다. Omnitron CLI는 `omnitron kb mcp`를 통해 에이전트에게 KB 검색 및 인덱싱 기능을 제공합니다.

## 독립 실행형 사용 {#standalone-use}

Node.js 프로젝트에서 값을 왕복 직렬화/역직렬화(round-trip)하려면 코덱 패키지를 설치하고 두 가지 연산을 임포트합니다.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

패키지 매니저는 Common을 포함한 코덱의 런타임 의존성을 함께 설치합니다. 다른 플랫폼 패키지와 각 패키지의 역할은 [패키지 인덱스](../reference/packages.md)에서 확인할 수 있습니다.
