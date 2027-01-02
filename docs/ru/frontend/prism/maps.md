---
sidebar_position: 8
id: "ru/frontend/prism/maps"
slug: "/ru/docs/frontend/prism/maps"
title: "Карты"
description: "Самостоятельно размещаемые карты MapLibre, маркеры, выбор точки и слой покрытия."
locale: "ru"
canonicalId: "frontend/prism/maps"
canonicalSha256: "407f88ac3acaf524"
---

# Карты {#maps}

Prism поставляет переиспользуемые компоненты карт на базе `react-map-gl/maplibre`. Они автоматически подхватывают тему Prism и разработаны для платформы с собственными тайлами — Prism не выполняет автоматических запросов к публичным провайдерам. Хост-приложение отвечает за каждый URL, указанный в его стилях, шрифтах и источниках тайлов.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Ваш источник тайлов {#the-tile-source-is-yours}

`<Map>` никогда не переключается на внешний облачный сервис тайлов. Стиль должен поступать из одного из трёх источников в порядке приоритета:

1. `styleUrl` принимает URL файла стиля JSON или встроенный объект `StyleSpecification`.
2. `styles={{ light, dark }}` задаёт полные стили для обеих тем Prism.
3. Хост может внедрить `window.__MAP_STYLE_URL__` при запуске.

При отсутствии стиля отображается локализуемое уведомление. Индикатор прогресса отслеживает загрузку, а предупреждение сообщает об ошибках источника.

Импорт `@omnitron-dev/prism/components/map` не подтягивает `maplibre-gl` или `pmtiles` в момент импорта. При монтировании настроенного `<Map>` библиотеки `maplibre-gl` и `pmtiles` динамически загружаются один раз, а протокол `pmtiles://` регистрируется до чтения стиля. Указывайте ссылку на собственный архив PMTiles, раздаваемый по HTTP, из векторного или растрового источника в стиле. Если вы передаёте собственный проп `mapLib`, зарегистрируйте все необходимые протоколы в этом движке до монтирования.

## `<Map>` {#map}

| Проп | Тип | По умолчанию | Описание |
| ---- | --- | ------------ | -------- |
| `styleUrl` | `string \| StyleSpecification` | конфигурация хоста, затем предупреждение | Стиль векторных тайлов |
| `viewport` | `Partial<MapViewport>` | — | Управляемая камера; используйте в паре с `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | весь мир, масштаб 1 | Начальные значения в неуправляемом режиме |
| `onViewportChange` | `(next: MapViewport) => void` | — | Вызывается при каждом перетаскивании, масштабировании и повороте |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клик по холсту карты |
| `showNavigation` | `boolean` | `true` | Элементы управления масштабом и компас |
| `showScale` | `boolean` | `true` | Масштабная линейка |
| `showAttribution` | `boolean` | `true` | Блок атрибуции |
| `style` | `CSSProperties` | высота 400 px | **Передавайте `height` здесь** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стили для конкретных тем |
| `messages` | `Partial<MapMessages>` | английский | Локализованные подписи и тексты статусов |

Высота контейнера по умолчанию составляет 400 px, если вы не зададите иное; высота передаётся через `style`, а не отдельным пропом.

## `<MapMarker>` {#mapmarker}

Метка по заданным координатам, оформленная в стиле текущей темы по умолчанию и допускающая полную замену.

| Проп | Тип | Описание |
| ---- | --- | -------- |
| `longitude` / `latitude` | `number` | Координаты позиции |
| `color` | `string` | Цвет заливки; по умолчанию используется основной цвет темы |
| `children` | `ReactNode` | Пользовательский DOM вместо стандартного пина |
| `popup` | `ReactNode` | Содержимое всплывающего окна, открывается по клику |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | По умолчанию `bottom`, чтобы остриё пина указывало точно на координату |
| `interactive` | `boolean` | По умолчанию `true`. Задайте `false` для декоративных подписей: применяет `pointer-events: none` и `inert` к хост-элементу маркера MapLibre, чтобы клики проходили сквозь него, исключает поддерево из порядка переключения по Tab и дерева доступности, закрывает открытое всплывающее окно и отключает `onClick` |
| `onClick` | `() => void` | Обработчик клика |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ru" />

## `<MapPointPicker>` {#mappointpicker}

Управляемый выбор координат кликом по карте, перетаскиванием маркера или доступным с клавиатуры действием «Выбрать центр карты». Проп `labels` локализует каждую подпись средства выбора. `selectionZoom` (по умолчанию 10) управляет масштабом фокусировки после выбора точки. `readOnly`, `showDetails`, `onClear` и типизированный `mapProps` позволяют адаптировать компонент без создания копии под конкретное приложение. Долгота переносится через антимеридиан; широта проверяется в диапазоне [-90,90]. Ограничение камеры проекции Меркатора никогда не изменяет сохранённую географическую координату. В проекциях `globe` и `vertical-perspective` клики или перетаскивание маркера за пределы видимого земного шара (в область неба) отклоняются — при недопустимом перетаскивании сохраняется смещение захвата и выполняется возврат к предыдущему значению `value` (с использованием `map.isPointOnSurface`, когда доступно, или проверок перепроецирования в CSS-пикселях).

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

**Обратное геокодирование — задача хост-приложения.** Компонент выбора точки принимает `geocodeResult` и `geocodeLoading` и отображает их; он не знает, к какому бэкенду обращаться, и это сделано намеренно — в противном случае компонент зависел бы от RPC-клиента одного конкретного приложения.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` отрисовывает свои точки в одном слое кругов MapLibre. Включите `showLabels`, чтобы добавить символьный слой для названий. Оба слоя используют один и тот же источник GeoJSON.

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

Палитра по умолчанию охватывает статусы `active`, `pending`, `expired`, `disabled` и `retired`. Используйте `colorByStatus`, чтобы добавить или переопределить цвета. `radius` по умолчанию равен 6 пикселям на любом уровне масштабирования.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ru" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост передаёт функцию провайдера — как правило, вызов Netron. Компонент ничего не знает об аутентификации, учётных данных провайдера или публичных сервисах. Режим по умолчанию `mode="submit"` выполняет запрос только после явной отправки; `mode="autocomplete"` включает поиск с задержкой, если провайдер это позволяет. Новый ввод отменяет предыдущий запрос, а устаревшие ответы не могут заменить текущие результаты. Порядок ранжирования провайдера сохраняется; некорректные координаты отклоняются.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Каждый результат содержит `id`, `label` и `point: { lng, lat }`. Обобщённые типы результатов сохраняют метаданные провайдера. Пропы `labels`, `minLength`, `limit`, `debounceMs` и `disabled` настраивают элемент управления. Передайте `searchKey`, чтобы ограничить область активных поисков при смене провайдера или контекста (изменение `searchKey` отменяет выполняющиеся запросы и очищает подсказки, сохраняя черновой текст; само по себе изменение ссылки на функцию `search` не отменяет и не перезапускает задержку debounce). Используйте `inputValue` и `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) для управляемого черновика, а `onClearSelection(place)` — для отслеживания явной очистки (кнопкой очистки или клавишей Escape при закрытом списке — никогда при редактировании черновика, закрытии списка или изменении `searchKey`). Автодополнение приостанавливается во время ввода через IME и останавливается при потере фокуса, очищая ожидающие подсказки, чтобы устаревшие ответы не могли появиться снова даже при возврате к тому же провайдеру и тексту запроса. Состояния ошибки, пустого результата и загрузки разделены. Хост должен передавать сигналы отмены в свой транспорт, если это поддерживается.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ru" />

## Размещение подписей на карте (`placeMapLabels` и `placeMapLabelsOnMap`) {#map-label-placement}

Чтобы размещать упорядоченные по приоритету подписи на карте в CSS-пикселях без наложения друг на друга или на элементы управления MapLibre, импортируйте `placeMapLabels` и `placeMapLabelsOnMap` (а также `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) из `@omnitron-dev/prism/components/map` (или `@omnitron-dev/prism/components`):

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

## Пользовательские слои MapLibre и вспомогательные функции для координат {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` также реэкспортирует `useMap`, `MapSource`, `MapLayer` и `MapPopup` для создания пользовательских GeoJSON- и векторных наложений внутри `<Map>`, наряду со вспомогательными функциями валидации координат `isMapPoint(value)` и `normalizeMapPoint(lng, lat)`.

## Связанные разделы {#related}

- [Каталог компонентов](./components.md) — остальные виджеты из набора.
- [Тема](./theme.md) — палитра, которую используют эти компоненты.
