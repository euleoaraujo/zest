import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Animated,
  BackHandler,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ColorTheme } from '../theme/colors';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { useAuthStore } from '../store/useAuthStore';
import { LogoStatic } from './AnimatedLogo';
import { BouncingPressable } from './common/BouncingPressable';
import { maskCapitalize } from '../utils/masks';

export type AuthView = 'welcome' | 'login' | 'signup' | 'forgot' | 'new_password';

export interface AuthScreenProps {
  initialView?: AuthView;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ initialView = 'welcome' }) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const { login, signup, resetPassword } = useAuthStore();

  const [currentView, setCurrentView] = useState<AuthView>(initialView);
  const [loading, setLoading] = useState<boolean>(false);
  const [loginNotFound, setLoginNotFound] = useState<boolean>(false);

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Animação de transição suave entre telas
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const switchView = useCallback(
    (targetView: AuthView) => {
      if (targetView === currentView) return;

      fadeAnim.stopAnimation();
      slideAnim.stopAnimation();

      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: -10,
          duration: 120,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (!finished) return;
        setLoginNotFound(false);
        setCurrentView(targetView);
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
        slideAnim.setValue(14);
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 180,
            useNativeDriver: true,
          }),
          Animated.spring(slideAnim, {
            toValue: 0,
            bounciness: 5,
            speed: 24,
            useNativeDriver: true,
          }),
        ]).start();
      });
    },
    [currentView, fadeAnim, slideAnim]
  );

  const handleBack = useCallback(() => {
    if (currentView === 'new_password') {
      switchView('forgot');
    } else if (currentView === 'signup' || currentView === 'forgot') {
      switchView('login');
    } else if (currentView === 'login') {
      switchView('welcome');
    }
  }, [currentView, switchView]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (currentView === 'welcome') {
        return false;
      }
      handleBack();
      return true;
    });
    return () => subscription.remove();
  }, [currentView, handleBack]);

  // Campos de Formulário
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [resetEmail, setResetEmail] = useState<string>('');

  // Visibilidade de Senhas
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  // Ação de Login
  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Atenção', 'Informe o seu e-mail e sua senha.');
      return;
    }

    try {
      setLoading(true);
      setLoginNotFound(false);
      const res = await login(email, password);
      if (!res.success) {
        if (res.notFound) {
          setLoginNotFound(true);
        } else {
          Alert.alert('Falha ao Entrar', res.message || 'Credenciais inválidas.');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  // Ação de Cadastro
  const handleSignup = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Atenção', 'Preencha todos os campos.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Senhas Diferentes', 'A confirmação de senha não coincide com a senha digitada.');
      return;
    }

    try {
      setLoading(true);
      const res = await signup(name, email, password);
      if (!res.success) {
        Alert.alert('Falha no Cadastro', res.message || 'Não foi possível criar a conta.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Ação de Esqueci a Senha (Avança direto para criar nova senha, pulando verificação de email)
  const handleForgotPassword = () => {
    if (!resetEmail.trim()) {
      Alert.alert('Atenção', 'Digite o e-mail cadastrado para redefinir.');
      return;
    }
    setPassword('');
    setConfirmPassword('');
    switchView('new_password');
  };

  // Ação de Salvar Nova Senha
  const handleSaveNewPassword = async () => {
    if (!password.trim() || !confirmPassword.trim()) {
      Alert.alert('Atenção', 'Digite e confirme a nova senha.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Senhas Diferentes', 'A confirmação de senha não coincide com a nova senha.');
      return;
    }

    try {
      setLoading(true);
      const res = await resetPassword(resetEmail, password);
      if (res.success) {
        Alert.alert('Sucesso', 'Sua senha foi redefinida com sucesso! Faça login com a nova senha.', [
          {
            text: 'Ir para o Login',
            onPress: () => {
              setEmail(resetEmail);
              setPassword('');
              switchView('login');
            },
          },
        ]);
      } else {
        Alert.alert('Erro', res.message || 'Não foi possível redefinir a senha.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
      style={styles.container}
    >
      {/* Top Header Fixo com Logo Centralizada e Botão Voltar */}
      <View style={styles.topHeader}>
        {currentView !== 'welcome' && (
          <BouncingPressable
            style={styles.backButton}
            scaleTo={0.92}
            onPress={handleBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
            <Text style={styles.backText}>Voltar</Text>
          </BouncingPressable>
        )}

        <View style={styles.brandRow}>
          <LogoStatic width={42} color={colors.textPrimary} />
          <Text style={styles.brandText}>Zest</Text>
        </View>
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 20, 36) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={currentView !== 'welcome'}
      >
        {/* ------------------------------------------------------------- */}
        {/* TELA INICIAL: BOAS-VINDAS (Vamos Começar + 3 Cards + Continuar) */}
        {/* ------------------------------------------------------------- */}
        {currentView === 'welcome' && (
          <Animated.View
            style={[
              styles.viewContainer,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            {/* Hero Section */}
            <View style={styles.heroSection}>
              <View style={styles.welcomeTitleSection}>
                <Text style={styles.welcomeTitle}>Vamos</Text>
                <Text style={styles.welcomeTitle}>Começar</Text>
                <Text style={styles.welcomeSubtitleText}>
                  Gerencie suas despesas diárias e alcance suas metas financeiras com total simplicidade.
                </Text>
              </View>

              {/* Cards Bento de Apresentação */}
              <View style={styles.featuresContainer}>
                <View style={styles.featureCard}>
                  <View
                    style={[
                      styles.featureIconBox,
                      {
                        backgroundColor: isDark
                          ? 'rgba(52, 211, 153, 0.15)'
                          : 'rgba(16, 185, 129, 0.1)',
                      },
                    ]}
                  >
                    <Ionicons name="flash-outline" size={20} color="#10B981" />
                  </View>
                  <View style={styles.featureTextBox}>
                    <Text style={styles.featureTitle}>Lançamento Imediato</Text>
                    <Text style={styles.featureDescription}>
                      Registre gastos em segundos com atalhos inteligentes.
                    </Text>
                  </View>
                </View>

                <View style={styles.featureCard}>
                  <View
                    style={[
                      styles.featureIconBox,
                      {
                        backgroundColor: isDark
                          ? 'rgba(96, 165, 250, 0.15)'
                          : 'rgba(59, 130, 246, 0.1)',
                      },
                    ]}
                  >
                    <Ionicons name="pie-chart-outline" size={20} color="#3B82F6" />
                  </View>
                  <View style={styles.featureTextBox}>
                    <Text style={styles.featureTitle}>Metas Diárias</Text>
                    <Text style={styles.featureDescription}>
                      Acompanhe seu saldo em tempo real estilo Bento Grid.
                    </Text>
                  </View>
                </View>

                <View style={styles.featureCard}>
                  <View
                    style={[
                      styles.featureIconBox,
                      {
                        backgroundColor: isDark
                          ? 'rgba(251, 191, 36, 0.15)'
                          : 'rgba(245, 158, 11, 0.1)',
                      },
                    ]}
                  >
                    <Ionicons name="shield-checkmark-outline" size={20} color="#F59E0B" />
                  </View>
                  <View style={styles.featureTextBox}>
                    <Text style={styles.featureTitle}>Dados Protegidos</Text>
                    <Text style={styles.featureDescription}>
                      Sincronização segura direto com seu banco de dados.
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Seção de Ação Principal (Botão Continuar) */}
            <View style={styles.actionSection}>
              <BouncingPressable
                style={styles.continueButton}
                scaleTo={0.96}
                onPress={() => switchView('login')}
              >
                <Text style={styles.continueButtonText}>Continuar</Text>
              </BouncingPressable>

              <Text style={styles.termsText}>
                Ao continuar, você concorda com os Termos de Uso e Política de Privacidade do Zest.
              </Text>
            </View>
          </Animated.View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TELA 1: LOGIN (Olá, Bem-vindo de volta) */}
        {/* ------------------------------------------------------------- */}
        {currentView === 'login' && (
          <Animated.View
            style={[
              styles.viewContainer,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View style={styles.titleSection}>
              <Text style={styles.largeTitle}>Olá,</Text>
              <Text style={styles.largeTitle}>Bem-vindo</Text>
              <Text style={styles.largeTitle}>de volta</Text>
            </View>

            <View style={styles.formSection}>
              {/* Input Email */}
              <View style={styles.inputWrapper}>
                <Ionicons name="mail-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="E-mail"
                  placeholderTextColor={colors.textMuted}
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (loginNotFound) setLoginNotFound(false);
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              {/* Input Password */}
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Senha"
                  placeholderTextColor={colors.textMuted}
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (loginNotFound) setLoginNotFound(false);
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {/* Link Esqueci a Senha */}
              <BouncingPressable
                style={styles.forgotLinkContainer}
                scaleTo={0.96}
                onPress={() => {
                  setResetEmail(email);
                  switchView('forgot');
                }}
              >
                <Text style={styles.forgotLinkText}>Esqueceu a senha?</Text>
              </BouncingPressable>

              {/* Alerta Visual de Conta Não Encontrada com Botão para Cadastrar */}
              {loginNotFound && (
                <View style={styles.notFoundCard}>
                  <View style={styles.notFoundHeader}>
                    <View style={styles.notFoundIconCircle}>
                      <Ionicons name="alert-circle" size={20} color="#F87171" />
                    </View>
                    <View style={styles.notFoundTextCol}>
                      <Text style={styles.notFoundTitle}>Conta não encontrada</Text>
                      <Text style={styles.notFoundMessage}>
                        Nenhum cadastro encontrado para "{email.trim()}".
                      </Text>
                    </View>
                  </View>

                  <BouncingPressable
                    style={styles.notFoundButton}
                    scaleTo={0.96}
                    onPress={() => {
                      setLoginNotFound(false);
                      setPassword('');
                      setConfirmPassword('');
                      switchView('signup');
                    }}
                  >
                    <Ionicons name="person-add-outline" size={16} color={isDark ? '#FFFFFF' : '#B91C1C'} />
                    <Text style={styles.notFoundButtonText}>Cadastre-se com este e-mail</Text>
                  </BouncingPressable>
                </View>
              )}

              {/* Botão Principal Entrar */}
              <BouncingPressable
                style={styles.primaryButton}
                scaleTo={0.96}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={colors.buttonText} />
                ) : (
                  <Text style={styles.primaryButtonText}>Entrar</Text>
                )}
              </BouncingPressable>
            </View>

            {/* Link Rodapé para Cadastro */}
            <View style={styles.footerRow}>
              <Text style={styles.footerPrompt}>Não tem uma conta? </Text>
              <BouncingPressable onPress={() => switchView('signup')} scaleTo={0.93}>
                <Text style={styles.footerAction}>Cadastre-se</Text>
              </BouncingPressable>
            </View>
          </Animated.View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TELA 2: CADASTRO PADRÃO */}
        {/* ------------------------------------------------------------- */}
        {currentView === 'signup' && (
          <Animated.View
            style={[
              styles.viewContainer,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View style={styles.titleSection}>
              <Text style={styles.largeTitle}>Criar</Text>
              <Text style={styles.largeTitle}>Conta</Text>
              <Text style={styles.subtitleText}>
                Preencha seus dados para começar no Zest
              </Text>
            </View>

            <View style={styles.formSection}>
              {/* Input Nome */}
              <View style={styles.inputWrapper}>
                <Ionicons name="person-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Nome completo"
                  placeholderTextColor={colors.textMuted}
                  value={name}
                  onChangeText={(text) => setName(maskCapitalize(text))}
                  autoCapitalize="words"
                  autoCorrect={true}
                  spellCheck={true}
                />
              </View>

              {/* Input Email */}
              <View style={styles.inputWrapper}>
                <Ionicons name="mail-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="E-mail"
                  placeholderTextColor={colors.textMuted}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              {/* Input Password */}
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Senha"
                  placeholderTextColor={colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {/* Input Confirm Password */}
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Confirmar senha"
                  placeholderTextColor={colors.textMuted}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {/* Botão Principal Cadastrar */}
              <BouncingPressable
                style={styles.primaryButton}
                scaleTo={0.96}
                onPress={handleSignup}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={colors.buttonText} />
                ) : (
                  <Text style={styles.primaryButtonText}>Cadastrar</Text>
                )}
              </BouncingPressable>
            </View>

            {/* Link Rodapé para Login */}
            <View style={styles.footerRow}>
              <Text style={styles.footerPrompt}>Já possui uma conta? </Text>
              <BouncingPressable onPress={() => switchView('login')} scaleTo={0.93}>
                <Text style={styles.footerAction}>Entrar</Text>
              </BouncingPressable>
            </View>
          </Animated.View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TELA 3: ESQUECI A SENHA (Digite seu e-mail) */}
        {/* ------------------------------------------------------------- */}
        {currentView === 'forgot' && (
          <Animated.View
            style={[
              styles.viewContainer,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View style={styles.titleSection}>
              <Text style={styles.largeTitle}>Esqueceu a</Text>
              <Text style={styles.largeTitle}>Senha?</Text>
              <Text style={styles.subtitleText}>Digite seu endereço de e-mail</Text>
            </View>

            <View style={styles.formSection}>
              {/* Input Email */}
              <View style={styles.inputWrapper}>
                <Ionicons name="mail-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="E-mail"
                  placeholderTextColor={colors.textMuted}
                  value={resetEmail}
                  onChangeText={setResetEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
              </View>

              {/* Botão Enviar */}
              <BouncingPressable
                style={[styles.primaryButton, { marginTop: 14 }]}
                scaleTo={0.96}
                onPress={handleForgotPassword}
              >
                <Text style={styles.primaryButtonText}>Enviar</Text>
              </BouncingPressable>
            </View>
          </Animated.View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TELA 4: CRIAR NOVA SENHA */}
        {/* ------------------------------------------------------------- */}
        {currentView === 'new_password' && (
          <Animated.View
            style={[
              styles.viewContainer,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View style={styles.titleSection}>
              <Text style={styles.largeTitle}>Criar</Text>
              <Text style={styles.largeTitle}>Nova senha</Text>
              <Text style={styles.subtitleText}>
                Sua nova senha deve ser diferente da senha usada anteriormente
              </Text>
            </View>

            <View style={styles.formSection}>
              {/* Input Nova Senha */}
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Nova senha"
                  placeholderTextColor={colors.textMuted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {/* Input Confirmar Nova Senha */}
              <View style={styles.inputWrapper}>
                <Ionicons name="lock-closed-outline" size={19} color={colors.textSecondary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Confirmar nova senha"
                  placeholderTextColor={colors.textMuted}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons
                    name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={colors.textMuted}
                  />
                </TouchableOpacity>
              </View>

              {/* Botão Salvar */}
              <BouncingPressable
                style={[styles.primaryButton, { marginTop: 14 }]}
                scaleTo={0.96}
                onPress={handleSaveNewPassword}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={colors.buttonText} />
                ) : (
                  <Text style={styles.primaryButtonText}>Salvar</Text>
                )}
              </BouncingPressable>
            </View>
          </Animated.View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const createStyles = (colors: ColorTheme, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    topHeader: {
      position: 'relative',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 52,
      paddingHorizontal: 24,
      paddingTop: 12,
      paddingBottom: 12,
      backgroundColor: colors.background,
      zIndex: 10,
    },
    backButton: {
      position: 'absolute',
      left: 24,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      zIndex: 10,
    },
    backText: {
      fontSize: 16,
      fontFamily: typography.medium,
      color: colors.textPrimary,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    brandText: {
      fontSize: 28,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      letterSpacing: -0.5,
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      paddingHorizontal: 24,
      paddingTop: 14,
      justifyContent: 'space-between',
    },
    viewContainer: {
      flex: 1,
      justifyContent: 'space-between',
    },
    // Estilos da Tela Inicial (Welcome)
    heroSection: {
      flex: 1,
      justifyContent: 'center',
      marginVertical: 12,
    },
    welcomeTitleSection: {
      marginBottom: 24,
    },
    welcomeTitle: {
      fontSize: 48,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      lineHeight: 53,
      letterSpacing: -1.2,
    },
    welcomeSubtitleText: {
      fontSize: 15,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      marginTop: 12,
      lineHeight: 22,
    },
    featuresContainer: {
      gap: 12,
      marginTop: 6,
    },
    featureCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bentoCard,
      borderRadius: 18,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.bentoBorder,
      gap: 14,
    },
    featureIconBox: {
      width: 42,
      height: 42,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    featureTextBox: {
      flex: 1,
    },
    featureTitle: {
      fontSize: 15,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    featureDescription: {
      fontSize: 13,
      fontFamily: typography.regular,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    actionSection: {
      marginTop: 24,
      gap: 16,
    },
    continueButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#1A66CC',
      borderWidth: 1,
      borderColor: '#267BE0',
      height: 56,
      borderRadius: 28,
      shadowColor: '#1A66CC',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 4,
    },
    continueButtonText: {
      fontSize: 16,
      fontFamily: typography.bold,
      color: '#FFFFFF',
      letterSpacing: -0.2,
    },
    termsText: {
      fontSize: 12,
      fontFamily: typography.regular,
      color: colors.textMuted,
      textAlign: 'center',
      lineHeight: 18,
      paddingHorizontal: 16,
    },
    // Estilos das Telas de Login / Cadastro / Recuperação
    titleSection: {
      marginTop: 10,
      marginBottom: 28,
      gap: 2,
    },
    largeTitle: {
      fontSize: 34,
      fontFamily: typography.bold,
      color: colors.textPrimary,
      lineHeight: 40,
      letterSpacing: -0.6,
    },
    subtitleText: {
      fontSize: 14,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      marginTop: 10,
      lineHeight: 20,
    },
    formSection: {
      gap: 14,
      marginBottom: 28,
    },
    inputWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.03)',
      borderRadius: 16,
      paddingHorizontal: 16,
      height: 54,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.12)',
    },
    inputIcon: {
      marginRight: 12,
    },
    input: {
      flex: 1,
      fontSize: 15,
      fontFamily: typography.medium,
      color: colors.textPrimary,
      padding: 0,
    },
    forgotLinkContainer: {
      alignSelf: 'flex-end',
      marginTop: -4,
      marginBottom: 6,
    },
    forgotLinkText: {
      fontSize: 13,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    notFoundCard: {
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.35)',
      marginTop: 4,
      marginBottom: 8,
      gap: 12,
    },
    notFoundHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    notFoundIconCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: 'rgba(239, 68, 68, 0.25)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    notFoundTextCol: {
      flex: 1,
    },
    notFoundTitle: {
      fontSize: 14,
      fontFamily: typography.bold,
      color: isDark ? '#FCA5A5' : '#DC2626',
    },
    notFoundMessage: {
      fontSize: 12,
      fontFamily: typography.medium,
      color: colors.textSecondary,
      marginTop: 2,
      lineHeight: 16,
    },
    notFoundButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: 'rgba(239, 68, 68, 0.2)',
      borderWidth: 1,
      borderColor: 'rgba(239, 68, 68, 0.45)',
      height: 42,
      borderRadius: 12,
    },
    notFoundButtonText: {
      fontSize: 13,
      fontFamily: typography.bold,
      color: isDark ? '#FFFFFF' : '#B91C1C',
    },
    primaryButton: {
      backgroundColor: '#1A66CC',
      borderWidth: 1,
      borderColor: '#267BE0',
      height: 52,
      borderRadius: 26,
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 6,
      shadowColor: '#1A66CC',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.35,
      shadowRadius: 6,
      elevation: 4,
    },
    primaryButtonText: {
      fontSize: 16,
      fontFamily: typography.bold,
      color: '#FFFFFF',
      letterSpacing: -0.2,
    },
    footerRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      marginTop: 16,
    },
    footerPrompt: {
      fontSize: 14,
      fontFamily: typography.medium,
      color: colors.textSecondary,
    },
    footerAction: {
      fontSize: 14,
      fontFamily: typography.bold,
      color: colors.textPrimary,
    },
  });
