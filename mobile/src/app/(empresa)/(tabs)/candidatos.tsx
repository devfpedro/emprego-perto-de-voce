import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Linking,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, ApiService } from '../../../service/api';
import Aviso from '@/components/Aviso';
import Chip from '@/components/Chip';
import { ALVO_MINIMO, Cores, ESCALA_MAXIMA_FIXOS } from '@/constants/theme';

const OPCOES_STATUS = [
  { label: 'Enviada', val: 'enviada' },
  { label: 'Em análise', val: 'em_analise' },
  { label: 'Currículo visto', val: 'curriculo_visto' },
  { label: 'Entrevista', val: 'entrevista' },
  { label: 'Rejeitada', val: 'rejeitada' },
];

export default function EmpresaCandidatosScreen() {
  const [loading, setLoading] = useState(true);
  const [candidaturas, setCandidaturas] = useState<any[]>([]);
  const [candidaturasRejeitadas, setCandidaturasRejeitadas] = useState<any[]>([]);
  const [loadingRejeitadas, setLoadingRejeitadas] = useState(false);
  const [vagasDisponiveis, setVagasDisponiveis] = useState<any[]>([]);
  const [vagaSelecionada, setVagaSelecionada] = useState('todas');
  const [statusSelecionado, setStatusSelecionado] = useState('todos');
  const [erroCarga, setErroCarga] = useState('');
  const [erroRejeitadas, setErroRejeitadas] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [retorno, setRetorno] = useState<{ tipo: 'sucesso' | 'erro'; mensagem: string } | null>(null);
  const fonteGrande = useWindowDimensions().fontScale >= 1.3;

  useEffect(() => {
    carregarDados();
  }, []);

  useEffect(() => {
    let ativo = true;

    if (statusSelecionado === 'rejeitada') {
      async function carregarRejeitadas() {
        setLoadingRejeitadas(true);
        setErroRejeitadas('');
        const filtroVaga = vagaSelecionada === 'todas'
          ? ''
          : `&vagaId=${encodeURIComponent(vagaSelecionada)}`;

        try {
          const resposta = await ApiService.get(
            `/empresa/candidaturas?status=rejeitada${filtroVaga}`
          );

          if (ativo) {
            setCandidaturasRejeitadas(
              Array.isArray(resposta.data) ? resposta.data : []
            );
          }
        } catch (error) {
          console.error('Erro ao carregar candidaturas rejeitadas:', error);
          if (ativo) {
            setCandidaturasRejeitadas([]);
            setErroRejeitadas('Não foi possível carregar as candidaturas rejeitadas. Verifique sua conexão.');
          }
        } finally {
          if (ativo) setLoadingRejeitadas(false);
        }
      }

      carregarRejeitadas();
    } else {
      setLoadingRejeitadas(false);
    }

    return () => {
      ativo = false;
    };
  }, [statusSelecionado, vagaSelecionada, tentativa]);

  async function carregarDados() {
    try {
      setLoading(true);
      setErroCarga('');

      const [resCandidaturas, resVagas] = await Promise.all([
        ApiService.get('/empresa/candidaturas'),
        ApiService.get('/empresa/vagas'),
      ]);

      setCandidaturas(
        Array.isArray(resCandidaturas.data)
          ? resCandidaturas.data
          : []
      );

      setVagasDisponiveis(
        Array.isArray(resVagas.data?.itens)
          ? resVagas.data.itens
          : []
      );
    } catch (error) {
      console.error('Erro ao carregar candidatos:', error);
      setErroCarga('Não foi possível carregar os candidatos. Verifique sua conexão.');
    } finally {
      setLoading(false);
    }
  }

  async function atualizarStatus(
    candidaturaId: number,
    novoStatus: string,
    nome: string
  ) {
    try {
      setRetorno(null);
      await ApiService.patch(
        `/candidaturas/${candidaturaId}/status`,
        {
          status: novoStatus,
        }
      );

      setCandidaturas((prev) =>
        novoStatus === 'rejeitada'
          ? prev.filter((item) => item.id !== candidaturaId)
          : prev.map((item) =>
              item.id === candidaturaId
                ? { ...item, status: novoStatus }
                : item
            )
      );
      const rotulo = OPCOES_STATUS.find((opcao) => opcao.val === novoStatus)?.label;
      setRetorno({
        tipo: 'sucesso',
        mensagem: novoStatus === 'rejeitada'
          ? `Candidatura de ${nome} rejeitada.`
          : `Status de ${nome} alterado para ${rotulo}.`,
      });
    } catch (error) {
      console.error('Erro ao atualizar status:', error);
      setRetorno({
        tipo: 'erro',
        mensagem: error instanceof ApiError
          ? error.message
          : `Não foi possível alterar o status de ${nome}. Verifique sua conexão e tente de novo.`,
      });
    }
  }

  /** Rejeitar tira o candidato da lista, por isso pede confirmação. */
  function escolherStatus(
    candidaturaId: number,
    novoStatus: string,
    nome: string,
    vaga: string
  ) {
    if (novoStatus !== 'rejeitada') {
      void atualizarStatus(candidaturaId, novoStatus, nome);
      return;
    }

    Alert.alert(
      'Rejeitar candidatura',
      `Rejeitar a candidatura de ${nome} para ${vaga}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Rejeitar',
          style: 'destructive',
          onPress: () => { void atualizarStatus(candidaturaId, novoStatus, nome); },
        },
      ],
      { cancelable: true },
    );
  }

  function abrirCurriculo(url: string, nome: string) {
    if (!url) return;
    setRetorno(null);

    const formattedUrl = ApiService.resolveUrl(url);

    Linking.openURL(formattedUrl).catch((error) => {
      console.error('Erro ao abrir currículo:', error);
      setRetorno({ tipo: 'erro', mensagem: `Não foi possível abrir o currículo de ${nome}.` });
    });
  }

  const listaCandidaturas = statusSelecionado === 'rejeitada'
    ? candidaturasRejeitadas
    : candidaturas;

  const candidaturasFiltradas = listaCandidaturas.filter((item) => {
    const matchVaga =
      vagaSelecionada === 'todas' ||
      String(item.vagaId) === String(vagaSelecionada);

    const matchStatus =
      statusSelecionado === 'todos' ||
      item.status === statusSelecionado;

    return matchVaga && matchStatus;
  });

  const carregandoLista = loading || loadingRejeitadas;
  const erroLista = erroCarga || (statusSelecionado === 'rejeitada' ? erroRejeitadas : '');

  const semResultados =
    !carregandoLista && !erroLista && candidaturasFiltradas.length === 0;

  /** Trocar de filtro descarta o retorno da ação anterior. */
  function filtrar(aplicar: (valor: string) => void, valor: string) {
    setRetorno(null);
    aplicar(valor);
  }

  function tentarDeNovo() {
    void carregarDados();
    setTentativa((n) => n + 1);
  }

  const statusDisponiveis = [
    { label: 'Todos', value: 'todos' },
    { label: 'Enviada', value: 'enviada' },
    { label: 'Em análise', value: 'em_analise' },
    { label: 'Currículo visto', value: 'curriculo_visto' },
    { label: 'Entrevista', value: 'entrevista' },
    { label: 'Rejeitadas', value: 'rejeitada' },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle} accessibilityRole="header">Candidatos</Text>
      </View>

      {/* Fora da rolagem: o retorno fica visível mesmo no fim da lista. */}
      <Aviso
        tipo={retorno?.tipo ?? 'sucesso'}
        mensagem={retorno?.mensagem}
        style={styles.avisoRetorno}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {/* Os filtros rolam com a lista: quebrados em linhas, não cabem num cabeçalho fixo. */}
        <View style={styles.filtros}>
          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>Vaga</Text>

            <View style={styles.filterRow} accessibilityRole="radiogroup">
              {[{ id: 'todas', titulo: 'Todas as vagas' }, ...vagasDisponiveis].map((vaga) => (
                <Chip
                  key={vaga.id}
                  rotulo={vaga.titulo}
                  selecionado={String(vagaSelecionada) === String(vaga.id)}
                  onPress={() => filtrar(setVagaSelecionada, String(vaga.id))}
                />
              ))}
            </View>
          </View>

          <View style={styles.filterGroup}>
            <Text style={styles.filterLabel}>
              Status da candidatura
            </Text>

            <View style={styles.filterRow} accessibilityRole="tablist">
              {statusDisponiveis.map((status) => (
                <Chip
                  key={status.value}
                  tipo="aba"
                  rotulo={status.label}
                  selecionado={statusSelecionado === status.value}
                  onPress={() => filtrar(setStatusSelecionado, status.value)}
                />
              ))}
            </View>
          </View>
        </View>

        <Aviso mensagem={carregandoLista ? '' : erroLista} onAcao={tentarDeNovo} />

        {carregandoLista ? (
          <View
            style={styles.skeletonList}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Carregando candidatos"
          >
            <View style={styles.skeletonCard} />
            <View style={styles.skeletonCard} />
          </View>
        ) : semResultados ? (
          <View style={styles.emptyCard} accessibilityLiveRegion="polite">
            <Text style={styles.emptyText}>
              {statusSelecionado === 'rejeitada'
                ? 'Nenhuma candidatura rejeitada para os filtros selecionados.'
                : 'Nenhum candidato inscrito para os filtros selecionados.'}
            </Text>
          </View>
        ) : (
          candidaturasFiltradas.map((item) => {
            const nomeCandidato =
              item.candidatoNome || 'Candidato';

            const iniciais = nomeCandidato
              .slice(0, 2)
              .toUpperCase();

            const tituloVaga =
              item.cargoPretendido || 'Vaga';

            const bairro =
              item.bairro || 'Bairro não informado';

            const dataStr = item.dataCandidatura
              ? new Date(item.dataCandidatura).toLocaleDateString(
                  'pt-BR'
                )
              : 'Data não informada';

            const curriculoUrl = item.urlCurriculoPdf;
            const temCurriculo = Boolean(curriculoUrl);

            return (
              <View key={item.id} style={styles.card}>
                <View
                  style={styles.cardHeader}
                  accessible
                  accessibilityLabel={`${nomeCandidato}, ${tituloVaga}, ${bairro}, ${dataStr}`}
                >
                  {!fonteGrande && (
                    <View style={styles.avatarBox}>
                      <Text style={styles.avatarText} maxFontSizeMultiplier={ESCALA_MAXIMA_FIXOS}>
                        {iniciais}
                      </Text>
                    </View>
                  )}

                  <View style={styles.candidatoInfo}>
                    <Text style={styles.cardName}>
                      {nomeCandidato}
                    </Text>

                    <Text style={styles.cardMeta}>
                      {tituloVaga} · {bairro} · {dataStr}
                    </Text>
                  </View>
                </View>

                {item.status === 'rejeitada' ? (
                  <View style={styles.statusActionRow}>
                    <View
                      style={styles.statusRejeitado}
                      accessible
                      accessibilityLabel={`Status de ${nomeCandidato}: Rejeitada`}
                    >
                      <Text style={styles.statusRejeitadoTexto}>
                        Rejeitada
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View style={[styles.statusActionRow, styles.statusOptions]} accessibilityRole="radiogroup">
                    {OPCOES_STATUS.map((status) => (
                      <Chip
                        key={status.val}
                        rotulo={status.label}
                        rotuloAcessivel={`Marcar ${nomeCandidato} como ${status.label}`}
                        selecionado={item.status === status.val}
                        onPress={() =>
                          escolherStatus(item.id, status.val, nomeCandidato, tituloVaga)
                        }
                      />
                    ))}
                  </View>
                )}

                {item.status !== 'rejeitada' && (
                  temCurriculo ? (
                    <TouchableOpacity
                      style={styles.pdfButton}
                      onPress={() => abrirCurriculo(curriculoUrl, nomeCandidato)}
                      activeOpacity={0.7}
                      accessibilityRole="button"
                      accessibilityLabel={`Ver PDF do currículo de ${nomeCandidato}`}
                    >
                      <Text style={styles.pdfButtonText}>
                        Ver PDF
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View
                      style={styles.semCurriculoBox}
                      accessible
                      accessibilityLabel={`${nomeCandidato}: sem currículo`}
                    >
                      <Text style={styles.semCurriculoText}>
                        Sem currículo
                      </Text>
                    </View>
                  )
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: '#f8fafc',
  },

  header: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },

  filterGroup: {
    width: '100%',
    marginBottom: 10,
  },

  filterLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 6,
  },

  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },





  avisoRetorno: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 0,
  },

  filtros: {
    marginHorizontal: -16,
    marginTop: -16,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },

  statusRejeitado: {
    alignSelf: 'flex-start',
    backgroundColor: '#fef2f2',
    borderColor: '#dc2626',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  statusRejeitadoTexto: {
    fontSize: 12,
    fontWeight: '600',
    color: Cores.erro,
  },

  scroll: {
    flex: 1,
    width: '100%',
  },

  scrollBody: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },

  skeletonList: {
    width: '100%',
    gap: 12,
  },

  skeletonCard: {
    width: '100%',
    height: 140,
    borderRadius: 16,
    backgroundColor: '#e2e8f0',
  },

  emptyCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },

  emptyText: {
    fontSize: 13,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 19,
  },

  card: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },

  cardHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },

  avatarBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#e6f4ea',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    flexShrink: 0,
  },

  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0b6643',
  },

  candidatoInfo: {
    flex: 1,
    minWidth: 0,
  },

  cardName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 3,
    flexShrink: 1,
  },

  cardMeta: {
    fontSize: 12,
    color: '#6b7280',
    lineHeight: 18,
  },

  statusActionRow: {
    width: '100%',
    marginBottom: 12,
  },

  statusOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },







  pdfButton: {
    width: '100%',
    borderWidth: 1,
    borderColor: Cores.borda,
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },

  pdfButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#111827',
  },

  semCurriculoBox: {
    width: '100%',
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
  },

  semCurriculoText: {
    fontSize: 13,
    fontWeight: '600',
    color: Cores.textoSecundario,
  },
});
