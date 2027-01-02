# Design

## Decisiones

1. **Direcciones `web.app` en vez de una IP.** Dan HTTPS sin coste ni dominio. Una IP
   exigiría una máquina propia y serviría las contraseñas sin cifrar.
2. **Migraciones en un job de Cloud Run** (`migrate`) con la misma imagen que la API. El
   runner de GitHub no necesita llegar a la base de datos, y basta `roles/run.developer`.
   Si falla, la revisión nueva no se despliega.
3. **La configuración de la API la pone `bootstrap.sh`**, no el despliegue: la cadena de
   conexión, la clave de cifrado y la de Places van en Secret Manager.
4. **Como máximo dos instancias** en DES: la base de datos más pequeña admite pocas conexiones.
5. **Datos de prueba directos a PostgreSQL y al bucket.** En la nube la API resuelve las
   direcciones con Google y no conoce los lugares de prueba. Los «me gusta», los matches y
   los chats sí pasan por la API. El acceso a Cloud SQL se abre solo a la IP de quien carga
   y solo mientras dura la carga.
6. **Contraseñas en Secret Manager** (`demo-password` y `demo-admin-password`), generadas al
   cargar. El script se niega a usar en la nube la contraseña local.
7. **`X-Robots-Tag: noindex`** en las cabeceras de Hosting cuando `NOINDEX=true`.

## Riesgos

- La clave de Places de la app es pública por diseño: se restringe a la dirección de la app.
- El proyecto necesita una cuenta de facturación abierta; sin ella nada de esto se crea.
