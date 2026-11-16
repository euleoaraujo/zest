/**
 * Utilitários de máscaras e formatações para inputs de formulários do sistema.
 */

/**
 * Máscara para moeda brasileira (centavos como base de digitação fluida).
 * Ex: Digitar "500000" -> "5.000,00"
 * Passar number 5000 -> "5.000,00"
 */
export function maskCurrency(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';

  if (typeof value === 'number') {
    if (isNaN(value) || value <= 0) return '';
    return value.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  const digitsOnly = String(value).replace(/\D/g, '');
  if (!digitsOnly) return '';

  const cents = parseInt(digitsOnly, 10);
  if (isNaN(cents) || cents === 0) return '';

  const amount = cents / 100;
  return amount.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Extrai o valor numérico (float) de uma string monetária formatada.
 * Ex: "5.000,00" -> 5000.00 | "150,50" -> 150.50
 */
export function unmaskCurrency(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return isNaN(value) ? 0 : value;

  const digitsOnly = String(value).replace(/\D/g, '');
  if (!digitsOnly) return 0;

  const cents = parseInt(digitsOnly, 10);
  return isNaN(cents) ? 0 : cents / 100;
}

/**
 * Máscara para CPF brasileiro: 000.000.000-00
 */
export function maskCPF(value: string | null | undefined): string {
  if (!value) return '';
  const digits = String(value).replace(/\D/g, '').slice(0, 11);

  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return digits.replace(/(\d{3})(\d+)/, '$1.$2');
  if (digits.length <= 9) return digits.replace(/(\d{3})(\d{3})(\d+)/, '$1.$2.$3');
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
}

/**
 * Máscara para Telefone / Celular brasileiro: (00) 00000-0000 ou (00) 0000-0000
 */
export function maskPhone(value: string | null | undefined): string {
  if (!value) return '';
  const digits = String(value).replace(/\D/g, '').slice(0, 11);

  if (digits.length <= 2) return digits.length > 0 ? `(${digits}` : '';
  if (digits.length <= 6) return digits.replace(/(\d{2})(\d+)/, '($1) $2');
  if (digits.length <= 10) return digits.replace(/(\d{2})(\d{4})(\d+)/, '($1) $2-$3');
  return digits.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
}

/**
 * Capitaliza as iniciais de nomes e profissões.
 * Ex: "analista financeiro" -> "Analista Financeiro"
 */
export function maskCapitalize(value: string | null | undefined): string {
  if (!value) return '';
  return String(value).replace(/(?:^|\s)\S/g, (char) => char.toUpperCase());
}
