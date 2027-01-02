# Plan del proyecto

Estado de los changes de OpenSpec de ChangeHouse. La zona curada la mantienen las
personas; la zona generada la reescribe `plan-sync` en cada operación.

## Plan curado

| change | fase | prerrequisitos | notas |
|---|---|---|---|
| add-landing | B · Captación | plataforma (#8–#16) | Fase 0 |
| add-waitlist | B · Captación | add-landing | Primer uso de API y base de datos |
| add-authentication | C · Primer match | plataforma | Autorización centralizada y matriz RBAC |
| add-user-profile | C · Primer match | add-authentication | |
| add-home-listing | C · Primer match | add-user-profile | Varias viviendas, ubicación exacta o zona |
| add-home-photos | C · Primer match | add-home-listing | |
| add-home-moderation | C · Primer match | add-home-listing | |
| add-search-preferences | C · Primer match | add-user-profile | Por usuario y por vivienda |
| add-discovery-feed | C · Primer match | add-search-preferences, add-home-moderation | |
| add-like-dismiss-undo | C · Primer match | add-discovery-feed | Límite de 10 al día |
| add-direct-match | C · Primer match | add-like-dismiss-undo | Mayor riesgo técnico |
| add-match-details-and-decisions | C · Primer match | add-direct-match | Hito: primer match de principio a fin |
| add-chain-match | D · MVP | add-direct-match | < 1 s con 50.000 viviendas |
| add-match-chat | D · MVP | add-direct-match | Firestore |
| add-notifications | D · MVP | add-match-chat | Push y email |
| add-home-vpp-regime | D · MVP | add-home-listing | |
| add-home-pause-resume | D · MVP | add-home-moderation | |
| add-account-deletion-and-export | D · MVP | add-user-profile | RGPD y tiendas |
| add-reports-and-blocking | D · MVP | add-match-chat | |
| add-user-suspension | D · MVP | add-reports-and-blocking | |
| add-admin-panel | D · MVP | add-home-moderation, add-waitlist | Incluye exportación de la lista de espera |
| add-landing-blog | D · MVP | add-landing | Prioridad baja |
| harden-security-before-launch | E · Lanzamiento | MVP completo | Hallazgos de la auditoría de seguridad; bloquea el primer despliegue |
| harden-security-followups | E · Lanzamiento | harden-security-before-launch | Hallazgos aplazados de la auditoría (#387–#391); antes del primer despliegue |
| add-landing-app-access | E · Lanzamiento | add-landing, add-authentication | El acceso solo se publica con `PUBLIC_APP_URL` |
| replace-compensation-with-price-range | E · Lanzamiento | add-search-preferences, add-chain-match | Precio desde y hasta opcionales; elimina el máximo a pagar y el mínimo a recibir |
| add-region-search | E · Lanzamiento | replace-compensation-with-price-range | Comunidad, provincia y municipio; 40 viviendas de prueba por comunidad |
| show-all-homes | E · Lanzamiento | add-region-search | Zona opcional, todas las viviendas con aviso y match recíproco sin condición de precio |
| show-price-and-home-details | E · Lanzamiento | show-all-homes | Precio, municipio y provincia en la tarjeta; ficha con mapa, propietario y todas las características |
| add-photo-viewer | E · Lanzamiento | show-price-and-home-details | Fotos a pantalla completa desde la ficha y el match |
| deploy-demo-to-gcp | E · Lanzamiento | harden-security-followups | Demo en DES con direcciones web.app y base de datos en Neon; necesita facturación abierta |

<!-- catalogo:generado:inicio -->

## Estado (generado)

| change | estado | % | completadas/total | fase |
|---|---|---|---|---|
| deploy-demo-to-gcp | 🔄 EN PROGRESO | 50 % | 2/4 | E · Lanzamiento |


**Progreso global de los changes activos**: 2/4 (50 %)

| estado | changes |
|---|---|
| 🔄 EN PROGRESO | 1 |
| ✅ ARCHIVADO | 33 |

### Changes archivados

| change | tareas | fecha |
|---|---|---|
| 2026-10-19-add-authentication | 13/13 | 2026-10-19 |
| 2026-10-19-add-discovery-feed | 9/9 | 2026-10-19 |
| 2026-10-19-add-home-listing | 11/11 | 2026-10-19 |
| 2026-10-19-add-home-moderation | 6/6 | 2026-10-19 |
| 2026-10-19-add-home-photos | 8/8 | 2026-10-19 |
| 2026-10-19-add-landing | 12/12 | 2026-10-19 |
| 2026-10-19-add-search-preferences | 7/7 | 2026-10-19 |
| 2026-10-19-add-user-profile | 6/6 | 2026-10-19 |
| 2026-10-19-add-waitlist | 12/12 | 2026-10-19 |
| 2026-10-22-add-chain-match | 7/7 | 2026-10-22 |
| 2026-10-22-add-direct-match | 8/8 | 2026-10-22 |
| 2026-10-22-add-home-vpp-regime | 5/5 | 2026-10-22 |
| 2026-10-22-add-like-dismiss-undo | 7/7 | 2026-10-22 |
| 2026-10-22-add-match-details-and-decisions | 7/7 | 2026-10-22 |
| 2026-10-23-add-home-pause-resume | 5/5 | 2026-10-23 |
| 2026-10-23-add-landing-blog | 5/5 | 2026-10-23 |
| 2026-10-30-add-match-chat | 8/8 | 2026-10-30 |
| 2026-10-31-add-account-deletion-and-export | 6/6 | 2026-10-31 |
| 2026-10-31-add-admin-panel | 5/5 | 2026-10-31 |
| 2026-10-31-add-notifications | 7/7 | 2026-10-31 |
| 2026-10-31-add-reports-and-blocking | 6/6 | 2026-10-31 |
| 2026-10-31-add-user-suspension | 5/5 | 2026-10-31 |
| 2026-11-01-harden-security-before-launch | 17/17 | 2026-11-01 |
| 2026-11-01-refresh-visual-design | 13/13 | 2026-11-01 |
| 2026-11-02-auto-publish-homes | 8/8 | 2026-11-02 |
| 2026-12-24-harden-security-followups | 14/14 | 2026-12-24 |
| 2026-12-25-add-landing-app-access | 2/2 | 2026-12-25 |
| 2026-12-25-add-landing-photo-journey | 13/13 | 2026-12-25 |
| 2026-12-25-add-region-search | 6/6 | 2026-12-25 |
| 2026-12-25-replace-compensation-with-price-range | 4/4 | 2026-12-25 |
| 2026-12-26-show-all-homes | 6/6 | 2026-12-26 |
| 2026-12-26-show-price-and-home-details | 9/9 | 2026-12-26 |
| 2026-12-26-add-photo-viewer | 2/2 | 2026-12-26 |

<!-- catalogo:generado:fin -->
