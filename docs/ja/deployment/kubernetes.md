---
sidebar_position: 3
id: "ja/deployment/kubernetes"
slug: "/ja/docs/deployment/kubernetes"
title: "Kubernetes デプロイメント"
description: "本番環境向けの Kubernetes デプロイメントパターン。"
locale: "ja"
canonicalId: "deployment/kubernetes"
canonicalSha256: "e2ee0eae19b1df6f"
---

# Kubernetes {#kubernetes}

大規模な本番環境向けの構成です。基本的なパターンは、Titan アプリごとに 1 つの Deployment、デーモン用に 1 つの StatefulSet（永続的な状態を保持）、そしてマネージドな Postgres と Redis を別クラスターとして構成する形になります。

## トポロジー {#topology}

```mermaid
flowchart TB
  Ingress[Ingress / Gateway]
  Ingress --> APIsvc[Service: api]
  Ingress --> WebappSvc[Service: webapp]

  subgraph apps["Apps (one Deployment each)"]
    APIsvc --> ApiDeploy[Deployment: api<br/>replicas: 3]
    WebappSvc --> WebappDeploy[Deployment: webapp]
  end

  subgraph daemon["Omnitron daemon (StatefulSet)"]
    DaemonSts[Daemon Pod<br/>PVC: ~/.omnitron]
  end

  subgraph infra["Managed infrastructure"]
    PG[(Postgres<br/>managed)]
    Redis[(Redis<br/>managed)]
    S3[(S3<br/>managed)]
  end

  ApiDeploy --> PG
  ApiDeploy --> Redis
  ApiDeploy --> S3
  ApiDeploy -. report status .-> DaemonSts
  WebappDeploy --> DaemonSts
```

Kubernetes には、有効な 2 つのパターンがあります。

| パターン | 適用場面 |
| ------- | ---- |
| **Pod ごとのデーモン構成**（Omnitron が Pod 内のアプリを監視） | 小規模クラスター、Pod あたり 1〜2 個のサービス |
| **K8s によるアプリ監視構成**（Omnitron はコントロールプレーンのみ） | 大規模クラスター、Titan アプリごとに 1 つの Deployment、制御・検査用に独立した StatefulSet としての Omnitron デーモン |

このページでは、本番環境でのデフォルトとなるパターン 2 について説明します。

## アプリごとの Deployment {#per-app-deployment}

```yaml
# k8s/api/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  namespace: platform
spec:
  replicas: 3
  selector:
    matchLabels: { app: api }
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
        - name: api
          image: registry.example.com/platform-api:v1.4.2
          ports:
            - { name: http, containerPort: 3001 }
          env:
            - { name: NODE_ENV, value: production }
            - name: DATABASE_URL
              valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } }
            - name: REDIS_URL
              valueFrom: { secretKeyRef: { name: api-secrets, key: redis-url } }
            - name: JWT_SECRET
              valueFrom: { secretKeyRef: { name: api-secrets, key: jwt-secret } }
          resources:
            requests: { cpu: '500m', memory: '512Mi' }
            limits:   { cpu: '2000m', memory: '2Gi' }
          livenessProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 30
            periodSeconds:       10
            timeoutSeconds:      5
            failureThreshold:    3
          readinessProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 5
            periodSeconds:       3
            timeoutSeconds:      3
            failureThreshold:    2
          startupProbe:
            httpGet: { path: /health, port: http }
            initialDelaySeconds: 0
            periodSeconds:       2
            timeoutSeconds:      2
            failureThreshold:    60      # 2 min grace for cold start
          lifecycle:
            preStop:
              exec:
                command: ['sh', '-c', 'sleep 10']    # let LB drain
      terminationGracePeriodSeconds: 45
---
apiVersion: v1
kind: Service
metadata:
  name: api
  namespace: platform
spec:
  selector: { app: api }
  ports:
    - { name: http, port: 80, targetPort: http }
```

### プローブの役割を理解する {#understand-the-probes}

この例では、3 つのプローブすべてに Netron HTTP の `GET /health` を使用しています。これはトランスポートがオンラインかどうかを確認するものです。トラフィックを処理するためにデータベースや Redis が不可欠な場合は、`customRoutes` を通じてアプリケーションのレディネスハンドラーを公開し、`readinessProbe` をそのハンドラーに向けてください。必要な依存関係を確認し、利用できない間は失敗を示す HTTP ステータスを返すように実装します。

| プローブ | 確認すべき内容 |
| --- | --- |
| Startup | 他のプローブが引き継ぐ前に、コールドスタートに十分な時間を確保する |
| Liveness | プロセス自体が引き続きリクエストを処理できるか確認する |
| Readiness | このレプリカが現在通常のトラフィックを受け入れられるか確認する |

終了猶予期間（termination grace period）は、`preStop` フックとアプリケーションのシャットダウンの両方を考慮したサイズに設定してください。処理中のリクエストがある状態で実際のロールアウトを計測して調整します。

## StatefulSet としての Omnitron デーモン {#omnitron-daemon-as-statefulset}

デーモンには永続的な状態（`~/.omnitron/`）と安定した識別子が必要です。

```yaml
# k8s/daemon/statefulset.yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: omnitron
  namespace: platform
spec:
  serviceName: omnitron
  replicas: 1
  selector:
    matchLabels: { app: omnitron }
  template:
    metadata:
      labels: { app: omnitron }
    spec:
      containers:
        - name: omnitron
          image: registry.example.com/platform-omnitron:v1.4.2
          args: ['omnitron', 'up', '--foreground', '--master', '--no-infra']
          ports:
            - { name: tcp,  containerPort: 9700 }      # fleet RPC
            - { name: http, containerPort: 9801 }      # Netron HTTP RPC
            - { name: ws,   containerPort: 9802 }      # Netron WebSocket
          env:
            # Point OMNITRON_HOME at the PVC rather than repurposing login HOME.
            - { name: OMNITRON_HOME, value: /var/lib/omnitron }
            - { name: NODE_ENV, value: production }
            # Master control-plane PostgreSQL (required when not provisioning local Docker pg).
            - name: OMNITRON_DATABASE_URL
              valueFrom:
                secretKeyRef: { name: omnitron-secrets, key: database-url }
          volumeMounts:
            - { name: state, mountPath: /var/lib/omnitron }
          resources:
            requests: { cpu: '200m', memory: '256Mi' }
            limits:   { cpu: '1000m', memory: '1Gi' }
  volumeClaimTemplates:
    - metadata: { name: state }
      spec:
        accessModes: ['ReadWriteOnce']
        resources: { requests: { storage: 5Gi } }
        storageClassName: 'fast-ssd'
---
apiVersion: v1
kind: Service
metadata:
  name: omnitron
  namespace: platform
spec:
  selector: { app: omnitron }
  ports:
    - { name: tcp,  port: 9700, targetPort: tcp }
    - { name: http, port: 9801, targetPort: http }
    - { name: ws,   port: 9802, targetPort: ws }
```

`OMNITRON_DATABASE_URL` を指定して `--master --no-infra --foreground` を渡すことで、新しい PVC 上での対話的な初回起動の終了やローカル Docker のプロビジョニングを回避できます。デフォルトでは、デーモンは `9700`、`9801`、および `9802` を `127.0.0.1` にバインドします。`webapp` やフリートのスレーブなど Pod をまたいだトラフィックが `svc/omnitron` に到達できるようにするには、初期シードされた管理者パスワードをローテーションし、`$OMNITRON_HOME/config.json` に `"host": "0.0.0.0"` を設定してください。デーモン自体は Console UI を**配信しません**。UI は別の [`webapp` Deployment](#webapp-deployment)（デーモンの `9801`/`9802` へプロキシする nginx コンテナ）が担当します。デーモンの RPC に直接アクセスする場合、運用担当者は `kubectl port-forward svc/omnitron 9801` を実行できます。Console を開く場合は、代わりに `webapp` サービスに対してポートフォワードを行ってください。

## Ingress {#ingress}

```yaml
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: platform
  namespace: platform
  annotations:
    cert-manager.io/cluster-issuer: letsencrypt
    nginx.ingress.kubernetes.io/proxy-body-size: '50m'
spec:
  ingressClassName: nginx
  tls:
    - hosts: [api.example.com, app.example.com]
      secretName: platform-tls
  rules:
    - host: api.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: api, port: { number: 80 } } } }
    - host: app.example.com
      http:
        paths:
          - { path: /, pathType: Prefix, backend: { service: { name: webapp, port: { number: 80 } } } }
```

2 つのホストを用意します。1 つは API（Titan アプリ）用、もう 1 つは Console webapp（デーモン**ではなく**、nginx で配信される [`webapp` Deployment](#webapp-deployment)）用です。

## シークレット {#secrets}

```yaml
# k8s/secrets.yaml — do NOT commit. Use sealed-secrets or external-secrets in real life.
apiVersion: v1
kind: Secret
metadata:
  name: api-secrets
  namespace: platform
type: Opaque
stringData:
  database-url: postgres://platform@platform-pg.svc.cluster.local:5432/platform
  redis-url:    redis://platform-redis.svc.cluster.local:6379
  jwt-secret:   '<set via secret manager>'
```

本番環境での選択肢は以下のとおりです。

- **Sealed Secrets**（Bitnami）: 暗号化されたシークレットを Git にコミットします。
- **External Secrets Operator**: AWS Secrets Manager / GCP Secret Manager / Vault から同期します。
- **Pod レベルのシークレットマネージャーマウント**（例: AWS Secrets Store CSI Driver）。

## HorizontalPodAutoscaler {#horizontalpodautoscaler}

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api
  namespace: platform
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind:       Deployment
    name:       api
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource: { name: cpu,    target: { type: Utilization, averageUtilization: 70 } }
    - type: Resource
      resource: { name: memory, target: { type: Utilization, averageUtilization: 80 } }
```

`titan-pm` 独自のオートスケーラーはプロセス内のワーカープールレベルで動作し、HPA は Pod レベルで動作します。両方を併用してください。Pod 間のスケーリングには HPA を、ワーカー間のスケーリングには `titan-pm` を使用します。

## PodDisruptionBudget {#poddisruptionbudget}

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: api
  namespace: platform
spec:
  minAvailable: 2
  selector:
    matchLabels: { app: api }
```

自発的な中断（ノードのドレイン、クラスターのアップグレード）の間、少なくとも 2 つの Pod を稼働状態に保ちます。

## NetworkPolicy {#networkpolicy}

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: api-ingress
  namespace: platform
spec:
  podSelector:
    matchLabels: { app: api }
  policyTypes: [Ingress, Egress]
  ingress:
    - from:
        - namespaceSelector: { matchLabels: { name: ingress-nginx } }
      ports:
        - { protocol: TCP, port: 3001 }
  egress:
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: platform } }
    - to:
        - namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } }
      ports:
        - { protocol: UDP, port: 53 }
```

nginx Ingress コントローラーからのインバウンド通信（ingress）のみを許可し、アウトバウンド通信（egress）を同一 Namespace 内および DNS に制限します。

## ローリングアップデート {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` を指定すると、ロールアウト中もキャパシティを 100% に維持できます。`maxSurge: 1` により新しい Pod を 1 つ追加し、Ready になるまで待ってから古い Pod を 1 つ終了します。

高スループットのアプリでは、ロールアウトを高速化するために `maxSurge: 25%` を設定してください。

## データベースマイグレーション {#database-migrations}

initContainer またはデプロイ前の Job として実行します。

```yaml
# Pre-deploy Job, runs to completion before pods rotate
apiVersion: batch/v1
kind: Job
metadata:
  name: migrate-{{ .Values.deployVersion }}
  namespace: platform
spec:
  backoffLimit: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/platform-api:v1.4.2
          command: ['pnpm', 'omnitron', 'migrate', 'up', '--config', 'omnitron.migrations.js']
          env:
            - { name: DATABASE_URL, valueFrom: { secretKeyRef: { name: api-secrets, key: database-url } } }
```

デーモンを使わないコンテナ化されたデプロイ前の Job では、スタンドアロンの `omnitron migrate up --config <file>` を使用します（`omnitron infra migrate` は `--stack` と `--review` を指定して稼働中のデーモンスタックを対象にします）。Helm の pre-install / pre-upgrade フックとして組み込んでください。

## Webapp のデプロイ {#webapp-deployment}

nginx コンテナの背後に配置された静的アセットです。

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: webapp
          image: registry.example.com/platform-webapp:v1.4.2
          ports: [{ name: http, containerPort: 80 }]
          # Built static; nginx serves it
```

これは、単一ホスト上で `omnitron webapp` が行う処理と同じ構成です。`nginx:alpine` コンテナが `/usr/share/nginx/html` からビルド済みの Console SPA を配信し、`/netron/`、`/ws`、`/api/health`、`/api/metrics` をデーモンへプロキシします。k8s では、（初期シードされた管理者パスワードをローテーションした後、`$OMNITRON_HOME/config.json` に `"host": "0.0.0.0"` を設定したうえで）アップストリームの向き先を `host.docker.internal` ではなく `omnitron` Service（HTTP は `9801`、WS は `9802`）に設定してください。

## オブザーバビリティ {#observability}

- **ログ** → stdout → クラスターログアグリゲーター（Loki / Datadog / ELK）。
- **メトリクス** → ポート `9803`（`/metrics`）にある**デーモン**の Prometheus エンドポイントがアプリごとのゲージを集約しますが、`v0.4.51` ではバインドホストや Bearer トークンのオプションがなく、ループバック（`127.0.0.1`）にハードコードされています。クラスターの Prometheus からスクレイプするには、同じ Pod 内でスクレイプ／プロキシ用サイドカーを実行してください（または認証済み Netron RPC 経由で `OmnitronMetrics` にクエリします）。アプリごとの HTTP トランスポートポート（例: `3001`）にも `/metrics` ルートがありますが、これは**JSON 形式のトランスポート統計を返し、Bearer トークンで保護されています**。Prometheus のエクスポジションテキストではないため、スクレイプ設定の向き先にしないでください。
- **トレース** → DaemonSet としての OTel コレクター。アプリは OpenTelemetry SDK/エクスポーター経由でスパンをエクスポートします（ログ、メトリクス、イベント、ヘルス、アラートには `titan-telemetry-relay` を使用してください）。
- **アラート** → `OmnitronAlerts` + PrometheusRules。

## ディザスタリカバリ {#disaster-recovery}

バックアップの優先順位は以下のとおりです。

1. **Postgres** — マネージドスナップショット + WAL アーカイブ。
2. **Omnitron デーモンの状態**（`omnitron-data` PVC）— 定期的にスナップショットを取得してください。稼働時間バー（uptime-bar）の履歴を維持するためにデーモンの存続が重要になります。
3. **シークレット** — シークレットマネージャー自体を通じてバックアップします。

**壊滅的な**損失となるのは Postgres のデータのみです。それ以外はすべて再構築できます。

## コスト削減のヒント {#cost-savings-tips}

- ワーカープールには **Spot / プリエンプティブル**を使用し、デーモンにはオンデマンドを使用します。
- **メモリの requests を limits と等しくし（limits を超えないようにする）、CPU の limits を requests より大きく設定する**: これにより、予期しない OOM-kill を回避しつつ、ビンパッキング時に CPU をバーストさせることができます（Kubernetes は `requests.memory` が `limits.memory` を超える Pod を拒否します）。
- アプリごとではなく、**クラスターごとに 1 つのデーモン**にします。
- 読み取り負荷の高いアプリでは **`titan-cache` を L1 のみ**にし、Redis へのホップを回避します。

## 関連項目 {#see-also}

- [デプロイ概要](./index.md)
- [PaaS](./paas.md) — より小規模な構成向け
- [クラスターと Fleet](./../omnitron/cluster.md) — マルチクラスター構成パターン
- [オブザーバビリティ](./../omnitron/observability.md)
