---
sidebar_position: 5
id: "ko/titan/recipes/notifications-pipeline"
slug: "/ko/docs/titan/recipes/notifications-pipeline"
title: "알림 파이프라인"
description: "로컬 채널 전달, 알림 이벤트 워커, 내구성 있는 메일 아웃박스를 구분하여 이해합니다."
locale: "ko"
canonicalId: "titan/recipes/notifications-pipeline"
canonicalSha256: "26b65c1f0272e43c"
---

# 알림 파이프라인 {#notifications-pipeline}

이 패키지는 서로 다른 계약(contract)을 가진 여러 알림 경로를 제공합니다. 사용할 경로를 명시적으로 선택해야 합니다. `NotificationsService.send`는 호출자 컨텍스트에서 직접 전달할 수 있고, 이벤트 워커는 애플리케이션 레코드를 영속화한 뒤 시그널을 전송하며, `titan-mailer`는 별도의 내구성 있는 SMTP 아웃박스 워커를 제공합니다. 이들은 자동으로 조립되는 단일 파이프라인의 상호 교환 가능한 단계가 아닙니다.

## 구조 {#shape}

| 경로 | 입력 | 수행 작업 |
| --- | --- | --- |
| `NotificationsService.send` | 수신자 `{ id }`, 페이로드 `{ type, title, message }`, 전송 옵션 | 선택적 속도 제한/환경설정/라우터 검사, 트랜스포트 발행 및 로컬 채널 호출 |
| `NotificationPublisher` / 이벤트 워커 | 타겟팅, `category`, `body`, `sourceApp`을 포함한 `NotificationEvent` | 스트림 발행; 명시적 워커가 사용자를 확인하고 영속화한 뒤 시그널 전송 |
| 메일 아웃박스 워커 | 불투명한(opaque) 내구성 전달 ID | SQL 레코드 선점(claim), MailerService를 통한 발송, 결과 기록 및 재시도 |

템플릿을 사용하려면 `TemplateEngine.render`를 명시적으로 호출해야 합니다. 이벤트 워커는 SMTP, SMS 또는 푸시 프로바이더를 설치하지 않습니다.

## 아키텍처 {#architecture}

```mermaid
flowchart LR
  Request[Request handler] --> Send[NotificationsService.send]
  Send --> Channel[Local channel delivery]
  Send --> Bus[Transport publication]
  Business[Business transaction] --> Outbox[(Mail outbox)]
  Outbox -- opaque IDs / reconciliation --> MailWorker[MailDeliveryWorker]
  MailWorker --> SMTP[MailerService / SMTP]
  MailWorker -- committed result --> Outbox
```

SMTP 아웃박스 경로는 요청 처리와 전달을 분리하여 비즈니스 상태의 원자성을 유지합니다. 다만 SMTP 수락과 SQL 커밋은 여전히 하나의 분산 트랜잭션을 구성할 수 없으므로, 문서화된 전달 보장은 복구 상황에서 최소 한 번(at-least-once) 전달입니다.

## `AppModule` — 프로듀서(API 파드) {#appmodule--producer-api-pod}

직접 인앱(in-app) 전달을 위한 모듈입니다:

```typescript
import { Module } from '@omnitron-dev/titan';
import { NotificationsModule } from '@omnitron-dev/titan-notifications';

@Module({
  imports: [NotificationsModule.forRoot({
    redis: process.env.REDIS_URL,
    enableInApp: true,
    enableWebhook: false,
    rateLimiterConfig: {
      defaultLimits: { perMinute: 10, perHour: 100 },
    },
    preferenceStoreConfig: {
      defaultPreferences: { channels: { inApp: { enabled: true } } },
    },
  })],
})
export class AppModule {}
```

등록된 정확한 채널 ID인 `inApp`을 사용하세요. `options.channels`를 생략하면 `NotificationsService.send`는 `defaultChannels`로 폴백합니다(또는 호출 시 `channels`를 명시적으로 전달하거나 라우터를 제공하세요). 트랜스포트 컨슈머가 필요한 경우 명시적으로 등록하고 발행 확인(acknowledgement)을 검증하세요.

## 프로듀서 측 — 알림 발행 {#producer-side--emitting-a-notification}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { NOTIFICATIONS_SERVICE, type NotificationsService }
  from '@omnitron-dev/titan-notifications';

@Service({ name: 'welcome.notifications' })
class WelcomeNotifications {
  constructor(@Inject(NOTIFICATIONS_SERVICE) private readonly notify: NotificationsService) {}

  async sendWelcome(id: string, name: string) {
    return this.notify.send(
      { id },
      { type: 'announcement', title: 'Welcome', message: `Welcome, ${name}!` },
      { channels: ['inApp'] },
    );
  }
}
```

이 호출은 모든 로컬 채널 호출을 포함한 전송 경로가 완료될 때까지 대기합니다. 반환된 상태와 채널별 결과를 확인하세요. 프로미스가 이행(resolve)되었다고 해서 수신자에게 전달이 완료된 것은 아닙니다. 이메일/SMS/푸시 채널 ID를 선택하기 전에 해당 구현체를 먼저 등록해야 합니다.

## 워커 파드 — 소비 및 전달 {#worker-pod--consuming-and-delivering}

`NotificationsModule.forWorker({ targetResolver, persister, realtimeSignaler, workerOptions })`는 애플리케이션 프로바이더 토큰에 별칭을 지정하고 워커를 등록합니다. 이 메서드는 워커를 시작하지도, 메시징 트랜스포트를 구성하지도 않습니다. 호스트가 `start(rawRedis, options?)`를 호출해야 하며, `stop()`은 소비 루프가 종료될 때까지 최대 10초 동안 대기할 뿐 아직 실행 중인 임의의 애플리케이션 작업을 취소하지는 않습니다.

워커는 `NotificationEvent` 레코드를 기대하며, 클라이언트에 시그널을 보내기 전에 제공된 퍼시스터(persister)를 통해 데이터를 기록합니다. 템플릿을 렌더링하거나 이메일/SMS/푸시 채널을 호출하지 않으며, 프로듀서 서비스의 환경설정/속도 제한 정책도 실행하지 않습니다.

시작 시점의 공백도 존재합니다. 워커는 자신의 스트림과 컨슈머 그룹을 생성하지만, Rotif의 활성 패턴 레지스트리에 해당 스트림 패턴을 등록하지는 않습니다. 퍼블리셔는 일치하지 않는 패턴을 건너뛰며, 그 래퍼는 해당 결과를 무시합니다. 비어 있는 Redis 서버에서 `forWorker`와 `NotificationPublisher` 조합을 완전한 전달 구성으로 간주하지 마세요. 애플리케이션의 일반 경로를 통해 라우팅, 컨슈머 그룹, 저장된 레코드, 재시도 동작을 반드시 검증해야 합니다. 현재 이 패키지는 이 전체 계약을 한 번에 구성하는 단일 모듈 팩토리를 제공하지 않습니다.

## 커스텀 채널 — 예: SMTP 이메일 {#a-custom-channel--eg-smtp-email}

SMTP의 경우 기존 [titan-mailer](../modules/mailer.mdx) 패키지를 사용하세요. `@omnitron-dev/titan-mailer/notifications`의 `MailerEmailChannel`은 `MailerService`를 채널 레지스트리에 맞게 어댑팅합니다. 지연된 내구성 전달이 필요하다면 `MailDeliveryWorker`를 애플리케이션 아웃박스 또는 `PostgresMailOutbox`와 함께 사용하세요.

알림 패키지의 `AbstractEmailChannel`, `AbstractSMSChannel`, `AbstractPushChannel`은 확장 지점입니다. 선택적 피어 라이브러리만으로는 SendGrid, SES, Twilio, FCM 또는 APNS용 프로바이더가 설치되지 않습니다. 커스텀 채널은 트랜스포트 초기화, 오류 처리 및 종료를 직접 관리해야 하며, 등록만으로는 내구성 있는 재시도 트랜잭션이 제공되지 않습니다.

## 모듈 간 연결 시 유의사항 {#cross-module-wiring-notes}

| 관심사 | 실제 담당 주체 |
| --- | --- |
| 환경설정 및 속도 제한 검사 | `NotificationsService.send` 경로; 이벤트 워커 애플리케이션 포트는 자체 정책이 필요함 |
| 렌더링 | 호출자가 `TemplateEngine`을 호출함; `send`는 렌더링된 페이로드를 받음 |
| 채널 전달 | `send` 내에서 등록된 채널을 호출함; 지연 작업에는 별도의 컨슈머/아웃박스가 필요함 |
| 워커 시작/중지 | 호스트가 호출자 소유의 Redis 클라이언트를 사용하여 명시적 메서드를 호출함 |
| 헬스 체크 | `NOTIFICATIONS_HEALTH`를 해석(resolve)하여 HealthService에 명시적으로 등록해야 함 |
| 수명 주기 토픽 | 선택적 `titan-events`; Rotif 트랜스포트 토픽과는 별개임 |
| 재시도 및 DLQ | 트랜스포트별로 다름; 이벤트 워커는 Rotif DLQ 정책을 공유하지 않고 `maxDeliveries` 이후 포이즌 메시지를 확인 응답(acknowledge)함 |
| 스케줄링 | `RotifTransport`는 `scheduledDelivery`를 통해 전체 발송(로컬 채널 포함)을 지연시킴; `scheduledDelivery`를 지원하지 않는 트랜스포트는 로컬 채널이 구성된 경우 미래 예약 전송을 거부함 |

## 프로덕션 체크리스트 {#production-checklist}

- 하나의 메시지 계약을 선택하고 프로듀서, 라우팅, 컨슈머 및 최종 결과를 끝까지 추적하세요.
- 기존에 등록된 패턴이 누락된 설정을 가리지 않도록 비어 있는 Redis 인스턴스로 테스트하세요.
- 정확한 채널 ID와 필요한 구체 구현체를 등록하세요.
- 환경설정 정책과 내구성 있는 재시도는 실제로 전달을 수행하는 계층에 두세요.
- 선택한 경로에 맞게 보존 기간(retention)을 설정하세요. 이벤트 워커 기본값은 일반 Rotif/DLQ 설정과 다릅니다.
- 대기 중(pending), 실패(failed), 수락됨(accepted) 결과를 각각 구분하여 관찰하세요. 브로커 수락을 수신함 전달 완료로 간주하지 마세요.
- 의존성을 닫기 전에 신규 유입을 중단하고 미처리 작업을 모두 정리하세요.

## 참고 항목 {#see-also}

- [`titan-notifications`](../modules/notifications.mdx) — 전체 레퍼런스
- [`titan-events`](../modules/events.mdx) — 프로듀서가 발행하는 인프로세스 이벤트
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 대체 속도 제한 백엔드
- [`titan-redis`](../modules/redis.mdx) — Rotif 트랜스포트가 실행되는 기반 모듈
