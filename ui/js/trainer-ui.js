// Controlador da aba de Treinos Cronometrados (Sessoes Rush / Foco)
window.TrainerUI = (() => {
  let queue = [];
  let index = 0;
  let state = null;
  let selected = null;
  let solved = 0;
  let failed = 0;
  let timerId = null;
  let remainingSeconds = 900;
  let totalPlannedSeconds = 900;
  let isUnlimited = false;

  const boardEl = () => document.getElementById("train-board");

  function formatTime(sec) {
    if (isUnlimited) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updateStats() {
    document.getElementById("train-timer").textContent = formatTime(remainingSeconds);
    document.getElementById("train-score").textContent = `${solved} acertos  /  ${failed} revisoes`;
  }

  function loadCurrentPuzzle() {
    if (!queue.length) return;
    const p = queue[index % queue.length];
    state = window.ChessCore.parseFEN(p.fen);
    selected = null;
    document.getElementById("train-title").textContent = p.title;
    document.getElementById("train-theme").textContent = `${p.theme}  —  origem: ${p.source}`;
    document.getElementById("train-feedback").textContent = p.hint;
    renderBoard();
  }

  function renderBoard() {
    const legal = selected ? window.ChessCore.getLegalMoves(state, selected) : [];
    window.BoardUI.render(boardEl(), state, {
      selectedSquare: selected,
      legalMoves: legal,
      interactive: true,
      onSquareClick: handleSquareClick
    });
  }

  function handleSquareClick(sq) {
    if (!state) return;
    const p = queue[index % queue.length];
    if (!selected) {
      const moves = window.ChessCore.getLegalMoves(state, sq);
      if (moves.length) {
        selected = sq;
        renderBoard();
      }
      return;
    }

    const moves = window.ChessCore.getLegalMoves(state, selected);
    const chosen = moves.find(m => m.to === sq);
    if (!chosen) {
      selected = null;
      renderBoard();
      return;
    }

    const uci = chosen.from + chosen.to;
    if (uci === p.solution_uci) {
      solved++;
      state = window.ChessCore.applyMove(state, chosen);
      selected = null;
      renderBoard();
      document.getElementById("train-feedback").textContent = `Excelente! ${p.explanation}`;
      updateStats();
      setTimeout(() => {
        index++;
        loadCurrentPuzzle();
      }, 1100);
    } else {
      failed++;
      selected = null;
      renderBoard();
      document.getElementById("train-feedback").textContent = `Ainda nao e o melhor lance. Dica: ${p.hint}`;
      updateStats();
    }
  }

  async function startSession(minutes, focusTheme = null) {
    stopTimer();
    queue = await window.EloAPI.getTrainingQueue(focusTheme);
    index = 0;
    solved = 0;
    failed = 0;
    isUnlimited = minutes === 0;
    totalPlannedSeconds = minutes * 60;
    remainingSeconds = isUnlimited ? 0 : totalPlannedSeconds;
    updateStats();
    loadCurrentPuzzle();

    timerId = setInterval(() => {
      if (isUnlimited) {
        remainingSeconds++;
      } else {
        remainingSeconds--;
        if (remainingSeconds <= 0) {
          stopAndSave();
          document.getElementById("train-feedback").textContent = "Tempo concluido! Sessao salva no seu historico local.";
        }
      }
      updateStats();
    }, 1000);
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  async function stopAndSave() {
    stopTimer();
    const elapsed = isUnlimited ? remainingSeconds : Math.max(0, totalPlannedSeconds - remainingSeconds);
    await window.EloAPI.finishTraining(elapsed, solved, failed);
    document.getElementById("train-feedback").textContent = "Sessao encerrada e registrada no banco local.";
  }

  return { startSession, stopAndSave };
})();
