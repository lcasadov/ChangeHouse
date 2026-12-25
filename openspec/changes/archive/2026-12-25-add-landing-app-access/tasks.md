# Tasks

## 1. Web

- [x] T1 Escribir las pruebas del acceso a la app: dirección configurada, local en desarrollo, ausente y no válida; cabecera con y sin acceso; y, en el navegador, la portada, una guía y el móvil. ref: Acceso a la app desde la web · est: 1h · disc: qa
  - GIVEN la web sin el acceso WHEN se ejecutan las pruebas THEN fallan porque no existe
- [x] F1 Implementar `appUrl`, el botón de la cabecera, `PUBLIC_APP_URL` en `.env.example` y el despliegue, y la documentación, y verificar que pasan las pruebas de T1. ref: Acceso a la app desde la web · est: 2h · disc: front
  - GIVEN la web y la app en local WHEN el visitante pulsa «Entrar o crear cuenta» THEN ve la bienvenida de la app
