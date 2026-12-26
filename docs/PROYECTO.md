# Zomenology — Documento de proyecto

> Este documento describe **cómo es la web hoy** (23/12/2026). Las decisiones descartadas se quitan de aquí; su historia está en Git.

> **Nombre:** el proyecto se llama **Zomenology**, con el subtítulo «la cronología interactiva». Logo: una «Z» crema sobre terracota cuya diagonal es una línea del tiempo (también es el favicon).

Nov 11, 2026 · @Luigi

## Resumen y objetivos

Una web estática con una línea temporal interactiva de unos 19.700 eventos, desde el Big Bang (hace 13.800 millones de años) hasta 2026, accesible con un enlace público. Los datos salen de `cronologia.csv`, extraído de los apuntes en PDF (690 páginas) de un estudiante de Historia.

**Objetivos**

1. **Explorar**: recorrer toda la cronología con zoom continuo, de la escala geológica (Ma) al día y mes.
2. **Consultar**: pinchar cualquier evento y leer su ficha completa.
3. **Encontrar**: buscar por texto y filtrar por sección, tipo de fecha y rango.
4. **Aprender jugando**: contemporáneos, evento aleatorio y quiz cronológico.
5. **Compartir**: un enlace a la web y un enlace directo a cada evento.

**Fuera de alcance (v1)**: edición de eventos desde la web, cuentas de usuario, imágenes por evento, varios idiomas.

**Usuario principal**: estudiante de Historia que repasa y relaciona eventos; secundario, cualquier persona curiosa que reciba el enlace.

## Datos de partida

`cronologia.csv` tiene 21.272 filas y 20 columnas, en UTF-8 con BOM y separador coma. El rango va de −13.800.000.000 (Big Bang) a 2026, y los años negativos son a.C. sin año 0.

| Columna | Contenido | Uso en la web |
| --- | --- | --- |
| `id` | Entero único (1–21.651, con huecos) | Clave del evento y enlace directo. **No cambia nunca** para un mismo evento |
| `seccion` | 103 secciones del PDF, p. ej. «Medieval (XIII)» | Macrocategoría, carril y filtro |
| `pagina` | Página del PDF (1–690) | Solo en los datos; la ficha no la muestra |
| `descripcion` | Texto del evento (mediana 36 caracteres, máx. 602) | Título y cuerpo de la ficha |
| `fecha_texto` | Fecha tal como aparece en el PDF, p. ej. «05-10\|1851», «fl.c. 1550-1620» | Fecha legible en la ficha |
| `tipo_fecha` | evento (20.575), muerte (272), vida (188), floruit (115), nacimiento (7) | Icono y filtro |
| `inicio`, `fin` | Año numérico astronómico de comienzo y final | Posición en el eje |
| `mes_inicio`, `dia_inicio`, `mes_fin`, `dia_fin` | Mes y día cuando existen (≈29 %) | Precisión al zoom máximo |
| `aproximada` | «sí» en 2.361 filas | Marcador visual de fecha aproximada |
| `escala` | año, ka, Ma (y mixtas Ma/ka, ka/año) | Formato de etiquetas |
| `era` | d.C., a.C., ka BP, Ma y combinaciones | Formato de la fecha mostrada |
| `origen_era` | Cómo se dedujo la era: sección, explícita, contexto… | Solo depuración |
| `otras_fechas` | Fechas secundarias, p. ej. «n. 1764 ; 1795» | Línea extra en la ficha |
| `duplicado_de` | id del original si es duplicado (1.459 filas) | Excluir |
| `revisar` | Motivo de revisión (141 filas) | Excluir o listar aparte |
| `texto_original` | Línea original del PDF | Solo depuración |

**Distribución temporal (por `inicio`)**: 1.493 filas antes de −10.000; 5.355 entre −10.000 y el año 0; 4.236 entre 1 y 1499; 10.035 desde 1500. La escala lineal no sirve por sí sola: dejaría casi todo en un píxel.

**Puntos y periodos**: 6.298 filas tienen `inicio` = `fin` (puntos) y 14.778 tienen `inicio` < `fin` (barras).

**Convenciones detectadas**

- Los a.C. son negativos directos: 25 a.C. = −25, sin año 0.
- Las fechas en ka BP se convierten con referencia a 1950: «6 ka BP» = −4.050.
- Las fechas en Ma se convierten sin referencia: «4.600 Ma» = −4.600.000.000.

**Limpieza que hace `build_data.py`** (los recuentos exactos salen en `data/build_report.md`)

- Excluir las filas con `duplicado_de` relleno.
- Mover a una lista aparte («Sin fecha») las filas con `revisar` = «sin fecha al final», visibles desde el buscador pero fuera del eje.
- Intercambiar `inicio` y `fin` en las filas con «inicio posterior al fin».
- Mantener las filas con era o escala supuesta, formato complejo o alternativas, marcadas como aproximadas.
- Rellenar `fin` vacío con `inicio`, salvo los rangos abiertos («6 ka BP-»), que se pintan como punto con indicador de continuidad.
- Corregir erratas de las secciones en la etiqueta mostrada: «Contempt» → Contemporánea, «Moerna» → Moderna.
- Corregir las fechas mal leídas del PDF que el usuario ha aprobado una a una (`MANUAL_FIXES`).

## Modelo de datos y pipeline

Un script de Python convierte el CSV en dos JSON compactos que la web carga al arrancar; la web nunca lee el CSV directamente.

**Script**: `scripts/build_data.py` (pandas). Entradas: `data/cronologia.csv` y `data/wikipedia.csv` (enlaces). Salidas:

- `public/data/events.json`: eventos con fecha, ordenados por `inicio`.
- `public/data/undated.json`: eventos sin fecha, solo para el buscador.
- `data/build_report.md`: recuento de filas leídas, excluidas por motivo, exportadas y por macrocategoría.

**Pasos del script**

1. Leer con `encoding="utf-8-sig"` para quitar el BOM de la columna `id`.
2. Aplicar la limpieza de la sección anterior.
3. Asignar a cada sección su macrocategoría con la tabla de abajo; si aparece una sección no mapeada, el script falla con su nombre.
4. Calcular `ya` (años antes de hoy) = 2027 − `inicio`, mínimo 1, para la escala logarítmica.
5. Exportar con claves cortas, sin espacios y sin campos vacíos.
6. Validar: ningún `id` repetido, `inicio` ≤ `fin` en todas las filas, toda fila con macrocategoría.

**Formato de cada evento en `events.json`**

```json
{"id":42,"s":3,"d":"Maximiliano I de México","f":"n.1832-m.06|1867","t":"v","a":1832,"b":1867,"mb":6,"ap":0,"e":"d.C.","o":"","p":2}
```

| Clave | Origen | Notas |
| --- | --- | --- |
| `id` | `id` | Se conserva para enlaces estables |
| `s` | `seccion` | Índice en el array `sections`; la sección lleva su macrocategoría |
| `d` | `descripcion` | Texto tal cual |
| `f` | `fecha_texto` | Fecha legible |
| `t` | `tipo_fecha` | e = evento, v = vida, m = muerte, f = floruit, n = nacimiento |
| `a`, `b` | `inicio`, `fin` | Números; `b` se omite si es igual a `a` |
| `ma`, `da`, `mb`, `db` | Mes y día de inicio y fin | Solo si existen |
| `ap` | `aproximada` | 1 si es aproximada u otra marca de revisión menor |
| `e` | `era` | Para formatear la fecha |
| `o` | `otras_fechas` | Solo si existe |
| `p` | `pagina` | Página del PDF |
| `w` | `data/wikipedia.csv` | Artículo de la Wikipedia en español, solo en los eventos elegidos |
| `x` | Derivado | 1 si el rango es abierto (sin final); 2 si solo hay fecha de final |

Cabecera del JSON: `{"version":1,"generated":"<fecha>","macros":[…],"sections":[{"name":"Medieval (XIII)","label":"Medieval (s. XIII)","macro":6}],"events":[…]}`.

**Macrocategorías (carriles)**

| # | Macrocategoría | Secciones del CSV |
| --- | --- | --- |
| 0 | Tiempo profundo | 1. Prehistoria (-541 Ma), 2. Prehistoria (540-2'58 Ma) |
| 1 | Paleolítico | Paleolítico Inicial-Medio, Paleolítico Final |
| 2 | Neolítico | Neolítico inicial (11'6 - 7'5 ka BP), Neolítico medio, Neolítico final |
| 3 | Próximo Oriente antiguo | Las 8 secciones «Antigua próx oriente» |
| 4 | Antigüedad | Las 7 secciones «Antigua (…)» |
| 5 | Mundo clásico | Las 7 secciones «Clásica (…)» |
| 6 | Edad Media | Las 9 secciones «Medieval (…)» |
| 7 | Edad Moderna | Las 9 secciones «Moerna (…)» |
| 8 | Edad Contemporánea | Las 13 secciones «Contempt (…)», «Actual (…)» y «Mundial (1901-…)» |
| 9 | Mundo extraeuropeo | Las 24 secciones «América (…)», «Asia (…)», «África (…)» e «Historia extraeuropea (-1 a.C)» |
| 10 | Geografía | Geografía (-1900) |
| 11 | Temas | 18 secciones: Arte […] (4), Iberia (…) (3), Historia Iberia (…) (2), Historia, filosofía y pensamiento (…) (3), Historia Literatura, Ciencia pura y medicina, Ciencia aplicada, Biblia, Personajes (…) y Mundial [Wengrow] (-1900) |

Dentro de «Temas», cada sección sigue siendo filtrable por separado.

La tabla resume los nombres; la asignación exacta está en `macro_for()` de `scripts/build_data.py`, que falla si aparece una sección sin asignar. Son 103 secciones; 85 llevan una etiqueta entre corchetes (p. ej. «Asia (2021-) [Singh]»), que se muestra tal cual para que coincida con el PDF (decisión del 23/12/2026).

**Números de evento (`id`)**: los eventos que siguen en el PDF conservan el suyo, porque los enlaces compartidos (`#e42`) y `data/wikipedia.csv` dependen de él; los nuevos reciben números a partir del último. `tests/ids.test.ts` lo comprueba contra `data/ids_publicados.txt`.

**Tamaño real**: `events.json` ocupa 2,8 MB sin comprimir y unos 720 KB con gzip.

## Funcionalidades

La web tiene 13 funcionalidades en cuatro bloques; lo marcado como (v2) no está hecho.

### Navegación

**F1. Eje temporal con zoom continuo**

- Zoom con rueda, pellizco y botones +/−; desplazamiento arrastrando o con flechas del teclado.
- Zoom anclado al cursor o al centro del pellizco.
- Límites: desde todo el rango (13.800 Ma) hasta unos 2 meses en pantalla.
- Las etiquetas del eje se adaptan a la escala visible: Ma → ka → milenios → siglos → décadas → años → meses.
- Formato de etiquetas: «4.600 Ma», «45 ka», «3000 a.C.», «s. XIII», «1851», «jul 1851».
- Animación suave (ease-out, 250 ms) en botones y saltos.

**F2. Modos de escala**

- **Lineal**: proporcional a los años reales.
- **Logarítmica (por defecto)**: posición según log10 de los años antes de hoy. El Big Bang, la Prehistoria y el siglo XX comparten pantalla de forma legible.
- Interruptor visible «Lineal / Logarítmica»; al cambiar, se conserva el evento o fecha del centro.
- En modo logarítmico, el eje marca hitos de referencia (1 Ma, 100 ka, 10 ka, 1000 a.C., año 1, 1500, 1900).

**F3. Minimapa de eras**

- Barra fina inferior con todo el rango y las 4 eras marcadas.
- Un rectángulo marca la ventana visible; se puede arrastrar y pinchar para saltar.
- Debajo, botones de salto rápido: Big Bang, Tierra, Paleolítico, Neolítico, Antigüedad, Clásica, Edad Media, Moderna, Contemporánea, Hoy.

**F4. Carriles por macrocategoría**

- Un carril horizontal por cada una de las 12 macrocategorías, con su nombre fijo a la izquierda.
- Los carriles vacíos en la ventana visible se pliegan para ganar espacio.
- Dentro de cada carril, los eventos se apilan en filas para no solaparse.
- Las filas se reparten según el alto de la página: las que sobran van a los carriles con eventos escondidos en burbujas o sin nombre (`shareRows` en `layout.ts`).
- Opción «Agrupar por sección» (v2): un sub-carril por cada sección.

### Representación

**F5. Puntos y barras**

- Evento puntual: círculo de 8 px. Periodo: barra con extremos redondeados, ancho mínimo 8 px.
- Rango abierto («6 ka BP-»): barra con degradado que se desvanece hacia la derecha.
- Fecha aproximada: borde discontinuo o halo difuso.
- Icono pequeño por `tipo_fecha`: vida (silueta), muerte (cruz), floruit (estrella), nacimiento (asterisco).
- Etiqueta de texto a la derecha del marcador cuando cabe; si no, solo el marcador. Las barras la llevan dentro, recortada con «…» si no cabe entera y se ven al menos 60 px de barra.

**F6. Agrupación y nivel de detalle**

- Cuando varios eventos caen en el mismo hueco de unos 24 px, se muestran como una burbuja con el número («+42»).
- Pinchar la burbuja hace zoom hasta que se separan o, si no es posible, abre una lista con los eventos agrupados.
- Prioridad para mostrar etiqueta: periodos más largos primero, luego eventos con descripción más larga.

### Contenido

**F7. Ficha del evento**

- Al pinchar o pulsar Intro sobre un evento: panel lateral en escritorio y hoja inferior en móvil.
- Contenido: descripción completa, fecha legible («14 de julio de 1789») y, si lleva mes o día, debajo la original (`fecha_texto`), duración calculada si es periodo, tipo de fecha, aviso de fecha aproximada, otras fechas y sección.
- Fechas legibles (`src/format/readable.ts`): solo se reescribe la fecha si cuadra con los años, meses y días del evento; si no («¿1769?», «s. XIV»), se enseña la original.
- Casi 3.000 eventos (2.943) llevan un enlace al artículo de la Wikipedia en español (campo `w`). `scripts/fetch_wikipedia.py` propone candidatos por título exacto; solo pasan a `data/wikipedia.csv` los revisados uno a uno, porque un mismo título puede ser otra cosa (Louis XIV, el grupo de música).
- Acciones: copiar enlace al evento (icono de portapapeles que cambia a ✓), «¿Qué pasaba a la vez?» (F11), centrar en el eje, «Avisar de un error», cerrar.
- «Avisar de un error» prepara un texto con el evento, su fecha original, la página del PDF y el enlace: en el móvil abre el menú de compartir y en el PC lo copia. No se envía nada a ningún servidor.
- Flechas «anterior / siguiente» para recorrer los eventos por orden cronológico.

**F8. Buscador**

- Campo de búsqueda siempre visible, atajo de teclado «/».
- Búsqueda tolerante: sin distinguir mayúsculas ni tildes, y con prefijos. Los errores leves solo se admiten si tal como está escrito no sale nada (con dos errores, solo si empieza igual o la palabra es larga).
- El desplegable enseña los 20 primeros, con descripción, fecha y sección; incluye los eventos sin fecha, marcados como tales. «Ver y resaltar los N resultados» abre la lista completa en el panel, y desde una ficha se puede volver a ella.
- Resalte en el eje (`src/state/highlight.ts`): al abrir esa lista, sus eventos se colocan antes que los demás y llevan borde de acento, el resto se atenúa, el minimapa marca dónde caen y el eje los encuadra (si se busca una fecha, encuadra la fecha). Una barra sobre el eje permite volver a encuadrarlos o quitar el resalte.
- Por año: «1789», «300 a.C.» o «45 ka» dan los eventos de esa fecha, primero los que empiezan o acaban en ella y después los que estaban en curso. Se combina con texto («francia 1789»).
- Por siglo: «siglo XIII», «s. V a.C.» o «siglo 13», por orden cronológico: primero los que caben enteros en el siglo. También se combina con texto.
- Griego y cirílico: «Kutuzov» encuentra «Кутузов» y al revés (`src/data/translit.ts`). Pasa letras; las traducciones van en los sinónimos.
- Sinónimos (`data/sinonimos.txt`, editable a mano; `src/data/synonyms.ts`): «Moscú» encuentra «Москва», «Reyes Católicos» a Fernando II de Aragón e Isabel I, «Luis XIV» a «Louis XIV» y «población» a «pob». Se comparan como palabra entera y salen después de lo que coincide tal cual. Los nombres de pila solo se traducen si se busca algo más («Juan» no trae a todos los «John»). No cambian ningún evento.
- Contracciones de los apuntes: «España» encuentra también «dEspaña».
- Elegir un resultado centra el eje en el evento y abre su ficha.

**F9. Filtros**

- Macrocategorías y secciones (casillas por grupo, con «todas / ninguna»).
- Tipo de fecha (evento, vida, muerte, floruit, nacimiento).
- Solo fechas exactas (oculta las aproximadas).
- Rango temporal (desde / hasta), con entrada en años, a.C. o Ma.
- Contador de eventos visibles tras filtrar y botón «Restablecer».

**F10. Enlaces y estado en la URL**

- Cada evento tiene enlace directo con hash: `#e42`.
- Al abrir un enlace, el eje se centra en el evento y se abre su ficha.
- La vista actual (centro, zoom, escala y filtros) se guarda en `localStorage` y se restaura al volver.

### Aprender jugando

**F11. «¿Qué pasaba a la vez?»**

- Desde la ficha: lista de eventos de otras macrocategorías que se solapan con el evento abierto.
- Si el evento es puntual, se usa una ventana de ±10 años (±10 % de la antigüedad en fechas anteriores a −10.000).
- Ordenados por la diferencia media entre inicios y finales (así un periodo enorme no sale como «el más cercano»), agrupados por macrocategoría, máximo 5 por grupo. Respetan los filtros activos.

**F12. «Sorpréndeme»**

- Botón que salta a un evento aleatorio y abre su ficha con una animación de viaje por el eje.
- Respeta los filtros activos.

**F13. Quiz cronológico**

- Modo **Ordena**: 4 eventos aleatorios para arrastrar en orden cronológico; de años distintos; cuenta la fecha de comienzo y se corrige mostrando las fechas.
- Modo **¿Qué siglo?**: un evento y 4 opciones de siglo o milenio. Solo eventos desde el 10.000 a.C. que caben enteros en un siglo (desde el 1000 a.C.) o milenio (antes).
- Rondas de 10 preguntas, marcador y racha; mejor puntuación por modo guardada en `localStorage`.
- Filtro de dificultad por periodo, con la opción de usar los filtros activos.
- Solo usa eventos con fecha exacta, sin «aproximada».

**Dos versiones de la web**

Del mismo código salen dos compilaciones: la **completa** y la **sencilla**, sin este bloque «Aprender jugando». La sencilla se elige al compilar con `VITE_APRENDER=no` (archivo `.env.sencilla`): `npm run dev:sencilla` y `npm run build:sencilla` (sale en `dist-sencilla/`).

**(v2)**: imágenes por evento, modo presentación, exportar una selección a PDF, sub-carriles por sección.

## Diseño visual

Un único estilo, inspirado en la web de Claude: tonos crema cálidos, tarjetas redondeadas y tipografía editorial, en modo **claro** u **oscuro**. Los valores exactos están en `src/themes/theme.ts`.

- **Colores**: fondo crema (`#FAF9F5`), tarjetas blancas con borde fino y acento terracota; en oscuro, sus equivalentes.
- **Tipografías**: Source Serif 4 en títulos y ficha; Source Sans 3 en interfaz y eje. Autoalojadas, con subconjunto latino y `font-display: swap`.
- **Modo claro u oscuro**: se elige en la barra lateral y se recuerda. No hay modo automático.
- **Disposición**: barra lateral plegable (buscador, Filtros, Sorpréndeme, Quiz y modo), una barra sobre el eje (centro, era, escala y zoom), el eje y el minimapa en tarjetas, y la ficha como panel a la derecha. En móvil la barra lateral pasa a barra superior con menú.
- **Eje**: línea punteada en el centro con la fecha que marca.
- **Contraste**: todo texto cumple WCAG AA (4,5:1) en los dos modos; el acento solo se usa como texto si también lo cumple (lo comprueban los tests).

**Las 4 eras** orientan en la línea de estado y el minimapa, y dan la dificultad del quiz. No cambian el estilo de la página.

| Era | Rango |
| --- | --- |
| Prehistoria | Big Bang → −3300 |
| Antigüedad | −3300 → 476 |
| Edad Media y Moderna | 476 → 1789 |
| Edad Contemporánea | 1789 → hoy |

**Colores de macrocategoría**

- 12 colores fijos, distinguibles entre sí y para daltonismo (base Okabe-Ito ampliada).
- Se usan en el relleno de los marcadores, la etiqueta del carril y los filtros.
- En modo oscuro se aclaran un 20 % para mantener el contraste.

## Arquitectura técnica

Web estática sin servidor: Vite + TypeScript, el eje pintado en Canvas 2D y los paneles en Preact. Solo dos dependencias de ejecución.

| Pieza | Elección | Motivo |
| --- | --- | --- |
| Build | Vite + TypeScript (modo estricto) | Arranque rápido y salida estática |
| Interfaz (paneles, filtros, quiz) | Preact | Componentes con 3 KB de peso |
| Eje temporal | Canvas 2D propio | Pintar unos 20.000 elementos con fluidez; ninguna librería de timelines maneja Ma y escala logarítmica |
| Búsqueda | MiniSearch | Índice en el navegador, búsqueda difusa y por prefijo |
| Datos | Python + pandas | Pipeline reproducible del CSV al JSON |
| Tests | Vitest | Escala, formato de fechas, agrupación |
| Estilos | CSS con variables, sin framework | Cada modo (claro, oscuro) es un conjunto de variables |

Versiones: la última estable de cada paquete al instalar, fijada en `package.json` y `requirements.txt`.

**Estructura de carpetas**

- `data/`: CSV de eventos, enlaces a Wikipedia, ids publicados e informe.
- `scripts/`: de CSV a JSON, tipografías y candidatos de Wikipedia.
- `actualizacion/`: de un PDF nuevo a un CSV nuevo. Está solo en el PC, fuera de Git.
- `public/data/`: JSON generados, fuera de Git.
- `src/` y `tests/`: la web y sus tests.

**Módulos clave**

- `scale.ts`: convierte año ↔ píxel en modo lineal y logarítmico. Vista = {centro, amplitud}; en logarítmico trabaja sobre log10(2027 − año).
- `ticks.ts`: elige el paso de las marcas del eje (Ma, ka, milenio, siglo, década, año, mes) para que haya entre 6 y 12 visibles.
- `layout.ts`: apila los eventos visibles de cada carril en filas (asignación voraz por inicio, reservando el ancho de la etiqueta).
- `cluster.ts`: agrupa marcadores que caen a menos de 24 px y decide qué etiquetas caben.
- `renderer.ts`: pinta con `requestAnimationFrame` solo cuando cambia el estado, respetando `devicePixelRatio`.
- `interaction.ts`: rueda, arrastre, pellizco, teclado y detección del elemento bajo el puntero por búsqueda binaria en x.
- `eras.ts`: límites de las 4 eras y era activa según el centro de la vista.
- `themes/theme.ts`: colores de los modos claro y oscuro.
- `format/dates.ts`: muestra cualquier número como «4.600 Ma», «45 ka», «3000 a.C.», «s. XIII» o «jul 1851» según la escala.
- `store.ts`: estado único (vista, filtros, evento abierto, modo); sincroniza `#e<id>` y `localStorage`.

**Decisión de rendimiento**: se recorren todos los eventos en cada frame para saber cuáles se ven (menos de 1 ms medido con 10.000 eventos). No se usa índice espacial salvo que una medición supere los 4 ms por frame.

## Rendimiento, accesibilidad y móvil

La web debe ir a 60 fps al hacer zoom en un portátil medio y cargar en menos de 3 s con 4G.

**Objetivos de rendimiento**

| Métrica | Objetivo |
| --- | --- |
| Peso inicial (HTML + JS + CSS, gzip) | < 120 KB |
| Datos (`events.json`, gzip) | ≈ 720 KB desde 12/2026 (el objetivo inicial era 300 KB) |
| Primera pintura del eje | < 2,5 s en 4G |
| Tiempo de pintado por frame | < 8 ms en escritorio, < 16 ms en móvil medio |
| Búsqueda (escribir → resultados) | < 50 ms |
| Lighthouse Performance | ≥ 90 en móvil |

- El índice de búsqueda se construye después de la primera pintura, con `requestIdleCallback`.
- El layout de carriles se recalcula al terminar el zoom (espera de 100 ms); durante el gesto se escala el último layout.
- Los anchos de etiqueta se calculan sumando el de cada letra, medida una vez.
- El trabajo pesado del arranque (medir nombres, índice de búsqueda) va en tramos de 10 ms que ceden el turno (`src/timeline/slices.ts`).

**Accesibilidad**

- El canvas lleva al lado una lista accesible y oculta de los eventos visibles (máximo 200), con botones enfocables que abren la ficha.
- Teclado: Tab recorre los eventos visibles; Intro abre la ficha; Esc la cierra; flechas desplazan; + y − hacen zoom; «/» va al buscador.
- La ficha es un diálogo con foco atrapado y título anunciado.
- Contraste AA en los dos modos; tamaño mínimo de texto 14 px; objetivos táctiles de 44 px.
- `prefers-reduced-motion`: sin animaciones.
- La información no depende solo del color: los tipos de fecha llevan icono y las fechas aproximadas, borde discontinuo.

**Móvil**

- Por debajo de 768 px: carriles más bajos, etiquetas de carril abreviadas y ficha como hoja inferior deslizable.
- Gestos: pellizco para zoom, arrastre horizontal para desplazar, toque para abrir.
- Filtros y quiz en pantallas completas superpuestas.
- Respetar las zonas seguras (`env(safe-area-inset-*)`) y `viewport-fit=cover`.

**Compatibilidad**: últimas 2 versiones de Chrome, Edge, Firefox y Safari (incluido iOS).

## Qué debe seguir cumpliéndose

La web está publicada desde el 11/11/2026. Estos criterios valen para cualquier cambio; se comprueban los que toque el cambio.

**Datos**

- El informe cuadra: filas leídas = exportadas + excluidas por cada motivo.
- Ningún `id` repetido, `inicio` ≤ `fin` y todas las secciones con macrocategoría.

**Eje, carriles y ficha**

- Zoom desde el rango completo hasta unos 2 meses sin saltos ni errores numéricos, con etiquetas correctas en los 7 niveles.
- Big Bang, «6 ka BP» y «jul 1851» aparecen en su sitio en los dos modos de escala.
- Sin solapes de marcadores ni de etiquetas en ningún nivel de zoom.

**Buscador, filtros y enlaces**

- «haussmann», «Haussmann» y «hausman» encuentran el mismo evento.
- Abrir `/#e42` centra el eje en el evento 42 y abre su ficha; al recargar se restauran vista y filtros.

**Aprender jugando**

- Los contemporáneos de un evento del siglo XIII incluyen al menos 3 macrocategorías distintas.
- El quiz no repite eventos en una ronda y guarda la mejor puntuación.

**Accesibilidad y rendimiento**

- Toda la web se puede usar solo con teclado.
- Lighthouse móvil: Performance ≥ 90 y Accessibility ≥ 95 (11/11/2026: 93–94 y 100, antes de duplicar los eventos; 26/12/2026: 81–91 y 100 en local, según la pasada).

## Despliegue

La web se publica sola en GitHub Pages con **cada `git push` a `main`**: `.github/workflows/deploy.yml` regenera los datos, pasa los tests, compila las dos versiones y publica. Si algo falla, no se publica.

- Repositorio: `LuigiNapoles/zomenology`.
- Web completa: https://luiginapoles.github.io/zomenology/
- Versión sencilla: https://luiginapoles.github.io/zomenology/sencilla/
- La dirección base se fija en `vite.config.ts`.
- Los commits usan la dirección privada de GitHub como autor.

**Actualizar los datos** con un PDF nuevo (`Zomenology.pdf` en la raíz):

1. Copiar el CSV publicado: `git show HEAD:data/cronologia.csv > actualizacion/cronologia_anterior.csv`.
2. `py actualizacion/extraer_pdf.py`: escribe `actualizacion/cronologia_nueva.csv` y el informe (`informe.md`, `desaparecidos.csv`, `revisados.csv`). Conserva los ids emparejando textos y fechas; las parejas revisadas a mano van en `MANUAL_PAIRS` y `NO_EMPAREJAR`.
3. Revisar el informe, sobre todo las parejas de `revisados.csv` con textos muy distintos y los eventos con Wikipedia que desaparecen.
4. Copiar el CSV nuevo a `data/cronologia.csv`, asignar las secciones nuevas en `build_data.py`, ajustar `data/wikipedia.csv` y ejecutar `py scripts/build_data.py`.
5. Si desaparecen eventos ya revisados, `py scripts/ids_publicados.py`; después `npm test`.

Para retocar eventos sueltos, se edita `data/cronologia.csv`.

**Privacidad**: sin analítica ni cookies.
