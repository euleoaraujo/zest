import React, { useState, useMemo, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ExpenseWithCategory } from '../types';
import { ColorTheme } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { formatCurrency, formatExpenseDateTime } from '../utils/formatters';
import { useSettingsStore } from '../store/useSettingsStore';
import { BouncingPressable } from './common/BouncingPressable';

interface MonthExpensesModalProps {
  visible: boolean;
  onClose: () => void;
  expenses: ExpenseWithCategory[];
  onDeleteExpense: (id: number) => void;
  initialYear?: number;
  initialMonth?: number; // 0 - 11
}

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const MONTH_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export const MonthExpensesModal: React.FC<MonthExpensesModalProps> = ({
  visible,
  onClose,
  expenses,
  onDeleteExpense,
  initialYear,
  initialMonth,
}) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { currency } = useSettingsStore();

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const [selectedYear, setSelectedYear] = useState<number>(initialYear || currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(
    initialMonth !== undefined ? initialMonth : currentMonth
  );

  useEffect(() => {
    if (visible) {
      if (initialYear) setSelectedYear(initialYear);
      if (initialMonth !== undefined) setSelectedMonth(initialMonth);
    }
  }, [visible, initialYear, initialMonth]);

  // Formato YYYY-MM
  const monthKey = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;

  // Filtra as despesas do mês selecionado
  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const dateStr = (e.created_at || '').replace('T', ' ');
      return dateStr.startsWith(monthKey);
    });
  }, [expenses, monthKey]);

  // Total do mês selecionado
  const monthTotal = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  }, [filteredExpenses]);

  // Mapa de meses com gastos para o ano selecionado
  const yearMonthlyTotals = useMemo(() => {
    const totals: Record<number, number> = {};
    const yearPrefix = `${selectedYear}-`;
    for (const e of expenses) {
      const dateStr = (e.created_at || '').replace('T', ' ');
      if (dateStr.startsWith(yearPrefix)) {
        const m = parseInt(dateStr.substring(5, 7), 10) - 1;
        totals[m] = (totals[m] || 0) + e.amount;
      }
    }
    return totals;
  }, [expenses, selectedYear]);

  // Média diária aproximada no mês
  const dailyAverage = useMemo(() => {
    if (monthTotal <= 0) return 0;
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    return monthTotal / daysInMonth;
  }, [monthTotal, selectedYear, selectedMonth]);

  // Categorias do mês selecionado
  const categoryBreakdown = useMemo(() => {
    if (filteredExpenses.length === 0) return [];
    const grouped: Record<number, { name: string; color: string; total: number }> = {};
    for (const exp of filteredExpenses) {
      if (!grouped[exp.category_id]) {
        grouped[exp.category_id] = {
          name: exp.category_name,
          color: exp.category_color,
          total: 0,
        };
      }
      grouped[exp.category_id].total += exp.amount;
    }
    return Object.values(grouped).sort((a, b) => b.total - a.total);
  }, [filteredExpenses]);

  const confirmDelete = (expense: ExpenseWithCategory) => {
    Alert.alert(
      'Excluir registro',
      `Deseja remover o gasto de ${formatCurrency(expense.amount, currency)} em ${expense.category_name}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => onDeleteExpense(expense.id),
        },
      ]
    );
  };

  const isCurrentMonthView = selectedYear === currentYear && selectedMonth === currentMonth;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.modalContent}>
          <View style={styles.dragHandle} />

          {/* Cabeçalho do Modal */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Text style={styles.modalTitle}>Gastos do Mês</Text>
              <Text style={styles.modalSubtitle}>Histórico e comparativo mensal</Text>
            </View>
            <BouncingPressable
              onPress={onClose}
              style={styles.closeButton}
              scaleTo={0.9}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </BouncingPressable>
          </View>

          {/* Navegador de Ano */}
          <View style={styles.yearNavigatorRow}>
            <BouncingPressable
              style={styles.yearArrowButton}
              scaleTo={0.88}
              onPress={() => setSelectedYear((prev) => prev - 1)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
            </BouncingPressable>

            <View style={styles.yearDisplayBadge}>
              <Ionicons name="calendar-outline" size={15} color={colors.textPrimary} />
              <Text style={styles.yearDisplayText}>{selectedYear}</Text>
            </View>

            <BouncingPressable
              style={styles.yearArrowButton}
              scaleTo={0.88}
              onPress={() => setSelectedYear((prev) => prev + 1)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
            </BouncingPressable>

            {!isCurrentMonthView && (
              <BouncingPressable
                style={styles.currentMonthQuickButton}
                scaleTo={0.92}
                onPress={() => {
                  setSelectedYear(currentYear);
                  setSelectedMonth(currentMonth);
                }}
              >
                <Text style={styles.currentMonthQuickButtonText}>Ir para Mês Atual</Text>
              </BouncingPressable>
            )}
          </View>

          {/* Seletor em Grid dos 12 Meses */}
          <View style={styles.monthsGridContainer}>
            {MONTH_SHORT.map((shortName, index) => {
              const isSelected = selectedMonth === index;
              const hasExpenses = (yearMonthlyTotals[index] || 0) > 0;
              const isThisCalendarMonth = selectedYear === currentYear && index === currentMonth;

              return (
                <BouncingPressable
                  key={shortName}
                  style={[
                    styles.monthPill,
                    isSelected && styles.monthPillSelected,
                    hasExpenses && !isSelected && styles.monthPillWithData,
                  ]}
                  scaleTo={0.92}
                  onPress={() => setSelectedMonth(index)}
                >
                  <Text
                    style={[
                      styles.monthPillText,
                      isSelected && styles.monthPillTextSelected,
                      isThisCalendarMonth && !isSelected && styles.monthPillTextCurrent,
                    ]}
                  >
                    {shortName}
                  </Text>
                  {hasExpenses && (
                    <View
                      style={[
                        styles.monthIndicatorDot,
                        isSelected && styles.monthIndicatorDotSelected,
                      ]}
                    />
                  )}
                </BouncingPressable>
              );
            })}
          </View>

          {/* Card Resumo do Mês Selecionado com Double-Border */}
          <View style={styles.summaryCardOuter}>
            <View style={styles.summaryCardInner}>
              <View style={styles.summaryTopRow}>
                <View>
                  <Text style={styles.summaryMonthName}>
                    {MONTH_NAMES[selectedMonth]} de {selectedYear}
                  </Text>
                  <Text style={styles.summaryAmountText}>
                    {formatCurrency(monthTotal, currency)}
                  </Text>
                </View>

                {isCurrentMonthView && (
                  <View style={styles.currentMonthBadge}>
                    <View style={styles.greenPulseDot} />
                    <Text style={styles.currentMonthBadgeText}>Mês Atual</Text>
                  </View>
                )}
              </View>

              {/* Linha de Indicadores Rápidos */}
              <View style={styles.statsBadgesRow}>
                <View style={styles.statBadge}>
                  <Ionicons name="receipt-outline" size={13} color={colors.textSecondary} />
                  <Text style={styles.statBadgeText}>
                    {filteredExpenses.length} {filteredExpenses.length === 1 ? 'registro' : 'registros'}
                  </Text>
                </View>

                {monthTotal > 0 && (
                  <View style={styles.statBadge}>
                    <Ionicons name="trending-down-outline" size={13} color={colors.textSecondary} />
                    <Text style={styles.statBadgeText}>
                      Média: {formatCurrency(dailyAverage, currency)}/dia
                    </Text>
                  </View>
                )}
              </View>

              {/* Categorias mais relevantes do mês */}
              {categoryBreakdown.length > 0 && (
                <View style={styles.categoryChipsRow}>
                  {categoryBreakdown.slice(0, 3).map((cat) => (
                    <View
                      key={cat.name}
                      style={[
                        styles.categoryMiniChip,
                        { backgroundColor: `${cat.color}15`, borderColor: `${cat.color}35` },
                      ]}
                    >
                      <View style={[styles.categoryMiniDot, { backgroundColor: cat.color }]} />
                      <Text style={[styles.categoryMiniChipText, { color: cat.color }]}>
                        {cat.name}: {formatCurrency(cat.total, currency)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Lista de Gastos do Mês */}
          {filteredExpenses.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="calendar-clear-outline" size={32} color={colors.textSecondary} />
              </View>
              <Text style={styles.emptyTitle}>Sem gastos em {MONTH_NAMES[selectedMonth]}</Text>
              <Text style={styles.emptySubtitle}>
                Nenhum lançamento foi registrado para este mês até o momento.
              </Text>
            </View>
          ) : (
            <FlatList
              data={filteredExpenses}
              keyExtractor={(item) => String(item.id)}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <View style={styles.expenseItemOuter}>
                  <View
                    style={[
                      styles.expenseItemInner,
                      { borderLeftWidth: 3.5, borderLeftColor: item.category_color },
                    ]}
                  >
                    <View
                      style={[
                        styles.iconCircle,
                        { backgroundColor: `${item.category_color}22` },
                      ]}
                    >
                      <Ionicons
                        name={item.category_icon as any}
                        size={20}
                        color={item.category_color}
                      />
                    </View>

                    <View style={styles.infoCol}>
                      <Text style={styles.categoryTitle} numberOfLines={1}>
                        {item.description ? item.description : item.category_name}
                      </Text>
                      {item.description ? (
                        <View style={styles.tagBadgeRow}>
                          <View
                            style={[
                              styles.categoryTagBadge,
                              {
                                backgroundColor: `${item.category_color}18`,
                                borderColor: `${item.category_color}40`,
                              },
                            ]}
                          >
                            <Ionicons
                              name={(item.category_icon || 'pricetag') as any}
                              size={10}
                              color={item.category_color}
                              style={{ marginRight: 4 }}
                            />
                            <Text
                              style={[
                                styles.categoryTagText,
                                { color: item.category_color },
                              ]}
                              numberOfLines={1}
                            >
                              {item.category_name}
                            </Text>
                          </View>
                        </View>
                      ) : null}
                      <Text style={styles.dateText}>{formatExpenseDateTime(item.created_at)}</Text>
                    </View>

                    <View style={styles.actionCol}>
                      <Text style={styles.amountText}>{formatCurrency(item.amount, currency)}</Text>
                      <BouncingPressable
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        scaleTo={0.88}
                        onPress={() => confirmDelete(item)}
                        style={styles.deleteButton}
                      >
                        <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
                      </BouncingPressable>
                    </View>
                  </View>
                </View>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ColorTheme, isDark: boolean) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: colors.backdrop,
    },
    backdrop: {
      flex: 1,
    },
    modalContent: {
      maxHeight: '90%',
      backgroundColor: colors.surface,
      borderTopLeftRadius: 32,
      borderTopRightRadius: 32,
      paddingTop: 12,
      paddingHorizontal: 16,
      paddingBottom: 36,
      borderWidth: 1,
      borderColor: colors.border,
    },
    dragHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.textMuted,
      alignSelf: 'center',
      marginBottom: 12,
      opacity: 0.5,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 14,
    },
    headerLeft: {
      gap: 2,
    },
    modalTitle: {
      fontSize: 20,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    modalSubtitle: {
      fontSize: 12,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceHighlight,
      justifyContent: 'center',
      alignItems: 'center',
    },

    // Navegador de Ano
    yearNavigatorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12,
    },
    yearArrowButton: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.bentoCard,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.bentoBorder,
    },
    yearDisplayBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.bentoCard,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.bentoBorder,
    },
    yearDisplayText: {
      fontSize: 15,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    currentMonthQuickButton: {
      marginLeft: 'auto',
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
    },
    currentMonthQuickButtonText: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },

    // Grid dos 12 Meses
    monthsGridContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginBottom: 14,
    },
    monthPill: {
      width: '15.2%',
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: colors.bentoCard,
      borderWidth: 1,
      borderColor: colors.bentoBorder,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    monthPillSelected: {
      backgroundColor: isDark ? '#2C2C30' : '#E5E5EA',
      borderColor: isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(0, 0, 0, 0.22)',
    },
    monthPillWithData: {
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.12)',
    },
    monthPillText: {
      fontSize: 12,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    monthPillTextSelected: {
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    monthPillTextCurrent: {
      color: '#FF453A',
      fontFamily: typography.bold,
    },
    monthIndicatorDot: {
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: '#10B981',
      marginTop: 2,
    },
    monthIndicatorDotSelected: {
      backgroundColor: colors.textPrimary,
    },

    // Card Resumo do Mês
    summaryCardOuter: {
      borderRadius: 21,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      marginBottom: 14,
    },
    summaryCardInner: {
      backgroundColor: colors.bentoCard,
      borderRadius: 18,
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
      gap: 10,
    },
    summaryTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    summaryMonthName: {
      fontSize: 12,
      fontFamily: typography.bold,
      color: colors.cardTextMuted,
      textTransform: 'uppercase',
      letterSpacing: 1,
      marginBottom: 2,
    },
    summaryAmountText: {
      fontSize: 26,
      fontFamily: typography.bold,
      color: isDark ? colors.primary : colors.textPrimary,
      letterSpacing: -0.5,
    },
    currentMonthBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(16, 185, 129, 0.12)',
      borderWidth: 1,
      borderColor: 'rgba(16, 185, 129, 0.3)',
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    greenPulseDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#10B981',
    },
    currentMonthBadgeText: {
      fontSize: 10,
      fontFamily: typography.bold,
      color: '#10B981',
    },
    statsBadgesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flexWrap: 'wrap',
    },
    statBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.surfaceHighlight,
      paddingVertical: 5,
      paddingHorizontal: 9,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    statBadgeText: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    categoryChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 2,
    },
    categoryMiniChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 6,
      borderWidth: 1,
    },
    categoryMiniDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
    },
    categoryMiniChipText: {
      fontSize: 10,
      fontFamily: typography.bold,
    },

    // Estado Vazio
    emptyContainer: {
      paddingVertical: 36,
      alignItems: 'center',
      gap: 8,
    },
    emptyIconCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: colors.bentoCard,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 4,
      borderWidth: 1,
      borderColor: colors.bentoBorder,
    },
    emptyTitle: {
      fontSize: 16,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    emptySubtitle: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: 24,
      lineHeight: 18,
    },

    // Lista de Gastos
    listContent: {
      paddingBottom: 20,
      gap: 10,
    },
    expenseItemOuter: {
      borderRadius: 19,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
    },
    expenseItemInner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bentoCard,
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
      gap: 12,
    },
    iconCircle: {
      width: 42,
      height: 42,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    infoCol: {
      flex: 1,
      gap: 2,
    },
    categoryTitle: {
      fontSize: 14,
      fontFamily: typography.bold,
      color: colors.cardTextPrimary,
    },
    tagBadgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 4,
    },
    categoryTagBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 6,
      borderWidth: 1,
    },
    categoryTagText: {
      fontSize: 10,
      fontFamily: typography.bold,
    },
    dateText: {
      fontSize: 11,
      fontFamily: typography.regular,
      color: colors.cardTextMuted,
      marginTop: 2,
    },
    actionCol: {
      alignItems: 'flex-end',
      gap: 6,
    },
    amountText: {
      fontSize: 15,
      fontFamily: typography.bold,
      color: colors.cardTextPrimary,
    },
    deleteButton: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.surfaceHighlight,
      justifyContent: 'center',
      alignItems: 'center',
    },
  });
