
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiService } from '../../../service/api';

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

  useFocusEffect(
    useCallback(() => {
      let telaAtiva = true;

      async function carregarPerfil() {
        setLoading(true);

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
        }

        try {
          const respostaLocalidades = await ApiService.get('/localidades');
          if (telaAtiva && Array.isArray(respostaLocalidades.data)) {
            setLocalidades(respostaLocalidades.data);
          }
        } catch (erro) {
          console.error('Erro ao consultar localidades:', erro);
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
        } finally {
          if (telaAtiva) setLoading(false);
        }
      }

      void carregarPerfil();

      return () => {
        telaAtiva = false;
      };
    }, []),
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
    setMensagemPerfil('');
    setEditando(true);
  }

  function selecionarOpcao(valor: string | number) {
    if (!rascunho || !tipoSelecao) return;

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

  async function salvarPerfil() {
    if (!rascunho || salvandoPerfil) return;

    const telefone = rascunho.telefone.replace(/\D/g, '');
    if (rascunho.nome.trim().length < 3) {
      setErroPerfil('O nome deve conter no mínimo 3 caracteres.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rascunho.email.trim())) {
      setErroPerfil('Informe um e-mail válido.');
      return;
    }
    if (![10, 11].includes(telefone.length)) {
      setErroPerfil('Informe um telefone com DDD e 10 ou 11 dígitos.');
      return;
    }
    if (!rascunho.areaInteresse || !rascunho.bairroId) {
      setErroPerfil('Selecione sua área de interesse, cidade e bairro.');
      return;
    }

    try {
      setSalvandoPerfil(true);
      setErroPerfil('');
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
        erro instanceof Error ? erro.message : 'Não foi possível atualizar o perfil.',
      );
    } finally {
      setSalvandoPerfil(false);
    }
  }

  function cancelarEdicao() {
    setRascunho(null);
    setEditando(false);
    setErroPerfil('');
  }

  async function sair() {
    try {
      await AsyncStorage.multiRemove([
        '@emprego_token',
        '@emprego_perfil',
        '@emprego_user_data',
      ]);

      router.replace('/(auth)/login' as any);
    } catch (erro) {
      console.error('Erro ao sair:', erro);
    }
  }

  async function selecionarPdf() {
    if (uploading) return;

    let enviandoArquivo = false;
    try {
      setErroUpload('');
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
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={20} color="#111827" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Meu perfil</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <Text style={styles.infoValue}>Carregando perfil...</Text>
        ) : perfil ? (
          <>
            <View style={styles.userCard}>
              <View style={styles.avatarBox}>
                <Text style={styles.avatarText}>
                  {perfil.nome ? perfil.nome.slice(0, 2).toUpperCase() : 'US'}
                </Text>
              </View>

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
              <View style={styles.infoCard}>
                <Text style={styles.formTitle}>Editar informações</Text>

                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>Nome completo</Text>
                  <TextInput
                    style={styles.input}
                    value={rascunho.nome}
                    onChangeText={(nome) => setRascunho({ ...rascunho, nome })}
                    placeholder="Seu nome completo"
                    autoCapitalize="words"
                  />
                </View>

                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>E-mail</Text>
                  <TextInput
                    style={styles.input}
                    value={rascunho.email}
                    onChangeText={(email) => setRascunho({ ...rascunho, email })}
                    placeholder="voce@email.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>

                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>Telefone</Text>
                  <TextInput
                    style={styles.input}
                    value={rascunho.telefone}
                    onChangeText={(telefone) =>
                      setRascunho({ ...rascunho, telefone: formatarTelefone(telefone) })
                    }
                    placeholder="(83) 90000-0000"
                    keyboardType="phone-pad"
                  />
                </View>

                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>Área de interesse</Text>
                  <TouchableOpacity
                    style={styles.select}
                    onPress={() => setTipoSelecao('area')}
                  >
                    <Text style={rascunho.areaInteresse ? styles.selectText : styles.placeholder}>
                      {AREAS.find((area) => area.value === rascunho.areaInteresse)?.label ||
                        'Selecione uma área'}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#64748b" />
                  </TouchableOpacity>
                </View>

                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>Cidade</Text>
                  <TouchableOpacity
                    style={styles.select}
                    disabled={localidades.length === 0}
                    onPress={() => setTipoSelecao('cidade')}
                  >
                    <Text style={cidadeAtual ? styles.selectText : styles.placeholder}>
                      {cidadeAtual?.nome || perfil.cidade || 'Selecione uma cidade'}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#64748b" />
                  </TouchableOpacity>
                </View>

                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>Bairro</Text>
                  <TouchableOpacity
                    style={styles.select}
                    disabled={!rascunho.cidadeId || bairrosDisponiveis.length === 0}
                    onPress={() => setTipoSelecao('bairro')}
                  >
                    <Text
                      style={rascunho.bairroId ? styles.selectText : styles.placeholder}
                    >
                      {bairrosDisponiveis.find((bairro) => bairro.id === rascunho.bairroId)?.nome ||
                        perfil.bairro || 'Selecione um bairro'}
                    </Text>
                    <Ionicons name="chevron-down" size={20} color="#64748b" />
                  </TouchableOpacity>
                </View>

                {erroPerfil ? (
                  <View style={styles.errorBanner}>
                    <Text style={styles.errorBannerText}>{erroPerfil}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={[styles.solidButton, salvandoPerfil && styles.buttonDisabled]}
                  onPress={salvarPerfil}
                  disabled={salvandoPerfil}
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
                >
                  <Text style={styles.cancelEditText}>Cancelar edição</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.infoCard}>
                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>Telefone</Text>
                  <Text style={styles.infoValue}>
                    {formatarTelefone(perfil.telefone) || 'Não informado'}
                  </Text>
                </View>

                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>Área de interesse</Text>
                  <Text style={styles.infoValue}>
                    {AREAS.find((area) => area.value === perfil.areaInteresse)?.label ||
                      perfil.areaInteresse || 'Não informado'}
                  </Text>
                </View>

                <View style={styles.infoGroup}>
                  <Text style={styles.infoLabel}>
                    Região cadastrada (cidade e bairro)
                  </Text>
                  <Text style={styles.infoValue}>
                    {[perfil.cidade, perfil.bairro].filter(Boolean).join(' · ') ||
                      'Não informado'}
                  </Text>
                </View>

                <TouchableOpacity style={styles.solidButton} onPress={iniciarEdicao}>
                  <Text style={styles.solidButtonText}>Editar informações</Text>
                </TouchableOpacity>
              </View>
            )}
            {mensagemPerfil ? (
              <Text style={styles.successMessage}>{mensagemPerfil}</Text>
            ) : null}
          </>
        ) : (
          <Text style={styles.infoValue}>
            Não foi possível carregar os dados do perfil.
          </Text>
        )}


        <Text style={styles.sectionTitle}>Currículo (PDF, até 5 MB)</Text>

        <View style={styles.curriculoCard}>

          {erroUpload ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{erroUpload}</Text>
            </View>
          ) : null}

          {curriculo && !uploading ? (
            <>
              <View style={styles.fileRow}>
                <Ionicons
                  name="document-text-outline"
                  size={24}
                  color="#0b6643"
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
              >
                <Text style={styles.outlineButtonText}>Substituir PDF</Text>
              </TouchableOpacity>
            </>
          ) : uploading ? (
            <>
              <View style={styles.fileRow}>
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
            >
              <Text style={styles.solidButtonText}>Enviar PDF</Text>
            </TouchableOpacity>
          )}
        </View>

<TouchableOpacity
  style={styles.logoutContainer}
  onPress={sair}
  activeOpacity={0.8}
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
              <Text style={styles.modalTitle}>
                {tipoSelecao === 'area'
                  ? 'Selecione uma área'
                  : tipoSelecao === 'cidade'
                    ? 'Selecione uma cidade'
                    : 'Selecione um bairro'}
              </Text>
              <TouchableOpacity onPress={() => setTipoSelecao(null)}>
                <Ionicons name="close" size={24} color="#111827" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {opcoesSelecao.map((opcao) => (
                <TouchableOpacity
                  key={opcao.value}
                  style={styles.option}
                  onPress={() => selecionarOpcao(opcao.value)}
                >
                  <Text style={styles.optionText}>{opcao.label}</Text>
                </TouchableOpacity>
              ))}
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
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f8fafc',
    justifyContent: 'center',
    alignItems: 'center',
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
    color: '#9ca3af',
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
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    color: '#111827',
    fontSize: 14,
    backgroundColor: '#ffffff',
  },
  select: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
  },
  selectText: {
    color: '#111827',
    fontSize: 14,
  },
  placeholder: {
    color: '#9ca3af',
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  cancelEditButton: {
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  cancelEditText: {
    color: '#64748b',
    fontSize: 14,
    fontWeight: '600',
  },
  successMessage: {
    color: '#0b6643',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: -12,
    marginBottom: 16,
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
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  option: {
    minHeight: 48,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  optionText: {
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
  errorBanner: {
    backgroundColor: '#fee2e2',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  errorBannerText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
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
    borderColor: '#e2e8f0',
    height: 44,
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
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  solidButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  logoutContainer: {
    backgroundColor: '#b91c1c',
    height: 48,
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
