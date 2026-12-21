import { Redirect } from 'expo-router';

/**
 * A donde vuelve Google en el teléfono (`kavi://auth/callback`, spec 03, RF-A14; T400). La sesión ya la abrió
 * `signInWithGoogle` con lo que trae la dirección; aquí solo se regresa al inicio, que decide a dónde entrar.
 */
export default function RegresoDeGoogle() {
  return <Redirect href="/" />;
}
