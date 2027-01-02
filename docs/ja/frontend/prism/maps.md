---
sidebar_position: 8
id: "ja/frontend/prism/maps"
slug: "/ja/docs/frontend/prism/maps"
title: "マップ"
description: "セルフホスト型 MapLibre マップ、マーカー、ポイントピッカー、およびカバレッジレイヤー。"
locale: "ja"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# マップ {#maps}

Prism は、`react-map-gl/maplibre` 上に構築された再利用可能なマップコンポーネントを提供します。これらのコンポーネントは Prism テーマを継承し、独自のタイルを持つプラットフォーム向けに設計されているため、Prism がパブリックプロバイダーへ自動的にリクエストを送信することはありません。スタイル、フォント、およびタイルソースによって参照されるすべての URL は、ホスト側で管理する責任があります。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## タイルソースはホスト側で管理します {#the-tile-source-is-yours}

`<Map>` はホスト型のタイルプロバイダーにフォールバックすることはありません。スタイルは以下の 3 つのソースのいずれかから、次の優先順位で指定する必要があります。

1. `styleUrl` はスタイル JSON の URL またはインラインの `StyleSpecification` を受け取ります。
2. `styles={{ light, dark }}` は両方の Prism テーマに対する完全なスタイルを提供します。
3. ホストは起動時に `window.__MAP_STYLE_URL__` を注入できます。

スタイルが見つからない場合は、ローカライズ可能なアラートが表示されます。進行状況インジケーターが読み込み状態を追跡し、ソースエラーが発生した場合は警告が報告されます。

`@omnitron-dev/prism/components/map` をインポートしても、インポート時に `maplibre-gl` や `pmtiles` は読み込まれません。設定済みの `<Map>` をマウントすると、`maplibre-gl` と `pmtiles` が一度だけ動的に読み込まれ、スタイルを読み取る前に `pmtiles://` が登録されます。スタイル内のベクターソースまたはラスターソースから、独自に HTTP 配信している PMTiles アーカイブを参照してください。カスタムの `mapLib` prop を指定する場合は、マウント前に必要なプロトコルをそのエンジンに登録してください。

## `<Map>` {#map}

| Prop | 型 | デフォルト | 動作 |
| ---- | ---- | ---------- | ---- |
| `styleUrl` | `string \| StyleSpecification` | ホスト設定、未設定時はアラート | ベクタータイルスタイル |
| `viewport` | `Partial<MapViewport>` | — | 制御されたカメラ。`onViewportChange` と組み合わせて使用 |
| `initialViewport` | `Partial<MapViewport>` | 世界全体、ズーム 1 | 非制御時のデフォルト値 |
| `onViewportChange` | `(next: MapViewport) => void` | — | ドラッグ、ズーム、回転のたびに呼び出される |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | キャンバス上のクリック |
| `showNavigation` | `boolean` | `true` | ズーム + コンパスコントロール |
| `showScale` | `boolean` | `true` | スケールコントロール |
| `showAttribution` | `boolean` | `true` | 帰属表示（Attribution）コントロール |
| `style` | `CSSProperties` | 高さ 400 px | **`height` はここに指定します** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | テーマ固有のスタイル |
| `messages` | `Partial<MapMessages>` | 英語 | ローカライズされたラベルおよびステータステキスト |

特に指定しない限り、コンテナの高さは 400 px になります。高さは専用の prop ではなく `style` に指定してください。

## `<MapMarker>` {#mapmarker}

指定した座標に配置されるピンです。デフォルトでテーマが適用され、全体を別の要素に置き換えることもできます。

| Prop | 型 | 動作 |
| ---- | ---- | ---- |
| `longitude` / `latitude` | `number` | 位置 |
| `color` | `string` | 塗りつぶし色。デフォルトはテーマのプライマリカラー |
| `children` | `ReactNode` | デフォルトのピンの代わりに使用するカスタム DOM |
| `popup` | `ReactNode` | クリック時に開くポップアップ本体 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | デフォルトは `bottom`（ピンの先端が座標上に配置されます） |
| `interactive` | `boolean` | デフォルトは `true`。装飾用のラベルにする場合は `false` を設定します。MapLibre マーカーホストに `pointer-events: none` と `inert` を適用してクリックを透過させ、サブツリーをタブ移動順およびアクセシビリティツリーから除外し、開いているポップアップを閉じて `onClick` を無効にします |
| `onClick` | `() => void` | クリック時のハンドラー |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ja" />

## `<MapPointPicker>` {#mappointpicker}

マップのクリック、マーカードラッグ、またはキーボードで操作可能な「Select map centre」アクションによる制御された座標選択コンポーネントです。`labels` ですべてのピッカーラベルをローカライズできます。`selectionZoom`（デフォルトは 10）はポイント選択後のフォーカスを制御します。`readOnly`、`showDetails`、`onClear`、および型付き `mapProps` を使用することで、アプリケーション固有のコピーを作成せずにピッカーを適応させることができます。経度は日付変更線で折り返され、緯度は [-90,90] の範囲で検証されます。メルカトルカメラの制限によって、保存された地理座標が変更されることはありません。`globe` および `vertical-perspective` 投影法では、可視地球儀の外側（空の部分）でのクリックやマーカードラッグは拒否されます。無効なドラッグでは掴んだ位置のオフセットが保持されたまま前の `value` に戻ります（利用可能な場合は `map.isPointOnSurface` を使用し、それ以外の場合は CSS ピクセル再投影チェックを使用します）。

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

**リバースジオコーディングはホストアプリケーションの役割です。** ピッカーは `geocodeResult` と `geocodeLoading` を受け取ってレンダリングするだけであり、どのバックエンドに問い合わせるべきかは関知しません。これは意図的な設計であり、そうしなければコンポーネントが特定のアプリの RPC クライアントへの依存関係を持つことになってしまいます。

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` は、ポイントを単一の MapLibre サークルレイヤーに描画します。`showLabels` を有効にすると、名前用のシンボルレイヤーが追加されます。両方のレイヤーは同じ GeoJSON ソースを使用します。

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

デフォルトのパレットは `active`、`pending`、`expired`、`disabled`、`retired` をカバーしています。色を追加または上書きするには `colorByStatus` を使用してください。`radius` はすべてのズームレベルでデフォルト 6 ピクセルです。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ja" />

## `<MapPlaceSearch>` {#mapplacesearch}

ホスト側でプロバイダー関数（通常は Netron 呼び出し）を提供します。このコンポーネントは認証、プロバイダーの認証情報、またはパブリックサービスについて一切関知しません。デフォルトの `mode="submit"` では明示的な送信後にのみリクエストを実行し、`mode="autocomplete"` ではプロバイダーが許可する場合にデバウンス検索を有効にします。新しい入力があると前のリクエストは中断され、古いレスポンスが現在の結果を上書きすることはありません。プロバイダーのランキングは保持され、無効な座標は拒否されます。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

すべての結果には `id`、`label`、および `point: { lng, lat }` が含まれます。ジェネリックな結果型により、プロバイダーのメタデータも保持されます。`labels`、`minLength`、`limit`、`debounceMs`、`disabled` でコントロールを設定します。プロバイダーやコンテキストの変更をまたいで保留中の検索をスコープするには `searchKey` を渡します（`searchKey` を変更すると進行中のリクエストがキャンセルされ、下書きテキストを保持したまま候補がクリアされます。新しい `search` 関数参照だけではデバウンスのキャンセルや再開は行われません）。制御された下書きテキストには `inputValue` と `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）を使用し、明示的なクリアを監視するには `onClearSelection(place)` を使用します（クリアボタンまたはリストが閉じた状態での Escape キーでのみ発火し、下書きの編集、リストを閉じる操作、または `searchKey` の変更では発火しません）。オートコンプリートは IME 変換中は一時停止し、フォーカスが外れる（blur）と停止して保留中の候補をクリアするため、同じプロバイダーとクエリテキストに戻った場合でも古いレスポンスが再表示されることはありません。失敗、空の結果、読み込み中の各状態は明確に区別されます。ホストは、トランスポートがサポートしている場合、中断（abort）シグナルを伝播する必要があります。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ja" />

## マップラベル配置（`placeMapLabels` および `placeMapLabelsOnMap`） {#map-label-placement}

優先度順に並べられたマップラベルを、互いに重なったり MapLibre コントロールと重なったりしないように CSS ピクセル単位で配置するには、`@omnitron-dev/prism/components/map`（または `@omnitron-dev/prism/components`）から `placeMapLabels` と `placeMapLabelsOnMap`（および `MapLabelCandidate`、`MapLabelLayout`、`MapLabelOptions`、`MapLabelPlacement`、`MapLabelRect`）をインポートします。

```typescript
import {
  placeMapLabels,
  type MapLabelCandidate,
  type MapLabelRect,
} from '@omnitron-dev/prism/components/map';

const viewport: MapLabelRect = { left: 8, top: 8, right: 632, bottom: 472 };
const candidates: MapLabelCandidate[] = [
  {
    id: 'hub',
    placements: [
      { anchor: 'top', bounds: { left: 132, top: 96, right: 228, bottom: 120 } },
      { anchor: 'bottom', bounds: { left: 132, top: 128, right: 228, bottom: 152 } },
    ],
  },
];

const layout = placeMapLabels(candidates, viewport);
// layout.getPlacement('hub') and layout.hitTest(x, y) share exact placed rects.
// Use placeMapLabelsOnMap(candidates, map, { edgePadding, controlPadding, exclusions })
// to automatically exclude `.maplibregl-ctrl` and `[data-prism-map-control]` controls
// (ignoring candidates with `opacity <= 0`).
```

## カスタム MapLibre レイヤーと座標ヘルパー {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` では、`<Map>` 内にカスタム GeoJSON/ベクターオーバーレイを構築するための `useMap`、`MapSource`、`MapLayer`、`MapPopup`、さらに座標検証ヘルパーである `isMapPoint(value)` と `normalizeMapPoint(lng, lat)` も再エクスポートしています。

## 関連項目 {#related}

- [コンポーネントカタログ](./components.md) — その他のウィジェットセット。
- [テーマ](./theme.md) — これらのコンポーネントが参照するパレット。
