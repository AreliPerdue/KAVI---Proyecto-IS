/** Lo que KAVI saca de un archivo al importarlo, antes de que la persona lo corrija (RF-BL12). */
export type DatosLibro = {
  title?: string;
  authors: string[];
  genres: string[];
  /** En PDF y en un cómic; un EPUB se reacomoda y no tiene páginas fijas. */
  pageCount: number | null;
  /** La imagen de portada, si el archivo la trae. */
  cover: { bytes: Uint8Array; mime: string; ext: string } | null;
  /** La saga y el número, si el EPUB los trae (RF-BL24). */
  serie?: { nombre: string; numero: number | null } | null;
  /** Editorial y sinopsis, si el EPUB las trae (RF-BL19). */
  editorial?: string;
  sinopsis?: string;
};

/** Un archivo elegido para importar, ya leído. */
export type ArchivoElegido = { name: string; mime: string; bytes: Uint8Array };

/** Los formatos que se traen (T319 suma Kindle, FB2 y cómic); todos menos el PDF se abren con foliate. */
export type FormatoLibro = 'pdf' | 'epub' | 'mobi' | 'azw3' | 'fb2' | 'cbz';
