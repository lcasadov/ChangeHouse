# Tasks

Feature: #531

## 1. API

- [x] T1 Escribir las pruebas de las preferencias sin zona, del descubrimiento con todas las viviendas, su orden y su cursor, y del match sin condición de precio. ref: Aviso de vivienda que no encaja · est: 3h · disc: qa
  - GIVEN una candidata cuyo dueño busca otra cosa WHEN se ejecutan las pruebas THEN fallan porque no aparece
- [x] B1 Hacer opcional la zona, ordenar por encaje, devolver `fitsOwnerSearch` y crear el match sin mirar el precio, con contrato, migración y documentación, y verificar que pasan las pruebas de T1. ref: Aviso de vivienda que no encaja · est: 5h · disc: back
  - GIVEN mi ático de 900.000 € WHEN busco sin zona THEN aparecen todas las viviendas publicadas ajenas

## 2. App

- [x] T2 Escribir las pruebas de «Explorar» sin zona, del aviso en la tarjeta y en el detalle, y del final de las tarjetas. ref: Búsqueda en toda España · est: 2h · disc: qa
  - GIVEN la app con el paso obligatorio WHEN se ejecutan las pruebas THEN fallan
- [x] F1 Quitar el paso obligatorio, permitir guardar sin zona y mostrar el aviso, y verificar que pasan las pruebas de T2. ref: Búsqueda en toda España · est: 4h · disc: front
  - GIVEN una cuenta nueva WHEN abre «Explorar» THEN ve viviendas de toda España

## 3. Datos de prueba

- [x] T3 Escribir las pruebas del catálogo: en cada comunidad, dueños sin límite de precio de varios tipos de vivienda. ref: Aviso de vivienda que no encaja · est: 1h · disc: qa
  - GIVEN el catálogo con todos los precios limitados WHEN se ejecutan las pruebas THEN fallan
- [x] D1 Quitar el límite de precio a esos dueños, actualizar la documentación y verificar que pasan las pruebas de T3. ref: Aviso de vivienda que no encaja · est: 1h · disc: qa
  - GIVEN los datos cargados WHEN alguien con una casa de 900.000 € busca THEN hay viviendas que encajan en las cuatro comunidades
