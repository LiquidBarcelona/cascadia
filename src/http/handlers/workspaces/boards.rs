pub mod cards;
pub mod columns;
pub mod labels;
pub mod members;

use laravel::db;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, joined, update};
use laravel::prelude::*;

use crate::models::{
    Board, BoardMembership, BoardPolicy, BoardRole, BoardVisibility, Card, ChecklistItem, Column, User, Workspace,
    WorkspacePolicy,
};

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct NewBoard {
    #[validate(
        required.message("Introduce un nombre para el tablero."),
        max_length(255).message("El nombre no puede tener más de :max caracteres."),
    )]
    name: String,
    #[validate(required.message("Elige quién puede ver el tablero."))]
    visibility: BoardVisibility,
}

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct EditBoard {
    #[validate(required.message("Elige quién puede ver el tablero."))]
    visibility: BoardVisibility,
}

pub async fn create(Authenticated(user): Authenticated<User>, workspace: Workspace) -> laravel::Result<Page> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    head::merge(Head::new().title("Nuevo tablero"));

    Ok(inertia::render("workspaces/boards/Create", props! { workspace }))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    workspace: Workspace,
    Valid(input): Valid<NewBoard>,
) -> laravel::Result<Redirect> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    let board = db::transaction(async |_| {
        let board = create!(Board {
            workspace: &workspace,
            ..input
        })
        .await?;

        board
            .members()
            .attach((&user, joined!(BoardMembership { role: BoardRole::Admin })))
            .await?;

        Ok(board)
    })
    .await?;

    Ok(redirect!(show, &board))
}

pub async fn show(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Page> {
    user.authorize(BoardPolicy::view, &board).await?;

    head::merge(Head::new().title(&board.name));

    board_page(&user, &board, None).await
}

pub async fn board_page(user: &User, board: &Board, mut card: Option<Card>) -> laravel::Result<Page> {
    let can_configure = user.can(BoardPolicy::configure, board).await?;
    let can_manage_cards = user.can(BoardPolicy::manage_cards, board).await?;
    let can_delete_cards = user.can(BoardPolicy::delete_cards, board).await?;
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    let columns = board.ordered_columns().filter(Column::is_active()).get().await?;
    let archived_columns = if can_configure {
        board.ordered_columns().filter(Column::is_archived()).get().await?
    } else {
        Vec::new()
    };
    let labels = board.ordered_labels().get().await?;
    let assignable = board.assignable_members().get().await?;
    let column_ids: Vec<u64> = columns.iter().map(|column| column.id).collect();
    let cards = Card::query()
        .filter(Card::column_id.is_in(&column_ids) & Card::is_active())
        .order_by(Card::position)
        .order_by(Card::id)
        .with((Card::labels, Card::assignees, Card::checklist_items))
        .get()
        .await?;
    let archived_cards = if can_manage_cards || can_delete_cards {
        let every_column: Vec<u64> = board.columns().get().await?.iter().map(|column| column.id).collect();
        Card::query()
            .filter(Card::column_id.is_in(&every_column) & Card::is_archived())
            .order_by(Card::archived_at.desc())
            .order_by(Card::id.desc())
            .with(Card::column)
            .get()
            .await?
    } else {
        Vec::new()
    };
    if let Some(card) = &mut card {
        card.load((
            Card::labels,
            Card::assignees,
            Card::checklist_items.query(|items| items.order_by(ChecklistItem::position).order_by(ChecklistItem::id)),
        ))
        .await?;
    }

    Ok(inertia::render(
        "boards/Show",
        props! { board, workspace, can_configure, can_manage_cards, can_delete_cards, columns, archived_columns, cards, archived_cards, card, labels, assignable },
    ))
}

pub async fn edit(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Page> {
    user.authorize(BoardPolicy::configure, &board).await?;

    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    let members = board
        .members()
        .joined()
        .query(|members| members.order_by(User::name))
        .get()
        .await?;
    let member_ids: Vec<u64> = members.iter().map(|member| member.id).collect();
    let candidates = workspace
        .members()
        .query()
        .filter(User::id.is_not_in(&member_ids))
        .order_by(User::name)
        .get()
        .await?;

    let labels = board.ordered_labels().get().await?;

    head::merge(Head::new().title(format!("Configuración de {}", board.name)));

    Ok(inertia::render(
        "boards/Edit",
        props! { board, workspace, members, candidates, labels },
    ))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut board: Board,
    Valid(input): Valid<EditBoard>,
) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::configure, &board).await?;

    update!(board { ..input }).await?;

    Ok(redirect!(edit, &board).with("status", "Has cambiado la visibilidad del tablero."))
}
