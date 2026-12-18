use crate::models::{MistakeEntry, TrainingPuzzle};

/// Monta a fila de exercicios combinando:
/// 1) Erros reais salvos das partidas do usuario (prioridade maxima)
/// 2) Exercicios complementares que treinam os mesmos padroes mentais
pub fn build_training_queue(mistakes: Vec<MistakeEntry>, focus_theme: Option<String>) -> Vec<TrainingPuzzle> {
    let mut queue: Vec<TrainingPuzzle> = Vec::new();

    // 1. Exercicios gerados diretamente dos erros do usuario
    for m in mistakes {
        if let Some(ref filter) = focus_theme {
            if !filter.is_empty() && m.theme.to_lowercase() != filter.to_lowercase() {
                continue;
            }
        }
        queue.push(TrainingPuzzle {
            id: format!("mistake-{}", m.id),
            source: "partida".to_string(),
            title: format!("Seu erro na {}", m.opening_name),
            theme: m.theme.clone(),
            fen: m.fen.clone(),
            solution_uci: m.best_move.clone(),
            hint: format!("Voce jogou {}. Procure uma continuacao mais ativa.", m.played_move),
            explanation: m.explanation.clone(),
        });
    }

    // 2. Biblioteca complementar de padroes essenciais (Desvio, Sacrificio, Garfo, Finais)
    let complementary = vec![
        TrainingPuzzle {
            id: "comp-desvio-1".to_string(),
            source: "complementar".to_string(),
            title: "Desvio do Defensor da Oitava Fileira".to_string(),
            theme: "Desvio".to_string(),
            fen: "3r2k1/5ppp/8/8/8/8/5PPP/3QR1K1 w - - 0 1".to_string(),
            solution_uci: "d1d8".to_string(),
            hint: "A torre preta e a unica peca segurando a ultima fileira.".to_string(),
            explanation: "Sacrificar a Dama em d8 desvia a torre ou aplica mate imediato com Te8#.".to_string(),
        },
        TrainingPuzzle {
            id: "comp-garfo-1".to_string(),
            source: "complementar".to_string(),
            title: "Ataque Duplo de Cavalo no Centro".to_string(),
            theme: "Ataque Duplo".to_string(),
            fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4".to_string(),
            solution_uci: "f3g5".to_string(),
            hint: "Olhe para a casa f7 e o ponto mais fraco da posicao preta.".to_string(),
            explanation: "Cg5 pressiona f7 com duas pecas e prepara ataque duplo em d8 e h8.".to_string(),
        },
        TrainingPuzzle {
            id: "comp-sacrificio-1".to_string(),
            source: "complementar".to_string(),
            title: "Sacrificio de Bispo em h7 (Presente Grego)".to_string(),
            theme: "Sacrificio".to_string(),
            fen: "r1bq1rk1/ppp2ppp/2n1pn2/3p4/3P4/2NBPN2/PPP2PPP/R1BQ1RK1 w - - 0 7".to_string(),
            solution_uci: "d3h7".to_string(),
            hint: "O rei preto esta sem o cavalo em f6 bem protegido; abra a coluna h.".to_string(),
            explanation: "Bxh7+ desestrutura o roque e abre caminho para Cg5+ e Dh5.".to_string(),
        },
        TrainingPuzzle {
            id: "comp-final-1".to_string(),
            source: "final".to_string(),
            title: "Final de Torres: Corte do Rei Adversario".to_string(),
            theme: "Finais".to_string(),
            fen: "8/8/8/3k4/8/3K4/3P4/R7 w - - 0 1".to_string(),
            solution_uci: "a1a5".to_string(),
            hint: "Em finais de torres, mantenha o rei adversario afastado do peao passado.".to_string(),
            explanation: "Ta5+ afasta o rei preto e libera a avancada segura do peao em d.".to_string(),
        },
    ];

    for p in complementary {
        queue.push(p);
    }

    queue
}
