# AgroAI Suite Pro

## Conexión segura con Gemini

La clave Gemini se configura solo en el servidor que ejecuta la API. No escribas la clave en la pantalla de la app, en `VITE_*`, ni en un archivo incluido en el APK.

1. Revoca cualquier clave que se haya compartido en una captura o mensaje y crea una nueva en Google AI Studio.
2. En un servidor privado, copia `.env.example` a `.env` y configura `GEMINI_API_KEY`. No subas `.env` al repositorio.
3. Instala dependencias y ejecuta `npm run server`. Para que un teléfono se conecte, publica el servicio en HTTPS y permite el origen de Capacitor.
4. En **Conexión AI**, escribe la URL HTTPS del servicio, guarda y pulsa **Probar conexión real**. La luz verde solo aparece cuando Gemini responde correctamente.
5. Para incluir la URL al crear la APK en CI, define la variable de repositorio `AGROAI_API_URL` en GitHub. El workflow la pasa como `VITE_AGROAI_API_URL` al compilar. Esta URL no es un secreto; la clave Gemini permanece solo en el servidor.

El servidor limita solicitudes de IA a 20 por minuto por dirección IP. En despliegues públicos se recomienda añadir autenticación de usuarios, HTTPS y límites de gasto en Google Cloud.

## Despliegue automático en Cloud Run

El workflow `Deploy AgroAI server to Cloud Run` despliega la API, guarda la clave nueva en Secret Manager y vuelve a compilar la APK con la URL del servicio. Para habilitarlo, un administrador debe preparar una vez el proyecto de Google Cloud, habilitar Cloud Run, Cloud Build, Artifact Registry, Secret Manager e IAM Credentials, y configurar Workload Identity Federation restringida al repositorio `luis2536/Agroanalisis`.

En **Settings → Secrets and variables → Actions** del repositorio:

- Añade estas variables: `GCP_PROJECT_ID`, `GCP_REGION` (por ejemplo `us-central1`), `GCP_WORKLOAD_IDENTITY_PROVIDER` (nombre completo del provider de Workload Identity) y `GCP_SERVICE_ACCOUNT` (correo de la cuenta de servicio).
- Añade `GEMINI_API_KEY` como secreto usando una clave nueva, nunca la expuesta en la captura.
- La cuenta de servicio necesita permisos para desplegar Cloud Run, invocar Cloud Build, administrar la versión de ese secreto y ejecutar el servicio; el servicio también requiere permiso para leer el secreto.

Al completar esos requisitos, cada push a la rama configurada ejecuta despliegue y compilación automáticamente. Cloud Run puede cobrar si se exceden cuotas gratuitas; configura presupuesto y límites antes de habilitar tráfico público. La API tiene límite inicial de 20 solicitudes por minuto por IP y un máximo de dos instancias para pruebas.

## Compilar

- `npm ci`
- `npm run lint`
- `npm run build`
- `npm run android:apk` (requiere Android SDK y Java 21)
