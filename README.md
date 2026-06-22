# DinosWiki — PWA

Enciclopedia interactiva del Mesozoico. **PWA** instalable y con soporte offline,
con autenticación por email e historial de visitas. Es una aplicación **monolítica**
Node 22 que usa `node:sqlite` (sin dependencias nativas) y sirve su propio front.

> Documentación extendida (API, SMTP, despliegue): ver [`src/README.md`](src/README.md).

## Arquitectura

```
Navegador (PWA: SW + manifest)
      │  http://localhost:8080
      ▼
┌────────────────────────────────┐
│  app (Express)            :3000 │  (publicado en ${APP_PORT}=8080)
│  ├─ helmet + rate-limit + CORS  │
│  ├─ /api/*  (auth, dinosaurs,   │
│  │           history)           │
│  └─ estáticos: frontend/ + SPA  │
└───────────────┬────────────────┘
                │ node:sqlite
                ▼
        ┌───────────────┐
        │  SQLite (WAL)  │  /app/data/dinoswiki.db  (volumen)
        └───────────────┘
                │
                ▼
        SMTP (Nodemailer) ──► verificación / reset por email
```

## Flujo interno

1. **Registro** (`routes/auth.js`): valida con `express-validator`, hashea con
   bcrypt (12 rondas) y genera un **token de verificación** (UUID, 24 h) que se
   envía por email (`utils/mailer.js`). La cuenta queda inactiva hasta verificar.
2. **Verificación**: el enlace `GET /api/auth/verify-email?token=` marca la cuenta
   y redirige al front con `?verified=success`.
3. **Login**: comprueba credenciales y que el email esté verificado → emite **JWT**
   (`middleware/auth.js`, `requireAuth` / `optionalAuth`).
4. **Catálogo** (`routes/dinosaurs.js`): listado con filtros (`search`, `diet`,
   `period`, `sort`); el detalle registra una visita **si hay sesión** (`optionalAuth`).
5. **Historial** (`routes/history.js`): consulta, borra y agrega estadísticas por
   usuario (vistas totales, dino favorito, actividad reciente).
6. **Offline**: el Service Worker (`frontend/sw.js`) cachea el app-shell
   (cache-first para estáticos, network-first para HTML); las llamadas `/api/` no
   se cachean.

> La base de datos se inicializa y **siembra 12 dinosaurios** al primer arranque
> (`db/database.js`).

## Puesta en marcha

```bash
./install.sh          # instala Docker + Compose, prepara .env y levanta la app
# o manualmente:
cd src && docker compose up -d --build
```

App disponible en **http://localhost:8080**. Variables en `src/.env`
(plantilla en `src/.env.example`). Por defecto usa **Ethereal** para los correos
(URL de preview en los logs); configura SMTP real para producción.
