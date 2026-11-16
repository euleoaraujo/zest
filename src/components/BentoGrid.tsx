import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { ColorTheme } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { formatCurrency } from '../utils/formatters';
import { ExpenseWithCategory } from '../types';
import { useSettingsStore } from '../store/useSettingsStore';
import { BouncingPressable } from './common/BouncingPressable';
import { SantaHat } from './common/SantaHat';

interface BentoGridProps {
  todayTotal: number;
  todayCount: number;
  monthTotal: number;
  allTotal: number;
  allCount: number;
  todayExpenses?: ExpenseWithCategory[];
  allExpenses?: ExpenseWithCategory[];
  onOpenAllExpenses: () => void;
  onOpenQuickExpense: () => void;
  onOpenMonthExpenses?: () => void;
  onOpenDynamicIsland?: () => void;
}

export const BentoGrid: React.FC<BentoGridProps> = ({
  todayTotal,
  monthTotal,
  todayExpenses = [],
  allExpenses = [],
  onOpenAllExpenses,
  onOpenQuickExpense,
  onOpenMonthExpenses,
  onOpenDynamicIsland,
}) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { dailyGoal, currency } = useSettingsStore();
  const hasGoal = dailyGoal > 0;
  const isOverGoal = hasGoal && todayTotal > dailyGoal;
  const remaining = hasGoal ? Math.max(0, dailyGoal - todayTotal) : 0;
  const progressPercent = hasGoal ? Math.min(100, Math.round((todayTotal / dailyGoal) * 100)) : 0;

  // Agrupamento dos gastos de hoje por categoria para colorir a barra de progresso
  const categorySegments = useMemo(() => {
    if (!todayExpenses || todayExpenses.length === 0) return [];

    const grouped: Record<number, { name: string; color: string; total: number }> = {};
    for (const exp of todayExpenses) {
      if (!grouped[exp.category_id]) {
        grouped[exp.category_id] = {
          name: exp.category_name,
          color: exp.category_color,
          total: 0,
        };
      }
      grouped[exp.category_id].total += exp.amount;
    }

    const baseTotal = dailyGoal > 0 ? (todayTotal > dailyGoal ? todayTotal : dailyGoal) : todayTotal;

    return Object.entries(grouped).map(([id, data]) => ({
      id,
      name: data.name,
      color: data.color,
      total: data.total,
      percent: baseTotal > 0 ? (data.total / baseTotal) * 100 : 0,
    }));
  }, [todayExpenses, todayTotal, dailyGoal]);

  // Dados para o widget de data estilo iPhone
  const now = new Date();
  const weekdays = [
    'Domingo',
    'Segunda',
    'Terça',
    'Quarta',
    'Quinta',
    'Sexta',
    'Sábado',
  ];
  const months = [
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

  const weekdayName = weekdays[now.getDay()];
  const dayNumber = now.getDate();
  const currentMonthName = months[now.getMonth()];

  // Prefixo do mês atual (ex: '2026-11') para cálculo resiliente do acumulado mensal
  const currentMonthPrefix = useMemo(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, [now]);

  // Garante que o gasto mensal NUNCA zere ao virar o dia (acumula todo o mês corrente)
  const effectiveMonthTotal = useMemo(() => {
    if (allExpenses && allExpenses.length > 0) {
      const fromAll = allExpenses
        .filter((e) => (e.created_at || '').replace('T', ' ').startsWith(currentMonthPrefix))
        .reduce((sum, e) => sum + e.amount, 0);
      return Math.max(monthTotal, fromAll);
    }
    return monthTotal;
  }, [allExpenses, monthTotal, currentMonthPrefix]);

  // Agrupamento dos gastos para o dashboard em pizza (usa todos os gastos ou hoje como fallback)
  const pieExpenses = allExpenses && allExpenses.length > 0 ? allExpenses : todayExpenses;

  const { pieSegments, pieTotal } = useMemo(() => {
    if (!pieExpenses || pieExpenses.length === 0) {
      return { pieSegments: [], pieTotal: 0 };
    }
    const grouped: Record<number, { name: string; color: string; total: number }> = {};
    let total = 0;
    for (const exp of pieExpenses) {
      if (!grouped[exp.category_id]) {
        grouped[exp.category_id] = {
          name: exp.category_name,
          color: exp.category_color || colors.primary,
          total: 0,
        };
      }
      grouped[exp.category_id].total += exp.amount;
      total += exp.amount;
    }
    const sorted = Object.entries(grouped)
      .map(([id, data]) => ({
        id: Number(id),
        name: data.name,
        color: data.color,
        total: data.total,
        ratio: total > 0 ? data.total / total : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return { pieSegments: sorted, pieTotal: total };
  }, [pieExpenses, colors.primary]);

  const donutRadius = 24;
  const donutStrokeWidth = 7;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const renderedSlices = useMemo(() => {
    if (pieTotal <= 0 || pieSegments.length === 0) return [];
    let offset = 0;
    return pieSegments.map((seg) => {
      const strokeDash = seg.ratio * donutCircumference;
      const slice = {
        id: seg.id,
        color: seg.color,
        strokeDasharray: `${strokeDash} ${donutCircumference - strokeDash}`,
        strokeDashoffset: -offset,
      };
      offset += strokeDash;
      return slice;
    });
  }, [pieSegments, pieTotal, donutCircumference]);

  return (
    <View style={styles.container}>
      {/* 1. CARD MAIOR NA PARTE DE CIMA (CARD CENTRAL) */}
      <View style={styles.topLargeCardOuter}>
        <View style={styles.topLargeCardInner}>
          {/* Cabeçalho do Card com Subtítulo e Ícone de Lista no canto superior direito */}
          <View style={styles.cardTopRow}>
            <Text style={styles.cardSubtitle}>Gastos de hoje</Text>
            <BouncingPressable
              style={styles.listIconButton}
              scaleTo={0.9}
              onPress={onOpenAllExpenses}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="list-outline" size={18} color={colors.textPrimary} />
            </BouncingPressable>
          </View>

          {/* Valor Gasto no Dia */}
          <Text style={styles.totalValue}>{formatCurrency(todayTotal, currency)}</Text>

          {/* Linha Divisória */}
          <View style={styles.cardDivider} />

          {/* Meta de Gastos / Restante */}
          <View style={styles.goalRow}>
            <View style={styles.goalLeft}>
              <Text style={styles.goalLabel}>
                {hasGoal ? 'Restante da meta' : 'Meta de gastos'}
              </Text>
              <Text
                style={[
                  styles.goalStatus,
                  !hasGoal
                    ? styles.goalStatusOk
                    : isOverGoal
                    ? styles.goalStatusOver
                    : styles.goalStatusOk,
                ]}
              >
                {!hasGoal
                  ? 'Nenhuma meta definida'
                  : isOverGoal
                  ? `Excedeu meta de ${formatCurrency(dailyGoal, currency)}`
                  : `Meta: ${formatCurrency(dailyGoal, currency)}`}
              </Text>
            </View>
            <View style={styles.goalRight}>
              <Text
                style={[
                  styles.goalValue,
                  isOverGoal && styles.goalValueOver,
                ]}
              >
                {!hasGoal
                  ? 'Sem meta'
                  : isOverGoal
                  ? `+${formatCurrency(todayTotal - dailyGoal, currency)} acima`
                  : formatCurrency(remaining, currency)}
              </Text>
              <Text style={styles.goalPercentText}>{hasGoal ? `${progressPercent}%` : '-'}</Text>
            </View>
          </View>

          {/* Barra de progresso segmentada com as cores de cada gasto/categoria */}
          <View style={styles.progressTrack}>
            {categorySegments.length === 0 ? (
              <View style={styles.emptyProgressBar} />
            ) : (
              categorySegments.map((segment, index) => (
                <View
                  key={segment.id}
                  style={[
                    styles.progressSegment,
                    {
                      width: `${segment.percent}%`,
                      backgroundColor: segment.color,
                      marginRight: index < categorySegments.length - 1 ? 1.5 : 0,
                    },
                  ]}
                />
              ))
            )}
          </View>

          {/* Legenda com as cores das categorias gastas */}
          {categorySegments.length > 0 && (
            <View style={styles.legendContainer}>
              {categorySegments.map((segment) => (
                <View key={segment.id} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: segment.color }]} />
                  <Text style={styles.legendText}>
                    {segment.name} ({formatCurrency(segment.total, currency)})
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* 2. LINHA DO MEIO: REGISTRAR GASTO E DATA ESTILO IPHONE WIDGET */}
      <View style={styles.bottomRow}>
        {/* Card da Esquerda: Botão "+" maior no lado esquerdo com "Registrar gasto" (mais proporcional) */}
        <BouncingPressable
          style={styles.cardRegisterOuter}
          scaleTo={0.96}
          onPress={onOpenDynamicIsland || onOpenQuickExpense}
        >
          <View style={styles.cardHalfInner}>
            <View style={styles.registerCardTopRow}>
              {/* Botão "+" maior no lado esquerdo */}
              <View style={styles.registerPlusCircleLarge}>
                <Ionicons name="add" size={30} color="#FFFFFF" />
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </View>

            <View style={styles.smallCardContent}>
              <Text style={styles.registerTitle}>Registrar gasto</Text>
              <Text style={styles.registerSubtext}>Toque para adicionar</Text>
            </View>
          </View>
        </BouncingPressable>

        {/* Card da Direita: Data Estilo Widget do iPhone */}
        <View style={styles.cardHalfWidgetOuter}>
          <View style={styles.cardHalfWidgetInner}>
            <View style={styles.widgetHeader}>
              <Text style={styles.widgetWeekday}>{weekdayName}</Text>
            </View>

            <View style={styles.widgetCenter}>
              <View style={styles.dayNumberWrapper}>
                <Text style={styles.widgetDayNumber}>{dayNumber}</Text>
                {/* Gorro de Natal 3D aveludado na diagonal direita do número */}
                <SantaHat width={38} height={36} style={styles.santaHat} />
              </View>
            </View>

            <View style={styles.widgetFooter}>
              <Text style={styles.widgetMonth}>{currentMonthName}</Text>
              <View style={styles.widgetDot} />
              <Text style={styles.widgetTodayText}>Hoje</Text>
            </View>
          </View>
        </View>
      </View>

      {/* 3. LINHA INFERIOR: GASTO DO MÊS E DASHBOARD EM PIZZA */}
      <View style={styles.bottomRow}>
        {/* Card da Esquerda: Gasto Acumulado do Mês (Abre Seletor de Meses) */}
        <BouncingPressable
          style={styles.cardHalfOuter}
          scaleTo={0.96}
          onPress={onOpenMonthExpenses || onOpenAllExpenses}
        >
          <View style={styles.cardHalfInner}>
            <View style={styles.smallCardHeader}>
              <View style={styles.monthBadge}>
                <Ionicons name="wallet-outline" size={14} color={colors.textSecondary} />
                <Text style={styles.monthBadgeText}>{currentMonthName}</Text>
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </View>

            <View style={styles.smallCardContent}>
              <Text style={styles.monthTotalValue}>{formatCurrency(effectiveMonthTotal, currency)}</Text>
              <Text style={styles.monthLabel}>Gasto do Mês</Text>
              <Text style={styles.monthSubtext}>Acumulado mensal</Text>
            </View>
          </View>
        </BouncingPressable>

        {/* Card da Direita: Dashboard em Pizza dos Gastos (Sem o badge 'GASTOS') */}
        <BouncingPressable
          style={styles.cardHalfOuter}
          scaleTo={0.96}
          onPress={onOpenAllExpenses}
        >
          <View style={styles.cardHalfInner}>
            <View style={styles.smallCardHeader}>
              <View style={styles.pieHeaderLeft}>
                <Ionicons name="pie-chart-outline" size={15} color={colors.textSecondary} />
              </View>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </View>

            <View style={styles.pieCardCenter}>
              <View style={styles.pieChartWrapper}>
                <Svg width={64} height={64} viewBox="0 0 64 64" style={styles.pieSvg}>
                  {/* Track base */}
                  <Circle
                    cx={32}
                    cy={32}
                    r={donutRadius}
                    stroke={colors.surfaceHighlight}
                    strokeWidth={donutStrokeWidth}
                    fill="none"
                  />
                  {/* Fatias das categorias */}
                  {renderedSlices.map((slice) => (
                    <Circle
                      key={slice.id}
                      cx={32}
                      cy={32}
                      r={donutRadius}
                      stroke={slice.color}
                      strokeWidth={donutStrokeWidth}
                      strokeDasharray={slice.strokeDasharray}
                      strokeDashoffset={slice.strokeDashoffset}
                      strokeLinecap="butt"
                      fill="none"
                    />
                  ))}
                </Svg>
                <View style={styles.pieCenterIconWrapper}>
                  <Ionicons name="pie-chart" size={15} color={colors.textSecondary} />
                </View>
              </View>
            </View>

            <View style={styles.smallCardContent}>
              <Text style={styles.pieTitle}>
                {pieTotal > 0 ? formatCurrency(pieTotal, currency) : 'Sem gastos'}
              </Text>
              <Text style={styles.pieSubtext}>
                {pieSegments.length > 0
                  ? `${pieSegments.length} ${pieSegments.length === 1 ? 'categoria' : 'categorias'}`
                  : 'Toque para detalhes'}
              </Text>
            </View>
          </View>
        </BouncingPressable>
      </View>
    </View>
  );
};

const createStyles = (colors: ColorTheme, isDark: boolean) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: 14,
      gap: 14,
      marginBottom: 20,
    },
    // Card Maior de Cima com Double Border
    topLargeCardOuter: {
      borderRadius: 27,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      overflow: 'visible',
    },
    topLargeCardInner: {
      backgroundColor: colors.bentoCard,
      borderRadius: 24,
      paddingVertical: 18,
      paddingHorizontal: 18,
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
    },
    cardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    cardSubtitle: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.cardTextMuted,
      letterSpacing: 1.2,
    },
    listIconButton: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.bentoCardHighlight,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.bentoBorder,
    },
    totalValue: {
      fontSize: 38,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      letterSpacing: -0.5,
    },
    cardDivider: {
      height: 1,
      backgroundColor: colors.cardDivider,
      marginVertical: 14,
    },
    goalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 10,
    },
    goalLeft: {
      flex: 1,
      marginRight: 12,
      gap: 2,
    },
    goalLabel: {
      fontSize: 12,
      fontFamily: typography.medium,
      color: colors.cardTextSecondary,
    },
    goalStatus: {
      fontSize: 11,
      fontFamily: typography.medium,
    },
    goalStatusOk: {
      color: colors.cardTextMuted,
    },
    goalStatusOver: {
      color: colors.danger,
    },
    goalRight: {
      alignItems: 'flex-end',
      flexShrink: 0,
      paddingRight: 6,
      gap: 1,
    },
    goalValue: {
      fontSize: 15,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      paddingRight: 2,
      textAlign: 'right',
    },
    goalValueOver: {
      color: colors.danger,
    },
    goalPercentText: {
      fontSize: 10,
      fontFamily: typography.medium,
      color: colors.cardTextMuted,
      paddingRight: 2,
    },
    progressTrack: {
      height: 7,
      backgroundColor: colors.surfaceHighlight,
      borderRadius: 3.5,
      overflow: 'hidden',
      flexDirection: 'row',
    },
    progressSegment: {
      height: '100%',
    },
    emptyProgressBar: {
      width: 0,
      height: '100%',
    },
    legendContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: 12,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendDot: {
      width: 7,
      height: 7,
      borderRadius: 3.5,
    },
    legendText: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },

    // Linha dos Cards Menores de Baixo
    bottomRow: {
      flexDirection: 'row',
      gap: 14,
    },
    cardHalfOuter: {
      flex: 1,
      minHeight: 155,
      borderRadius: 25,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      overflow: 'visible',
    },
    cardHalfInner: {
      flex: 1,
      backgroundColor: colors.bentoCard,
      borderRadius: 22,
      padding: 16,
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
    },
    smallCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    monthBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: colors.bentoCardHighlight,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    monthBadgeText: {
      fontSize: 10,
      fontFamily: typography.bold,
      color: isDark ? colors.primary : colors.textPrimary,
      letterSpacing: 0.8,
    },
    smallCardContent: {
      gap: 2,
      marginTop: 10,
    },
    monthTotalValue: {
      fontSize: 22,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      letterSpacing: -0.5,
    },
    monthLabel: {
      fontSize: 13,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      marginTop: 2,
    },
    monthSubtext: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },

    // Card Registrar Gasto em Destaque (Proporção Maior)
    cardRegisterOuter: {
      flex: 1.15,
      minHeight: 155,
      borderRadius: 25,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      overflow: 'visible',
    },

    // Card Widget de Data estilo iPhone com Double Border (Proporção Levemente Menor)
    cardHalfWidgetOuter: {
      flex: 0.85,
      minHeight: 155,
      borderRadius: 25,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      overflow: 'visible',
    },
    cardHalfWidgetInner: {
      flex: 1,
      backgroundColor: colors.bentoCard,
      borderRadius: 22,
      padding: 16,
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
    },
    widgetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    widgetWeekday: {
      fontSize: 11,
      fontFamily: typography.bold,
      color: '#FF453A',
      letterSpacing: 0.8,
    },
    widgetCenter: {
      marginVertical: 2,
    },
    dayNumberWrapper: {
      position: 'relative',
      alignSelf: 'flex-start',
    },
    santaHat: {
      position: 'absolute',
      top: -15,
      right: -14,
      transform: [{ rotate: '16deg' }],
      zIndex: 10,
    },
    widgetDayNumber: {
      fontSize: 44,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      lineHeight: 48,
      letterSpacing: -1,
    },
    widgetFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      flexWrap: 'nowrap',
    },
    widgetMonth: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    widgetDot: {
      width: 3,
      height: 3,
      borderRadius: 1.5,
      backgroundColor: colors.textMuted,
    },
    widgetTodayText: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textMuted,
    },

    // Card Registrar Gasto (Botão "+" em destaque no lado esquerdo)
    registerCardTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      minHeight: 52,
    },
    registerPlusCircleLarge: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: '#1A66CC',
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#1A66CC',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.45,
      shadowRadius: 6,
      elevation: 6,
    },
    registerTitle: {
      fontSize: 15,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      letterSpacing: -0.2,
    },
    registerSubtext: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },

    // Card Dashboard em Pizza dos Gastos
    pieHeaderLeft: {
      width: 28,
      height: 28,
      borderRadius: 8,
      backgroundColor: colors.bentoCardHighlight,
      justifyContent: 'center',
      alignItems: 'center',
    },
    pieCardCenter: {
      alignItems: 'center',
      justifyContent: 'center',
      marginVertical: 2,
    },
    pieChartWrapper: {
      width: 64,
      height: 64,
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
    },
    pieSvg: {
      transform: [{ rotate: '-90deg' }],
    },
    pieCenterIconWrapper: {
      position: 'absolute',
      width: 64,
      height: 64,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pieTitle: {
      fontSize: 14,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      letterSpacing: -0.3,
    },
    pieSubtext: {
      fontSize: 11,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
  });
