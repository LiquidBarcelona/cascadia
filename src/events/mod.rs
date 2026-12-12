use laravel::broadcast;
use laravel::event::Event;

use crate::models::{Board, Card};

#[derive(Event)]
pub struct ExampleEvent {
    pub id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardCreated {
    pub board_id: u64,
    pub card_id: u64,
    pub column_id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardMoved {
    pub board_id: u64,
    pub card_id: u64,
    pub column_id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardArchived {
    pub board_id: u64,
    pub card_id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardRestored {
    pub board_id: u64,
    pub card_id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardDeleted {
    pub board_id: u64,
    pub card_id: u64,
}

/// Anything else that changes a card: its title, description, due date, labels, assignees,
/// checklist, attachments or comments.
#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardUpdated {
    pub board_id: u64,
    pub card_id: u64,
}

/// A column added, renamed, moved, archived or restored.
#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct ColumnsChanged {
    pub board_id: u64,
}

/// The board's own settings changed (for now, its background).
#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct BoardUpdated {
    pub board_id: u64,
}

/// A notice written for one user, so their header bell counts it without a refresh.
#[derive(Event)]
#[event(broadcast(private = "users.{user_id}"))]
pub struct NotificationReceived {
    pub user_id: u64,
}

pub async fn card_updated(board: &Board, card: &Card) -> laravel::Result<()> {
    broadcast::event(CardUpdated {
        board_id: board.id,
        card_id: card.id,
    })
    .to_others()
    .await
}

pub async fn columns_changed(board: &Board) -> laravel::Result<()> {
    broadcast::event(ColumnsChanged { board_id: board.id })
        .to_others()
        .await
}

pub async fn board_updated(board: &Board) -> laravel::Result<()> {
    broadcast::event(BoardUpdated { board_id: board.id }).to_others().await
}

pub async fn notification_received(user_id: u64) -> laravel::Result<()> {
    broadcast::event(NotificationReceived { user_id }).await
}
