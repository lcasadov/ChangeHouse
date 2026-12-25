# Tasks

Feature: #512

## 1. API

- [x] T1 Escribir las pruebas del rango de precio en el esquema compartido, el dominio, los casos de uso, la persistencia y las rutas. ref: Viviendas compatibles en zona, características y precio · est: 3h · disc: qa
  - GIVEN la regla de máximo a pagar y mínimo a recibir WHEN se ejecutan las pruebas del rango de precio THEN fallan
- [x] B1 Sustituir la compensación y el punto del rango por el precio desde y hasta en el contrato, el esquema compartido, el dominio, la persistencia y la migración, y verificar que pasan las pruebas de T1. ref: Viviendas compatibles en zona, características y precio · est: 5h · disc: back
  - GIVEN mi rango hasta 230.000 € y una casa de 231.000 € WHEN consulto mis tarjetas THEN no aparece

## 2. App

- [x] T2 Escribir las pruebas del rango de precio en el primer uso, la hoja de filtros y las preferencias de una vivienda. ref: Búsqueda por zona y precio · est: 2h · disc: qa
  - GIVEN la hoja con los campos anteriores WHEN se ejecutan las pruebas THEN fallan
- [x] F1 Sustituir los campos por «Precio desde» y «Precio hasta», quitar el punto del rango, actualizar los datos de prueba y la documentación, y verificar que pasan las pruebas de T2. ref: Búsqueda por zona y precio · est: 3h · disc: front
  - GIVEN un usuario nuevo WHEN elige solo una zona THEN ve viviendas de todos los precios
