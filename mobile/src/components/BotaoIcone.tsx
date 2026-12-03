import React from 'react';
import { StyleProp, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALVO_MINIMO, Cores } from '@/constants/theme';

type BotaoIconeProps = {
  icone: React.ComponentProps<typeof Ionicons>['name'];
  /** Nome lido pelo leitor de tela. Obrigatório: o botão não tem texto. */
  rotulo: string;
  onPress: () => void;
  tamanho?: number;
  cor?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export default function BotaoIcone({
  icone,
  rotulo,
  onPress,
  tamanho = 20,
  cor = Cores.texto,
  disabled,
  style,
}: BotaoIconeProps) {
  return (
    <TouchableOpacity
      style={[styles.botao, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled }}
    >
      <Ionicons
        name={icone}
        size={tamanho}
        color={cor}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  botao: {
    width: ALVO_MINIMO,
    height: ALVO_MINIMO,
    borderRadius: ALVO_MINIMO / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
