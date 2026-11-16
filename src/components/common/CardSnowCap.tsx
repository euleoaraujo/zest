import React, { useEffect, useState, useRef, useCallback } from 'react';
import { StyleSheet, LayoutChangeEvent, Animated, Easing } from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { snowEventManager } from '../../services/snowEventManager';

interface CardSnowCapProps {
  /** Nível vertical do card: 1 (topo) ou 2 (inferior) */
  cardLevel: 1 | 2;
  /** Posição horizontal no grid: 'full' (Card 1), 'left' (Card 2), 'right' (Card 3) */
  cardPosition?: 'full' | 'left' | 'right';
  /** Altura máxima da camadinha de neve (px) - bem discreta e reduzida */
  maxHeight?: number;
}

interface SnowDeposit {
  id: number;
  x: number;
  width: number;
  height: number;
  hits: number;
}

interface LandingSparkle {
  id: number;
  x: number;
  y: number;
}

export const CardSnowCap: React.FC<CardSnowCapProps> = ({
  cardLevel,
  cardPosition = 'full',
  maxHeight = 1.4,
}) => {
  const [cardWidth, setCardWidth] = useState<number>(
    cardPosition === 'full' ? 340 : 160
  );

  // Lista de pequenas porções de neve que se formaram exatamente onde os flocos caíram
  const depositsRef = useRef<SnowDeposit[]>([]);
  const [, setRenderTrigger] = useState<number>(0);
  const [activeSparkles, setActiveSparkles] = useState<LandingSparkle[]>([]);

  // Fade-out suave quando o efeito expira após 1 minuto
  const capOpacity = useRef(new Animated.Value(1)).current;
  const [isVisible, setIsVisible] = useState<boolean>(true);

  useEffect(() => {
    const unsubscribeStop = snowEventManager.subscribeStop(() => {
      Animated.timing(capOpacity, {
        toValue: 0,
        duration: 2500,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setIsVisible(false);
        }
      });
    });
    return unsubscribeStop;
  }, [capOpacity]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width } = e.nativeEvent.layout;
    if (width > 50 && Math.abs(width - cardWidth) > 1) {
      setCardWidth(width);
    }
  };

  // Margem de segurança mais generosa para a barra de neve ficar menor e proporcional aos cards
  const safeMargin = cardPosition === 'full' ? 56 : 40;

  const handleSnowflakeLand = useCallback(
    (xPercent: number, level: 1 | 2) => {
      if (level !== cardLevel) return;

      let localRatio = -1;

      if (cardPosition === 'full') {
        // Card 1: faixa central mais contida
        if (xPercent >= 16.0 && xPercent <= 84.0) {
          localRatio = (xPercent - 16.0) / 68.0;
        }
      } else if (cardPosition === 'left') {
        // Card 2: faixa central da metade esquerda
        if (xPercent >= 12.0 && xPercent <= 40.0) {
          localRatio = (xPercent - 12.0) / 28.0;
        }
      } else if (cardPosition === 'right') {
        // Card 3: faixa central da metade direita
        if (xPercent >= 60.0 && xPercent <= 88.0) {
          localRatio = (xPercent - 60.0) / 28.0;
        }
      }

      // Se o floco caiu fora da largura útil deste card, ignora
      if (localRatio < 0 || localRatio > 1) return;

      // Mapeia a posição X estritamente dentro da superfície do card com margens reduzidas
      const safeWidth = cardWidth - safeMargin * 2;
      if (safeWidth <= 10) return;

      const hitX = safeMargin + localRatio * safeWidth;

      const deposits = depositsRef.current;
      // Procura se já existe um montinho perto deste ponto de impacto (raio de 7px)
      const existing = deposits.find((d) => Math.abs(d.x - hitX) < 7.0);

      if (existing) {
        // Se já existe neve naquele ponto e ainda não atingiu o limite:
        if (existing.hits < 4) {
          existing.hits += 1;
          existing.height = Math.min(maxHeight, existing.height + 0.2);
          existing.width = Math.min(6.0, existing.width + 0.6);
        }
      } else {
        // Primeiro floco que pousa: cria um micro-depósito bem discreto e reduzido
        deposits.push({
          id: Date.now() + Math.random(),
          x: Math.round(hitX * 10) / 10,
          width: 3.2,
          height: 0.45,
          hits: 1,
        });
      }

      // Adiciona um micro-cristal de pouso momentâneo
      const sparkleId = Date.now() + Math.random();
      setActiveSparkles((prev) => [
        ...prev.slice(-2),
        { id: sparkleId, x: hitX, y: 1.4 },
      ]);

      setTimeout(() => {
        setActiveSparkles((prev) => prev.filter((sp) => sp.id !== sparkleId));
      }, 350);

      setRenderTrigger((v) => v + 1);
    },
    [cardLevel, cardPosition, cardWidth, maxHeight, safeMargin]
  );

  useEffect(() => {
    // Inscreve este card para escutar os impactos reais dos flocos que caem
    const unsubscribe = snowEventManager.subscribe(handleSnowflakeLand);
    return unsubscribe;
  }, [handleSnowflakeLand]);

  if (!isVisible) return null;

  const deposits = depositsRef.current;
  const baseY = 3.0; // Linha de assentamento na borda superior do card

  return (
    <Animated.View
      style={[styles.container, { opacity: capOpacity }]}
      onLayout={onLayout}
      pointerEvents="none"
    >
      <Svg
        width={cardWidth}
        height={4.6}
        viewBox={`0 0 ${cardWidth} 4.6`}
        fill="none"
      >
        {/* Renderiza apenas os montinhos onde os flocos realmente pousaram */}
        {deposits.map((dep) => {
          const xLeft = (dep.x - dep.width / 2).toFixed(1);
          const xRight = (dep.x + dep.width / 2).toFixed(1);
          const xMid = dep.x.toFixed(1);
          const peakY = (baseY - dep.height).toFixed(2);

          const pathD = `M ${xLeft} ${baseY} Q ${xMid} ${peakY} ${xRight} ${baseY} Z`;

          return (
            <React.Fragment key={`dep-${dep.id}`}>
              {/* Sombra sutilíssima na base para relevo e profundidade 3D */}
              <Path
                d={pathD}
                fill="rgba(180, 205, 230, 0.35)"
                transform="translate(0, 0.25)"
              />
              {/* Montinho de neve branca acumulada */}
              <Path
                d={pathD}
                fill="#FFFFFF"
                opacity={0.88}
              />
              {/* Cristais de gelo iluminados no cume do montinho */}
              <Circle
                cx={dep.x}
                cy={baseY - dep.height * 0.75}
                r={0.5}
                fill="#FFFFFF"
                opacity={0.92}
              />
            </React.Fragment>
          );
        })}

        {/* Micro-partículas momentâneas no ponto exato onde o floco acabou de bater */}
        {activeSparkles.map((sp) => (
          <Circle
            key={`sp-${sp.id}`}
            cx={sp.x}
            cy={sp.y}
            r={0.8}
            fill="#FFFFFF"
            opacity={0.85}
          />
        ))}
      </Svg>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: -1.8,
    left: 0,
    right: 0,
    height: 4.6,
    zIndex: 25,
    overflow: 'visible',
  },
});
