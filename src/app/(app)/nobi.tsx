import { useRouter } from 'expo-router';
import { ArrowLeft, Check, Dice5, Eye, Image as ImageIcon, Moon, RotateCcw, Sun } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Boutique } from '@/components/nobi/boutique';
import { AppText, NobiCapas, type ParteNobi } from '@/components/ui';
import { COLORES_BOUTIQUE, type ColoresBoutique } from '@/constants/nobi-boutique';
import { PALETAS_NOBI, nobiCapasDesde, nobiCapasUrl, nobiInicial, type NobiArmado, type PaletaNobi } from '@/constants/nobi-paletas';
import { ENCUADRE_BOCA, ENCUADRE_OJO } from '@/constants/nobi-plantilla';
import { type ColorScheme, IconSize, IconStroke, Radius, Spacing } from '@/constants/theme';
import { useMyProfile, useUpdateMyProfile } from '@/hooks/use-profile';
import { useResolvedScheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { useSnackbar } from '@/providers';
import { usePreferencesStore } from '@/store/preferences-store';

type Seccion = ParteNobi | 'sombreros' | 'fondo';
const SECCIONES: readonly Seccion[] = ['cuerpo', 'ojos', 'boca', 'sombreros', 'fondo'];

/** Íconos dibujados: el blob del Nobi (no una nube), su boca y un sombrero. */
const BLOB = 'M12 3.5c2.4 0 3.6 1.6 5.3 2.3 2.2.9 3.7 2.6 3.7 5.4 0 2.2-.8 3.4-.8 5.2 0 2.6-2.3 4.1-4.6 4.1-1.4 0-2.3-.6-3.6-.6s-2.3.6-3.9.6C5.6 20.5 3 18.6 3 15.6c0-1.7.9-2.6.9-4.4C3.9 6.4 7.7 3.5 12 3.5Z';
function Trazo({ d, color, size = IconSize.action }: { d: string; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={d} fill="none" stroke={color} strokeWidth={IconStroke} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
function IconoSeccion({ seccion, color }: { seccion: Seccion; color: string }) {
  if (seccion === 'cuerpo') return <Trazo d={BLOB} color={color} />;
  if (seccion === 'ojos') return <Eye size={IconSize.action} strokeWidth={IconStroke} color={color} />;
  if (seccion === 'boca') return <Trazo d="M6 10c2 5.5 10 5.5 12 0" color={color} />;
  if (seccion === 'sombreros') return <Trazo d="M3 18h18M6 18v-6a6 6 0 0 1 12 0v6M6 14h12" color={color} />;
  return <ImageIcon size={IconSize.action} strokeWidth={IconStroke} color={color} />;
}

/** La muestra de una paleta según la parte: la silueta del cuerpo, un ojo o la sonrisa. */
function Muestra({ paleta, parte, size }: { paleta: PaletaNobi; parte: ParteNobi; size: number }) {
  const armado: NobiArmado = { cuerpo: paleta.id, ojos: paleta.id, boca: paleta.id };
  const encuadre = parte === 'ojos' ? ENCUADRE_OJO : parte === 'boca' ? ENCUADRE_BOCA : undefined;
  return <NobiCapas armado={armado} size={size} partes={[parte]} encuadre={encuadre} />;
}

function Opcion({
  nombre, a11y, elegida, deshabilitada, onPress, c, ancho, children,
}: {
  nombre: string; a11y: string; elegida: boolean; deshabilitada?: boolean; onPress?: () => void; c: ColoresBoutique; ancho: number;
  children?: React.ReactNode;
}) {
  const circulo = Math.min(ancho, 112) - 12;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ selected: elegida, disabled: !!deshabilitada }}
      disabled={deshabilitada}
      onPress={onPress}
      style={({ pressed }) => [styles.opcion, { width: ancho, opacity: deshabilitada ? 0.45 : pressed ? 0.85 : 1 }]}>
      <View
        style={[
          styles.muestra,
          { width: circulo, height: circulo, backgroundColor: c.muestra, borderColor: elegida ? c.contorno : 'transparent' },
        ]}>
        {children}
      </View>
      <AppText variant="label" numberOfLines={2} style={[styles.nombre, { color: c.tinta }]}>
        {nombre}
      </AppText>
    </Pressable>
  );
}

/**
 * "Personalizar a Nobi" (spec 03 RF-A15; T410): el Nobi sobre su pedestal en la boutique y, en un panel, sus partes
 * —Cuerpo, Ojos y Boca— con muestras y nombres, nunca hex. Al cambiar el cuerpo, ojos y boca lo siguen; después se
 * pueden mezclar por separado. Sombreros y Fondo se ven apagados hasta que existan. Se guarda en el perfil como
 * `nobi2:<cuerpo>.<ojos>.<boca>`, sin fondo: cada quien lo ve sobre el de su propio esquema (RF-A11).
 */
export default function NobiHubScreen() {
  const tx = useT();
  const h = tx.profile.nobiHub;
  const router = useRouter();
  // De día o de noche (RF-A15): la primera vez sigue el tema de la app; lo que se elija aquí se queda en el dispositivo.
  const temaDeLaApp = useResolvedScheme();
  const elegidoBoutique = usePreferencesStore((s) => s.boutiqueScheme);
  const setBoutiqueScheme = usePreferencesStore((s) => s.setBoutiqueScheme);
  const scheme: ColorScheme = elegidoBoutique ?? temaDeLaApp;
  const c = COLORES_BOUTIQUE[scheme];
  // Se mide la pantalla real (onLayout): en el navegador de una tablet la ventana puede reportar menos alto que la
  // página, y la escena dejaba una franja vacía abajo.
  const ventana = useWindowDimensions();
  const [medida, setMedida] = useState<{ width: number; height: number } | null>(null);
  const { width, height } = medida ?? ventana;
  const insets = useSafeAreaInsets();
  const showSnackbar = useSnackbar();
  const perfil = useMyProfile();
  const update = useUpdateMyProfile();
  const avatarUrl = perfil.data?.avatar_url;
  const guardado = nobiCapasDesde(avatarUrl);
  const inicial = nobiInicial(avatarUrl);
  const [elegido, setElegido] = useState<NobiArmado | null>(null);
  const [seccion, setSeccion] = useState<Seccion>('cuerpo');
  const armado = elegido ?? inicial;
  const sinCambios = !!guardado && nobiCapasUrl(guardado) === nobiCapasUrl(armado);

  // Teléfono decide los tamaños; apilado, el acomodo: en vertical (teléfono o tablet) el Nobi va arriba y el panel
  // abajo; solo en pantallas anchas y apaisadas el panel va al lado.
  const telefono = width <= 760;
  const apilado = telefono || width / height < 1.1;
  const minimoOpcion = telefono ? 84 : 100;
  const margen = telefono ? Spacing.lg : Spacing['2xl'];
  // Al lado, el panel siempre deja lugar a sus pestañas y a tres columnas de opciones.
  const anchoPanel = apilado ? Math.min(width - margen * 2, 720) : Math.max(176 + 3 * minimoOpcion + 2 * Spacing.sm + Spacing.md * 2 + 4, Math.min(560, width * 0.42));
  // Cuántas caben: el ancho del panel menos su relleno, contando el espacio entre opciones. Apiladas, se estiran
  // para llenar el panel sin dejar hueco a la derecha.
  const columnas = apilado ? Math.max(3, Math.floor((anchoPanel - Spacing.md * 2 + Spacing.sm) / (minimoOpcion + Spacing.sm))) : 3;
  const anchoOpcion = apilado
    ? Math.floor((anchoPanel - Spacing.md * 2 - 2 - Spacing.sm * (columnas - 1)) / columnas)
    : minimoOpcion;

  const elegir = (parte: ParteNobi, id: string) =>
    setElegido(parte === 'cuerpo' ? { cuerpo: id, ojos: id, boca: id } : { ...armado, [parte]: id });
  const azar = () => PALETAS_NOBI[Math.floor(Math.random() * PALETAS_NOBI.length)].id;
  const guardar = () =>
    update.mutate({ avatar_url: nobiCapasUrl(armado) }, { onSuccess: () => showSnackbar({ message: h.saved }) });

  const vidrio = { backgroundColor: c.vidrio, borderColor: c.vidrioBorde };
  const listaPestanas = (
    <View style={[styles.pestanas, apilado ? styles.pestanasFila : [styles.pestanasColumna, { borderRightColor: c.vidrioBorde }]]}>
      {SECCIONES.map((s) => {
        const activa = s === seccion;
        return (
          <Pressable
            key={s}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            onPress={() => setSeccion(s)}
            style={({ pressed }) => [
              styles.pestana,
              { borderColor: activa ? c.contorno : 'transparent', backgroundColor: activa ? c.vidrio2 : 'transparent', opacity: pressed ? 0.85 : 1 },
            ]}>
            <IconoSeccion seccion={s} color={c.tinta} />
            <AppText variant={activa ? 'bodyStrong' : 'body'} style={{ color: c.tinta }}>
              {h.parts[s]}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
  // En teléfono las pestañas van en fila y se deslizan de lado.
  const pestanas = apilado ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.pestanasScroll, { borderBottomColor: c.vidrioBorde }]}>
      {listaPestanas}
    </ScrollView>
  ) : (
    listaPestanas
  );

  const parte = seccion === 'sombreros' || seccion === 'fondo' ? null : seccion;
  const opciones = parte ? (
    <FlatList
      key={`${parte}-${columnas}`}
      data={PALETAS_NOBI}
      numColumns={columnas}
      keyExtractor={(p) => p.id}
      // Sin `extraData` la lista no se vuelve a pintar al cambiar la selección.
      extraData={armado}
      initialNumToRender={PALETAS_NOBI.length}
      contentContainerStyle={styles.rejilla}
      columnWrapperStyle={styles.filaRejilla}
      renderItem={({ item }) => (
        <Opcion
          nombre={item.nombre}
          a11y={h.optionA11y(h.parts[parte], item.nombre)}
          elegida={armado[parte] === item.id}
          onPress={() => elegir(parte, item.id)}
          c={c}
          ancho={anchoOpcion}>
          <Muestra paleta={item} parte={parte} size={Math.min(anchoOpcion, 112) - 28} />
        </Opcion>
      )}
    />
  ) : (
    <View style={[styles.rejilla, styles.filaRejilla]}>
      <Opcion nombre={seccion === 'fondo' ? h.boutique : h.none} a11y={seccion === 'fondo' ? h.boutique : h.none} elegida c={c} ancho={anchoOpcion} />
      <Opcion nombre={h.soon} a11y={h.soon} elegida={false} deshabilitada c={c} ancho={anchoOpcion} />
    </View>
  );

  return (
    <View style={styles.pantalla} onLayout={(e) => setMedida({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <Boutique armado={armado} scheme={scheme} width={width} height={height} apilado={apilado} />
      <View
        style={[
          styles.capa,
          { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.lg, paddingHorizontal: margen },
        ]}>
        <View style={styles.cabeza}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={h.back}
            onPress={() => router.back()}
            hitSlop={8}
            style={({ pressed }) => [styles.redondo, vidrio, { opacity: pressed ? 0.85 : 1 }]}>
            <ArrowLeft size={IconSize.action} strokeWidth={IconStroke} color={c.tinta} />
          </Pressable>
          <View style={[styles.tema, vidrio]} accessibilityRole="radiogroup" accessibilityLabel={h.scene}>
            {(['light', 'dark'] as const).map((valor) => {
              const activo = scheme === valor;
              const Icono = valor === 'light' ? Sun : Moon;
              const nombre = valor === 'light' ? h.sceneLight : h.sceneDark;
              return (
                <Pressable
                  key={valor}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: activo, checked: activo }}
                  accessibilityLabel={h.sceneA11y(nombre)}
                  onPress={() => setBoutiqueScheme(valor)}
                  style={({ pressed }) => [
                    styles.temaOpcion,
                    telefono ? styles.temaSoloIcono : null,
                    activo ? { backgroundColor: c.seleccion } : null,
                    { opacity: pressed ? 0.85 : 1 },
                  ]}>
                  <Icono size={IconSize.inline} strokeWidth={IconStroke} color={activo ? c.sobreSeleccion : c.tinta} />
                  {telefono ? null : (
                    <AppText variant="label" style={{ color: activo ? c.sobreSeleccion : c.tinta }}>
                      {nombre}
                    </AppText>
                  )}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.flex} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setElegido({ cuerpo: azar(), ojos: azar(), boca: azar() })}
            style={({ pressed }) => [styles.pastilla, vidrio, { opacity: pressed ? 0.85 : 1 }]}>
            <Dice5 size={IconSize.inline} strokeWidth={IconStroke} color={c.tinta} />
            <AppText variant="bodyStrong" style={{ color: c.tinta }}>
              {h.random}
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={h.reset}
            onPress={() => setElegido(null)}
            hitSlop={8}
            style={({ pressed }) => [styles.redondo, vidrio, { opacity: pressed ? 0.85 : 1 }]}>
            <RotateCcw size={IconSize.inline} strokeWidth={IconStroke} color={c.tinta} />
          </Pressable>
        </View>
        <View style={[styles.titulo, apilado ? null : styles.tituloAncho]}>
          <Trazo d={BLOB} color={c.tinta} size={telefono ? 32 : 44} />
          <View style={styles.flex}>
            <AppText variant={telefono ? 'heading' : 'title'} accessibilityRole="header" style={{ color: c.tinta }}>
              {h.title}
            </AppText>
            <AppText variant={telefono ? 'label' : 'body'} style={{ color: c.tinta2 }}>
              {h.subtitle}
            </AppText>
          </View>
        </View>

        <View style={[styles.cuerpo, apilado ? styles.cuerpoApilado : null]}>
          <View
            style={[
              styles.panel,
              { width: anchoPanel, backgroundColor: c.panel, borderColor: c.vidrioBorde, maxHeight: apilado ? height * 0.42 : height * 0.62 },
              apilado ? styles.panelApilado : styles.panelAncho,
            ]}>
            {pestanas}
            <View style={styles.flex}>
              {apilado ? null : (
                <AppText variant="heading" style={[styles.seccionTitulo, { color: c.tinta }]}>
                  {h.parts[seccion]}
                </AppText>
              )}
              {opciones}
            </View>
          </View>
        </View>

        <View style={styles.pie}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: sinCambios || update.isPending }}
            disabled={sinCambios || update.isPending}
            onPress={guardar}
            style={({ pressed }) => [
              styles.guardar,
              { borderColor: c.contorno, backgroundColor: c.vidrio, opacity: sinCambios ? 0.5 : pressed ? 0.85 : 1 },
              telefono ? styles.flex : null,
            ]}>
            <Check size={IconSize.action} strokeWidth={IconStroke} color={c.tinta} />
            <AppText variant="bodyStrong" style={[styles.guardarTexto, { color: c.tinta }]}>
              {h.save}
            </AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1 },
  capa: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, gap: Spacing.md },
  flex: { flex: 1 },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  redondo: { width: 48, height: 48, borderRadius: Radius.full, borderCurve: 'continuous', borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tema: { height: 48, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, padding: Spacing.xs, borderRadius: Radius.full, borderCurve: 'continuous', borderWidth: 1 },
  temaOpcion: {
    height: 38, minWidth: 44, paddingHorizontal: Spacing.md, borderRadius: Radius.full, borderCurve: 'continuous',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs,
  },
  temaSoloIcono: { paddingHorizontal: Spacing.sm },
  pastilla: {
    height: 48, paddingHorizontal: Spacing.lg, borderRadius: Radius.full, borderCurve: 'continuous', borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
  },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  tituloAncho: { marginLeft: Spacing['2xl'], marginTop: Spacing.lg, maxWidth: 560 },
  cuerpo: { flex: 1, justifyContent: 'center' },
  cuerpoApilado: { justifyContent: 'flex-end', alignItems: 'center' },
  panel: { borderRadius: Radius.xl, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden' },
  panelAncho: { flexDirection: 'row' },
  panelApilado: { flexDirection: 'column' },
  pestanas: { gap: Spacing.xs, padding: Spacing.md },
  pestanasColumna: { width: 176, borderRightWidth: 1 },
  pestanasFila: { flexDirection: 'row' },
  pestanasScroll: { flexGrow: 0, borderBottomWidth: 1 },
  pestana: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: 48, paddingHorizontal: Spacing.md,
    borderRadius: Radius.full, borderCurve: 'continuous', borderWidth: 2,
  },
  seccionTitulo: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg },
  rejilla: { padding: Spacing.md, gap: Spacing.md },
  filaRejilla: { gap: Spacing.sm },
  opcion: { alignItems: 'center', gap: Spacing.xs },
  muestra: { borderRadius: Radius.full, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  nombre: { textAlign: 'center' },
  pie: { flexDirection: 'row', justifyContent: 'flex-end' },
  guardar: {
    minHeight: 56, paddingHorizontal: Spacing.xl, borderRadius: Radius.full, borderCurve: 'continuous', borderWidth: 2,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
  },
  guardarTexto: { fontSize: 18 },
});
