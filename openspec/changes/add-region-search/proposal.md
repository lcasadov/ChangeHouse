# Proposal

## Why

Hoy solo se busca por municipio o por un punto con radio. El usuario pidió poder
buscar «por comunidad autónoma. C. Madrid. C. Valenciana. o por provincia, y luego
por municipio». Las permutas también se dan entre provincias, y elegir uno a uno los
municipios de una provincia no es viable. También pidió un juego de al menos 40
viviendas de prueba en cada comunidad.

## What Changes

- La zona de búsqueda admite **provincias enteras**. Elegir una comunidad autónoma
  añade todas sus provincias.
- La app ofrece un recorrido **comunidad → provincia → municipio**; en cada paso se
  puede parar y elegir la zona entera.
- La barra «¿Dónde quieres vivir?» también sugiere comunidades y provincias.
- Cada vivienda guarda su provincia, que sale del código postal de la dirección.
- Los datos de prueba pasan de 36 a más de 160 personas: al menos 40 viviendas en
  la Comunidad de Madrid, Cataluña, la Comunitat Valenciana y Andalucía.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `search-preferences`: provincias como zona y recorrido por comunidad.
- `discovery`: la provincia cuenta como zona en los dos sentidos.

## Impact

- **Contrato**: `SearchPreferences.provinces`, lista opcional de códigos INE.
- **Base de datos**: `homes.province_code` y `search_preferences.provinces`.
- **App**: selector de zona, chips y resúmenes. **Datos de prueba**: catálogo y carga.
- **Fuera de contrato**: la provincia de una vivienda no se añade a su forma pública.

## Trazabilidad

| Nivel | Decisión | Detalle |
|---|---|---|
| Epic | existente #137 | Capacidad `search-preferences` |
| Feature | nuevo | Una por change |
| Story | nuevo | Una por requisito nuevo |
| Task | nuevo | Una por línea de `tasks.md` |

| Requirement | Decisión | Story Points | Prioridad |
|---|---|---|---|
| Búsqueda por comunidad autónoma, provincia y municipio | nuevo | 8 | P1 |
| Viviendas de la provincia buscada | nuevo | 5 | P1 |

## Out of scope

- El catálogo completo de los 8.000 municipios: el recorrido ofrece los principales de
  cada provincia, y la barra sigue admitiendo los que sugiera el autocompletado.
- Comarcas, islas sueltas y códigos postales como zona.
