import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Animated,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Category } from '../types';
import { ColorTheme } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { formatCurrency } from '../utils/formatters';
import { useSettingsStore } from '../store/useSettingsStore';
import { BouncingPressable } from './common/BouncingPressable';

interface QuickExpenseModalProps {
  visible: boolean;
  categories: Category[];
  initialCategory: Category | null;
  onClose: () => void;
  onSubmit: (amount: number, categoryId: number, description?: string) => Promise<void>;
}

export const QuickExpenseModal: React.FC<QuickExpenseModalProps> = ({
  visible,
  categories,
  initialCategory,
  onClose,
  onSubmit,
}) => {
  const { colors, isDark } = useTheme();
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
    () => createStyles(colors, isDark, isKeyboardOpen),
    [colors, isDark, isKeyboardOpen]
  );
  const { currency, getCurrencySymbol } = useSettingsStore();
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(initialCategory);
  const [centsValue, setCentsValue] = useState<number>(0);
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isFocused, setIsFocused] = useState<boolean>(false);

  const amountInputRef = useRef<any>(null);
  const descriptionInputRef = useRef<any>(null);
  const categoryScrollRef = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      const outrosCat = categories.find((c) => c.name.toLowerCase() === 'outros');
      const targetCat = initialCategory || outrosCat || categories[0] || null;
      setSelectedCategory(targetCat);
      setCentsValue(0);
      setDescription('');
      setIsSubmitting(false);

      // Foca automaticamente no campo de valor com o teclado numérico nativo do iPhone
      const timer = setTimeout(() => {
        amountInputRef.current?.focus();
      }, 250);

      // Se a categoria padrão for "Outros", rola a listinha horizontal para o final para mostrar "Outros" selecionado
      if (!initialCategory && targetCat?.name.toLowerCase() === 'outros') {
        const scrollTimer = setTimeout(() => {
          categoryScrollRef.current?.scrollToEnd({ animated: true });
        }, 300);
        return () => {
          clearTimeout(timer);
          clearTimeout(scrollTimer);
        };
      }

      return () => clearTimeout(timer);
    }
  }, [visible, initialCategory, categories]);

  const currentAmount = centsValue / 100;

  const handleAmountChange = (text: string) => {
    const digitsOnly = text.replace(/\D/g, '');
    if (digitsOnly.length > 8) return;
    const parsed = parseInt(digitsOnly, 10);
    setCentsValue(isNaN(parsed) ? 0 : parsed);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
  };

  const handleQuickAdd = (valueInReais: number) => {
    setCentsValue((prev) => prev + valueInReais * 100);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
  };

  const handleSave = async () => {
    if (!selectedCategory || currentAmount <= 0 || isSubmitting) return;

    try {
      setIsSubmitting(true);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}

      // Trunca e abrevia a descrição com "..." se for longa (> 24 caracteres)
      const rawDesc = description.trim();
      const finalDesc = rawDesc.length > 24
        ? `${rawDesc.substring(0, 21).trim()}...`
        : rawDesc;

      // Se abriu pelo botão "+" (sem atalho explícito), garante tag "Outros"
      let targetCategoryId = selectedCategory.id;
      if (!initialCategory && (!selectedCategory || selectedCategory.name.toLowerCase() === 'outros')) {
        const outrosCat = categories.find((c) => c.name.toLowerCase() === 'outros');
        if (outrosCat) {
          targetCategoryId = outrosCat.id;
        }
      }

      await onSubmit(currentAmount, targetCategoryId, finalDesc || undefined);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const quickPresets = [2, 5, 10, 20, 50];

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

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
          style={styles.keyboardContainer}
        >
          <View style={styles.modalContent}>
            <View style={styles.dragHandle} />

          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <Text style={styles.modalTitle}>Novo Registro</Text>
              <Text style={styles.modalSubtitle}>Entrada rápida</Text>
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

          {/* Seleção Horizontal de Categorias */}
          <View style={styles.categoryScrollWrapper}>
            <ScrollView
              ref={categoryScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryScroll}
            >
              {categories.map((cat) => {
                const isSelected = selectedCategory?.id === cat.id;
                return (
                  <BouncingPressable
                    key={cat.id}
                    scaleTo={0.93}
                    onPress={() => setSelectedCategory(cat)}
                    style={[
                      styles.categoryChip,
                      isSelected && {
                        backgroundColor: `${cat.color}25`,
                        borderColor: cat.color,
                      },
                    ]}
                  >
                    <Ionicons
                      name={cat.icon as any}
                      size={16}
                      color={isSelected ? cat.color : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.categoryChipText,
                        isSelected && { color: cat.color, fontFamily: typography.bold },
                      ]}
                    >
                      {cat.name}
                    </Text>
                  </BouncingPressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Card de Valor com TextInput e Teclado Numérico Nativo do iPhone */}
          <View style={styles.displayCardOuter}>
            <TouchableOpacity
              style={[styles.displayCardInner, isFocused && styles.displayCardFocused]}
              activeOpacity={0.9}
              onPress={() => amountInputRef.current?.focus()}
            >
              <Text style={styles.amountLabel}>Valor</Text>

              <View style={styles.amountInputRow}>
                <TextInput
                  ref={amountInputRef}
                  style={styles.amountInput}
                  keyboardType="decimal-pad"
                  value={centsValue === 0 ? '' : formatCurrency(currentAmount, currency)}
                  placeholder={`${getCurrencySymbol()} 0,00`}
                  placeholderTextColor={colors.textMuted}
                  onChangeText={handleAmountChange}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  maxLength={14}
                />

                {centsValue > 0 && (
                  <BouncingPressable
                    style={styles.clearAmountButton}
                    scaleTo={0.88}
                    onPress={() => setCentsValue(0)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={22} color={colors.textMuted} />
                  </BouncingPressable>
                )}
              </View>
            </TouchableOpacity>
          </View>

          {/* Atalhos de Valores Rápidos (+2, +5, +10, etc.) */}
          <View style={styles.presetsRow}>
            {quickPresets.map((preset) => (
              <BouncingPressable
                key={preset}
                style={styles.presetButton}
                scaleTo={0.93}
                onPress={() => handleQuickAdd(preset)}
              >
                <Text style={styles.presetText}>+{preset}</Text>
              </BouncingPressable>
            ))}
          </View>

          {/* Campo de Descrição com Teclado Normal Alfanumérico e Corretor Ativo */}
          <View style={styles.descriptionRowOuter}>
            <TouchableOpacity
              style={styles.descriptionRowInner}
              activeOpacity={0.9}
              onPress={() => descriptionInputRef.current?.focus()}
            >
              <Ionicons name="create-outline" size={18} color={colors.textMuted} />
              <TextInput
                ref={descriptionInputRef}
                style={styles.descriptionInput}
                placeholder="Descrição opcional (ex.: Farmácia, Café)"
                placeholderTextColor={colors.textMuted}
                value={description}
                onChangeText={setDescription}
                maxLength={40}
                keyboardType="default"
                returnKeyType="done"
                autoCorrect={true}
                spellCheck={true}
                autoCapitalize="sentences"
              />
            </TouchableOpacity>
          </View>

          {/* Botão de Concluir Registro */}
          <BouncingPressable
            style={[
              styles.submitButtonOuter,
              currentAmount <= 0 && styles.submitButtonDisabled,
            ]}
            scaleTo={0.96}
            onPress={handleSave}
            disabled={currentAmount <= 0 || isSubmitting}
          >
            <View style={styles.submitButtonInner}>
              <Ionicons name="checkmark-circle" size={20} color={colors.buttonText} />
              <Text style={styles.submitButtonText}>
                {currentAmount > 0
                  ? `Registrar ${formatCurrency(currentAmount, currency)}`
                  : 'Informe o valor'}
              </Text>
            </View>
          </BouncingPressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ColorTheme, isDark: boolean, isKeyboardOpen: boolean = false) =>
  StyleSheet.create({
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
      backgroundColor: colors.surface,
      borderTopLeftRadius: 32,
      borderTopRightRadius: 32,
      paddingTop: 12,
      paddingHorizontal: 16,
      paddingBottom: isKeyboardOpen ? 12 : (Platform.OS === 'ios' ? 24 : 20),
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
      marginBottom: 12,
    },
    headerLeft: {
      gap: 2,
    },
    modalTitle: {
      fontSize: 18,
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
    categoryScrollWrapper: {
      marginHorizontal: -20,
      marginBottom: 12,
    },
    categoryScroll: {
      paddingHorizontal: 20,
      gap: 8,
    },
    categoryChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 20,
      backgroundColor: colors.surfaceHighlight,
      borderWidth: 1,
      borderColor: colors.border,
    },
    categoryChipText: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    displayCardOuter: {
      borderRadius: 19,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      marginBottom: 10,
    },
    displayCardInner: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.03)',
      borderRadius: 16,
      paddingVertical: 12,
      paddingHorizontal: 16,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
    },
    displayCardFocused: {
      borderColor: isDark ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.4)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.3 : 0.08,
      shadowRadius: 6,
    },
    amountLabel: {
      fontSize: 11,
      fontFamily: typography.bold,
      color: colors.textMuted,
      letterSpacing: 1,
      marginBottom: 2,
    },
    amountInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%',
      position: 'relative',
    },
    amountInput: {
      fontSize: 34,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      letterSpacing: -0.5,
      textAlign: 'center',
      paddingVertical: 4,
      paddingHorizontal: 12,
    },
    clearAmountButton: {
      position: 'absolute',
      right: 4,
    },
    presetsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 10,
      gap: 6,
    },
    presetButton: {
      flex: 1,
      backgroundColor: colors.surfaceHighlight,
      paddingVertical: 8,
      borderRadius: 12,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    presetText: {
      fontSize: 13,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
    descriptionRowOuter: {
      borderRadius: 19,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
      marginBottom: 12,
    },
    descriptionRowInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.03)',
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.doubleBorderInner,
    },
    descriptionInput: {
      flex: 1,
      fontSize: 14,
      fontFamily: typography.medium,
      color: colors.textPrimary,
      padding: 0,
    },
    submitButtonOuter: {
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.doubleBorderOuter,
      backgroundColor: colors.doubleBorderGap,
      padding: 3,
    },
    submitButtonInner: {
      backgroundColor: '#1A66CC',
      borderWidth: 1,
      borderColor: '#267BE0',
      height: 48,
      borderRadius: 17,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 8,
      shadowColor: '#1A66CC',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 4,
    },
    submitButtonDisabled: {
      opacity: 0.5,
    },
    submitButtonText: {
      fontSize: 16,
      fontFamily: typography.bold,
      color: '#FFFFFF',
    },
  });
