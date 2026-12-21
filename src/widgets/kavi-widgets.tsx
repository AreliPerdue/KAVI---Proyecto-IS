'use no memo';
/**
 * Los widgets de la pantalla de inicio en Android (spec 04, RF-C21; T355): Hoy, Seguir leyendo y Una lista. Se pintan
 * con los primitivos de `react-native-android-widget` (sin hooks ni componentes de React Native) a partir de la foto
 * que deja la app (`lib/widgets/snapshot`). Tocar un renglón abre ese lugar de KAVI; el círculo de un pendiente lo
 * palomea sin abrir la app.
 */
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';

import { actividadesPorVenir, diaLocal, type FotoDeWidgets } from '@/lib/widgets/snapshot';
import { coloresDe, type Esquema, hexO } from '@/widgets/colors';

export const ACCION_PALOMEAR = 'PALOMEAR';

const abrir = (ruta: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `kavi://${ruta}` } });

function Marco({ esquema, children, ruta }: { esquema: Esquema; children: unknown; ruta: string }) {
  const c = coloresDe(esquema);
  return (
    <FlexWidget
      {...abrir(ruta)}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        flexDirection: 'column',
        backgroundColor: c.fondo,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: c.borde,
        padding: 14,
        overflow: 'hidden',
      }}>
      {children}
    </FlexWidget>
  );
}

function Aviso({ texto, esquema }: { texto: string; esquema: Esquema }) {
  return <TextWidget text={texto} maxLines={3} style={{ fontSize: 13, color: coloresDe(esquema).texto2 }} />;
}

/** Hoy: lo que queda del día, con el color de cada actividad; tocar una la abre. */
export function WidgetHoy({ foto, ahora, esquema }: { foto: FotoDeWidgets | null; ahora: Date; esquema: Esquema }) {
  const c = coloresDe(esquema);
  const hoy = diaLocal(ahora);
  const dia = foto?.dias[hoy];
  const titulo = foto?.titulos[hoy] ?? '';
  const quedan = dia ? actividadesPorVenir(dia, ahora) : [];
  return (
    <Marco esquema={esquema} ruta="calendar">
      <TextWidget text={titulo || 'KAVI'} maxLines={1} truncate="END" style={{ fontSize: 15, fontWeight: '700', color: c.texto, marginBottom: 8 }} />
      {!foto || !dia ? (
        <Aviso esquema={esquema} texto={foto?.textos.abreKavi ?? 'Abre KAVI para ver tu día.'} />
      ) : !quedan.length ? (
        <Aviso esquema={esquema} texto={foto.textos.nadaMas} />
      ) : (
        quedan.map((a) => (
          <FlexWidget key={a.id} {...abrir(`activity/${a.id}`)} style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', marginBottom: 6 }}>
            <FlexWidget style={{ width: 4, height: 30, borderRadius: 2, backgroundColor: hexO(a.color, c.neutro), marginRight: 8 }} />
            <FlexWidget style={{ flexDirection: 'column', flex: 1 }}>
              <TextWidget text={a.todoElDia ? foto.textos.todoElDia : a.hora} maxLines={1} style={{ fontSize: 11, color: c.texto2 }} />
              <TextWidget text={a.titulo} maxLines={1} truncate="END" style={{ fontSize: 14, color: c.texto }} />
            </FlexWidget>
          </FlexWidget>
        ))
      )}
    </Marco>
  );
}

/** Seguir leyendo: la portada, el título y cuánto lleva; tocarlo abre el lector donde se quedó. */
export function WidgetLectura({ foto, esquema }: { foto: FotoDeWidgets | null; esquema: Esquema }) {
  const c = coloresDe(esquema);
  const libro = foto?.libro;
  if (!libro) {
    return (
      <Marco esquema={esquema} ruta="library">
        <TextWidget text={foto?.textos.seguirLeyendo ?? 'Seguir leyendo'} style={{ fontSize: 15, fontWeight: '700', color: c.texto, marginBottom: 8 }} />
        <Aviso esquema={esquema} texto={foto?.textos.sinLibro ?? 'Abre KAVI para ver tu libro.'} />
      </Marco>
    );
  }
  const hecho = Math.min(Math.max(libro.fraccion, 0), 1);
  return (
    <Marco esquema={esquema} ruta={`book/${libro.id}`}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 'match_parent', alignItems: 'center' }}>
        {libro.portada ? (
          <ImageWidget image={libro.portada as `data:image${string}`} imageWidth={64} imageHeight={96} radius={6} />
        ) : (
          <FlexWidget style={{ width: 64, height: 96, borderRadius: 6, backgroundColor: hexO(libro.color, c.neutro) }} />
        )}
        <FlexWidget style={{ flexDirection: 'column', flex: 1, marginLeft: 12 }}>
          <TextWidget text={foto.textos.seguirLeyendo} maxLines={1} style={{ fontSize: 11, color: c.texto2 }} />
          <TextWidget text={libro.titulo} maxLines={2} truncate="END" style={{ fontSize: 15, fontWeight: '700', color: c.texto, marginBottom: 4 }} />
          <TextWidget text={libro.avance} maxLines={1} style={{ fontSize: 12, color: c.texto2, marginBottom: 6 }} />
          <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 4, borderRadius: 2, backgroundColor: c.borde, overflow: 'hidden' }}>
            {hecho > 0 ? <FlexWidget style={{ flex: hecho, height: 4, backgroundColor: c.tinta }} /> : null}
            {hecho < 1 ? <FlexWidget style={{ flex: 1 - hecho, height: 4 }} /> : null}
          </FlexWidget>
        </FlexWidget>
      </FlexWidget>
    </Marco>
  );
}

/** Una lista: sus pendientes; el círculo palomea sin abrir la app, el texto abre la lista. */
export function WidgetLista({ foto, esquema }: { foto: FotoDeWidgets | null; esquema: Esquema }) {
  const c = coloresDe(esquema);
  const lista = foto?.lista;
  if (!lista) {
    return (
      <Marco esquema={esquema} ruta="lists">
        <Aviso esquema={esquema} texto={foto?.textos.sinLista ?? 'Abre KAVI para ver tu lista.'} />
      </Marco>
    );
  }
  const color = hexO(lista.color, c.tinta);
  return (
    <Marco esquema={esquema} ruta={`list/${lista.id}`}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <FlexWidget style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, marginRight: 8 }} />
        <TextWidget text={lista.nombre} maxLines={1} truncate="END" style={{ fontSize: 15, fontWeight: '700', color: c.texto }} />
      </FlexWidget>
      {!lista.pendientes.length ? (
        <Aviso esquema={esquema} texto={foto.textos.nadaMas} />
      ) : (
        lista.pendientes.map((p) => (
          <FlexWidget key={p.id} style={{ flexDirection: 'row', alignItems: 'center', width: 'match_parent', marginBottom: 6 }}>
            <FlexWidget
              clickAction={ACCION_PALOMEAR}
              clickActionData={{ itemId: p.id }}
              accessibilityLabel={p.titulo}
              style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginRight: 6 }}>
              <FlexWidget style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: color }} />
            </FlexWidget>
            <TextWidget text={p.titulo} maxLines={1} truncate="END" style={{ fontSize: 14, color: c.texto }} />
          </FlexWidget>
        ))
      )}
      {lista.mas ? <TextWidget text={lista.mas} style={{ fontSize: 12, color: c.texto3 }} /> : null}
    </Marco>
  );
}
