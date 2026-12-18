// Ponte limpa entre a interface e o servidor local Rust (Tauri v2).
// Inclui fallback em memoria caso o usuario abra ui/index.html direto no navegador para teste rapido.
window.EloAPI = (() => {
  const isTauri = () => Boolean(window.__TAURI__ && window.__TAURI__.core);

  const memStore = {
    profile: null,
    openings: [
      { id: 1, name: "Defesa Francesa", subvariant: "Variante do Avanco", color: "white", moves_san: "1. e4 e6 2. d4 d5 3. e5", start_fen: "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3", mistakes_count: 0 },
      { id: 2, name: "Defesa Moderna", subvariant: "Fianqueto Dinamico contra d4", color: "black", moves_san: "1. d4 g6 2. c4 Bg7 3. Nc3 d6", start_fen: "rnbqk1nr/ppp1ppbp/3p2p1/8/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 4", mistakes_count: 0 },
      { id: 3, name: "Defesa Escandinava", subvariant: "Linha Classica com Dama Ativa", color: "black", moves_san: "1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5", start_fen: "rnb1kbnr/ppp1pppp/8/q7/8/2N5/PPPP1PPP/R1BQKBNR w KQkq - 2 4", mistakes_count: 0 },
      { id: 4, name: "Gambito Blackmar-Diemer", subvariant: "Ataque Direto com f3", color: "white", moves_san: "1. d4 d5 2. e4 dxe4 3. Nc3 Nf6 4. f3", start_fen: "rnbqkb1r/ppp1pppp/5n2/8/3Pp3/2N2P2/PPP3PP/R1BQKBNR b KQkq - 0 4", mistakes_count: 0 }
    ],
    mistakes: []
  };

  async function call(cmd, args = {}) {
    if (isTauri()) {
      return window.__TAURI__.core.invoke(cmd, args);
    }
    // Fallback local para preview sem Tauri
    if (cmd === "get_profile") return memStore.profile;
    if (cmd === "save_chesscom_rating") {
      memStore.profile = {
        chesscom_rating: args.rating,
        calibrated_bot_rating: Math.max(300, args.rating - 75),
        total_games: 0,
        total_puzzles_solved: 0,
        updated_at: new Date().toISOString()
      };
      return memStore.profile;
    }
    if (cmd === "get_openings") return memStore.openings;
    if (cmd === "submit_finished_game") {
      const m = args.payload.mistakes || [];
      m.forEach((item, idx) => {
        memStore.mistakes.unshift({ id: Date.now() + idx, opening_name: args.payload.opening_name, ...item });
      });
      return {
        game_id: Date.now(),
        accuracy_estimate: m.length === 0 ? 92.5 : Math.max(58, 88 - m.length * 8),
        strengths: ["Boa iniciativa e desenvolvimento de pecas."],
        weaknesses: m.length ? [`${m.length} momentos criticos salvos para treino imediato.`] : ["Continue afiando calculo em finais e sacrificios."],
        mistakes_saved: m.length,
        recommended_themes: m.length ? [...new Set(m.map(x => x.theme))] : ["Desvio", "Ataque Duplo"]
      };
    }
    if (cmd === "get_training_queue") {
      const fromMistakes = memStore.mistakes.map(m => ({
        id: `mistake-${m.id}`,
        source: "partida",
        title: `Seu erro na ${m.opening_name}`,
        theme: m.theme,
        fen: m.fen,
        solution_uci: m.best_move,
        hint: `Voce jogou ${m.played_move}. Busque um lance mais preciso.`,
        explanation: m.explanation
      }));
      return [
        ...fromMistakes,
        { id: "comp-1", source: "complementar", title: "Desvio do Defensor da Oitava Fileira", theme: "Desvio", fen: "3r2k1/5ppp/8/8/8/8/5PPP/3QR1K1 w - - 0 1", solution_uci: "d1d8", hint: "A torre preta segura a oitava fileira sozinha.", explanation: "Dxd8 desvia a torre ou aplica mate imediato com Te8#." },
        { id: "comp-2", source: "complementar", title: "Ataque Duplo em f7", theme: "Ataque Duplo", fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4", solution_uci: "f3g5", hint: "Pressione o ponto mais vulneravel da posicao preta.", explanation: "Cg5 ataca f7 com duas pecas e ameaca garfo em d8 e h8." },
        { id: "comp-3", source: "final", title: "Final de Torres: Corte do Rei", theme: "Finais", fen: "8/8/8/3k4/8/3K4/3P4/R7 w - - 0 1", solution_uci: "a1a5", hint: "Mantenha o rei adversario afastado do peao passado.", explanation: "Ta5+ corta o rei preto e libera a promocao do peao." }
      ];
    }
    if (cmd === "finish_training_session") return null;
    if (cmd === "get_storage_info") return "Modo Preview (Navegador)";
    return null;
  }

  return {
    getProfile: () => call("get_profile"),
    saveRating: (rating) => call("save_chesscom_rating", { rating }),
    getOpenings: () => call("get_openings"),
    submitGame: (payload) => call("submit_finished_game", { payload }),
    getTrainingQueue: (focusTheme = null) => call("get_training_queue", { focusTheme }),
    finishTraining: (durationSeconds, solved, failed) => call("finish_training_session", { durationSeconds, solved, failed }),
    getStorageInfo: () => call("get_storage_info")
  };
})();
