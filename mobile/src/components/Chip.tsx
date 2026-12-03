import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, TouchableOpacity, View, ViewStyle } from 'react-native';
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

type GrupoChipsProps<T extends string | number> = {
  rotulo: string;
  opcoes: { label: string; value: T }[];
  valor: T | null;
  onChange: (valor: T) => void;
  erro?: string;
};

/** Opções de escolha única que quebram em linhas: nenhuma fica fora da tela. */
export function GrupoChips<T extends string | number>({
  rotulo,
  opcoes,
  valor,
  onChange,
  erro,
}: GrupoChipsProps<T>) {
  return (
    <View style={styles.grupo}>
      <Text style={styles.rotuloGrupo}>{rotulo}</Text>
      <View style={styles.linha} accessibilityRole="radiogroup">
        {opcoes.map((opcao) => (
          <Chip
            key={opcao.value}
            rotulo={opcao.label}
            selecionado={valor === opcao.value}
            onPress={() => onChange(opcao.value)}
          />
        ))}
      </View>
      <View accessibilityLiveRegion="polite" collapsable={false}>
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: { marginBottom: 16 },
  rotuloGrupo: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  erro: { color: Cores.erro, fontSize: 12, marginTop: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    maxWidth: '100%',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Cores.borda,
    backgroundColor: Cores.fundo,
  },
  chipSelecionado: { backgroundColor: Cores.primariaClara, borderColor: Cores.primaria },
  texto: { flexShrink: 1, fontSize: 13, fontWeight: '600', color: Cores.textoSecundario },
  textoSelecionado: { color: Cores.primaria },
});
