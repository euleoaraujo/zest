import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Animated,
  Modal,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Category } from '../types';
import { formatCurrency } from '../utils/formatters';
import { typography } from '../theme/typography';
import { useSettingsStore } from '../store/useSettingsStore';
import { BouncingPressable } from './common/BouncingPressable';

interface DynamicIslandHUDProps {
  visible: boolean;
  categories: Category[];
  initialCategory?: Category | null;
  onClose: () => void;
  onSubmit: (amount: number, categoryId: number, description?: string) => Promise<void>;
}

export const DynamicIslandHUD: React.FC<DynamicIslandHUDProps> = ({
  visible,
  categories,
  initialCategory,
  onClose,
  onSubmit,
}) => {
  const insets = useSafeAreaInsets();
  const { currency } = useSettingsStore();

  const [step, setStep] = useState<'amount' | 'details'>('amount');
  const [centsValue, setCentsValue] = useState<number>(0);
  const [description, setDescription] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const amountInputRef = useRef<any>(null);
  const descInputRef = useRef<any>(null);

  // Animações spring no estilo Ilha Dinâmica da Apple
  const expandAnim = useRef(new Animated.Value(0)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setStep('amount');
      setCentsValue(0);
      setDescription('');
      const defaultCategory =
        initialCategory ||
        categories.find((c) => c.name.toLowerCase() === 'outros') ||
        categories[0] ||
        null;
      setSelectedCategory(defaultCategory);
      setIsSubmitting(false);

      Animated.parallel([
        Animated.spring(expandAnim, {
          toValue: 1,
          tension: 110,
          friction: 9,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start(() => {
        amountInputRef.current?.focus();
      });
    } else {
      Animated.parallel([
        Animated.timing(expandAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, initialCategory, categories]);

  const currentAmount = useMemo(() => centsValue / 100, [centsValue]);

  const handleAmountChange = (text: string) => {
    const numericOnly = text.replace(/\D/g, '');
    const cents = parseInt(numericOnly, 10);
    setCentsValue(isNaN(cents) ? 0 : cents);
  };

  const handleQuickAdd = (value: number) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    setCentsValue((prev) => prev + value * 100);
  };

  const handleNextStep = () => {
    if (currentAmount <= 0) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {}
    setStep('details');
    setTimeout(() => {
      descInputRef.current?.focus();
    }, 100);
  };

  const handleFinish = async () => {
    if (currentAmount <= 0 || !selectedCategory || isSubmitting) return;

    try {
      setIsSubmitting(true);
      await onSubmit(currentAmount, selectedCategory.id, description.trim() || undefined);
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch {}
      handleClose();
    } catch {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    Animated.parallel([
      Animated.timing(expandAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

  if (!visible) return null;

  const translateY = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 0],
  });

  const scale = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.75, 1],
  });

  const presets = [5, 10, 20, 50];

  return (
    <Modal visible={visible} transparent={true} animationType="none" onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Backdrop escurecido */}
        <Animated.View style={[styles.backdrop, { opacity: backdropAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        </Animated.View>

        {/* Cápsula Expansiva no topo (Dynamic Island HUD) */}
        <Animated.View
          style={[
            styles.hudContainer,
            {
              marginTop: Math.max(insets.top + 6, 44),
              transform: [{ translateY }, { scale }],
              opacity: expandAnim,
            },
          ]}
        >
          {/* Alça sensorial da Ilha Dinâmica */}
          <View style={styles.islandPillHandle} />

          {/* Cabeçalho compacto com logotipo e ação de fechar */}
          <View style={styles.headerRow}>
            <View style={styles.headerBrand}>
              <View style={styles.islandIndicatorDot} />
              <Text style={styles.headerTitle}>
                {step === 'amount' ? 'Novo Gasto' : 'Detalhes do Gasto'}
              </Text>
            </View>

            <BouncingPressable
              style={styles.closeIconButton}
              scaleTo={0.9}
              onPress={handleClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={18} color="#8E8E93" />
            </BouncingPressable>
          </View>

          {/* -------------------------------------------------------- */}
          {/* ETAPA 1: DIGITAR O VALOR DO GASTO (Com Teclado Numérico) */}
          {/* -------------------------------------------------------- */}
          {step === 'amount' && (
            <View style={styles.stepContent}>
              <View style={styles.amountDisplayWrapper}>
                <Text style={styles.amountDisplay}>
                  {formatCurrency(currentAmount, currency)}
                </Text>
                {currentAmount > 0 && (
                  <BouncingPressable
                    style={styles.clearAmountBtn}
                    scaleTo={0.9}
                    onPress={() => setCentsValue(0)}
                  >
                    <Ionicons name="close-circle" size={18} color="#636366" />
                  </BouncingPressable>
                )}
              </View>

              {/* Input invisível capturando o teclado numérico automaticamente */}
              <TextInput
                ref={amountInputRef}
                style={styles.hiddenInput}
                value={centsValue > 0 ? String(centsValue) : ''}
                onChangeText={handleAmountChange}
                keyboardType="number-pad"
                returnKeyType="done"
                onSubmitEditing={handleNextStep}
                autoFocus={true}
              />

              {/* Atalhos rápidos de valores */}
              <View style={styles.presetsRow}>
                {presets.map((preset) => (
                  <BouncingPressable
                    key={preset}
                    style={styles.presetChip}
                    scaleTo={0.94}
                    onPress={() => handleQuickAdd(preset)}
                  >
                    <Text style={styles.presetChipText}>+{formatCurrency(preset, currency)}</Text>
                  </BouncingPressable>
                ))}
              </View>

              {/* Botão de Avançar em Azul #1A66CC */}
              <BouncingPressable
                style={[
                  styles.primaryActionButton,
                  currentAmount <= 0 && styles.actionButtonDisabled,
                ]}
                scaleTo={0.96}
                onPress={handleNextStep}
                disabled={currentAmount <= 0}
              >
                <Text style={styles.primaryActionButtonText}>Avançar</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </BouncingPressable>
            </View>
          )}

          {/* -------------------------------------------------------- */}
          {/* ETAPA 2: DIGITAR A DESCRIÇÃO E ESCOLHER A CATEGORIA     */}
          {/* -------------------------------------------------------- */}
          {step === 'details' && (
            <View style={styles.stepContent}>
              {/* Badge com o valor escolhido no topo */}
              <Pressable style={styles.selectedAmountBadge} onPress={() => setStep('amount')}>
                <Text style={styles.selectedAmountText}>
                  {formatCurrency(currentAmount, currency)}
                </Text>
                <Ionicons name="pencil" size={12} color="#1A66CC" />
              </Pressable>

              {/* Campo de descrição com foco automático */}
              <View style={styles.descInputWrapper}>
                <Ionicons name="document-text-outline" size={18} color="#8E8E93" />
                <TextInput
                  ref={descInputRef}
                  style={styles.descTextInput}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Descrição (ex: Almoço, Café...)"
                  placeholderTextColor="#636366"
                  returnKeyType="done"
                  onSubmitEditing={handleFinish}
                  autoFocus={true}
                  maxLength={30}
                />
              </View>

              {/* Seletor horizontal de categorias */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.categoriesRow}
              >
                {categories.map((cat) => {
                  const isSelected = selectedCategory?.id === cat.id;
                  return (
                    <BouncingPressable
                      key={cat.id}
                      style={[
                        styles.categoryChip,
                        isSelected && { borderColor: cat.color, backgroundColor: 'rgba(255,255,255,0.1)' },
                      ]}
                      scaleTo={0.94}
                      onPress={() => {
                        try {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        } catch {}
                        setSelectedCategory(cat);
                      }}
                    >
                      <View style={[styles.categoryDot, { backgroundColor: cat.color }]} />
                      <Text
                        style={[
                          styles.categoryChipText,
                          isSelected && { color: '#FFFFFF', fontFamily: typography.bold },
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </BouncingPressable>
                  );
                })}
              </ScrollView>

              {/* Botão Final de Registrar em Azul #1A66CC */}
              <BouncingPressable
                style={[
                  styles.primaryActionButton,
                  isSubmitting && styles.actionButtonDisabled,
                ]}
                scaleTo={0.96}
                onPress={handleFinish}
                disabled={isSubmitting}
              >
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                <Text style={styles.primaryActionButtonText}>
                  {isSubmitting ? 'Registrando...' : 'Registrar Gasto'}
                </Text>
              </BouncingPressable>
            </View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    alignItems: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  hudContainer: {
    width: '92%',
    maxWidth: 400,
    backgroundColor: '#000000',
    borderRadius: 34,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.65,
    shadowRadius: 24,
    elevation: 20,
    alignItems: 'center',
  },
  islandPillHandle: {
    width: 38,
    height: 4.5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    marginBottom: 8,
  },
  headerRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  islandIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1A66CC',
  },
  headerTitle: {
    fontSize: 13,
    fontFamily: typography.bold,
    color: '#8E8E93',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  closeIconButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1C1C1E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepContent: {
    width: '100%',
    alignItems: 'center',
  },
  amountDisplayWrapper: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
    width: '100%',
  },
  amountDisplay: {
    fontSize: 38,
    fontFamily: typography.bold,
    color: '#FFFFFF',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  clearAmountBtn: {
    position: 'absolute',
    right: 4,
    padding: 4,
  },
  hiddenInput: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  presetsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 16,
    width: '100%',
  },
  presetChip: {
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#2C2C2E',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  presetChipText: {
    fontSize: 12,
    fontFamily: typography.medium,
    color: '#8E8E93',
  },
  primaryActionButton: {
    width: '100%',
    height: 50,
    backgroundColor: '#1A66CC',
    borderRadius: 25,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#1A66CC',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
  },
  actionButtonDisabled: {
    opacity: 0.4,
  },
  primaryActionButtonText: {
    fontSize: 16,
    fontFamily: typography.bold,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  selectedAmountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(26, 102, 204, 0.4)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 12,
  },
  selectedAmountText: {
    fontSize: 17,
    fontFamily: typography.bold,
    color: '#1A66CC',
  },
  descInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    height: 48,
    backgroundColor: '#1C1C1E',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2C2C2E',
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  descTextInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: typography.medium,
    color: '#FFFFFF',
    padding: 0,
  },
  categoriesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 16,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: '#2C2C2E',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  categoryDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  categoryChipText: {
    fontSize: 12,
    fontFamily: typography.medium,
    color: '#8E8E93',
  },
});
