-- KAVI Library · Más formatos (spec 13g, RF-BX1 – RF-BX2; T319): Kindle sin candado (MOBI, AZW3), FB2 y cómic (CBZ).
--
-- Se leen con foliate igual que un EPUB (su lugar es un CFI); aquí solo se dejan entrar como tipos de libro. Un FB2
-- en zip se guarda como `fb2` (su archivo termina en `.fbz`). El club de lectura sigue siendo solo para PDF y EPUB.

alter table public.library_items drop constraint if exists library_items_kind_check;
alter table public.library_items add constraint library_items_kind_check check (kind in (
  'pdf', 'epub', 'mobi', 'azw3', 'fb2', 'cbz', 'docx', 'pages', 'pptx', 'keynote', 'xlsx', 'numbers',
  'notebook', 'journal', 'album'
));

alter table public.library_items drop constraint if exists library_items_family_kind;
alter table public.library_items add constraint library_items_family_kind check (
  (family = 'book' and kind in ('pdf', 'epub', 'mobi', 'azw3', 'fb2', 'cbz', 'docx', 'pages', 'pptx', 'keynote', 'xlsx', 'numbers'))
  or (family = 'creation' and kind in ('notebook', 'journal', 'album'))
);
