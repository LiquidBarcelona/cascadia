use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::lang::t;
use crate::models::{Board, Card, Column, User};

pub async fn index(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let on_visible_active_column = Card::column
        .exists_where(Column::is_active() & Column::board.exists_where(Board::is_active() & Board::visible_to(&user)));
    // PostgreSQL sorts NULLs last in ascending order, so undated cards come after dated ones.
    let cards = Card::query()
        .filter(Card::is_active() & Card::assignees.exists_where(User::id.eq(user.id)) & on_visible_active_column)
        .order_by(Card::due_at)
        .order_by(Card::id)
        .with((Card::labels, Card::column.with(Column::board)))
        .get()
        .await?;

    head::merge(Head::new().title(t("titles.my_tasks")));

    Ok(inertia::render("MyTasks", props! { cards }))
}
