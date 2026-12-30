# Creaciones Soledad

Catálogo con precios. La clienta elige talla y color, y el pedido llega escrito por WhatsApp.

Página: https://ivanxgallo.github.io/creaciones-soledad/

## Agregar una prenda

1. Abre el [formulario de prenda nueva](https://github.com/ivanxgallo/creaciones-soledad/issues/new?template=prenda.yml) en el navegador, con tu sesión de GitHub iniciada. Conviene guardarlo en la pantalla de inicio del celular.
2. Adjunta las fotos y completa nombre, precio, tipo y tallas. Lo demás es opcional.
3. Envía el formulario. La prenda aparece en un par de minutos. Si algo no se entiende, recibes un comentario que dice qué corregir.

Cada prenda queda en la pestaña **Issues**:

| Para | Haz esto |
|---|---|
| Cambiar precio, tallas o fotos | Edita el formulario |
| Marcarla agotada | Edita y cambia `Disponible` por `Agotada` |
| Sacarla de la página | Cierra el formulario (**Close issue**) |
| Volver a ponerla | Reábrelo |

Al editar, no cambies los títulos que empiezan con `###`.

Las prendas de ejemplo desaparecen solas cuando agregas la primera de verdad.

## WhatsApp, dirección y horario

Están en `config.json`. El número va con código de país, por ejemplo `"56912345678"`. Mientras esté vacío, WhatsApp pregunta a quién enviar el pedido, lo que sirve para probar.

## Puesta en marcha

En **Settings > Pages**, elige **GitHub Actions** en *Source*. Después, en **Actions > Publicar página**, toca **Run workflow**.

## Banner

Es opcional. Sube una foto horizontal a `fotos/`, por ejemplo `banner.jpg`, y en `config.json` pon `"banner": "fotos/banner.jpg"`. Aparece bajo el logo.

## Dominio propio

Al cambiar de dirección, actualiza la de `og:image` en `index.html`. Es la imagen que se ve al compartir el link por WhatsApp.

## Fotos

De frente, prenda completa, fondo liso y en vertical. Se achican y se les borra la ubicación antes de publicarlas en la página. El archivo original queda adjunto al formulario, que es público.

## Verlo en el computador

`python3 -m http.server` y abre http://localhost:8000

Las fuentes Crimson Pro y Figtree se usan bajo las licencias incluidas en `fuentes/`.
