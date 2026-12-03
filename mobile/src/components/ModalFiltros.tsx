import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BotaoIcone from '@/components/BotaoIcone';
import Chip from '@/components/Chip';
import { ALVO_MINIMO, Cores } from '@/constants/theme';

export type FiltrosAplicados = {
  areasSelecionadas: string[];
  contratosSelecionados: string[];
  distancia: number;
  tipoVisualizacao: string;
};

export type FiltrosRascunho = {
  areasSelecionadas: string[];
  contratosSelecionados: string[];
  distancia: number;
};

interface ModalFiltrosProps {
  visible: boolean;
  onClose: () => void;
  onApply: (filtros: any) => void;
  /** Filtros que o mapa está usando: é com eles que o modal abre. */
  atuais: FiltrosAplicados;
  /** Estado inicial do mapa, restaurado por "Limpar". */
  iniciais: FiltrosAplicados;
  /** Quantas vagas o rascunho atual mostraria. */
  contar: (filtros: FiltrosRascunho) => Promise<number>;
}

const AREAS_ATUACAO = ['Alimentação', 'Comércio', 'Saúde', 'Serviços Gerais', 'Educação'];
const TIPOS_CONTRATO = ['CLT', 'Meio Período', 'Temporário', 'Estágio'];
const DISTANCIAS_KM = [1, 2, 5, 10];

export default function ModalFiltros({ visible, onClose, onApply, atuais, iniciais, contar }: ModalFiltrosProps) {
  const insets = useSafeAreaInsets();
  const [tipoVisualizacao, setTipoVisualizacao] = useState(atuais.tipoVisualizacao);
  const [areasSelecionadas, setAreasSelecionadas] = useState(atuais.areasSelecionadas);
  const [distancia, setDistancia] = useState(atuais.distancia);
  const [contratosSelecionados, setContratosSelecionados] = useState(atuais.contratosSelecionados);
  const [contagem, setContagem] = useState<{ chave: string; total: number | null }>();

  function carregarRascunho(filtros: FiltrosAplicados) {
    setTipoVisualizacao(filtros.tipoVisualizacao);
    setAreasSelecionadas(filtros.areasSelecionadas);
    setDistancia(filtros.distancia);
    setContratosSelecionados(filtros.contratosSelecionados);
  }

  // A cada abertura, o rascunho parte do que o mapa está usando.
  const [estavaAberto, setEstavaAberto] = useState(visible);
  if (visible !== estavaAberto) {
    setEstavaAberto(visible);
    if (visible) {
      carregarRascunho(atuais);
      setContagem(undefined);
    }
  }

  // O resultado guarda a chave do rascunho, para não exibir contagem antiga.
  const chave = JSON.stringify([distancia, areasSelecionadas, contratosSelecionados]);

  useEffect(() => {
    if (!visible) return;
    let ativo = true;

    contar({ areasSelecionadas, contratosSelecionados, distancia })
      .then((total) => ativo && setContagem({ chave, total }))
      .catch(() => ativo && setContagem({ chave, total: null }));

    return () => {
      ativo = false;
    };
  }, [visible, chave, areasSelecionadas, contratosSelecionados, distancia, contar]);

  // undefined: calculando; null: não foi possível contar.
  const total = contagem?.chave === chave ? contagem.total : undefined;
  const podeAplicar = total !== undefined && total !== 0;

  function textoDoBotao() {
    if (total === undefined) return 'Calculando vagas...';
    if (total === null) return 'Mostrar vagas';
    if (total === 0) return 'Nenhuma vaga encontrada';
    return total === 1 ? 'Mostrar 1 vaga' : `Mostrar ${total} vagas`;
  }

  function toggleArea(area: string) {
    if (areasSelecionadas.includes(area)) {
      setAreasSelecionadas(areasSelecionadas.filter(a => a !== area));
    } else {
      setAreasSelecionadas([...areasSelecionadas, area]);
    }
  }

  function toggleContrato(contrato: string) {
    if (contratosSelecionados.includes(contrato)) {
      setContratosSelecionados(contratosSelecionados.filter(c => c !== contrato));
    } else {
      setContratosSelecionados([...contratosSelecionados, contrato]);
    }
  }

  function handleLimpar() {
    carregarRascunho(iniciais);
  }

  return (
    <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { paddingBottom: insets.bottom }]} accessibilityViewIsModal>

          {/* Pílula indicadora de arraste */}
          <View style={styles.dragHandle} />

          {/* Cabeçalho */}
          <View style={styles.headerRow}>
            <Text style={styles.title} accessibilityRole="header">Filtros</Text>
            <View style={styles.headerRight}>
              <TouchableOpacity
                style={styles.clearButton}
                onPress={handleLimpar}
                accessibilityRole="button"
                accessibilityLabel="Limpar filtros"
              >
                <Text style={styles.clearText}>Limpar</Text>
              </TouchableOpacity>
              <BotaoIcone icone="close" rotulo="Fechar filtros" tamanho={18} onPress={onClose} style={styles.closeButton} />
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>

            {/* Secção Mostrar (Vagas / Empresas) */}
            <Text style={styles.sectionLabel}>Mostrar</Text>
            <View style={styles.chipsContainer} accessibilityRole="radiogroup" accessibilityLabel="Mostrar">
              {(['Vagas', 'Empresas'] as const).map((opcao) => (
                <Chip
                  key={opcao}
                  rotulo={opcao}
                  selecionado={tipoVisualizacao === opcao}
                  onPress={() => setTipoVisualizacao(opcao)}
                  style={styles.chipLargo}
                />
              ))}
            </View>

            {/* Área de Atuação */}
            <Text style={styles.sectionLabel}>Área de atuação</Text>
            <View style={styles.chipsContainer}>
              {AREAS_ATUACAO.map((area) => (
                <Chip
                  key={area}
                  tipo="checkbox"
                  rotulo={area}
                  selecionado={areasSelecionadas.includes(area)}
                  onPress={() => toggleArea(area)}
                />
              ))}
            </View>

            {/* Distância Máxima */}
            <Text style={styles.sectionLabel}>Distância máxima</Text>
            <View style={styles.chipsContainer} accessibilityRole="radiogroup" accessibilityLabel="Distância máxima">
              {DISTANCIAS_KM.map((km) => (
                <Chip
                  key={km}
                  rotulo={`${km} km`}
                  rotuloAcessivel={`Até ${km} quilômetros`}
                  selecionado={distancia === km}
                  onPress={() => setDistancia(km)}
                />
              ))}
            </View>

            {/* Tipo de Contrato */}
            <Text style={styles.sectionLabel}>Tipo de contrato</Text>
            <View style={styles.chipsContainer}>
              {TIPOS_CONTRATO.map((contrato) => (
                <Chip
                  key={contrato}
                  tipo="checkbox"
                  rotulo={contrato}
                  selecionado={contratosSelecionados.includes(contrato)}
                  onPress={() => toggleContrato(contrato)}
                />
              ))}
            </View>

          </ScrollView>

          {/* Botão de Aplicação Inferior */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.applyButton, !podeAplicar && styles.applyButtonDisabled]}
              disabled={!podeAplicar}
              accessibilityRole="button"
              accessibilityLabel={textoDoBotao()}
              accessibilityState={{ disabled: !podeAplicar }}
              onPress={() => {
                onApply({ tipoVisualizacao, areasSelecionadas, distancia, contratosSelecionados });
                onClose();
              }}
            >
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.applyButtonText, !podeAplicar && styles.applyButtonTextDisabled]}
              >
                {textoDoBotao()}
              </Text>
            </TouchableOpacity>
          </View>

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: '85%',
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearButton: {
    minHeight: ALVO_MINIMO,
    minWidth: ALVO_MINIMO,
    paddingHorizontal: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipLargo: {
    flexGrow: 1,
  },
  clearText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b6643',
  },
  closeButton: {
    backgroundColor: '#f1f5f9',
  },
  scrollBody: {
    paddingBottom: 24,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4b5563',
    marginBottom: 10,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  footer: {
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  applyButton: {
    backgroundColor: '#0b6643',
    minHeight: ALVO_MINIMO,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyButtonDisabled: {
    backgroundColor: '#e5e7eb',
  },
  applyButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  applyButtonTextDisabled: {
    color: Cores.textoSecundario,
  },
});