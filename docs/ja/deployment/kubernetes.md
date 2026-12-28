---
sidebar_position: 3
id: "ja/deployment/kubernetes"
slug: "/ja/docs/deployment/kubernetes"
title: "Kubernetes デプロイ"
description: "本番環境向けの Kubernetes デプロイパターンです。"
locale: "ja"
canonicalId: "deployment/kubernetes"
canonicalSha256: "ffee7765b56b37b4"
---

# Kubernetes デプロイ {#kubernetes}

大規模な本番環境向けの構成です。基本パターンとして、Titan アプリごとに 1 つの Deployment を配置し、デーモン用には（永続状態を持つ）StatefulSet を 1 つ用意し、マネージドの Postgres と Redis を別クラスターとして構成します。

## トポロジ {#topology}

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

Kubernetes では、次の 2 つの有効なパターンがあります。

| パターン | 適用場面 |
| ------- | ---- |
| **Pod ごとにデーモンを配置**（Omnitron が Pod 内のアプリを監視） | 小規模クラスター。Pod あたり 1〜2 個のサービス |
| **K8s がアプリを監視**（Omnitron はコントロールプレーンのみ） | 大規模クラスター。Titan アプリごとに 1 つの Deployment を配置し、制御・検査用の Omnitron デーモンは独立した StatefulSet として運用 |

このページでは、本番環境の標準であるパターン 2 について説明します。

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

### プローブの仕組み {#understand-the-probes}

この例では、3 つのプローブすべてに Netron HTTP の `GET /health` を使用しています。これはトランスポートがオンラインかどうかを確認します。トラフィックの処理にデータベースや Redis が必須である場合は、`customRoutes` を通じてアプリケーションの Readiness ハンドラーを公開し、`readinessProbe` がそのハンドラーを参照するようにしてください。ハンドラー側で必要な依存関係をチェックし、利用できない間は失敗を表す HTTP ステータスを返すようにします。

| プローブ | 確認すべき内容の判断基準 |
| --- | --- |
| Startup | 他のプローブが引き継ぐ前に、コールドスタートに十分な時間を確保すること |
| Liveness | プロセス自体がまだリクエストを処理できる状態にあるかを確認すること |
| Readiness | このレプリカが現在通常のトラフィックを受け入れられるかを確認すること |

終了猶予期間（termination grace period）は、`preStop` フックとアプリケーションのシャットダウンの両方を考慮したサイズに設定してください。処理中のリクエストがある状態で実際のロールアウトを計測して調整することをおすすめします。

## StatefulSet としての Omnitron デーモン {#omnitron-daemon-as-statefulset}

デーモンには永続状態（`~/.omnitron/`）と安定した識別子が必要です。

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
          ports:
            - { name: tcp,     containerPort: 9700 }   # fleet RPC
            - { name: http,    containerPort: 9801 }   # Netron HTTP RPC
            - { name: ws,      containerPort: 9802 }   # Netron WebSocket
            - { name: metrics, containerPort: 9803 }   # /metrics + /healthz
          env:
            # Point OMNITRON_HOME at the PVC rather than repurposing login HOME.
            - { name: OMNITRON_HOME, value: /var/lib/omnitron }
            - { name: NODE_ENV, value: production }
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
    - { name: tcp,     port: 9700, targetPort: tcp }
    - { name: http,    port: 9801, targetPort: http }
    - { name: ws,      port: 9802, targetPort: ws }
    - { name: metrics, port: 9803, targetPort: metrics }
```

デーモン自体は Console UI を配信**しません**。Console UI は独立した [`webapp` Deployment](#webapp-deployment)（デーモンの `9801`/`9802` へプロキシする nginx コンテナ）が担当します。運用者がデーモンの RPC に直接アクセスするには `kubectl port-forward svc/omnitron 9801` を実行し、Console を開く場合は代わりに `webapp` サービスへポートフォワードしてください。

## Ingress の設定 {#ingress}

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

ホストは 2 つ用意します。1 つは API（Titan アプリ）用、もう 1 つは Console webapp（デーモンでは**なく**、nginx で配信される [`webapp` Deployment](#webapp-deployment)）用です。

## シークレット管理 {#secrets}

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

本番環境での選択肢は次のとおりです。

- **Sealed Secrets**（Bitnami）：暗号化したシークレットを Git にコミットします。
- **External Secrets Operator**：AWS Secrets Manager / GCP Secret Manager / Vault から同期します。
- **Pod レベルのシークレットマネージャーマウント**（例：AWS Secrets Store CSI Driver）。

## HorizontalPodAutoscaler によるオートスケーリング {#horizontalpodautoscaler}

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

`titan-pm` 独自のオートスケーラーはプロセス内のワーカープール単位で動作し、HPA は Pod 単位で動作します。Pod 間のスケールには HPA、ワーカー間のスケールには `titan-pm` というように、両方を併用してください。

## PodDisruptionBudget による可用性維持 {#poddisruptionbudget}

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

計画的な中断（ノードのドレイン、クラスターのアップグレード）の間も、最低 2 つの Pod を稼働状態に維持します。

## NetworkPolicy による通信制限 {#networkpolicy}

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

Ingress は nginx Ingress コントローラーからの通信のみを許可し、Egress は同一 Namespace 内および DNS に制限します。

## ローリングアップデート {#rolling-updates}

```yaml
spec:
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge:       1
      maxUnavailable: 0
```

`maxUnavailable: 0` により、ロールアウト中もキャパシティを 100% に維持します。`maxSurge: 1` により新しい Pod を 1 つ追加し、Ready になるのを待ってから古い Pod を 1 つ終了します。

高スループットのアプリでは、`maxSurge: 25%` に設定するとロールアウトを高速化できます。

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

デーモンを使わないコンテナ化されたデプロイ前 Job には、スタンドアロンの `omnitron migrate up --config <file>` を使用してください（`omnitron infra migrate` は `--stack` と `--review` を指定して稼働中のデーモンスタックを対象にします）。Helm の pre-install / pre-upgrade フックとして組み込みます。

## Webapp のデプロイ {#webapp-deployment}

nginx コンテナの背後で静的アセットを配信します。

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

これは単一ホスト上で `omnitron webapp` が行う処理と同じ構成です。`nginx:alpine` コンテナが `/usr/share/nginx/html` からビルド済みの Console SPA を配信し、`/netron/`、`/ws`、`/api/health`、`/api/metrics` をデーモンへプロキシします。Kubernetes 上では、アップストリームの向き先を `host.docker.internal` ではなく `omnitron` Service（HTTP は `9801`、WS は `9802`）に設定してください。

## オブザーバビリティ {#observability}

- **ログ** → stdout → クラスターのログ集約基盤（Loki / Datadog / ELK）。
- **メトリクス** → アプリごとのゲージを集約している**デーモンの** Prometheus エンドポイント（ポート `9803`、`/metrics`）をスクレイプします。
  ```yaml
  # On the omnitron StatefulSet pod template:
  annotations:
    prometheus.io/scrape: 'true'
    prometheus.io/port:   '9803'
    prometheus.io/path:   '/metrics'
  ```
  アプリごとの HTTP トランスポートポート（例：`3001`）にも `/metrics` ルートがありますが、こちらは **JSON 形式のトランスポート統計を返し、Bearer トークンによる認証が必要**です。Prometheus の公開テキスト形式ではないため、スクレイプ設定のターゲットにしないでください。Prometheus をホスト外で実行する場合は、デーモンのメトリクスポートを `0.0.0.0` にバインドし、Bearer トークンを設定してください。
- **トレース** → DaemonSet としての OTel コレクター。アプリは（`titan-telemetry-relay` 経由で）そこへエクスポートします。
- **アラート** → `OmnitronAlerts` + PrometheusRules。

## 障害復旧（ディザスタリカバリ） {#disaster-recovery}

バックアップの優先順位は次のとおりです。

1. **Postgres** — マネージドスナップショット + WAL アーカイブ。
2. **Omnitron デーモン状態**（`omnitron-data` PVC） — 定期的にスナップショットを取得してください。デーモンの状態維持は稼働時間バーの履歴を保持するために重要です。
3. **シークレット** — シークレットマネージャー自体を通じてバックアップします。

**致命的な**損失となるのは Postgres のデータだけです。それ以外はすべて再構築できます。

## コスト削減のヒント {#cost-savings-tips}

- ワーカープールには **Spot / Preemptible インスタンス**を使用し、デーモンにはオンデマンドを使用します。
- **メモリは requests と limits を同値にし（limits を超えないこと）、CPU は limits を requests より大きく設定します**：ビンパッキング時に CPU のバーストを許容しつつ、予期せぬ OOM-kill を防ぎます（Kubernetes は `requests.memory` が `limits.memory` を超える Pod を拒否します）。
- アプリごとではなく、**クラスターごとに 1 つのデーモン**を配置します。
- 読み取り負荷の高いアプリでは、Redis へのホップを避けるため **`titan-cache` を L1 のみ**で使用します。

## 関連ドキュメント {#see-also}

- [デプロイ概要](./index.md)
- [PaaS](./paas.md) — 小規模な構成向け
- [クラスター + フリート](./../omnitron/cluster.md) — マルチクラスター構成パターン
- [オブザーバビリティ](./../omnitron/observability.md)
