import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { AuthHeader } from '@/components/auth-header';
import { AppText, Banner, Button, CodeInput, Screen, TextField } from '@/components/ui';
import { DEMO_OTP } from '@/constants/demo';
import { Spacing } from '@/constants/theme';
import { useResetPassword, useSignOut } from '@/hooks/use-auth-actions';
import { formatCountdown, useCountdown } from '@/hooks/use-countdown';
import { env } from '@/lib/env';
import {
  forgotPasswordSchema,
  newPasswordSchema,
  OTP_LENGTH,
  RESEND_SECONDS,
  type ForgotPasswordValues,
  type NewPasswordValues,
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
 * Recuperar la contraseña (RF-A7) en tres pantallas, como casi todas las apps: el correo → el código de 6 dígitos
 * (se verifica solo al completarlo; reenviar se habilita al minuto) → la contraseña nueva. El botón del correo abre
 * esta página con el correo y el código ya puestos y lo verifica de una vez: así sirve aunque se haya pedido desde
 * una versión de la app que todavía no pide código.
 */
export default function ForgotPasswordScreen() {
  const tx = useT();
  const { send, verify, finish } = useResetPassword();
  const { setSignUpPending } = useAuth();
  const signOut = useSignOut();
  const delCorreo = datosDelCorreo(useLocalSearchParams<{ email?: string; code?: string }>());
  const [email, setEmail] = useState<string | null>(delCorreo.email);
  const [code, setCode] = useState(delCorreo.email ? delCorreo.code : '');
  const [verified, setVerified] = useState(false);
  const [resent, setResent] = useState(false);
  const countdown = useCountdown(RESEND_SECONDS);
  /** El código abre sesión con la contraseña vieja: si se sale antes de fijar la nueva, se cierra. */
  const sessionOpen = useRef(false);
  /** Desde el botón del correo el código ya viene: se verifica al abrir, sin tocar nada. */
  const [fromEmail] = useState(delCorreo.email !== null && delCorreo.code.length === OTP_LENGTH);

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
  const passwordForm = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  const sendCode = emailForm.handleSubmit(({ email: value }) =>
    send.mutate(value, {
      onSuccess: () => {
        setEmail(value.trim().toLowerCase());
        countdown.restart();
      },
    }),
  );

  const resend = () => {
    if (!email) return;
    verify.reset();
    send.mutate(email, {
      onSuccess: () => {
        setCode('');
        setResent(true);
        countdown.restart();
      },
    });
  };

  const verifyCode = (value: string) => {
    if (!email || value.length !== OTP_LENGTH || verify.isPending) return;
    // Verificar abre sesión: se marca como pendiente para que el guard no entre a la app antes de la contraseña nueva.
    setSignUpPending(true);
    verify.mutate(
      { email, code: value },
      {
        onSuccess: () => {
          sessionOpen.current = true;
          setVerified(true);
        },
        onError: () => setSignUpPending(false),
      },
    );
  };

  useEffect(() => {
    if (fromEmail) verifyCode(delCorreo.code);
    // Solo al abrir la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSave = ({ password }: NewPasswordValues) =>
    finish.mutate(password, {
      onSuccess: () => {
        sessionOpen.current = false;
        // Con la contraseña nueva ya fijada, el guard entra a la app.
        setSignUpPending(false);
      },
    });
  // `handleSubmit` se arma al tocar, no al pintar.
  const save = () => void passwordForm.handleSubmit(onSave)();

  const otherEmail = () => {
    send.reset();
    verify.reset();
    setCode('');
    setResent(false);
    setEmail(null);
  };

  /** Salir del último paso: el código ya se usó, así que se cierra la sesión y se vuelve al principio. */
  const cancel = () => {
    sessionOpen.current = false;
    setSignUpPending(false);
    signOut.mutate();
    finish.reset();
    passwordForm.reset();
    setVerified(false);
    otherEmail();
  };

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

  if (!verified) {
    const error = verify.error ?? send.error;
    return (
      <Screen scroll centered maxWidth={AUTH_MAX_WIDTH}>
        <AuthHeader title={tx.auth.checkEmailTitle} subtitle={tx.auth.resetCodeSentTo(OTP_LENGTH, email)} />

        <View style={styles.form}>
          {error ? <Banner tone="error" message={error.message} /> : null}
          {resent && !error ? <Banner tone="success" message={tx.auth.codeResent} /> : null}
          {env.isDemoMode ? <Banner tone="info" message={tx.auth.demoCode(DEMO_OTP)} /> : null}

          <CodeInput
            label={tx.auth.code}
            value={code}
            onChangeText={(value) => {
              if (verify.error) verify.reset();
              setCode(value);
            }}
            onComplete={verifyCode}
            length={OTP_LENGTH}
            autoFocus={!fromEmail}
            editable={!verify.isPending}
          />

          <Button
            title={tx.auth.verifyCode}
            onPress={() => verifyCode(code)}
            disabled={code.length !== OTP_LENGTH}
            loading={verify.isPending}
          />

          <View style={styles.resend}>
            <AppText variant="label" color="textSecondary" style={styles.center}>
              {tx.auth.noCodeHint}
            </AppText>
            <Button
              title={countdown.left > 0 ? tx.auth.resendIn(formatCountdown(countdown.left)) : tx.auth.resendNow}
              variant="secondary"
              onPress={resend}
              disabled={countdown.left > 0 || verify.isPending}
              loading={send.isPending}
            />
            <Button title={tx.auth.otherEmail} variant="ghost" onPress={otherEmail} disabled={verify.isPending} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll centered maxWidth={AUTH_MAX_WIDTH}>
      <AuthHeader title={tx.auth.resetTitle} subtitle={tx.auth.resetSubtitle} />

      <View style={styles.form}>
        {finish.error ? <Banner tone="error" message={finish.error.message} /> : null}

        <Controller
          control={passwordForm.control}
          name="password"
          render={({ field: { onChange, onBlur, value }, fieldState: { error: fieldError } }) => (
            <TextField
              label={tx.auth.newPassword}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={fieldError?.message}
              secure
              autoComplete="new-password"
              textContentType="newPassword"
              autoFocus
              returnKeyType="next"
              onSubmitEditing={() => passwordForm.setFocus('confirmPassword')}
            />
          )}
        />
        <Controller
          control={passwordForm.control}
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

        <Button title={tx.auth.saveNewPassword} onPress={save} loading={finish.isPending} />
        <Button title={tx.common.cancel} variant="ghost" onPress={cancel} disabled={finish.isPending} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.lg },
  resend: { gap: Spacing.sm, marginTop: Spacing.sm },
  center: { textAlign: 'center' },
});
