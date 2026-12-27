---
sidebar_position: 8
id: "ja/frontend/prism/maps"
slug: "/ja/docs/frontend/prism/maps"
title: "マップ"
description: "セルフホスト型 MapLibre マップ、マーカー、ポイントピッカー、およびカバレッジレイヤー。"
locale: "ja"
canonicalId: "frontend/prism/maps"
canonicalSha256: "d0820911bd847a58"
---

# マップ {#maps}

Prism は `react-map-gl/maplibre` 上に構築された再利用可能なマップコンポーネントを提供します。これらは Prism テーマを引き継ぎ、独自のタイルを持つプラットフォーム向けに設計されています。Prism はパブリックプロバイダーへ自動的にリクエストを送信しません。スタイル、フォント、およびタイルソースによって参照されるすべての URL は、ホスト側が管理する責任を負います。

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## タイルソースはホスト側で用意します {#the-tile-source-is-yours}

`<Map>` はホスト型のタイルプロバイダーにフォールバックしません。スタイルは、次の 3 つのソースのいずれかから優先順位に従って指定する必要があります。

1. `styleUrl` にはスタイル JSON の URL またはインラインの `StyleSpecification` を指定できます。
2. `styles={{ light, dark }}` は、両方の Prism テーマに対して完全なスタイルを提供します。
3. ホストは起動時に `window.__MAP_STYLE_URL__` を注入できます。

スタイルが見つからない場合は、ローカライズ可能なアラートが表示されます。進行状況インジケーターが読み込みを追跡し、ソースエラーが発生した場合は警告で通知されます。

マップのエントリは、マップを作成する前に `pmtiles://` を登録します。スタイル内のベクターソースまたはラスターソースから、独自に HTTP 配信している PMTiles アーカイブを参照してください。

## `<Map>` {#map}

| プロパティ | 型 | デフォルト | 効果 |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | ホスト設定、未設定時はアラート | ベクタータイルスタイル |
| `viewport` | `Partial<MapViewport>` | — | 制御されたカメラ。`onViewportChange` と組み合わせて使用します |
| `initialViewport` | `Partial<MapViewport>` | 世界全体、ズーム 1 | 非制御時のデフォルト値 |
| `onViewportChange` | `(next: MapViewport) => void` | — | ドラッグ、ズーム、回転のたびに呼び出されます |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | キャンバス上のクリック |
| `showNavigation` | `boolean` | `true` | ズームとコンパスコントロール |
| `showScale` | `boolean` | `true` | スケールコントロール |
| `showAttribution` | `boolean` | `true` | 帰属表示（アトリビューション）コントロール |
| `style` | `CSSProperties` | 高さ 400 px | **ここに `height` を渡します** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | テーマ固有のスタイル |
| `messages` | `Partial<MapMessages>` | 英語 | ローカライズされたラベルおよびステータステキスト |

特に指定しない限りコンテナの高さは 400 px になり、高さは専用のプロパティではなく `style` に指定します。

## `<MapMarker>` {#mapmarker}

指定した座標に表示されるピンです。デフォルトでテーマが適用され、全体を置き換えることもできます。

| プロパティ | 型 | 効果 |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | 位置座標 |
| `color` | `string` | 塗りつぶし色。デフォルトはテーマのプライマリカラー |
| `children` | `ReactNode` | デフォルトのピンの代わりに使用するカスタム DOM |
| `popup` | `ReactNode` | クリック時に開くポップアップの本体 |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | デフォルトは `bottom`（ピンの先端が座標に位置します） |
| `onClick` | `() => void` | クリックハンドラー |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ja" />

## `<MapPointPicker>` {#mappointpicker}

マップのクリック、マーカーのドラッグ、またはキーボードからアクセス可能な「Select map centre（マップ中央を選択）」アクションによって、制御された座標選択を行います。`labels` によりピッカーのすべてのラベルをローカライズできます。`selectionZoom`（デフォルトは 10）はポイント選択後のフォーカスを制御します。`readOnly`、`showDetails`、`onClear`、および型付きの `mapProps` により、アプリケーション固有のコピーを作成せずにピッカーを適応させられます。経度は日付変更線で折り返され、緯度は [-90, 90] の範囲で検証されます。メルカトル図法のカメラ制限によって、保存される地理座標が変更されることはありません。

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

**リバースジオコーディングはホストアプリケーション側の役割です。** ピッカーは `geocodeResult` と `geocodeLoading` を受け取ってレンダリングするだけで、どのバックエンドに問い合わせるかは関知しません。これは意図的な設計であり、そうしなければコンポーネントが特定のアプリケーションの RPC クライアントへの依存関係を持つことになるためです。

<PrismExample example="map" deferred="true" hydrate="visible" locale="ja" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` は、単一の MapLibre サークルレイヤーにポイントを描画します。名前用のシンボルレイヤーを追加するには `showLabels` を有効にします。どちらのレイヤーも同じ GeoJSON ソースを使用します。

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

デフォルトのパレットは `active`、`pending`、`expired`、`disabled`、および `retired` をカバーしています。色を追加または上書きするには `colorByStatus` を使用します。`radius` のデフォルトは、すべてのズームレベルで 6 ピクセルです。

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ja" />

## `<MapPlaceSearch>` {#mapplacesearch}

ホストは通常 Netron 呼び出しとなるプロバイダー関数を提供します。このコンポーネントは認証情報、プロバイダーの資格情報、パブリックサービスについて一切関知しません。デフォルトの `mode="submit"` は明示的な送信後にのみリクエストを実行し、`mode="autocomplete"` はプロバイダーが許可する場合にデバウンスされた検索を有効にします。新しい入力があると前のリクエストは中断され、古いレスポンスが現在の結果を置き換えることはありません。プロバイダーのランキングは保持され、無効な座標は拒否されます。

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

各結果には `id`、`label`、および `point: { lng, lat }` が含まれます。ジェネリックな結果型により、プロバイダーのメタデータが保持されます。`labels`、`minLength`、`limit`、`debounceMs`、および `disabled` でコントロールを設定します。失敗、空の結果、読み込み中の状態は明確に区別されます。ホストはサポートされている場合、中断（abort）をトランスポート層に伝播させる必要があります。

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ja" />

## 関連項目 {#related}

- [コンポーネントカタログ](./components.md) — その他のウィジェットセット。
- [テーマ](./theme.md) — これらのコンポーネントが参照するパレット。
