/**
 * Converte o salário digitado em pt-BR ("1500", "1.500", "1.500,50") para número.
 * Vazio, zero, negativo ou texto inválido devolvem null: quem chama decide se
 * vazio significa "sem salário".
 */
export function converterSalario(valor: string) {
  const texto = valor.trim();
  const comMilhar = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(texto);

  if (!comMilhar && !/^\d+([.,]\d{1,2})?$/.test(texto)) {
    return null;
  }

  const numero = Number(
    (comMilhar ? texto.replace(/\./g, '') : texto).replace(',', '.')
  );

  return numero > 0 ? numero : null;
}

/** Valor para exibição: "R$ 1.500,00". O espaço não separável mantém "R$" junto do valor. */
export function formatarMoeda(valor: number | string) {
  const numero = Number(valor).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return `R$\u00a0${numero}`;
}
