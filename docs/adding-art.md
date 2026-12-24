# Как нарисовать иллюстрации к тексту

У каждого текста есть обложка и по картинке на каждую сцену «Сюжета в картинках». Картинки лежат отдельно от текста, в `art/<имя>.svg`, где `<имя>` то же, что у `content/texts/<имя>.json`. Ничего прописывать в JSON или в коде не нужно: приложение само находит файл по имени.

Если файла нет или в нём не хватает какой-то картинки, приложение показывает вместо неё эмодзи из JSON (`cover.emoji` и `scene`). Поэтому новый текст можно выложить сразу, а картинки дорисовать потом.

## Устройство

| Файл | Что в нём |
| --- | --- |
| `art/lib.svg` | Общая библиотека деталей: фоны, люди, лица, причёски, предметы. Из неё собираются все картинки, поэтому они в одном стиле. |
| `art/<имя>.svg` | Картинки одного текста: `<symbol id="cover">` и `<symbol id="s1">`, `s2`, … по порядку сцен в `lines`. |
| `css/art.css` | Палитра (`--a-sky`, `--a-wall`, `--a-paper` и т. д.) для светлой и тёмной темы, размеры картинок на карточках. |
| `js/art.js` | Загружает файлы и встраивает их в страницу. |

Цвета фона, стен, бумаги и неба в файлах не пишутся числами, а берутся из палитры: `fill="var(--a-wall)"`. Так картинки сами перекрашиваются в тёмной теме.

## Шаблон файла

```xml
<svg xmlns="http://www.w3.org/2000/svg">
<!-- В аптеке -->
<symbol id="cover" viewBox="0 0 240 100">
  <use href="#l-bg-room"/>
  <use href="#l-bottle" transform="translate(120 84)"/>
</symbol>
<symbol id="s1" viewBox="0 0 160 100">
  <use href="#l-bg-room"/>
  <g transform="translate(50 64)" style="--top:#f28fb0;--hair:#6b4226">
    <use href="#l-hair-long-back"/><use href="#l-bust"/><use href="#l-face-sick"/><use href="#l-hair-long"/>
  </g>
  <use href="#l-thermo" transform="translate(110 50) scale(1.4)"/>
  <text x="110" y="86" font-size="9" font-weight="800" fill="var(--a-text)" stroke="none" text-anchor="middle">38,5°</text>
</symbol>
<!-- s2, s3 … по числу сцен -->
</svg>
```

- Обложка рисуется в поле 240×100, сцена в поле 160×100. Края при показе могут немного обрезаться, поэтому важное держите не ближе 8–10 единиц к краю.
- Сначала идёт фон (`l-bg-…`), потом всё остальное: что ниже в файле, то нарисовано поверх.
- Деталь ставится через `transform="translate(x y) scale(s) rotate(угол)"`. Почти все детали нарисованы вокруг точки 0,0; у машин, автобуса, домов и людей точка 0,0 стоит внизу по центру или в центре головы (см. комментарии в `art/lib.svg`).
- Контур рисуется автоматически тёмной линией. Если он не нужен, добавьте `stroke="none"`.
- Текст на фоне пишите цветом `var(--a-text)`, а текст на белой бумаге, табличке или в облачке реплики цветом `#26344a`. У `<text>` всегда ставьте `stroke="none"`.
- В комментариях `<!-- … -->` нельзя писать два дефиса подряд, иначе файл не прочитается.
- Свои `id` внутри картинок не заводите: все `id` в странице общие.

## Люди

Человек собирается из нескольких деталей в одной группе. Голова всегда в точке 0,0, её радиус 11.

```xml
<g transform="translate(40 64)" style="--top:#3b7dd8;--hair:#3a2a20">
  <use href="#l-bust"/><use href="#l-face-smile"/><use href="#l-hair-short"/>
</g>
```

- Тело: `l-bust` (по грудь, низ на 36 ниже головы: при `translate(x 64)` человек стоит на нижнем крае картинки) или `l-body` (в полный рост, ступни на 60 ниже головы) и к нему руки `l-arms-down`, `l-arm-wave`, `l-arm-front`. Поднятая рука у портрета по грудь: `l-bust-wave`.
- Лицо: `l-face-smile`, `happy`, `talk`, `neutral`, `worry`, `sad`, `shock`, `angry`, `sleep`, `smirk`, `sick`, `proud`.
- Волосы: `l-hair-short`, `l-hair-curly`, `l-hair-bun` (пучок), `l-hair-side` (лысина), `l-cap` (кепка). Длинные волосы из двух частей: `l-hair-long-back` первой строкой, до тела, и `l-hair-long` последней.
- Аксессуары: `l-glasses`, `l-moustache`, `l-beard`, `l-scarf`, ладонь `l-hand`.
- Цвета задаются в `style`: `--top` одежда, `--hair` волосы, `--legs` брюки, `--skin` кожа (`var(--a-skin)`, `var(--a-skin2)`, `var(--a-skin3)`).

Внутри одного текста у персонажа должны быть одни и те же причёска и цвета во всех сценах, чтобы его узнавали.

## Детали библиотеки

Фоны: `bg-room`, `bg-office`, `bg-out`, `bg-sea`, `bg-street`, `bg-night`, окно `window`.

Дом и мебель: `table`, `desk`, `sofa`, `bed`, `door`, `plant`, `ac`, `wardrobe`, `fridge`, `stove`, `washer`, `boiler`, `chair`, `officechair`, `mirror`, `curtain`, `whiteboard`, `drawers` (письменный стол с ящиками), `lift` (кабина лифта), `robot`, `robovac` (робот-пылесос).

Предметы: `phone`, `phone-ring`, `oldphone`, `headset`, `laptop`, `monitor`, `tv`, `radio`, `mic`, `speaker`, `router`, `wifi`, `nowifi`, `signal`, `bell`, `badge`, `cup`, `glass`, `bottle`, `book`, `closedbook`, `paper`, `contract`, `cv`, `receipt`, `newspaper`, `envelope`, `passport`, `stamp`, `calendar`, `clock`, `alarm`, `hourglass`, `key`, `euro`, `cash`, `wallet`, `card`, `idcard`, `jacket`, `tag`, `zip`, `box`, `bag`, `briefcase`, `tools`, `toolbox`, `wrench`, `tire`, `lamp-warn`, `map`, `pin`, `flask`, `scales`, `grad`, `chart`, `sticky`, `megaphone`, `trophy`, `tavli`, `dice`, `masks`, `notes`, `flag-gr`, `gamepad`, `plug`, `dumbbell`, `treadmill`, `teddy`, `scissors`, `suitcase` (`--suit`), `unicorn`, `medal`, `ring`, `coin`, `detector`, `lights` (гирлянда), `boots`, `gloves`, `handshake`.

Медицина: `thermo`, `pill`, `stetho`, `virus`, `mask-cough`.

Еда: `bread`, `plate`, `grill`, `flaouna`, `cheese`, `egg`, `bowl`, `mint`, `dough`, `rollingpin`, `oven`, `tomato`, `lemon`, `cucumber`, `greens`, `honey`, `stall` (прилавок), `cake`, `grapes`, `vasilopita`.

Транспорт: `car` (цвет `--carc`), `taxi`, `policecar`, `bus` (`--busc`), `van`, `firetruck`, `boat`, `sailboat`, `plane`, `chains`, `parking`, `busstop`.

Природа и город: `sun`, `sunrise`, `moon`, `cloud`, `snow`, `drop`, `wave`, `pine`, `tree`, `palm`, `mountains`, `fire`, `smoke`, `fish`, `net`, `turtle`, `sheep`, `bee`, `hive` (`--hive`), `parrot` (`--bird`), `flower` (`--petal`), `cat` (`--cat`), `goat`, `snake`, `cage`, `house` (`--roof`), `flats`, `office`, `city`, `church`, `school`, `tavern`, `gov`, `bank`, `port`, `anchor`, `fuel`, `tap`, `shower`, `reservoir`, `desal`, `factory`, `bolt`, `aquarium`.

Значки и эмоции: `bubble`, `bubble-r`, `think`, `question`, `exclaim`, `check`, `cross`, `sign-no`, `warning`, `heart`, `star`, `sparkle`, `bulb`, `zzz`, `sweat`, `arrow-up`, `arrow-down`.

Каждая деталь в `art/lib.svg` подписана: какого она размера и где у неё точка 0,0. Если нужной детали нет, добавьте её в `art/lib.svg` в конец `<defs>` с `id="l-<название>"`, цветами из палитры и тем же контуром, и тогда ею смогут пользоваться все тексты.

## Проверка

```
node tools/check-art.mjs    # у каких текстов нет картинок и нет ли ссылок на несуществующие детали
python3 -m http.server      # затем откройте http://localhost:8000 и проверьте обе темы кнопкой 🌙/☀️
```

`npm run check` запускает обе проверки: текстов и картинок.
