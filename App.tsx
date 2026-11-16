import React, { useEffect, useState, useRef } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  RefreshControl,
  Animated,
  AppState,
  Linking,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { useExpenseStore } from './src/store/useExpenseStore';
import { useAuthStore } from './src/store/useAuthStore';
import { colors } from './src/theme/colors';
import { BentoHeader } from './src/components/BentoHeader';
import { BentoGrid } from './src/components/BentoGrid';
import { ShortcutGrid } from './src/components/ShortcutGrid';
import { ExpenseTimeline } from './src/components/ExpenseTimeline';
import { QuickExpenseModal } from './src/components/QuickExpenseModal';
import { AllExpensesModal } from './src/components/AllExpensesModal';
import { MonthExpensesModal } from './src/components/MonthExpensesModal';
import { SettingsModal } from './src/components/SettingsModal';
import { NotificationsModal } from './src/components/NotificationsModal';
import { useNotificationStore } from './src/store/useNotificationStore';
import { requestNotificationPermission } from './src/services/notifications';
import { getLocalDateString } from './src/database/db';
import { DynamicIslandHUD } from './src/components/DynamicIslandHUD';
import { updateWidgetData } from './src/services/widgetBridge';
import { useSettingsStore } from './src/store/useSettingsStore';
import { AuthScreen } from './src/components/AuthScreen';
import { SplashScreen } from './src/components/SplashScreen';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { SnowEffect } from './src/components/common/SnowEffect';

function AppContent() {
  const [fontsLoaded, fontError] = useFonts({
    'SFPro-Regular': require('./assets/fonts/SF-Pro-Display-Regular.otf'),
    'SFPro-Medium': require('./assets/fonts/SF-Pro-Display-Medium.otf'),
    'SFPro-Bold': require('./assets/fonts/SF-Pro-Display-Bold.otf'),
    'SFProDisplay-Regular': require('./assets/fonts/SF-Pro-Display-Regular.otf'),
    'SFProDisplay-Medium': require('./assets/fonts/SF-Pro-Display-Medium.otf'),
    'SFProDisplay-Bold': require('./assets/fonts/SF-Pro-Display-Bold.otf'),
    'SF-Pro-Display-Regular': require('./assets/fonts/SF-Pro-Display-Regular.otf'),
    'SF-Pro-Display-Medium': require('./assets/fonts/SF-Pro-Display-Medium.otf'),
    'SF-Pro-Display-Bold': require('./assets/fonts/SF-Pro-Display-Bold.otf'),
    'SF Pro Display': require('./assets/fonts/SF-Pro-Display-Regular.otf'),
    'SF Pro': require('./assets/fonts/SF-Pro-Display-Regular.otf'),
  });

  const {
    categories,
    todayExpenses,
    todayTotal,
    monthTotal,
    allExpenses,
    allTotal,
    isLoading,
    isQuickExpenseOpen,
    isAllExpensesOpen,
    selectedCategory,
    openQuickExpense,
    closeQuickExpense,
    openAllExpenses,
    closeAllExpenses,
    loadInitialData,
    refreshToday,
    refreshAllExpenses,
    createExpense,
    removeExpense,
  } = useExpenseStore();

  const {
    user,
    isAuthenticated,
    isLoading: isAuthLoading,
    checkSession,
  } = useAuthStore();

  const { colors, isDark } = useTheme();
  const { dailyGoal, currency } = useSettingsStore();
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isSplashVisible, setIsSplashVisible] = useState<boolean>(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isMonthModalOpen, setIsMonthModalOpen] = useState<boolean>(false);
  const [isDynamicIslandOpen, setIsDynamicIslandOpen] = useState<boolean>(false);

  // Escuta Deep Link do Widget nativo do iPhone (zest://quick-expense)
  useEffect(() => {
    const handleUrl = (event: { url: string }) => {
      const url = event?.url || '';
      if (
        url.includes('quick-expense') ||
        url.includes('add-expense') ||
        url.includes('widget')
      ) {
        setIsDynamicIslandOpen(true);
      }
    };

    // Deep link inicial quando o app abre pelo toque no widget
    void Linking.getInitialURL().then((url) => {
      if (url) handleUrl({ url });
    });

    // Deep link quando o app já estava em segundo plano
    const linkSub = Linking.addEventListener('url', handleUrl);
    return () => {
      linkSub.remove();
    };
  }, []);

  // Sincroniza dados com o WidgetKit da Apple (App Group) em tempo real
  useEffect(() => {
    if (isAuthenticated) {
      const now = new Date();
      const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
      const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
      const remaining = Math.max(0, dailyGoal - todayTotal);

      void updateWidgetData({
        todayTotal,
        dailyGoal,
        remaining,
        currency,
        dayNumber: now.getDate(),
        weekdayName: weekdays[now.getDay()],
        monthName: months[now.getMonth()],
      });
    }
  }, [isAuthenticated, todayTotal, dailyGoal, currency]);

  // Animação de transição suave entre Login e Dashboard
  const authFadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    authFadeAnim.setValue(0);
    Animated.timing(authFadeAnim, {
      toValue: 1,
      duration: 250,
      useNativeDriver: true,
    }).start();

    if (isAuthenticated && user?.id) {
      loadInitialData(user.id);
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => {
    checkSession();
    void requestNotificationPermission();
  }, [checkSession]);

  // Monitoramento contínuo de virada de data (meia-noite / retorno do background):
  // zera estritamente os gastos diários e mantém os gastos mensais acumulados
  useEffect(() => {
    let lastDate = getLocalDateString();

    const checkDateChange = () => {
      const currentDate = getLocalDateString();
      if (currentDate !== lastDate) {
        lastDate = currentDate;
        const uid = user?.id;
        if (uid) {
          void refreshToday(uid);
          void refreshAllExpenses(uid, false);
        }
      }
    };

    const interval = setInterval(checkDateChange, 15000);

    const appStateSub = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        checkDateChange();
      }
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [user?.id, refreshToday, refreshAllExpenses]);

  const onRefresh = async () => {
    setRefreshing(true);
    const uid = user?.id;
    await Promise.all([refreshToday(uid), refreshAllExpenses(uid, true)]);
    setRefreshing(false);
  };

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <StatusBar style={isDark ? 'light' : 'dark'} />

        {isSplashVisible && (
          <SplashScreen
            isReady={!isAuthLoading && (!isAuthenticated || !isLoading)}
            onFinish={() => setIsSplashVisible(false)}
          />
        )}

        <Animated.View style={[styles.mainWrapper, { opacity: authFadeAnim }]}>
          {!isAuthenticated ? (
            <AuthScreen initialView="welcome" />
          ) : (
            <View style={styles.content}>
              {/* Efeito natalino de chuva de neve contínua por 1 minuto, cortando/dissipando suave no meio */}
              {!isSplashVisible && <SnowEffect flakeCount={32} durationMs={60000} />}

              <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor={colors.textPrimary}
                    colors={[colors.textPrimary]}
                  />
                }
              >
                {/* Header estilo Bento Dark Mode com ações no topo direito */}
                <BentoHeader
                  onOpenSettings={() => setIsSettingsOpen(true)}
                  onOpenNotifications={() => useNotificationStore.getState().openNotifications()}
                />

                {/* Grid Bento Principal com cards de gastos, data, botão registrar e dashboard em pizza */}
                <BentoGrid
                  todayTotal={todayTotal}
                  todayCount={todayExpenses.length}
                  monthTotal={monthTotal}
                  allTotal={allTotal}
                  allCount={allExpenses.length}
                  todayExpenses={todayExpenses}
                  allExpenses={allExpenses}
                  onOpenAllExpenses={openAllExpenses}
                  onOpenQuickExpense={() => openQuickExpense()}
                  onOpenDynamicIsland={() => setIsDynamicIslandOpen(true)}
                  onOpenMonthExpenses={() => setIsMonthModalOpen(true)}
                />

                {/* Atalhos Rápidos estilizados em mini-cards Bento */}
                <ShortcutGrid
                  categories={categories}
                  onSelectCategory={(category) => openQuickExpense(category)}
                />

                {/* Linha do Tempo exclusiva para os gastos diários */}
                <ExpenseTimeline
                  expenses={todayExpenses}
                  onDeleteExpense={removeExpense}
                />
              </ScrollView>

              {/* Modal de Registro Rápido */}
              <QuickExpenseModal
                visible={isQuickExpenseOpen}
                categories={categories}
                initialCategory={selectedCategory}
                onClose={closeQuickExpense}
                onSubmit={createExpense}
              />

              {/* Cápsula de Entrada Rápida estilo Ilha Dinâmica (Acionada pelo Widget ou Deep Link) */}
              <DynamicIslandHUD
                visible={isDynamicIslandOpen}
                categories={categories}
                initialCategory={selectedCategory}
                onClose={() => setIsDynamicIslandOpen(false)}
                onSubmit={createExpense}
              />

              {/* Modal de Gastos Totais (Histórico Completo) */}
              <AllExpensesModal
                visible={isAllExpensesOpen}
                expenses={allExpenses}
                total={allTotal}
                onClose={closeAllExpenses}
                onDeleteExpense={removeExpense}
              />

              {/* Modal de Gastos do Mês com Seletor Interativo de Meses */}
              <MonthExpensesModal
                visible={isMonthModalOpen}
                expenses={allExpenses}
                onClose={() => setIsMonthModalOpen(false)}
                onDeleteExpense={removeExpense}
              />

              {/* Modal de Configurações do App / Perfil */}
              <SettingsModal
                visible={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
              />

              {/* Modal de Notificações & Obrigações do App */}
              <NotificationsModal />
            </View>
          )}
        </Animated.View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  mainWrapper: {
    flex: 1,
  },
  content: {
    flex: 1,
    position: 'relative',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
});
