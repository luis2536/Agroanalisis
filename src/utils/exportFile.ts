import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function exportFile(blob: Blob, fileName: string): Promise<string> {
  if (blob.size === 0) throw new Error('El archivo generado está vacío. Agrega datos y vuelve a exportar.');

  if (Capacitor.isNativePlatform()) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: toBase64(bytes),
      directory: Directory.Documents,
      recursive: true,
    });

    try {
      await Share.share({
        title: fileName,
        text: `Informe guardado en Documentos: ${fileName}`,
        url: saved.uri,
        dialogTitle: 'Abrir o compartir informe',
      });
    } catch (error) {
      console.warn('El archivo quedó guardado, pero no se abrió el menú para compartirlo.', error);
    }

    return `Archivo guardado en Documentos: ${fileName}`;
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return `Descarga iniciada: ${fileName}`;
}

