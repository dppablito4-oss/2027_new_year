# Nocturne 2027

Cuenta regresiva de Año Nuevo, fuegos artificiales en Canvas y dedicatorias con apertura inmediata o a medianoche en Lima (1 de enero de 2027, 05:00 UTC).

[Ver el sitio](https://2027newyear.sypablitodp.site/)

## Ejecutar en local

Desde la raíz, usa `python3 -m http.server 3000 --bind 127.0.0.1` y abre `http://127.0.0.1:3000/`. Los módulos ES necesitan HTTP. El sitio usa el proyecto configurado en `js/supabaseClient.js`, así que guardar cartas o enviar corazones desde esta vista escribe en la base configurada.

## Probar sin escribir en Supabase

Con Python 3 y Playwright instalados, ejecuta lo siguiente.

```sh
python3 -m playwright install chromium
python3 tests/browser.py
```

Si tienes Chromium del sistema, usa `CHROMIUM=/usr/bin/chromium python3 tests/browser.py`. La prueba intercepta las solicitudes de red, sirve los archivos locales y simula las respuestas del servidor y el reloj. Se prueba el formulario de tres pasos a 320, 390 y 1366 px, el regreso a pasos anteriores, la personalización y la lectura. También se comprueban la apertura, el reintento, el ensayo, la previsualización, la navegación, el foco, el movimiento reducido, las cartas consecutivas, la animación de texto largo y los corazones con respuesta tardía. Se verifica el enlace de WhatsApp sin enviar mensajes y se simula el portapapeles.

## Vista previa en WhatsApp y redes

Las etiquetas Open Graph y Twitter Cards están en el HTML inicial de `index.html`. Las rutas `#/...` comparten la portada porque el navegador no envía el fragmento al servidor. No se incluyen nombres ni contenido de las cartas en las etiquetas.

Para renovar la portada, reemplaza `og-2027.jpg` en la raíz por un JPEG de 1200 × 630 px y menos de 300 000 bytes. Incrementa `?v=1` a `?v=2` en `og:image` y `twitter:image`, y actualiza los dos textos alternativos si cambia la ilustración. GitHub Pages copia el archivo a la raíz del sitio. WhatsApp puede conservar en caché el HTML de enlaces ya compartidos. Para probar una URL nueva, añade la versión antes del fragmento, por ejemplo `https://2027newyear.sypablitodp.site/?v=2#/tu-enlace`.

## Publicación y datos

GitHub Pages publica los archivos estáticos de `main` mediante `.github/workflows/deploy-pages.yml`. El SQL se mantiene en `supabase/migrations/`. Estas migraciones actualizan la tabla existente `public.ny2027_dedications` del proyecto original.

1. Aplica `ny2027_dedication_api` para habilitar las funciones de lectura, creación y corazones.
2. Publica el cliente que usa las funciones y confirma el despliegue en GitHub Actions.
3. Aplica `ny2027_restrict_table` para retirar los permisos directos de lectura y escritura. Las pestañas con el cliente anterior necesitan recargar la página.
4. Aplica `ny2027_allow_dedication_rpcs` si la base comparte el control de acceso de la beta de Fontex. Habilita las rutas POST de creación y lectura de dedicatorias a través del control existente.
5. Aplica `ny2027_harden_quotas_and_beta_gate` para reiniciar cada cuota vencida de forma atómica sin bloquear a otros visitantes (limpiando cuotas vencidas en lotes acotados sin espera) y permitir explícitamente la ruta POST `rpc/ny2027_add_heart` junto a creación y lectura cuando exista el control de acceso de la beta de Fontex.

Para comprobar las funciones y los permisos, ejecuta el archivo completo `tests/dedications.sql` en el SQL Editor. Crea una carta temporal y revierte la transacción al terminar.

El SQL Editor de Supabase permite ejecutar los archivos en ese orden en otra copia del esquema original. Comprueba primero el historial de migraciones. Mantén `ny2027_private` fuera de los esquemas expuestos. El navegador solo necesita la clave publicable.

## Privacidad y límites

- Cada enlace `#/<slug>` da acceso a quien lo recibe. Antes de la fecha, el servidor publica los nombres, saludo previo, tema, horizonte y datos del reloj. Una vez abierta la carta, el enlace permite leer el contenido y los deseos. Comparte el enlace solo con sus destinatarios.
- La vista previa del autor usa la última creación en memoria en la misma pestaña. Recargar la página vuelve a consultar la fecha de apertura del servidor. El ensayo de 10 segundos está disponible en Inicio.
- La API limita la creación a 30 cartas por cada 10 minutos y los corazones a 5 por minuto y carta, por cuenta o dirección de red. Las redes compartidas pueden compartir cuota. El contador utiliza una huella del origen, reinicia cada cuota vencida de forma atómica por visitante y purga registros vencidos en lotes pequeños sin bloquear escrituras concurrentes. Depende de las cabeceras del proxy de Supabase.
- Las linternas se guardan en el navegador. Las cartas persisten en Supabase. Para retirar una carta, el administrador debe confirmar la solicitud del autor y localizar el registro por su enlace en el editor de tablas.
