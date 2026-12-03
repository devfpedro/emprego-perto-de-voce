import { useCallback, useRef } from 'react';
import { AccessibilityInfo, LayoutChangeEvent, ScrollView } from 'react-native';

/**
 * Leva o usuário ao primeiro campo com erro: rola até ele e move o foco
 * (teclado nos campos de texto, leitor de tela nos demais).
 */
export function useFocoNoErro() {
  const rolagem = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const posicoes = useRef<Record<string, number>>({});
  const alvos = useRef<Record<string, any>>({});

  /** Use no View que envolve o campo, filho direto do conteúdo rolável. */
  const medir = useCallback(
    (campo: string) => (evento: LayoutChangeEvent) => {
      posicoes.current[campo] = evento.nativeEvent.layout.y;
    },
    [],
  );

  const registrar = useCallback(
    (campo: string) => (elemento: any) => {
      alvos.current[campo] = elemento;
    },
    [],
  );

  /** `dentroDe`: bloco medido que envolve o campo, quando ele não é filho direto. */
  const irPara = useCallback((campo: string, dentroDe?: string) => {
    // Espera as mensagens serem redesenhadas: erros que somem ou aparecem
    // mudam a posição dos campos.
    setTimeout(() => {
      const y = posicoes.current[campo];
      if (y !== undefined) {
        const base = dentroDe ? posicoes.current[dentroDe] ?? 0 : 0;
        rolagem.current?.scrollTo({ y: Math.max(base + y - 24, 0), animated: true });
      }

      const alvo = alvos.current[campo];
      if (!alvo) return;

      if (typeof alvo.isFocused === 'function') {
        alvo.focus();
      } else {
        AccessibilityInfo.sendAccessibilityEvent(alvo, 'focus');
      }
    }, 300);
  }, []);

  return { rolagem, medir, registrar, irPara };
}
