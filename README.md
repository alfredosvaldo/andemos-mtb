# Andemos MTB

Sitio de una página en HTML, CSS y JavaScript, sin instalación ni compilación. Para verlo en tu computador: `python3 -m http.server` y abre `http://localhost:8000`.

## Videos
Todo el material es de clases de Andemos. En computador cada película es un tríptico de tres tomas verticales; en teléfono es una sola toma vertical.

| Archivo en `media/` | Dónde aparece |
|---|---|
| `hero`, `hero-m` | Portada |
| `peques-m`, `ninos-m`, `salto.jpg` | Peques, Niños y jóvenes |
| `adultos`, `adultos-m` | Adultos y familias |
| `ruta`, `ruta-m` | La ruta: 4 tomas de 3 s exactos (posición, curvas, saltos, sendero) |
| `final`, `final-m` | Cierre |
| `transporte.jpg`, `grupo.jpg` | Dónde y cuándo, Familias |

Para cambiar una película, reemplaza el `.mp4` y su `.jpg` (primer cuadro) con el mismo nombre. Horizontal: 1600×948. Vertical: 576×1024. `ruta` avanza con el scroll y necesita cuadros clave frecuentes (`-g 8 -keyint_min 8 -sc_threshold 0` en ffmpeg).

Graba en 4K, 60 cuadros por segundo, y pide los archivos originales: WhatsApp les baja mucho la calidad.

## Prueba automática
Recorre el sitio como un visitante en iPhone, Android, iPad y computador (Safari y Chrome):
`npm i --no-save playwright && npx playwright install chromium webkit && node test/e2e.mjs`

## Publicación
Vive en https://clasesdebici.cl (Cloudflare, plan gratis). Cada push a `main` se publica solo; `wrangler.jsonc` tiene la configuración y `.assetsignore` la lista de archivos que se publican. DNS: NIC Chile apunta a Cloudflare.

## Pendiente
1. Guardar la autorización escrita de los apoderados (permiso confirmado el 21-12-2026).
2. Confirmar precios y horarios 2027 (el sitio dice 2026: en `index.html`, textos y datos `ld+json`).
3. Confirmar que las opiniones son reales y que sus autores autorizan publicarlas.
4. Redirigir el sitio anterior en Netlify a clasesdebici.cl, para no competir con él mismo en Google.
5. Crear el Perfil de Empresa en Google y pedir reseñas ahí. Search Console ya está registrado (sitemap enviado el 29-12-2026); la etiqueta `google-site-verification` de `index.html` no se debe borrar.
6. Agregar una dirección o comuna base en los datos `ld+json` cuando exista.

## Créditos
- Tipografías: Tektur (títulos) y Montserrat (textos, la secundaria del manual), SIL Open Font License.
- El manual pide Triakis para títulos, pero su versión gratuita es solo para uso personal. Si Andemos tiene la licencia web, copiar el archivo a `fonts/` y cambiar la primera línea de `style.css`.
- Colores (fondo grafito, menta como acento), huella y logo: manual de marca, MENTA Agencia Creativa, 2023. Los videos y fotos van en su color real, a diferencia del manual (B/N o petróleo).
- `v1/`: primer borrador, antes de aplicar el manual. No se publica en clasesdebici.cl.
