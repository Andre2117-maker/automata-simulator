// src/core/engine.ts

export type DFA = {
  states: string[];
  alphabet: string[];
  transitions: Record<string, Record<string, string>>;
  initial: string;
  finals: string[];
};

// 1. Converte a sintaxe do aluno {a,b}*{a}^3 para RegExp do JS
export function parseCustomRegex(input: string): RegExp | null {
  if (!input.trim()) return null;

  let processed = input
    .replace(/\s+/g, "") // Remove espaços
    .replace(/ε/g, "") // Epsilon não afeta a string em regex
    .replace(/\{([a-z0-9]+,[a-z0-9]+)\}/g, "($1)") // {a,b} -> (a,b)
    .replace(/,/g, "|") // (a,b) -> (a|b)
    .replace(/\{([a-z0-9]+)\}/g, "$1") // {a} -> a
    .replace(/\^(\d+)/g, "{$1}"); // ^3 -> {3}

  try {
    // Garante que a regex case exatamente com a palavra inteira
    return new RegExp(`^${processed}$`);
  } catch (e) {
    return null; // Expressão malformada enquanto o aluno digita
  }
}

// 2. Simula uma palavra no AFD
export function simulateDFA(
  dfa: DFA,
  word: string,
): { accepted: boolean; path: string[] } {
  let currentState = dfa.initial;
  const path = [currentState];

  for (const char of word) {
    const nextState = dfa.transitions[currentState]?.[char];
    if (!nextState) return { accepted: false, path }; // Transição não definida (estado de erro oculto)
    currentState = nextState;
    path.push(currentState);
  }

  return { accepted: dfa.finals.includes(currentState), path };
}

// 3. Gera todas as palavras possíveis do alfabeto até um tamanho máximo
export function generateAllWords(
  alphabet: string[],
  maxLength: number,
): string[] {
  const words: string[] = [""]; // Começa com a palavra vazia (ε)

  let currentLevel = [""];
  for (let i = 0; i < maxLength; i++) {
    const nextLevel: string[] = [];
    for (const word of currentLevel) {
      for (const char of alphabet) {
        const newWord = word + char;
        nextLevel.push(newWord);
        words.push(newWord);
      }
    }
    currentLevel = nextLevel;
  }
  return words;
}

// 4. Analisa e compara a expressão do aluno com o AFD
export function analyzeExpression(input: string, dfa: DFA, maxLen: number = 6) {
  const regex = parseCustomRegex(input);
  const allWords = generateAllWords(dfa.alphabet, maxLen);

  const dfaAccepted = allWords.filter((w) => simulateDFA(dfa, w).accepted);

  if (!regex) {
    return {
      error: true,
      userAccepted: [],
      dfaAccepted,
      missing: [],
      extra: [],
    };
  }

  const userAccepted = allWords.filter((w) => regex.test(w));

  // O que falta na expressão do aluno (Aceito pelo AFD, rejeitado pelo aluno)
  const missing = dfaAccepted.filter((w) => !userAccepted.includes(w));

  // O que sobra na expressão do aluno (Aceito pelo aluno, rejeitado pelo AFD)
  const extra = userAccepted.filter((w) => !dfaAccepted.includes(w));

  return { error: false, userAccepted, dfaAccepted, missing, extra };
}
