# Cartilha de lip sync pra mascote 2D / pixel art

Fontes: Rhubarb Lip Sync (github.com/DanielSWolf/rhubarb-lip-sync), Brian Lemay (lip sync book), Pluralsight (tips for believable lip sync), Animator Island (limited-style lip sync). Os tamanhos vêm de mascotes de reels que funcionaram e de reprovações reais.

## Formas (Rhubarb ↔ as do pacote)
| Rhubarb | Som | Abertura | Boca do pacote |
|---|---|---|---|
| X | repouso, pausa | zero, igual ao desenho parado | R (a da cabeça base) |
| A | M, B, P | zero, lábios pressionados | M |
| B | K, S, T, EE | pequena | U (leve) / E (i, s) |
| C | EH, AE | média, com dentes à mostra | C (todo "a" e "e") |
| D | AA | grande | A (só no "a" das palavras fortes, quando o volume está no pico) |
| E/F | AO, OO, W | pequena, arredondada | O |

## Regras
- **Tamanho (revisado 07/11/2026):** a boca tem que APARECER. Boca que só vira uma fresta lê como "mal abre a boca" e o boneco fica sem vida (reprovado). C e E mostram dentes; A é a aberta das palavras fortes. O que continua proibido é a boca gigante o tempo todo (grito).
- **Expressão:** o rosto não pode ficar parado. Piscar a cada 3-4 s, surpresa em alerta/pergunta, feliz no CTA, sério quando confronta. Só olhos e sobrancelhas mudam (camada por cima das bocas).
- **Corpo:** um pulinho/inclinação curta nas palavras mais fortes (no máx. 1 a cada 1,4 s).
- **Tempo:**
  - Nunca mostrar a boca depois do som (a boca sai do volume do próprio áudio e das palavras do Whisper; na dúvida, adiante 1 frame, nunca atrase).
  - Cada forma fica no mínimo 2 frames na tela.
  - M/B/P: fechar e segurar ~2 frames.
  - Pausa ou fim de frase: volta ao repouso.
  - Não animar todo fonema (vira "máquina de escrever").
- **Escolha:** o VOLUME real do som decide se abre ou fecha; a letra decide o formato. Só pela letra fica falso.
- **Erros que parecem falso:** abertura máxima o tempo todo; repouso diferente do desenho parado; caixa preta desenhada por código em cima da boca ("feia, estranha"); boca gigante com língua o tempo todo ("parece que tá gritando"); boca que quase não abre ("mal abre a boca"); rosto sem expressão.
- **Pixel art:** 5-6 formas bastam. Escala sempre em nearest-neighbour. Desenhar no traço do personagem.
