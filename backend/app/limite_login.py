import math
import threading
import time

MAX_FALHAS = 5
JANELA_SEGUNDOS = 5 * 60


class LimiteLogin:
    """Falhas de login recentes por chave. Fica em memória: zera ao reiniciar."""

    def __init__(self, relogio=time.monotonic):
        self._relogio = relogio
        self._tentativas = {}
        self._trava = threading.Lock()

    def registrar(self, chave):
        """Conta uma tentativa. Se o limite já foi atingido, devolve a espera em segundos."""
        with self._trava:
            agora = self._relogio()
            self._descartar_antigas(agora)
            momentos = self._tentativas.setdefault(chave, [])
            if len(momentos) >= MAX_FALHAS:
                return math.ceil(momentos[0] + JANELA_SEGUNDOS - agora)
            momentos.append(agora)
            return None

    def desfazer(self, chave):
        """Retira a última tentativa, quando ela não chegou a ser avaliada."""
        with self._trava:
            momentos = self._tentativas.get(chave)
            if momentos:
                momentos.pop()

    def limpar(self, chave):
        with self._trava:
            self._tentativas.pop(chave, None)

    def _descartar_antigas(self, agora):
        for chave, momentos in list(self._tentativas.items()):
            recentes = [m for m in momentos if agora - m < JANELA_SEGUNDOS]
            if recentes:
                self._tentativas[chave] = recentes
            else:
                del self._tentativas[chave]
