---
sidebar_position: 8
id: "ru/frontend/prism/maps"
slug: "/ru/docs/frontend/prism/maps"
title: "Карты"
description: "Карты MapLibre на собственном хостинге, маркеры, инструмент выбора точки и слой покрытия."
locale: "ru"
canonicalId: "frontend/prism/maps"
canonicalSha256: "e49dc4814b6c8522"
---

# Карты {#maps}

Prism поставляется с переиспользуемыми компонентами карт на базе `react-map-gl/maplibre`. Они подхватывают тему Prism и рассчитаны на платформу с собственными тайлами — Prism не делает автоматических запросов к публичным провайдерам. Хост-приложение отвечает за каждый URL, указанный в его стилях, шрифтах и источниках тайлов.

```tsx
import { Map, MapMarker, MapPointPicker, MapCoverageLayer, MapPlaceSearch } from '@omnitron-dev/prism/components/map';
import '@omnitron-dev/prism/components/map/styles.css';
```

## Источник тайлов задаёте вы {#the-tile-source-is-yours}

`<Map>` никогда не переключается на размещённый у стороннего провайдера сервис тайлов. Стиль должен поступать из одного из трёх источников в порядке приоритета:

1. `styleUrl` принимает URL JSON-файла стиля или встроенный объект `StyleSpecification`.
2. `styles={{ light, dark }}` задаёт полные стили для обеих тем Prism.
3. Хост может внедрить `window.__MAP_STYLE_URL__` при загрузке.

При отсутствии стиля отображается локализуемое предупреждение. Индикатор прогресса отслеживает загрузку, а предупреждение сообщает об ошибках источника.

Импорт `@omnitron-dev/prism/components/map` не подтягивает `maplibre-gl` или `pmtiles` во время импорта. При монтировании настроенного компонента `<Map>` библиотеки `maplibre-gl` и `pmtiles` динамически загружаются один раз, а протокол `pmtiles://` регистрируется до чтения стиля. Указывайте собственный PMTiles-архив, отдаваемый по HTTP, из векторного или растрового источника в стиле. Если вы передаёте собственный проп `mapLib`, зарегистрируйте все необходимые протоколы в этом движке до монтирования.

## `<Map>` {#map}

| Проп | Тип | По умолчанию | Действие |
| ---- | --- | ------------ | -------- |
| `styleUrl` | `string \| StyleSpecification` | конфигурация хоста, затем предупреждение | Стиль векторных тайлов |
| `viewport` | `Partial<MapViewport>` | — | Управляемая камера; используется в паре с `onViewportChange` |
| `initialViewport` | `Partial<MapViewport>` | весь мир, масштаб 1 | Начальные значения в неуправляемом режиме |
| `onViewportChange` | `(next: MapViewport) => void` | — | Любое перетаскивание, масштабирование и поворот |
| `onClick` | `(e: { lngLat: { lng, lat } }) => void` | — | Клик по холсту карты |
| `showNavigation` | `boolean` | `true` | Элемент управления масштабом и компасом |
| `showScale` | `boolean` | `true` | Линейка масштаба |
| `showAttribution` | `boolean` | `true` | Элемент атрибуции |
| `style` | `CSSProperties` | высота 400 px | **Передавайте `height` сюда** |
| `styles` | `{ light: MapStyle; dark: MapStyle }` | — | Стили для конкретных тем |
| `messages` | `Partial<MapMessages>` | английский | Локализованные подписи и тексты статусов |

Высота контейнера составляет 400 px, если вы не задали иное, причём высота передаётся в `style`, а не через отдельный проп.

## `<MapMarker>` {#mapmarker}

Метка в заданных координатах, стилизованная по теме по умолчанию и полностью заменяемая.

| Проп | Тип | Действие |
| ---- | --- | -------- |
| `longitude` / `latitude` | `number` | Позиция |
| `color` | `string` | Цвет заливки; по умолчанию используется основной цвет темы |
| `children` | `ReactNode` | Пользовательский DOM вместо стандартной метки |
| `popup` | `ReactNode` | Содержимое всплывающего окна, открываемого по клику |
| `anchor` | `'center' \| 'top' \| 'bottom' \| 'left' \| 'right'` | По умолчанию `bottom`, чтобы кончик метки указывал точно на координату |
| `interactive` | `boolean` | По умолчанию `true`. Установите `false` для декоративных подписей: применяет `pointer-events: none` и `inert` к хост-элементу маркера MapLibre, чтобы клики проходили насквозь, удаляет поддерево из порядка табуляции и дерева доступности, закрывает открытое всплывающее окно и отключает `onClick` |
| `onClick` | `() => void` | Обработчик клика |

<PrismExample example="map-marker" deferred="true" hydrate="visible" locale="ru" />

## `<MapPointPicker>` {#mappointpicker}

Управляемый выбор координат кликом по карте, перетаскиванием маркера или доступным с клавиатуры действием «Выбрать центр карты». `labels` локализует все подписи средства выбора. `selectionZoom` (по умолчанию 10) задаёт масштаб фокусировки после выбора точки. `readOnly`, `showDetails`, `onClear` и типизированный `mapProps` адаптируют компонент без создания копии под конкретное приложение. Долгота циклически переносится на антимеридиане; широта проверяется в диапазоне [-90,90]. Ограничение камеры проекции Меркатора никогда не изменяет сохранённую географическую координату.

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

**Обратное геокодирование — задача хост-приложения.** Компонент выбора принимает `geocodeResult` и `geocodeLoading` и отображает их; он не знает, к какому бэкенду обращаться, и это сделано намеренно — иначе компонент зависел бы от RPC-клиента одного конкретного приложения.

<PrismExample example="map" deferred="true" hydrate="visible" locale="ru" />

## `<MapCoverageLayer>` {#mapcoveragelayer}

`MapCoverageLayer` отрисовывает точки в едином слое окружностей MapLibre. Включите `showLabels`, чтобы добавить символьный слой для названий. Оба слоя используют один и тот же источник GeoJSON.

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

Палитра по умолчанию охватывает состояния `active`, `pending`, `expired`, `disabled` и `retired`. Используйте `colorByStatus`, чтобы добавить или переопределить цвета. `radius` по умолчанию равен 6 пикселям на любом уровне масштабирования.

<PrismExample example="map-coverage" deferred="true" hydrate="visible" locale="ru" />

## `<MapPlaceSearch>` {#mapplacesearch}

Хост-приложение передаёт функцию-провайдер, обычно вызов Netron. Компонент ничего не знает об аутентификации, учётных данных провайдера или публичных сервисах. Режим по умолчанию `mode="submit"` выполняет запрос только после явной отправки; `mode="autocomplete"` включает поиск с задержкой (debounce), если провайдер это допускает. Новый ввод отменяет предыдущий запрос, а устаревшие ответы не могут заменить текущие результаты. Порядок ранжирования провайдера сохраняется; некорректные координаты отклоняются.

```tsx
<MapPlaceSearch
  search={(query, { signal, limit }) => placeProvider.search(query, { signal, limit })}
  onSelect={(place) => setPoint(place.point)}
  labels={{ label: 'Место рождения', search: 'Найти' }}
/>
```

Каждый результат содержит `id`, `label` и `point: { lng, lat }`. Обобщённые типы результатов сохраняют метаданные провайдера. Параметры `labels`, `minLength`, `limit`, `debounceMs` и `disabled` настраивают элемент управления. Передайте `searchKey`, чтобы разграничить ожидающие запросы при смене провайдера или контекста (изменение `searchKey` отменяет выполняющиеся запросы и очищает подсказки, сохраняя введённый черновик текста; изменение одной лишь ссылки на функцию `search` не отменяет и не перезапускает debounce). Используйте `inputValue` и `onInputChange(value, reason)` (`'input' | 'clear' | 'selectOption'`) для управляемого черновика, а `onClearSelection(place)` — для отслеживания явной очистки (кнопка очистки или клавиша Escape при закрытом списке, но никогда при редактировании черновика, закрытии списка или изменении `searchKey`). Автодополнение приостанавливается во время композиции IME и прекращается при потере фокуса, очищая ожидающие подсказки, чтобы устаревшие ответы не появились снова даже при возврате к тому же провайдеру и тексту запроса. Ошибка, пустой результат и загрузка различаются между собой. Хост-приложение должно пробрасывать сигналы отмены в свой транспортный уровень, если он это поддерживает.

<PrismExample example="map-place-search" deferred="true" hydrate="visible" locale="ru" />

## Пользовательские слои MapLibre и вспомогательные функции для координат {#custom-maplibre-layers}

`@omnitron-dev/prism/components/map` также реэкспортирует `useMap`, `MapSource`, `MapLayer` и `MapPopup` для создания пользовательских векторных и GeoJSON-наложений внутри `<Map>`, а также вспомогательные функции валидации координат `isMapPoint(value)` и `normalizeMapPoint(point)`.

## См. также {#related}

- [Каталог компонентов](./components.md) — остальные виджеты набора.
- [Тема](./theme.md) — палитра, которую используют эти компоненты.
