use crate::models::GameSummaryPayload;

/// Analisa o resumo da partida recebida do tabuleiro e extrai diagnostico
/// de pontos fortes, pontos fracos e temas taticos recomendados.
pub fn analyze_game_summary(payload: &GameSummaryPayload) -> (f64, Vec<String>, Vec<String>, Vec<String>) {
    let mistake_count = payload.mistakes.len();
    let base_accuracy = match mistake_count {
        0 => 92.5,
        1 => 84.0,
        2 => 76.5,
        3 => 68.0,
        _ => 58.5,
    };

    let mut strengths = Vec::new();
    let mut weaknesses = Vec::new();
    let mut themes = Vec::new();

    if payload.result == "win" {
        strengths.push("Conversao de vantagem e controle de iniciativa ate o encerramento.".to_string());
    }
    if mistake_count <= 1 {
        strengths.push("Solidez tatica: poucas pecas deixadas sem defesa durante a partida.".to_string());
    } else {
        strengths.push("Disposicao ativa para criar complicacoes no meio-jogo.".to_string());
    }

    if mistake_count == 0 {
        weaknesses.push("Mantenha o foco em acelerar o calculo em finais e sacrificios.".to_string());
        themes.push("Desvio".to_string());
        themes.push("Ataque Duplo".to_string());
    } else {
        for m in &payload.mistakes {
            if !themes.contains(&m.theme) {
                themes.push(m.theme.clone());
            }
        }
        weaknesses.push(format!(
            "Foram registrados {} momentos criticos onde havia um lance tatico ou defensivo mais preciso.",
            mistake_count
        ));
        weaknesses.push(format!(
            "Prioridade imediata de treino: {}.",
            themes.join(", ")
        ));
    }

    (base_accuracy, strengths, weaknesses, themes)
}
