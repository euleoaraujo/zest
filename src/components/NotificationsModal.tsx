import React, { useState, useMemo, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  useWindowDimensions,
  LayoutAnimation,
  UIManager,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { ColorTheme } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { useAuthStore } from '../store/useAuthStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useNotificationStore, NotificationView } from '../store/useNotificationStore';
import { formatCurrency } from '../utils/formatters';
import { maskCurrency, unmaskCurrency, maskCapitalize } from '../utils/masks';
import { BouncingPressable } from './common/BouncingPressable';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export const NotificationsModal: React.FC = () => {
  const { colors, isDark } = useTheme();
  const { height: windowHeight } = useWindowDimensions();

  const { user } = useAuthStore();
  const { currency, dailyGoal } = useSettingsStore();
  const {
    isModalOpen,
    currentView,
    isPeriodModalVisible,
    pendingGoalAmount,
    suggestedGoal,
    closeNotifications,
    setCurrentView,
    submitSalary,
    acceptSuggestion,
    declineSuggestion,
    submitCustomGoal,
    confirmPeriodGoal,
    closePeriodModal,
    getObligations,
    getBadgeCount,
  } = useNotificationStore();

  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardOpen(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsKeyboardOpen(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const styles = useMemo(
    () => createStyles(colors, isDark, currentView, windowHeight, isKeyboardOpen),
    [colors, isDark, currentView, windowHeight, isKeyboardOpen]
  );

  useEffect(() => {
    if (Platform.OS !== 'web') {
      try {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      } catch {
        // Ignora silenciosamente se animação não puder ser executada
      }
    }
  }, [currentView]);

  // Inputs para tela de cadastro de salário com máscaras
  const [professionInput, setProfessionInput] = useState<string>(user?.profession || '');
  const [salaryInput, setSalaryInput] = useState<string>(
    user?.salary && user.salary > 0 ? maskCurrency(user.salary) : ''
  );
  const [isSubmittingSalary, setIsSubmittingSalary] = useState<boolean>(false);

  // Input para meta personalizada com máscara de moeda
  const [customGoalInput, setCustomGoalInput] = useState<string>('');

  const obligations = getObligations();
  const badgeCount = getBadgeCount();

  const handleSalaryChange = (text: string) => {
    setSalaryInput(maskCurrency(text));
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  };

  const handleCustomGoalChange = (text: string) => {
    setCustomGoalInput(maskCurrency(text));
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  };

  const handleSaveSalary = async () => {
    if (!professionInput.trim()) {
      Alert.alert('Atenção', 'Por favor, informe sua profissão.');
      return;
    }

    const parsedSalary = unmaskCurrency(salaryInput);
    if (parsedSalary <= 0) {
      Alert.alert('Valor inválido', 'Por favor, informe um valor de salário válido.');
      return;
    }

    try {
      setIsSubmittingSalary(true);
      const ok = await submitSalary(maskCapitalize(professionInput.trim()), parsedSalary);
      if (ok) {
        try {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } catch {}
        Alert.alert(
          'Dados salvos!',
          'Sua base de gastos diários foi calculada com sucesso com base no seu salário.'
        );
      } else {
        Alert.alert('Erro', 'Não foi possível salvar os dados. Tente novamente.');
      }
    } finally {
      setIsSubmittingSalary(false);
    }
  };

  const handleSaveCustomGoal = async () => {
    const parsedGoal = unmaskCurrency(customGoalInput);
    if (parsedGoal <= 0) {
      Alert.alert('Valor inválido', 'Por favor, insira um valor válido maior que zero.');
      return;
    }
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    await submitCustomGoal(parsedGoal);
    Alert.alert(
      'Meta personalizada definida!',
      `Sua meta diária de ${formatCurrency(parsedGoal, currency)} foi gravada no banco de dados com sucesso.`
    );
  };

  const handleAcceptSuggestion = async () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    await acceptSuggestion();
    Alert.alert(
      'Meta diária definida!',
      `O valor sugerido de ${formatCurrency(suggestedGoal, currency)}/dia foi gravado no banco de dados com sucesso e definido como sua meta.`
    );
  };

  const handleConfirmPeriod = async (period: 'month' | 'today') => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    await confirmPeriodGoal(period);
    Alert.alert(
      'Meta definida com sucesso!',
      period === 'month'
        ? 'O valor definido foi gravado no banco de dados e será aplicado como sua meta durante todos os dias do mês.'
        : 'O valor definido foi gravado no banco de dados e aplicado exclusivamente para hoje.'
    );
  };

  return (
    <>
      <Modal
        visible={isModalOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={closeNotifications}
      >
        <View style={styles.overlay}>
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={closeNotifications}
          />

          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={0}
            style={styles.keyboardContainer}
          >
            <View style={styles.modalContent}>
              <View style={styles.dragHandle} />

              {/* Cabeçalho */}
              <View style={styles.headerRow}>
                {currentView !== 'list' ? (
                  <BouncingPressable
                    style={styles.backButton}
                    scaleTo={0.92}
                    onPress={() => setCurrentView('list')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
                    <Text style={styles.backButtonText}>Voltar</Text>
                  </BouncingPressable>
                ) : (
                  <View style={styles.headerLeft}>
                    <View style={styles.titleWithBadge}>
                      <Text style={styles.modalTitle}>Notificações</Text>
                      {badgeCount > 0 && (
                        <View style={styles.headerCountBadge}>
                          <Text style={styles.headerCountBadgeText}>{badgeCount}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.modalSubtitle}>Obrigações e sugestões do app</Text>
                  </View>
                )}

                <BouncingPressable
                  onPress={closeNotifications}
                  style={styles.closeButton}
                  scaleTo={0.9}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close" size={20} color={colors.textSecondary} />
                </BouncingPressable>
              </View>

              <ScrollView
                style={styles.scrollView}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                bounces={true}
              >
                {/* ========================================================= */}
                {/* VIEW 1: LISTA DE OBRIGAÇÕES E NOTIFICAÇÕES                */}
                {/* ========================================================= */}
                {currentView === 'list' && (
                  <View style={styles.viewContainer}>
                    <Text style={styles.sectionTitle}>Obrigações e tarefas</Text>

                    <View style={styles.obligationsList}>
                      {obligations.map((item) => {
                        return (
                          <BouncingPressable
                            key={item.id}
                            style={[
                              styles.obligationCardOuter,
                              !item.isPending && styles.obligationCardCompleted,
                            ]}
                            scaleTo={item.isPending ? 0.98 : 1}
                            onPress={() => {
                              if (!item.isPending) return;
                              if (item.type === 'salary') {
                                setProfessionInput(user?.profession || '');
                                setSalaryInput(
                                  user?.salary && user.salary > 0 ? maskCurrency(user.salary) : ''
                                );
                                setCurrentView('salary_registration');
                              } else if (item.type === 'suggestion') {
                                setCurrentView('goal_suggestion');
                              } else if (item.type === 'custom_goal') {
                                setCustomGoalInput('');
                                setCurrentView('custom_goal');
                              }
                            }}
                          >
                            <View style={styles.obligationCardInner}>
                              <View style={styles.cardIconWrapper}>
                                <Ionicons
                                  name={
                                    !item.isPending
                                      ? 'checkmark-circle-outline'
                                      : item.type === 'salary'
                                      ? 'briefcase-outline'
                                      : item.type === 'suggestion'
                                      ? 'calculator-outline'
                                      : 'flag-outline'
                                  }
                                  size={22}
                                  color={colors.textPrimary}
                                />
                              </View>

                              <View style={styles.cardInfoCol}>
                                <View style={styles.cardTitleRow}>
                                  <Text style={styles.cardTitle}>{item.title}</Text>
                                  {item.tag && (
                                    <View
                                      style={[
                                        styles.tagBadge,
                                        !item.isPending && styles.tagBadgeSuccess,
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.tagBadgeText,
                                          !item.isPending && styles.tagBadgeTextSuccess,
                                        ]}
                                      >
                                        {item.tag}
                                      </Text>
                                    </View>
                                  )}
                                </View>
                                <Text style={styles.cardSubtitle}>{item.subtitle}</Text>
                              </View>

                              {/* LADO DIREITO: BADGE COM "1" QUANDO HOUVER PENDÊNCIA */}
                              {item.isPending && item.badge && (
                                <View style={styles.itemBadgeRight}>
                                  <Text style={styles.itemBadgeRightText}>{item.badge}</Text>
                                </View>
                              )}

                              {!item.isPending && (
                                <Ionicons
                                  name="checkmark"
                                  size={18}
                                  color={colors.textSecondary}
                                />
                              )}
                            </View>
                          </BouncingPressable>
                        );
                      })}
                    </View>

                    {badgeCount === 0 && (
                      <View style={styles.allDoneBox}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={32}
                          color={colors.textSecondary}
                        />
                        <Text style={styles.allDoneTitle}>Tudo em dia!</Text>
                        <Text style={styles.allDoneSubtitle}>
                          Você concluiu todas as obrigações configuradas até o momento.
                        </Text>
                      </View>
                    )}
                  </View>
                )}

                {/* ========================================================= */}
                {/* VIEW 2: CADASTRO DE PROFISSÃO E SALÁRIO                  */}
                {/* ========================================================= */}
                {currentView === 'salary_registration' && (
                  <View style={styles.viewContainer}>
                    <View style={styles.formIntro}>
                      <Text style={styles.formTitle}>Cadastro de salário</Text>
                      <Text style={styles.formSubtitle}>
                        Informe sua profissão e remuneração mensal para gerarmos a base de gastos diários recomendada para o seu perfil.
                      </Text>
                    </View>

                    <View style={styles.formFieldsList}>
                      {/* Campo 1: Profissão */}
                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>Profissão</Text>
                        <View style={styles.inputOuterRing}>
                          <View style={styles.inputInnerWrapper}>
                            <Ionicons
                              name="briefcase-outline"
                              size={18}
                              color={colors.textSecondary}
                              style={styles.inputIcon}
                            />
                            <TextInput
                              style={styles.textInput}
                              value={professionInput}
                              onChangeText={setProfessionInput}
                              placeholder="Ex: Engenheiro, Autônomo, Médico..."
                              placeholderTextColor={colors.textMuted}
                              autoCapitalize="words"
                              autoCorrect={true}
                              spellCheck={true}
                            />
                          </View>
                        </View>
                      </View>

                      {/* Campo 2: Salário */}
                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>Salário mensal ({currency})</Text>
                        <View style={styles.inputOuterRing}>
                          <View style={styles.inputInnerWrapper}>
                            <View style={styles.currencyPrefixBadge}>
                              <Text style={styles.currencyPrefixText}>
                                {currency === 'BRL' ? 'R$' : currency}
                              </Text>
                            </View>
                            <TextInput
                              style={styles.textInput}
                              value={salaryInput}
                              onChangeText={handleSalaryChange}
                              placeholder="0,00"
                              placeholderTextColor={colors.textMuted}
                              keyboardType="decimal-pad"
                            />
                          </View>
                        </View>
                      </View>
                    </View>

                    <BouncingPressable
                      style={styles.primaryActionButtonOuter}
                      scaleTo={0.96}
                      onPress={handleSaveSalary}
                      disabled={isSubmittingSalary}
                    >
                      <View style={styles.primaryActionButtonInner}>
                        <Text style={styles.primaryActionButtonText}>
                          {isSubmittingSalary ? 'Continuando...' : 'Continuar'}
                        </Text>
                        <Ionicons name="arrow-forward" size={18} color={colors.buttonText} />
                      </View>
                    </BouncingPressable>
                  </View>
                )}

                {/* ========================================================= */}
                {/* VIEW 3: SUGESTÃO DE GASTO DIÁRIO COM ACEITAR / RECUSAR   */}
                {/* ========================================================= */}
                {currentView === 'goal_suggestion' && (
                  <View style={styles.viewContainer}>
                    <View style={styles.formIntro}>
                      <Text style={styles.formTitle}>Base de gastos diários</Text>
                      <Text style={styles.formSubtitle}>
                        Com base no seu salário e perfil profissional, calculamos uma margem saudável para seus gastos diários.
                      </Text>
                    </View>

                    <View style={styles.suggestionHighlightCardOuter}>
                      <View style={styles.suggestionHighlightCardInner}>
                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>Profissão cadastrada:</Text>
                          <Text style={styles.summaryValue}>
                            {user?.profession || professionInput || 'Não informado'}
                          </Text>
                        </View>

                        <View style={styles.summaryRow}>
                          <Text style={styles.summaryLabel}>Salário informado:</Text>
                          <Text style={styles.summaryValue}>
                            {formatCurrency(
                              user?.salary || parseFloat(salaryInput) || 0,
                              currency
                            )}
                          </Text>
                        </View>

                        <View style={styles.cardDivider} />

                        <View style={styles.goalDisplayBox}>
                          <Text style={styles.goalDisplayTitle}>Limite diário sugerido</Text>
                          <Text style={styles.goalDisplayAmount}>
                            {formatCurrency(suggestedGoal, currency)}
                            <Text style={styles.goalDisplayPerDay}> / dia</Text>
                          </Text>
                          <Text style={styles.goalDisplayExplanation}>
                            Equivale a 40% da sua renda mensal disponível para despesas livres ao longo de 30 dias.
                          </Text>
                        </View>
                      </View>
                    </View>

                    <Text style={styles.questionPrompt}>
                      Deseja definir esse valor como seu gasto diário?
                    </Text>

                    {/* Botões de Decisão: Aceitar ou Definir a meta */}
                    <View style={styles.decisionButtonsRow}>
                      <BouncingPressable
                        style={[styles.primaryActionButtonOuter, { flex: 1, marginTop: 0 }]}
                        scaleTo={0.96}
                        onPress={handleAcceptSuggestion}
                      >
                        <View style={styles.primaryActionButtonInner}>
                          <Ionicons name="checkmark" size={18} color={colors.buttonText} />
                          <Text style={styles.primaryActionButtonText}>Aceitar</Text>
                        </View>
                      </BouncingPressable>

                      <BouncingPressable
                        style={[styles.secondaryActionButtonOuter, { flex: 1, marginTop: 0 }]}
                        scaleTo={0.96}
                        onPress={() => setCurrentView('custom_goal')}
                      >
                        <View style={styles.secondaryActionButtonInner}>
                          <Ionicons name="pencil-outline" size={18} color={colors.textPrimary} />
                          <Text style={styles.secondaryActionButtonText}>Definir a meta</Text>
                        </View>
                      </BouncingPressable>
                    </View>
                  </View>
                )}

                {/* ========================================================= */}
                {/* VIEW 4: DEFINIR GASTO DIÁRIO PERSONALIZADO               */}
                {/* ========================================================= */}
                {currentView === 'custom_goal' && (
                  <View style={styles.viewContainer}>
                    <View style={styles.formIntro}>
                      <Text style={styles.formTitle}>Definir gasto diário próprio</Text>
                      <Text style={styles.formSubtitle}>
                        Defina o valor diário que você prefere estipular como limite de despesas.
                      </Text>
                    </View>

                    <View style={styles.formFieldsList}>
                      <View style={styles.inputGroup}>
                        <Text style={styles.inputLabel}>Limite diário desejado</Text>
                        <View style={styles.inputOuterRing}>
                          <View style={styles.inputInnerWrapper}>
                            <View style={styles.currencyPrefixBadge}>
                              <Text style={styles.currencyPrefixText}>
                                {currency === 'BRL' ? 'R$' : currency}
                              </Text>
                            </View>
                            <TextInput
                              style={styles.textInput}
                              value={customGoalInput}
                              onChangeText={handleCustomGoalChange}
                              placeholder="0,00"
                              placeholderTextColor={colors.textMuted}
                              keyboardType="decimal-pad"
                              autoFocus={true}
                            />
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Chips de valores rápidos com máscara */}
                    <View style={styles.presetChipsRow}>
                      {[50, 100, 150, 250].map((val) => {
                        const isSelected = unmaskCurrency(customGoalInput) === val;
                        return (
                          <BouncingPressable
                            key={val}
                            style={[
                              styles.presetChip,
                              isSelected && styles.presetChipActive,
                            ]}
                            scaleTo={0.94}
                            onPress={() => setCustomGoalInput(maskCurrency(val))}
                          >
                            <Text
                              style={[
                                styles.presetChipText,
                                isSelected && styles.presetChipTextActive,
                              ]}
                            >
                              R$ {val}
                            </Text>
                          </BouncingPressable>
                        );
                      })}
                    </View>

                    <BouncingPressable
                      style={styles.primaryActionButtonOuter}
                      scaleTo={0.96}
                      onPress={handleSaveCustomGoal}
                    >
                      <View style={styles.primaryActionButtonInner}>
                        <Ionicons name="checkmark" size={18} color={colors.buttonText} />
                        <Text style={styles.primaryActionButtonText}>Definir meta</Text>
                      </View>
                    </BouncingPressable>
                  </View>
                )}
              </ScrollView>
            </View>
          </KeyboardAvoidingView>

          {/* ========================================================= */}
          {/* OVERLAY DE PERÍODO: DENTRO DO MODAL ATIVO (SEM NESTED MODAL) */}
          {/* ========================================================= */}
          {isPeriodModalVisible && (
            <View style={styles.periodOverlay}>
              <TouchableOpacity
                style={StyleSheet.absoluteFill}
                activeOpacity={1}
                onPress={closePeriodModal}
              />

              <View style={styles.periodCardContainer}>
                <View style={styles.periodCardHeader}>
                  <View style={styles.periodIconCircle}>
                    <Ionicons name="calendar-outline" size={24} color={colors.textPrimary} />
                  </View>
                  <Text style={styles.periodCardTitle}>
                    Definir esse valor para o mês todo ou apenas hoje?
                  </Text>
                  <Text style={styles.periodCardAmount}>
                    {formatCurrency(pendingGoalAmount, currency)}
                    <Text style={styles.periodCardAmountUnit}> / dia</Text>
                  </Text>
                </View>

                <View style={styles.periodActions}>
                  <BouncingPressable
                    style={styles.periodPrimaryButton}
                    scaleTo={0.96}
                    onPress={() => handleConfirmPeriod('month')}
                  >
                    <Ionicons name="calendar" size={18} color={colors.buttonText} />
                    <Text style={styles.periodPrimaryButtonText}>Definir para o mês</Text>
                  </BouncingPressable>

                  <BouncingPressable
                    style={styles.periodSecondaryButton}
                    scaleTo={0.96}
                    onPress={() => handleConfirmPeriod('today')}
                  >
                    <Ionicons name="today-outline" size={18} color={colors.textPrimary} />
                    <Text style={styles.periodSecondaryButtonText}>Somente hoje</Text>
                  </BouncingPressable>

                  <BouncingPressable
                    style={styles.periodCancelButton}
                    scaleTo={0.96}
                    onPress={closePeriodModal}
                  >
                    <Text style={styles.periodCancelButtonText}>Cancelar</Text>
                  </BouncingPressable>
                </View>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </>
  );
};

const createStyles = (
  colors: ColorTheme,
  isDark: boolean,
  currentView: NotificationView = 'list',
  windowHeight: number = 800,
  isKeyboardOpen: boolean = false
) => {
  const isFormView = currentView !== 'list';
  // Quando o teclado está aberto, remove o minHeight fixo para o modal abraçar o conteúdo rente ao teclado
  const minHeight = isKeyboardOpen
    ? undefined
    : isFormView
    ? Math.min(windowHeight * 0.50, 420)
    : Math.min(windowHeight * 0.38, 300);
  const maxHeight = isKeyboardOpen
    ? Math.round(windowHeight * 0.65)
    : Math.round(windowHeight * 0.88);

  return StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: colors.backdrop,
    },
    backdrop: {
      flex: 1,
    },
    keyboardContainer: {
      justifyContent: 'flex-end',
    },
    modalContent: {
      minHeight,
      maxHeight,
      backgroundColor: colors.surface,
      borderTopLeftRadius: 32,
      borderTopRightRadius: 32,
      paddingTop: 14,
      paddingHorizontal: 16,
      paddingBottom: isKeyboardOpen ? 12 : (Platform.OS === 'ios' ? 34 : 24),
      borderWidth: 1,
      borderColor: colors.border,
    },
    dragHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.textMuted,
      alignSelf: 'center',
      marginBottom: 16,
      opacity: 0.5,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    headerLeft: {
      gap: 2,
    },
    titleWithBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    modalTitle: {
      fontSize: 22,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    headerCountBadge: {
      backgroundColor: colors.danger,
      paddingHorizontal: 7,
      paddingVertical: 1,
      borderRadius: 10,
    },
    headerCountBadgeText: {
      fontSize: 11,
      fontFamily: typography.bold,
      color: '#FFFFFF',
    },
    modalSubtitle: {
      fontSize: 12,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    backButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    backButtonText: {
      fontSize: 17,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceHighlight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    scrollView: {
      flexGrow: isKeyboardOpen ? 0 : (isFormView ? 1 : 0),
    },
    scrollContent: {
      paddingBottom: isKeyboardOpen ? 4 : 24,
      flexGrow: isKeyboardOpen ? 0 : (isFormView ? 1 : 0),
    },
    viewContainer: {
      gap: 16,
    },
    sectionTitle: {
      fontSize: 12,
      fontFamily: typography.bold,
      color: colors.textSecondary,
      marginLeft: 4,
      letterSpacing: 0.3,
    },
    obligationsList: {
      gap: 10,
    },
    obligationCardOuter: {
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
    },
    obligationCardInner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bentoCard,
      borderRadius: 19,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
      gap: 12,
    },
    obligationCardCompleted: {
      opacity: 0.75,
    },
    cardIconWrapper: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: colors.surfaceHighlight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    cardInfoCol: {
      flex: 1,
      gap: 3,
    },
    cardTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    cardTitle: {
      fontSize: 15,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    tagBadge: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 0.5,
      borderColor: colors.border,
    },
    tagBadgeSuccess: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.03)',
    },
    tagBadgeText: {
      fontSize: 9,
      fontFamily: typography.bold,
      color: colors.textSecondary,
    },
    tagBadgeTextSuccess: {
      color: colors.textMuted,
    },
    cardSubtitle: {
      fontSize: 12,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      lineHeight: 16,
    },
    itemBadgeRight: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.danger,
      justifyContent: 'center',
      alignItems: 'center',
    },
    itemBadgeRightText: {
      fontSize: 12,
      fontFamily: typography.bold,
      color: '#FFFFFF',
    },
    allDoneBox: {
      backgroundColor: colors.bentoCard,
      borderRadius: 20,
      padding: 24,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      borderWidth: 1,
      borderColor: colors.bentoBorder,
      marginTop: 10,
    },
    allDoneTitle: {
      fontSize: 16,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    allDoneSubtitle: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      textAlign: 'center',
    },

    // Form styles
    formIntro: {
      gap: 4,
      marginBottom: 4,
    },
    formTitle: {
      fontSize: 18,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    formSubtitle: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    formFieldsList: {
      gap: 14,
    },
    inputGroup: {
      gap: 8,
    },
    inputLabel: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      marginLeft: 2,
    },
    inputOuterRing: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
    },
    inputInnerWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.03)',
      borderRadius: 15,
      paddingHorizontal: 12,
      height: 48,
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
    },
    inputIcon: {
      marginRight: 8,
    },
    currencyPrefixBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
      borderRadius: 8,
      marginRight: 8,
    },
    currencyPrefixText: {
      fontSize: 13,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    textInput: {
      flex: 1,
      fontSize: 15,
      fontFamily: typography.medium,
      color: colors.textPrimary,
      padding: 0,
    },
    cardDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.bentoBorder,
      marginHorizontal: 16,
    },
    primaryActionButtonOuter: {
      borderRadius: 28,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      marginTop: 6,
    },
    primaryActionButtonInner: {
      backgroundColor: '#1A66CC',
      borderWidth: 1,
      borderColor: '#267BE0',
      height: 48,
      borderRadius: 25,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
    },
    primaryActionButtonText: {
      fontSize: 15,
      fontFamily: typography.bold,
      color: '#FFFFFF',
    },
    secondaryActionButtonOuter: {
      borderRadius: 28,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      marginTop: 6,
    },
    secondaryActionButtonInner: {
      backgroundColor: colors.bentoCard,
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
      height: 48,
      borderRadius: 25,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
    },
    secondaryActionButtonText: {
      fontSize: 15,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },

    // Suggestion styles
    suggestionHighlightCardOuter: {
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
    },
    suggestionHighlightCardInner: {
      backgroundColor: colors.bentoCard,
      borderRadius: 21,
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
      padding: 16,
      gap: 12,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    summaryLabel: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    summaryValue: {
      fontSize: 13,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    goalDisplayBox: {
      backgroundColor: isDark ? colors.background : colors.surfaceHighlight,
      borderRadius: 16,
      padding: 16,
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderColor: colors.border,
    },
    goalDisplayTitle: {
      fontSize: 12,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    goalDisplayAmount: {
      fontSize: 28,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    goalDisplayPerDay: {
      fontSize: 15,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    goalDisplayExplanation: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textMuted,
      textAlign: 'center',
      lineHeight: 15,
      marginTop: 4,
    },
    questionPrompt: {
      fontSize: 14,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      textAlign: 'center',
      marginTop: 4,
    },
    decisionButtonsRow: {
      flexDirection: 'row',
      gap: 10,
    },

    // Preset chips
    presetChipsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 8,
    },
    presetChip: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: colors.bentoCard,
      borderWidth: 1,
      borderColor: colors.bentoBorder,
      alignItems: 'center',
    },
    presetChipActive: {
      backgroundColor: isDark ? '#3A3A3E' : '#E5E5EA',
      borderColor: isDark ? '#54545A' : '#D1D1D6',
    },
    presetChipText: {
      fontSize: 12,
      fontFamily: typography.bold,
      color: colors.textSecondary,
    },
    presetChipTextActive: {
      color: colors.textPrimary,
    },

    // Period Modal Styles
    periodOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: colors.backdrop,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
      zIndex: 99999,
      elevation: 99,
    },
    periodCardContainer: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: 28,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 20,
    },
    periodCardHeader: {
      alignItems: 'center',
      gap: 10,
    },
    periodIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.surfaceHighlight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    periodCardTitle: {
      fontSize: 18,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      textAlign: 'center',
      lineHeight: 24,
    },
    periodCardAmount: {
      fontSize: 24,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    periodCardAmountUnit: {
      fontSize: 14,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    periodActions: {
      gap: 10,
    },
    periodPrimaryButton: {
      backgroundColor: '#1A66CC',
      borderWidth: 1,
      borderColor: '#267BE0',
      height: 48,
      borderRadius: 24,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
    },
    periodPrimaryButtonText: {
      fontSize: 15,
      fontFamily: typography.bold,
      color: '#FFFFFF',
    },
    periodSecondaryButton: {
      backgroundColor: colors.bentoCard,
      borderWidth: 1,
      borderColor: colors.bentoBorder,
      height: 48,
      borderRadius: 24,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
    },
    periodSecondaryButtonText: {
      fontSize: 14,
      fontFamily: typography.medium,
      color: colors.textPrimary,
    },
    periodCancelButton: {
      height: 38,
      justifyContent: 'center',
      alignItems: 'center',
    },
    periodCancelButtonText: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
  });
};
