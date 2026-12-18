use crate::models::{GameSummaryPayload, MistakeEntry, OpeningLine, PostGameReport, UserProfile};
use chrono::Utc;
use rusqlite::{params, Connection};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

pub struct Database {
    pub conn: Mutex<Connection>,
    pub db_path: PathBuf,
}

impl Database {
    /// Inicializa o SQLite exclusivamente na pasta AppData do sistema operacional.
    /// Nunca cria arquivos na Area de Trabalho ou pasta do executavel.
    pub fn init(app_data_dir: PathBuf) -> Result<Self, String> {
        fs::create_dir_all(&app_data_dir)
            .map_err(|e| format!("Falha ao criar diretorio AppData: {}", e))?;

        let db_path = app_data_dir.join("elolivre.db");
        let conn = Connection::open(&db_path)
            .map_err(|e| format!("Falha ao abrir banco SQLite em {:?}: {}", db_path, e))?;

        let db = Self {
            conn: Mutex::new(conn),
            db_path,
        };
        db.run_migrations()?;
        db.seed_default_openings()?;
        Ok(db)
    }

    fn run_migrations(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Lock do banco falhou".to_string())?;
        conn.execute_batch(
            "
            CREATE TABLE IF NOT EXISTS profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                chesscom_rating INTEGER NOT NULL,
                calibrated_bot_rating INTEGER NOT NULL,
                total_games INTEGER NOT NULL DEFAULT 0,
                total_puzzles_solved INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS games (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                pgn TEXT NOT NULL,
                result TEXT NOT NULL,
                player_color TEXT NOT NULL,
                bot_rating INTEGER NOT NULL,
                opening_name TEXT NOT NULL,
                accuracy_estimate REAL NOT NULL,
                strengths_json TEXT NOT NULL,
                weaknesses_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS mistakes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                game_id INTEGER,
                opening_name TEXT NOT NULL,
                fen TEXT NOT NULL,
                played_move TEXT NOT NULL,
                best_move TEXT NOT NULL,
                theme TEXT NOT NULL,
                explanation TEXT NOT NULL,
                mastered INTEGER NOT NULL DEFAULT 0,
                attempts INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY(game_id) REFERENCES games(id)
            );

            CREATE TABLE IF NOT EXISTS openings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                subvariant TEXT NOT NULL,
                color TEXT NOT NULL,
                moves_san TEXT NOT NULL,
                start_fen TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS training_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                duration_seconds INTEGER NOT NULL,
                puzzles_solved INTEGER NOT NULL,
                puzzles_failed INTEGER NOT NULL,
                created_at TEXT NOT NULL
            );
            ",
        )
        .map_err(|e| format!("Erro nas migrations SQLite: {}", e))
    }

    fn seed_default_openings(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Lock falhou".to_string())?;
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM openings", [], |row| row.get(0))
            .map_err(|e| e.to_string())?;

        if count == 0 {
            let defaults = vec![
                (
                    "Defesa Francesa",
                    "Variante do Avanco",
                    "white",
                    "1. e4 e6 2. d4 d5 3. e5",
                    "rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3",
                ),
                (
                    "Defesa Moderna",
                    "Fianqueto Dinamico contra d4",
                    "black",
                    "1. d4 g6 2. c4 Bg7 3. Nc3 d6",
                    "rnbqk1nr/ppp1ppbp/3p2p1/8/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 4",
                ),
                (
                    "Defesa Escandinava",
                    "Linha Classica com Dama Ativa",
                    "black",
                    "1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5",
                    "rnb1kbnr/ppp1pppp/8/q7/8/2N5/PPPP1PPP/R1BQKBNR w KQkq - 2 4",
                ),
                (
                    "Gambito Blackmar-Diemer",
                    "Ataque Direto com f3",
                    "white",
                    "1. d4 d5 2. e4 dxe4 3. Nc3 Nf6 4. f3",
                    "rnbqkb1r/ppp1pppp/5n2/8/3Pp3/2N2P2/PPP3PP/R1BQKBNR b KQkq - 0 4",
                ),
            ];

            for (name, sub, color, moves, fen) in defaults {
                conn.execute(
                    "INSERT INTO openings (name, subvariant, color, moves_san, start_fen) VALUES (?1, ?2, ?3, ?4, ?5)",
                    params![name, sub, color, moves, fen],
                )
                .map_err(|e| e.to_string())?;
            }
        }
        Ok(())
    }

    pub fn save_profile(&self, rating: i32) -> Result<UserProfile, String> {
        let conn = self.conn.lock().map_err(|_| "Lock falhou".to_string())?;
        let calibrated = (rating - 75).max(300);
        let now = Utc::now().to_rfc3339();

        conn.execute(
            "INSERT INTO profile (id, chesscom_rating, calibrated_bot_rating, total_games, total_puzzles_solved, updated_at)
             VALUES (1, ?1, ?2, 0, 0, ?3)
             ON CONFLICT(id) DO UPDATE SET
                chesscom_rating = excluded.chesscom_rating,
                calibrated_bot_rating = excluded.calibrated_bot_rating,
                updated_at = excluded.updated_at",
            params![rating, calibrated, now],
        )
        .map_err(|e| e.to_string())?;

        drop(conn);
        self.get_profile()?.ok_or_else(|| "Perfil nao encontrado".to_string())
    }

    pub fn get_profile(&self) -> Result<Option<UserProfile>, String> {
        let conn = self.conn.lock().map_err(|_| "Lock falhou".to_string())?;
        let mut stmt = conn
            .prepare("SELECT chesscom_rating, calibrated_bot_rating, total_games, total_puzzles_solved, updated_at FROM profile WHERE id = 1")
            .map_err(|e| e.to_string())?;

        let mut rows = stmt.query([]).map_err(|e| e.to_string())?;
        if let Some(row) = rows.next().map_err(|e| e.to_string())? {
            Ok(Some(UserProfile {
                chesscom_rating: row.get(0).map_err(|e| e.to_string())?,
                calibrated_bot_rating: row.get(1).map_err(|e| e.to_string())?,
                total_games: row.get(2).map_err(|e| e.to_string())?,
                total_puzzles_solved: row.get(3).map_err(|e| e.to_string())?,
                updated_at: row.get(4).map_err(|e| e.to_string())?,
            }))
        } else {
            Ok(None)
        }
    }

    pub fn record_game_and_mistakes(
        &self,
        payload: GameSummaryPayload,
        accuracy: f64,
        strengths: Vec<String>,
        weaknesses: Vec<String>,
        recommended_themes: Vec<String>,
    ) -> Result<PostGameReport, String> {
        let conn = self.conn.lock().map_err(|_| "Lock falhou".to_string())?;
        let now = Utc::now().to_rfc3339();
        let strengths_json = serde_json::to_string(&strengths).unwrap_or_else(|_| "[]".into());
        let weaknesses_json = serde_json::to_string(&weaknesses).unwrap_or_else(|_| "[]".into());

        conn.execute(
            "INSERT INTO games (pgn, result, player_color, bot_rating, opening_name, accuracy_estimate, strengths_json, weaknesses_json, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                payload.pgn,
                payload.result,
                payload.player_color,
                payload.bot_rating,
                payload.opening_name,
                accuracy,
                strengths_json,
                weaknesses_json,
                now
            ],
        )
        .map_err(|e| e.to_string())?;

        let game_id = conn.last_insert_rowid();
        let mistakes_count = payload.mistakes.len();

        for m in payload.mistakes {
            conn.execute(
                "INSERT INTO mistakes (game_id, opening_name, fen, played_move, best_move, theme, explanation, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    game_id,
                    payload.opening_name,
                    m.fen,
                    m.played_move,
                    m.best_move,
                    m.theme,
                    m.explanation,
                    now
                ],
            )
            .map_err(|e| e.to_string())?;
        }

        conn.execute(
            "UPDATE profile SET total_games = total_games + 1, updated_at = ?1 WHERE id = 1",
            params![now],
        )
        .ok();

        Ok(PostGameReport {
            game_id,
            accuracy_estimate: accuracy,
            strengths,
            weaknesses,
            mistakes_saved: mistakes_count,
            recommended_themes,
        })
    }

    pub fn list_recent_mistakes(&self, limit: i32) -> Result<Vec<MistakeEntry>, String> {
        let conn = self.conn.lock().map_err(|_| "Lock falhou".to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, game_id, opening_name, fen, played_move, best_move, theme, explanation, mastered, attempts
                 FROM mistakes
                 ORDER BY mastered ASC, id DESC
                 LIMIT ?1",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map(params![limit], |row| {
                Ok(MistakeEntry {
                    id: row.get(0)?,
                    game_id: row.get(1)?,
                    opening_name: row.get(2)?,
                    fen: row.get(3)?,
                    played_move: row.get(4)?,
                    best_move: row.get(5)?,
                    theme: row.get(6)?,
                    explanation: row.get(7)?,
                    mastered: row.get::<_, i32>(8)? != 0,
                    attempts: row.get(9)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut list = Vec::new();
        for item in rows {
            list.push(item.map_err(|e| e.to_string())?);
        }
        Ok(list)
    }

    pub fn list_openings(&self) -> Result<Vec<OpeningLine>, String> {
        let conn = self.conn.lock().map_err(|_| "Lock falhou".to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT o.id, o.name, o.subvariant, o.color, o.moves_san, o.start_fen,
                        (SELECT COUNT(*) FROM mistakes m WHERE m.opening_name = o.name AND m.mastered = 0)
                 FROM openings o
                 ORDER BY o.id ASC",
            )
            .map_err(|e| e.to_string())?;

        let rows = stmt
            .query_map([], |row| {
                Ok(OpeningLine {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    subvariant: row.get(2)?,
                    color: row.get(3)?,
                    moves_san: row.get(4)?,
                    start_fen: row.get(5)?,
                    mistakes_count: row.get(6)?,
                })
            })
            .map_err(|e| e.to_string())?;

        let mut list = Vec::new();
        for item in rows {
            list.push(item.map_err(|e| e.to_string())?);
        }
        Ok(list)
    }

    pub fn record_training_session(&self, duration_seconds: i32, solved: i32, failed: i32) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "Lock falhou".to_string())?;
        let now = Utc::now().to_rfc3339();
        conn.execute(
            "INSERT INTO training_sessions (duration_seconds, puzzles_solved, puzzles_failed, created_at)
             VALUES (?1, ?2, ?3, ?4)",
            params![duration_seconds, solved, failed, now],
        )
        .map_err(|e| e.to_string())?;

        conn.execute(
            "UPDATE profile SET total_puzzles_solved = total_puzzles_solved + ?1, updated_at = ?2 WHERE id = 1",
            params![solved, now],
        )
        .ok();

        Ok(())
    }
}
