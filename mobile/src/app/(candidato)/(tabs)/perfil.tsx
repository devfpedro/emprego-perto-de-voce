import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, ApiService } from '../../../service/api';
import Aviso from '@/components/Aviso';
import BotaoIcone from '@/components/BotaoIcone';
import Campo, { Seletor } from '@/components/Campo';
import { useFocoNoErro } from '@/hooks/use-foco-erro';
import { ALVO_MINIMO, Cores, ESCALA_MAXIMA_FIXOS } from '@/constants/theme';

const AREAS = [
  { label: 'Alimentação', value: 'alimentacao' },
  { label: 'Comércio', value: 'comercio' },
  { label: 'Saúde', value: 'saude' },
  { label: 'Serviços Gerais', value: 'servicos_gerais' },
  { label: 'Educação', value: 'educacao' },
];

type Bairro = { id: number; nome: string };
type Cidade = { id: number; nome: string; bairros: Bairro[] };
type TipoSelecao = 'area' | 'cidade' | 'bairro';
type CampoEdicao = 'nome' | 'email' | 'telefone' | 'area' | 'bairro';
type DadosEdicao = {
  nome: string;
  email: string;
  telefone: string;
  areaInteresse: string;
  cidadeId: number | null;
  bairroId: number | null;
};

function formatarTelefone(telefone: string | number | null | undefined) {
  const numeros = String(telefone || '').replace(/\D/g, '').slice(0, 11);
  if (!numeros) return '';
  if (numeros.length <= 2) return `(${numeros}`;

  const ddd = numeros.slice(0, 2);
  const restante = numeros.slice(2);
  const tamanhoLocal = numeros.length === 11 ? 5 : 4;
  const parteInicial = restante.slice(0, tamanhoLocal);
  const parteFinal = restante.slice(tamanhoLocal);

  return `(${ddd}) ${parteInicial}${parteFinal ? `-${parteFinal}` : ''}`;
}

export default function PerfilScreen() {
  const router = useRouter();

  const [perfil, setPerfil] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [erroUpload, setErroUpload] = useState('');
  const [curriculo, setCurriculo] = useState<any>(null);
  const [localidades, setLocalidades] = useState<Cidade[]>([]);
  const [editando, setEditando] = useState(false);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);
  const [erroPerfil, setErroPerfil] = useState('');
  const [mensagemPerfil, setMensagemPerfil] = useState('');
  const [rascunho, setRascunho] = useState<DadosEdicao | null>(null);
  const [tipoSelecao, setTipoSelecao] = useState<TipoSelecao | null>(null);
  const [erroCampo, setErroCampo] = useState<{ campo: CampoEdicao; mensagem: string } | null>(null);
  const [erroCarga, setErroCarga] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [mensagemCurriculo, setMensagemCurriculo] = useState('');
  const [erroSair, setErroSair] = useState('');
  const { rolagem, medir, registrar, irPara } = useFocoNoErro();
  const fonteGrande = useWindowDimensions().fontScale >= 1.3;

  useFocusEffect(
    useCallback(() => {
      let telaAtiva = true;

      async function carregarPerfil() {
        const falhas: string[] = [];
        setLoading(true);
        setErroCarga('');

        try {
          const dadosSalvos = await AsyncStorage.getItem('@emprego_user_data');
          if (telaAtiva) {
            setPerfil(dadosSalvos ? JSON.parse(dadosSalvos) : null);
          }
        } catch {
          if (telaAtiva) setPerfil(null);
        }

        try {
          const respostaPerfil = await ApiService.get('/auth/perfil');
          if (telaAtiva) {
            setPerfil(respostaPerfil.data);
            await AsyncStorage.setItem(
              '@emprego_user_data',
              JSON.stringify(respostaPerfil.data),
            );
          }
        } catch (erro) {
          console.error('Erro ao atualizar perfil:', erro);
          falhas.push('seus dados');
        }

        try {
          const respostaLocalidades = await ApiService.get('/localidades');
          if (telaAtiva && Array.isArray(respostaLocalidades.data)) {
            setLocalidades(respostaLocalidades.data);
          }
        } catch (erro) {
          console.error('Erro ao consultar localidades:', erro);
          falhas.push('cidades e bairros');
        }

        try {
          const respostaCurriculo = await ApiService.get('/curriculos');
          if (telaAtiva) {
            setCurriculo(
              respostaCurriculo.data.temCurriculo
                ? {
                    nome: respostaCurriculo.data.nomeArquivo,
                    data: 'Enviado recentemente',
                  }
                : null,
            );
          }
        } catch (erro) {
          console.error('Erro ao consultar currículo:', erro);
          falhas.push('o currículo');
        } finally {
          if (telaAtiva) {
            setErroCarga(
              falhas.length
                ? `Não foi possível carregar: ${falhas.join(', ')}. Verifique sua conexão.`
                : '',
            );
            setLoading(false);
          }
        }
      }

      void carregarPerfil();

      return () => {
        telaAtiva = false;
      };
      // "Tentar de novo" muda a tentativa para repetir a carga.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tentativa]),
  );

  const cidadeAtual = localidades.find((cidade) => cidade.id === rascunho?.cidadeId);
  const bairrosDisponiveis = cidadeAtual?.bairros ?? [];
  const opcoesSelecao = tipoSelecao === 'area'
    ? AREAS
    : tipoSelecao === 'cidade'
      ? localidades.map((cidade) => ({ label: cidade.nome, value: cidade.id }))
      : tipoSelecao === 'bairro'
        ? bairrosDisponiveis.map((bairro) => ({ label: bairro.nome, value: bairro.id }))
        : [];

  function iniciarEdicao() {
    if (!perfil) return;
    const cidadeSalva = localidades.find((cidade) =>
      cidade.id === perfil.cidadeId || cidade.nome === perfil.cidade,
    );
    const bairroSalvo = cidadeSalva?.bairros.find((bairro) =>
      bairro.id === perfil.bairroId || bairro.nome === perfil.bairro,
    );

    setRascunho({
      nome: perfil.nome || '',
      email: perfil.email || '',
      telefone: formatarTelefone(perfil.telefone),
      areaInteresse: perfil.areaInteresse || '',
      cidadeId: cidadeSalva?.id ?? (Number(perfil.cidadeId) || null),
      bairroId: bairroSalvo?.id ?? (Number(perfil.bairroId) || null),
    });
    setErroPerfil('');
    setErroCampo(null);
    setMensagemPerfil('');
    setEditando(true);
  }

  function selecionarOpcao(valor: string | number) {
    if (!rascunho || !tipoSelecao) return;
    setErroCampo((atual) =>
      atual?.campo === (tipoSelecao === 'area' ? 'area' : 'bairro') ? null : atual,
    );

    if (tipoSelecao === 'area') {
      setRascunho({ ...rascunho, areaInteresse: String(valor) });
    } else if (tipoSelecao === 'cidade') {
      const cidade = localidades.find((item) => item.id === valor);
      setRascunho({
        ...rascunho,
        cidadeId: Number(valor),
        bairroId: cidade?.bairros[0]?.id ?? null,
      });
    } else {
      setRascunho({ ...rascunho, bairroId: Number(valor) });
    }

    setTipoSelecao(null);
  }

  function alterarTexto(campo: 'nome' | 'email' | 'telefone', valor: string) {
    if (!rascunho) return;
    setRascunho({ ...rascunho, [campo]: valor });
    setErroCampo((atual) => (atual?.campo === campo ? null : atual));
  }

  /** Mostra o erro junto do campo e leva o foco até ele. */
  function falhar(campo: CampoEdicao, mensagem: string) {
    setErroPerfil('');
    setErroCampo({ campo, mensagem });
    irPara(campo, 'formulario');
  }

  const erroDe = (campo: CampoEdicao) =>
    erroCampo?.campo === campo ? erroCampo.mensagem : undefined;

  async function salvarPerfil() {
    if (!rascunho || salvandoPerfil) return;

    const telefone = rascunho.telefone.replace(/\D/g, '');
    if (rascunho.nome.trim().length < 3) {
      falhar('nome', 'O nome deve conter no mínimo 3 caracteres.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rascunho.email.trim())) {
      falhar('email', 'Informe um e-mail válido.');
      return;
    }
    if (![10, 11].includes(telefone.length)) {
      falhar('telefone', 'Informe um telefone com DDD e 10 ou 11 dígitos.');
      return;
    }
    if (!rascunho.areaInteresse || !rascunho.bairroId) {
      falhar(
        rascunho.areaInteresse ? 'bairro' : 'area',
        'Selecione sua área de interesse, cidade e bairro.',
      );
      return;
    }

    try {
      setSalvandoPerfil(true);
      setErroPerfil('');
      setErroCampo(null);
      const resposta = await ApiService.put('/auth/perfil', {
        nome: rascunho.nome.trim(),
        email: rascunho.email.trim().toLowerCase(),
        telefone,
        areaInteresse: rascunho.areaInteresse,
        bairroId: rascunho.bairroId,
      });
      setPerfil(resposta.data);
      await AsyncStorage.setItem('@emprego_user_data', JSON.stringify(resposta.data));
      setRascunho(null);
      setEditando(false);
      setMensagemPerfil('Informações atualizadas com sucesso.');
    } catch (erro) {
      setErroPerfil(
        erro instanceof ApiError
          ? erro.message
          : 'Não foi possível atualizar o perfil. Verifique sua conexão e tente de novo.',
      );
    } finally {
      setSalvandoPerfil(false);
    }
  }

  function cancelarEdicao() {
    setRascunho(null);
    setEditando(false);
    setErroPerfil('');
    setErroCampo(null);
  }

  async function sair() {
    try {
      setErroSair('');
      await AsyncStorage.multiRemove([
        '@emprego_token',
        '@emprego_perfil',
        '@emprego_user_data',
      ]);

      router.replace('/(auth)/login' as any);
    } catch (erro) {
      console.error('Erro ao sair:', erro);
      setErroSair('Não foi possível sair da conta. Tente de novo.');
    }
  }

  async function selecionarPdf() {
    if (uploading) return;

    let enviandoArquivo = false;
    try {
      setErroUpload('');
      setMensagemCurriculo('');
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        setErroUpload('Seleção cancelada. Escolha um PDF para enviá-lo.');
        return;
      }

      const file = result.assets?.[0];
      if (!file?.uri || !file.name) {
        setErroUpload('Não foi possível acessar o arquivo selecionado. Tente escolher outro PDF.');
        return;
      }

      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setErroUpload('Arquivo inválido. Selecione um arquivo PDF.');
        return;
      }

      if (file.size != null && file.size > 5 * 1024 * 1024) {
        setErroUpload('Arquivo inválido. Envie um PDF de até 5 MB.');
        return;
      }

      setUploading(true);
      enviandoArquivo = true;
      await ApiService.uploadFile('/curriculos', file);
      setCurriculo({
        nome: file.name,
        data: 'Enviado recentemente',
      });
      setMensagemCurriculo('Currículo enviado com sucesso.');
    } catch (erro) {
      console.error(
        enviandoArquivo ? 'Erro ao enviar currículo:' : 'Erro ao selecionar currículo:',
        erro
      );
      setErroUpload(
        erro instanceof Error
          ? erro.message
          : enviandoArquivo
            ? 'Não foi possível enviar o currículo. Verifique a conexão e tente novamente.'
            : 'Não foi possível abrir o seletor de arquivos.'
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <BotaoIcone icone="arrow-back" rotulo="Voltar" onPress={() => router.back()} style={styles.backButton} />

        <Text style={styles.headerTitle} accessibilityRole="header">Meu perfil</Text>
      </View>

      <ScrollView
        ref={rolagem}
        style={styles.scroll}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        <Aviso mensagem={loading ? '' : erroCarga} onAcao={() => setTentativa((n) => n + 1)} />

        {loading ? (
          <Text style={styles.infoValue}>Carregando perfil...</Text>
        ) : perfil ? (
          <>
            <View
              style={styles.userCard}
              accessible
              accessibilityLabel={`${perfil.nome || 'Nome não informado'}, ${perfil.email || 'E-mail não informado'}`}
            >
              {!fonteGrande && (
                <View style={styles.avatarBox}>
                  <Text style={styles.avatarText} maxFontSizeMultiplier={ESCALA_MAXIMA_FIXOS}>
                    {perfil.nome ? perfil.nome.slice(0, 2).toUpperCase() : 'US'}
                  </Text>
                </View>
              )}

              <View style={styles.userInfo}>
                <Text style={styles.userName}>
                  {perfil.nome || 'Nome não informado'}
                </Text>
                <Text style={styles.userEmail}>
                  {perfil.email || 'E-mail não informado'}
                </Text>
              </View>
            </View>

            {editando && rascunho ? (
              <View style={styles.infoCard} onLayout={medir('formulario')}>
                <Text style={styles.formTitle} accessibilityRole="header">Editar informações</Text>

                <View onLayout={medir('nome')}>
                  <Campo
                    ref={registrar('nome')}
                    rotulo="Nome completo"
                    erro={erroDe('nome')}
                    value={rascunho.nome}
                    onChangeText={(nome) => alterarTexto('nome', nome)}
                    placeholder="Seu nome completo"
                    autoCapitalize="words"
                  />
                </View>

                <View onLayout={medir('email')}>
                  <Campo
                    ref={registrar('email')}
                    rotulo="E-mail"
                    erro={erroDe('email')}
                    value={rascunho.email}
                    onChangeText={(email) => alterarTexto('email', email)}
                    placeholder="voce@email.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>

                <View onLayout={medir('telefone')}>
                  <Campo
                    ref={registrar('telefone')}
                    rotulo="Telefone"
                    erro={erroDe('telefone')}
                    value={rascunho.telefone}
                    onChangeText={(telefone) => alterarTexto('telefone', formatarTelefone(telefone))}
                    placeholder="(83) 90000-0000"
                    keyboardType="phone-pad"
                  />
                </View>

                <View onLayout={medir('area')}>
                  <Seletor
                    ref={registrar('area')}
                    rotulo="Área de interesse"
                    erro={erroDe('area')}
                    valor={AREAS.find((area) => area.value === rascunho.areaInteresse)?.label}
                    placeholder="Selecione uma área"
                    onPress={() => setTipoSelecao('area')}
                  />
                </View>

                <Seletor
                  rotulo="Cidade"
                  valor={cidadeAtual?.nome || perfil.cidade}
                  placeholder="Selecione uma cidade"
                  disabled={localidades.length === 0}
                  onPress={() => setTipoSelecao('cidade')}
                />

                <View onLayout={medir('bairro')}>
                  <Seletor
                    ref={registrar('bairro')}
                    rotulo="Bairro"
                    erro={erroDe('bairro')}
                    valor={bairrosDisponiveis.find((bairro) => bairro.id === rascunho.bairroId)?.nome ||
                      perfil.bairro}
                    placeholder="Selecione um bairro"
                    disabled={!rascunho.cidadeId || bairrosDisponiveis.length === 0}
                    onPress={() => setTipoSelecao('bairro')}
                  />
                </View>

                <Aviso mensagem={erroPerfil} />

                <TouchableOpacity
                  style={[styles.solidButton, salvandoPerfil && styles.buttonDisabled]}
                  onPress={salvarPerfil}
                  disabled={salvandoPerfil}
                  accessibilityRole="button"
                  accessibilityLabel={salvandoPerfil ? 'Salvando informações' : 'Salvar informações'}
                  accessibilityState={{ disabled: salvandoPerfil, busy: salvandoPerfil }}
                >
                  {salvandoPerfil ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.solidButtonText}>Salvar informações</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelEditButton}
                  onPress={cancelarEdicao}
                  disabled={salvandoPerfil}
                  accessibilityRole="button"
                >
                  <Text style={styles.cancelEditText}>Cancelar edição</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.infoCard}>
                {[
                  {
                    rotulo: 'Telefone',
                    valor: formatarTelefone(perfil.telefone) || 'Não informado',
                  },
                  {
                    rotulo: 'Área de interesse',
                    valor: AREAS.find((area) => area.value === perfil.areaInteresse)?.label ||
                      perfil.areaInteresse || 'Não informado',
                  },
                  {
                    rotulo: 'Região cadastrada (cidade e bairro)',
                    valor: [perfil.cidade, perfil.bairro].filter(Boolean).join(' · ') ||
                      'Não informado',
                  },
                ].map((item) => (
                  <View
                    key={item.rotulo}
                    style={styles.infoGroup}
                    accessible
                    accessibilityLabel={`${item.rotulo}: ${item.valor}`}
                  >
                    <Text style={styles.infoLabel}>{item.rotulo}</Text>
                    <Text style={styles.infoValue}>{item.valor}</Text>
                  </View>
                ))}

                <TouchableOpacity style={styles.solidButton} onPress={iniciarEdicao} accessibilityRole="button">
                  <Text style={styles.solidButtonText}>Editar informações</Text>
                </TouchableOpacity>
              </View>
            )}
            <Aviso tipo="sucesso" mensagem={mensagemPerfil} style={styles.avisoSucesso} />
          </>
        ) : (
          <Text style={styles.infoValue}>
            Não foi possível carregar os dados do perfil.
          </Text>
        )}


        <Text style={styles.sectionTitle} accessibilityRole="header">Currículo (PDF, até 5 MB)</Text>

        <View style={styles.curriculoCard}>

          <Aviso mensagem={erroUpload} />
          <Aviso tipo="sucesso" mensagem={mensagemCurriculo} />

          {curriculo && !uploading ? (
            <>
              <View style={styles.fileRow}>
                <Ionicons
                  name="document-text-outline"
                  size={24}
                  color="#0b6643"
                  importantForAccessibility="no-hide-descendants"
                  accessibilityElementsHidden
                />
                <View style={styles.fileInfo}>
                  <Text style={styles.fileName}>{curriculo.nome}</Text>
                  <Text style={styles.fileDate}>
                    {curriculo.data || 'Enviado recentemente'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.outlineButton}
                onPress={selecionarPdf}
                accessibilityRole="button"
              >
                <Text style={styles.outlineButtonText}>Substituir PDF</Text>
              </TouchableOpacity>
            </>
          ) : uploading ? (
            <>
              <View
                style={styles.fileRow}
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel="Enviando currículo"
                accessibilityLiveRegion="polite"
              >
                <ActivityIndicator size="small" color="#0b6643" />
                <View style={styles.fileInfo}>
                  <Text style={styles.fileName}>curriculo.pdf</Text>
                  <Text style={styles.fileDate}>Enviando...</Text>
                </View>
              </View>
            </>
          ) : (
            <TouchableOpacity
              style={styles.solidButton}
              onPress={selecionarPdf}
              accessibilityRole="button"
            >
              <Text style={styles.solidButtonText}>Enviar PDF</Text>
            </TouchableOpacity>
          )}
        </View>

        <Aviso mensagem={erroSair} style={styles.avisoSair} />
        <TouchableOpacity
          style={styles.logoutContainer}
          onPress={sair}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Text style={styles.logoutText}>Sair</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal
        visible={tipoSelecao !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setTipoSelecao(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} accessibilityRole="header">
                {tipoSelecao === 'area'
                  ? 'Selecione uma área'
                  : tipoSelecao === 'cidade'
                    ? 'Selecione uma cidade'
                    : 'Selecione um bairro'}
              </Text>
              <BotaoIcone icone="close" rotulo="Fechar" tamanho={24} onPress={() => setTipoSelecao(null)} />
            </View>
            <ScrollView>
              {opcoesSelecao.map((opcao) => {
                const marcada = opcao.value === (tipoSelecao === 'area'
                  ? rascunho?.areaInteresse
                  : tipoSelecao === 'cidade'
                    ? rascunho?.cidadeId
                    : rascunho?.bairroId);

                return (
                  <TouchableOpacity
                    key={opcao.value}
                    style={styles.option}
                    onPress={() => selecionarOpcao(opcao.value)}
                    accessibilityRole="radio"
                    accessibilityLabel={opcao.label}
                    accessibilityState={{ checked: marcada }}
                  >
                    <Text style={styles.optionText}>{opcao.label}</Text>
                    {marcada && (
                      <Ionicons
                        name="checkmark"
                        size={20}
                        color={Cores.primaria}
                        importantForAccessibility="no-hide-descendants"
                        accessibilityElementsHidden
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
              {opcoesSelecao.length === 0 ? (
                <Text style={styles.emptyOptions}>Nenhuma opção disponível.</Text>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  backButton: {
    backgroundColor: '#f8fafc',
    marginBottom: 8,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },
  scroll: {
    flex: 1,
  },
  scrollBody: {
    padding: 20,
    paddingBottom: 28,
  },
  userCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#e6f4ea',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0b6643',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
  },
  userEmail: {
    fontSize: 12,
    color: '#6b7280',
  },
  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  infoGroup: {
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 11,
    color: Cores.textoSuave,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  cancelEditButton: {
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  cancelEditText: {
    color: '#64748b',
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  modalContent: {
    maxHeight: '80%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  option: {
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  optionText: {
    flex: 1,
    color: '#111827',
    fontSize: 14,
  },
  emptyOptions: {
    color: '#64748b',
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  curriculoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  fileInfo: {
    marginLeft: 10,
    flex: 1,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
  },
  fileDate: {
    fontSize: 11,
    color: '#6b7280',
  },
  outlineButton: {
    borderWidth: 1,
    borderColor: Cores.borda,
    minHeight: ALVO_MINIMO,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  outlineButtonText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '600',
  },
  solidButton: {
    backgroundColor: '#0b6643',
    minHeight: ALVO_MINIMO,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  solidButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  avisoSucesso: {
    marginTop: -12,
  },
  avisoSair: {
    marginTop: 24,
    marginBottom: 0,
  },
  logoutContainer: {
    backgroundColor: '#b91c1c',
    minHeight: ALVO_MINIMO,
    paddingVertical: 8,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  logoutText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
