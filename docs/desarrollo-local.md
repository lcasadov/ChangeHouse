# Desarrollo y pruebas en local

Todo ChangeHouse corre en el PC, sin Google Cloud:

- PostgreSQL con PostGIS y el almacenamiento de fotos simulado, en Docker;
- los emuladores de Firebase (Auth y Firestore);
- la API, la app y la landing.

## Requisitos

- Node 24 y pnpm 10 (`corepack enable`).
- Docker Desktop arrancado.
- Java 21 para los emuladores de Firebase.

## Arrancar en el PC

```bash
pnpm install
cp services/api/.env.example services/api/.env
cp apps/mobile/.env.example apps/mobile/.env
pnpm infra:up        # Docker: base de datos y almacenamiento de fotos
pnpm db:migrate
pnpm emulators       # en otra terminal: Auth, Firestore y Storage (consola en http://localhost:4000)
pnpm dev             # en otra terminal: API (8080), app web (8081) y landing (4321)
```

Abre la app en `http://localhost:8081`, o desde la web (`http://localhost:4321`) con el
botón **Entrar o crear cuenta** de la cabecera. Al publicar, ese botón solo aparece si
se define `PUBLIC_APP_URL`. Las direcciones del alta de viviendas son
de prueba, sin Google. Escribe una de estas y elige la sugerencia:

- en Madrid: «Malasaña», «Chamberí», «Alcalá» o «Getafe»;
- en Barcelona: «Eixample», «Gràcia» o «Sitges»;
- en Valencia: «Ruzafa», «Paterna» o «Gandia»;
- en Málaga: «Malagueta», «Marbella» o «Nerja».

El catálogo completo está en `packages/shared/src/fixture-places.ts`.

Los emuladores guardan sus datos en `.emulator-data/` al pararlos con **Ctrl+C** y
los recuperan al arrancar. Si los cierras de otra forma, se pierden las cuentas de
Auth pero los usuarios siguen en PostgreSQL. `pnpm seed:demo` repara las cuentas de
prueba; para las tuyas, borra la base de datos (`docker compose down -v`,
`pnpm infra:up` y `pnpm db:migrate`).

## Datos de prueba

Con todo arrancado, ejecuta:

```bash
pnpm seed:demo
```

La primera vez, ejecuta antes `pnpm build` (la semilla usa los lugares de prueba de
`packages/shared`) y ten conexión a internet: descarga 144 fotos de Pexels (unos
31 MB) a `.demo-photos/`, que no se versiona. Tarda unos minutos.

Crea, a través de la API real, 160 personas inventadas y un administrador: 40 en la
Comunidad de Madrid, 40 en Cataluña, 40 en la Comunitat Valenciana y 40 en Andalucía. Cada una tiene su vivienda publicada con cuatro fotos reales:
exterior, salón, cocina y dormitorio. Las fotos son 144, así que se repiten entre
viviendas en combinaciones distintas. Se puede repetir sin duplicar nada. Las
viviendas de prueba de una versión anterior, con dibujos, se actualizan solas.

Después completa **cada ciudad** de esos datos hasta 40 viviendas: 3.400 más, en 89
municipios. Las crea en bloque, directamente en PostgreSQL, y tarda menos de un minuto.

- Sus cuentas son el municipio sin espacios ni tildes y un número: `gandia1`,
  `alcaladehenares5`, `sansebastiandelosreyes12`… Ninguna tiene «me gusta».
- En cada ciudad, una de cada cuatro busca en las cuatro comunidades y a cualquier precio.
- Comparten los ficheros de las fotos con las cuentas escritas a mano. No borres fotos de
  una cuenta de prueba ni elimines la cuenta: dejarían de verse en las demás viviendas que
  las usan. Para probar esas dos cosas, date de alta con una cuenta nueva.

Para entrar, el email es `<cuenta>@demo.changehouse.test` y la contraseña de
todas, `demo-1234`. El administrador es `admin@demo.changehouse.test`.

La lista de las 160 cuentas con nombre propio está al final, en «Cuentas de
prueba».

Las que están «Sin «me gusta»» no lo han dado ni recibido: úsalas para probar a
mano. Cada persona busca en toda su comunidad y en una, dos o las tres restantes, a
un precio de hasta 150.000 € más o menos que el de su casa. Quién busca dónde está en
`scripts/demo/catalog.mjs` (`wants`).

En **Explorar** salen todas las casas que cumplen lo que busca cada cuenta. Primero van las
de dueños que buscan una como la tuya; en el resto, la tarjeta avisa de que tu casa no
encaja, pero puedes darle «me gusta» igual: si te lo devuelven, hay match.

Estas personas buscan a cualquier precio, también en Madrid, así que una casa cara encaja
con ellas:

| Comunidad | Cuentas |
| --- | --- |
| Comunidad de Madrid | `adrian`, `alba`, `alicia`, `alvaro`, `beatriz`, `blanca`, `bruno` |
| Cataluña | `agnes`, `albert`, `arlet`, `berta`, `blai`, `esteve`, `gemma` |
| Comunitat Valenciana | `adela`, `aitana`, `angela`, `batiste`, `boro`, `carles`, `fani` |
| Andalucía | `alejandra`, `araceli`, `candela`, `cayetana`, `encarna`, `fatima`, `gloria` |

## Pruebas manuales

Para hacer de dos personas a la vez, usa dos navegadores, o uno normal y otro en
modo incógnito, o el PC y el móvil.

### 1. Match directo (una sola cuenta)

1. Entra como `yo@…`. En **Explorar** verás casas de las cuatro comunidades con fotos, su
   precio, su municipio y su provincia. **Ver ficha completa** abre el mapa, el propietario y todas las
   características.
2. Quita las zonas y deja solo «Comunidad de Madrid» y «Cataluña» (mira la prueba 3). En el
   filtro **Tipo**, elige «Ático» y pulsa **Me gusta** en la casa de Lucía
   (Chamberí) o de Oriol (Sarrià). Como ya te lo habían dado, aparece «¡Tenéis un
   match!». Repite con el «Dúplex» de Carmen o el «Adosado» de Marcos.
3. En **Matches**, abre el match. Comprueba que ves la otra vivienda y que tu
   vivienda aparece en el intercambio.
4. Pulsa **Confirmar interés**. Para que el match quede confirmado tiene que
   confirmar también Lucía: entra como `lucia@…` en el otro navegador.
5. **Abrir chat**: envía mensajes de texto y una imagen desde los dos lados.
   Comprueba que llegan al momento y que no salen duplicados.
6. Activa **Compartir mi teléfono en este match** (antes ponlo en **Perfil**).
   Comprueba que Lucía lo ve, y que deja de verlo cuando lo desactivas.
7. Pulsa **Retirarme** en el match de Marcos o de Carmen y comprueba que desaparece
   para las dos partes.

### 2. Match entre dos personas (dos navegadores)

1. Navegador A: `yo@…`. Navegador B: `javier@…`.
2. En A, filtra por el tipo «Estudio» y da **Me gusta** a la casa de Javier. Todavía
   no hay match («Me gusta enviado»).
3. En B, Javier filtra por el tipo «Piso» y da **Me gusta** a tu casa. Aparece
   «¡Tenéis un match!» y el match sale en **Matches** de las dos cuentas.
4. Prueba también **Descartar** y **Deshacer** con Elena o Pablo.
5. El límite es de 10 «me gusta» al día por persona. Si lo agotas, recibirás el aviso
   del límite.

### 3. Buscar por comunidad, provincia o municipio

1. Como `yo@…`, en **Explorar**, quita las zonas elegidas tocándolas: sin ninguna, buscas en toda España.
2. Abre **Comunidad o provincia**, elige «Comunitat Valenciana» y **Toda la comunidad**.
   Verás viviendas de Alicante, Castellón y Valencia.
3. Ábrelo otra vez, entra en «Comunitat Valenciana» → «Alicante» y marca «Benidorm»: la zona
   se queda solo en ese municipio.
4. En la barra, escribe «c. madrid» y elige «Comunidad de Madrid»: se suma a la anterior.

### 4. Alta de una vivienda tuya con fotos

1. Como `yo@…`, ve a **Mis casas** → **Añadir otra casa**. En la dirección escribe
   «Retiro» y elige la sugerencia.
2. Rellena los datos y pulsa **Añadir fotos**: sube al menos 3 fotos tuyas, de la
   galería en el móvil o de un archivo en el PC.
3. Pulsa **Publicar**. La casa queda «Publicada» al momento, sin esperar a un
   administrador.
4. Con la casa publicada, **Pausar** la oculta de Explorar para los demás.

### 5. Seguridad y moderación

1. En Explorar, **Denuncia** la casa de una persona de prueba. La casa se retira
   de Explorar al momento y queda «En revisión» para su propietario.
2. Como `admin@…`, en **Administración**, la casa aparece en la cola: apruébala
   para que vuelva a publicarse o recházala con un motivo.
3. En un match o en Explorar, **Denunciar** a Pablo y luego **Bloquear** a Pablo. Ya
   no os veis.
4. Como `admin@…`, en **Administración**, revisa la denuncia y usa **Suspender o
   reactivar** con Pablo.
5. Entra como `pablo@…`: verás la pantalla de cuenta suspendida.
6. En **Perfil** de cualquier cuenta, descarga tus datos y elimina la cuenta. Lo
   mejor es hacerlo con una cuenta nueva, no con las de prueba.

Para volver al estado inicial:

1. Para los emuladores.
2. Ejecuta `docker compose down -v` y borra `.emulator-data/`.
3. Ejecuta `pnpm infra:up` y `pnpm db:migrate`.
4. Arranca los emuladores y ejecuta `pnpm seed:demo`.

### Fotografías de las secciones, la app y las casas de prueba

Son fotos reales de Pexels, sin personas. Su licencia
(https://www.pexels.com/license/) permite el uso comercial sin atribución.

Las de las casas de prueba no se versionan: sus identificadores están en
`scripts/demo/catalog.mjs` (`photos`) y su página es
`https://www.pexels.com/photo/<identificador>/`.

Las de las secciones de la web (`apps/landing/public/media/`) y las de ambiente de
la app (`apps/mobile/assets/ambient/`) sí:

| Fichero | Dónde | Página de origen |
| --- | --- | --- |
| `paso-publicar.jpg` | Web | https://www.pexels.com/photo/19866628/ |
| `paso-me-gusta.jpg` | Web | https://www.pexels.com/photo/4846097/ |
| `paso-cambio.jpg` | Web | https://www.pexels.com/photo/14286287/ |
| `cadenas.jpg` | Web | https://www.pexels.com/photo/26859066/ |
| `lista-espera.jpg` | Web | https://www.pexels.com/photo/16934110/ |
| `bienvenida-1.jpg` | App | https://www.pexels.com/photo/28586234/ |
| `bienvenida-2.jpg` | App | https://www.pexels.com/photo/30268473/ |
| `bienvenida-3.jpg` | App | https://www.pexels.com/photo/19075389/ |
| `acceso.jpg` | App | https://www.pexels.com/photo/8082242/ |
| `vacio-explorar.jpg` | App | https://www.pexels.com/photo/27397579/ |
| `vacio-matches.jpg` | App | https://www.pexels.com/photo/5490356/ |
| `vacio-casas.jpg` | App | https://www.pexels.com/photo/27935721/ |

Para cambiar una, edita su identificador en `scripts/media/generate.mjs` y ejecuta:

```bash
pnpm media:generate
```

### Fotografías de la portada

El recorrido de la portada usa cinco fotografías reales de Pexels, en
`apps/landing/public/media/viaje/`. Su licencia
(https://www.pexels.com/license/) permite el uso comercial sin atribución. Son
imágenes de ejemplo y la portada lo avisa.

| Fichero    | Qué se ve                     | Página de origen                       |
| ---------- | ----------------------------- | -------------------------------------- |
| `salon`    | Tu salón                      | https://www.pexels.com/photo/8134818/  |
| `chimenea` | La chimenea junto al ventanal | https://www.pexels.com/photo/8134753/  |
| `jardin`   | El jardín con piscina         | https://www.pexels.com/photo/8134849/  |
| `enfrente` | La casa de enfrente           | https://www.pexels.com/photo/7587882/  |
| `salon2`   | Su salón                      | https://www.pexels.com/photo/36710315/ |

Cada una se sirve a 1600 y 1920 px. Los originales no se versionan. Para cambiar
una foto, reúne en una carpeta los **cinco** originales (el comando los regenera
todos) a 2400 px de ancho, con el nombre de la tabla y en `.jpg`, y ejecuta:

```bash
pnpm media:journey <carpeta de los originales>
```

El relieve de cada foto (qué está cerca y qué está lejos) se describe a mano en
`apps/landing/src/lib/journey/photos.ts`: si cambias una foto, hay que rehacer
el suyo.

### Hacerte admin

Regístrate en la app y ejecuta:

```bash
pnpm admin:grant tu@email.com
```

Cierra la app y vuelve a abrirla para ver la pestaña «Administración».

## Probar en tu móvil (misma Wi-Fi)

La app usa el SDK de Firebase para JavaScript, así que funciona en **Expo Go**,
que es gratis en App Store y Google Play. Expo Go debe ser compatible con el SDK 58.

1. Apunta los `.env` a la IP del PC en la Wi-Fi:

   ```bash
   pnpm lan:env               # detecta la IP; o pnpm lan:env 192.168.1.40
   ```

   Rellena la IP en estos ficheros:
   - `apps/mobile/.env`: URL de la API, enlaces legales y emuladores de Auth y
     Firestore;
   - `services/api/.env`: `FAKE_GCS_HOST`;
   - `.env` de la raíz: `FAKE_GCS_PUBLIC_HOST`, el host con el que el
     almacenamiento publica las fotos.

2. Reinicia lo que lee esos valores: `pnpm infra:up`, `pnpm emulators` y
   `pnpm dev`.
3. Escanea el QR que muestra `pnpm dev` (Expo): en Android, con Expo Go; en
   iPhone, con la cámara.

Para volver a usar solo el PC: `pnpm lan:env --reset`, y reinicia igual.

### Si el móvil no conecta

- El móvil y el PC deben estar en la **misma red**, sin el aislamiento de
  clientes de algunas Wi-Fi de invitados.
- El **cortafuegos de Windows** debe permitir los puertos. Ejecuta en
  PowerShell como administrador:

  ```powershell
  New-NetFirewallRule -DisplayName "ChangeHouse local" -Direction Inbound -Protocol TCP -LocalPort 8080,8081,8085,9099,4321,4443,4000 -Action Allow -Profile Private
  ```

  La red Wi-Fi debe estar marcada como **privada** en Windows.

- Comprueba desde el navegador del móvil que la API responde: `http://<IP>:8080/v1/me`
  debe devolver un error 401 en JSON (sin sesión). Si no carga, el problema es la red o el cortafuegos.

### Qué no funciona en Expo Go

- **Avisos push**: Expo Go no los admite en Android. El resto de la app sí
  funciona.
- **Acceso con Google y con Apple**: necesitan identificadores reales. En local
  usa email y contraseña.

## Probar como lo haría alguien de fuera

- **E2E de la app web**: `pnpm --filter @changehouse/mobile test:e2e`. Levanta
  su propio entorno con una base de datos aparte, `changehouse_e2e`.
- **E2E de la landing**: `pnpm --filter @changehouse/landing test:e2e`.

## Cuentas de prueba

### Comunidad de Madrid

| Cuenta | Provincia | Vivienda | Valor | Estado |
| --- | --- | --- | --- | --- |
| `yo` | Madrid | Piso en Malasaña (Madrid) | 240.000 € | Tu cuenta |
| `lucia` | Madrid | Ático en Chamberí (Madrid) | 260.000 € | Te ha dado «me gusta» |
| `marcos` | Madrid | Adosado en Centro histórico (Alcalá de Henares) | 230.000 € | Te ha dado «me gusta» |
| `carmen` | Madrid | Dúplex en Retiro (Madrid) | 250.000 € | Te ha dado «me gusta» |
| `javier` | Madrid | Estudio en Lavapiés (Madrid) | 185.000 € | Sin «me gusta» |
| `elena` | Madrid | Chalet en Getafe Centro | 320.000 € | Sin «me gusta» |
| `pablo` | Madrid | Bajo en Chamartín (Madrid) | 225.000 € | Sin «me gusta» |
| `nuria` | Madrid | Piso en Valdelasfuentes (Alcobendas) | 275.000 € | Match con otra persona |
| `hugo` | Madrid | Piso en Móstoles Centro | 195.000 € | Match con otra persona |
| `adrian` | Madrid | Piso en Conde Duque (Madrid) | 205.000 € | Sin «me gusta» |
| `alba` | Madrid | Adosado en La Latina (Madrid) | 267.000 € | Sin «me gusta» |
| `alicia` | Madrid | Ático en Salamanca (Madrid) | 274.000 € | Sin «me gusta» |
| `alvaro` | Madrid | Bajo en Arganzuela (Madrid) | 202.000 € | Sin «me gusta» |
| `beatriz` | Madrid | Dúplex en Usera (Madrid) | 276.000 € | Sin «me gusta» |
| `blanca` | Madrid | Chalet en Tetuán (Madrid) | 300.000 € | Sin «me gusta» |
| `bruno` | Madrid | Estudio en Hortaleza (Madrid) | 192.000 € | Sin «me gusta» |
| `carlos` | Madrid | Piso en Moratalaz (Madrid) | 254.000 € | Sin «me gusta» |
| `celia` | Madrid | Piso en Puente de Vallecas (Madrid) | 212.000 € | Sin «me gusta» |
| `cesar` | Madrid | Adosado en Sanchinarro (Madrid) | 286.000 € | Sin «me gusta» |
| `clemente` | Madrid | Ático en Carabanchel (Madrid) | 250.000 € | Sin «me gusta» |
| `daniela` | Madrid | Bajo en Aluche (Madrid) | 207.000 € | Sin «me gusta» |
| `diego` | Madrid | Dúplex en Móstoles Sur | 269.000 € | Sin «me gusta» |
| `emma` | Madrid | Chalet en Fuenlabrada Centro | 307.000 € | Sin «me gusta» |
| `esther` | Madrid | Estudio en Loranca (Fuenlabrada) | 211.000 € | Sin «me gusta» |
| `fabio` | Madrid | Piso en Leganés Centro | 230.000 € | Sin «me gusta» |
| `felix` | Madrid | Piso en Leganés Norte | 217.000 € | Sin «me gusta» |
| `gema` | Madrid | Adosado en Sector III (Getafe) | 279.000 € | Sin «me gusta» |
| `gonzalo` | Madrid | Ático en Alcorcón Centro | 257.000 € | Sin «me gusta» |
| `irene` | Madrid | Bajo en Parque de Lisboa (Alcorcón) | 226.000 € | Sin «me gusta» |
| `ivan` | Madrid | Dúplex en Torrejón Centro | 245.000 € | Sin «me gusta» |
| `julia` | Madrid | Chalet en Parque Cataluña (Torrejón de Ardoz) | 312.000 € | Sin «me gusta» |
| `leo` | Madrid | Estudio en Alcobendas Centro | 204.000 € | Sin «me gusta» |
| `lidia` | Madrid | Piso en Sanse Centro | 237.000 € | Sin «me gusta» |
| `lorena` | Madrid | Piso en Dehesa Vieja (San Sebastián de los Reyes) | 236.000 € | Sin «me gusta» |
| `mario` | Madrid | Adosado en Las Rozas Centro | 255.000 € | Sin «me gusta» |
| `marina` | Madrid | Ático en Las Matas | 262.000 € | Sin «me gusta» |
| `miriam` | Madrid | Bajo en Pozuelo Pueblo | 219.000 € | Sin «me gusta» |
| `noelia` | Madrid | Dúplex en Rivas Urbanizaciones (Rivas-Vaciamadrid) | 252.000 € | Sin «me gusta» |
| `olga` | Madrid | Chalet en Rivas Centro (Rivas-Vaciamadrid) | 331.000 € | Sin «me gusta» |
| `oscar` | Madrid | Estudio en Majadahonda Centro | 180.000 € | Sin «me gusta» |

### Cataluña

| Cuenta | Provincia | Vivienda | Valor | Estado |
| --- | --- | --- | --- | --- |
| `montse` | Barcelona | Piso en Eixample (Barcelona) | 310.000 € | Match contigo |
| `jordi` | Barcelona | Piso en Gràcia (Barcelona) | 265.000 € | Match con otra persona |
| `laia` | Barcelona | Dúplex en Poblenou (Barcelona) | 295.000 € | Match con otra persona |
| `oriol` | Barcelona | Ático en Sarrià (Barcelona) | 325.000 € | Te ha dado «me gusta» |
| `neus` | Barcelona | Estudio en La Barceloneta (Barcelona) | 200.000 € | Cadena de tres contigo |
| `pere` | Barcelona | Piso en L'Hospitalet Centro | 190.000 € | Match con otra persona |
| `marta` | Barcelona | Piso en Badalona Centro | 215.000 € | Sin «me gusta» |
| `arnau` | Barcelona | Chalet en Sant Cugat Centro | 330.000 € | Sin «me gusta» |
| `clara` | Barcelona | Adosado en Sitges Centro | 300.000 € | Sin «me gusta» |
| `aina` | Barcelona | Piso en Sant Antoni (Barcelona) | 242.000 € | Sin «me gusta» |
| `albert` | Barcelona | Piso en Poble-sec (Barcelona) | 229.000 € | Sin «me gusta» |
| `agnes` | Barcelona | Adosado en Horta (Barcelona) | 262.000 € | Sin «me gusta» |
| `anna` | Barcelona | Ático en Sants (Barcelona) | 281.000 € | Sin «me gusta» |
| `arlet` | Barcelona | Bajo en Terrassa Centro | 195.000 € | Sin «me gusta» |
| `berta` | Barcelona | Dúplex en Sabadell Centro | 257.000 € | Sin «me gusta» |
| `biel` | Barcelona | Chalet en Mataró Centro | 324.000 € | Sin «me gusta» |
| `blai` | Barcelona | Estudio en Castelldefels Centro | 187.000 € | Sin «me gusta» |
| `carla` | Girona | Piso en Mercadal (Girona) | 261.000 € | Sin «me gusta» |
| `cesc` | Girona | Piso en Barri Vell (Girona) | 205.000 € | Sin «me gusta» |
| `didac` | Girona | Adosado en Figueres Centro | 267.000 € | Sin «me gusta» |
| `esteve` | Girona | Ático en Blanes Centro | 274.000 € | Sin «me gusta» |
| `eudald` | Girona | Bajo en Lloret Centro | 202.000 € | Sin «me gusta» |
| `ferran` | Girona | Dúplex en Roses Centro | 276.000 € | Sin «me gusta» |
| `gemma` | Girona | Chalet en Olot Centro | 300.000 € | Sin «me gusta» |
| `gerard` | Girona | Estudio en Parc Nou (Olot) | 192.000 € | Sin «me gusta» |
| `guillem` | Lleida | Piso en Lleida Centro | 254.000 € | Sin «me gusta» |
| `helena` | Lleida | Piso en Cappont (Lleida) | 212.000 € | Sin «me gusta» |
| `iolanda` | Lleida | Adosado en Ronda (Lleida) | 286.000 € | Sin «me gusta» |
| `ivet` | Lleida | Ático en Balaguer Centro | 250.000 € | Sin «me gusta» |
| `jana` | Lleida | Bajo en Eixample de Balaguer | 207.000 € | Sin «me gusta» |
| `joan` | Lleida | Dúplex en Tàrrega Centro | 269.000 € | Sin «me gusta» |
| `judit` | Lleida | Chalet en La Seu Centro | 307.000 € | Sin «me gusta» |
| `joaquima` | Tarragona | Estudio en Eixample de Tarragona | 211.000 € | Sin «me gusta» |
| `lluc` | Tarragona | Piso en Part Alta (Tarragona) | 230.000 € | Sin «me gusta» |
| `mireia` | Tarragona | Piso en Reus Centro | 217.000 € | Sin «me gusta» |
| `marti` | Tarragona | Adosado en Reus Sud | 279.000 € | Sin «me gusta» |
| `maria` | Tarragona | Ático en Salou Centro | 257.000 € | Sin «me gusta» |
| `meritxell` | Tarragona | Bajo en Cambrils Port | 226.000 € | Sin «me gusta» |
| `miquel` | Tarragona | Dúplex en El Vendrell Centro | 245.000 € | Sin «me gusta» |
| `mariona` | Tarragona | Chalet en Tortosa Centro | 312.000 € | Sin «me gusta» |

### Comunitat Valenciana

| Cuenta | Provincia | Vivienda | Valor | Estado |
| --- | --- | --- | --- | --- |
| `vicent` | Valencia | Piso en Ruzafa (Valencia) | 235.000 € | Match con otra persona |
| `amparo` | Valencia | Estudio en El Carmen (Valencia) | 185.000 € | Match con otra persona |
| `ximo` | Valencia | Piso en Benimaclet (Valencia) | 198.000 € | Te ha dado «me gusta» |
| `empar` | Valencia | Bajo en El Cabanyal (Valencia) | 205.000 € | Sin «me gusta» |
| `sergi` | Valencia | Ático en Penya-roja (Valencia) | 315.000 € | Sin «me gusta» |
| `teresa` | Valencia | Chalet en Paterna Centro | 328.000 € | Sin «me gusta» |
| `raul` | Valencia | Adosado en Torrent Centro | 220.000 € | Sin «me gusta» |
| `ines` | Valencia | Piso en Playa de Gandia | 188.000 € | Sin «me gusta» |
| `andreu` | Valencia | Dúplex en Sagunto Centro | 245.000 € | Sin «me gusta» |
| `adela` | Valencia | Estudio en Patraix (Valencia) | 204.000 € | Sin «me gusta» |
| `aitana` | Valencia | Piso en Campanar (Valencia) | 237.000 € | Sin «me gusta» |
| `alfons` | Valencia | Piso en Alzira Centro | 236.000 € | Sin «me gusta» |
| `angela` | Valencia | Adosado en Cullera Centro | 255.000 € | Sin «me gusta» |
| `batiste` | Valencia | Ático en Xàtiva Centro | 262.000 € | Sin «me gusta» |
| `begona` | Alicante | Bajo en Alicante Centro | 219.000 € | Sin «me gusta» |
| `boro` | Alicante | Dúplex en San Blas (Alicante) | 252.000 € | Sin «me gusta» |
| `carles` | Alicante | Chalet en Playa de San Juan (Alicante) | 331.000 € | Sin «me gusta» |
| `consuelo` | Alicante | Estudio en Elche Centro | 180.000 € | Sin «me gusta» |
| `desiree` | Alicante | Piso en Altabix (Elche) | 242.000 € | Sin «me gusta» |
| `eloi` | Alicante | Piso en Torrevieja Centro | 229.000 € | Sin «me gusta» |
| `enric` | Alicante | Adosado en La Mata (Torrevieja) | 262.000 € | Sin «me gusta» |
| `ernest` | Alicante | Ático en Orihuela Centro | 281.000 € | Sin «me gusta» |
| `fani` | Alicante | Bajo en Benidorm Centro | 195.000 € | Sin «me gusta» |
| `ferrante` | Alicante | Dúplex en Rincón de Loix (Benidorm) | 257.000 € | Sin «me gusta» |
| `gabriel` | Alicante | Chalet en Alcoy Centro | 324.000 € | Sin «me gusta» |
| `isabel` | Alicante | Estudio en Dénia Centro | 187.000 € | Sin «me gusta» |
| `jaume` | Alicante | Piso en Baix la Mar (Dénia) | 261.000 € | Sin «me gusta» |
| `joana` | Alicante | Piso en Xàbia Pueblo | 205.000 € | Sin «me gusta» |
| `joaquim` | Castellón | Adosado en Castellón Centro | 267.000 € | Sin «me gusta» |
| `josefa` | Castellón | Ático en El Grao (Castellón de la Plana) | 274.000 € | Sin «me gusta» |
| `lledo` | Castellón | Bajo en Rafalafena (Castellón de la Plana) | 202.000 € | Sin «me gusta» |
| `llucia` | Castellón | Dúplex en Vila-real Centro | 276.000 € | Sin «me gusta» |
| `marc` | Castellón | Chalet en Burriana Centro | 300.000 € | Sin «me gusta» |
| `mercedes` | Castellón | Estudio en Benicàssim Centro | 192.000 € | Sin «me gusta» |
| `nela` | Castellón | Piso en Heliópolis (Benicàssim) | 254.000 € | Sin «me gusta» |
| `nando` | Castellón | Piso en Casco antiguo (Peñíscola) | 212.000 € | Sin «me gusta» |
| `pasqual` | Castellón | Adosado en Playa Norte (Peñíscola) | 286.000 € | Sin «me gusta» |
| `pau` | Castellón | Ático en Vinaròs Centro | 250.000 € | Sin «me gusta» |
| `quim` | Castellón | Bajo en Fora Forat (Vinaròs) | 207.000 € | Sin «me gusta» |
| `remei` | Castellón | Dúplex en El Puerto (Burriana) | 269.000 € | Sin «me gusta» |

### Andalucía

| Cuenta | Provincia | Vivienda | Valor | Estado |
| --- | --- | --- | --- | --- |
| `rocio` | Málaga | Piso en Centro de Málaga | 255.000 € | Match contigo |
| `antonio` | Málaga | Piso en La Malagueta (Málaga) | 290.000 € | Match con otra persona |
| `curro` | Málaga | Bajo en Pedregalejo (Málaga) | 210.000 € | Cadena de tres contigo |
| `lola` | Málaga | Piso en Teatinos (Málaga) | 200.000 € | Match con otra persona |
| `remedios` | Málaga | Chalet en Marbella Centro | 330.000 € | Te ha dado «me gusta» |
| `paco` | Málaga | Ático en Fuengirola Centro | 240.000 € | Match con otra persona |
| `pilar` | Málaga | Adosado en Benalmádena Pueblo | 285.000 € | Sin «me gusta» |
| `dani` | Málaga | Dúplex en Nerja Centro | 230.000 € | Sin «me gusta» |
| `salud` | Málaga | Casa en Mijas Pueblo | 205.000 € | Sin «me gusta» |
| `alejandra` | Málaga | Chalet en Torremolinos Centro | 307.000 € | Sin «me gusta» |
| `angeles` | Málaga | Estudio en Estepona Centro | 211.000 € | Sin «me gusta» |
| `araceli` | Málaga | Piso en Ronda Centro | 230.000 € | Sin «me gusta» |
| `bartolome` | Sevilla | Piso en Triana (Sevilla) | 217.000 € | Sin «me gusta» |
| `borja` | Sevilla | Adosado en Nervión (Sevilla) | 279.000 € | Sin «me gusta» |
| `candela` | Sevilla | Ático en Macarena (Sevilla) | 257.000 € | Sin «me gusta» |
| `cayetana` | Sevilla | Bajo en Los Remedios (Sevilla) | 226.000 € | Sin «me gusta» |
| `cristobal` | Sevilla | Dúplex en Sevilla Este | 245.000 € | Sin «me gusta» |
| `dolores` | Sevilla | Chalet en Dos Hermanas Centro | 312.000 € | Sin «me gusta» |
| `encarna` | Sevilla | Estudio en Alcalá Centro | 204.000 € | Sin «me gusta» |
| `estrella` | Sevilla | Piso en Utrera Centro | 237.000 € | Sin «me gusta» |
| `fali` | Sevilla | Piso en Mairena Centro | 236.000 € | Sin «me gusta» |
| `fatima` | Granada | Adosado en Realejo (Granada) | 255.000 € | Sin «me gusta» |
| `fernando` | Granada | Ático en Albaicín (Granada) | 262.000 € | Sin «me gusta» |
| `francisco` | Granada | Bajo en Zaidín (Granada) | 219.000 € | Sin «me gusta» |
| `gloria` | Granada | Dúplex en Motril Centro | 252.000 € | Sin «me gusta» |
| `inmaculada` | Granada | Chalet en Almuñécar Centro | 331.000 € | Sin «me gusta» |
| `jacinto` | Granada | Estudio en Armilla Centro | 180.000 € | Sin «me gusta» |
| `jose` | Cádiz | Piso en El Mentidero (Cádiz) | 242.000 € | Sin «me gusta» |
| `juana` | Cádiz | Piso en La Viña (Cádiz) | 229.000 € | Sin «me gusta» |
| `macarena` | Cádiz | Adosado en Jerez Centro | 262.000 € | Sin «me gusta» |
| `manuel` | Cádiz | Ático en El Puerto Centro | 281.000 € | Sin «me gusta» |
| `manuela` | Cádiz | Bajo en Chiclana Centro | 195.000 € | Sin «me gusta» |
| `maribel` | Cádiz | Dúplex en Tarifa Centro | 257.000 € | Sin «me gusta» |
| `milagros` | Córdoba | Chalet en Axerquía (Córdoba) | 324.000 € | Sin «me gusta» |
| `paloma` | Córdoba | Estudio en Ciudad Jardín (Córdoba) | 187.000 € | Sin «me gusta» |
| `perico` | Córdoba | Piso en El Brillante (Córdoba) | 261.000 € | Sin «me gusta» |
| `rafael` | Córdoba | Piso en Lucena Centro | 205.000 € | Sin «me gusta» |
| `reyes` | Almería | Adosado en Almería Centro | 267.000 € | Sin «me gusta» |
| `triana` | Huelva | Ático en Huelva Centro | 274.000 € | Sin «me gusta» |
| `yolanda` | Jaén | Bajo en Úbeda Centro | 202.000 € | Sin «me gusta» |
