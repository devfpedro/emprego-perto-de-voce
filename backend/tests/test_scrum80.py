import json
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent


def test_requirements_esta_em_utf8():
    bruto = (BACKEND / "requirements.txt").read_bytes()

    assert not bruto.startswith((b"\xff\xfe", b"\xfe\xff", b"\xef\xbb\xbf"))
    assert b"\x00" not in bruto
    linhas = bruto.decode("utf-8").split()
    assert linhas
    assert all("==" in linha for linha in linhas)


def test_exportacao_das_requisicoes_e_um_har():
    assert not (BACKEND / "postman-test").exists()
    conteudo = json.loads((BACKEND / "postman-test.har").read_text(encoding="utf-8"))

    assert conteudo["log"]["version"] == "1.2"
    assert conteudo["log"]["entries"]
