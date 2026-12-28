/**
 * Selección del backend (NFR-6): Supabase en producción, memoria en modo demo.
 * Hooks y UI solo importan las fachadas services/*.ts, nunca las implementaciones.
 */
import { env } from '@/lib/env';
import { demoClubLive } from '@/services/demo/club-live';
import { supabaseClubLive } from '@/services/supabase/club-live';
import type {
  ActivitiesApi,
  AdminApi,
  AuthApi,
  AvailabilityApi,
  ColorVisionApi,
  ConsentApi,
  ClubLiveApi,
  ConnectionsApi,
  ExercisesApi,
  HealthDailyApi,
  LibraryApi,
  ListsApi,
  ProfilesApi,
  RealtimeApi,
  RemindersApi,
  SharesApi,
  ThemesApi,
  TogetherApi,
  WorkoutsApi,
} from '@/services/contracts';
import { demoActivities } from '@/services/demo/activities';
import { demoAdmin } from '@/services/demo/admin';
import { demoAuth } from '@/services/demo/auth';
import { demoAvailability } from '@/services/demo/availability';
import { demoColorVision } from '@/services/demo/color-vision';
import { demoConsent } from '@/services/demo/consent';
import { demoConnections } from '@/services/demo/connections';
import { demoExercises } from '@/services/demo/exercises';
import { demoHealthDaily } from '@/services/demo/health-daily';
import { demoLibrary } from '@/services/demo/library';
import { demoLists } from '@/services/demo/lists';
import { demoRealtime } from '@/services/demo/realtime';
import { demoShares } from '@/services/demo/shares';
import { demoProfiles } from '@/services/demo/profiles';
import { demoReminders } from '@/services/demo/reminders';
import { demoThemes } from '@/services/demo/themes';
import { demoTogether } from '@/services/demo/together';
import { demoWorkouts } from '@/services/demo/workouts';
import { supabaseActivities } from '@/services/supabase/activities';
import { supabaseAdmin } from '@/services/supabase/admin';
import { supabaseAuth } from '@/services/supabase/auth';
import { supabaseColorVision } from '@/services/supabase/color-vision';
import { supabaseConsent } from '@/services/supabase/consent';
import { supabaseExercises } from '@/services/supabase/exercises';
import { supabaseHealthDaily } from '@/services/supabase/health-daily';
import { supabaseLibrary } from '@/services/supabase/library';
import { supabaseLists } from '@/services/supabase/lists';
import { supabaseProfiles } from '@/services/supabase/profiles';
import { supabaseReminders } from '@/services/supabase/reminders';
import { supabaseAvailability, supabaseConnections, supabaseRealtime, supabaseShares } from '@/services/supabase/shared';
import { supabaseThemes } from '@/services/supabase/themes';
import { supabaseTogether } from '@/services/supabase/together';
import { supabaseWorkouts } from '@/services/supabase/workouts';

export const authApi: AuthApi = env.isDemoMode ? demoAuth : supabaseAuth;
export const profilesApi: ProfilesApi = env.isDemoMode ? demoProfiles : supabaseProfiles;
export const activitiesApi: ActivitiesApi = env.isDemoMode ? demoActivities : supabaseActivities;
export const themesApi: ThemesApi = env.isDemoMode ? demoThemes : supabaseThemes;
export const remindersApi: RemindersApi = env.isDemoMode ? demoReminders : supabaseReminders;
export const connectionsApi: ConnectionsApi = env.isDemoMode ? demoConnections : supabaseConnections;
export const sharesApi: SharesApi = env.isDemoMode ? demoShares : supabaseShares;
export const availabilityApi: AvailabilityApi = env.isDemoMode ? demoAvailability : supabaseAvailability;
export const realtimeApi: RealtimeApi = env.isDemoMode ? demoRealtime : supabaseRealtime;
export const workoutsApi: WorkoutsApi = env.isDemoMode ? demoWorkouts : supabaseWorkouts;
export const exercisesApi: ExercisesApi = env.isDemoMode ? demoExercises : supabaseExercises;
export const adminApi: AdminApi = env.isDemoMode ? demoAdmin : supabaseAdmin;
export const listsApi: ListsApi = env.isDemoMode ? demoLists : supabaseLists;
export const libraryApi: LibraryApi = env.isDemoMode ? demoLibrary : supabaseLibrary;
export const consentApi: ConsentApi = env.isDemoMode ? demoConsent : supabaseConsent;
export const colorVisionApi: ColorVisionApi = env.isDemoMode ? demoColorVision : supabaseColorVision;
export const clubLiveApi: ClubLiveApi = env.isDemoMode ? demoClubLive : supabaseClubLive;
export const togetherApi: TogetherApi = env.isDemoMode ? demoTogether : supabaseTogether;
export const healthDailyApi: HealthDailyApi = env.isDemoMode ? demoHealthDaily : supabaseHealthDaily;
