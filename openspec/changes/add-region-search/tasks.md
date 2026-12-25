# Tasks

Feature: #520

## 1. API

- [x] T1 Escribir las pruebas del catálogo de provincias, la provincia de una dirección, las preferencias por provincia y el descubrimiento en los dos sentidos. ref: Viviendas de la provincia buscada · est: 3h · disc: qa
  - GIVEN la búsqueda por municipio y radio WHEN se ejecutan las pruebas de provincia THEN fallan
- [x] B1 Añadir el catálogo, la provincia de la vivienda y las provincias de las preferencias en el contrato, el dominio, la persistencia y la migración, y verificar que pasan las pruebas de T1. ref: Viviendas de la provincia buscada · est: 5h · disc: back
  - GIVEN una vivienda en Sevilla WHEN busco en la provincia de Sevilla THEN aparece

## 2. App

- [x] T2 Escribir las pruebas del recorrido comunidad, provincia y municipio, de las sugerencias y de los resúmenes. ref: Búsqueda por comunidad autónoma, provincia y municipio · est: 2h · disc: qa
  - GIVEN la app sin el recorrido WHEN se ejecutan las pruebas THEN fallan
- [x] F1 Añadir el recorrido en el primer uso, la hoja y «Explorar», y las comunidades y provincias en la barra, y verificar que pasan las pruebas de T2. ref: Búsqueda por comunidad autónoma, provincia y municipio · est: 5h · disc: front
  - GIVEN «Explorar» WHEN elijo «Cataluña» entera THEN veo viviendas de sus cuatro provincias

## 3. Datos de prueba

- [x] T3 Escribir las pruebas del catálogo: al menos 40 viviendas en cada una de las cuatro comunidades, repartidas entre sus provincias, con dirección, fotos y personas compatibles. ref: Búsqueda por comunidad autónoma, provincia y municipio · est: 1h · disc: qa
  - GIVEN 36 personas de prueba WHEN se ejecutan las pruebas del catálogo THEN fallan
- [x] D1 Ampliar el catálogo y la carga de datos de prueba, actualizar la documentación y verificar que pasan las pruebas de T3. ref: Búsqueda por comunidad autónoma, provincia y municipio · est: 4h · disc: qa
  - GIVEN una base de datos vacía WHEN se ejecuta la carga THEN hay al menos 40 viviendas publicadas por comunidad
