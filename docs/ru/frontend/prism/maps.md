---
sidebar_position: 8
id: "ru/frontend/prism/maps"
slug: "/ru/docs/frontend/prism/maps"
title: "Карты"
description: "Карты MapLibre с собственным хостингом, маркеры, выбор точки и слой покрытия."
locale: "ru"
canonicalId: "frontend/prism/maps"
canonicalSha256: "18e965034d03084b"
---

# Карты {#maps}

Prism включает переиспользуемые компоненты карт на базе `react-map-gl/maplibre`. Они поддерживают
тему Prism и созданы для платформы, использующей собственные тайлы —
Prism не выполняет автоматических запросов к публичным провайдерам. Хост-приложение отвечает
за каждый URL, на который ссылаются его стили, шрифты и источники тайлов.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Собственный источник тайлов {#the-tile-source-is-yours}

`<Map>` никогда не переключается на стороннего облачного провайдера тайлов. Стиль должен поступать из одного
из трёх источников в порядке приоритета:

1. `styleUrl` принимает URL JSON-файла стиля или встроенный объект `StyleSpecification`.
2. `styles={{ light, dark }}` задаёт полные стили для обеих тем Prism.
3. Хост-приложение может внедрить `window.__MAP_STYLE_URL__` при запуске.

При отсутствии стиля отображается локализуемое предупреждение. Индикатор прогресса отслеживает загрузку, а об ошибках источника сообщает уведомление.

Точка входа карты регистрирует протокол `pmtiles://` перед созданием карты. Вы можете ссылаться на собственный
архив PMTiles, раздаваемый по HTTP, из векторного или растрового источника в стиле.

## `<Map>` {#map}

| Параметр | Тип | По умолчанию | Действие |
| ---- | ---- | ------- | ------ |
| `styleUrl` | `string \| StyleSpecification` | конфигурация хоста, иначе предупреждение | Стиль векторных тайлов |
| `viewport` | `Partial<MapViewport>` | — | Управляемая камера; используется в паре с `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | весь мир, масштаб 1 | Значения по умолчанию для неуправляемого режима |
| `onViewportChange` | `(next: MapViewport) => void` | — | Вызывается при каждом перетаскивании, масштабировании и повороте |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клик по области карты |
| `showNavigation` | `boolean` | `true` | Элементы управления масштабом и компасом |
| `showScale` | `boolean` | `true` | Линейка масштаба |
| `showAttribution` | `boolean` | `true` | Блок атрибуции |
| `style` | `CSSProperties` | высота 400 px | **Передавайте `height` здесь** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стили для конкретных тем |
| `messages` | `Partial<MapMessages>` | английский | Локализованные подписи и тексты статусов |

Высота контейнера по умолчанию составляет 400 px, если вы не зададите иное; высота передаётся в
`style`, а не через отдельный параметр.

## `<MapMarker>` {#mapmarker}

Метка по заданным координатам, оформленная по умолчанию в стиле темы и полностью заменяемая.

| Параметр | Тип | Действие |
| ---- | ---- | ------ |
| `longitude` / `latitude` | `number` | Позиция |
| `color` | `string` | Цвет заливки; по умолчанию используется основной цвет темы |
| `children` | `ReactNode` | Пользовательский DOM вместо стандартной метки |
| `popup` | `ReactNode` | Содержимое всплывающего окна, открываемого по клику |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | По умолчанию `bottom`, чтобы остриё метки указывало точно на координаты |
| `onClick` | `() => void` | Обработчик клика по метке |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ru" />

## `<MapPointPicker>` {#mappointpicker}

Управляемый выбор координат кликом по карте, перетаскиванием маркера или доступным с клавиатуры
действием «Выбрать центр карты». Параметр `labels` локализует все подписи компонента. `selectionZoom`
(по умолчанию 10) управляет масштабом фокусировки после выбора точки. Параметры `readOnly`, `showDetails`,
`onClear` и типизированный `mapProps` позволяют адаптировать компонент без создания отдельной копии для конкретного приложения.
Долгота нормализуется при пересечении антимеридиана; широта проверяется на вхождение в диапазон [-90,90]. Ограничение
камеры проекции Меркатора никогда не изменяет сохранённую географическую координату.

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

**Обратное геокодирование — задача хост-приложения.** Компонент выбора точки принимает
`geocodeResult` и `geocodeLoading` и отображает их; он не знает, к какому
бэкенду обращаться, и это сделано намеренно — в противном случае компонент зависел бы от RPC-клиента одного конкретного приложения.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` отрисовывает свои точки в одном круговом слое MapLibre. Включите
`showLabels`, чтобы добавить символьный слой для названий. Оба слоя используют один и тот же источник GeoJSON.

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

Палитра по умолчанию включает статусы `active`, `pending`, `expired`, `disabled` и `retired`.
Используйте `colorByStatus`, чтобы добавить или переопределить цвета. Параметр `radius` по умолчанию равен 6 пикселям на любом уровне масштабирования.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ru" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост-приложение передаёт функцию-провайдера, как правило вызов Netron. Компонент
ничего не знает об аутентификации, учётных данных провайдера или публичных сервисах.
Режим по умолчанию `mode="submit"` выполняет запрос только после явной отправки формы;
`mode="autocomplete"` включает поиск с задержкой (debounce), если провайдер это допускает.
Новый ввод отменяет предыдущий запрос, а устаревшие ответы не могут перезаписать
текущие результаты. Ранжирование провайдера сохраняется; некорректные координаты отклоняются.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Каждый результат содержит поля `id`, `label` и `point: { lng, lat }`. Обобщённые типы результатов
сохраняют метаданные провайдера. Параметры `labels`, `minLength`, `limit`, `debounceMs` и
`disabled` настраивают элемент управления. Состояния ошибки, пустого результата и загрузки разделены.
Хост-приложению следует пробрасывать отмену запроса на уровень транспорта, если это поддерживается.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ru" />

## Пользовательские слои MapLibre и вспомогательные функции для координат {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` также повторно экспортирует `useMap`, `MapSource`,
`MapLayer` и `MapPopup` для создания пользовательских GeoJSON- и векторных наложений внутри
`<Map>`, а также вспомогательные функции валидации координат `isMapPoint(value)` и
`normalizeMapPoint(point)`.

## Связанные разделы {#related}

- [Каталог компонентов](./components.md) — остальные виджеты набора.
- [Тема](./theme.md) — палитра, которую используют эти компоненты.
