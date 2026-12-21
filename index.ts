/**
 * La entrada de la app. Primero se registran los widgets de Android (spec 04, RF-C21; T355), que pueden correr sin
 * abrir la app; luego arranca Expo Router como siempre (antes `"main": "expo-router/entry"`).
 */
import './src/widgets/register';
import 'expo-router/entry';
