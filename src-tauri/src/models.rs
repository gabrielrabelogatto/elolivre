use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserProfile {
    pub chesscom_rating: i32,
    pub calibrated_bot_rating: i32,
    pub total_games: i32,
    pub total_puzzles_solved: i32,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameRecord {
    pub id: i64,
    pub pgn: String,
    pub result: String,
    pub player_color: String,
    pub bot_rating: i32,
    pub opening_name: String,
    pub accuracy_estimate: f64,
    pub strengths: Vec<String>,
    pub weaknesses: Vec<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MistakeEntry {
    pub id: i64,
    pub game_id: Option<i64>,
    pub opening_name: String,
    pub fen: String,
    pub played_move: String,
    pub best_move: String,
    pub theme: String,
    pub explanation: String,
    pub mastered: bool,
    pub attempts: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TrainingPuzzle {
    pub id: String,
    pub source: String, // "partida" | "complementar" | "abertura" | "final"
    pub title: String,
    pub theme: String,
    pub fen: String,
    pub solution_uci: String,
    pub hint: String,
    pub explanation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OpeningLine {
    pub id: i64,
    pub name: String,
    pub subvariant: String,
    pub color: String,
    pub moves_san: String,
    pub start_fen: String,
    pub mistakes_count: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GameSummaryPayload {
    pub pgn: String,
    pub result: String,
    pub player_color: String,
    pub bot_rating: i32,
    pub opening_name: String,
    pub mistakes: Vec<NewMistakeInput>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NewMistakeInput {
    pub fen: String,
    pub played_move: String,
    pub best_move: String,
    pub theme: String,
    pub explanation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PostGameReport {
    pub game_id: i64,
    pub accuracy_estimate: f64,
    pub strengths: Vec<String>,
    pub weaknesses: Vec<String>,
    pub mistakes_saved: usize,
    pub recommended_themes: Vec<String>,
}
