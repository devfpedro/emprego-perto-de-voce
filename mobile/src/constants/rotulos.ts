/** Nomes em português dos valores gravados no banco. */
const ROTULOS: Record<string, string> = {
  alimentacao: 'Alimentação',
  comercio: 'Comércio',
  saude: 'Saúde',
  servicos_gerais: 'Serviços Gerais',
  educacao: 'Educação',
  clt: 'CLT',
  meio_periodo: 'Meio período',
  temporario: 'Temporário',
  estagio: 'Estágio',
  presencial: 'Presencial',
  hibrido: 'Híbrido',
  remoto: 'Remoto',
  integral: 'Integral',
  manha: 'Manhã',
  tarde: 'Tarde',
  noturno: 'Noturno',
  aberta: 'Aberta',
  pausada: 'Pausada',
  encerrada: 'Encerrada',
  cancelada: 'Cancelada',
  enviada: 'Enviada',
  em_analise: 'Em análise',
  curriculo_visto: 'Currículo visto',
  entrevista: 'Entrevista',
  rejeitada: 'Rejeitada',
};

/** Valores desconhecidos aparecem como vieram. */
export function rotuloDe(valor?: string | null) {
  if (!valor) return '';
  return ROTULOS[valor] ?? valor;
}
