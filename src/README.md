# 🦕 DinosWiki

**La enciclopedia interactiva del Mesozoico** — PWA con autenticación por email, historial de visitas y base de datos SQLite.

---

## 🏗 Arquitectura

```
dinoswiki/
├── backend/
│   └── src/
│       ├── index.js          # Express app principal
│       ├── db/database.js    # SQLite + seed data (12 dinosaurios)
│       ├── middleware/auth.js # JWT middleware
│       ├── routes/
│       │   ├── auth.js       # Register, login, verify email, reset
│       │   ├── dinosaurs.js  # CRUD catálogo
│       │   └── history.js    # Historial por usuario
│       └── utils/mailer.js   # Nodemailer SMTP
├── frontend/
│   ├── index.html            # SPA principal
│   ├── manifest.json         # PWA manifest
│   ├── sw.js                 # Service Worker (offline)
│   ├── css/style.css
│   └── js/
│       ├── api.js            # Cliente HTTP
│       ├── auth.js           # Módulo de autenticación
│       └── app.js            # Router SPA + vistas
├── nginx/nginx.conf          # Reverse proxy opcional
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

**Stack:** Node.js 20 + Express 4 + SQLite (better-sqlite3) + Nodemailer  
**Auth:** JWT (7 días) + verificación por email con token UUID  
**Frontend:** Vanilla JS SPA + PWA (installable, offline cache)

---

## 🚀 Despliegue rápido con Docker

### 1. Configura las variables de entorno

```bash
cp .env.example .env
```

Edita `.env`. Lo más importante:

| Variable | Descripción |
|---|---|
| `JWT_SECRET` | Clave secreta JWT (cámbiala siempre) |
| `SMTP_USE_ETHEREAL` | `true` para pruebas, `false` para producción |
| `SMTP_HOST/USER/PASS` | Credenciales de tu proveedor SMTP |
| `BASE_URL` | URL pública de tu servidor |

### 2. Construye e inicia

```bash
docker compose up -d --build
```

La app estará disponible en: **http://localhost:3000**

### 3. Ver logs

```bash
docker compose logs -f app
```

### 4. Detener

```bash
docker compose down
```

---

## 📧 Configuración SMTP

### Opción A — Ethereal (desarrollo, sin configurar nada)

Deja `SMTP_USE_ETHEREAL=true`. Los emails aparecerán en los logs con una URL de preview:

```
[MAIL] Verificación enviada a user@test.com
[MAIL] Preview URL: https://ethereal.email/message/XXXXXXXX
```

### Opción B — Gmail

1. Activa verificación en 2 pasos en tu cuenta Google
2. Ve a [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
3. Genera una "App Password" de 16 dígitos
4. En `.env`:
   ```env
   SMTP_USE_ETHEREAL=false
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=tucorreo@gmail.com
   SMTP_PASS=abcd efgh ijkl mnop
   ```

### Opción C — Mailgun / SendGrid / Brevo

Usa las credenciales SMTP que te proporcione el servicio.

---

## 🔌 API REST

### Autenticación

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| POST | `/api/auth/register` | Registrar usuario |
| GET | `/api/auth/verify-email?token=` | Verificar correo |
| POST | `/api/auth/resend-verification` | Reenviar verificación |
| POST | `/api/auth/login` | Iniciar sesión → JWT |
| GET | `/api/auth/me` | Perfil del usuario (🔒) |
| POST | `/api/auth/forgot-password` | Solicitar reset |
| POST | `/api/auth/reset-password` | Cambiar contraseña con token |

### Dinosaurios

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/dinosaurs` | Listar con filtros (`search`, `diet`, `sort`, `order`) |
| GET | `/api/dinosaurs/:id` | Detalle + registro historial (🔒 opcional) |

### Historial

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/api/history` | Mi historial (🔒) |
| GET | `/api/history/stats` | Estadísticas (🔒) |
| DELETE | `/api/history` | Limpiar todo (🔒) |
| DELETE | `/api/history/:id` | Eliminar entrada (🔒) |

🔒 = Requiere header `Authorization: Bearer <token>`

---

## 🗄 Base de datos

SQLite en `/app/data/dinoswiki.db` (persistido en volumen Docker `dinoswiki_sqlite_data`).

### Tablas

- **users** — Usuarios con hash bcrypt, token de verificación, reset token
- **dinosaurs** — 12 dinosaurios con datos científicos completos
- **history** — Historial de visitas (user_id + dinosaur_id + timestamp)

### Dinosaurios incluidos

1. Tyrannosaurus Rex 🦖
2. Triceratops 🦏
3. Velociraptor 🦅
4. Brachiosaurus 🦕
5. Stegosaurus 🛡️
6. Pterodactylus 🦅
7. Ankylosaurus 🛡️
8. Spinosaurus 🐉
9. Parasaurolophus 🎺
10. Pachycephalosaurus ⛑️
11. Allosaurus 🦖
12. Diplodocus 🦕

---

## 🌐 Funciones PWA

- **Installable**: aparece el banner "Instalar DinosWiki" en navegadores compatibles
- **Offline**: el Service Worker cachea assets estáticos; la app funciona sin internet
- **Responsive**: optimizada para móvil, tablet y escritorio

---

## 🔧 Desarrollo sin Docker

```bash
cd backend
cp .env.example .env   # edita las variables
npm install
npm run dev            # nodemon con hot-reload
```

La app sirve el frontend desde `../frontend/` en modo estático.

---

## 🔒 Seguridad implementada

- Contraseñas hasheadas con **bcrypt** (12 rounds)
- Tokens JWT firmados con secret configurable
- **Rate limiting**: 100 req/15min general, 10 req/15min en auth
- **Helmet.js**: headers de seguridad HTTP
- **express-validator**: validación y sanitización de inputs
- Protección contra user enumeration en forgot-password
- Tokens de verificación con expiración de 24h
- CORS configurable por variable de entorno

---

## 📦 Actualizar / redeploy

```bash
docker compose down
docker compose up -d --build
```

Los datos en SQLite se preservan en el volumen Docker.
