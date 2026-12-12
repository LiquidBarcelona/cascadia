use laravel::prelude::*;
use serde::Serialize;

use crate::models::{Board, Card, Column, User};

const LIMIT: u64 = 8;

#[laravel::query]
pub struct SearchQuery {
    #[default]
    #[validate(max_length(255))]
    q: String,
}

#[derive(Serialize)]
pub struct Results {
    boards: Vec<BoardResult>,
    cards: Vec<CardResult>,
}

#[derive(Serialize)]
pub struct BoardResult {
    id: u64,
    name: String,
    workspace: String,
}

#[derive(Serialize)]
pub struct CardResult {
    id: u64,
    title: String,
    board: BoardRef,
}

#[derive(Serialize)]
pub struct BoardRef {
    id: u64,
    name: String,
}

/// What the command palette finds: active boards and cards the user can see.
pub async fn index(
    Authenticated(user): Authenticated<User>,
    Query(search): Query<SearchQuery>,
) -> laravel::Result<Json<Results>> {
    let q = search.q.trim();
    if q.is_empty() {
        return Ok(Json(Results {
            boards: vec![],
            cards: vec![],
        }));
    }

    let visible_board = Board::is_active() & Board::visible_to(&user);

    let boards = Board::query()
        .filter(visible_board.clone() & Board::name.contains(q))
        .order_by(Board::name)
        .limit(LIMIT)
        .with(Board::workspace)
        .get()
        .await?
        .into_iter()
        .map(|board| BoardResult {
            id: board.id,
            workspace: board.workspace.name.clone(),
            name: board.name,
        })
        .collect();

    let on_visible_column = Card::column.exists_where(Column::is_active() & Column::board.exists_where(visible_board));
    let cards = Card::query()
        .filter(Card::is_active() & on_visible_column & Card::title.contains(q))
        .order_by(Card::updated_at.desc())
        .limit(LIMIT)
        .with(Card::column.with(Column::board))
        .get()
        .await?
        .into_iter()
        .map(|card| CardResult {
            id: card.id,
            board: BoardRef {
                id: card.column.board.id,
                name: card.column.board.name.clone(),
            },
            title: card.title,
        })
        .collect();

    Ok(Json(Results { boards, cards }))
}
