// Renderizacao limpa do tabuleiro interativo em SVG
window.BoardUI = (() => {
  const FILES = "abcdefgh";

  function render(container, state, options = {}) {
    const {
      selectedSquare = null,
      legalMoves = [],
      lastMove = null,
      interactive = true,
      onSquareClick = null
    } = options;

    container.innerHTML = "";
    const legalMap = new Map(legalMoves.map(m => [m.to, m]));

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = FILES[c] + (8 - r);
        const div = document.createElement("div");
        const isLight = (r + c) % 2 === 0;
        div.className = `square ${isLight ? "light" : "dark"}`;
        div.dataset.square = sq;

        if (selectedSquare === sq) div.classList.add("selected");
        if (lastMove && (lastMove.from === sq || lastMove.to === sq)) {
          div.classList.add("last-move");
        }
        if (legalMap.has(sq)) {
          div.classList.add(legalMap.get(sq).capture ? "legal-capture" : "legal-target");
        }

        if (c === 0) {
          const rank = document.createElement("span");
          rank.className = "square-coord coord-rank";
          rank.textContent = String(8 - r);
          div.appendChild(rank);
        }
        if (r === 7) {
          const file = document.createElement("span");
          file.className = "square-coord coord-file";
          file.textContent = FILES[c];
          div.appendChild(file);
        }

        const piece = state.board[r][c];
        if (piece && window.ChessPiecesSVG[piece]) {
          div.insertAdjacentHTML("beforeend", window.ChessPiecesSVG[piece]);
        }

        if (interactive && onSquareClick) {
          div.addEventListener("click", () => onSquareClick(sq));
        }

        container.appendChild(div);
      }
    }
  }

  return { render };
})();
