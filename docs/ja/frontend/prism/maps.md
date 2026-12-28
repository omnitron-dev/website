---
sidebar_position: 8
id: "ja/frontend/prism/maps"
slug: "/ja/docs/frontend/prism/maps"
title: "マップ"
description: "セルフホストの MapLibre マップ、マーカー、ポイントピッカー、およびカバレッジレイヤーです。"
locale: "ja"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# マップ {#maps}

Prism は、`react-map-gl/maplibre` をベースに構築された再利用可能なマップコンポーネントを提供します。これらのコンポーネントは Prism のテーマを引き継ぎ、独自のタイルを持つプラットフォーム向けに設計されています。Prism がパブリックプロバイダーへ自動的にリクエストを行うことはありません。スタイル、フォント、タイルソースで参照されるすべての URL は、ホスト側の責任で管理します。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## タイルソースの管理 {#the-tile-source-is-yours}

`<Map>` はホスト型のタイルプロバイダーにフォールバックすることはありません。スタイルは、次の 3 つのソースのいずれかから優先順位に従って指定する必要があります。

1. `styleUrl` はスタイル JSON の URL またはインラインの `StyleSpecification` を受け取ります。
2. `styles={{ light, dark }}` は両方の Prism テーマ向けの完全なスタイルを提供します。
3. ホストは起動時に `window.__MAP_STYLE_URL__` を注入できます。

スタイルが見つからない場合は、ローカライズ可能なアラートが表示されます。進行状況インジケーターが読み込みを追跡し、ソースエラーは警告として報告されます。

マップのエントリは、マップを作成する前に `pmtiles://` を登録します。スタイル内のベクターソースまたはラスターソースから、独自に HTTP で配信している PMTiles アーカイブを参照してください。

## `<Map>` {#map}

| プロパティ | 型 | デフォルト | 動作 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | ホスト設定、未設定時はアラート | ベクタータイルスタイル |
| `viewport` | `Partial<MapViewport>` | — | 制御されたカメラ（`onViewportChange` と組み合わせて使用） |
| `initialViewport` | `Partial<MapViewport>` | 世界全体、ズーム 1 | 非制御時のデフォルト |
| `onViewportChange` | `(next: MapViewport) => void` | — | ドラッグ、ズーム、回転のたびに呼び出されます |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | キャンバス上のクリック |
| `showNavigation` | `boolean` | `true` | ズームとコンパスのコントロール |
| `showScale` | `boolean` | `true` | スケールコントロール |
| `showAttribution` | `boolean` | `true` | 帰属表示（Attribution）コントロール |
| `style` | `CSSProperties` | 高さ 400 px | **ここに `height` を渡します** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | テーマ固有のスタイル |
| `messages` | `Partial<MapMessages>` | 英語 | ローカライズされたラベルとステータステキスト |

特に指定しない限りコンテナの高さは 400 px になり、高さは専用のプロップではなく `style` に指定します。

## `<MapMarker>` {#mapmarker}

指定した座標に表示されるピンです。デフォルトでテーマが適用され、全体をカスタム要素に置き換えることもできます。

| プロパティ | 型 | 動作 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 位置 |
| `color` | `string` | 塗りつぶし色（デフォルトはテーマのプライマリカラー） |
| `children` | `ReactNode` | デフォルトのピンの代わりに表示するカスタム DOM |
| `popup` | `ReactNode` | クリック時に開くポップアップ本体 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | デフォルトは `bottom`（ピンの先端が座標に一致します） |
| `onClick` | `() => void` | クリック時のハンドラー |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ja" />

## `<MapPointPicker>` {#mappointpicker}

マップのクリック、マーカーのドラッグ、またはキーボードで操作可能な「Select map centre」アクションによって座標を制御選択するコンポーネントです。`labels` でピッカーのすべてのラベルをローカライズできます。`selectionZoom`（デフォルトは 10）はポイント選択後のフォーカスを制御します。`readOnly`、`showDetails`、`onClear`、および型付きの `mapProps` により、アプリケーション固有のコピーを作ることなくピッカーを調整できます。経度は日付変更線で折り返され、緯度は [-90,90] の範囲で検証されます。メルカトルカメラの制限によって保存される地理座標が変更されることはありません。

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

**リバースジオコーディングはホストアプリの役割です。** ピッカーは `geocodeResult` と `geocodeLoading` を受け取って描画するだけで、どのバックエンドに問い合わせるかは関知しません。これは意図的な設計であり、そうでなければコンポーネントが特定のアプリの RPC クライアントへの依存を抱えてしまうためです。

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` は、ポイントを単一の MapLibre サークルレイヤーに描画します。`showLabels` を有効にすると、名前表示用のシンボルレイヤーが追加されます。どちらのレイヤーも同じ GeoJSON ソースを使用します。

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

デフォルトのパレットは `active`、`pending`、`expired`、`disabled`、`retired` に対応しています。色を追加または上書きするには `colorByStatus` を使用します。`radius` のデフォルトはすべてのズームレベルで 6 ピクセルです。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ja" />

## `<MapPlaceSearch>` {#mapplacesearch}

ホストはプロバイダー関数（通常は Netron 呼び出し）を提供します。コンポーネントは認証、プロバイダーの資格情報、パブリックサービスについて一切関知しません。デフォルトの `mode="submit"` では明示的な送信後にのみリクエストが実行され、`mode="autocomplete"` ではプロバイダーが許可する場合にデバウンス検索を有効にできます。新しい入力があると前のリクエストは中断され、古いレスポンスが現在の結果を上書きすることはありません。プロバイダーのランキングは保持され、無効な座標は拒否されます。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

すべての結果には `id`、`label`、および `point: { lng, lat }` が含まれます。ジェネリックな結果型によりプロバイダーのメタデータが保持されます。`labels`、`minLength`、`limit`、`debounceMs`、`disabled` でコントロールを設定します。失敗、空の結果、読み込み中は明確に区別されます。サポートされている場合、ホストは中断（abort）をトランスポートに伝播させる必要があります。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ja" />

## カスタム MapLibre レイヤーと座標ヘルパー {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` は、`<Map>` 内にカスタムの GeoJSON / ベクターオーバーレイを構築するための `useMap`、`MapSource`、`MapLayer`、`MapPopup`、および座標検証ヘルパー `isMapPoint(value)` と `normalizeMapPoint(point)` も再エクスポートしています。

## 関連項目 {#related}

- [コンポーネントカタログ](./components.md) — その他のウィジェットセット。
- [テーマ](./theme.md) — これらのコンポーネントが参照するパレット。
