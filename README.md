# ⚙️ Laboratório de Autômatos

Uma aplicação web para estudar **Linguagens Formais e Autômatos**: desenhe autômatos, converta AFN-λ em AFD, derive palavras numa gramática, acompanhe a pilha de um autômato com pilha e descubra qual alternativa de uma questão está certa.

Comecei o projeto para me ajudar na disciplina da faculdade e deixei o código aberto para qualquer estudante, professor ou curioso usar, modificar e aprender junto.

---

## ✨ Funcionalidades

### Construtor AFD / AFN / AFN-λ
- Desenhe o autômato puxando setas entre os estados ou preencha a **tabela δ** (vários destinos separados por vírgula viram AFN; coluna λ para AFN-λ).
- Também dá para **definir por texto** (`q0 a q1`, `q0 λ q2`, `δ(q0, a) = {q1, q2}`).
- Classificação automática: AFD, AFD incompleto, AFN ou AFN-λ.
- **Simulação passo a passo** com a fita, os estados ativos destacados no diagrama e a tabela de passos.
- **AFN-λ → AFD** pela construção de subconjuntos: fecho-λ de cada estado, tabela "mover → fecho" e diagrama do AFD resultante.
- **Minimização de AFD** com as rodadas de partição.
- Lista de palavras aceitas e comparação com uma expressão, descrição ou gramática.

### Explorar uma linguagem
Escreva a linguagem do jeito que a questão dá:

| Tipo | Exemplo |
| --- | --- |
| Expressão de conjuntos | `({a,b}*{aa}{a,b}* ∪ {a,b}*{bb}{a,b}*) − ({a,b}*{aa}{a,b}* ∩ {a,b}*{bb}{a,b}*)` |
| Descrição por compreensão | `{0^{2n}1^{3n} \| n ≥ 0}`, `{aⁱbʲcᵏ \| i ≠ j}`, `{wcw^R \| w ∈ {a,b}*}` |
| Gramática (GLC) | `S → aSb \| λ` |
| Autômato finito | `inicial: q0` / `finais: q1` / `q0 a q1` |
| Autômato com pilha | `q0, a, λ, X, q0` (colunas da tabela) ou `q0 a,X;XX q0` (notação da figura) |

E veja as palavras da linguagem, teste uma palavra e obtenha:
- na GLC, a **derivação mais à esquerda** passo a passo;
- no AP, a **execução com estado, entrada restante e pilha** e, se a palavra for rejeitada, **onde cada caminho travou**.

### Comparar / resolver múltipla escolha
Coloque a referência (por exemplo, o AP da questão) e as alternativas A, B, C, D. O laboratório gera todas as palavras até um tamanho e mostra qual alternativa coincide e, nas erradas, as palavras que provam o erro.

### Lema do bombeamento
Escolha a linguagem, p e w: o app testa **todas** as divisões xyz com |xy| ≤ p e |y| ≥ 1 e mostra o i que quebra cada uma (ou a divisão que resiste).

### Outros
- Exemplos prontos tirados de provas de LFA.
- Tudo fica salvo no navegador.
- Funciona no celular.

---

## 🚀 Tecnologias

- **React 19** + **TypeScript** + **Vite**
- **React Flow** para os diagramas
- Toda a lógica (simulação, conversão, gramáticas, pilha) roda **100% no navegador**, em `src/core/`.

## 🗂️ Estrutura

```
src/core/       motores: words, setexpr, desc, grammar, fa, pda, lang
src/tabs/       abas: Construtor, Explorar, Comparar, Bombeamento, Guia
src/components/ diagrama, campos de linguagem, modal
tests/          testes com as questões das provas
```

---

## 💻 Como rodar

Você precisa do [Node.js](https://nodejs.org/).

```bash
git clone https://github.com/Andre2117-maker/automata-simulator.git
cd automata-simulator
npm install
npm run dev     # abre em http://localhost:5173
npm test        # confere os motores com as questões das provas
npm run build   # gera a versão de produção em dist/
```

## ⚠️ Limites

A comparação entre linguagens verifica todas as palavras até o tamanho escolhido. Ela não é uma prova formal de equivalência, mas encontra praticamente qualquer erro de prova. Símbolos do alfabeto têm um caractere.
