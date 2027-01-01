---
sidebar_position: 8
id: "ja/frontend/prism/maps"
slug: "/ja/docs/frontend/prism/maps"
title: "マップ"
description: "セルフホスト型 MapLibre マップ、マーカー、ポイントピッカー、およびカバレッジレイヤー。"
locale: "ja"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# マップ {#maps}

Prism は `react-map-gl/maplibre` 上に構築された再利用可能なマップコンポーネントを提供します。これらは Prism テーマを継承し、独自のタイルを持つプラットフォーム向けに設計されており、Prism がパブリックプロバイダーへ自動的にリクエストを送信することはありません。スタイル、フォント、タイルソースで参照されるすべての URL については、ホスト側が管理する責任を負います。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## タイルソースはホスト側で管理します {#the-tile-source-is-yours}

`<Map>` はホストされたタイルプロバイダーにフォールバックしません。スタイルは、次の 3 つのソースのいずれかから優先順位に従って指定する必要があります。

1. `styleUrl` はスタイル JSON の URL またはインラインの `StyleSpecification` を受け取ります。
2. `styles={{ light, dark }}` は両方の Prism テーマに対する完全なスタイルを提供します。
3. ホストは起動時に `window.__MAP_STYLE_URL__` を注入できます。

スタイルが見つからない場合はローカライズ可能なアラートが表示されます。進行状況インジケーターが読み込み状態を追跡し、ソースエラーが発生した場合は警告が報告されます。

`@omnitron-dev/prism/components/map` をインポートしても、インポート時に `maplibre-gl` や `pmtiles` は読み込まれません。設定済みの `<Map>` をマウントすると、`maplibre-gl` と `pmtiles` が 1 度だけ動的に読み込まれ、スタイルを読み取る前に `pmtiles://` が登録されます。スタイル内のベクターソースまたはラスターソースから、独自に HTTP で配信している PMTiles アーカイブを参照してください。カスタムの `mapLib` プロパティを指定する場合は、マウント前に必要なプロトコルをそのエンジンに登録してください。

## `<Map>` {#map}

| プロパティ | 型 | デフォルト | 動作 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | ホスト設定、未設定時はアラート | ベクタータイルスタイル |
| `viewport` | `Partial<MapViewport>` | — | 制御されたカメラ。`onViewportChange` と組み合わせて使用します |
| `initialViewport` | `Partial<MapViewport>` | 世界全体、ズーム 1 | 非制御時のデフォルト値 |
| `onViewportChange` | `(next: MapViewport) => void` | — | ドラッグ、ズーム、回転のたびに呼び出されます |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | キャンバス上のクリック |
| `showNavigation` | `boolean` | `true` | ズームとコンパスコントロール |
| `showScale` | `boolean` | `true` | スケールコントロール |
| `showAttribution` | `boolean` | `true` | 帰属表示（Attribution）コントロール |
| `style` | `CSSProperties` | 高さ 400 px | **ここに `height` を渡します** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | テーマごとのスタイル |
| `messages` | `Partial<MapMessages>` | 英語 | ローカライズされたラベルおよびステータステキスト |

特に指定しない限りコンテナの高さは 400 px になり、高さは専用のプロパティではなく `style` 内に指定します。

## `<MapMarker>` {#mapmarker}

指定された座標に配置するピンです。デフォルトでテーマが適用され、全体を置き換えることができます。

| プロパティ | 型 | 動作 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 位置 |
| `color` | `string` | 塗りつぶし色。デフォルトはテーマのプライマリカラー |
| `children` | `ReactNode` | デフォルトのピンの代わりに表示するカスタム DOM |
| `popup` | `ReactNode` | クリック時に開くポップアップ本体 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | デフォルトは `bottom`（ピンの先端が座標に一致します） |
| `interactive` | `boolean` | デフォルトは `true`。装飾用ラベルの場合は `false` に設定します。MapLibre マーカーホストに `pointer-events: none` と `inert` を適用してクリックを透過させ、サブツリーをタブ順とアクセシビリティツリーから除外し、開いているポップアップを閉じて `onClick` を無効化します |
| `onClick` | `() => void` | クリックスルーハンドラー |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ja" />

## `<MapPointPicker>` {#mappointpicker}

マップのクリック、マーカーのドラッグ、またはキーボードで操作可能な「Select map centre」アクションによって制御された座標選択を行います。`labels` により、ピッカー内のすべてのラベルをローカライズできます。`selectionZoom`（デフォルトは 10）はポイント選択後のフォーカスを制御します。`readOnly`、`showDetails`、`onClear`、および型付けされた `mapProps` により、アプリケーション固有のコピーを作成せずにピッカーをカスタマイズできます。経度は日付変更線で折り返され、緯度は [-90,90] の範囲で検証されます。メルカトル図法のカメラ制限によって保存される地理座標が変更されることはありません。`globe` および `vertical-perspective` 投影法では、表示されている地球儀の外側（空の部分）でのクリックやマーカードラッグは拒否されます。無効なドラッグではドラッグ開始時のオフセットを保持したまま、前の `value` に戻ります（利用可能な場合は `map.isPointOnSurface`、それ以外の場合は CSS ピクセル再投影チェックを使用します）。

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

**逆ジオコーディングはホストアプリの役割です。** ピッカーは `geocodeResult` と `geocodeLoading` を受け取って描画するだけで、どのバックエンドに問い合わせるかは関知しません。これは意図的な設計であり、そうしなければコンポーネントが特定のアプリの RPC クライアントへの依存を抱えることになるためです。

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

デフォルトのパレットは `active`、`pending`、`expired`、`disabled`、`retired` をカバーしています。色を追加または上書きするには `colorByStatus` を使用します。`radius` のデフォルトはすべてのズームレベルで 6 ピクセルです。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ja" />

## `<MapPlaceSearch>` {#mapplacesearch}

ホストはプロバイダー関数（通常は Netron 呼び出し）を提供します。このコンポーネントは認証、プロバイダーの認証情報、パブリックサービスについて一切関知しません。デフォルトの `mode="submit"` では明示的な送信後にのみリクエストを実行し、`mode="autocomplete"` ではプロバイダーが許可する場合にデバウンス検索を有効にします。新しい入力があると前のリクエストは中断され、古いレスポンスが現在の結果を置き換えることはできません。プロバイダーのランキングは保持され、無効な座標は拒否されます。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

すべての結果には `id`、`label`、`point: { lng, lat }` が含まれます。ジェネリックな結果型によりプロバイダーのメタデータが保持されます。コントロールの設定には `labels`、`minLength`、`limit`、`debounceMs`、`disabled` を使用します。プロバイダーやコンテキストの変更をまたいで保留中の検索をスコープするには `searchKey` を渡します（`searchKey` を変更すると、ドラフトテキストを保持したまま実行中のリクエストがキャンセルされ、候補がクリアされます。新しい `search` 関数参照だけではデバウンスのキャンセルや再開は行われません）。制御されたドラフトには `inputValue` と `onInputChange(value, reason)`（`'input' | 'clear' | 'selectOption'`）を使用し、明示的なクリア（クリアボタン、またはリストが閉じた状態での Escape キー — ドラフト編集、リストを閉じる操作、`searchKey` の変更では発火しません）を監視するには `onClearSelection(place)` を使用します。オートコンプリートは IME 変換中には一時停止し、フォーカスが外れると停止して保留中の候補をクリアするため、同じプロバイダーとクエリテキストに戻っても古いレスポンスが再表示されることはありません。失敗、空の結果、読み込み中の状態は明確に区別されます。サポートされている場合、ホストは中断（abort）をトランスポート層に伝播させる必要があります。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ja" />

## マップラベルの配置（`placeMapLabels` と `placeMapLabelsOnMap`） {#map-label-placement}

優先度順のマップラベルを、互いに重ならず、また MapLibre コントロールとも重ならないように CSS ピクセル単位で配置するには、`@omnitron-dev/prism/components/map`（または `@omnitron-dev/prism/components`）から `placeMapLabels` および `placeMapLabelsOnMap`（さらに `MapLabelCandidate`、`MapLabelLayout`、`MapLabelOptions`、`MapLabelPlacement`、`MapLabelRect`）をインポートします。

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
// Use placeMapLabelsOnMap(map, candidates, { edgePadding, controlPadding, exclusions })
// to automatically exclude `.maplibregl-ctrl` and `[data-prism-map-control]` controls
// (ignoring candidates with `opacity <= 0`).
```

## カスタム MapLibre レイヤーと座標ヘルパー {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` は、`<Map>` 内でカスタムの GeoJSON/ベクターオーバーレイを構築するための `useMap`、`MapSource`、`MapLayer`、`MapPopup`、および座標検証ヘルパーの `isMapPoint(value)` と `normalizeMapPoint(point)` も再エクスポートしています。

## 関連 {#related}

- [コンポーネントカタログ](./components.md) — その他のウィジェット一覧です。
- [テーマ](./theme.md) — これらのコンポーネントが参照するパレットです。
