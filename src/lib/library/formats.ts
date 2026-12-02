import type { LibraryKind } from '@/types/domain';

/**
 * Los libros que se abren con foliate (spec 13g, RF-BX1 – RF-BX2; T319): el EPUB y, desde T319, Kindle sin candado
 * (MOBI, AZW3), FB2 y cómic (CBZ). Se leen igual que un EPUB: su lugar es un CFI y sus subrayados también.
 */
export const DE_FOLIATE = ['epub', 'mobi', 'azw3', 'fb2', 'cbz'] as const;

export const seLeeConFoliate = (kind: LibraryKind | null | undefined): boolean => !!kind && (DE_FOLIATE as readonly string[]).includes(kind);

/** El nombre con que el motor le pasa el archivo a foliate: reconoce el cómic y el FB2 por su extensión. */
export const nombreParaElMotor = (filePath: string | null | undefined) => filePath?.split('/').pop() || 'libro.epub';

/**
 * Con qué extensión se guarda un libro importado (T319): foliate reconoce el cómic y el FB2 por el nombre del
 * archivo, así que se guarda con la de su formato aunque se haya bajado con otra. Un FB2 en zip es `.fbz`.
 */
export function extensionDe(formato: 'pdf' | (typeof DE_FOLIATE)[number], bytes: Uint8Array): string {
  if (formato === 'fb2') return bytes[0] === 0x50 && bytes[1] === 0x4b ? 'fbz' : 'fb2';
  return formato;
}
