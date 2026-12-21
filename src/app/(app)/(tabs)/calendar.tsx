import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-worklets';

import { applyFilters, CalendarHeader, DayView, DueRemindersBanner, FilterSheet, MonthView, WeekView } from '@/components/calendar';
import { CalendarDays } from 'lucide-react-native';

import { AgendaView } from '@/components/calendar/agenda-view';
import { ThreeDaysView } from '@/components/calendar/three-days-view';
import { DayItemsStrip } from '@/components/lists/day-items-strip';
import { DayListsPanel } from '@/components/lists/day-lists-panel';
import {
  birthdaysToActivities,
  holidaysToActivities,
  cumpleañerosDe,
  isDerivedActivity,
  isListDerived,
  LIST_ITEM_PREFIX,
  listItemsToActivities,
  routineListIdOf,
  routinesToActivities,
  workoutsToActivities,
} from '@/components/calendar/derived';
import { blocksToActivities, isOverlayActivity } from '@/components/calendar/overlay';
import { PeopleTabs } from '@/components/calendar/people-tabs';
import { AppText, EmptyState, ErrorState, Fab, Screen, Skeleton } from '@/components/ui';
import { IconStroke, Spacing } from '@/constants/theme';
import { useActivitiesRange, usePrefetchAdjacentRanges } from '@/hooks/use-activities-range';
import { useAvailability } from '@/hooks/use-availability';
import { useContacts, usePeopleColors } from '@/hooks/use-connections';
import { useMyProfile } from '@/hooks/use-profile';
import { useWorkouts } from '@/hooks/use-workouts';
import { usePreferencesStore } from '@/store/preferences-store';
import { useListItemsByDate, useListMutations, useLists, useListRunsByDate, useOverdueListItems } from '@/hooks/use-lists';
import { rutinasEnRango } from '@/lib/list-runs';
import { useShrinkOnScroll } from '@/hooks/use-shrink-on-scroll';
import { useColorblind, useDimensionPalette, useTheme } from '@/hooks/use-theme';
import { withSafeColor } from '@/lib/color-vision';
import { fromDayKey, rangeForView, shiftAnchor, toDayKey } from '@/lib/dates';
import { useAuth, useSnackbar } from '@/providers';
import { extendRecurrenceHorizon } from '@/services/activities';
import { DEFAULT_VIEW, useCalendarStore } from '@/store/calendar-store';
import type { Activity, ListItem } from '@/types/domain';
import { useLanguage, useT } from '@/i18n';

/** Calendario: la estrella (P1). Vistas mes/semana/día, personas superpuestas, FAB (spec 04). */
export default function CalendarScreen() {
  const theme = useTheme();
  const colorblind = useColorblind();
  // La paleta de la persona (T387): la de su tipo e intensidad, con sus ajustes.
  const paleta = useDimensionPalette();
  const tx = useT();
  const lang = useLanguage();
  const router = useRouter();
  const showSnackbar = useSnackbar();
  const view = useCalendarStore((s) => s.view);
  const anchorKey = useCalendarStore((s) => s.anchorKey);
  const setView = useCalendarStore((s) => s.setView);
  const setAnchorKey = useCalendarStore((s) => s.setAnchorKey);
  const openDay = useCalendarStore((s) => s.openDay);
  const goToday = useCalendarStore((s) => s.goToday);
  const hydrate = useCalendarStore((s) => s.hydrate);
  const filters = useCalendarStore((s) => s.filters);
  const setFilters = useCalendarStore((s) => s.setFilters);
  const clearFilters = useCalendarStore((s) => s.clearFilters);
  const overlayUserIds = useCalendarStore((s) => s.overlayUserIds);
  const toggleOverlayUser = useCalendarStore((s) => s.toggleOverlayUser);
  const clearOverlayUsers = useCalendarStore((s) => s.clearOverlayUsers);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { userId } = useAuth();
  const params = useLocalSearchParams<{ view?: string; date?: string }>();

  useEffect(() => {
    void hydrate().then(() => {
      if (params.view === 'month' || params.view === 'week' || params.view === 'day') setView(params.view);
      if (params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)) setAnchorKey(params.date);
    });
    // Solo al montar: los params de deep link no deben pisar la navegación posterior.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const anchor = useMemo(() => fromDayKey(anchorKey), [anchorKey]);
  const range = useMemo(() => rangeForView(view, anchor), [view, anchor]);
  const activities = useActivitiesRange(range);
  usePrefetchAdjacentRanges(view, anchor);
  const refetchActivities = activities.refetch;

  // Extiende el horizonte de las series al abrir el calendario (plan §4).
  useEffect(() => {
    if (userId) void extendRecurrenceHorizon(userId).then(() => refetchActivities());
  }, [userId, refetchActivities]);

  // Calendarios superpuestos (solo lectura; sin títulos si comparten "busy").
  const contacts = useContacts();
  const navigation = useNavigation();

  /**
   * Volver a la pestaña Calendario reabre en mensual (RF-C1).
   *
   * Se escucha `tabPress` y no el foco de la pantalla a propósito: el foco vuelve
   * también al cerrar una actividad o un entrenamiento, y en ese caso devolver a
   * mensual sacaría a la persona de la vista semanal en la que estaba trabajando.
   */
  useEffect(() => {
    // `tabPress` no está en el mapa de eventos que tipa expo-router, pero sí lo emite
    // el navegador de pestañas por debajo.
    const quitar = (navigation as unknown as {
      addListener: (evento: string, cb: () => void) => () => void;
    }).addListener('tabPress', () => setView(DEFAULT_VIEW));
    return quitar;
  }, [navigation, setView]);

  const profile = useMyProfile();
  const workouts = useWorkouts();
  const showWorkouts = usePreferencesStore((st) => st.showWorkouts);
  const showBirthdays = usePreferencesStore((st) => st.showBirthdays);
  const holidaysMx = usePreferencesStore((st) => st.holidaysMx);
  const holidaysUs = usePreferencesStore((st) => st.holidaysUs);
  const peopleColors = usePeopleColors();
  const sharing = useMemo(
    () => (contacts.data ?? []).filter((c) => c.kind === 'accepted' && c.theirCalendarVisibility),
    [contacts.data],
  );
  // Si alguien deja de compartir, su selección se ignora sin tener que limpiarla.
  const activeOverlayIds = useMemo(
    () => overlayUserIds.filter((id) => sharing.some((c) => c.profile.id === id)),
    [overlayUserIds, sharing],
  );
  const overlay = useAvailability(activeOverlayIds, range);
  const nameOf = useCallback(
    (id: string) => {
      const contact = sharing.find((c) => c.profile.id === id);
      return contact?.profile.display_name ?? tx.calendar.yourContact;
    },
    [sharing, tx],
  );
  const colorOf = useCallback(
    (id: string) => peopleColors.get(id) ?? theme.neutralActivity,
    [peopleColors, theme.neutralActivity],
  );
  const overlayActivities = useMemo(
    () => (overlay.data ? blocksToActivities(overlay.data, nameOf, colorOf, activities.data ?? []) : []),
    [overlay.data, nameOf, colorOf, activities.data],
  );

  const openActivity = (activity: Activity) => {
    /*
     * Lo que viene de Lists sí se abre: lleva a su lista. Es el único derivado que tiene
     * casa propia donde editarse, y mandarlo al aviso de "no se edita desde aquí" dejaba
     * el chip como un callejón sin salida.
     */
    if (isListDerived(activity)) {
      const listId =
        routineListIdOf(activity) ??
        (itemsDelRango.data ?? []).find((i) => `${LIST_ITEM_PREFIX}${i.id}` === activity.id)?.list_id;
      if (listId) router.push({ pathname: '/(app)/list/[id]', params: { id: listId } });
      return;
    }
    if (isDerivedActivity(activity)) {
      showSnackbar({ message: tx.calendar.notEditableHere(activity.title) });
      return;
    }
    if (isOverlayActivity(activity)) {
      showSnackbar({ message: tx.calendar.readOnlyCalendar(activity.title, activity.owner_name ?? null) });
      return;
    }
    router.push({ pathname: '/(app)/activity/[id]', params: { id: activity.id } });
  };
  const createAt = (day: Date, minutes?: number) =>
    router.push({
      pathname: '/(app)/activity/new',
      params: minutes === undefined ? { date: toDayKey(day) } : { date: toDayKey(day), start: String(minutes) },
    });
  // Abrir un día no cambia la vista preferida: el calendario sigue abriendo en mensual.
  const selectDay = (day: Date) => openDay(toDayKey(day));
  const shift = (direction: 1 | -1) => setAnchorKey(toDayKey(shiftAnchor(view, anchor, direction)));

  // Swipe horizontal para cambiar de mes/semana/día (RF-C4).
  const swipe = Gesture.Pan()
    .activeOffsetX([-24, 24])
    .failOffsetY([-16, 16])
    .onEnd((e) => {
      if (Math.abs(e.translationX) < 60) return;
      runOnJS(shift)(e.translationX < 0 ? 1 : -1);
    });

  /**
   * Con calendarios superpuestos el color deja de ser el del tema y pasa a ser el de la
   * persona: es lo único que permite ver de un vistazo de quién es cada bloque (RF-S15).
   * Con "Tú" a solas vuelve el color coding de dimensiones y temas.
   */
  const byPerson = activeOverlayIds.length > 0;

  /*
   * Pendientes de listas con fecha de hoy, para la franja de arriba del día (RF-L12).
   * Solo en la vista diaria: es donde cabe una franja sin comerse la rejilla, y es el día
   * concreto el que da sentido a "esto hay que hacerlo hoy".
   */
  const diaKey = toDayKey(anchor);
  const itemsDelDia = useListItemsByDate(diaKey, diaKey);
  /*
   * En mes y agenda no hay rejilla de horas, así que los pendientes con fecha se pueden
   * pintar como bloques del propio calendario: es el atajo que convierte el calendario en
   * la entrada a todas las formas de organizar. En las vistas de horas **no** se pintan;
   * ahí siguen en la franja de arriba, porque un pendiente ocupa un día y no un rato.
   */
  const sinRejilla = view === 'month' || view === 'agenda';
  const itemsDelRango = useListItemsByDate(toDayKey(range.from), toDayKey(range.to), sinRejilla);
  const hoyKey = toDayKey(new Date());
  /*
   * Lo vencido solo se muestra cuando el día abierto es hoy. Al mirar un día pasado o
   * futuro, "se te pasó" no significa nada: lo vencido se mide contra hoy, no contra el
   * día que estás leyendo.
   */
  const vencidos = useOverdueListItems(hoyKey, diaKey === hoyKey);
  const misListas = useLists({ soloParaPintar: true });
  const { toggleItem: toggleListItem, reschedule } = useListMutations();
  const [franjaPlegada, setFranjaPlegada] = useState(false);

  /*
   * Rutinas en los días que les tocan (RF-L26). Los días se calculan con la regla —así
   * aparece el lunes que viene aunque nadie haya abierto la lista todavía— y las vueltas
   * solo ponen el avance. Se piden para el rango visible: en la vista diaria es un día.
   */
  const desdeKey = toDayKey(range.from);
  const hastaKey = toDayKey(range.to);
  const vueltas = useListRunsByDate(desdeKey, hastaKey);
  const rutinas = useMemo(
    () => rutinasEnRango(misListas.data ?? [], vueltas.data ?? [], desdeKey, hastaKey),
    [misListas.data, vueltas.data, desdeKey, hastaKey],
  );
  const rutinasDelDia = useMemo(() => rutinas.filter((r) => r.day === diaKey), [rutinas, diaKey]);

  /*
   * En web ancho, las listas de la vista diaria pasan de la franja de arriba a un panel a
   * la izquierda (RF-L27). En teléfono no: ahí el ancho es lo que falta y la rejilla lo
   * necesita entero.
   */
  const { width: anchoVentana } = useWindowDimensions();
  const panelDeListas = Platform.OS === 'web' && anchoVentana >= 900;

  /**
   * Capas derivadas: entrenamientos sueltos y cumpleaños. No son actividades
   * guardadas sino una vista sobre datos que ya existen, así que se pueden apagar
   * desde Perfil sin borrar nada.
   *
   * Sí obedecen los filtros: llevan dimensión propia —`fisica` los entrenamientos,
   * `social` los cumpleaños— y dejarlas fuera rompía RF-C11, que exige ver *solo*
   * lo de la dimensión elegida. El interruptor de Perfil y el filtro responden a
   * preguntas distintas: uno dice «nunca me los muestres», el otro «ahora mismo
   * solo quiero ver esto».
   */
  const derivadas = useMemo(() => {
    const extras: Activity[] = [];
    if (showWorkouts && workouts.data) extras.push(...workoutsToActivities(workouts.data, lang));
    if (sinRejilla) {
      extras.push(...listItemsToActivities(itemsDelRango.data ?? [], misListas.data ?? []));
      extras.push(...routinesToActivities(rutinas));
    }
    if (showBirthdays) {
      extras.push(...birthdaysToActivities(cumpleañerosDe(profile.data ?? undefined, contacts.data ?? []), range.from, range.to, lang));
    }
    // Días festivos (RF-C22; T408): México prendido por omisión, EE. UU. si se pide en Perfil.
    const paises = [...(holidaysMx ? (['mx'] as const) : []), ...(holidaysUs ? (['us'] as const) : [])];
    if (paises.length) extras.push(...holidaysToActivities(range.from, range.to, paises, lang));
    return extras;
  }, [
    lang,
    showWorkouts,
    workouts.data,
    showBirthdays,
    holidaysMx,
    holidaysUs,
    profile.data,
    contacts.data,
    range.from,
    range.to,
    sinRejilla,
    itemsDelRango.data,
    misListas.data,
    rutinas,
  ]);

  const data = useMemo(() => {
    /*
     * "Solo pendientes de listas" esconde las actividades y deja los pendientes. Donde
     * estos se derivan —mes y agenda— quedan ellos en pantalla; en las vistas de horas la
     * rejilla queda vacía y lo que se ve es la franja de arriba, que es donde viven.
     */
    if (filters.onlyListItems) {
      return derivadas.filter(isListDerived);
    }
    const todas = [...(activities.data ?? []), ...derivadas];
    // Con el modo daltonismo, cada actividad toma el color de su dimensión (RF-T8); "por persona" manda encima.
    const propias = colorblind ? todas.map((a) => withSafeColor(a, paleta)) : todas;
    const all = [...applyFilters(propias, filters), ...overlayActivities];
    return byPerson ? all.map((a) => ({ ...a, color: colorOf(a.owner_id) })) : all;
  }, [activities.data, filters, derivadas, overlayActivities, byPerson, colorOf, colorblind, paleta]);
  const isShared = (a: Activity) => a.owner_id !== userId;
  const activeFilterCount = filters.dimensions.length + filters.themeIds.length;
  const showEmpty = activities.isSuccess && data.length === 0;
  // El FAB tapa contenido en las vistas con scroll —en la agenda, el horario de las
  // filas de abajo—, así que encoge mientras se baja y vuelve al subir.
  const { shrunk, onScroll } = useShrinkOnScroll();

  let body: React.ReactNode;
  if (activities.isPending) {
    body = (
      <View style={styles.skeleton}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} style={{ height: 48, opacity: 1 - i * 0.12 }} />
        ))}
      </View>
    );
  } else if (activities.isError) {
    body = <ErrorState message={activities.error.message} onRetry={() => activities.refetch()} />;
  } else if (view === 'month') {
    body = <MonthView anchor={anchor} activities={data} onSelectDay={selectDay} />;
  } else if (view === 'week') {
    body = <WeekView anchor={anchor} activities={data} onPressSlot={createAt} onPressActivity={openActivity} isSharedActivity={isShared} onScroll={onScroll} />;
  } else if (view === 'threeDays') {
    body = <ThreeDaysView anchor={anchor} activities={data} onPressSlot={createAt} onPressActivity={openActivity} isSharedActivity={isShared} onScroll={onScroll} />;
  } else if (view === 'agenda') {
    /*
     * La agenda no dibuja rejilla, así que un mes sin nada no deja nada en pantalla: aquí
     * el vacío sí necesita su propio estado, al revés que en las vistas de horas, donde la
     * rejilla es la referencia y además es la forma de crear tocando una hora.
     */
    body = showEmpty ? (
      <EmptyState
        icon={<CalendarDays size={32} strokeWidth={IconStroke} color={theme.textTertiary} />}
        title={tx.calendar.emptyMonthTitle}
        description={tx.calendar.emptyMonthDescription}
      />
    ) : (
      <AgendaView
        from={range.from}
        to={range.to}
        activities={data}
        onPressActivity={openActivity}
        isSharedActivity={isShared}
        onScroll={onScroll}
      />
    );
  } else {
    /**
     * La rejilla de 24 h es la referencia del día, así que se despliega siempre —también
     * sin nada agendado, donde además es la forma de crear tocando una hora (RF-C3, RF-C6)—.
     * El aviso de vacío va encima sin taparla (NFR-11). La vista semanal ya se comportaba así.
     */
    const abrirLista = (listId: string) => router.push({ pathname: '/(app)/list/[id]', params: { id: listId } });
    const delDia = {
      items: itemsDelDia.data ?? [],
      overdue: diaKey === hoyKey ? (vencidos.data ?? []) : [],
      routines: rutinasDelDia,
      onReschedule: () => reschedule.mutate({ ids: (vencidos.data ?? []).map((i) => i.id), dueDate: hoyKey }),
      lists: misListas.data ?? [],
      onToggleItem: (item: ListItem, done: boolean) => toggleListItem.mutate({ id: item.id, done }),
      onOpenItem: (item: ListItem) => abrirLista(item.list_id),
      onOpenList: abrirLista,
    };
    const rejilla = (
      <View style={styles.dayBody}>
        {panelDeListas ? null : (
          <DayItemsStrip {...delDia} collapsed={franjaPlegada} onToggleCollapsed={() => setFranjaPlegada((v) => !v)} />
        )}
        {showEmpty ? (
          <AppText variant="caption" color="textSecondary" style={styles.dayEmptyHint}>
            {tx.calendar.emptyDayHint}
          </AppText>
        ) : null}
        <DayView day={anchor} activities={data} onPressSlot={createAt} onPressActivity={openActivity} isSharedActivity={isShared} onScroll={onScroll} />
      </View>
    );
    body = panelDeListas ? (
      <View style={styles.dayConPanel}>
        <DayListsPanel {...delDia} day={anchor} onOpenAll={() => router.push('/(app)/lists')} />
        {rejilla}
      </View>
    ) : (
      rejilla
    );
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <CalendarHeader
          view={view}
          anchor={anchor}
          onChangeView={setView}
          onChangeAnchor={(date) => setAnchorKey(toDayKey(date))}
          onPrev={() => shift(-1)}
          onNext={() => shift(1)}
          onToday={goToday}
          onOpenFilters={() => setFiltersOpen(true)}
          activeFilterCount={activeFilterCount}
        />
        <PeopleTabs overlayUserIds={activeOverlayIds} colorOf={colorOf} onToggle={toggleOverlayUser} onOnlyMe={clearOverlayUsers} />
        <DueRemindersBanner />
      </View>
      <FilterSheet visible={filtersOpen} filters={filters} onClose={() => setFiltersOpen(false)} onChange={setFilters} onClear={clearFilters} />
      <GestureDetector gesture={swipe}>
        <View style={styles.body}>{body}</View>
      </GestureDetector>
      <Fab onPress={() => createAt(anchor)} shrunk={shrunk} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 0, gap: Spacing.sm },
  header: { paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  body: { flex: 1, paddingHorizontal: Spacing.sm },
  skeleton: { gap: Spacing.sm, paddingTop: Spacing.sm, paddingHorizontal: Spacing.sm },
  dayBody: { flex: 1 },
  dayConPanel: { flex: 1, flexDirection: 'row', gap: Spacing.md },
  dayEmptyHint: { paddingHorizontal: Spacing.sm, paddingBottom: Spacing.xs },
});
