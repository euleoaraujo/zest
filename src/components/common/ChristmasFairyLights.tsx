import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  LayoutChangeEvent,
} from 'react-native';
import Svg, { Rect, Circle, Path } from 'react-native-svg';

const BULB_PALETTE = [
  {
    color: '#EF4444',
    glow: 'rgba(239, 68, 68, 0.75)',
    unlitColor: '#450A0A',
    name: 'red',
  },
  {
    color: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.75)',
    unlitColor: '#451A03',
    name: 'gold',
  },
  {
    color: '#10B981',
    glow: 'rgba(16, 185, 129, 0.75)',
    unlitColor: '#022C22',
    name: 'green',
  },
  {
    color: '#3B82F6',
    glow: 'rgba(59, 130, 246, 0.75)',
    unlitColor: '#172554',
    name: 'blue',
  },
  {
    color: '#EC4899',
    glow: 'rgba(236, 72, 153, 0.75)',
    unlitColor: '#500724',
    name: 'pink',
  },
];

interface BulbItem {
  id: number;
  x: number;
  y: number;
  angle: number;
  color: string;
  glow: string;
  unlitColor: string;
  channel: 'A' | 'B';
}

interface PerimeterPoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

// Retorna ponto (x, y) e vetor normal apontando para FORA do card ao longo do perímetro com cantos arredondados
function getPerimeterPoint(
  s: number,
  w: number,
  h: number,
  r: number
): PerimeterPoint {
  const straightTop = Math.max(1, w - 2 * r);
  const straightRight = Math.max(1, h - 2 * r);
  const straightBottom = straightTop;
  const straightLeft = straightRight;
  const cornerLen = 0.5 * Math.PI * r;
  const total =
    2 * straightTop + 2 * straightRight + 4 * cornerLen;

  let dist = s % total;
  if (dist < 0) dist += total;

  // 1. Borda Superior: (r, 0) até (w - r, 0)
  if (dist < straightTop) {
    return { x: r + dist, y: 0, nx: 0, ny: -1 };
  }
  dist -= straightTop;

  // 2. Canto Superior Direito: centro (w - r, r)
  if (dist < cornerLen) {
    const theta = -Math.PI / 2 + (dist / cornerLen) * (Math.PI / 2);
    return {
      x: w - r + r * Math.cos(theta),
      y: r + r * Math.sin(theta),
      nx: Math.cos(theta),
      ny: Math.sin(theta),
    };
  }
  dist -= cornerLen;

  // 3. Borda Direita: (w, r) até (w, h - r)
  if (dist < straightRight) {
    return { x: w, y: r + dist, nx: 1, ny: 0 };
  }
  dist -= straightRight;

  // 4. Canto Inferior Direito: centro (w - r, h - r)
  if (dist < cornerLen) {
    const theta = (dist / cornerLen) * (Math.PI / 2);
    return {
      x: w - r + r * Math.cos(theta),
      y: h - r + r * Math.sin(theta),
      nx: Math.cos(theta),
      ny: Math.sin(theta),
    };
  }
  dist -= cornerLen;

  // 5. Borda Inferior: (w - r, h) até (r, h)
  if (dist < straightBottom) {
    return { x: w - r - dist, y: h, nx: 0, ny: 1 };
  }
  dist -= straightBottom;

  // 6. Canto Inferior Esquerdo: centro (r, h - r)
  if (dist < cornerLen) {
    const theta = Math.PI / 2 + (dist / cornerLen) * (Math.PI / 2);
    return {
      x: r + r * Math.cos(theta),
      y: h - r + r * Math.sin(theta),
      nx: Math.cos(theta),
      ny: Math.sin(theta),
    };
  }
  dist -= cornerLen;

  // 7. Borda Esquerda: (0, h - r) até (0, r)
  if (dist < straightLeft) {
    return { x: 0, y: h - r - dist, nx: -1, ny: 0 };
  }
  dist -= straightLeft;

  // 8. Canto Superior Esquerdo: centro (r, r)
  const theta = Math.PI + (dist / cornerLen) * (Math.PI / 2);
  return {
    x: r + r * Math.cos(theta),
    y: r + r * Math.sin(theta),
    nx: Math.cos(theta),
    ny: Math.sin(theta),
  };
}

export const ChristmasFairyLights: React.FC = () => {
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 360,
    height: 210,
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 50 && height > 50) {
      setSize({ width, height });
    }
  };

  // Canais de animação: APENAS A LUZ PISCA (o soquete e o fio permanecem 100% sólidos e visíveis)
  const animLightA = useRef(new Animated.Value(1)).current;
  const animLightB = useRef(new Animated.Value(0.12)).current;

  useEffect(() => {
    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(animLightA, {
          toValue: 0.1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(animLightA, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );

    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(animLightB, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(animLightB, {
          toValue: 0.1,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );

    loopA.start();
    loopB.start();

    return () => {
      animLightA.stopAnimation();
      animLightB.stopAnimation();
    };
  }, [animLightA, animLightB]);

  // Calcula fios em zigue-zague entrelaçados e posições das lâmpadas ao longo da borda
  const { strandPathA, strandPathB, crossNodes, bulbs } = useMemo(() => {
    const { width: w, height: h } = size;
    const r = 27; // Raio das bordas do card central
    const total = 2 * (w - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r;

    // Número inteiro de ciclos de zigue-zague para fechar perfeitamente em loop
    const targetSpacing = 30;
    const N = Math.max(12, Math.round(total / targetSpacing));
    const omega = (2 * Math.PI * N) / total;
    const amp = 4.8; // Amplitude do zigue-zague cruzando dentro e fora da borda

    let d1 = '';
    let d2 = '';
    const sampleSteps = N * 6;

    for (let i = 0; i <= sampleSteps; i++) {
      const s = (i / sampleSteps) * total;
      const pt = getPerimeterPoint(s, w, h, r);
      const wave = Math.sin(omega * s);

      // Fio 1: ondula com fase positiva
      const x1 = (pt.x + pt.nx * (amp * wave)).toFixed(1);
      const y1 = (pt.y + pt.ny * (amp * wave)).toFixed(1);

      // Fio 2: ondula em contra-fase cruzando o Fio 1 (efeito entrelaçado)
      const x2 = (pt.x - pt.nx * (amp * wave)).toFixed(1);
      const y2 = (pt.y - pt.ny * (amp * wave)).toFixed(1);

      d1 += (i === 0 ? 'M ' : 'L ') + x1 + ' ' + y1 + ' ';
      d2 += (i === 0 ? 'M ' : 'L ') + x2 + ' ' + y2 + ' ';
    }
    d1 += 'Z';
    d2 += 'Z';

    // Nós de cruzamento onde os fios se tocam (pequenas braçadeiras de fixação)
    const nodes: Array<{ x: number; y: number }> = [];
    for (let k = 0; k < N; k++) {
      const sNode = (k / N) * total;
      const ptNode = getPerimeterPoint(sNode, w, h, r);
      nodes.push({ x: ptNode.x, y: ptNode.y });
    }

    // Lâmpadas posicionadas nos picos externos de zigue-zague
    const bulbList: BulbItem[] = [];
    for (let k = 0; k < N; k++) {
      // Pico externo ocorre na crista da onda
      const sBulb = ((k + 0.25) / N) * total;
      const pt = getPerimeterPoint(sBulb, w, h, r);

      const bx = pt.x + pt.nx * amp;
      const by = pt.y + pt.ny * amp;

      // Ângulo normal para apontar a lâmpada exatamente para fora do card
      const baseAngle =
        Math.atan2(pt.ny, pt.nx) * (180 / Math.PI) + 90;
      const tilt = k % 2 === 0 ? 8 : -8; // Leve inclinação orgânica alternada

      const palette = BULB_PALETTE[k % BULB_PALETTE.length];

      bulbList.push({
        id: k,
        x: bx,
        y: by,
        angle: baseAngle + tilt,
        color: palette.color,
        glow: palette.glow,
        unlitColor: palette.unlitColor,
        channel: k % 2 === 0 ? 'A' : 'B',
      });
    }

    return {
      strandPathA: d1,
      strandPathB: d2,
      crossNodes: nodes,
      bulbs: bulbList,
    };
  }, [size]);

  const { width: w, height: h } = size;

  return (
    <View style={styles.container} onLayout={onLayout} pointerEvents="none">
      {/* 1. CAMADA ESTÁTICA DOS FIOS ENTRELAÇADOS EM ZIGUE-ZAGUE (Nunca pisca, sempre 100% visível) */}
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {/* Cordão principal verde pinho profundo */}
        <Path
          d={strandPathA}
          stroke="#072317"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Cordão entrelaçado verde musgo natalino em contra-fase */}
        <Path
          d={strandPathB}
          stroke="#103F2A"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Nós/braçadeiras de fixação do cabo */}
        {crossNodes.map((node, idx) => (
          <Circle
            key={`node-${idx}`}
            cx={node.x}
            cy={node.y}
            r={1.5}
            fill="#03140C"
          />
        ))}
      </Svg>

      {/* 2. CAMADA ESTÁTICA DOS SOQUETES E CORPO DAS LÂMPADAS (Fixo em opacidade 1, nunca some ao piscar) */}
      {bulbs.map((bulb) => (
        <View
          key={`static-bulb-${bulb.id}`}
          style={[
            styles.bulbItem,
            {
              left: bulb.x - 9,
              top: bulb.y - 11,
              transform: [{ rotate: `${bulb.angle}deg` }],
            },
          ]}
        >
          <Svg width={18} height={22} viewBox="0 0 18 22" fill="none">
            {/* Soquete verde-escuro preso firmemente ao fio */}
            <Rect
              x="6.5"
              y="9.5"
              width="5"
              height="3"
              rx="0.8"
              fill="#064E3B"
              stroke="#022C22"
              strokeWidth="0.6"
            />
            {/* Anel metálico do soquete */}
            <Rect x="6" y="11" width="6" height="1.2" rx="0.4" fill="#0B3827" />
            {/* Corpo de vidro da lâmpada (visível mesmo desligada, com tom profundo) */}
            <Path
              d="M 5.2 9.5 C 4.5 6.5, 6.2 2.5, 9 1.5 C 11.8 2.5, 13.5 6.5, 12.8 9.5 Z"
              fill={bulb.unlitColor}
              opacity={0.8}
            />
          </Svg>
        </View>
      ))}

      {/* 3. CAMADA DA LUZ QUE PISCA - CANAL A (Apenas a iluminação/brilho varia de intensidade) */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: animLightA }]}>
        {bulbs
          .filter((b) => b.channel === 'A')
          .map((bulb) => (
            <View
              key={`light-a-${bulb.id}`}
              style={[
                styles.bulbItem,
                {
                  left: bulb.x - 9,
                  top: bulb.y - 11,
                  transform: [{ rotate: `${bulb.angle}deg` }],
                },
              ]}
            >
              <Svg width={18} height={22} viewBox="0 0 18 22" fill="none">
                {/* Halo luminoso difuso */}
                <Circle cx="9" cy="5.5" r="7.5" fill={bulb.glow} opacity={0.75} />
                {/* Vidro aceso brilhante da lâmpada */}
                <Path
                  d="M 5.2 9.5 C 4.5 6.5, 6.2 2.5, 9 1.5 C 11.8 2.5, 13.5 6.5, 12.8 9.5 Z"
                  fill={bulb.color}
                />
                {/* Ponto incandescente do filamento */}
                <Circle cx="9" cy="5.5" r="1.3" fill="#FFFFFF" opacity={0.92} />
                {/* Reflexo vítreo na lateral */}
                <Path
                  d="M 6.8 4.2 C 6.5 5.5, 6.6 7.2, 7.2 8.2"
                  stroke="#FFFFFF"
                  strokeWidth={0.75}
                  strokeLinecap="round"
                  opacity={0.65}
                />
              </Svg>
            </View>
          ))}
      </Animated.View>

      {/* 4. CAMADA DA LUZ QUE PISCA - CANAL B (Contra-fase, apenas a iluminação/brilho varia de intensidade) */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: animLightB }]}>
        {bulbs
          .filter((b) => b.channel === 'B')
          .map((bulb) => (
            <View
              key={`light-b-${bulb.id}`}
              style={[
                styles.bulbItem,
                {
                  left: bulb.x - 9,
                  top: bulb.y - 11,
                  transform: [{ rotate: `${bulb.angle}deg` }],
                },
              ]}
            >
              <Svg width={18} height={22} viewBox="0 0 18 22" fill="none">
                {/* Halo luminoso difuso */}
                <Circle cx="9" cy="5.5" r="7.5" fill={bulb.glow} opacity={0.75} />
                {/* Vidro aceso brilhante da lâmpada */}
                <Path
                  d="M 5.2 9.5 C 4.5 6.5, 6.2 2.5, 9 1.5 C 11.8 2.5, 13.5 6.5, 12.8 9.5 Z"
                  fill={bulb.color}
                />
                {/* Ponto incandescente do filamento */}
                <Circle cx="9" cy="5.5" r="1.3" fill="#FFFFFF" opacity={0.92} />
                {/* Reflexo vítreo na lateral */}
                <Path
                  d="M 6.8 4.2 C 6.5 5.5, 6.6 7.2, 7.2 8.2"
                  stroke="#FFFFFF"
                  strokeWidth={0.75}
                  strokeLinecap="round"
                  opacity={0.65}
                />
              </Svg>
            </View>
          ))}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 20,
    overflow: 'visible',
  },
  bulbItem: {
    position: 'absolute',
    width: 18,
    height: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
