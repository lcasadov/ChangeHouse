# Proposal

## Why

Al abrir la ficha de una vivienda, el usuario pidió: «Una vez dentro se tienen que poder ver
las fotos». La ficha las enseña en una tira recortada que con ratón no se puede desplazar, y
al pulsar una foto no pasa nada.

## What Changes

- Las fotos de la ficha se abren en un **visor a pantalla completa**, enteras y sin recortar.
- La galería tiene un acceso visible, **«Ver las N fotos»**; pulsar una foto abre el visor en ella.
- En el visor se pasa de foto con botones, deslizando o con las flechas del teclado, y se ve la
  posición («Foto 2 de 4»).
- El detalle del match usa la misma galería y gana el mismo visor.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `discovery`: visor de fotos en la ficha.

## Impact

- **App**: `DetailGallery` y el visor nuevo; textos.
- **API, base de datos y dependencias**: sin cambios.
- **Fuera de alcance**: ampliar con los dedos y descargar fotos.

## Trazabilidad

| Elemento | Issue |
|---|---|
| Epic `discovery` | #150 |
| Feature | #557 |
| Historia «Visor de fotos en la ficha» | #558 |
| T1 | #559 |
| F1 | #560 |
