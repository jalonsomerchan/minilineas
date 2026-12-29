# MINILÍNEAS

Simulador de redes de metro en español. React y TypeScript controlan la interfaz, PixiJS dibuja la partida y Dexie conserva mapas y partidas en IndexedDB. El audio se sintetiza en el navegador. Los récords y los desbloqueos son locales al navegador y al dominio.

## Ejecutar

Con Node 24, ejecuta `npm ci` y `npm run dev`. Para probar la PWA usa `npm run build` y después `npm run preview`. La primera visita debe tener conexión. Al cerrar todas las ventanas de la versión anterior se puede activar una actualización pendiente. El guardado queda fuera del caché del service worker.

## Controles

- Elige un color y arrastra entre dos estaciones. Cada pasajero busca la forma que lleva. El primer tren se asigna automáticamente si hay existencias.
- Arrastra desde un extremo para prolongar el servicio. Une los extremos de una línea de tres o más paradas para cerrarla. Arrastra un tramo a otra estación para insertarla.
- Toca una estación o un tren para seleccionarlo. La papelera retira la selección o la línea completa si no hay selección. Un tren en retirada entrega su carga o la deja en la siguiente estación. Para reasignarlo, selecciónalo y usa Trasladar.
- Arrastra locomotoras a la vía, vagones a trenes e intercambiadores a estaciones. Los cruces se descuentan automáticamente.
- Usa dos dedos para desplazar y ampliar, o arrastra el fondo y usa la rueda. El botón central de cámara restaura el encuadre.
- Espacio pausa o reanuda. F acelera, 1–9 eligen línea, Supr retira, Esc abre el menú y +/− cambian la escala.
- Mando estándar con Gamepad API. El stick izquierdo mueve el puntero, el derecho mueve la cámara o desplaza el menú, A selecciona y arrastra, B vuelve, X retira, LB/RB cambian el zoom y Start pausa. Los campos de texto y los diálogos de archivos dependen del sistema.
- El modo Creativo permite añadir paradas con el botón + circular y moverlas con esa herramienta. Selecciona una parada para modificarla. En el taller, pinta zonas para restringir apariciones y toca estaciones en orden para definir una vía fija.

## Reglas y datos

El motor avanza en pasos de 1/30 s. Cada día dura 12 s y la semana dura 84 s. Las estaciones admiten seis pasajeros o dieciocho con intercambiador y el margen inicial es de 45 s. Se pueden cambiar en el taller. La búsqueda inversa por tipo de destino considera servicio, dirección y espera estimada. Las líneas cerradas circulan en el sentido de construcción.

El atlas de src/maps.ts usa un espacio de 1000 × 700. Las polilíneas con anchura cero son polígonos. El orden de pintado determina el terreno. Los mapas JSON se validan con Zod y tienen versión 1. Los mapas son interpretaciones esquemáticas. Las semillas diarias y semanales usan UTC. Los controles del primer intento se aplican localmente, sin servicio antifraude.

## Verificación

- `npm test` ejecuta Vitest, incluidas las pruebas de determinismo de las 38 ciudades y de persistencia con IndexedDB simulada.
- `npm run build` verifica los tipos y genera dist.
- Instala Chromium con `npx playwright install chromium` si falta. Con el servidor de desarrollo abierto, ejecuta `URL=http://localhost:5173 node tests/web.mjs` y `URL=http://localhost:5173 node tests/render.mjs`. Ajusta el puerto al que indique Vite.
- Con la compilación servida, ejecuta `URL=http://localhost:4173 OFFLINE=1 node tests/web.mjs`. Esta prueba espera el service worker, desactiva la conexión, recarga y prueba el tutorial, el mando simulado, el guardado, las descargas y el taller.

## Despliegue

El flujo .github/workflows/pages.yml se ejecuta en master y publica dist. El repositorio de destino necesita GitHub Pages con GitHub Actions como fuente y el dominio personalizado minimetro.alon.one con su DNS configurado. public/CNAME se incluye en la compilación. No se incluyen credenciales.
