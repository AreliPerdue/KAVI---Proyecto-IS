import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronLeft,
  Frame,
  GitCommitVertical,
  ImagePlus,
  Layers,
  ListChecks,
  Music,
  Plus,
  Quote,
  Scissors,
  Search,
  Shapes,
  Smile,
  Star,
  Sticker,
  SwatchBook,
  Type,
} from 'lucide-react-native';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText, IconButton, Segmented } from '@/components/ui';
import { ASSETS_DE_LIENZO } from '@/constants/canvas-assets';
import { IconSize, IconStroke, MinTouchTarget, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { needsOutline } from '@/lib/color';
import { VARIANTES_DE_POLAROID, type VarianteDePolaroid } from '@/lib/library/canvas';
import { buscarPiezas, CATEGORIAS_DE_AGREGAR, type PiezaBase, type PiezaDeAgregar, sePoneDirecto } from '@/lib/library/canvas-add';
import { FORMA_GRIS, MARCO_POLAROID, PELICULA, SIN_FOTO, TINTA_DE_TEXTO, TRAZOS_DE_FORMA } from '@/lib/library/canvas-shapes';
import { FORMAS_DE_LIENZO, type FormaDeLienzo } from '@/lib/library/reader-protocol';
import { usePreferencesStore } from '@/store/preferences-store';

type Textos = ReturnType<typeof useT>['library']['canvas'];

export const ICONO_DE_PIEZA: Record<PiezaBase, typeof Type> = {
  text: Type,
  image: ImagePlus,
  shape: Shapes,
  sticker: Sticker,
  assets: Layers,
  polaroid: Frame,
  swatch: SwatchBook,
  quote: Quote,
  rating: Star,
  book: BookOpen,
  fragment: Scissors,
  stat: ChartNoAxesColumn,
  checklist: ListChecks,
  mood: Smile,
  song: Music,
  date: CalendarDays,
  timeline: GitCommitVertical,
};

const baseDe = (p: PiezaDeAgregar): PiezaBase => (p.startsWith('polaroid:') ? 'polaroid' : p.startsWith('shape:') ? 'shape' : p.startsWith('asset:') ? 'assets' : (p as PiezaBase));

/** El nombre de una pieza en el idioma de la app: la base, su variante de polaroid, su forma o su papel. */
export function nombreDePieza(p: PiezaDeAgregar, c: Textos): string {
  if (p.startsWith('polaroid:')) return c.addPanel.polaroidName(c.variants[p.slice(9) as VarianteDePolaroid]);
  if (p.startsWith('shape:')) return c.shapes[p.slice(6) as FormaDeLienzo];
  if (p.startsWith('asset:')) {
    const a = ASSETS_DE_LIENZO.find((x) => x.id === p.slice(6));
    return a ? (c.assets.names as Record<string, string>)[a.nombre] ?? a.nombre : c.assets.title;
  }
  const b = p as PiezaBase;
  if (b === 'checklist' || b === 'mood' || b === 'song' || b === 'date' || b === 'timeline') return c.more[b];
  if (b === 'assets') return c.assets.title;
  return c[b];
}

/** Cómo empieza una forma nueva (RF-CC27): su color (sin él, el gris neutro) y si va con relleno o en contorno. */
export type FormaNueva = { color: string | null; contorno: boolean };

/** Un arrastre de una pieza del panel a la página (RF-CC29), en px de la ventana. */
export type Arrastre = { tipo: 'inicio' | 'mover' | 'soltar'; x: number; y: number } | { tipo: 'cancelar' };

/**
 * El panel "Agregar" del lienzo (spec 13h, RF-CC26 – RF-CC28; T391): las piezas por categoría con Recientes y Buscar;
 * Polaroid y Forma abren su página con un dibujo de cada variante. En la web ancha es un panel fijo a la izquierda
 * (`modo="panel"`); en el teléfono va dentro de la hoja de "+ Agregar". Tocar una pieza la pide (`onElegir`); en la web,
 * las que se ponen sin pedir nada también se arrastran a la página (`onArrastre`, RF-CC29).
 */
export function CanvasAddPanel({
  modo,
  onElegir,
  formaNueva,
  onFormaNueva,
  onMasColores,
  onArrastre,
}: {
  modo: 'panel' | 'hoja';
  onElegir: (p: PiezaDeAgregar) => void;
  formaNueva: FormaNueva;
  onFormaNueva: (f: FormaNueva) => void;
  onMasColores: () => void;
  onArrastre?: (p: PiezaDeAgregar, a: Arrastre) => void;
}) {
  const theme = useTheme();
  const c = useT().library.canvas;
  const t = c.addPanel;
  const [pagina, setPagina] = useState<'inicio' | 'polaroid' | 'forma'>('inicio');
  const [buscar, setBuscar] = useState('');
  const recientes = usePreferencesStore((s) => s.recentCanvasPieces);
  const recientesDeColor = usePreferencesStore((s) => s.recentColors);

  const tocar = (p: PiezaDeAgregar) => {
    if (p === 'polaroid') return setPagina('polaroid');
    if (p === 'shape') return setPagina('forma');
    onElegir(p);
  };
  const arrastre = (p: PiezaDeAgregar) => (onArrastre && sePoneDirecto(p) ? (a: Arrastre) => onArrastre(p, a) : undefined);
  const icono = (p: PiezaDeAgregar, color = theme.text) => {
    const Icono = ICONO_DE_PIEZA[baseDe(p)];
    return <Icono size={IconSize.action} strokeWidth={IconStroke} color={color} />;
  };

  if (pagina !== 'inicio') {
    const esPolaroid = pagina === 'polaroid';
    return (
      <View style={styles.cuerpo}>
        <View style={styles.encabezado}>
          <IconButton label={t.back} onPress={() => setPagina('inicio')}>
            <ChevronLeft size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
          </IconButton>
          <AppText variant="heading" accessibilityRole="header">
            {esPolaroid ? c.polaroid : c.shapeTitle}
          </AppText>
        </View>
        <AppText variant="label" color="textSecondary">
          {onArrastre ? t.dragHint : t.tapHint}
        </AppText>
        {esPolaroid ? (
          <View style={styles.rejilla}>
            {VARIANTES_DE_POLAROID.map((v) => (
              <Pieza key={v} etiqueta={c.variants[v]} onPress={() => onElegir(`polaroid:${v}`)} onArrastre={arrastre(`polaroid:${v}`)} grande>
                <DibujoDePolaroid variante={v} />
              </Pieza>
            ))}
          </View>
        ) : (
          <>
            <AppText variant="caption" color="textSecondary">
              {t.fill.toUpperCase()}
            </AppText>
            <View style={styles.colores}>
              {[null, '#FFFFFF', TINTA_DE_TEXTO, ...recientesDeColor.slice(0, 4)].map((color) => {
                const elegido = formaNueva.color === color;
                const muestra = color ?? FORMA_GRIS;
                return (
                  <Pressable
                    key={color ?? 'gris'}
                    accessibilityRole="radio"
                    accessibilityLabel={`${t.fill} ${muestra}`}
                    accessibilityState={{ checked: elegido }}
                    onPress={() => onFormaNueva({ ...formaNueva, color })}
                    hitSlop={6}
                    style={[styles.anillo, { borderColor: elegido ? theme.ink : 'transparent' }]}>
                    <View style={[styles.color, { backgroundColor: muestra, borderColor: needsOutline(muestra, theme.surface) ? theme.textTertiary : 'transparent' }]} />
                  </Pressable>
                );
              })}
              <IconButton label={t.moreColors} onPress={onMasColores}>
                <Plus size={IconSize.inline} strokeWidth={IconStroke} color={theme.textSecondary} />
              </IconButton>
            </View>
            <Segmented
              label={t.fill}
              options={[
                { value: 'filled', label: t.fillModes.filled },
                { value: 'outline', label: t.fillModes.outline },
              ]}
              value={formaNueva.contorno ? 'outline' : 'filled'}
              onChange={(v) => onFormaNueva({ ...formaNueva, contorno: v === 'outline' })}
              fullWidth
            />
            <View style={styles.rejilla}>
              {FORMAS_DE_LIENZO.map((f) => (
                <Pieza key={f} etiqueta={c.shapes[f]} onPress={() => onElegir(`shape:${f}`)} onArrastre={arrastre(`shape:${f}`)} grande>
                  <Svg width={44} height={f === 'rect' ? 31 : 44} viewBox="0 0 100 100" preserveAspectRatio="none">
                    <Path
                      d={TRAZOS_DE_FORMA[f]}
                      fill={formaNueva.contorno ? 'none' : (formaNueva.color ?? FORMA_GRIS)}
                      stroke={formaNueva.contorno ? (formaNueva.color ?? theme.text) : undefined}
                      strokeWidth={formaNueva.contorno ? 6 : 0}
                    />
                  </Svg>
                </Pieza>
              ))}
            </View>
          </>
        )}
      </View>
    );
  }

  const resultados = buscarPiezas(buscar, (p) => nombreDePieza(p, c));
  return (
    <View style={styles.cuerpo}>
      <View style={[styles.buscar, { backgroundColor: theme.surfaceAlt }]}>
        <Search size={IconSize.inline} strokeWidth={IconStroke} color={theme.textTertiary} />
        <TextInput
          value={buscar}
          onChangeText={setBuscar}
          placeholder={t.search}
          placeholderTextColor={theme.textTertiary}
          accessibilityLabel={t.searchLabel}
          style={[styles.campo, { color: theme.text }]}
          returnKeyType="search"
          autoCorrect={false}
        />
      </View>
      {buscar.trim() ? (
        resultados.length ? (
          <View style={styles.rejilla}>
            {resultados.map((p) => (
              <Pieza key={p} etiqueta={nombreDePieza(p, c)} onPress={() => tocar(p)} onArrastre={arrastre(p)}>
                {icono(p)}
              </Pieza>
            ))}
          </View>
        ) : (
          <AppText variant="body" color="textSecondary">
            {t.noResults(buscar.trim())}
          </AppText>
        )
      ) : (
        <>
          {recientes.length ? (
            <Seccion titulo={t.recent}>
              <View style={styles.chips}>
                {recientes.map((p) => (
                  <Pressable
                    key={p}
                    accessibilityRole="button"
                    accessibilityLabel={`${t.recent}: ${nombreDePieza(p, c)}`}
                    onPress={() => tocar(p)}
                    style={({ pressed }) => [styles.chip, { borderColor: theme.border, backgroundColor: pressed ? theme.surfaceAlt : 'transparent' }]}>
                    <AppText variant="label" numberOfLines={1}>
                      {nombreDePieza(p, c)}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </Seccion>
          ) : null}
          {CATEGORIAS_DE_AGREGAR.map((cat) => (
            <Seccion key={cat.clave} titulo={t.categories[cat.clave]}>
              <View style={styles.rejilla}>
                {cat.piezas.map((p) => (
                  <Pieza key={p} etiqueta={nombreDePieza(p, c)} onPress={() => tocar(p)} onArrastre={arrastre(p)}>
                    {icono(p)}
                  </Pieza>
                ))}
              </View>
            </Seccion>
          ))}
        </>
      )}
      {modo === 'panel' ? <View style={styles.final} /> : null}
    </View>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={styles.seccion}>
      <AppText variant="caption" color="textSecondary" accessibilityRole="header">
        {titulo.toUpperCase()}
      </AppText>
      {children}
    </View>
  );
}

/**
 * Una pieza de la cuadrícula: su dibujo y su nombre. En la web, si se puede arrastrar, un arrastre de más de unos
 * píxeles la lleva a la página (RF-CC29) y Esc lo cancela; soltarla no cuenta como un toque.
 */
function Pieza({
  etiqueta,
  onPress,
  onArrastre,
  grande,
  children,
}: {
  etiqueta: string;
  onPress: () => void;
  onArrastre?: (a: Arrastre) => void;
  grande?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  const ref = useRef<View>(null);
  const seArrastro = useRef(false);
  // El arrastre sigue aunque la pantalla se vuelva a dibujar a medio camino: se escucha una vez y se avisa al de ahora.
  const avisar = useRef(onArrastre);
  useEffect(() => {
    avisar.current = onArrastre;
  });
  const arrastrable = !!onArrastre;
  useEffect(() => {
    if (Platform.OS !== 'web' || !arrastrable) return;
    const onArrastre = (a: Arrastre) => avisar.current?.(a);
    const el = ref.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    let inicio: { x: number; y: number; id: number } | null = null;
    let arrastrando = false;
    const terminar = () => {
      if (inicio && arrastrando) el.releasePointerCapture?.(inicio.id);
      inicio = null;
      arrastrando = false;
    };
    const abajo = (e: PointerEvent) => {
      if (e.button !== 0) return;
      inicio = { x: e.clientX, y: e.clientY, id: e.pointerId };
    };
    const mover = (e: PointerEvent) => {
      if (!inicio) return;
      if (!arrastrando) {
        if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 6) return;
        arrastrando = true;
        // Con la captura, los movimientos siguen llegando aquí aunque el puntero pase sobre la página (otro iframe).
        el.setPointerCapture?.(inicio.id);
        onArrastre({ tipo: 'inicio', x: e.clientX, y: e.clientY });
      }
      onArrastre({ tipo: 'mover', x: e.clientX, y: e.clientY });
    };
    const arriba = (e: PointerEvent) => {
      if (arrastrando) {
        seArrastro.current = true;
        onArrastre({ tipo: 'soltar', x: e.clientX, y: e.clientY });
      }
      terminar();
    };
    const cancelar = () => {
      if (arrastrando) onArrastre({ tipo: 'cancelar' });
      terminar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && arrastrando) cancelar();
    };
    el.addEventListener('pointerdown', abajo);
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerup', arriba);
    el.addEventListener('pointercancel', cancelar);
    window.addEventListener('keydown', tecla);
    return () => {
      el.removeEventListener('pointerdown', abajo);
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerup', arriba);
      el.removeEventListener('pointercancel', cancelar);
      window.removeEventListener('keydown', tecla);
    };
  }, [arrastrable]);
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={() => {
        if (seArrastro.current) {
          seArrastro.current = false;
          return;
        }
        onPress();
      }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.pieza,
        grande ? styles.piezaGrande : null,
        { backgroundColor: theme.surfaceAlt, borderColor: hovered ? theme.textTertiary : 'transparent' },
        pressed ? styles.apretada : null,
      ]}>
      <View style={styles.dibujo}>{children}</View>
      <AppText variant={grande ? 'label' : 'caption'} numberOfLines={2} style={styles.nombre}>
        {etiqueta}
      </AppText>
    </Pressable>
  );
}

/** Cada variante de polaroid dibujada en chiquito (RF-CC27), como se ve en la página. */
export function DibujoDePolaroid({ variante }: { variante: VarianteDePolaroid }) {
  const foto = { backgroundColor: SIN_FOTO };
  const marco = (ancho: number, alto: number, extra?: ReactNode, giro = 0) => (
    <View style={{ width: ancho, height: alto, backgroundColor: MARCO_POLAROID, padding: 3, paddingBottom: alto * 0.2, transform: giro ? [{ rotate: `${giro}deg` }] : undefined }}>
      <View style={[styles.lleno, foto]} />
      {extra}
    </View>
  );
  if (variante === 'film') {
    return (
      <View style={{ width: 22, height: 50, backgroundColor: PELICULA, paddingHorizontal: 4, paddingVertical: 3, gap: 2, borderLeftWidth: 1.5, borderRightWidth: 1.5, borderStyle: 'dotted', borderColor: '#FFFFFF' }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.lleno, foto]} />
        ))}
      </View>
    );
  }
  if (variante === 'double') {
    return (
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {marco(26, 32)}
        {marco(26, 32)}
      </View>
    );
  }
  if (variante === 'stack') {
    return (
      <View style={{ width: 44, height: 50, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute' }}>{marco(34, 42, null, -8)}</View>
        <View style={{ position: 'absolute' }}>{marco(34, 42, null, 5)}</View>
      </View>
    );
  }
  if (variante === 'mini') return marco(26, 36);
  if (variante === 'caption') return marco(38, 46, <View style={{ position: 'absolute', bottom: 4, left: 10, right: 10, height: 2, backgroundColor: '#7C7C7C' }} />);
  if (variante === 'tape')
    return (
      <View style={{ paddingTop: 4 }}>
        {marco(38, 44)}
        <View style={{ position: 'absolute', top: 0, left: 10, width: 18, height: 7, backgroundColor: 'rgba(214,210,200,0.85)' }} />
      </View>
    );
  return marco(38, 46);
}

/** El panel encogido a una columna de iconos (RF-CC32): cuando la ventana no da para los dos paneles. */
export function CanvasAddRail({ onElegir, onExpandir }: { onElegir: (p: PiezaDeAgregar) => void; onExpandir: () => void }) {
  const theme = useTheme();
  const c = useT().library.canvas;
  const piezas: PiezaBase[] = ['text', 'image', 'shape', 'sticker', 'assets', 'polaroid', 'quote', 'rating', 'book'];
  return (
    <ScrollView contentContainerStyle={styles.riel}>
      {piezas.map((p, i) => {
        const Icono = ICONO_DE_PIEZA[p];
        return (
          <View key={p}>
            {i === 3 || i === 6 ? <View style={[styles.separador, { backgroundColor: theme.border }]} /> : null}
            <IconButton label={nombreDePieza(p, c)} onPress={() => (p === 'polaroid' || p === 'shape' ? onExpandir() : onElegir(p))}>
              <Icono size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
            </IconButton>
          </View>
        );
      })}
      <View style={[styles.separador, { backgroundColor: theme.border }]} />
      <IconButton label={c.addPanel.expand} onPress={onExpandir}>
        <Plus size={IconSize.action} strokeWidth={IconStroke} color={theme.text} />
      </IconButton>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cuerpo: { gap: Spacing.lg },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginLeft: -Spacing.sm },
  buscar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, minHeight: MinTouchTarget, borderRadius: Radius.md, borderCurve: 'continuous' },
  campo: { flex: 1, fontSize: 16, minHeight: MinTouchTarget },
  seccion: { gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: { borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: Spacing.md, minHeight: 36, justifyContent: 'center', maxWidth: '100%' },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  pieza: {
    width: '31%',
    flexGrow: 1,
    maxWidth: '33%',
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
  },
  piezaGrande: { width: '47%', maxWidth: '50%', minHeight: 112 },
  apretada: { opacity: 0.85 },
  dibujo: { minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  nombre: { textAlign: 'center' },
  colores: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.xs },
  anillo: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  color: { width: 26, height: 26, borderRadius: 13, borderWidth: 1 },
  lleno: { flex: 1 },
  final: { height: Spacing.lg },
  riel: { alignItems: 'center', gap: Spacing.xs, paddingVertical: Spacing.sm },
  separador: { height: StyleSheet.hairlineWidth, width: 32, marginVertical: Spacing.xs, alignSelf: 'center' },
});
