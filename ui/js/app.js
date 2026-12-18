(() => {
  const DEMO_POSITIONS = [
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
    "r1bqk2r/pppp1ppp/2n2n2/2b1p3/1PB1P3/5N2/P1PP1PPP/RNBQK2R b KQkq - 0 4",
    "rnbqk1nr/ppp1ppbp/3p2p1/8/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 4",
    "r1bq1rk1/ppp2ppp/2n1pn2/3p4/3P4/2NBPN2/PPP2PPP/R1BQ1RK1 w - - 0 7"
  ];

  let profile = null;
  let demoInterval = null;
  let gameState = null;
  let selectedSq = null;
  let lastMove = null;
  let moveHistory = [];
  let gameMistakes = [];
  let currentOpening = "Partida Livre";
  let botOffset = -75;

  function injectStaticIcons() {
    document.getElementById("chesscom-logo-slot").innerHTML = window.EloIcons.chesscom;
    document.getElementById("brand-mini-icon").innerHTML = window.EloIcons.brand;
    document.getElementById("icon-tab-play").innerHTML = window.EloIcons.play;
    document.getElementById("icon-tab-report").innerHTML = window.EloIcons.report;
    document.getElementById("icon-tab-train").innerHTML = window.EloIcons.train;
    document.getElementById("icon-tab-repertoire").innerHTML = window.EloIcons.book;
  }

  function startHeroBoardAnimation() {
    let i = 0;
    const heroEl = document.getElementById("hero-board");
    const draw = () => {
      const st = window.ChessCore.parseFEN(DEMO_POSITIONS[i % DEMO_POSITIONS.length]);
      window.BoardUI.render(heroEl, st, { interactive: false });
      i++;
    };
    draw();
    demoInterval = setInterval(draw, 2200);
  }

  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-screen").forEach(sc => {
      sc.classList.toggle("hidden", sc.id !== `screen-${tabName}`);
    });
    if (tabName === "repertoire") loadRepertoire();
  }

  function getActiveBotRating() {
    const base = profile ? profile.chesscom_rating : 800;
    return Math.max(300, base + botOffset);
  }

  function startNewGame(startFen = window.ChessCore.START_FEN, openingName = "Partida Livre") {
    gameState = window.ChessCore.parseFEN(startFen);
    selectedSq = null;
    lastMove = null;
    moveHistory = [];
    gameMistakes = [];
    currentOpening = openingName;
    document.getElementById("play-opening-label").textContent = openingName;
    document.getElementById("play-bot-label").textContent = `IA calibrada em ${getActiveBotRating()} Elo`;
    document.getElementById("play-status").textContent = "Sua vez de jogar.";
    renderPlayBoard();
  }

  function renderPlayBoard() {
    const legal = selectedSq ? window.ChessCore.getLegalMoves(gameState, selectedSq) : [];
    window.BoardUI.render(document.getElementById("play-board"), gameState, {
      selectedSquare: selectedSq,
      legalMoves: legal,
      lastMove,
      interactive: true,
      onSquareClick: handlePlayClick
    });
  }

  function handlePlayClick(sq) {
    if (!gameState || gameState.turn !== "w") return;

    if (!selectedSq) {
      const moves = window.ChessCore.getLegalMoves(gameState, sq);
      if (moves.length) {
        selectedSq = sq;
        renderPlayBoard();
      }
      return;
    }

    const moves = window.ChessCore.getLegalMoves(gameState, selectedSq);
    const chosen = moves.find(m => m.to === sq);
    if (!chosen) {
      selectedSq = null;
      renderPlayBoard();
      return;
    }

    const evalBefore = window.ChessCore.evaluateBoard(gameState.board);
    const fenBefore = window.ChessCore.toFEN(gameState);
    const bestRef = window.ChessCore.chooseBotMove(gameState, 1800);

    gameState = window.ChessCore.applyMove(gameState, chosen);
    const evalAfter = window.ChessCore.evaluateBoard(gameState.board);
    lastMove = chosen;
    selectedSq = null;
    moveHistory.push(chosen.from + chosen.to);

    // Detecta queda abrupta de avaliacao para gerar exercicio automatico no pos-jogo
    if (evalBefore - evalAfter >= 150 && bestRef && (bestRef.from + bestRef.to) !== (chosen.from + chosen.to)) {
      gameMistakes.push({
        fen: fenBefore,
        played_move: chosen.from + chosen.to,
        best_move: bestRef.from + bestRef.to,
        theme: "Seguranca e Tatica",
        explanation: "Havia uma continuacao mais solida que preservava material e iniciativa."
      });
    }

    renderPlayBoard();

    const blackMoves = window.ChessCore.getLegalMoves(gameState);
    if (!blackMoves.length) {
      finishCurrentGame("win");
      return;
    }

    document.getElementById("play-status").textContent = "IA calculando resposta...";
    setTimeout(() => {
      const botMove = window.ChessCore.chooseBotMove(gameState, getActiveBotRating());
      if (!botMove) {
        finishCurrentGame("win");
        return;
      }
      gameState = window.ChessCore.applyMove(gameState, botMove);
      lastMove = botMove;
      moveHistory.push(botMove.from + botMove.to);
      renderPlayBoard();

      const whiteMoves = window.ChessCore.getLegalMoves(gameState);
      if (!whiteMoves.length) {
        finishCurrentGame("loss");
      } else {
        document.getElementById("play-status").textContent = "Sua vez de jogar.";
      }
    }, 340);
  }

  async function finishCurrentGame(result = "finished") {
    const report = await window.EloAPI.submitGame({
      pgn: moveHistory.join(" "),
      result,
      player_color: "white",
      bot_rating: getActiveBotRating(),
      opening_name: currentOpening,
      mistakes: gameMistakes
    });

    document.getElementById("report-accuracy").textContent = `${report.accuracy_estimate.toFixed(1)}%`;
    document.getElementById("report-strengths").innerHTML = report.strengths.map(s => `<li>${s}</li>`).join("");
    document.getElementById("report-weaknesses").innerHTML = report.weaknesses.map(w => `<li>${w}</li>`).join("");
    switchTab("report");
  }

  async function loadRepertoire() {
    const list = await window.EloAPI.getOpenings();
    const container = document.getElementById("repertoire-list");
    container.innerHTML = "";
    list.forEach(op => {
      const row = document.createElement("div");
      row.className = "opening-row";
      row.innerHTML = `
        <div class="opening-meta">
          <h4>${op.name} — ${op.subvariant}</h4>
          <span>${op.moves_san}  |  Erros pendentes: ${op.mistakes_count}</span>
        </div>
        <button class="btn-ghost">Praticar Linha</button>
      `;
      row.querySelector("button").addEventListener("click", () => {
        switchTab("play");
        startNewGame(op.start_fen, `${op.name} (${op.subvariant})`);
      });
      container.appendChild(row);
    });
  }

  function enterMainApp(userProfile) {
    profile = userProfile;
    if (demoInterval) clearInterval(demoInterval);
    document.getElementById("onboarding-view").classList.add("hidden");
    document.getElementById("workspace-view").classList.remove("hidden");
    document.getElementById("topbar-rating").textContent = String(profile.chesscom_rating);
    startNewGame();
  }

  async function bootstrap() {
    injectStaticIcons();
    startHeroBoardAnimation();

    const existing = await window.EloAPI.getProfile();
    if (existing) {
      enterMainApp(existing);
    }

    document.getElementById("btn-start-app").addEventListener("click", async () => {
      const raw = parseInt(document.getElementById("input-chesscom-rating").value, 10);
      const rating = isNaN(raw) ? 800 : Math.min(3000, Math.max(200, raw));
      const saved = await window.EloAPI.saveRating(rating);
      enterMainApp(saved);
    });

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll(".bot-level-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".bot-level-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        botOffset = parseInt(btn.dataset.offset, 10);
        document.getElementById("play-bot-label").textContent = `IA calibrada em ${getActiveBotRating()} Elo`;
      });
    });

    document.getElementById("btn-finish-analyze").addEventListener("click", () => finishCurrentGame("finished"));
    document.getElementById("btn-new-game").addEventListener("click", () => startNewGame());

    document.querySelectorAll(".train-time-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const mins = parseInt(btn.dataset.minutes, 10);
        switchTab("train");
        window.TrainerUI.startSession(mins);
      });
    });

    document.getElementById("btn-stop-train").addEventListener("click", () => {
      window.TrainerUI.stopAndSave();
    });
  }

  window.addEventListener("DOMContentLoaded", bootstrap);
})();
