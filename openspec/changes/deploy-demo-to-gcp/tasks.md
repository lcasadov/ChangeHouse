# Tasks

Feature: #574

## 1. Despliegue

- [x] T1 Escribir las pruebas del orden de las migraciones, la configuración de la app, los permisos y la cabecera `noindex`. ref: Despliegue completo del entorno · est: 2h · disc: qa
  - GIVEN el workflow sin migraciones WHEN se ejecutan las pruebas THEN fallan
- [ ] I1 Completar el workflow, la imagen y `bootstrap.sh`, y verificar que pasan las pruebas de T1. ref: Despliegue completo del entorno · est: 5h · disc: infra
  - GIVEN un entorno preparado WHEN se integra en develop THEN se aplican las migraciones y se publican la API, la app y la web

## 2. Datos de prueba

- [x] T2 Escribir las pruebas del destino de la carga (local, nube y contraseñas rechazadas) y de la conexión a la base de datos autenticada. ref: Datos de prueba en un entorno publicado · est: 2h · disc: qa
  - GIVEN una carga en la nube con la contraseña local WHEN se ejecutan las pruebas THEN fallan porque no se rechaza
- [ ] D1 Adaptar la carga a la nube con contraseñas en Secret Manager y verificar que pasan las pruebas de T2. ref: Datos de prueba en un entorno publicado · est: 5h · disc: infra
  - GIVEN DES desplegado WHEN se cargan los datos THEN hay 40 viviendas por ciudad y 8 matches con chat
