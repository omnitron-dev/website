---
sidebar_position: 8
id: "ja/frontend/prism/maps"
slug: "/ja/docs/frontend/prism/maps"
title: "マップ"
description: "セルフホストの MapLibre マップ、マーカー、ポイントピッカー、およびカバレッジレイヤー。"
locale: "ja"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# マップ {#maps}

Prism は、`react-map-gl/maplibre` をベースに構築された再利用可能なマップコンポーネントを提供します。これらのコンポーネントは Prism テーマを引き継ぎ、独自のタイルを使用するプラットフォーム向けに設計されています — Prism がパブリックプロバイダーへ自動的にリクエストを送信することはありません。スタイル、フォント、およびタイルソースが参照するすべての URL については、ホスト側が管理する責任を負います。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## タイルソースはホスト側で用意します {#the-tile-source-is-yours}

`<Map>` はホスト型のタイルプロバイダーにフォールバックすることはありません。スタイルは、次の 3 つのソースのいずれかから優先順位に従って指定する必要があります。

1. `styleUrl` には、スタイル JSON の URL またはインラインの `StyleSpecification` を指定できます。
2. `styles={{ light, dark }}` により、両方の Prism テーマに対する完全なスタイルを指定できます。
3. ホストは起動時に `window.__MAP_STYLE_URL__` を注入できます。

スタイルが指定されていない場合は、ローカライズ可能なアラートが表示されます。読み込み中はプログレスインジケーターで進捗が示され、ソースエラーが発生した場合は警告が表示されます。

`@omnitron-dev/prism/components/map` をインポートしても、インポート時点では `maplibre-gl` や `pmtiles` は読み込まれません。設定済みの `<Map>` をマウントすると、`maplibre-gl` と `pmtiles` が一度だけ動的に読み込まれ、スタイルを読み取る前に `pmtiles://` が登録されます。スタイル内のベクターソースまたはラスターソースから、独自に HTTP で配信している PMTiles アーカイブを参照してください。カスタムの `mapLib` プロパティを指定する場合は、マウントする前に必要なプロトコルをそのエンジンへ登録しておいてください。

## `<Map>` {#map}

| プロパティ | 型 | デフォルト | 効果 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | ホスト設定、未設定時はアラート | ベクタータイルスタイル |
| `viewport` | `Partial<MapViewport>` | — | 制御されたカメラ状態。`onViewportChange` と組み合わせて使用します |
| `initialViewport` | `Partial<MapViewport>` | 世界全体、ズーム 1 | 非制御時の初期値 |
| `onViewportChange` | `(next: MapViewport) => void` | — | ドラッグ、ズーム、回転のたびに呼び出されます |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | キャンバス上のクリック |
| `showNavigation` | `boolean` | `true` | ズーム + コンパスコントロール |
| `showScale` | `boolean` | `true` | スケールコントロール |
| `showAttribution` | `boolean` | `true` | 帰属表示（Attribution）コントロール |
| `style` | `CSSProperties` | 高さ 400 px | **ここで `height` を指定します** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | テーマごとのスタイル |
| `messages` | `Partial<MapMessages>` | 英語 | ローカライズされたラベルおよびステータステキスト |

特に指定しない限りコンテナの高さは 400 px になり、高さは専用のプロパティではなく `style` に指定します。

## `<MapMarker>` {#mapmarker}

座標上に表示されるピンです。デフォルトでテーマが適用され、全体を独自の要素に置き換えることができます。

| プロパティ | 型 | 効果 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 位置 |
| `color` | `string` | 塗りつぶし色。デフォルトはテーマのプライマリカラー |
| `children` | `ReactNode` | デフォルトピンの代わりに使用するカスタム DOM |
| `popup` | `ReactNode` | クリック時に開くポップアップ本体 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | デフォルトは `bottom`。ピンの先端が座標上に配置されます |
| `interactive` | `boolean` | デフォルトは `true`。装飾用ラベルには `false` を指定します。MapLibre マーカーホストに `pointer-events: none` と `inert` を適用してクリックを透過させ、サブツリーをタブ順序とアクセシビリティツリーから除外し、開いているポップアップを閉じて `onClick` を無効化します |
| `onClick` | `() => void` | クリック時のハンドラー |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ja" />

## `<MapPointPicker>` {#mappointpicker}

マップのクリック、マーカードラッグ、またはキーボードから操作可能な「Select map centre（マップ中心を選択）」アクションによって座標を制御選択します。`labels` でピッカーのすべてのラベルをローカライズできます。`selectionZoom`（デフォルトは 10）は、地点選択後のフォーカスを制御します。`readOnly`、`showDetails`、`onClear`、および型付けされた `mapProps` により、アプリケーション固有のコピーを作成せずにピッカーをカスタマイズできます。経度は日付変更線（180度線）で折り返され、緯度は [-90, 90] の範囲で検証されます。メルカトル図法のカメラ制限によって保存される地理座標が変更されることはありません。

```tsx
const [point, setPoint] = useState<MapPointPickerValue | null>(null);

<MapPointPicker
  value={point}
  onChange={setPoint}
  height={480}
  geocodeResult={address}        // your RPC result, rendered in the side panel
  geocodeLoading={isGeocoding}
  placeholder="Click the map to choose a location"
/>
```

**リバースジオコーディングはホストアプリの役割です。** ピッカーは `geocodeResult` と `geocodeLoading` を受け取ってレンダリングするだけであり、どのバックエンドに問い合わせるべきかは関知しません。これは意図的な設計であり、そうしなければコンポーネントが特定のアプリの RPC クライアントに依存してしまうためです。

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` は、各地点を単一の MapLibre サークルレイヤーに描画します。名称用のシンボルレイヤーを追加するには `showLabels` を有効にします。どちらのレイヤーも同じ GeoJSON ソースを使用します。

```tsx
<MapCoverageLayer
  id="drops"
  points={drops.map((d) => ({
    id: d.id,
    longitude: d.lng,
    latitude: d.lat,
    status: d.status,     // bucket → colour
    label: d.title,       // shown at zoom 11+ when showLabels is enabled
  }))}
  colorByStatus={{ active: 'green', expired: 'grey' }}
  showLabels
/>
```

デフォルトのパレットは `active`、`pending`、`expired`、`disabled`、`retired` に対応しています。色を追加または上書きするには `colorByStatus` を使用してください。`radius` のデフォルトは、すべてのズームレベルで 6 ピクセルです。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ja" />

## `<MapPlaceSearch>` {#mapplacesearch}

ホストは通常 Netron 呼び出しとなるプロバイダー関数を提供します。このコンポーネントは認証情報、プロバイダーの資格情報、およびパブリックサービスについて一切関知しません。デフォルトの `mode="submit"` では、明示的な送信後にのみリクエストが実行されます。プロバイダーが許可する場合は、`mode="autocomplete"` を指定してデバウンス付き検索を有効にできます。新しい入力が行われると前のリクエストは中断され、古いレスポンスが現在の結果を上書きすることはありません。プロバイダーのランキングは保持され、無効な座標は拒否されます。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

すべての検索結果には `id`、`label`、および `point: { lng, lat }` が含まれます。ジェネリックな結果型により、プロバイダーのメタデータが保持されます。`labels`、`minLength`、`limit`、`debounceMs`、および `disabled` でコントロールを設定します。プロバイダーやコンテキストの変更をまたいで保留中の検索をスコープ化するには `searchKey` を渡してください（`searchKey` を変更すると、下書きテキストを保持したまま実行中のリクエストがキャンセルされ候補がクリアされます。一方で `search` 関数の参照が新しくなっただけでは、デバウンスのキャンセルや再開は行われません）。制御された下書きテキストには `inputValue` と `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）を使用し、明示的なクリア操作（クリアボタンの押下、またはリストが閉じた状態での Escape キー押下 — 下書きの編集、リストを閉じる操作、または `searchKey` の変更時には発火しません）を監視するには `onClearSelection(place)` を使用します。オートコンプリートは IME 変換中は一時停止し、フォーカスが外れる（blur）と停止して保留中の候補をクリアするため、同じプロバイダーとクエリテキストに戻った場合でも古いレスポンスが再表示されることはありません。失敗、空の結果、および読み込み中は明確に区別されます。ホストは、トランスポートがサポートしている場合に中断（abort）シグナルを伝播する必要があります。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ja" />

## カスタム MapLibre レイヤーと座標ヘルパー {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` は、`<Map>` 内でカスタム GeoJSON/ベクターオーバーレイを構築するための `useMap`、`MapSource`、`MapLayer`、`MapPopup`、および座標検証ヘルパー `isMapPoint(value)` と `normalizeMapPoint(point)` も再エクスポートしています。

## 関連項目 {#related}

- [コンポーネントカタログ](./components.md) — その他のウィジェットセット。
- [テーマ](./theme.md) — これらのコンポーネントが参照するパレット。
