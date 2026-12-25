# Proposal

## Why

La web pública no tiene ningún enlace a la app: solo la lista de espera. Al
probarla, el usuario buscó dónde darse de alta y no lo encontró, y pidió que a
la pantalla de bienvenida de la app «se tiene que llegar desde la anterior».

## What Changes

- La cabecera de todas las páginas de la web muestra el botón «Entrar o crear
  cuenta», que abre la app. Sin sesión, la app muestra su bienvenida, con
  «Empezar» y «Ya tengo cuenta»; con sesión, entra directamente.
- En pantallas estrechas el botón dice «Entrar» y, sobre la portada, ocupa el
  sitio del enlace a la lista de espera, cuyo botón ya está justo debajo.
- La dirección de la app se configura al construir la web (`PUBLIC_APP_URL`). En
  desarrollo es la app local. Si falta en una construcción publicada, el botón no
  aparece: así la web puede seguir en fase de lista de espera.

La lista de espera y el resto de la portada no cambian.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `landing`: requisito nuevo para llegar a la app desde la web.

## Impact

- `apps/landing`: `Header.astro`, textos, nueva función en `src/lib`,
  `.env.example`, pruebas unitarias y de navegador.
- `.github/workflows/deploy.yml`: pasa `PUBLIC_APP_URL` a la construcción.
- `docs/desarrollo-local.md`: cómo entrar desde la web.
- Sin cambios en la app, la API ni los datos.

**Capacidad principal**: `landing`

## Trazabilidad

| Nivel | Decisión | Motivo |
|---|---|---|
| Epic | existente #18 | Capacidad `landing` |
| Feature | nuevo | Una por change |
| Story | nuevo | Una por requisito añadido |
| Task | nuevo | Una por línea de `tasks.md` |

| Requirement | Decisión | Story Points | Prioridad |
|---|---|---|---|
| Acceso a la app desde la web | nuevo | 2 | P1 |
