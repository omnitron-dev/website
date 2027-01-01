---
sidebar_position: 8
id: "ru/frontend/prism/maps"
slug: "/ru/docs/frontend/prism/maps"
title: "Карты"
description: "Самостоятельно размещаемые карты MapLibre, маркеры, выбор точки и слой покрытия."
locale: "ru"
canonicalId: "frontend/prism/maps"
canonicalSha256: "b083d6f98fb58616"
---

# Карты {#maps}

Prism поставляет переиспользуемые картографические компоненты на базе `react-map-gl/maplibre`. Они автоматически подхватывают тему Prism и спроектированы для платформы с собственными тайлами — Prism не отправляет никаких автоматических запросов к публичным провайдерам. Хост отвечает за каждый URL, на который ссылаются его стили, шрифты и источники тайлов.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Источник тайлов выбираете вы {#the-tile-source-is-yours}

`<Map>` никогда не откатывается к внешнему хостинговому провайдеру тайлов. Стиль должен поступать из одного из трёх источников в порядке приоритета:

1. `styleUrl` принимает URL JSON-стиля или встроенный объект `StyleSpecification`.
2. `styles={{ light, dark }}` предоставляет полные стили для обеих тем Prism.
3. Хост может внедрить `window.__MAP_STYLE_URL__` при запуске.

При отсутствии стиля отображается локализуемое предупреждение. Индикатор прогресса отслеживает загрузку, а предупреждение сообщает об ошибках источника.

Импорт `@omnitron-dev/prism/components/map` не подтягивает `maplibre-gl` или `pmtiles` во время импорта. Монтирование настроенного `<Map>` один раз динамически загружает `maplibre-gl` и `pmtiles` и регистрирует схему `pmtiles://` до чтения стиля. Указывайте в стиле собственный архив PMTiles, раздаваемый по HTTP, из векторного или растрового источника. Если вы передаёте собственный проп `mapLib`, зарегистрируйте все необходимые протоколы в этом движке до монтирования.

## `<Map>` {#map}

| Проп | Тип | По умолчанию | Эффект |
| ---- | --- | ------------ | ------ |
| `styleUrl` | `string \| StyleSpecification` | конфигурация хоста, затем предупреждение | Стиль векторных тайлов |
| `viewport` | `Partial<MapViewport>` | — | Управляемая камера; используйте в паре с `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | весь мир, масштаб 1 | Значения по умолчанию в неуправляемом режиме |
| `onViewportChange` | `(next: MapViewport) => void` | — | Каждое перетаскивание, масштабирование и поворот |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клик по холсту карты |
| `showNavigation` | `boolean` | `true` | Элемент управления масштабом и компасом |
| `showScale` | `boolean` | `true` | Шкала масштаба |
| `showAttribution` | `boolean` | `true` | Блок атрибуции |
| `style` | `CSSProperties` | высота 400 px | **Передавайте `height` здесь** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стили для конкретных тем |
| `messages` | `Partial<MapMessages>` | английский | Локализованные подписи и тексты состояний |

По умолчанию высота контейнера составляет 400 px, если не указано иное, причём высота задаётся в `style`, а не отдельным пропом.

## `<MapMarker>` {#mapmarker}

Метка по координатам, оформленная в соответствии с темой по умолчанию и полностью заменяемая.

| Проп | Тип | Эффект |
| ---- | --- | ------ |
| `longitude` / `latitude` | `number` | Координаты позиции |
| `color` | `string` | Цвет заливки; по умолчанию основной цвет темы |
| `children` | `ReactNode` | Пользовательский DOM вместо стандартной метки |
| `popup` | `ReactNode` | Содержимое всплывающего окна, открывается по клику |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | По умолчанию `bottom`, поэтому кончик метки указывает точно на координату |
| `interactive` | `boolean` | По умолчанию `true`. Установите `false` для декоративных подписей: применяет `pointer-events: none` и `inert` к хост-элементу маркера MapLibre, чтобы клики проходили насквозь, исключает поддерево из порядка фокусировки Tab и дерева доступности, закрывает открытое всплывающее окно и отключает `onClick` |
| `onClick` | `() => void` | Обработчик клика по маркеру |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ru" />

## `<MapPointPicker>` {#mappointpicker}

Управляемый выбор координат кликом по карте, перетаскиванием маркера или доступным с клавиатуры действием «Выбрать центр карты» (`"Select map centre"`). `labels` локализует каждую подпись элемента выбора. `selectionZoom` (по умолчанию 10) управляет масштабом фокусировки после выбора точки. `readOnly`, `showDetails`, `onClear` и типизированные `mapProps` позволяют адаптировать компонент без создания копии под конкретное приложение. Долгота переносится на антимеридиане; широта проверяется в диапазоне [-90,90]. Ограничение камеры проекции Меркатора никогда не изменяет сохранённую географическую координату. В проекциях `globe` и `vertical-perspective` клики или перетаскивания маркера за пределы видимого глобуса (в область неба) отклоняются — некорректные перетаскивания сохраняют смещение захвата и возвращаются к предыдущему значению `value` (с использованием `map.isPointOnSurface`, если доступно, либо проверок перепроецирования в CSS-пикселях).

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

**Обратное геокодирование — задача хост-приложения.** Компонент выбора принимает `geocodeResult` и `geocodeLoading` и отображает их; он намеренно не знает, к какому бэкенду обращаться — в противном случае он нёс бы зависимость от RPC-клиента одного конкретного приложения.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` отрисовывает точки в одном слое кругов (`circle`) MapLibre. Включите `showLabels`, чтобы добавить слой символов (`symbol`) для названий. Оба слоя используют один и тот же источник GeoJSON.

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

Хост передаёт функцию провайдера — обычно вызов Netron. Компонент ничего не знает об аутентификации, учётных данных провайдера или публичных сервисах. Режим по умолчанию `mode="submit"` выполняет запрос только после явной отправки; `mode="autocomplete"` включает поиск с задержкой (`debounce`), если провайдер это допускает. Новый ввод отменяет предыдущий запрос, а устаревшие ответы не могут заменить текущие результаты. Ранжирование провайдера сохраняется; некорректные координаты отклоняются.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Каждый результат содержит `id`, `label` и `point: { lng, lat }`. Обобщённые типы результатов сохраняют метаданные провайдера. `labels`, `minLength`, `limit`, `debounceMs` и `disabled` настраивают элемент управления. Передайте `searchKey`, чтобы разграничивать ожидающие поисковые запросы при смене провайдера или контекста (изменение `searchKey` отменяет активные запросы и очищает подсказки, сохраняя черновой текст; сама по себе новая ссылка на функцию `search` не отменяет и не перезапускает таймер задержки). Используйте `inputValue` и `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) для управляемого черновика, а `onClearSelection(place)` — для отслеживания явной очистки (кнопка очистки или клавиша Escape при закрытом списке, но никогда при редактировании черновика, закрытии списка или изменении `searchKey`). Автодополнение приостанавливается во время композиции IME и останавливается при потере фокуса, очищая ожидающие подсказки, чтобы устаревшие ответы не могли появиться снова даже при возврате к тому же провайдеру и тексту запроса. Ошибка, пустой результат и загрузка различаются явно. Хост должен пробрасывать сигналы отмены в свой транспорт, если это поддерживается.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ru" />

## Размещение подписей на карте (`placeMapLabels` и `placeMapLabelsOnMap`) {#map-label-placement}

Чтобы расположить отсортированные по приоритету подписи на карте в CSS-пикселях без перекрытия друг друга и элементов управления MapLibre, импортируйте `placeMapLabels` и `placeMapLabelsOnMap` (а также `MapLabelCandidate`, `MapLabelLayout`, `MapLabelOptions`, `MapLabelPlacement`, `MapLabelRect`) из `@omnitron-dev/prism/components/map` (или `@omnitron-dev/prism/components`):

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

## Пользовательские слои MapLibre и вспомогательные функции координат {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` также повторно экспортирует `useMap`, `MapSource`, `MapLayer` и `MapPopup` для создания пользовательских GeoJSON- и векторных наложений внутри `<Map>`, наряду со вспомогательными функциями проверки координат `isMapPoint(value)` и `normalizeMapPoint(point)`.

## См. также {#related}

- [Каталог компонентов](./components.md) — остальные виджеты набора.
- [Тема](./theme.md) — палитра, которую используют эти компоненты.
