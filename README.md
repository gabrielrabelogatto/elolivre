# EloLivre

Treinador pessoal de xadrez **100% gratuito, offline e de código aberto**.

Jogue contra uma IA calibrada para o seu nível, deixe o servidor local em Rust analisar cada lance em segundo plano e transforme seus próprios erros em sessões cronometradas de treino tático, aberturas e finais — sem anúncios, sem sistema de energia e sem limites.

## Por que o EloLivre existe?

Plataformas tradicionais prendem o jogador em ciclos de partidas infinitas ou limitam o aprendizado com sistemas de vidas e energia. O **EloLivre** nasce com a proposta oposta:

- **100% Local e Gratuito:** o motor de análise e o banco de dados rodam na sua própria máquina. Zero custos de servidor, para sempre.
- **Memória de Treinador (SQLite no AppData):** cada partida, erro de abertura, tema tático e final fica salvo automaticamente na pasta de dados do seu sistema (nunca sujando sua Área de Trabalho).
- **Treino Inteligente Pós-Jogo:** ao terminar uma partida, o sistema identifica seus pontos fortes e fracos, gera exercícios a partir dos seus erros exatos e combina com padrões táticos complementares no tempo que você tiver disponível (15 min, 30 min, 60 min ou livre).
- **Repertório Vivo:** pratique linhas específicas (como Variante do Avanço, Defesa Moderna, Escandinava ou Gambito Blackmar-Diemer) contra bots ajustados ao seu rating, com revisão automática dos erros recorrentes.

## Como gerar os instaladores (.exe, .dmg e .AppImage) sem usar terminal

Este repositório já vem configurado com **GitHub Actions** (`.github/workflows/build-releases.yml`):

1. Suba esta pasta para o seu repositório **público** no GitHub.
2. No GitHub, abra a aba **Actions**.
3. Clique em **Build EloLivre (Windows, macOS, Linux)** e depois em **Run workflow**.
4. Aguarde alguns minutos: o próprio GitHub compila automaticamente e entrega o `.exe` (Windows), `.dmg` (macOS) e `.AppImage` (Linux) prontos para download.

## Estrutura do Projeto

```text
elolivre/
├── .github/workflows/build-releases.yml   # Compilação automática para Win / Mac / Linux
├── src-tauri/                             # Servidor local e aplicativo nativo (Rust + Tauri v2)
│   └── src/
│       ├── lib.rs                         # Inicialização automática do servidor e banco
│       ├── db.rs                          # Persistência SQLite na pasta AppData do sistema
│       ├── engine.rs                      # Calibração de IA e análise de partidas
│       ├── trainer.rs                     # Gerador de sessões cronometradas e exercícios
│       └── models.rs                      # Modelos de dados
└── ui/                                    # Interface Clean Dark (100% SVG, zero emojis)
    ├── index.html
    ├── styles/                            # Tema dark fluido, layout limpo e tabuleiro
    ├── assets/                            # Peças de xadrez e ícones em SVG vetorial
    └── js/                                # Regras do xadrez, tabuleiro interativo e treino
```

## Onde os dados ficam salvos?

O banco de dados `elolivre.db` é criado automaticamente ao abrir o aplicativo na pasta oficial de dados do sistema:

- **Windows:** `%APPDATA%\com.elolivre.app\elolivre.db`
- **macOS:** `~/Library/Application Support/com.elolivre.app/elolivre.db`
- **Linux:** `~/.local/share/com.elolivre.app/elolivre.db`

## Licença

MIT — livre para usar, estudar, modificar e distribuir gratuitamente.
