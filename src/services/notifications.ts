import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatCurrency } from '../utils/formatters';

if (Notifications && typeof Notifications.setNotificationHandler === 'function') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (err) {
    console.warn('Erro ao configurar handler de notificações:', err);
  }
}

let isPermissionInitialized = false;

/**
 * Solicita permissão para notificações nativas no iOS/Android.
 * Configura também o canal prioritário no Android se aplicável.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web' || !Notifications) return false;

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      finalStatus = status;
    }

    if (Platform.OS === 'android' && Notifications.setNotificationChannelAsync) {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Geral',
        importance: Notifications.AndroidImportance ? Notifications.AndroidImportance.MAX : 5,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#EF4444',
      });
    }

    isPermissionInitialized = finalStatus === 'granted';
    return isPermissionInitialized;
  } catch (e) {
    console.warn('Erro ao solicitar permissão de notificações:', e);
    return false;
  }
}

/**
 * Dispara uma notificação nativa do iPhone (ou Android) com som e banner
 * quando um novo gasto é registrado no sistema.
 */
export async function sendExpenseNativeNotification(
  amount: number,
  categoryName: string,
  currency: string = 'BRL',
  description?: string
): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;

  try {
    if (!isPermissionInitialized) {
      await requestNotificationPermission();
    }

    const formattedAmount = formatCurrency(amount, currency);
    const bodyText = description
      ? `Você registrou ${formattedAmount} em "${description}" [${categoryName}].`
      : `Você registrou ${formattedAmount} em ${categoryName}.`;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Gasto Registrado! 💸',
        body: bodyText,
        sound: true,
        priority: 'high' as any,
        data: { amount, categoryName, description },
      },
      trigger: null, // null dispara a notificação imediatamente
    });
  } catch (error) {
    console.warn('Erro ao disparar notificação nativa:', error);
  }
}

/**
 * Dispara uma notificação inicial de confirmação quando o app é aberto
 */
export async function sendWelcomeNotification(): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Zest Ativo! 🔔',
        body: 'Notificações nativas ativadas no seu iPhone.',
        sound: true,
      },
      trigger: null,
    });
  } catch (e) {
    console.warn('Erro ao enviar notificação de boas-vindas:', e);
  }
}


