# Tasks

Feature: #542

## 1. API

- [x] T1 Escribir las pruebas de municipio, provincia y nombre visible en la forma pública y en la ficha, sin otros datos del propietario. ref: Ficha con mapa y propietario · est: 2h · disc: qa
  - GIVEN una vivienda publicada ajena WHEN se ejecutan las pruebas THEN fallan porque falta el nombre
- [x] B1 Devolver `municipality`, `provinceCode` y `ownerName`, con contrato, política de seguridad y documentación, y verificar que pasan las pruebas de T1. ref: Ficha con mapa y propietario · est: 3h · disc: back
  - GIVEN la vivienda de Marcos WHEN otra persona pide su ficha THEN recibe su nombre visible y ningún contacto

## 2. App

- [x] T2 Escribir las pruebas del precio, el lugar y el acceso a la ficha en la tarjeta, y del precio en los matches. ref: Precio y lugar en cada tarjeta · est: 3h · disc: qa
  - GIVEN la tarjeta con «Tú recibes» WHEN se ejecutan las pruebas THEN fallan
- [x] F1 Mostrar el precio y el lugar en la tarjeta y en los matches y verificar que pasan las pruebas de T2. ref: Precio y lugar en cada tarjeta · est: 4h · disc: front
  - GIVEN una casa de 230.000 € en Alcalá WHEN veo su tarjeta THEN leo «230.000 €» y «Alcalá de Henares, Madrid»
- [x] T3 Escribir las pruebas del mapa y del propietario en la ficha. ref: Ficha con mapa y propietario · est: 2h · disc: qa
  - GIVEN la ficha con el plano esquemático WHEN se ejecutan las pruebas THEN fallan
- [x] F2 Añadir el mapa de Google y el propietario a la ficha y verificar que pasan las pruebas de T3. ref: Ficha con mapa y propietario · est: 4h · disc: front
  - GIVEN una vivienda que solo muestra su barrio WHEN abro su ficha THEN el mapa se centra en el barrio y lo avisa

## 3. Características de la casa

- [x] T4 Escribir las pruebas de las características nuevas en el esquema compartido, el alta y la ficha por apartados. ref: Características completas de la vivienda · est: 2h · disc: qa
  - GIVEN una casa con chimenea y calefacción de gas WHEN se ejecutan las pruebas THEN fallan porque no se admiten
- [x] F3 Añadir chimenea, armarios empotrados y energía de la calefacción al contrato, al alta y a la ficha, y verificar que pasan las pruebas de T4. ref: Características completas de la vivienda · est: 4h · disc: front
  - GIVEN una casa con garaje y calefacción de gas WHEN abro su ficha THEN leo los dos datos en su apartado
- [x] D1 Dar chimenea, armarios y energía de calefacción a las viviendas de prueba, con su comprobación en el catálogo. ref: Características completas de la vivienda · est: 1h · disc: qa
  - GIVEN los datos de prueba cargados WHEN abro fichas de las cuatro comunidades THEN hay casas con chimenea y de cada energía
