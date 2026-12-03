import React, { useId } from 'react';
import {
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ALVO_MINIMO, Cores } from '@/constants/theme';

type CampoProps = TextInputProps & {
  rotulo: string;
  erro?: string;
  /** Elemento à direita, dentro da caixa (ex.: botão de mostrar senha). */
  acessorio?: React.ReactNode;
  estiloGrupo?: StyleProp<ViewStyle>;
  ref?: React.ComponentProps<typeof TextInput>['ref'];
};

export default function Campo({
  rotulo,
  erro,
  acessorio,
  estiloGrupo,
  style,
  multiline,
  ref,
  ...props
}: CampoProps) {
  const idRotulo = `rotulo-${useId()}`;
  const nomeAcessivel = erro ? `${rotulo}. Erro: ${erro}` : rotulo;

  return (
    <View style={[styles.grupo, estiloGrupo]}>
      <Text nativeID={idRotulo} accessibilityLabel={nomeAcessivel} style={styles.rotulo}>
        {rotulo}
      </Text>

      <View style={[styles.caixa, erro ? styles.caixaErro : null]}>
        {/* No Android o rótulo é ligado por accessibilityLabelledBy: um
            accessibilityLabel no campo faria o leitor deixar de ler o valor. */}
        <TextInput
          ref={ref}
          style={[styles.entrada, multiline && styles.entradaMultilinha, style]}
          placeholderTextColor={Cores.placeholder}
          accessibilityLabelledBy={idRotulo}
          accessibilityLabel={Platform.OS === 'ios' ? nomeAcessivel : undefined}
          multiline={multiline}
          {...props}
        />
        {acessorio}
      </View>

      <View accessibilityLiveRegion="polite" collapsable={false}>
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}
      </View>
    </View>
  );
}

type SeletorProps = {
  rotulo: string;
  valor?: string;
  placeholder: string;
  onPress: () => void;
  erro?: string;
  disabled?: boolean;
  ref?: React.ComponentProps<typeof TouchableOpacity>['ref'];
};

/** Campo que abre uma lista de opções. Lido como "rótulo: valor, botão". */
export function Seletor({ rotulo, valor, placeholder, onPress, erro, disabled, ref }: SeletorProps) {
  const nome = `${rotulo}: ${valor || placeholder}`;

  return (
    <View style={styles.grupo}>
      <Text style={styles.rotulo} importantForAccessibility="no" accessibilityElementsHidden>
        {rotulo}
      </Text>

      <TouchableOpacity
        ref={ref}
        style={[styles.caixa, styles.seletor, erro ? styles.caixaErro : null]}
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={erro ? `${nome}. Erro: ${erro}` : nome}
        accessibilityState={{ disabled }}
      >
        <Text style={[styles.seletorTexto, !valor && styles.seletorVazio]}>{valor || placeholder}</Text>
        <Ionicons
          name="chevron-down"
          size={20}
          color={Cores.textoSuave}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        />
      </TouchableOpacity>

      <View accessibilityLiveRegion="polite" collapsable={false}>
        {erro ? <Text style={styles.erro}>{erro}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: { marginBottom: 16 },
  rotulo: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  caixa: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: ALVO_MINIMO,
    borderWidth: 1,
    borderColor: Cores.borda,
    borderRadius: 12,
    backgroundColor: Cores.fundo,
  },
  caixaErro: { borderColor: Cores.erro, borderWidth: 2 },
  entrada: {
    flex: 1,
    minHeight: ALVO_MINIMO,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
    color: Cores.texto,
  },
  entradaMultilinha: { minHeight: 100, textAlignVertical: 'top' },
  erro: { color: Cores.erro, fontSize: 12, marginTop: 4 },
  seletor: { justifyContent: 'space-between', gap: 8, paddingHorizontal: 16, paddingVertical: 8 },
  seletorTexto: { flex: 1, fontSize: 14, color: Cores.texto },
  seletorVazio: { color: Cores.placeholder },
});
