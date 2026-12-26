# Spec Delta

## ADDED Requirements

### Requirement: Visor de fotos en la ficha

La ficha de una vivienda SHALL ofrecer un acceso visible para ver todas sus fotos a
pantalla completa, enteras y sin recortar. El visor SHALL indicar la posición y permitir
pasar de foto con botones, deslizando y con las flechas del teclado, y cerrarse para volver
a la ficha.

#### Scenario: Abrir el visor
- **GIVEN** la ficha de una vivienda con 4 fotos
- **WHEN** pulso «Ver las 4 fotos»
- **THEN** se abre el visor con la primera foto entera y la posición «Foto 1 de 4»

#### Scenario: Abrir por una foto
- **GIVEN** la ficha de una vivienda con 4 fotos
- **WHEN** pulso la tercera
- **THEN** el visor se abre en «Foto 3 de 4»

#### Scenario: Recorrer las fotos
- **GIVEN** el visor en la primera foto
- **WHEN** paso a la siguiente con el botón, el gesto o la flecha derecha
- **THEN** veo la segunda y en la última no se ofrece seguir

#### Scenario: Cerrar el visor
- **GIVEN** el visor abierto
- **WHEN** lo cierro
- **THEN** vuelvo a la ficha

#### Scenario: Una foto que tarda o falla
- **GIVEN** el visor abierto
- **WHEN** la foto no llega
- **THEN** se avisa mientras carga y, si falla, puedo reintentarlo
