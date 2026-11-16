import React, { useMemo, useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ColorTheme } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { formatDateHeader } from '../utils/formatters';
import { LogoStatic } from './AnimatedLogo';
import { BouncingPressable } from './common/BouncingPressable';
import { useNotificationStore } from '../store/useNotificationStore';
import { useAuthStore } from '../store/useAuthStore';

interface BentoHeaderProps {
  onOpenQuickExpense?: () => void;
  onOpenSettings?: () => void;
  onOpenNotifications?: () => void;
}

export const BentoHeader: React.FC<BentoHeaderProps> = ({
  onOpenQuickExpense,
  onOpenSettings,
  onOpenNotifications,
}) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const badgeCount = useNotificationStore((state) => state.getBadgeCount());
  const user = useAuthStore((state) => state.user);

  // O balão aparece especificamente apenas quando a obrigação de cadastro salarial está pendente
  const isSalaryPending = !user?.salary || user.salary <= 0;
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isSalaryPending && !isDismissed) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start();
    }
  }, [isSalaryPending, isDismissed]);

  return (
    <View style={styles.container}>
      <View style={styles.titleColumn}>
        <View style={styles.brandRow}>
          <LogoStatic width={42} color={colors.textPrimary} />
          <View style={styles.titleWithTreeRow}>
            <Text style={styles.title}>Zest</Text>
            <Text style={styles.christmasTree}>🎄</Text>
          </View>
        </View>
        <Text style={styles.subtitle}>{formatDateHeader(new Date())}</Text>
      </View>

      <View style={styles.actionsRow}>
        {/* Botão de Notificação com Badge Numérico e Balão Onboarding Salarial */}
        <View style={styles.notificationWrapper}>
          <BouncingPressable
            style={styles.iconButton}
            scaleTo={0.9}
            onPress={onOpenNotifications}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="notifications-outline" size={19} color={colors.textPrimary} />
            {badgeCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badgeCount}</Text>
              </View>
            )}
          </BouncingPressable>

          {/* Balão estático abaixo do botão de notificação, com seta alinhada no centro do botão */}
          {isSalaryPending && !isDismissed && (
            <Animated.View
              style={[
                styles.tooltipContainer,
                {
                  opacity: fadeAnim,
                },
              ]}
            >
              {/* Seta do balão apontando diretamente na reta do botão de notificação */}
              <View style={styles.tooltipArrow} />

              <BouncingPressable
                style={styles.tooltipBubble}
                scaleTo={0.97}
                onPress={onOpenNotifications}
              >
                <View style={styles.tooltipIconBadge}>
                  <Ionicons name="cash-outline" size={14} color={colors.textPrimary} />
                </View>

                <View style={styles.tooltipTextContent}>
                  <Text style={styles.tooltipTitle}>Defina seu salário</Text>
                  <Text style={styles.tooltipSubtitle}>Toque para calcular sua meta diária</Text>
                </View>

                <BouncingPressable
                  style={styles.tooltipCloseButton}
                  scaleTo={0.88}
                  onPress={() => setIsDismissed(true)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={13} color={colors.textMuted} />
                </BouncingPressable>
              </BouncingPressable>
            </Animated.View>
          )}
        </View>

        {/* Botão de Configurações */}
        <BouncingPressable
          style={styles.iconButton}
          scaleTo={0.9}
          onPress={onOpenSettings}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="settings-outline" size={19} color={colors.textPrimary} />
        </BouncingPressable>
      </View>
    </View>
  );
};

const createStyles = (colors: ColorTheme, isDark: boolean) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: 14,
      paddingTop: 10,
      paddingBottom: 16,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      zIndex: 100,
    },
    titleColumn: {
      gap: 3,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    titleWithTreeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    title: {
      fontSize: 34,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      letterSpacing: -0.5,
    },
    christmasTree: {
      fontSize: 28,
      marginTop: -2,
    },
    subtitle: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      zIndex: 100,
    },
    notificationWrapper: {
      position: 'relative',
      alignItems: 'center',
      zIndex: 9999,
    },
    tooltipContainer: {
      position: 'absolute',
      top: 50,
      right: -52,
      zIndex: 99999,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: isDark ? 0.45 : 0.15,
      shadowRadius: 10,
      elevation: 12,
    },
    tooltipArrow: {
      position: 'absolute',
      top: -5,
      right: 68,
      width: 10,
      height: 10,
      backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF',
      borderLeftWidth: 1,
      borderTopWidth: 1,
      borderColor: isDark ? '#3A3A3C' : '#E5E5EA',
      transform: [{ rotate: '45deg' }],
      zIndex: 100000,
    },
    tooltipBubble: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? '#3A3A3C' : '#E5E5EA',
      borderRadius: 14,
      paddingVertical: 8,
      paddingHorizontal: 10,
      gap: 8,
      minWidth: 205,
    },
    tooltipIconBadge: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: isDark ? '#2C2C2E' : '#F2F2F7',
      justifyContent: 'center',
      alignItems: 'center',
    },
    tooltipTextContent: {
      flex: 1,
    },
    tooltipTitle: {
      fontSize: 12,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      lineHeight: 15,
    },
    tooltipSubtitle: {
      fontSize: 10,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      lineHeight: 13,
    },
    tooltipCloseButton: {
      padding: 3,
    },
    iconButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: colors.bentoCard,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.bentoBorder,
      position: 'relative',
    },
    badge: {
      position: 'absolute',
      top: -2,
      right: -2,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: colors.danger,
      borderWidth: 1.5,
      borderColor: isDark ? '#161618' : '#FFFFFF',
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 4,
    },
    badgeText: {
      fontSize: 10,
      fontFamily: typography.bold,
      color: '#FFFFFF',
    },
  });
