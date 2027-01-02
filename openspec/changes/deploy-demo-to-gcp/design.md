# Design

## Decisiones

1. **Direcciones `web.app` en vez de una IP.** Dan HTTPS sin coste ni dominio. Una IP
   exigiría una máquina propia y serviría las contraseñas sin cifrar.
2. **Migraciones en un job de Cloud Run** (`migrate`) con la misma imagen que la API. El
   runner de GitHub no necesita llegar a la base de datos, y basta `roles/run.developer`.
   Si falla, la revisión nueva no se despliega.
3. **La configuración de la API la pone `bootstrap.sh`**, no el despliegue: la cadena de
   conexión, la clave de cifrado y la de Places van en Secret Manager.
4. **Como máximo dos instancias** en DES: las bases de datos pequeñas admiten pocas conexiones.
5. **Datos de prueba directos a PostgreSQL y al bucket.** En la nube la API resuelve las
   direcciones con Google y no conoce los lugares de prueba. Los «me gusta», los matches y
   los chats sí pasan por la API. La carga solo admite DES, con la base de datos en Neon.
6. **Contraseñas en Secret Manager** (`demo-password` y `demo-admin-password`), generadas al
   cargar. El script se niega a usar en la nube la contraseña local.
7. **`X-Robots-Tag: noindex`** en las cabeceras de Hosting cuando `NOINDEX=true`.

8. **Neon en DES, Cloud SQL en PROD.** Neon gratis ofrece 1 GB, PostgreSQL 17 o 18 con PostGIS
   3.5 o 3.6 y `citext`, y se duerme a los 5 minutos sin uso. La demo ocupa unos 30 MB. El código
   no cambia: la API solo lee `DATABASE_URL`. La cadena de conexión la guarda una persona en
   Secret Manager (`database-url`); `bootstrap.sh` la ajusta para usar la conexión directa,
   porque la API usa bloqueos consultivos, y para comprobar el certificado del servidor. La
   API y las migraciones no arrancan con una base de datos remota sin esa comprobación.
9. **Cada vivienda tiene sus propios ficheros de fotos en la nube.** La API borra el fichero al
   borrar la foto o la cuenta, así que compartirlo dejaría sin foto a otras viviendas. Cada
   imagen se sube una vez y Cloud Storage hace las copias: unos 3 GB, menos de 0,10 $ al mes.

## Riesgos

- Neon gratis no tiene copias de seguridad útiles (6 horas de historial): solo para la demo.
- Los datos de DES viajan de Madrid a Fráncfort: algo más de latencia por consulta.

- La clave de Places de la app es pública por diseño: se restringe a la dirección de la app.
- El proyecto necesita una cuenta de facturación abierta; sin ella nada de esto se crea.

## Open Questions

Ninguna.
