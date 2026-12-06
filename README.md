# Sportmedics Gestión — Frontend

Interfaz web administrativa y responsive para **Sportmedics**, un gimnasio local de barrio.

> **Nota:** Sportmedics Gestión es una herramienta administrativa y operativa (alumnos, planes, membresías, pagos, pases diarios, gastos, asistencias opcionales y dashboard). No es una aplicación de rutinas de entrenamiento ni un sistema de control de acceso.

---

## Stack tecnológico

- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS v4**
- **React Router** + **TanStack Query**
- **React Hook Form** + **Zod**
- **Recharts** + **Lucide React**

---

## Requisitos previos

- **Node.js 20+** (probado con Node 22)
- **Backend (`sportmedics-backend`)** corriendo en `http://localhost:8080` con MySQL levantado

---

## Cómo levantar el sistema

### 1. Asegurar que el backend esté corriendo (en `sportmedics-backend`)

Si aún no lo tienes levantado, abre una terminal en `sportmedics-backend` y ejecuta:

```powershell
docker compose up -d
$env:SPRING_PROFILES_ACTIVE="dev,demo"
.\mvnw.cmd spring-boot:run
```

### 2. Instalar dependencias e iniciar el frontend (en `sportmedics-frontend`)

**Windows (PowerShell):** *(usar `npm.cmd` si PowerShell restringe scripts `.ps1`)*

```powershell
npm.cmd install
npm.cmd run dev
```

**Linux / macOS:**

```bash
npm install
npm run dev
```

La aplicación quedará disponible en **http://localhost:5173**.

*(En desarrollo, Vite redirige automáticamente `/api` hacia `http://localhost:8080`, manteniendo las cookies `HttpOnly` de sesión y `XSRF-TOKEN` en el mismo origen. Para otro entorno, configura `VITE_API_BASE_URL` según `.env.example`.)*

---

## Usuarios de prueba (perfil `demo` del backend)

Con el backend iniciado usando `dev,demo`, puedes iniciar sesión en **http://localhost:5173/login** con cualquiera de estas cuentas ficticias:

| Usuario | Contraseña | Rol | Qué puedes ver y probar |
|---|---|---|---|
| `dueno.demo` | `Demo1234!` | **Dueño (`OWNER`)** | Dashboard financiero completo con gráficos Recharts, ingresos, gastos, saldos pendientes, resultado administrativo, gestión de alumnos, planes, membresías, pagos/anulaciones, pases diarios, asistencias, gastos y usuarios. |
| `profe.camila` | `Demo1234!` | **Entrenador (`TRAINER`)** | Panel operativo (sin cifras financieras sensibles), gestión de alumnos y sus fichas, membresías, registro de pagos, venta de pases diarios y asistencias. Sin acceso a gastos, usuarios ni administración de precios. |
| `profe.diego` | `Demo1234!` | **Entrenador (`TRAINER`)** | Mismos permisos operativos que `profe.camila`. |

### Flujo rápido sugerido para probar ambos roles
1. Entra con **`dueno.demo`** → revisa el **Dashboard financiero** (cambia entre *Mes actual*, *7 días* y *30 días*) y navega a **Alumnos** para buscar por nombre/teléfono, abrir una ficha y ver sus pestañas de *Membresías*, *Pagos* y *Asistencias*.
2. Haz clic en **Cerrar sesión** en la barra lateral.
3. Entra con **`profe.camila`** → verifica que el inicio muestra el **Panel operativo** (sin montos de ingresos/gastos) y que las secciones exclusivas del dueño (*Gastos* y *Usuarios*) no aparecen ni son accesibles.

---

## Compilación de producción

```powershell
npm.cmd run build
```
