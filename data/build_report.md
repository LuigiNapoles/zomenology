# Informe de construcción de datos

Generado: 2026-12-26 · Fuente: `data/cronologia.csv`

## Recuento

| Concepto | Filas |
| --- | ---: |
| Filas leídas | 21.272 |
| Exportadas al eje (`events.json`) | 19.706 |
| Exportadas sin fecha (`undated.json`, solo buscador) | 107 |
| Excluidas: Duplicado (`duplicado_de` relleno) | 1.459 |
| **Suma** | **21.272** |

Cuadra: **sí** (19.706 + 107 + 1.459 = 21.272).

## Correcciones aplicadas (filas exportadas)

| Corrección | Filas | ids |
| --- | ---: | --- |
| Rango abierto («6 ka BP-»): `fin` = `inicio`, `x`=1 | 39 | 169, 757, 758, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019 … |
| Solo fecha de final («-1560»): punto en el final, aproximada, `x`=2 | 34 | 980, 1586, 2726, 2763, 2787, 2826, 2867, 2888, 4506, 5359, 5716, 5748 … |
| Revisión menor («era supuesta»): marcada como aproximada | 8 | 7135, 7136, 7138, 7140, 7141, 7142, 7143, 7144 |
| Revisión menor («escala supuesta»): marcada como aproximada | 7 | 6907, 7706, 7825, 10319, 10483, 10861, 19985 |
| Inicio posterior al fin: se intercambian `inicio` y `fin` | 4 | 10744, 13452, 17806, 20257 |
| Revisión menor («formato complejo»): marcada como aproximada | 3 | 4783, 4982, 5131 |
| Revisión menor («fecha con alternativas»): marcada como aproximada | 2 | 8256, 8870 |
| Día leído como año («30/03-22/05/1282»): `inicio` = 1282, 30 de marzo | 1 | 2869 |
| Día leído como mes («10-11/06/1329»): inicio el 10 de junio | 1 | 6121 |

Eventos del eje marcados como aproximados (`ap`=1): 2.162.

Etiquetas de sección corregidas: «Contempt» → «Contemporánea», «Moerna» → «Moderna».

## Por macrocategoría

| # | Macrocategoría | Secciones | Eje | Sin fecha |
| ---: | --- | ---: | ---: | ---: |
| 0 | Tiempo profundo | 2 | 509 | 0 |
| 1 | Paleolítico | 2 | 609 | 0 |
| 2 | Neolítico | 3 | 715 | 2 |
| 3 | Próximo Oriente antiguo | 8 | 1.059 | 34 |
| 4 | Antigüedad | 7 | 1.299 | 0 |
| 5 | Mundo clásico | 7 | 1.181 | 25 |
| 6 | Edad Media | 9 | 2.268 | 39 |
| 7 | Edad Moderna | 9 | 1.848 | 0 |
| 8 | Edad Contemporánea | 13 | 2.632 | 2 |
| 9 | Mundo extraeuropeo | 24 | 4.404 | 1 |
| 10 | Geografía | 1 | 57 | 0 |
| 11 | Temas | 18 | 3.125 | 4 |
| | **Total** | **103** | **19.706** | **107** |

## Por sección

| Sección (etiqueta) | Macrocategoría | Eje | Sin fecha |
| --- | --- | ---: | ---: |
| 1. Prehistoria (-541 Ma) [universo] | Tiempo profundo | 78 | 0 |
| 2. Prehistoria (540-2'58 Ma) [dinosaurio] | Tiempo profundo | 431 | 0 |
| Paleolítico Final (44'9-11'7 ka BP) [Bachokiro] | Paleolítico | 262 | 0 |
| Paleolítico Inicial-Medio (2'57 Ma - 45 ka BP) [Wurm] | Paleolítico | 347 | 0 |
| Neolítico final (4499-3300) [Sesko] | Neolítico | 256 | 1 |
| Neolítico inicial (11'6 - 7'5 ka BP) [Agricultura] | Neolítico | 266 | 0 |
| Neolítico medio (5499-4500) [Ulucak] | Neolítico | 193 | 1 |
| Antigua próx oriente (1068-656) (XXI-XXV) [Israel] | Próximo Oriente antiguo | 196 | 4 |
| Antigua próx oriente (1291-1069) (XIX-XX) [Ramsés] | Próximo Oriente antiguo | 113 | 3 |
| Antigua próx oriente (1649-1292) (XIV-XVIII) [Apofis] | Próximo Oriente antiguo | 172 | 20 |
| Antigua próx oriente (2180-1650) (VII-XIII) [Pepi] | Próximo Oriente antiguo | 301 | 4 |
| Antigua próx oriente (3299-2181) (00-VI) [Nagada] | Próximo Oriente antiguo | 244 | 2 |
| Antigua próx oriente (331-30) (XXXII) [Cleo] | Próximo Oriente antiguo | 10 | 0 |
| Antigua próx oriente (655-525) (XXVI) | Próximo Oriente antiguo | 6 | 0 |
| Antigua próx oriente (664-332) (XXVI-XXXI: Época baja) [Atossa] | Próximo Oriente antiguo | 17 | 1 |
| Antigua (1199-800) | Antigüedad | 214 | 0 |
| Antigua (1499-1200) | Antigüedad | 141 | 0 |
| Antigua (1999-1500) | Antigüedad | 170 | 0 |
| Antigua (2499-2000) [Stonehenge] | Antigüedad | 141 | 0 |
| Antigua (3299-2500) | Antigüedad | 225 | 0 |
| Antigua (449ac-476dc) [Jastorf] | Antigüedad | 214 | 0 |
| Antigua (799-450) | Antigüedad | 194 | 0 |
| Clásica (-1400) | Mundo clásico | 105 | 0 |
| Clásica (1180-800) [Ayax] | Mundo clásico | 137 | 1 |
| Clásica (1399-1180) | Mundo clásico | 205 | 2 |
| Clásica (29 a.c-) [Augustus] | Mundo clásico | 218 | 14 |
| Clásica (322-30) [Cleo] | Mundo clásico | 115 | 0 |
| Clásica (499-323) | Mundo clásico | 185 | 3 |
| Clásica (799-500) [Safo] | Mundo clásico | 216 | 5 |
| Medieval (477-600) [Genserico] | Edad Media | 150 | 12 |
| Medieval (IX) | Edad Media | 228 | 10 |
| Medieval (VII-VIII) [Charle] | Edad Media | 295 | 8 |
| Medieval (X) | Edad Media | 202 | 4 |
| Medieval (XI) | Edad Media | 232 | 1 |
| Medieval (XII) | Edad Media | 265 | 1 |
| Medieval (XIII) | Edad Media | 317 | 1 |
| Medieval (XIV) | Edad Media | 295 | 0 |
| Medieval (XV) | Edad Media | 284 | 2 |
| Moderna (1493-1519) [Savonarola] | Edad Moderna | 153 | 0 |
| Moderna (1520-1550) [Luther] | Edad Moderna | 254 | 0 |
| Moderna (1551-1574) [Cauvin] | Edad Moderna | 249 | 0 |
| Moderna (1575-1600) [Holland] | Edad Moderna | 223 | 0 |
| Moderna (1601-1620) [Bethlen] | Edad Moderna | 132 | 0 |
| Moderna (1621-1632) [Breda] | Edad Moderna | 157 | 0 |
| Moderna (1633-1648) [Westfalia] | Edad Moderna | 200 | 0 |
| Moderna (1649-1700) [Charles] | Edad Moderna | 250 | 0 |
| Moderna (1701-1789) [Louis] | Edad Moderna | 230 | 0 |
| Actual (1951-1975) [Marshall] | Edad Contemporánea | 169 | 0 |
| Actual (1976-2000) [Clinton] | Edad Contemporánea | 221 | 0 |
| Actual (2001-2015) [Sarko] | Edad Contemporánea | 155 | 0 |
| Actual (2016-) [Macron] | Edad Contemporánea | 124 | 0 |
| Contemporánea (1790-1804) [Robespierre] | Edad Contemporánea | 276 | 0 |
| Contemporánea (1805-1824) [Napo] | Edad Contemporánea | 179 | 0 |
| Contemporánea (1825-1850) [Ludismo] | Edad Contemporánea | 222 | 0 |
| Contemporánea (1851-1871) [France] | Edad Contemporánea | 178 | 0 |
| Contemporánea (1872-1900) [Bismarck] | Edad Contemporánea | 233 | 0 |
| Contemporánea (1901-1950) [Hitler] | Edad Contemporánea | 280 | 0 |
| Mundial (1901-2000) [Graeber] | Edad Contemporánea | 290 | 0 |
| Mundial (2001-2012) [Obama] | Edad Contemporánea | 61 | 0 |
| Mundial (2013-) [Tron] | Edad Contemporánea | 244 | 2 |
| América (-1 ac) [Chavín] | Mundo extraeuropeo | 65 | 0 |
| América (1-1521) [Colón] | Mundo extraeuropeo | 219 | 0 |
| América (1522-1650) [Plata] | Mundo extraeuropeo | 226 | 0 |
| América (1651-1783) [Tupac] | Mundo extraeuropeo | 152 | 0 |
| América (1784-1865) [Haití] | Mundo extraeuropeo | 326 | 0 |
| América (1866-1929) [Delano] | Mundo extraeuropeo | 240 | 0 |
| América (1930-1973) [Atom] | Mundo extraeuropeo | 214 | 0 |
| América (1974-1990) [México] | Mundo extraeuropeo | 126 | 0 |
| América (1991-2010) [Chile] | Mundo extraeuropeo | 198 | 0 |
| América (2011-) [Tron] | Mundo extraeuropeo | 167 | 0 |
| Asia (-221) [Brahma] | Mundo extraeuropeo | 156 | 0 |
| Asia (1369-1703) [Bayezid] | Mundo extraeuropeo | 156 | 0 |
| Asia (1704-1868) [zarina] | Mundo extraeuropeo | 132 | 0 |
| Asia (1869-1949) [Meiji] | Mundo extraeuropeo | 200 | 0 |
| Asia (1950-1970) [Mao] | Mundo extraeuropeo | 141 | 0 |
| Asia (1971-1989) [Deng] | Mundo extraeuropeo | 166 | 0 |
| Asia (2000-2005) [Timor] | Mundo extraeuropeo | 110 | 0 |
| Asia (2006-2014) [Bharat] | Mundo extraeuropeo | 141 | 0 |
| Asia (2015-2020) [Daesh] | Mundo extraeuropeo | 123 | 0 |
| Asia (2021-) [Singh] | Mundo extraeuropeo | 159 | 0 |
| Asia (220 a.c-1368) [Nippon] | Mundo extraeuropeo | 295 | 1 |
| Historia extraeuropea (-1 a.C) [integrada] | Mundo extraeuropeo | 17 | 0 |
| África (-1 ac) [Meroe] | Mundo extraeuropeo | 326 | 0 |
| África (1-1885) [Funj] | Mundo extraeuropeo | 349 | 0 |
| Geografía (-1900) [integrada] | Geografía | 57 | 0 |
| Arte [Baza] (-1400) | Temas | 27 | 0 |
| Arte [David] (1801-) | Temas | 68 | 0 |
| Arte [Dyck] (1601-1800) | Temas | 260 | 0 |
| Arte [Rublev] (1401-1600) | Temas | 197 | 0 |
| Biblia | Temas | 44 | 2 |
| Ciencia aplicada (ingeniería y tecnología) [Wiener] | Temas | 199 | 0 |
| Ciencia pura y medicina [Servet] | Temas | 93 | 0 |
| Historia Iberia (-1200) [Sancho] | Temas | 223 | 0 |
| Historia Iberia (1201-1580) [Carlos] | Temas | 296 | 0 |
| Historia Literatura [Aphra] | Temas | 258 | 1 |
| Historia, filosofía y pensamiento (-1592) [Montaigne] | Temas | 164 | 0 |
| Historia, filosofía y pensamiento (1592-1817) [Ricardo] | Temas | 147 | 0 |
| Historia, filosofía y pensamiento (1818-) [Braudel] | Temas | 363 | 0 |
| Iberia (1581-1808) [Breda] | Temas | 226 | 1 |
| Iberia (1809-1868) [Joao] | Temas | 241 | 0 |
| Iberia (1869-) [Rep] | Temas | 249 | 0 |
| Mundial [Wengrow] (-1900) | Temas | 69 | 0 |
| Personajes (s. XVIII-XXI) | Temas | 1 | 0 |

## Forma de los datos del eje

- Puntos (`inicio` = `fin`): 5.961 · Barras: 13.745
- Rango: -13.800.000.000 a 11.531

## Tamaño de los archivos

| Archivo | Sin comprimir | gzip |
| --- | ---: | ---: |
| `events.json` | 2.673 KB | 688 KB |
| `undated.json` | 21 KB | 7 KB |
