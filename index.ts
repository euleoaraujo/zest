import { registerRootComponent } from 'expo';
import { LogBox } from 'react-native';
import App from './App';

// Ignora o aviso informativo de Push Notifications remotas no Expo Go
LogBox.ignoreLogs([
  'expo-notifications: Android Push notifications',
  "'expo-notifications' functionality is not fully supported in Expo Go",
]);

registerRootComponent(App);
