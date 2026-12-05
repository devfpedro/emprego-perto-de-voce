
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import ModalFiltros, { FiltrosRascunho } from '../../../components/ModalFiltros';
import { ApiError, ApiService } from '../../../service/api';
import Aviso from '@/components/Aviso';
import BotaoIcone from '@/components/BotaoIcone';
import Chip from '@/components/Chip';
import { ALVO_MINIMO, Cores, ESCALA_MAXIMA_FIXOS } from '@/constants/theme';

const CATEGORIAS = ['Todas', 'Alimentação', 'Comércio', 'Saúde'];

const AREAS: Record<string, string> = {
  Alimentação: 'alimentacao',
  Comércio: 'comercio',
  Saúde: 'saude',
  'Serviços Gerais': 'servicos_gerais',
  Educação: 'educacao',
};

const CONTRATOS: Record<string, string> = {
  CLT: 'clt',
  'Meio Período': 'meio_periodo',
  Temporário: 'temporario',
  Estágio: 'estagio',
};

const REGIAO_PADRAO: Region = {
  latitude: -6.8548,
  longitude: -35.4902,
  latitudeDelta: 0.06,
  longitudeDelta: 0.06,
};

type Coordenadas = {
  latitude: number;
  longitude: number;
};

type Vaga = {
  id: number;
  titulo: string;
  area: string;
  contrato: string;
  empresa: {
    id: number;
    nome: string;
  };
  bairro: {
    id: number;
    nome: string;
    latitude: number | string;
    longitude: number | string;
  };
  distanciaKm: number;
};

type GrupoVagas = {
  chave: string;
  latitude: number;
  longitude: number;
  vagas: Vaga[];
};

type Filtros = {
  areasSelecionadas: string[];
  contratosSelecionados: string[];
  distancia: number;
  tipoVisualizacao: string;
};

const FILTROS_INICIAIS: Filtros = {
  areasSelecionadas: [],
  contratosSelecionados: [],
  distancia: 10,
  tipoVisualizacao: 'Vagas',
};

async function buscarVagas(distancia: number, coordenadas: Coordenadas | null): Promise<Vaga[]> {
  const parametros = [
    `raioKm=${encodeURIComponent(String(distancia))}`,
  ];

  if (coordenadas) {
    parametros.push(`lat=${encodeURIComponent(String(coordenadas.latitude))}`);
    parametros.push(`lng=${encodeURIComponent(String(coordenadas.longitude))}`);
  }

  let response;

  try {
    response = await ApiService.get(`/vagas?${parametros.join('&')}`);
  } catch (error) {
    // A API responde 404 quando não há vagas próximas: é lista vazia, não falha.
    if (error instanceof ApiError && error.status === 404) return [];
    throw error;
  }

  const itens = Array.isArray(response.data?.itens)
    ? response.data.itens
    : [];

  return itens.filter((vaga: Vaga) => {
    const latitude = Number(vaga.bairro?.latitude);
    const longitude = Number(vaga.bairro?.longitude);

    return (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180
    );
  });
}

/** Filtros aplicados no aparelho (a distância é filtrada pelo servidor). */
function filtrarVagas(vagas: Vaga[], busca: string, categoriaAtiva: string, filtros: Filtros) {
  const termo = busca.trim().toLowerCase();

  return vagas.filter((vaga) => {
    const area = String(vaga.area || '').toLowerCase();
    const contrato = String(vaga.contrato || '').toLowerCase();
    const nomeEmpresa = String(vaga.empresa?.nome || '').toLowerCase();
    const titulo = String(vaga.titulo || '').toLowerCase();
    const bairro = String(vaga.bairro?.nome || '').toLowerCase();

    const categoriaSelecionada = categoriaAtiva === 'Todas'
      || area === AREAS[categoriaAtiva];

    const areasSelecionadas = filtros.areasSelecionadas.map(
      (item) => AREAS[item] || item.toLowerCase(),
    );

    const contratosSelecionados = filtros.contratosSelecionados.map(
      (item) => CONTRATOS[item] || item.toLowerCase(),
    );

    const correspondeArea = areasSelecionadas.length === 0
      || areasSelecionadas.includes(area);

    const correspondeContrato = contratosSelecionados.length === 0
      || contratosSelecionados.includes(contrato);

    const correspondeBusca = !termo
      || titulo.includes(termo)
      || nomeEmpresa.includes(termo)
      || bairro.includes(termo)
      || area.includes(termo);

    return categoriaSelecionada
      && correspondeArea
      && correspondeContrato
      && correspondeBusca;
  });
}

export default function MapaScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { fontScale } = useWindowDimensions();
  // Com fonte grande, textos curtos e menos enfeite para o mapa não sumir.
  const fonteGrande = fontScale >= 1.5;
  const [visao, setVisao] = useState<'mapa' | 'lista'>('mapa');

  const [busca, setBusca] = useState('');
  const [categoriaAtiva, setCategoriaAtiva] = useState('Todas');
  const [vagas, setVagas] = useState<Vaga[]>([]);
  const [vagaSelecionada, setVagaSelecionada] = useState<Vaga | null>(null);
  const [indiceVagaLocal, setIndiceVagaLocal] = useState(0);
  const [modalFiltrosVisible, setModalFiltrosVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [localizacaoNegada, setLocalizacaoNegada] = useState(false);
  const [localizacaoAtual, setLocalizacaoAtual] = useState<Coordenadas | null>(null);
  const [regiao, setRegiao] = useState<Region>(REGIAO_PADRAO);
  const [erro, setErro] = useState('');

  const [filtros, setFiltros] = useState(FILTROS_INICIAIS);

  const carregarVagas = useCallback(async (
    distancia = filtros.distancia,
    coordenadas: Coordenadas | null = localizacaoAtual,
  ) => {
    try {
      setLoading(true);
      setErro('');

      const vagasValidas = await buscarVagas(distancia, coordenadas);

      setVagas(vagasValidas);

      setVagaSelecionada((atual) => {
        if (atual) {
          const vagaAtualizada = vagasValidas.find(
            (vaga: Vaga) => vaga.id === atual.id,
          );

          if (vagaAtualizada) return vagaAtualizada;
        }

        return vagasValidas[0] || null;
      });

      if (vagasValidas.length > 0) {
        const primeiraVaga = vagasValidas[0];

        setRegiao((atual) => {
          if (coordenadas) {
            return {
              latitude: coordenadas.latitude,
              longitude: coordenadas.longitude,
              latitudeDelta: 0.04,
              longitudeDelta: 0.04,
            };
          }

          return {
            ...atual,
            latitude: Number(primeiraVaga.bairro.latitude),
            longitude: Number(primeiraVaga.bairro.longitude),
          };
        });
      }
    } catch (error) {
      console.error('Erro ao carregar vagas do mapa:', error);
      setErro('Não foi possível carregar as vagas. Verifique sua conexão.');
      setVagas([]);
      setVagaSelecionada(null);
    } finally {
      setLoading(false);
    }
  }, [filtros.distancia, localizacaoAtual]);

  const obterLocalizacao = useCallback(async () => {
    try {
      setLocalizacaoNegada(false);

      const permissao = await Location.requestForegroundPermissionsAsync();

      if (permissao.status !== 'granted') {
        setLocalizacaoNegada(true);
        setLocalizacaoAtual(null);
        await carregarVagas(filtros.distancia, null);
        return;
      }

      const posicaoAnterior = await Location.getLastKnownPositionAsync();

      if (posicaoAnterior) {
        const coordenadasAnteriores = {
          latitude: posicaoAnterior.coords.latitude,
          longitude: posicaoAnterior.coords.longitude,
        };

        setLocalizacaoAtual(coordenadasAnteriores);

        setRegiao({
          ...coordenadasAnteriores,
          latitudeDelta: 0.04,
          longitudeDelta: 0.04,
        });

        await carregarVagas(filtros.distancia, coordenadasAnteriores);
      } else {
        await carregarVagas(filtros.distancia, null);
      }

      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      })
        .then((posicao) => {
          const coordenadas = {
            latitude: posicao.coords.latitude,
            longitude: posicao.coords.longitude,
          };

          setLocalizacaoAtual(coordenadas);

          setRegiao({
            ...coordenadas,
            latitudeDelta: 0.04,
            longitudeDelta: 0.04,
          });

          carregarVagas(filtros.distancia, coordenadas);
        })
        .catch((error) => {
          console.error('Não foi possível atualizar a localização:', error);
        });
    } catch (error) {
      console.error('Erro ao obter localização:', error);
      setLocalizacaoNegada(true);
      await carregarVagas(filtros.distancia, null);
    }
  }, [carregarVagas, filtros.distancia]);

  useEffect(() => {
    obterLocalizacao();
  }, []);

  const vagasFiltradas = useMemo(
    () => filtrarVagas(vagas, busca, categoriaAtiva, filtros),
    [vagas, busca, categoriaAtiva, filtros],
  );

  const gruposVagas = useMemo(() => {
    const grupos = new Map<string, GrupoVagas>();

    vagasFiltradas.forEach((vaga) => {
      const latitude = Number(vaga.bairro.latitude);
      const longitude = Number(vaga.bairro.longitude);
      const chave = `${latitude.toFixed(6)}_${longitude.toFixed(6)}`;

      if (!grupos.has(chave)) {
        grupos.set(chave, {
          chave,
          latitude,
          longitude,
          vagas: [],
        });
      }

      grupos.get(chave)!.vagas.push(vaga);
    });

    return Array.from(grupos.values());
  }, [vagasFiltradas]);

  const grupoSelecionado = useMemo(() => {
    if (!vagaSelecionada) return null;

    const chave = `${Number(vagaSelecionada.bairro.latitude).toFixed(6)}_${Number(vagaSelecionada.bairro.longitude).toFixed(6)}`;

    return gruposVagas.find((grupo) => grupo.chave === chave) || null;
  }, [vagaSelecionada, gruposVagas]);

  const selecionarGrupo = (grupo: GrupoVagas) => {
    setIndiceVagaLocal(0);
    setVagaSelecionada(grupo.vagas[0]);

    setRegiao((atual) => ({
      ...atual,
      latitude: grupo.latitude,
      longitude: grupo.longitude,
    }));
  };

  const navegarVagaLocal = () => {
    if (!grupoSelecionado || grupoSelecionado.vagas.length <= 1) return;

    const proximoIndice = (indiceVagaLocal + 1) % grupoSelecionado.vagas.length;

    setIndiceVagaLocal(proximoIndice);
    setVagaSelecionada(grupoSelecionado.vagas[proximoIndice]);
  };

  const aplicarFiltros = (filtrosAplicados: any) => {
    const novosFiltros = {
      areasSelecionadas: filtrosAplicados.areasSelecionadas || [],
      contratosSelecionados: filtrosAplicados.contratosSelecionados || [],
      distancia: Number(filtrosAplicados.distancia) || 10,
      tipoVisualizacao: filtrosAplicados.tipoVisualizacao || 'Vagas',
    };

    setFiltros(novosFiltros);
    setModalFiltrosVisible(false);
    carregarVagas(novosFiltros.distancia, localizacaoAtual);
  };

  /** Quantas vagas apareceriam se o rascunho dos filtros fosse aplicado. */
  const contarVagas = useCallback(async (rascunho: FiltrosRascunho) => {
    const base = rascunho.distancia === filtros.distancia && !erro
      ? vagas
      : await buscarVagas(rascunho.distancia, localizacaoAtual);

    return filtrarVagas(base, busca, categoriaAtiva, { ...filtros, ...rascunho }).length;
  }, [vagas, busca, categoriaAtiva, filtros, localizacaoAtual, erro]);

  const centralizarLocalizacao = async () => {
    if (localizacaoNegada) {
      const permissao = await Location.getForegroundPermissionsAsync();

      if (permissao.status === 'denied' && !permissao.canAskAgain) {
        Alert.alert(
          'Permissão de localização',
          'A localização está bloqueada. Você pode autorizá-la nas configurações do aplicativo.',
          [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Abrir configurações',
              onPress: () => Linking.openSettings(),
            },
          ],
        );
        return;
      }
    }

    await obterLocalizacao();
  };

  const formatarDistancia = (distancia: number) => {
    const valor = Number(distancia);

    if (!Number.isFinite(valor)) return 'Distância indisponível';

    return `${valor.toFixed(1).replace('.', ',')} km`;
  };

  const nomeArea = (area: string) => {
    const encontrada = Object.entries(AREAS).find(
      ([, valor]) => valor === area,
    );

    return encontrada?.[0] || area;
  };

  const semResultados = !loading && vagasFiltradas.length === 0;

  return (
    <SafeAreaView
      style={[styles.container, visao === 'lista' && styles.containerLista]}
      edges={['top']}
    >
      {visao === 'mapa' && (
        <MapView
          style={StyleSheet.absoluteFill}
          userInterfaceStyle="light"
          region={regiao}
          onRegionChangeComplete={setRegiao}
          showsUserLocation={!!localizacaoAtual}
          showsMyLocationButton={false}
          showsCompass
          loadingEnabled
        >
          {gruposVagas.map((grupo) => {
            const selecionado = grupoSelecionado?.chave === grupo.chave;
            const quantidade = grupo.vagas.length;

            return (
              <Marker
                key={grupo.chave}
                coordinate={{
                  latitude: grupo.latitude,
                  longitude: grupo.longitude,
                }}
                title={`${quantidade} ${quantidade === 1 ? 'vaga' : 'vagas'} em ${grupo.vagas[0].bairro.nome}`}
                onPress={() => selecionarGrupo(grupo)}
                tracksViewChanges={false}
              >
                <View
                  style={[
                    styles.mapMarker,
                    selecionado && styles.mapMarkerSelected,
                  ]}
                >
                  <Ionicons
                    name="briefcase"
                    size={15}
                    color={selecionado ? '#ffffff' : '#0b6643'}
                  />
                  <Text
                    maxFontSizeMultiplier={ESCALA_MAXIMA_FIXOS}
                    style={[
                      styles.mapMarkerText,
                      selecionado && styles.mapMarkerTextSelected,
                    ]}
                  >
                    {quantidade}
                  </Text>
                </View>
              </Marker>
            );
          })}
        </MapView>
      )}

      <View style={styles.topOverlay}>
        <View style={styles.searchRow}>
          <View style={styles.searchInputContainer}>
            <Ionicons
              name="search-outline"
              size={18}
              color={Cores.textoSuave}
              style={styles.searchIcon}
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            />

            <Text nativeID="rotulo-busca" style={styles.rotuloOculto}>
              Buscar vagas, empresas ou área
            </Text>
            <TextInput
              style={styles.searchInput}
              placeholder={fonteGrande ? 'Buscar' : 'Buscar vagas, empresas ou área...'}
              placeholderTextColor={Cores.placeholder}
              accessibilityLabelledBy="rotulo-busca"
              returnKeyType="search"
              value={busca}
              onChangeText={setBusca}
            />

            {busca.length > 0 && (
              <BotaoIcone
                icone="close-circle"
                rotulo="Limpar busca"
                tamanho={18}
                cor={Cores.textoSuave}
                onPress={() => setBusca('')}
              />
            )}
          </View>

          <BotaoIcone
            icone="options-outline"
            rotulo="Abrir filtros"
            cor={Cores.primaria}
            onPress={() => setModalFiltrosVisible(true)}
            style={styles.filterButton}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesContainer}
          accessibilityRole="radiogroup"
          accessibilityLabel="Categoria"
        >
          {CATEGORIAS.map((categoria) => (
            <Chip
              key={categoria}
              rotulo={categoria}
              selecionado={categoriaAtiva === categoria}
              onPress={() => setCategoriaAtiva(categoria)}
              style={styles.categoryChip}
            />
          ))}
        </ScrollView>

        <View style={styles.alternador} accessibilityRole="tablist">
          {(['mapa', 'lista'] as const).map((opcao) => (
            <Chip
              key={opcao}
              tipo="aba"
              rotulo={opcao === 'mapa' ? 'Mapa' : 'Lista'}
              rotuloAcessivel={opcao === 'mapa' ? 'Ver no mapa' : 'Ver em lista'}
              selecionado={visao === opcao}
              onPress={() => setVisao(opcao)}
              style={styles.alternadorItem}
            />
          ))}
        </View>

        <Aviso
          tipo="info"
          style={styles.avisoTopo}
          mensagem={!localizacaoNegada
            ? ''
            : fonteGrande
              ? 'Sem localização. Usando seu bairro.'
              : 'Localização não autorizada. Usando o bairro cadastrado no seu perfil, quando disponível.'}
        />
        <Aviso mensagem={erro} onAcao={() => carregarVagas()} style={styles.avisoTopo} />
        <Aviso
          tipo="info"
          style={styles.avisoTopo}
          mensagem={semResultados && erro === ''
            ? 'Nenhuma vaga encontrada com os filtros selecionados.'
            : ''}
        />
      </View>

      {visao === 'lista' ? (
        <ScrollView style={styles.lista} contentContainerStyle={styles.listaConteudo}>
          {loading ? (
            <ActivityIndicator size="large" color={Cores.primaria} accessibilityLabel="Carregando vagas" />
          ) : (
            <>
              {/* Com erro de carga, "0 vagas" daria a entender resultado vazio. */}
              {erro === '' && (
                <Text style={styles.listaTitulo} accessibilityRole="header" accessibilityLiveRegion="polite">
                  {vagasFiltradas.length === 1 ? '1 vaga' : `${vagasFiltradas.length} vagas`}
                </Text>
              )}
              {vagasFiltradas.map((vaga) => (
                <TouchableOpacity
                  key={vaga.id}
                  style={styles.listaItem}
                  accessibilityRole="button"
                  accessibilityLabel={`${vaga.titulo}, ${vaga.empresa.nome}, ${vaga.bairro.nome}, ${nomeArea(vaga.area)}, ${formatarDistancia(vaga.distanciaKm)}`}
                  accessibilityHint="Abre os detalhes da vaga"
                  onPress={() => router.push({
                    pathname: '/(candidato)/empresa/[id]',
                    params: { id: String(vaga.id) },
                  })}
                >
                  <Text style={styles.companyName}>{vaga.titulo}</Text>
                  <Text style={styles.listaMeta}>
                    {vaga.empresa.nome} · {vaga.bairro.nome}
                  </Text>
                  <Text style={styles.listaMeta}>
                    {nomeArea(vaga.area)} · {formatarDistancia(vaga.distanciaKm)}
                  </Text>
                </TouchableOpacity>
              ))}
            </>
          )}
        </ScrollView>
      ) : (
        <View
          style={[
            styles.bottomOverlay,
            { bottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View style={styles.locateButtonWrapper}>
            <BotaoIcone
              icone="locate-outline"
              rotulo="Centralizar na minha localização"
              tamanho={21}
              onPress={centralizarLocalizacao}
              style={styles.locateButton}
            />
          </View>

          {loading && (
            <View style={styles.loadingCard} accessible accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#0b6643" />
              <Text style={styles.loadingText}>Carregando vagas...</Text>
            </View>
          )}

          {!loading && vagaSelecionada && (
            <View style={styles.companyCard}>
              <View style={styles.companyHeader}>
                {!fonteGrande && (
                  <View style={styles.avatarBox} importantForAccessibility="no-hide-descendants">
                    <Ionicons name="briefcase-outline" size={22} color="#92400e" />
                  </View>
                )}

                <View style={styles.companyInfo}>
                  <Text style={styles.companyName} numberOfLines={2}>
                    {vagaSelecionada.titulo}
                  </Text>

                  <Text style={styles.companyMeta} numberOfLines={2}>
                    {vagaSelecionada.empresa.nome} · {vagaSelecionada.bairro.nome}
                  </Text>
                </View>
              </View>

              <View style={styles.detailsInfo}>
                <View style={styles.infoItem}>
                  <Ionicons name="pricetag-outline" size={14} color="#6b7280" />
                  <Text style={styles.infoText}>
                    {nomeArea(vagaSelecionada.area)}
                  </Text>
                </View>

                <View style={styles.infoItem}>
                  <Ionicons name="location-outline" size={14} color="#6b7280" />
                  <Text style={styles.infoText}>
                    {formatarDistancia(vagaSelecionada.distanciaKm)}
                  </Text>
                </View>
              </View>

              {grupoSelecionado && grupoSelecionado.vagas.length > 1 && (
                <TouchableOpacity
                  style={styles.nextVacancyButton}
                  onPress={navegarVagaLocal}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="swap-horizontal-outline"
                    size={15}
                    color="#0b6643"
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                  />
                  <Text style={styles.nextVacancyText}>
                    Ver outra vaga neste local ({grupoSelecionado.vagas.length})
                  </Text>
                </TouchableOpacity>
              )}

              <Link
                href={{
                  pathname: '/(candidato)/empresa/[id]',
                  params: { id: String(vagaSelecionada.id) },
                }}
                asChild
              >
                <TouchableOpacity style={styles.detailsButton} accessibilityRole="button">
                  <Text style={styles.detailsButtonText}>
                    Detalhar vaga
                  </Text>
                </TouchableOpacity>
              </Link>
            </View>
          )}
        </View>
      )}

      <ModalFiltros
        visible={modalFiltrosVisible}
        onClose={() => setModalFiltrosVisible(false)}
        onApply={aplicarFiltros}
        atuais={filtros}
        iniciais={FILTROS_INICIAIS}
        contar={contarVagas}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e5ebe7',
  },
  containerLista: {
    backgroundColor: '#f8fafc',
  },
  rotuloOculto: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
  },
  alternador: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  alternadorItem: {
    flex: 1,
    borderRadius: 12,
    elevation: 2,
  },
  avisoTopo: {
    marginBottom: 0,
    marginTop: 4,
  },
  lista: {
    flex: 1,
  },
  listaConteudo: {
    padding: 16,
    gap: 12,
  },
  listaTitulo: {
    fontSize: 14,
    fontWeight: '700',
    color: Cores.textoSecundario,
  },
  listaItem: {
    minHeight: ALVO_MINIMO,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 4,
  },
  listaMeta: {
    fontSize: 13,
    color: Cores.textoSecundario,
  },
  topOverlay: {
    paddingTop: 4,
    paddingHorizontal: 16,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    minHeight: ALVO_MINIMO,
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 2,
    borderWidth: 1,
    borderColor: Cores.borda,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    minHeight: ALVO_MINIMO,
    fontSize: 14,
    color: '#111827',
  },
  filterButton: {
    borderRadius: 14,
    backgroundColor: '#e6f4ea',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  categoriesContainer: {
    paddingVertical: 12,
    gap: 8,
  },
  categoryChip: {
    elevation: 2,
  },
  mapMarker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: ALVO_MINIMO + 8,
    minHeight: ALVO_MINIMO,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 2,
    borderColor: '#0b6643',
    elevation: 4,
  },
  mapMarkerSelected: {
    backgroundColor: '#0b6643',
    borderColor: '#ffffff',
  },
  mapMarkerText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0b6643',
  },
  mapMarkerTextSelected: {
    color: '#ffffff',
  },
  bottomOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 10,
    elevation: 10,
  },
  locateButtonWrapper: {
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  locateButton: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 4,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    elevation: 5,
  },
  loadingText: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '600',
  },
  companyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  companyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#fef3c7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  companyInfo: {
    flex: 1,
  },
  companyName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 3,
  },
  companyMeta: {
    fontSize: 12,
    color: '#6b7280',
  },
  detailsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 12,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  infoText: {
    fontSize: 12,
    color: '#4b5563',
  },
  nextVacancyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: ALVO_MINIMO,
    paddingVertical: 9,
    paddingHorizontal: 8,
    marginBottom: 10,
    backgroundColor: '#e6f4ea',
    borderRadius: 10,
  },
  nextVacancyText: {
    flexShrink: 1,
    textAlign: 'center',
    color: '#0b6643',
    fontSize: 12,
    fontWeight: '600',
  },
  detailsButton: {
    backgroundColor: '#0b6643',
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailsButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
