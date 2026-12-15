# AgroAI Suite Pro

## Conexión segura con Gemini

La clave Gemini se configura solo en el servidor que ejecuta la API. No escribas la clave en la pantalla de la app, en `VITE_*`, ni en un archivo incluido en el APK.

1. Revoca cualquier clave que se haya compartido en una captura o mensaje y crea una nueva en Google AI Studio.
2. En un servidor privado, copia `.env.example` a `.env` y configura `GEMINI_API_KEY`. No subas `.env` al repositorio.
3. Instala dependencias y ejecuta `npm run server`. Para que un teléfono se conecte, publica el servicio en HTTPS y permite el origen de Capacitor.
4. En **Conexión AI**, escribe la URL HTTPS del servicio, guarda y pulsa **Probar conexión real**. La luz verde solo aparece cuando Gemini responde correctamente.
5. Para incluir la URL al crear la APK en CI, define la variable de repositorio `AGROAI_API_URL` en GitHub. El workflow la pasa como `VITE_AGROAI_API_URL` al compilar. Esta URL no es un secreto; la clave Gemini permanece solo en el servidor.

El servidor limita solicitudes de IA a 20 por minuto por dirección IP. En despliegues públicos se recomienda añadir autenticación de usuarios, HTTPS y límites de gasto en Google Cloud.

## Compilar

- `npm ci`
- `npm run lint`
- `npm run build`
- `npm run android:apk` (requiere Android SDK y Java 21)
