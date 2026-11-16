import React from 'react';
import { View, ViewStyle, StyleProp } from 'react-native';
import Svg, {
  Path,
  Circle,
  Ellipse,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  G,
} from 'react-native-svg';

interface SantaHatProps {
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

export const SantaHat: React.FC<SantaHatProps> = ({
  width = 44,
  height = 42,
  style,
}) => {
  return (
    <View style={style} pointerEvents="none">
      <Svg width={width} height={height} viewBox="0 0 64 64" fill="none">
        <Defs>
          {/* Sombra suave de contato */}
          <RadialGradient id="contactShadow" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0%" stopColor="#000000" stopOpacity={0.28} />
            <Stop offset="100%" stopColor="#000000" stopOpacity={0} />
          </RadialGradient>

          {/* Gradiente 3D Vermelho de Veludo Natalino */}
          <LinearGradient id="redVelvet" x1="0.1" y1="0.1" x2="0.85" y2="0.95">
            <Stop offset="0%" stopColor="#FF4158" />
            <Stop offset="30%" stopColor="#E50926" />
            <Stop offset="75%" stopColor="#B30018" />
            <Stop offset="100%" stopColor="#750010" />
          </LinearGradient>

          {/* Sombra da dobra do tecido caído à direita */}
          <LinearGradient id="foldShadow" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#57000B" stopOpacity={0.65} />
            <Stop offset="100%" stopColor="#3B0007" stopOpacity={0.2} />
          </LinearGradient>

          {/* Pelúcia branca volumosa 3D com sombreamento esférico */}
          <RadialGradient id="furPuffGrad" cx="35%" cy="30%" rx="65%" ry="65%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="70%" stopColor="#F1F5F9" />
            <Stop offset="100%" stopColor="#CBD5E1" />
          </RadialGradient>

          {/* Pompom felpudo volumoso */}
          <RadialGradient id="pompomSphere" cx="35%" cy="30%" rx="65%" ry="65%">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="65%" stopColor="#F8FAFC" />
            <Stop offset="90%" stopColor="#E2E8F0" />
            <Stop offset="100%" stopColor="#94A3B8" />
          </RadialGradient>
        </Defs>

        {/* 1. Sombra de chão/contato sob a aba do gorro */}
        <Ellipse cx="28" cy="50" rx="20" ry="4" fill="url(#contactShadow)" />

        {/* 2. Dobra inferior do rabo do gorro que cai para a direita (fundo do cone) */}
        <Path
          d="M 38 30 C 44 26, 50 30, 52 38 C 50 34, 44 32, 38 34 Z"
          fill="#8A0012"
        />

        {/* 3. Corpo Principal Vermelho do Gorro */}
        <Path
          d="M 12 43 C 14 26, 21 14, 29 8 C 36 3.5, 43 5, 48 11 C 53 17, 54 28, 53 38 C 50 32, 45 28, 41 27 C 42 34, 43 38, 43 43 Z"
          fill="url(#redVelvet)"
        />

        {/* 4. Brilho/Highlights de seda/veludo ao longo da curva superior */}
        <Path
          d="M 16 38 C 17 26, 23 15, 29 11 C 34 8, 39 9, 44 14"
          stroke="rgba(255, 255, 255, 0.45)"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />

        {/* 5. Sombra no vinco interno da dobra do rabo */}
        <Path
          d="M 43 14 C 48 20, 52 28, 51 37 C 48 30, 44 26, 40 24 Z"
          fill="url(#foldShadow)"
        />

        {/* 6. Faixa / Aba de Pelúcia Branca (Gomos Volumosos de Algodão) */}
        <G>
          {/* Base sombreada de fundo da pelúcia */}
          <Path
            d="M 9 44 C 9 39, 45 39, 45 44 C 45 49, 9 49, 9 44 Z"
            fill="#CBD5E1"
            opacity={0.6}
          />

          {/* Gomos fofos sobrepostos dando volume natural */}
          <Circle cx="12" cy="44" r="5.5" fill="url(#furPuffGrad)" />
          <Circle cx="17.5" cy="44.5" r="6.2" fill="url(#furPuffGrad)" />
          <Circle cx="24" cy="44" r="6.8" fill="url(#furPuffGrad)" />
          <Circle cx="31" cy="44.5" r="6.6" fill="url(#furPuffGrad)" />
          <Circle cx="37.5" cy="44" r="6.2" fill="url(#furPuffGrad)" />
          <Circle cx="42.5" cy="43.5" r="5.5" fill="url(#furPuffGrad)" />

          {/* Brilhos extras nos topos dos gomos */}
          <Circle cx="11.5" cy="42.5" r="3.2" fill="#FFFFFF" />
          <Circle cx="17" cy="42.5" r="3.8" fill="#FFFFFF" />
          <Circle cx="23.5" cy="42" r="4.2" fill="#FFFFFF" />
          <Circle cx="30.5" cy="42.5" r="4.2" fill="#FFFFFF" />
          <Circle cx="37" cy="42" r="3.8" fill="#FFFFFF" />
          <Circle cx="42" cy="42" r="3.2" fill="#FFFFFF" />
        </G>

        {/* 7. Pompom na Ponta Caída à Direita */}
        <G>
          {/* Sombra de oclusão onde o pompom toca o rabo do gorro */}
          <Circle cx="52" cy="38" r="8.5" fill="#475569" opacity={0.25} />

          {/* Esfera fofa principal do pompom */}
          <Circle cx="52" cy="38" r="8" fill="url(#pompomSphere)" />

          {/* Textura extra de tufos de algodão */}
          <Circle cx="49" cy="35.5" r="4.5" fill="#FFFFFF" />
          <Circle cx="54.5" cy="35" r="4.2" fill="#FFFFFF" />
          <Circle cx="55.5" cy="40.5" r="4.2" fill="#FFFFFF" />
          <Circle cx="50" cy="41" r="4.5" fill="#FFFFFF" />
          <Circle cx="47.5" cy="38" r="3.5" fill="#F8FAFC" />
          <Circle cx="52" cy="37.5" r="4" fill="#FFFFFF" />
        </G>
      </Svg>
    </View>
  );
};
