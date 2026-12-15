# AgroAI Suite Pro

## Conectar Gemini desde el teléfono

No hace falta servidor, cuenta de Cloud Run ni configuración de GitHub para usar Gemini.

1. Revoca la clave antigua que quedó visible en la captura y crea una nueva en [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Abre **Conexión AI** en la app, pega la clave nueva y pulsa **Guardar y verificar**.
3. La luz verde confirma que el teléfono recibió una respuesta real de Gemini. Si aparece un error de modelo, selecciona **Gemini 2.5 Flash Lite** y prueba de nuevo.

La clave se guarda en el almacenamiento local de este teléfono; no está escrita dentro del APK. Las consultas e imágenes van directamente a Google Gemini. Protege el teléfono con bloqueo de pantalla, no compartas la clave y revócala si pierdes el dispositivo. La disponibilidad y los límites gratuitos dependen de Google; no existe una clave gratuita universal compartida.

## Compilar

- `npm ci`
- `npm run lint`
- `npm run build`
- `npm run android:apk` (requiere Android SDK y Java 21)

El servidor local opcional solo sincroniza eventos de proceso; no se necesita para Gemini.
