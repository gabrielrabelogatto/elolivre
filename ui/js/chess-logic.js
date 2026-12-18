// Motor leve de regras de xadrez + IA local calibrada por rating
window.ChessCore = (() => {
  const FILES = "abcdefgh";
  const PIECE_VALUES = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

  function parseFEN(fen) {
    const [placement, turn] = fen.split(" ");
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    const rows = placement.split("/");
    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (/[1-8]/.test(ch)) {
          c += parseInt(ch, 10);
        } else {
          const color = ch === ch.toUpperCase() ? "w" : "b";
          board[r][c] = color + ch.toUpperCase();
          c++;
        }
      }
    }
    return { board, turn: turn || "w" };
  }

  function toFEN(state) {
    const rows = [];
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      let rowStr = "";
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p) {
          empty++;
        } else {
          if (empty > 0) { rowStr += empty; empty = 0; }
          rowStr += p[0] === "w" ? p[1] : p[1].toLowerCase();
        }
      }
      if (empty > 0) rowStr += empty;
      rows.push(rowStr);
    }
    return `${rows.join("/")} ${state.turn} - - 0 1`;
  }

  function sqToCoords(sq) {
    return { r: 8 - parseInt(sq[1], 10), c: FILES.indexOf(sq[0]) };
  }

  function coordsToSq(r, c) {
    return FILES[c] + (8 - r);
  }

  function cloneBoard(b) {
    return b.map(row => row.slice());
  }

  function inside(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function generatePseudoMoves(board, r, c) {
    const piece = board[r][c];
    if (!piece) return [];
    const color = piece[0];
    const type = piece[1];
    const moves = [];

    const add = (nr, nc) => {
      if (!inside(nr, nc)) return false;
      const target = board[nr][nc];
      if (!target) {
        moves.push({ from: coordsToSq(r, c), to: coordsToSq(nr, nc), capture: false });
        return true;
      }
      if (target[0] !== color) {
        moves.push({ from: coordsToSq(r, c), to: coordsToSq(nr, nc), capture: true });
      }
      return false;
    };

    if (type === "P") {
      const dir = color === "w" ? -1 : 1;
      const startRow = color === "w" ? 6 : 1;
      if (inside(r + dir, c) && !board[r + dir][c]) {
        moves.push({ from: coordsToSq(r, c), to: coordsToSq(r + dir, c), capture: false });
        if (r === startRow && !board[r + dir * 2][c]) {
          moves.push({ from: coordsToSq(r, c), to: coordsToSq(r + dir * 2, c), capture: false });
        }
      }
      for (const dc of [-1, 1]) {
        const nr = r + dir, nc = c + dc;
        if (inside(nr, nc) && board[nr][nc] && board[nr][nc][0] !== color) {
          moves.push({ from: coordsToSq(r, c), to: coordsToSq(nr, nc), capture: true });
        }
      }
    } else if (type === "N") {
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        add(r + dr, c + dc);
      }
    } else if (type === "K") {
      for (const [dr, dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
        add(r + dr, c + dc);
      }
    } else {
      const dirs = [];
      if (type === "B" || type === "Q") dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
      if (type === "R" || type === "Q") dirs.push([-1,0],[1,0],[0,-1],[0,1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr, nc = c + dc;
        while (add(nr, nc)) { nr += dr; nc += dc; }
      }
    }
    return moves;
  }

  function applyMove(state, move) {
    const nb = cloneBoard(state.board);
    const f = sqToCoords(move.from);
    const t = sqToCoords(move.to);
    let piece = nb[f.r][f.c];
    nb[f.r][f.c] = null;
    if (piece && piece[1] === "P" && (t.r === 0 || t.r === 7)) {
      piece = piece[0] + "Q";
    }
    nb[t.r][t.c] = piece;
    return { board: nb, turn: state.turn === "w" ? "b" : "w" };
  }

  function isKingAttacked(board, color) {
    let kr = -1, kc = -1;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === color + "K") { kr = r; kc = c; }
      }
    }
    if (kr === -1) return true;
    const enemy = color === "w" ? "b" : "w";
    const kingSq = coordsToSq(kr, kc);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] && board[r][c][0] === enemy) {
          const pm = generatePseudoMoves(board, r, c);
          if (pm.some(m => m.to === kingSq)) return true;
        }
      }
    }
    return false;
  }

  function getLegalMoves(state, filterSquare = null) {
    const all = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (!p || p[0] !== state.turn) continue;
        const sq = coordsToSq(r, c);
        if (filterSquare && sq !== filterSquare) continue;
        for (const m of generatePseudoMoves(state.board, r, c)) {
          const next = applyMove(state, m);
          if (!isKingAttacked(next.board, state.turn)) {
            all.push(m);
          }
        }
      }
    }
    return all;
  }

  function evaluateBoard(board) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const centerBonus = (r >= 2 && r <= 5 && c >= 2 && c <= 5) ? 18 : 0;
        const val = (PIECE_VALUES[p[1]] || 0) + centerBonus;
        score += p[0] === "w" ? val : -val;
      }
    }
    return score;
  }

  function chooseBotMove(state, botRating) {
    const legal = getLegalMoves(state);
    if (!legal.length) return null;

    const scored = legal.map(m => {
      const next = applyMove(state, m);
      let score = evaluateBoard(next.board);
      // Pequeno ruido proporcional ao rating para simular nivel real
      const noise = Math.max(15, (1800 - botRating) * 0.22);
      const jitter = (Math.random() - 0.5) * noise;
      return { move: m, score: (state.turn === "w" ? score : -score) + jitter };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0].move;
  }

  return {
    START_FEN: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    parseFEN,
    toFEN,
    getLegalMoves,
    applyMove,
    evaluateBoard,
    chooseBotMove,
    isKingAttacked
  };
})();
