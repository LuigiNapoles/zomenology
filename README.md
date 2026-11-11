# Zomenology · la cronología interactiva

Línea del tiempo de unos 10.000 eventos, del Big Bang a hoy, sacados de unos apuntes de Historia.

- Web: https://luiginapoles.github.io/zomenology/
- Versión sencilla (sin juegos): https://luiginapoles.github.io/zomenology/sencilla/

## Cómo se usa

- **Moverse:** arrastra el eje (o usa las flechas del teclado), rueda o pellizco para el zoom. Abajo, el minimapa y los botones de salto (Big Bang, Edad Media, Hoy…).
- **Escala:** «Lineal» reparte el tiempo por igual; «Logarítmica» da más espacio a lo reciente para ver toda la historia de un vistazo.
- **Ficha:** toca un evento para ver sus datos. El icono de portapapeles copia un enlace directo a ese evento. Los más importantes llevan un botón a Wikipedia.
- **Buscar y filtrar:** el buscador (tecla «/») admite errores leves; «Filtros» oculta categorías, tipos de fecha o periodos.
- **Aprender jugando:** «¿Qué pasaba a la vez?» en la ficha, «Sorpréndeme» (evento al azar) y el «Quiz».
- **Modo claro u oscuro:** abajo en la barra lateral.

## Cómo se actualiza

La web se publica sola con cada `git push` a GitHub.

- **Cambiar eventos:** edita `data/cronologia.csv` y sube los cambios.
- **Cambiar enlaces a Wikipedia:** edita `data/wikipedia.csv` (id del evento y artículo).

## En el ordenador

- `npm.cmd run dev` → ver la web en local
- `npm test` → tests
- `py scripts/build_data.py` → regenerar los datos desde el CSV

La especificación completa está en `docs/PROYECTO.md`.
