mod inspire;

use laravel::model::update;
use laravel::notification;
use laravel::prelude::*;
use laravel::schedule::{self, Schedule};

use crate::http::handlers::workspaces::boards::cards::board_of;
use crate::models::{Board, Card, Column};
use crate::notifications::CardDueSoon;

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule.command("inspire").hourly();
    schedule
        .call(send_due_soon_notices)
        .name("due-soon-notices")
        .hourly()
        .without_overlapping();
}

/// Tells the watchers of every active card that is due within the next 24 hours, once per due date.
/// A due date is a calendar day stored as 00:00 UTC, and the card is due at the end of that day.
pub async fn send_due_soon_notices() -> laravel::Result<()> {
    let now = laravel::now();
    let on_active_board =
        Card::column.exists_where(Column::is_active() & Column::board.exists_where(Board::is_active()));
    let cards = Card::query()
        .filter(
            Card::is_active()
                & on_active_board
                & Card::due_at.gt(now.minus(1.day()))
                & Card::due_at.le(now)
                & Card::due_soon_notified_for.is_distinct_from(Card::due_at),
        )
        .get()
        .await?;

    for mut card in cards {
        let Some(due_at) = card.due_at else { continue };
        let board = board_of(&card).await?;
        let due_on = due_at.in_tz("UTC")?.date();
        for watcher in card.all_watchers(&board).await? {
            notification::to(&watcher)
                .send(CardDueSoon::new(&card, &board, due_on))
                .await?;
        }
        update!(card {
            due_soon_notified_for: Some(due_at)
        })
        .await?;
    }

    Ok(())
}
