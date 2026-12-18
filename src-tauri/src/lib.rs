mod db;
mod engine;
mod models;
mod trainer;

use db::Database;
use models::{GameSummaryPayload, OpeningLine, PostGameReport, TrainingPuzzle, UserProfile};
use tauri::{Manager, State};

#[tauri::command]
fn get_profile(db: State<'_, Database>) -> Result<Option<UserProfile>, String> {
    db.get_profile()
}

#[tauri::command]
fn save_chesscom_rating(rating: i32, db: State<'_, Database>) -> Result<UserProfile, String> {
    db.save_profile(rating)
}

#[tauri::command]
fn submit_finished_game(
    payload: GameSummaryPayload,
    db: State<'_, Database>,
) -> Result<PostGameReport, String> {
    let (accuracy, strengths, weaknesses, themes) = engine::analyze_game_summary(&payload);
    db.record_game_and_mistakes(payload, accuracy, strengths, weaknesses, themes)
}

#[tauri::command]
fn get_training_queue(
    focus_theme: Option<String>,
    db: State<'_, Database>,
) -> Result<Vec<TrainingPuzzle>, String> {
    let mistakes = db.list_recent_mistakes(25)?;
    Ok(trainer::build_training_queue(mistakes, focus_theme))
}

#[tauri::command]
fn finish_training_session(
    duration_seconds: i32,
    solved: i32,
    failed: i32,
    db: State<'_, Database>,
) -> Result<(), String> {
    db.record_training_session(duration_seconds, solved, failed)
}

#[tauri::command]
fn get_openings(db: State<'_, Database>) -> Result<Vec<OpeningLine>, String> {
    db.list_openings()
}

#[tauri::command]
fn get_storage_info(db: State<'_, Database>) -> String {
    db.db_path.to_string_lossy().to_string()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // Garante que o SQLite seja criado sempre no AppData do sistema
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Nao foi possivel resolver o diretorio AppData do sistema");

            let database = Database::init(app_data_dir)
                .expect("Falha ao inicializar o servidor local de dados SQLite");

            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_profile,
            save_chesscom_rating,
            submit_finished_game,
            get_training_queue,
            finish_training_session,
            get_openings,
            get_storage_info
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao executar o aplicativo EloLivre");
}
