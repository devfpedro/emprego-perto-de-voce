import React from 'react';
import { StyleProp, StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALVO_MINIMO, Cores } from '@/constants/theme';

type AvisoProps = {
  mensagem?: string | null;
  tipo?: 'erro' | 'sucesso' | 'info';
  onAcao?: () => void;
  rotuloAcao?: string;
  style?: StyleProp<ViewStyle>;
};

const APARENCIA = {
  erro: { icone: 'alert-circle-outline', cor: Cores.erro, fundo: Cores.erroClaro },
  sucesso: { icone: 'checkmark-circle-outline', cor: Cores.primaria, fundo: Cores.primariaClara },
  info: { icone: 'information-circle-outline', cor: Cores.primaria, fundo: Cores.primariaClara },
} as const;

/**
 * Faixa de mensagem anunciada pelo leitor de tela. Renderize sempre (mesmo sem
 * mensagem): a região viva precisa existir antes de o texto mudar.
 */
export default function Aviso({ mensagem, tipo = 'erro', onAcao, rotuloAcao, style }: AvisoProps) {
  const { icone, cor, fundo } = APARENCIA[tipo];

  return (
    <View accessibilityLiveRegion={tipo === 'erro' ? 'assertive' : 'polite'} collapsable={false}>
      {mensagem ? (
        <View style={[styles.caixa, { backgroundColor: fundo }, style]}>
          <Ionicons
            name={icone}
            size={18}
            color={cor}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          />
          <View style={styles.conteudo}>
            <Text style={[styles.texto, { color: cor }]}>{mensagem}</Text>
            {onAcao ? (
              <TouchableOpacity style={styles.acao} onPress={onAcao} accessibilityRole="button">
                <Text style={[styles.textoAcao, { color: cor }]}>{rotuloAcao ?? 'Tentar de novo'}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  conteudo: { flex: 1 },
  texto: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  acao: { minHeight: ALVO_MINIMO, justifyContent: 'center', alignSelf: 'flex-start' },
  textoAcao: { fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
});
