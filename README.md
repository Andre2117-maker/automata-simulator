# ⚙️ Laboratório de Autômatos

Uma aplicação web interativa criada para desenhar **Autômatos Finitos Determinísticos (AFDs)** e testar **Expressões Regulares** contra eles em tempo real.

Fiz este projeto com o objetivo principal de me ajudar a estudar e visualizar a matéria de **Linguagens Formais e Autômatos** da faculdade. Como o resultado ficou muito bacana e funcional, decidi deixar o código aberto para qualquer estudante, professor ou curioso que quiser utilizar, modificar e aprender junto!

---

## ✨ Funcionalidades

- **Construtor Visual de AFDs:** Adicione estados, defina o alfabeto e crie transições dinamicamente ligando os blocos (suporta _self-loops_ organizados e rotas direcionais).
- **Parser de Expressões Regulares em Tempo Real:** Digite uma ER (Ex: `{a,b}*{a}`) e o sistema interpreta instantaneamente.
- **Feedback Inteligente:** O sistema não diz apenas se está certo ou errado. Ele diz:
  - Quais palavras sua expressão aceita e o AFD rejeita (O que está sobrando).
  - Quais palavras o AFD aceita e sua expressão rejeita (O que está faltando).
- **Modo Dark Premium:** Interface moderna, limpa e responsiva (funciona no celular!).
- **Testador de Palavras:** Valide strings isoladas no autômato desenhado.

---

## 🚀 Tecnologias Utilizadas

- **[React](https://reactjs.org/)** - Renderização e componentização.
- **[TypeScript](https://www.typescriptlang.org/)** - Tipagem estática e segurança no código.
- **[Vite](https://vitejs.dev/)** - Bundler ultra-rápido.
- **[React Flow](https://reactflow.dev/)** - Motor gráfico para o desenho e nós do Autômato.
- Toda a lógica de simulação de AFDs e parsing de regex roda **100% no navegador** (Client-side).

---

## 💻 Como rodar na sua máquina

Para rodar este laboratório localmente, você precisará do [Node.js](https://nodejs.org/) instalado.

1. Clone o repositório:

```bash
git clone [https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git](https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git)
```
