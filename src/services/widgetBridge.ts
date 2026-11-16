import { Platform, NativeModules } from 'react-native';
import { formatCurrency } from '../utils/formatters';

export interface WidgetDataPayload {
  todayTotal: number;
  dailyGoal: number;
  remaining: number;
  currency: string;
  dayNumber: number;
  weekdayName: string;
  monthName: string;
}

// Chaves do App Group compartilhado com o WidgetKit do iOS
export const APP_GROUP_ID = 'group.com.estacio.zest';

export async function updateWidgetData(payload: WidgetDataPayload): Promise<void> {
  if (Platform.OS !== 'ios') return;

  try {
    const formattedPayload = {
      todayTotal: payload.todayTotal,
      todayFormatted: formatCurrency(payload.todayTotal, payload.currency),
      dailyGoal: payload.dailyGoal,
      remaining: payload.remaining,
      remainingFormatted: formatCurrency(payload.remaining, payload.currency),
      currency: payload.currency,
      dayNumber: payload.dayNumber,
      weekdayName: payload.weekdayName,
      monthName: payload.monthName,
      lastUpdated: new Date().toISOString(),
    };

    // Caso o módulo nativo de UserDefaults do App Group esteja disponível
    if (NativeModules.ZestWidgetBridge && typeof NativeModules.ZestWidgetBridge.setData === 'function') {
      await NativeModules.ZestWidgetBridge.setData(
        APP_GROUP_ID,
        JSON.stringify(formattedPayload)
      );
    }
  } catch (error) {
    // Silencioso em ambiente Expo Go sem módulo nativo
    console.log('[WidgetBridge] Update payload cached:', payload.todayTotal);
  }
}
