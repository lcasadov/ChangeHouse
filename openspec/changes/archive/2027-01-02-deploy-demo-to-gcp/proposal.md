# Proposal

## Why

El usuario quiere ver la aplicación desde internet, en Google Cloud: «cómo publicamos esto
para que se vea desde internet», «prepara todo y despliega».

Los scripts y el workflow existen pero nunca se han ejecutado, y les faltan piezas: el
despliegue no crea las tablas, la app web se construye sin la configuración de Firebase ni
la dirección de la API, y los datos de prueba solo se cargan en local con una contraseña
que está publicada en la documentación.

## What Changes

- El despliegue aplica las **migraciones** antes de publicar la API, y las promociones a
  PROD también.
- La app web y la landing se construyen con la **configuración del entorno**.
- `bootstrap.sh` deja el entorno listo: variables y secretos de la API, app web de
  Firebase, acceso con email y contraseña, y bucket de Storage.
- Los **datos de prueba** se pueden cargar en DES con contraseñas propias del entorno,
  distintas para el administrador y guardadas en Secret Manager.
- DES **no se indexa** en buscadores.
- La base de datos de DES está en **Neon**, en su plan gratuito, para que la demo no tenga
  gasto fijo. PROD sigue en Cloud SQL. Lo pidió el usuario al ver el coste mensual.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `platform-security`: despliegue completo del entorno y datos de prueba en la nube.

## Impact

- **Infraestructura**: `infra/gcp/`, `.github/workflows/deploy.yml`, imagen de la API.
- **Coste**: DES, entre 0 y 1 $ al mes con pocas visitas, aunque exige facturación abierta;
  PROD, el gasto fijo de Cloud SQL. El presupuesto avisa, no corta.
- **Contrato de la API y base de datos**: sin cambios.

## Trazabilidad

| Nivel | Decisión | Detalle |
|---|---|---|
| Epic | existente #347 | Capacidad `platform-security` |
| Feature | nuevo | Una por change |
| Story | nuevo | Una por requisito nuevo |
| Task | nuevo | Una por línea de `tasks.md` |

| Requirement | Decisión | Story Points | Prioridad |
|---|---|---|---|
| Despliegue completo del entorno | nuevo | 5 | P1 |
| Datos de prueba en un entorno publicado | nuevo | 5 | P1 |

## Out of scope

- Dominio propio, IP fija y balanceador: se usan las direcciones HTTPS de Firebase Hosting.
- Publicar en PROD y en las tiendas.
- Acceso con Google y con Apple.
