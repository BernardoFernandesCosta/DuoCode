import json
from pathlib import Path

OUT_FILE = Path(__file__).resolve().parent.parent / "data" / "exercises.json"

TRACKS = [
    {
        "id": "trilha_1_fundamentos",
        "order": 1,
        "title": "1. Fundamentos & Variáveis",
        "description": "Tipos primitivos, entrada/saída, operadores aritméticos e strings.",
        "icon": "🐍",
    },
    {
        "id": "trilha_2_condicionais",
        "order": 2,
        "title": "2. Decisão & Lógica",
        "description": "Operadores relacionais, lógicos, if, elif e else.",
        "icon": "🧭",
    },
    {
        "id": "trilha_3_repeticao",
        "order": 3,
        "title": "3. Laços de Repetição",
        "description": "Estruturas for, while, range, contadores e acumuladores.",
        "icon": "🔁",
    },
    {
        "id": "trilha_4_estruturas",
        "order": 4,
        "title": "4. Listas & Dicionários",
        "description": "Coleções, índices, fatiamento, métodos e compreensão de listas.",
        "icon": "📦",
    },
    {
        "id": "trilha_5_funcoes",
        "order": 5,
        "title": "5. Funções & Algoritmos",
        "description": "Definição de funções, parâmetros, return, recursão e desafios.",
        "icon": "⚡",
    },
]


def mc(ex_id: str, track_id: str, question: str, opts: list[str], correct_idx: int) -> dict:
    letters = ["A", "B", "C", "D"]
    return {
        "id": ex_id,
        "track_id": track_id,
        "type": "multiple_choice",
        "question": question,
        "options": [{"id": letters[i], "text": opts[i]} for i in range(4)],
        "correct_answer": letters[correct_idx],
    }


def code_ex(ex_id: str, track_id: str, title: str, question: str, starter: str, cases: list[tuple[str, str]]) -> dict:
    return {
        "id": ex_id,
        "track_id": track_id,
        "type": "code",
        "title": title,
        "question": question,
        "starter_code": starter,
        "test_cases": [{"input": inp, "expected_output": out} for inp, out in cases],
    }


def build_all() -> list[dict]:
    exercises = []

    # =========================================================
    # TRILHA 1: FUNDAMENTOS (60 MC + 40 CODE = 100)
    # =========================================================
    t1 = "trilha_1_fundamentos"
    for i in range(1, 21):
        a, b = i * 3 + 2, (i % 5) + 2
        exercises.append(mc(
            f"{t1}_mc_{i:03d}", t1,
            f"Qual é a saída do código: print({a} // {b})?",
            [str(a // b), str(round(a / b, 2)), str(a % b), str(a * b)], 0
        ))
    for i in range(21, 41):
        a, b = i + 10, (i % 6) + 3
        exercises.append(mc(
            f"{t1}_mc_{i:03d}", t1,
            f"Qual é o resto da divisão em: print({a} % {b})?",
            [str(a // b), str(a % b), str(b), "0" if a % b != 0 else "1"], 1
        ))
    words = ["Python", "DuoCode", "Algoritmo", "Variavel", "Sistema", "Programa", "Memoria", "Compilar", "Terminal", "Funcao",
             "String", "Inteiro", "Flutuante", "Booleano", "Entrada", "Saida", "Codigo", "Sintaxe", "Objeto", "Modulo"]
    for idx, w in enumerate(words, start=41):
        exercises.append(mc(
            f"{t1}_mc_{idx:03d}", t1,
            f"Qual é o resultado de len('{w}')?",
            [str(len(w) - 1), str(len(w) + 1), str(len(w)), "Erro"], 2
        ))

    for i in range(1, 21):
        k = i + 1
        exercises.append(code_ex(
            f"{t1}_code_{i:03d}", t1,
            f"Multiplicar por {k}",
            f"Leia um número inteiro e imprima o resultado dele multiplicado por {k}.",
            "n = int(input())\n# Imprima o resultado abaixo\n",
            [("3\n", str(3 * k)), ("10\n", str(10 * k)), ("0\n", "0")]
        ))
    for i in range(21, 41):
        add = i - 15
        exercises.append(code_ex(
            f"{t1}_code_{i:03d}", t1,
            f"Soma com constante +{add}",
            f"Leia dois números inteiros e imprima a soma deles somada com {add}.",
            "a = int(input())\nb = int(input())\n# Escreva sua solução\n",
            [("1\n2\n", str(3 + add)), ("10\n5\n", str(15 + add)), ("-2\n2\n", str(add))]
        ))

    # =========================================================
    # TRILHA 2: CONDICIONAIS (60 MC + 40 CODE = 100)
    # =========================================================
    t2 = "trilha_2_condicionais"
    for i in range(1, 31):
        x, y = i * 2, i + 10
        ans = "Maior" if x > y else "Menor ou igual"
        exercises.append(mc(
            f"{t2}_mc_{i:03d}", t2,
            f"Dado x = {x} e y = {y}, o que imprime: print('Maior' if x > y else 'Menor ou igual')?",
            ["Maior", "Menor ou igual", "True", "False"],
            0 if ans == "Maior" else 1
        ))
    for i in range(31, 61):
        n = i * 3
        is_even = (n % 2 == 0)
        exercises.append(mc(
            f"{t2}_mc_{i:03d}", t2,
            f"Qual é o valor booleano da expressão: ({n} % 2 == 0) and ({n} > 100)?",
            ["True", "False", "None", "SyntaxError"],
            0 if (is_even and n > 100) else 1
        ))

    for i in range(1, 21):
        lim = i * 5
        exercises.append(code_ex(
            f"{t2}_code_{i:03d}", t2,
            f"Comparar com {lim}",
            f"Leia um inteiro. Imprima 'ACIMA' se for estritamente maior que {lim}, ou 'OK' caso contrário.",
            "n = int(input())\n",
            [(f"{lim + 1}\n", "ACIMA"), (f"{lim}\n", "OK"), (f"{lim - 5}\n", "OK")]
        ))
    for i in range(21, 41):
        div = (i % 7) + 2
        exercises.append(code_ex(
            f"{t2}_code_{i:03d}", t2,
            f"Múltiplo de {div}",
            f"Leia um inteiro e imprima 'SIM' se ele for divisível por {div}, senão imprima 'NAO'.",
            "n = int(input())\n",
            [(f"{div * 3}\n", "SIM"), (f"{div * 3 + 1}\n", "NAO"), ("0\n", "SIM")]
        ))

    # =========================================================
    # TRILHA 3: LAÇOS DE REPETIÇÃO (60 MC + 40 CODE = 100)
    # =========================================================
    t3 = "trilha_3_repeticao"
    for i in range(1, 31):
        stop = (i % 8) + 3
        exercises.append(mc(
            f"{t3}_mc_{i:03d}", t3,
            f"Quantas vezes o laço 'for i in range({stop}):' será executado?",
            [str(stop - 1), str(stop), str(stop + 1), "Infinitas vezes"], 1
        ))
    for i in range(31, 61):
        n = (i % 7) + 3
        total = sum(range(n))
        exercises.append(mc(
            f"{t3}_mc_{i:03d}", t3,
            f"Qual é o resultado de sum(range({n}))?",
            [str(total), str(total + n), str(n), str(total - 1)], 0
        ))

    for i in range(1, 21):
        mult = (i % 6) + 2
        exercises.append(code_ex(
            f"{t3}_code_{i:03d}", t3,
            f"Soma de 1 até N (peso {mult})",
            f"Leia um inteiro N e imprima a soma de todos os inteiros de 1 até N multiplicada por {mult}.",
            "n = int(input())\n",
            [("3\n", str(6 * mult)), ("5\n", str(15 * mult)), ("1\n", str(1 * mult))]
        ))
    for i in range(21, 41):
        step = (i % 4) + 2
        exercises.append(code_ex(
            f"{t3}_code_{i:03d}", t3,
            f"Contar múltiplos de {step} até N",
            f"Leia um inteiro N e imprima quantos números de 1 até N são divisíveis por {step}.",
            "n = int(input())\n",
            [(f"{step * 4}\n", "4"), (f"{step * 2 + 1}\n", "2"), ("1\n", "0")]
        ))

    # =========================================================
    # TRILHA 4: LISTAS & DICIONÁRIOS (60 MC + 40 CODE = 100)
    # =========================================================
    t4 = "trilha_4_estruturas"
    for i in range(1, 31):
        lst = [i, i + 2, i + 4, i + 6, i + 8]
        idx = i % 5
        exercises.append(mc(
            f"{t4}_mc_{i:03d}", t4,
            f"Dada a lista v = {lst}, qual é o valor de v[{idx}]?",
            [str(lst[idx]), str(lst[(idx + 1) % 5]), str(len(lst)), "IndexError"], 0
        ))
    for i in range(31, 61):
        lst = [2, 4, 6, 8, 10]
        k = (i % 4) + 1
        exercises.append(mc(
            f"{t4}_mc_{i:03d}", t4,
            f"Qual é a saída de len({lst}[:{k}])?",
            [str(k), str(5 - k), "5", "0"], 0
        ))

    for i in range(1, 21):
        offset = i
        exercises.append(code_ex(
            f"{t4}_code_{i:03d}", t4,
            f"Maior elemento + {offset}",
            f"Leia N, depois leia N inteiros (um por linha) e imprima o maior deles somado com {offset}.",
            "n = int(input())\nnums = [int(input()) for _ in range(n)]\n",
            [(f"3\n4\n9\n2\n", str(9 + offset)), (f"2\n-5\n-1\n", str(-1 + offset))]
        ))
    for i in range(21, 41):
        factor = (i % 5) + 2
        exercises.append(code_ex(
            f"{t4}_code_{i:03d}", t4,
            f"Soma dos pares x{factor}",
            f"Leia N, depois leia N inteiros e imprima a soma apenas dos números pares multiplicada por {factor}.",
            "n = int(input())\nnums = [int(input()) for _ in range(n)]\n",
            [(f"4\n1\n2\n3\n4\n", str(6 * factor)), (f"3\n1\n3\n5\n", "0")]
        ))

    # =========================================================
    # TRILHA 5: FUNÇÕES & ALGORITMOS (60 MC + 40 CODE = 100)
    # =========================================================
    t5 = "trilha_5_funcoes"
    for i in range(1, 31):
        a, b = i + 1, i + 3
        exercises.append(mc(
            f"{t5}_mc_{i:03d}", t5,
            f"Considere def f(x, y=2): return x * y. Quanto vale f({a})?",
            [str(a * 2), str(a * b), str(a + 2), "TypeError"], 0
        ))
    for i in range(31, 61):
        val = i
        exercises.append(mc(
            f"{t5}_mc_{i:03d}", t5,
            f"Qual é o retorno de (lambda x: x + 10)({val})?",
            [str(val), str(val + 10), str(val * 10), "None"], 1
        ))

    for i in range(1, 21):
        p = (i % 4) + 2
        exercises.append(code_ex(
            f"{t5}_code_{i:03d}", t5,
            f"Função potência {p}",
            f"Defina uma função calc(x) que retorna x elevado a {p}. Leia um inteiro e imprima calc(n).",
            f"def calc(x):\n    # retorne x ** {p}\n    pass\n\nn = int(input())\nprint(calc(n))\n",
            [("2\n", str(2 ** p)), ("3\n", str(3 ** p)), ("0\n", "0")]
        ))
    for i in range(21, 41):
        bonus = i * 2
        exercises.append(code_ex(
            f"{t5}_code_{i:03d}", t5,
            f"Função média com bônus +{bonus}",
            f"Leia dois inteiros, calcule a divisão inteira da soma por 2 e some {bonus}.",
            "def avaliar(a, b):\n    pass\n\na = int(input())\nb = int(input())\nprint(avaliar(a, b))\n",
            [("10\n20\n", str(15 + bonus)), ("7\n3\n", str(5 + bonus))]
        ))

    return exercises


if __name__ == "__main__":
    data = {"tracks": TRACKS, "exercises": build_all()}
    OUT_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Gerado {OUT_FILE} com {len(data['tracks'])} trilhas e {len(data['exercises'])} exercicios.")