/** Contratos que implementan el backend Supabase y el backend demo (memoria). */
import type { ConsentStatus, GuardianStatus } from '@/lib/consent';
import type { RecurrenceRule } from '@/lib/recurrence';
import type {
  Activity,
  StreakEvent,
  KaviList,
  ListInput,
  ListItem,
  ListItemInput,
  NewListItemInput,
  ListSection,
  ListRun,
  ListTag,
  AdminAccount,
  AdminStats,
  ActivityInput,
  ActivityInvitation,
  ActivityShare,
  AuthUser,
  AvailabilityBlock,
  CalendarVisibility,
  Contact,
  Profile,
  Reminder,
  Theme,
  ThemeInput,
  UpcomingReminder,
  Workout,
  WorkoutExercise,
  WorkoutExerciseDetail,
  WorkoutSet,
  ExerciseGroup,
  Exercise,
  ExercisePrefs,
  CustomExerciseInput,
  WorkoutExerciseInput,
  WorkoutInput,
  LibraryAnnotation,
  LibraryAnnotationInput,
  LibraryCanvas,
  LibraryCanvasInput,
  LibraryCanvasTemplate,
  LibraryCard,
  LibraryCardTemplate,
  LibraryFileBody,
  LibraryFont,
  LibraryFontFormat,
  LibraryItem,
  LibraryItemInput,
  LibraryItemPatch,
  LibraryLayout,
  LibraryLayoutView,
  LibraryReadingSession,
  LibraryReadingSessionInput,
  StickerPack,
  UserSticker,
  LibraryClip,
  LibraryClub,
  LibraryClubMember,
  LibraryClubBook,
  LibraryClubProgress,
  PosicionEnVivo,
  PresenteEnVivo,
  LibraryLocator,
  NuevoFragmento,
  LibraryLink,
  LibraryLinkKind,
  LibrarySeries,
  LibraryShelf,
  LibraryShelfItem,
  LibraryPage,
  ChallengeCheckin,
  ChallengeWithPeople,
  CheckinInput,
  CheckinReaction,
  CheckinReactionKind,
  ChallengeNudge,
  NudgePhrase,
  MissionSwap,
  BingoBoard,
  TogetherNotification,
  TogetherSettings,
  NewChallengeInput,
} from '@/types/domain';

export type SignUpInput = {
  email: string;
  password: string;
  username: string;
  displayName?: string;
};

export type SignUpResult = {
  user: AuthUser | null;
  /** false cuando Supabase exige confirmar el correo antes de iniciar sesión. */
  sessionCreated: boolean;
};

export interface AuthApi {
  signUp(input: SignUpInput): Promise<SignUpResult>;
  /**
   * Envía el código de un solo uso al correo (RF-A8). El username viaja aquí porque
   * la cuenta se crea al verificar el código, y es el trigger de la base quien lo
   * escribe: si se mandara después habría una ventana con el username provisional.
   * Falla si el correo ya tiene cuenta — el correo es el identificador único.
   */
  startEmailSignUp(email: string, displayName: string, username: string): Promise<void>;
  /** Paso 2: valida el código y deja la sesión abierta, todavía sin contraseña (RF-A8). */
  verifyEmailOtp(email: string, code: string): Promise<AuthUser>;
  /** Paso 3: fija la contraseña de la sesión recién verificada (RF-A8). */
  setPassword(newPassword: string): Promise<void>;
  /** Cambia la contraseña comprobando antes la actual (RF-A9). */
  changePassword(email: string, currentPassword: string, newPassword: string): Promise<void>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  /** Recuperar la contraseña (RF-A7), paso 1: manda un código de 6 dígitos al correo. */
  resetPassword(email: string): Promise<void>;
  /** Paso 2: el código abre sesión, todavía con la contraseña vieja; la nueva se fija con `setPassword`. */
  verifyRecoveryCode(email: string, code: string): Promise<AuthUser>;
  /** Si el servidor tiene activado "Continuar con Google" (RF-A14): sin eso, el botón no se muestra. */
  googleAvailable(): Promise<boolean>;
  /**
   * Entrar (o crear la cuenta) con Google (RF-A14). En la web el navegador se va a Google y vuelve con sesión, así que
   * no regresa nada; en el teléfono devuelve la persona, o `null` si se canceló.
   */
  signInWithGoogle(): Promise<AuthUser | null>;
  /** Si la cuenta tiene contraseña: quien solo entra con Google no la tiene (RF-A14). */
  hasPassword(): Promise<boolean>;
  /** Eliminar la cuenta sin contraseña (RF-A14): manda un código de 6 dígitos al correo de la sesión. */
  sendDeleteCode(email: string): Promise<void>;
  /** Comprueba el código y elimina la cuenta como `deleteAccount` (RF-A12). */
  deleteAccountWithCode(email: string, code: string): Promise<void>;
  getSession(): Promise<AuthUser | null>;
  onAuthStateChange(callback: (user: AuthUser | null) => void): () => void;
  isUsernameAvailable(username: string): Promise<boolean>;
  /**
   * Elimina la cuenta y todos sus datos, de inmediato y sin vuelta atrás (RF-A12). Comprueba antes
   * la contraseña, igual que al cambiarla, y cierra la sesión al terminar.
   */
  deleteAccount(email: string, password: string): Promise<void>;
}

/** Nombre visible y username, ambos editables desde Perfil (RF-A9). */
/** Las tres respuestas posibles: `pending` es la ausencia de respuesta. */
export type ActivityShareResponse = 'accepted' | 'maybe' | 'declined';

export type ProfileUpdate = Partial<Pick<Profile, 'display_name' | 'username' | 'avatar_url' | 'birthday'>>;

export interface ProfilesApi {
  getMyProfile(userId: string): Promise<Profile>;
  updateMyProfile(userId: string, patch: ProfileUpdate): Promise<Profile>;
}

/** 'this' = solo esta ocurrencia; 'series' = toda la serie (RF-C8). */
export type RecurrenceScope = 'this' | 'series';

export type CreateActivityInput = ActivityInput & { recurrence?: RecurrenceRule | null };

export interface ActivitiesApi {
  /** Actividades que se traslapan con [from, to) (ISO UTC). */
  listByRange(userId: string, fromIso: string, toIso: string): Promise<Activity[]>;
  getById(id: string): Promise<Activity>;
  /** Con `recurrence`, crea la madre y materializa instancias a 90 días. */
  create(userId: string, input: CreateActivityInput): Promise<Activity>;
  update(id: string, patch: Partial<CreateActivityInput>, scope?: RecurrenceScope): Promise<Activity>;
  remove(id: string, scope?: RecurrenceScope): Promise<void>;
  /** Regenera instancias si alguna serie está por quedarse sin horizonte (plan §4). */
  extendRecurrenceHorizon(userId: string): Promise<void>;
}

export interface RemindersApi {
  /** Reminders de una actividad con mi estado enabled. */
  listByActivity(activityId: string, userId: string): Promise<Reminder[]>;
  /** Reemplaza el conjunto de offsets de la actividad (solo el dueño). */
  setForActivity(activityId: string, userId: string, offsets: number[]): Promise<Reminder[]>;
  /** Silenciar/activar mi copia (RF-S12). */
  setEnabled(reminderId: string, userId: string, enabled: boolean): Promise<void>;
  /** Todo lo que debo programar localmente en los próximos `horizonDays` (plan §3.4). */
  listUpcoming(userId: string, horizonDays: number): Promise<UpcomingReminder[]>;
}

export interface ThemesApi {
  /** Los del sistema llegan ya con la personalización de esta persona aplicada (RF-T3). */
  list(userId: string): Promise<Theme[]>;
  create(userId: string, input: ThemeInput): Promise<Theme>;
  /**
   * Editar un tema **propio** cambia la fila; editar uno **del sistema** guarda una
   * personalización de esta persona, porque esa fila la comparten todas las cuentas.
   */
  update(id: string, patch: Partial<ThemeInput>, userId: string): Promise<Theme>;
  /** Las actividades conservan color/icono copiados y quedan sin tema (RF-T6). */
  remove(id: string): Promise<void>;
  /** Devuelve los temas del sistema a como vienen. No toca los temas propios (RF-T3). */
  resetSystemThemes(userId: string): Promise<void>;
}

export interface ConnectionsApi {
  /**
   * Búsqueda por **correo exacto o @username exacto** (RF-S1). Exigir la cadena
   * completa —nunca un prefijo— es lo que impide enumerar quién está registrado.
   * La arroba inicial es opcional. Excluye a quien busca.
   */
  searchUsers(userId: string, query: string): Promise<Profile[]>;
  /** Contactos aceptados + solicitudes recibidas/enviadas (RF-S3). */
  listContacts(userId: string): Promise<Contact[]>;
  request(userId: string, addresseeId: string): Promise<void>;
  accept(userId: string, connectionId: string): Promise<void>;
  /** Rechazar solicitud o eliminar contacto; revoca todos los shares entre ambos (RF-S2). */
  remove(userId: string, connectionId: string): Promise<void>;
  /** Compartir mi calendario con un contacto (null = dejar de compartir) (RF-S7). */
  setCalendarVisibility(userId: string, contactUserId: string, visibility: CalendarVisibility | null): Promise<void>;
  /** Color con el que veo a un contacto al superponer calendarios (null = automático) (RF-S15). */
  setContactColor(userId: string, contactUserId: string, color: string | null): Promise<void>;
}

export interface SharesApi {
  /** Shares de una actividad (solo el dueño ve todos) (RF-S4). */
  listByActivity(activityId: string): Promise<(ActivityShare & { profile: Profile })[]>;
  shareActivity(userId: string, activityId: string, contactUserIds: string[]): Promise<void>;
  /** Invitaciones recibidas pendientes (RF-S5). */
  listInvitations(userId: string): Promise<ActivityInvitation[]>;
  /** Responder a una invitación (RF-S19). `maybe` cuenta como asistencia posible. */
  respond(userId: string, shareId: string, respuesta: ActivityShareResponse): Promise<void>;
  /** Salirse de una actividad compartida o (dueño) revocar el share (RF-S6). */
  removeShare(userId: string, shareId: string): Promise<void>;
}

export interface AvailabilityApi {
  /** Bloques ocupados de los usuarios indicados (yo incluido) en [from, to); sin detalle si visibility=busy (RF-S8). */
  getAvailability(userId: string, userIds: string[], fromIso: string, toIso: string): Promise<AvailabilityBlock[]>;
}

export interface RealtimeApi {
  /**
   * Avisa cuando cambian datos que me afectan; devuelve la función para desuscribirse (RF-S14).
   * Dice qué tabla cambió cuando lo sabe, para recargar solo lo que depende de ella (T271).
   */
  subscribe(userId: string, onChange: (table?: string) => void): () => void;
  /**
   * Lo que cambian los demás en un club de lectura (13f, RF-BC6; T307): avisa cuando otro miembro crea, cambia o
   * quita una anotación del club. Lo mío no avisa (ya lo tengo).
   */
  subscribeClub(clubId: string, userId: string, onChange: () => void): () => void;
}

/** Una sesión con sus ejercicios, cada uno con sus series y segmentos (spec 07 v2). */
export type WorkoutDetail = Workout & { exercises: WorkoutExerciseDetail[]; groups: ExerciseGroup[] };

/**
 * Lo hecho en un ejercicio en una sesión pasada (RF-F26, RF-F27, RF-F56). Es la base de
 * "Anterior", de los PRs y del detalle del ejercicio.
 */
export type ExerciseHistoryEntry = {
  workout_id: string;
  workout_exercise_id: string;
  performed_at: string;
  bodyweight_kg: number | null;
  sets: WorkoutSet[];
};

/** Una nota encontrada al buscar en el historial (RF-F53). */
export type NoteHit = {
  workout_id: string;
  performed_at: string;
  /** Nombre de la sesión, si tiene. */
  title: string | null;
  where: 'session' | 'exercise' | 'set';
  /** El ejercicio donde está la nota, si no es de la sesión. */
  exercise_name: string | null;
  text: string;
};

/** Cómo se identifica un ejercicio en el historial: por catálogo o, si no está ligado, por nombre. */
export type ExerciseRef = { exerciseId: string | null; name: string };

/** Un ejercicio de v1 con texto todavía sin convertir, con la fecha de su sesión (RF-F62). */
export type LegacyExercise = WorkoutExercise & { performed_at: string };

export interface WorkoutsApi {
  /** Historial cronológico descendente (RF-F7). */
  list(userId: string): Promise<Workout[]>;
  getById(id: string): Promise<WorkoutDetail>;
  /** Workout de una actividad (1:1) o null (RF-F1). */
  getByActivity(activityId: string, userId: string): Promise<WorkoutDetail | null>;
  create(userId: string, input: WorkoutInput): Promise<WorkoutDetail>;
  update(id: string, patch: Partial<WorkoutInput>): Promise<Workout>;
  remove(id: string): Promise<void>;
  addExercise(workoutId: string, input: WorkoutExerciseInput): Promise<WorkoutExercise>;
  updateExercise(id: string, patch: Partial<WorkoutExerciseInput>): Promise<WorkoutExercise>;
  /** Borrado suave (RF-F16): el ejercicio y sus series dejan de verse pero no se pierden. */
  removeExercise(id: string): Promise<void>;
  /** Deshace `removeExercise` (RF-F6). */
  restoreExercise(id: string): Promise<void>;
  /**
   * Guarda series completas con sus segmentos: `upsert` por id, así reenviar tras un
   * cierre no duplica (RF-F17, RF-F18). Los segmentos de esas series que ya no vienen se
   * borran (suave): es como se quita un drop.
   */
  saveSets(sets: readonly WorkoutSet[]): Promise<void>;
  /** Borrado suave de series. */
  removeSets(ids: readonly string[]): Promise<void>;
  /**
   * Agrupa ejercicios de la sesión (RF-F45): superserie, circuito… El orden de los ids es
   * el de A1, A2, A3; quedan seguidos en la sesión, en la posición del primero.
   */
  createGroup(workoutId: string, input: { type: ExerciseGroup['type']; exerciseIds: readonly string[]; rounds?: number | null; rest_after_round_sec?: number | null }): Promise<ExerciseGroup>;
  /** Deshace un grupo: sus ejercicios vuelven a ser sueltos y conservan sus series. */
  removeGroup(groupId: string): Promise<void>;
  /** Ejercicios con texto de v1 sin convertir todavía (RF-F62). */
  listLegacyExercises(userId: string): Promise<LegacyExercise[]>;
  /** Marca ejercicios como convertidos; así no se vuelven a convertir (RF-F62). */
  markLegacyConverted(exerciseIds: readonly string[]): Promise<void>;
  /**
   * Historial de un ejercicio, de la sesión más reciente a la más antigua. Sin sesiones
   * borradas ni descartadas. Incluye la sesión actual si la hay: quien llama la filtra.
   */
  exerciseHistory(userId: string, ref: ExerciseRef, limit?: number): Promise<ExerciseHistoryEntry[]>;
  /** Busca en las notas de sesiones, ejercicios y series (RF-F53), de lo más reciente a lo más viejo. */
  searchNotes(userId: string, term: string): Promise<NoteHit[]>;
  /** Nombres de ejercicio usados antes por la persona, del más usado al menos (RF-F4). */
  exerciseNames(userId: string): Promise<string[]>;
  /**
   * Sesiones terminadas con todo su detalle, de la más vieja a la más reciente. De aquí se
   * calculan logros, racha y volumen por músculo (RF-F57 – RF-F60): nada de eso se guarda
   * aparte, así que editar una sesión los recalcula solo.
   */
  trainingLog(userId: string): Promise<WorkoutDetail[]>;
  /** Decisiones sobre semanas sin entreno (RF-F58). */
  listStreakEvents(userId: string): Promise<StreakEvent[]>;
  /** Guarda una decisión por semana; si la semana ya tenía una, la reemplaza. */
  saveStreakEvents(userId: string, events: readonly Omit<StreakEvent, 'id'>[]): Promise<void>;
  /** Duplica en una actividad futura o como entrenamiento libre (RF-F8). */
  duplicate(userId: string, workoutId: string, target: { activityId: string | null; performedAt: string; keepValues: boolean }): Promise<WorkoutDetail>;
}

/** Catálogo de ejercicios y lo que cada persona marca de ellos (spec 07 v2, §4). */
export interface ExercisesApi {
  /**
   * Catálogo del sistema más los personalizados propios, archivados incluidos: el historial
   * tiene que poder nombrar un ejercicio aunque ya no se ofrezca en el selector.
   */
  list(userId: string): Promise<Exercise[]>;
  /** Crea un personalizado; también al escribir un nombre que no existe (RF-F24). */
  createCustom(userId: string, input: CustomExerciseInput): Promise<Exercise>;
  /** Renombra o archiva un personalizado. Los del sistema no se tocan. */
  updateCustom(id: string, patch: Partial<CustomExerciseInput> & { archived?: boolean }): Promise<Exercise>;
  listPrefs(userId: string): Promise<ExercisePrefs[]>;
  /** Guarda solo lo que viene: marcar favorito no borra la nota fija. */
  savePrefs(userId: string, exerciseId: string, patch: Partial<Omit<ExercisePrefs, 'exercise_id'>>): Promise<void>;
}

/**
 * Spec 09 · Panel de administración. Solo agregados: si algún día hiciera falta
 * mostrar contenido, sería otra decisión de producto y otra spec.
 */
export interface AdminApi {
  getStats(): Promise<AdminStats>;
  listAccounts(): Promise<AdminAccount[]>;
}

/** Detalle de una lista: la lista, sus secciones y sus ítems (spec 10). */
export type ListDetail = {
  list: KaviList;
  sections: ListSection[];
  items: ListItem[];
};

/** Lo básico de Lists; `ListsApi` lo junta con compartir, etiquetas y vueltas. */
export interface ListsCoreApi {
  /** Listas activas de quien mira, fijadas primero (RF-L1, RF-L3). */
  list(userId: string): Promise<KaviList[]>;
  /** Archivadas, que viven fuera del inicio (RF-L2). */
  listArchived(userId: string): Promise<KaviList[]>;
  getById(listId: string): Promise<ListDetail>;
  create(userId: string, input: ListInput): Promise<KaviList>;
  update(
    listId: string,
    patch: Partial<
      ListInput &
        Pick<KaviList, 'is_pinned' | 'is_archived' | 'view' | 'recurrence_rule' | 'recurrence_start' | 'due_date'>
    >,
  ): Promise<KaviList>;
  remove(listId: string): Promise<void>;
  /** Copia la lista con sus secciones e ítems pendientes (RF-L2). */
  duplicate(listId: string): Promise<KaviList>;
  reorder(listId: string, sortOrder: number): Promise<void>;

  addSection(listId: string, name: string): Promise<ListSection>;
  renameSection(sectionId: string, name: string): Promise<ListSection>;
  removeSection(sectionId: string): Promise<void>;

  addItem(listId: string, userId: string, input: NewListItemInput): Promise<ListItem>;
  updateItem(itemId: string, patch: Partial<ListItemInput>): Promise<ListItem>;
  removeItem(itemId: string): Promise<void>;
  /** Palomear y despalomear. Nunca borra: es lo que permite deshacer un dedazo (RF-L6). */
  toggleItem(itemId: string, userId: string, done: boolean): Promise<ListItem>;
  reorderItem(itemId: string, sortOrder: number, sectionId: string | null): Promise<void>;

  /**
   * Ítems con fecha dentro de [from, to], para la franja del día (RF-L12).
   * Fechas en `YYYY-MM-DD`, no ISO: son fechas flotantes, no instantes.
   */
  listByDateRange(userId: string, fromDate: string, toDate: string): Promise<ListItem[]>;

  /**
   * Pendientes con fecha **anterior** a `beforeDate` y todavía sin palomear.
   *
   * Va aparte de `listByDateRange` y no como un rango abierto porque lo vencido no tiene
   * inicio: una compra apuntada hace tres meses sigue pendiente, y elegir una ventana
   * arbitraria la escondería justo cuando más lleva esperando.
   */
  listOverdue(userId: string, beforeDate: string): Promise<ListItem[]>;

  /**
   * Pendientes **sin fecha** de mis listas activas, para la bandeja de Algún día (RF-L25).
   *
   * Excluye las rutinas: sus elementos no están esperando a que alguien les ponga día, los
   * repite la propia lista.
   */
  listUndated(userId: string): Promise<ListItem[]>;

  /** Mueve varios pendientes a una fecha nueva de una sola vez (reprogramar). */
  rescheduleItems(itemIds: readonly string[], dueDate: string): Promise<void>;

  /**
   * Busca por nombre de lista y por texto de elemento, **completados incluidos** (RF-L4).
   *
   * Lo ya palomeado entra a propósito: media búsqueda en una lista es para recordar si algo
   * se compró o no, y esconder lo hecho responde justo lo contrario de lo que se pregunta.
   */
  search(userId: string, term: string): Promise<ListSearchResults>;
}

export interface ListTagsApi {
  /** Mis etiquetas, con cuántas listas lleva cada una (RF-L22). */
  listTags(userId: string): Promise<ListTag[]>;
  /** Crea una etiqueta, o devuelve la que ya existe con ese nombre. */
  createTag(userId: string, name: string): Promise<ListTag>;
  renameTag(tagId: string, name: string): Promise<ListTag>;
  /** Borra la etiqueta y sus vínculos. Ninguna lista se pierde. */
  removeTag(tagId: string): Promise<void>;
  /** Etiquetas de una lista concreta. */
  tagsOfList(listId: string, userId: string): Promise<ListTag[]>;
  setListTag(listId: string, tagId: string, puesta: boolean): Promise<void>;
}

export interface ListRunsApi {
  /**
   * Pone al día las vueltas de una lista que se repite y devuelve las **abiertas** (RF-L20).
   *
   * Hace tres cosas en una sola llamada porque ninguna tiene sentido sin las otras: cierra
   * las vueltas cuya gracia ya venció, abre la de hoy si la regla cae hoy, y devuelve lo que
   * quedó abierto. Separarlas obligaría a la pantalla a orquestar el ciclo de vida de algo
   * que no le incumbe.
   */
  syncRuns(listId: string, hoy: string): Promise<ListRun[]>;
  /** Palomea o despalomea un elemento **dentro de una vuelta**. */
  setRunItem(runId: string, itemId: string, userId: string, done: boolean): Promise<void>;
  /** Historial cerrado, de lo más reciente a lo más viejo (RF-L21). */
  listRuns(listId: string, limit?: number): Promise<ListRun[]>;
  /**
   * Vueltas de **todas** mis rutinas dentro de [from, to], abiertas y cerradas, para que el
   * calendario pinte el avance de cada día (RF-L26). Solo lee: no abre ni cierra ninguna,
   * eso sigue siendo cosa de `syncRuns` al abrir la lista.
   */
  listRunsByDateRange(userId: string, fromDate: string, toDate: string): Promise<ListRun[]>;
}

export interface ListsApi extends ListsCoreApi, ListSharesApi, ListTagsApi, ListRunsApi {}

export type ListSearchResults = {
  lists: KaviList[];
  items: ListItem[];
};

/** Lo que la interfaz ofrece al compartir. El esquema admite además `manage` (RF-L14). */
export type ListPermission = 'view' | 'edit';

/** Con quién está compartida una lista y con qué permiso. */
export type ListShare = {
  id: string;
  list_id: string;
  shared_with_id: string;
  permission: ListPermission;
  profile: Profile;
};

export interface ListSharesApi {
  /** Con quién está compartida una lista (RF-L14). */
  listShares(listId: string): Promise<ListShare[]>;
  /** Comparte o cambia el permiso de alguien. Solo con contactos aceptados. */
  share(listId: string, userId: string, permission: ListPermission): Promise<ListShare>;
  /** Retira el acceso. No borra nada del contenido (RF-L17). */
  unshare(listId: string, userId: string): Promise<void>;
  /** Listas que otras personas comparten conmigo, para el inicio (RF-L1). */
  sharedWithMe(userId: string): Promise<KaviList[]>;
}

/** Edad mínima y consentimiento (spec 03, RF-A13). */
/** El ajuste de daltonismo de la persona (spec 05, RF-T12 – RF-T18; T387): en su cuenta, solo lo ve ella. */
export interface ColorVisionApi {
  /** Lo guardado, o `null` si nunca lo ha guardado. */
  get(userId: string): Promise<unknown | null>;
  save(userId: string, settings: Record<string, unknown>): Promise<void>;
}

/** Un día de totales de Health Connect guardado en la cuenta (spec 11, RF-H10; T430a). */
export type SavedDailyTotals = {
  date: string;
  steps: number | null;
  distanceM: number | null;
  activeKcal: number | null;
  source: 'health_connect' | 'healthkit';
  updatedAt: string;
};

/** Totales diarios de la actividad del teléfono en la cuenta, para verlos en la web (spec 11, RF-H10, S8). */
export interface HealthDailyApi {
  /** Los días guardados entre `fromDay` y `toDay` (`yyyy-MM-dd`, ambos incluidos), del más viejo al más nuevo. */
  list(userId: string, fromDay: string, toDay: string): Promise<SavedDailyTotals[]>;
  /** Guarda o reemplaza esos días. */
  save(userId: string, days: readonly Omit<SavedDailyTotals, 'updatedAt'>[]): Promise<void>;
  /** "Desconectar" (RF-H8): borra todo lo guardado. */
  clear(userId: string): Promise<void>;
}

export interface ConsentApi {
  /** Lo que la cuenta ya declaró y aceptó, y la última solicitud a su madre, padre o tutor. */
  getStatus(): Promise<ConsentStatus>;
  /** Guarda la fecha de nacimiento y la aceptación expresa del aviso en su versión vigente. */
  accept(birthDate: string, privacyVersion: string): Promise<void>;
  /**
   * Manda el correo al adulto. El enlace lo genera el servidor y la app nunca lo ve; en demo,
   * donde no hay correo, se devuelve para poder abrirlo (`previewLink`).
   */
  requestGuardianApproval(guardianEmail: string): Promise<{ previewLink: string | null }>;
  /** Lo que ve el adulto al abrir el enlace, sin iniciar sesión; `null` si el enlace no existe. */
  guardianRequestInfo(token: string): Promise<{ minorName: string; status: GuardianStatus; expiresAt: string } | null>;
  /** El adulto aprueba o no. Repetir devuelve la decisión que ya se tomó. */
  decideGuardianRequest(token: string, approve: boolean): Promise<GuardianStatus>;
  /** Menores de 16: la cuenta se elimina con su sesión actual, sin pedir la contraseña otra vez. */
  deleteUnderageAccount(): Promise<void>;
}

/**
 * KAVI Library (spec 13 §6). Todo es de su dueño; las rutas de Storage van en
 * `<uid>/<pieza>/<archivo>` y la base no deja pasar de 500 MB por persona (B2).
 */
export interface LibraryApi {
  listItems(userId: string): Promise<LibraryItem[]>;
  getItem(itemId: string): Promise<LibraryItem>;
  createItem(userId: string, input: LibraryItemInput): Promise<LibraryItem>;
  updateItem(itemId: string, patch: LibraryItemPatch): Promise<LibraryItem>;
  /**
   * Borra la pieza, lo que cuelga de ella y sus archivos. Con `force`, la fila se borra aunque no se
   * hayan podido borrar los archivos: es para deshacer una importación que no llegó a subir nada.
   */
  removeItem(itemId: string, options?: { force?: boolean }): Promise<void>;
  /** Cuánto ocupa la librería de la persona y su tope. */
  usage(userId: string): Promise<{ usedBytes: number; limitBytes: number }>;

  /** Sube un archivo a la carpeta de la persona y devuelve su ruta. */
  uploadFile(userId: string, itemId: string, fileName: string, body: LibraryFileBody, contentType: string): Promise<string>;
  /** Una dirección temporal para leer un archivo privado. */
  fileUrl(path: string): Promise<string>;
  /**
   * Baja un archivo privado a una ruta del dispositivo (`file://…`), para leerlo sin conexión (RF-BR3,
   * T285). Solo en el teléfono.
   */
  downloadFile(path: string, destinationUri: string): Promise<void>;
  /** Borra todos los archivos de la persona (al eliminar la cuenta, RF-A12). */
  removeAllFiles(userId: string): Promise<void>;

  /** Las sagas de la persona (RF-BL24). */
  listSeries(userId: string): Promise<LibrarySeries[]>;
  /** Crea una saga o, si ya hay una con ese nombre (sin importar mayúsculas), devuelve esa. */
  ensureSeries(userId: string, name: string): Promise<LibrarySeries>;
  renameSeries(seriesId: string, name: string): Promise<LibrarySeries>;
  /** Borra la saga; sus libros se quedan, sin saga. */
  removeSeries(seriesId: string): Promise<void>;

  /** Los enlaces entre piezas de la persona (RF-BL27). */
  listLinks(userId: string): Promise<LibraryLink[]>;
  addLink(userId: string, fromItem: string, toItem: string, kind: LibraryLinkKind): Promise<LibraryLink>;
  removeLink(linkId: string): Promise<void>;

  listShelves(userId: string): Promise<LibraryShelf[]>;
  createShelf(userId: string, input: Pick<LibraryShelf, 'name'> & Partial<Pick<LibraryShelf, 'color' | 'icon'>>): Promise<LibraryShelf>;
  updateShelf(shelfId: string, patch: Partial<Pick<LibraryShelf, 'name' | 'color' | 'icon' | 'sort_order'>>): Promise<LibraryShelf>;
  removeShelf(shelfId: string): Promise<void>;
  listShelfItems(userId: string): Promise<LibraryShelfItem[]>;
  addToShelf(userId: string, shelfId: string, itemId: string): Promise<void>;
  removeFromShelf(shelfId: string, itemId: string): Promise<void>;
  /** `view`: cambia el orden de las portadas (`sort_order`) o el de los lomos (`spine_order`, RF-BL7b). */
  moveInShelf(shelfId: string, itemId: string, sortOrder: number, view?: LibraryLayoutView): Promise<void>;

  /**
   * Sube la imagen de una anotación (13c, RF-BH12; T289), ya en JPEG, a la carpeta de la pieza:
   * `<uid>/<pieza>/anotaciones/<id>.jpg`. Devuelve la ruta.
   */
  uploadAnnotationImage(userId: string, itemId: string, annotationId: string, jpeg: LibraryFileBody): Promise<string>;
  /** Borra el archivo de una imagen pegada que se quitó (T333): una hora después, si no se deshizo. */
  removeAnnotationImage(userId: string, itemId: string, annotationId: string): Promise<void>;

  /** Tiempo de lectura (RF-BR11 – RF-BR13, T318): las sesiones de la persona, la más nueva primero. */
  listReadingSessions(userId: string): Promise<LibraryReadingSession[]>;
  /** Crea o reescribe (por id) una sesión: se guarda cada minuto mientras dura y al terminar. */
  saveReadingSession(userId: string, session: LibraryReadingSessionInput): Promise<void>;

  /** Tienda de stickers (13c, RF-BH13b; T338): el catálogo publicado, en su orden. */
  listStickerPacks(): Promise<StickerPack[]>;
  /** Los ids de los packs que la persona descargó. */
  listMyStickerPacks(userId: string): Promise<string[]>;
  addStickerPack(userId: string, packId: string): Promise<void>;
  removeStickerPack(userId: string, packId: string): Promise<void>;

  /** Stickers propios (13c, RF-BH13; T335): los de la persona, el más nuevo primero. */
  listUserStickers(userId: string): Promise<UserSticker[]>;
  /** Sube la imagen ya hecha (PNG) y guarda su fila. */
  createUserSticker(userId: string, sticker: Pick<UserSticker, 'id' | 'ar' | 'margin'>, png: LibraryFileBody): Promise<UserSticker>;
  /** Lo quita de la colección y borra su imagen; lo ya pegado se queda sin imagen. */
  removeUserSticker(userId: string, stickerId: string): Promise<void>;

  /** Fragmentos (13c, RF-BH19 – RF-BH21; T317): los de la persona, el más nuevo primero. */
  listClips(userId: string): Promise<LibraryClip[]>;
  /** Guarda uno; si es de imagen, sube antes su JPEG. */
  createClip(userId: string, clip: NuevoFragmento, jpeg?: LibraryFileBody): Promise<LibraryClip>;
  /** Lo único que cambia de uno guardado: su nota (vacía la quita). */
  updateClipNote(userId: string, clipId: string, note: string | null): Promise<LibraryClip>;
  /** Lo borra con su imagen. */
  removeClip(userId: string, clipId: string): Promise<void>;

  /** Clubes de lectura (13f; T305): los que dirijo, en los que estoy y a los que me invitaron. */
  listClubs(userId: string): Promise<LibraryClub[]>;
  /** Los miembros e invitados de esos clubes, con su perfil. */
  listClubMembers(clubIds: readonly string[]): Promise<LibraryClubMember[]>;
  /** Crea el club con un libro mío (PDF o EPUB); quedo como anfitrión y mi libro como mi copia. */
  createClub(userId: string, input: { sourceItemId: string; name: string }): Promise<LibraryClub>;
  renameClub(clubId: string, name: string): Promise<void>;
  /** Invita a contactos aceptados (hasta 12 personas en el club). */
  inviteToClub(clubId: string, personIds: readonly string[]): Promise<void>;
  /** Rechazar mi invitación o retirar una que hice (solo pendientes). */
  removeClubInvite(clubId: string, personId: string): Promise<void>;
  /** Salir (me quedo con mi copia y lo del club). */
  leaveClub(clubId: string): Promise<void>;
  /** El anfitrión quita a alguien (se queda con su copia y lo del club). */
  removeClubMember(clubId: string, personId: string): Promise<void>;
  /** El anfitrión cierra el club: cada quien se queda con su copia y lo del club. */
  closeClub(clubId: string): Promise<void>;
  /** Si los demás ven por dónde voy (RF-BC9). */
  setClubProgressVisible(userId: string, clubId: string, visible: boolean): Promise<void>;
  /** El libro de un club al que me invitaron: título, tamaño y quién invita (RF-BC3). */
  getClubBook(clubId: string): Promise<LibraryClubBook | null>;
  /**
   * Aceptar (RF-BC3): recibo una copia del libro en mi librería, con la marca del club, que cuenta en mi espacio.
   * Si algo falla no queda una copia a medias.
   */
  acceptClubInvite(userId: string, clubId: string): Promise<LibraryItem>;
  /** Por dónde va cada miembro (RF-BC9; T308): los que lo dejan ver, y yo. */
  listClubProgress(clubId: string): Promise<LibraryClubProgress[]>;

  /** Acomodos guardados (RF-BL7b, T331). */
  listLayouts(userId: string): Promise<LibraryLayout[]>;
  saveLayout(userId: string, input: Pick<LibraryLayout, 'name' | 'view' | 'shelf_id' | 'item_ids'>): Promise<LibraryLayout>;
  removeLayout(layoutId: string): Promise<void>;
  /** Reescribe el orden de un lugar (Todos si `shelfId` es nulo) con la lista dada, en una sola llamada. */
  applyOrder(view: LibraryLayoutView, shelfId: string | null, itemIds: readonly string[]): Promise<void>;

  /** Lo anotado en una pieza; en una copia de club, también lo del club (13f, RF-BC6; T307). */
  listAnnotations(itemId: string, clubId?: string | null): Promise<LibraryAnnotation[]>;
  /** Guarda (crea o reemplaza) por id: las anotaciones llevan id del cliente (RF-BR3). */
  saveAnnotations(userId: string, annotations: readonly LibraryAnnotationInput[]): Promise<void>;
  removeAnnotations(ids: readonly string[]): Promise<void>;

  listCardTemplates(userId: string): Promise<LibraryCardTemplate[]>;
  saveCardTemplate(userId: string, input: Pick<LibraryCardTemplate, 'name' | 'fields'> & Partial<Pick<LibraryCardTemplate, 'id' | 'look' | 'archived'>>): Promise<LibraryCardTemplate>;
  removeCardTemplate(templateId: string): Promise<void>;
  listCards(userId: string): Promise<LibraryCard[]>;
  saveCard(userId: string, input: Pick<LibraryCard, 'item_id' | 'template_id'> & Partial<Pick<LibraryCard, 'id' | 'values' | 'placement'>>): Promise<LibraryCard>;
  removeCard(cardId: string): Promise<void>;

  /** Lienzo creativo (13h; T351): los recortes de un libro, uno, guardar (crear o reemplazar por id) y borrar. */
  listCanvases(itemId: string): Promise<LibraryCanvas[]>;
  getCanvas(canvasId: string): Promise<LibraryCanvas>;
  saveCanvas(userId: string, canvas: LibraryCanvasInput): Promise<void>;
  removeCanvas(canvasId: string): Promise<void>;
  /** "Mis colores" (RF-CC12; T342): la paleta de la persona, en su orden. */
  getSavedColors(userId: string): Promise<string[]>;
  saveSavedColors(userId: string, colors: readonly string[]): Promise<void>;
  /** Mis plantillas (RF-CC20; T344). */
  listCanvasTemplates(userId: string): Promise<LibraryCanvasTemplate[]>;
  saveCanvasTemplate(userId: string, template: Pick<LibraryCanvasTemplate, 'name' | 'orientation' | 'doc'>): Promise<LibraryCanvasTemplate>;
  removeCanvasTemplate(templateId: string): Promise<void>;

  listPages(itemId: string): Promise<LibraryPage[]>;
  savePages(userId: string, pages: readonly (Pick<LibraryPage, 'id' | 'item_id' | 'template'> & Partial<Pick<LibraryPage, 'sort_order' | 'layers'>>)[]): Promise<void>;
  removePage(pageId: string): Promise<void>;

  listFonts(userId: string): Promise<LibraryFont[]>;
  /** Solo con el aviso de licencias aceptado (RF-BH4). */
  addFont(userId: string, input: { name: string; format: LibraryFontFormat; body: LibraryFileBody; size: number; licenseAcceptedAt: string }): Promise<LibraryFont>;
  removeFont(fontId: string): Promise<void>;
}

/** Lo que llega de una sesión en vivo de un club (13f, T309). Nada se guarda en la base. */
export type EventosEnVivo = {
  onPresentes: (presentes: PresenteEnVivo[]) => void;
  onMover: (pos: PosicionEnVivo, por: string) => void;
  onSenalar: (locator: LibraryLocator, por: string) => void;
  onMando: (para: string, por: string, turno: number) => void;
};

/** Lo que digo de mí en la sesión (ver `PresenteEnVivo`). */
export type MiEstadoEnVivo = { nombre: string; enSesion: boolean; dirige: boolean; desde: number; turno: number; cede?: string; pos?: PosicionEnVivo };

export type SesionEnVivo = {
  /** Mi estado en la sesión, completo: reemplaza al anterior. */
  estado(e: MiEstadoEnVivo): void;
  mover(pos: PosicionEnVivo): void;
  senalar(locator: LibraryLocator): void;
  pasarMando(para: string, turno: number): void;
  salir(): void;
};

export interface ClubLiveApi {
  /** Estar en el canal del club mientras se lee su copia: quién está, y lo que manda quien dirige. */
  entrar(clubId: string, yo: { id: string; nombre: string }, eventos: EventosEnVivo): SesionEnVivo;
  /** "Ana está leyendo Rayuela en vivo" a los demás miembros. */
  avisar(clubId: string, aviso: { quien: string; libro: string }): void;
  escucharAvisos(clubIds: readonly string[], onAviso: (clubId: string, aviso: { quien: string; libro: string }) => void): () => void;
}

/** Fitness Together (spec 14): retos de dos, sus check-ins y reacciones. `userId` es quien tiene la sesión. */
export interface TogetherApi {
  /** Mis retos en cualquier estado salvo los que rechacé, con sus participantes y pausas. */
  listChallenges(userId: string): Promise<ChallengeWithPeople[]>;
  /** Crea el reto, me agrega como dueña y le manda la invitación al pal (RF-TG4, RF-TG5). */
  createChallenge(userId: string, input: NewChallengeInput): Promise<ChallengeWithPeople>;
  /** Aceptar o rechazar una invitación (RF-TG5). */
  respondToInvitation(userId: string, challengeId: string, accept: boolean): Promise<void>;
  /** Pausar, seguir o salir (RF-TG8). */
  setMyStatus(userId: string, challengeId: string, status: 'active' | 'paused' | 'left'): Promise<void>;
  setMyTarget(userId: string, challengeId: string, target: number): Promise<void>;
  /** Solo quien lo creó; no borra nada (RF-TG8). */
  endChallenge(userId: string, challengeId: string): Promise<void>;
  /** Quien lo creó lo borra mientras el pal no haya aceptado (cancelar la invitación). */
  cancelChallenge(userId: string, challengeId: string): Promise<void>;
  listCheckins(userId: string, challengeIds: readonly string[]): Promise<ChallengeCheckin[]>;
  /** Registra o corrige; un mismo `source_id` cuenta una vez por reto (RF-TG12). */
  saveCheckins(userId: string, inputs: readonly CheckinInput[]): Promise<ChallengeCheckin[]>;
  deleteCheckin(userId: string, checkinId: string): Promise<void>;
  listReactions(userId: string, checkinIds: readonly string[]): Promise<CheckinReaction[]>;
  /** Una reacción por persona y check-in; `null` la quita (RF-TG23). */
  setReaction(userId: string, checkinId: string, reaction: CheckinReactionKind | null): Promise<void>;
  /** Los empujoncitos que mandé en esos retos desde ayer (para saber cuántos me quedan hoy). */
  listNudges(userId: string, challengeIds: readonly string[]): Promise<ChallengeNudge[]>;
  /** Manda ánimo al pal; máximo 3 al día por persona y reto, también en el servidor (RF-TG24). */
  sendNudge(userId: string, challengeId: string, recipientId: string, phrase: NudgePhrase): Promise<ChallengeNudge>;
  /** Cambios de la Misión del día en esos retos (RF-TG21). */
  listMissionSwaps(userId: string, challengeIds: readonly string[]): Promise<MissionSwap[]>;
  /** Cambia la misión de ese día para los dos; una sola vez por reto y día. */
  swapMission(userId: string, challengeId: string, day: string): Promise<MissionSwap>;
  /** Tableros de Bingo de esos retos, con sus casillas ordenadas (RF-TG17 – RF-TG19). */
  listBingoBoards(userId: string, challengeIds: readonly string[]): Promise<BingoBoard[]>;
  /** Arma mi tablero (o el compartido) con esas actividades por posición; `null` es la casilla libre. */
  createBingoBoard(userId: string, challengeId: string, shared: boolean, activities: readonly (string | null)[]): Promise<BingoBoard>;
  /** Tira un tablero que no ha empezado, para armar otro. */
  deleteBingoBoard(userId: string, boardId: string): Promise<void>;
  /** Cambia la actividad de una casilla antes de empezar. */
  setBingoSquare(userId: string, squareId: string, activityId: string): Promise<void>;
  /** Marca una casilla con un check-in propio del reto, o la desmarca con `null`. */
  markBingoSquare(userId: string, squareId: string, checkinId: string | null): Promise<void>;
  /** Mis avisos, los más nuevos primero (RF-TG25). */
  listNotifications(userId: string): Promise<TogetherNotification[]>;
  /** Marca como leídos esos avisos (solo los míos). */
  markNotificationsRead(userId: string, ids: readonly string[]): Promise<void>;
  /** Mis ajustes de Together; sin fila, los de omisión con mi zona horaria. */
  getTogetherSettings(userId: string): Promise<TogetherSettings>;
  saveTogetherSettings(userId: string, cambios: Partial<TogetherSettings>): Promise<TogetherSettings>;
  /** Registra este teléfono para el push de Together (RF-TG26); si estaba con otra cuenta, pasa a esta. */
  registerPushToken(userId: string, token: string, platform: 'android' | 'ios', locale: 'es' | 'en'): Promise<void>;
  /** Olvida este teléfono (al cerrar sesión): sus avisos dejan de sonar aquí. */
  unregisterPushToken(userId: string, token: string): Promise<void>;
}
