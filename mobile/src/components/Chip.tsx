import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, TouchableOpacity, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALVO_MINIMO, Cores } from '@/constants/theme';

type ChipProps = {
  rotulo: string;
  selecionado: boolean;
  onPress: () => void;
  /** radio: escolha única; checkbox: múltipla; aba: troca de visão. */
  tipo?: 'radio' | 'checkbox' | 'aba';
  rotuloAcessivel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  estiloTexto?: StyleProp<TextStyle>;
};

export default function Chip({
  rotulo,
  selecionado,
  onPress,
  tipo = 'radio',
  rotuloAcessivel,
  disabled,
  style,
  estiloTexto,
}: ChipProps) {
  return (
    <TouchableOpacity
      style={[styles.chip, selecionado && styles.chipSelecionado, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={tipo === 'aba' ? 'tab' : tipo}
      accessibilityLabel={rotuloAcessivel ?? rotulo}
      accessibilityState={
        tipo === 'aba'
          ? { selected: selecionado, disabled }
          : { checked: selecionado, disabled }
      }
    >
      {/* O ícone evita que a seleção dependa só de cor. */}
      {selecionado && (
        <Ionicons
          name="checkmark"
          size={14}
          color={Cores.primaria}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        />
      )}
      <Text style={[styles.texto, selecionado && styles.textoSelecionado, estiloTexto]}>{rotulo}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Cores.borda,
    backgroundColor: Cores.fundo,
  },
  chipSelecionado: { backgroundColor: Cores.primariaClara, borderColor: Cores.primaria },
  texto: { fontSize: 13, fontWeight: '600', color: Cores.textoSecundario },
  textoSelecionado: { color: Cores.primaria },
});
