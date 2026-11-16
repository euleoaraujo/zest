import React, { useEffect, useRef, useMemo, useState } from 'react';
import {
  StyleSheet,
  Animated,
  Easing,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';

// Caminho vetorial fiel ao floco de neve real (simetria hexagonal com 6 braços, ramificações e ponta chevron)
const REAL_SNOWFLAKE_PATH =
  'M 16.0 16.0 L 16.0 2.5 M 16.0 10.1 L 11.6 7.5 M 16.0 10.1 L 20.4 7.5 M 16.0 6.3 L 12.7 4.4 M 16.0 6.3 L 19.3 4.4 M 14.9 3.6 L 16.0 2.5 L 17.1 3.6 M 16.0 16.0 L 27.7 9.3 M 21.1 13.0 L 21.1 7.9 M 21.1 13.0 L 25.6 15.6 M 24.4 11.1 L 24.4 7.4 M 24.4 11.1 L 27.7 13.0 M 26.1 8.8 L 27.7 9.3 L 27.3 10.8 M 16.0 16.0 L 27.7 22.8 M 21.1 19.0 L 25.6 16.4 M 21.1 19.0 L 21.1 24.1 M 24.4 20.9 L 27.7 19.0 M 24.4 20.9 L 24.4 24.6 M 27.3 21.2 L 27.7 22.8 L 26.1 23.2 M 16.0 16.0 L 16.0 29.5 M 16.0 21.9 L 20.4 24.5 M 16.0 21.9 L 11.6 24.5 M 16.0 25.7 L 19.3 27.6 M 16.0 25.7 L 12.7 27.6 M 17.1 28.4 L 16.0 29.5 L 14.9 28.4 M 16.0 16.0 L 4.3 22.8 M 10.9 19.0 L 10.9 24.1 M 10.9 19.0 L 6.4 16.4 M 7.6 20.9 L 7.6 24.6 M 7.6 20.9 L 4.3 19.0 M 5.9 23.2 L 4.3 22.8 L 4.7 21.2 M 16.0 16.0 L 4.3 9.2 M 10.9 13.0 L 6.4 15.6 M 10.9 13.0 L 10.9 7.9 M 7.6 11.1 L 4.3 13.0 M 7.6 11.1 L 7.6 7.4 M 4.7 10.8 L 4.3 9.2 L 5.9 8.8';

interface SnowflakeConfig {
  id: number;
  xPercent: number; // Posição horizontal aleatória e distribuída
  size: number; // 7.5 a 12 px (tamanhos delicados)
  baseOpacity: number; // 0.42 a 0.85
  duration: number; // 5.000 a 7.500 ms (queda suave e constante até o meio)
  startDelay: number; // Entrada gradual de cada floco para fluxo natural sem formar blocos
  swayDistance: number; // 2.5 a 5.5 px de oscilação lateral
  swayDuration: number; // Período de oscilação do vento
  startRotation: string;
  endRotation: string;
}

interface SnowEffectProps {
  flakeCount?: number;
  /** Duração em milissegundos antes da chuva de neve sumir por completo (padrão: 60.000 ms = 1 minuto) */
  durationMs?: number;
}

export const SnowEffect: React.FC<SnowEffectProps> = ({
  flakeCount = 32,
  durationMs = 60000,
}) => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const [isVisible, setIsVisible] = useState<boolean>(true);

  useEffect(() => {
    // Efeito ativo por exatamente 1 minuto (60 segundos), depois realiza fade-out suave até sumir
    const timer = setTimeout(() => {
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 2000,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setIsVisible(false);
        }
      });
    }, durationMs);

    return () => {
      clearTimeout(timer);
    };
  }, [containerOpacity, durationMs]);

  // Gera os flocos com posições horizontais embaralhadas (evita qualquer padrão de bloco/onda)
  const flakesConfig = useMemo<SnowflakeConfig[]>(() => {
    // 1. Gera slots horizontais uniformes de 5% a 95%
    const positions = Array.from({ length: flakeCount }, (_, i) => {
      return (i / flakeCount) * 90 + 5;
    });

    // 2. Embaralha as posições (Fisher-Yates) para que a ordem de queda seja 100% dispersa e orgânica
    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }

    return Array.from({ length: flakeCount }, (_, i) => {
      const jitter = (Math.random() - 0.5) * 5;
      const xPercent = Math.min(96, Math.max(4, positions[i] + jitter));

      const rotStart = Math.floor(Math.random() * 360);
      const rotEnd = rotStart + (Math.random() > 0.5 ? 90 : -90);

      // Entrada suave com espaçamento entre os flocos (cerca de ~200ms entre cada floco que surge)
      const startDelay = i * 210 + Math.random() * 70;

      return {
        id: i,
        xPercent,
        size: Math.random() * 4.5 + 7.5, // 7.5px a 12px
        baseOpacity: Math.random() * 0.42 + 0.43,
        duration: Math.random() * 2500 + 5200, // 5.2s a 7.7s até o meio da tela
        startDelay,
        swayDistance: Math.random() * 3 + 2.5,
        swayDuration: Math.random() * 1500 + 2600,
        startRotation: `${rotStart}deg`,
        endRotation: `${rotEnd}deg`,
      };
    });
  }, [flakeCount]);

  if (!isVisible) return null;

  return (
    <Animated.View
      style={[styles.container, { opacity: containerOpacity }]}
      pointerEvents="none"
    >
      {flakesConfig.map((flake) => (
        <SingleSnowflake
          key={flake.id}
          flake={flake}
          screenHeight={screenHeight}
          screenWidth={screenWidth}
        />
      ))}
    </Animated.View>
  );
};

interface SingleSnowflakeProps {
  flake: SnowflakeConfig;
  screenHeight: number;
  screenWidth: number;
}

const SingleSnowflake: React.FC<SingleSnowflakeProps> = ({
  flake,
  screenHeight,
  screenWidth,
}) => {
  const animY = useRef(new Animated.Value(0)).current;
  const animSway = useRef(new Animated.Value(0)).current;

  // Limite onde a neve corta e se dissipa suavemente no meio da tela (50% da altura)
  const middleScreenLimit = screenHeight * 0.50;

  useEffect(() => {
    // Queda contínua que repete sempre em loop desde o topo
    const fallLoop = Animated.loop(
      Animated.timing(animY, {
        toValue: 1,
        duration: flake.duration,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    let startTimeout: ReturnType<typeof setTimeout> | undefined;

    if (flake.startDelay > 0) {
      startTimeout = setTimeout(() => {
        fallLoop.start();
      }, flake.startDelay);
    } else {
      fallLoop.start();
    }

    // Balanço horizontal suave do vento
    const swayAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(animSway, {
          toValue: 1,
          duration: flake.swayDuration * 0.5,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(animSway, {
          toValue: -1,
          duration: flake.swayDuration * 0.5,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    swayAnimation.start();

    return () => {
      if (startTimeout) clearTimeout(startTimeout);
      animY.stopAnimation();
      animSway.stopAnimation();
    };
  }, [animY, animSway, flake]);

  // Queda: inicia acima do topo (-24) e desce até o meio da tela
  const translateY = animY.interpolate({
    inputRange: [0, 1],
    outputRange: [-24, middleScreenLimit],
  });

  // Dissipação suave: fade-in ao entrar no topo e corte/dissipação completo para 0 no meio da tela
  const opacity = animY.interpolate({
    inputRange: [0, 0.12, 0.62, 0.88, 1],
    outputRange: [0, flake.baseOpacity, flake.baseOpacity, flake.baseOpacity * 0.25, 0],
    extrapolate: 'clamp',
  });

  // Rotação suave do floco cristalino enquanto cai
  const rotate = animY.interpolate({
    inputRange: [0, 1],
    outputRange: [flake.startRotation, flake.endRotation],
  });

  const translateX = animSway.interpolate({
    inputRange: [-1, 1],
    outputRange: [-flake.swayDistance, flake.swayDistance],
  });

  const leftPosition = (flake.xPercent / 100) * screenWidth - flake.size / 2;

  return (
    <Animated.View
      style={[
        styles.snowflakeWrapper,
        {
          left: leftPosition,
          width: flake.size,
          height: flake.size,
          opacity,
          transform: [{ translateY }, { translateX }, { rotate }],
        },
      ]}
    >
      <Svg width={flake.size} height={flake.size} viewBox="0 0 32 32" fill="none">
        <Path
          d={REAL_SNOWFLAKE_PATH}
          stroke="#FFFFFF"
          strokeWidth={1.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx="16" cy="16" r="1.3" fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    elevation: 9999,
  },
  snowflakeWrapper: {
    position: 'absolute',
    top: 0,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 1.8,
  },
});
