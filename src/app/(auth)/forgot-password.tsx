import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { AuthHeader } from '@/components/auth-header';
import { Banner, Button, Screen, TextField } from '@/components/ui';
import { DEMO_OTP } from '@/constants/demo';
import { Spacing } from '@/constants/theme';
import { useResetPassword, useSignOut } from '@/hooks/use-auth-actions';
import { env } from '@/lib/env';
import {
  forgotPasswordSchema,
  OTP_LENGTH,
  resetPasswordSchema,
  type ForgotPasswordValues,
  type ResetPasswordValues,
} from '@/lib/schemas/auth';
import { useAuth } from '@/providers';
import { useT } from '@/i18n';

const AUTH_MAX_WIDTH = 440;

/** Lo que trae el botón del correo (`?email=…&code=…`): el correo, si parece uno, y el código, solo sus dígitos. */
export function datosDelCorreo(params: { email?: string | string[]; code?: string | string[] }) {
  const uno = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v) ?? '';
  const email = uno(params.email).trim().toLowerCase();
  const code = uno(params.code).replace(/\D/g, '').slice(0, OTP_LENGTH);
  return { email: forgotPasswordSchema.safeParse({ email }).success ? email : null, code };
}

/**
 * Recuperar la contraseña (RF-A7): el correo → el código de 6 dígitos que llega → la contraseña nueva. Es el mismo
 * camino que el alta (RF-A8) y funciona igual en la web y en el teléfono, sin enlaces que tengan que volver a la app.
 * El botón del correo abre esta página con el correo y el código ya puestos: así sirve aunque la app del teléfono sea
 * una versión que todavía no pide código (20 dic 2026).
 */
export default function ForgotPasswordScreen() {
  const tx = useT();
  const { send, verify, finish } = useResetPassword();
  const { setSignUpPending } = useAuth();
  const signOut = useSignOut();
  const delCorreo = datosDelCorreo(useLocalSearchParams<{ email?: string; code?: string }>());
  const [email, setEmail] = useState<string | null>(delCorreo.email);
  const codigoDelCorreo = !!delCorreo.email && delCorreo.code.length === OTP_LENGTH;
  /** El código abre sesión con la contraseña vieja: si se sale antes de fijar la nueva, se cierra. */
  const sessionOpen = useRef(false);

  useEffect(
    () => () => {
      setSignUpPending(false);
      if (sessionOpen.current) signOut.mutate();
    },
    // Solo al desmontar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const emailForm = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });
  const resetForm = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: delCorreo.email ? delCorreo.code : '', password: '', confirmPassword: '' },
  });

  const sendCode = emailForm.handleSubmit(({ email: value }) =>
    send.mutate(value, { onSuccess: () => setEmail(value.trim().toLowerCase()) }),
  );

  const onSave = ({ code, password }: ResetPasswordValues) => {
    if (!email) return;
    const setNew = () =>
      finish.mutate(password, {
        onSuccess: () => {
          sessionOpen.current = false;
          // Con la contraseña nueva ya fijada, el guard entra a la app.
          setSignUpPending(false);
        },
      });
    // Si la contraseña nueva falló pero el código ya se usó, se reintenta solo la contraseña.
    if (sessionOpen.current) return setNew();
    // Verificar abre sesión: se marca como pendiente para que el guard no entre a la app antes de tiempo.
    setSignUpPending(true);
    verify.mutate(
      { email, code },
      {
        onSuccess: () => {
          sessionOpen.current = true;
          setNew();
        },
        onError: () => setSignUpPending(false),
      },
    );
  };
  // `handleSubmit` se arma al tocar, no al pintar: `onSave` lee una ref.
  const save = () => void resetForm.handleSubmit(onSave)();

  const otherEmail = () => {
    send.reset();
    verify.reset();
    finish.reset();
    resetForm.reset();
    setEmail(null);
  };

  const pending = send.isPending || verify.isPending || finish.isPending;

  if (!email) {
    return (
      <Screen scroll centered maxWidth={AUTH_MAX_WIDTH}>
        <AuthHeader title={tx.auth.forgotTitle} subtitle={tx.auth.forgotSubtitle} />

        <View style={styles.form}>
          {send.error ? <Banner tone="error" message={send.error.message} /> : null}

          <Controller
            control={emailForm.control}
            name="email"
            render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
              <TextField
                label={tx.auth.email}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={error?.message}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="send"
                onSubmitEditing={sendCode}
              />
            )}
          />

          <Button title={tx.auth.sendLink} onPress={sendCode} loading={send.isPending} />
          <Link href="/(auth)/login" asChild>
            <Button title={tx.auth.backToLogin} variant="ghost" />
          </Link>
        </View>
      </Screen>
    );
  }

  const error = verify.error ?? finish.error ?? send.error;
  return (
    <Screen scroll centered maxWidth={AUTH_MAX_WIDTH}>
      <AuthHeader title={tx.auth.resetTitle} subtitle={tx.auth.resetCodeSentTo(OTP_LENGTH, email)} />

      <View style={styles.form}>
        {error ? (
          <Banner tone="error" message={error.message} />
        ) : send.isSuccess ? (
          <Banner tone="success" message={tx.auth.forgotSent} />
        ) : null}
        {env.isDemoMode ? <Banner tone="info" message={tx.auth.demoCode(DEMO_OTP)} /> : null}

        <Controller
          control={resetForm.control}
          name="code"
          render={({ field: { onChange, onBlur, value }, fieldState: { error: fieldError } }) => (
            <TextField
              label={tx.auth.code}
              value={value}
              onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, OTP_LENGTH))}
              onBlur={onBlur}
              error={fieldError?.message}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              autoFocus={!codigoDelCorreo}
              maxLength={OTP_LENGTH}
              style={styles.code}
              returnKeyType="next"
              onSubmitEditing={() => resetForm.setFocus('password')}
            />
          )}
        />
        <Controller
          control={resetForm.control}
          name="password"
          render={({ field: { onChange, onBlur, value, ref }, fieldState: { error: fieldError } }) => (
            <TextField
              ref={ref}
              label={tx.auth.newPassword}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={fieldError?.message}
              secure
              autoComplete="new-password"
              textContentType="newPassword"
              autoFocus={codigoDelCorreo}
              returnKeyType="next"
              onSubmitEditing={() => resetForm.setFocus('confirmPassword')}
            />
          )}
        />
        <Controller
          control={resetForm.control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value, ref }, fieldState: { error: fieldError } }) => (
            <TextField
              ref={ref}
              label={tx.auth.confirmPassword}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={fieldError?.message}
              secure
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={save}
            />
          )}
        />

        <Button title={tx.auth.saveNewPassword} onPress={save} loading={verify.isPending || finish.isPending} />
        <Button title={tx.auth.resendCode} variant="secondary" onPress={() => send.mutate(email)} disabled={pending} />
        <Button title={tx.auth.otherEmail} variant="ghost" onPress={otherEmail} disabled={pending} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.lg },
  code: { fontSize: 24, letterSpacing: 8, textAlign: 'center' },
});
