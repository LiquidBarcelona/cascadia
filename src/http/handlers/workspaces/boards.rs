pub mod activities;
pub mod archives;
pub mod backgrounds;
pub mod cards;
pub mod columns;
pub mod favourites;
pub mod follows;
pub mod labels;
pub mod members;
pub mod names;

use laravel::db::{self, Condition};
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, joined, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{
    Activity, Attachment, Board, BoardBackground, BoardMembership, BoardPolicy, BoardRole, BoardVisibility, Card,
    ChecklistItem, Column, Comment, Label, User, Workspace, WorkspacePolicy,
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
    #[fill(skip)]
    source_board_id: Option<u64>,
}

#[laravel::query]
#[derive(Serialize)]
pub struct CardFilters {
    #[default]
    #[validate(max_length(255))]
    q: String,
    /// Comma-separated `me` or user ids; a card matches when any of them is assigned.
    assignee: Option<String>,
    /// Comma-separated label ids; a card matches when it has any of them.
    label: Option<String>,
    /// Comma-separated `overdue`, `today`, `week` or `none`; a card matches any of them.
    due: Option<String>,
}

impl CardFilters {
    fn condition(&self, user: &User) -> laravel::Result<Condition> {
        let mut condition = Card::is_active();
        if !self.q.is_empty() {
            condition &= Card::title.contains(&self.q) | Card::description.contains(&self.q);
        }
        let assignees = self.assignee_ids(user);
        if !assignees.is_empty() {
            condition &= Card::assignees.exists_where(User::id.is_in(&assignees));
        }
        let labels: Vec<u64> = values(&self.label).filter_map(|id| id.parse().ok()).collect();
        if !labels.is_empty() {
            condition &= Card::labels.exists_where(Label::id.is_in(&labels));
        }
        if let Some(due) = self.due_condition()? {
            condition &= due;
        }

        Ok(condition)
    }

    fn assignee_ids(&self, user: &User) -> Vec<u64> {
        values(&self.assignee)
            .filter_map(|assignee| match assignee {
                "me" => Some(user.id),
                id => id.parse().ok(),
            })
            .collect()
    }

    fn due_condition(&self) -> laravel::Result<Option<Condition>> {
        let today = laravel::now().start_of_day()?;
        let mut any: Option<Condition> = None;
        for due in values(&self.due) {
            let range = match due {
                "overdue" => Card::due_at.is_before_today(),
                "today" => !Card::due_at.is_before_today() & Card::due_at.lt(today.plus(1.days())),
                "week" => !Card::due_at.is_before_today() & Card::due_at.lt(today.plus(8.days())),
                "none" => Card::due_at.is_null(),
                _ => continue,
            };
            any = Some(match any {
                Some(previous) => previous | range,
                None => range,
            });
        }

        Ok(any)
    }
}

fn values(list: &Option<String>) -> impl Iterator<Item = &str> {
    list.as_deref()
        .unwrap_or_default()
        .split(',')
        .map(str::trim)
        .filter(|value| !value.is_empty())
}

#[laravel::input(fills = Board)]
#[validate(authenticated)]
pub struct EditBoard {
    #[validate(required.message("Elige quién puede ver el tablero."))]
    visibility: BoardVisibility,
}

pub async fn create(Authenticated(user): Authenticated<User>, workspace: Workspace) -> laravel::Result<Page> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    let boards = workspace
        .boards()
        .filter(Board::is_active() & Board::visible_to(&user))
        .order_by(Board::name)
        .get()
        .await?;

    head::merge(Head::new().title("Nuevo tablero"));

    Ok(inertia::render(
        "workspaces/boards/Create",
        props! { workspace, boards },
    ))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    workspace: Workspace,
    Valid(input): Valid<NewBoard>,
) -> laravel::Result<Redirect> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    let source = match input.source_board_id {
        Some(id) => Some(copyable_board(&user, &workspace, id).await?),
        None => None,
    };

    let board = db::transaction(async |_| {
        let board = create!(Board {
            workspace: &workspace,
            background: source
                .as_ref()
                .map_or(BoardBackground::Neutral, |source| source.background),
            ..&input
        })
        .await?;

        board
            .members()
            .attach((&user, joined!(BoardMembership { role: BoardRole::Admin })))
            .await?;

        if let Some(source) = &source {
            copy_structure(source, &board).await?;
        }

        Ok(board)
    })
    .await?;

    Ok(redirect!(show, &board))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, board: Board) -> laravel::Result<Redirect> {
    user.authorize(BoardPolicy::delete, &board).await?;

    // A stale archived list must not destroy a board that someone has restored meanwhile...
    if board.archived_at.is_none() {
        invalid!(board => "Archiva el tablero antes de eliminarlo.");
    }

    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    let status = format!("Has eliminado el tablero {}.", board.name);
    let column_ids: Vec<u64> = board.columns().get().await?.iter().map(|column| column.id).collect();
    let card_ids: Vec<u64> = Card::query()
        .filter(Card::column_id.is_in(&column_ids))
        .get()
        .await?
        .iter()
        .map(|card| card.id)
        .collect();
    let attachments = Attachment::query()
        .filter(Attachment::card_id.is_in(&card_ids))
        .get()
        .await?;
    board.delete().await?;
    Attachment::delete_files(&attachments).await?;

    Ok(redirect!(super::show, &workspace).with("status", status))
}

async fn copyable_board(user: &User, workspace: &Workspace, id: u64) -> laravel::Result<Board> {
    let source = workspace
        .boards()
        .filter(Board::id.eq(id) & Board::visible_to(user))
        .first()
        .await?;

    match source {
        Some(source) => Ok(source),
        None => invalid!(source_board_id => "Elige un tablero de este espacio que puedas ver."),
    }
}

async fn copy_structure(source: &Board, board: &Board) -> laravel::Result<()> {
    let columns = source.ordered_columns().filter(Column::is_active()).get().await?;
    for (position, column) in (0..).zip(&columns) {
        create!(Column {
            board,
            name: &column.name,
            position,
        })
        .await?;
    }

    for label in source.ordered_labels().get().await? {
        create!(Label {
            board,
            name: &label.name,
            colour: label.colour,
        })
        .await?;
    }

    Ok(())
}

pub async fn show(
    Authenticated(user): Authenticated<User>,
    board: Board,
    Query(filters): Query<CardFilters>,
) -> laravel::Result<Page> {
    user.authorize(BoardPolicy::view, &board).await?;

    board.record_visit(&user).await?;
    head::merge(Head::new().title(&board.name));

    board_page(&user, &board, None, filters).await
}

pub async fn board_page(
    user: &User,
    board: &Board,
    mut card: Option<Card>,
    filters: CardFilters,
) -> laravel::Result<Page> {
    let can_configure = user.can(BoardPolicy::configure, board).await?;
    let can_manage_cards = user.can(BoardPolicy::manage_cards, board).await?;
    let can_delete_cards = user.can(BoardPolicy::delete_cards, board).await?;
    let can_archive = user.can(BoardPolicy::archive, board).await?;
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    let columns = board
        .ordered_columns()
        .filter(Column::is_active())
        .with_count(Column::cards.query(|cards| cards.filter(Card::is_active())))
        .get()
        .await?;
    let archived_columns = if can_configure {
        board.ordered_columns().filter(Column::is_archived()).get().await?
    } else {
        Vec::new()
    };
    let labels = board.ordered_labels().get().await?;
    let assignable = board.assignable_members().get().await?;
    let column_ids: Vec<u64> = columns.iter().map(|column| column.id).collect();
    let cards = Card::query()
        .filter(Card::column_id.is_in(&column_ids) & filters.condition(user)?)
        .order_by(Card::position)
        .order_by(Card::id)
        .with((Card::labels, Card::assignees, Card::checklist_items))
        .with_count((Card::comments, Card::attachments))
        .with_exists(Card::followers.query(|followers| followers.filter(User::id.eq(user.id))))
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
    let activities = match &card {
        Some(card) => {
            card.activities()
                .order_by(Activity::created_at.desc())
                .order_by(Activity::id.desc())
                .with(Activity::user)
                .get()
                .await?
        }
        None => Vec::new(),
    };
    let (comments, mentionable) = match &card {
        Some(card) => (
            card.ordered_comments()
                .with((Comment::user, Comment::mentions))
                .get()
                .await?,
            board.mentionable_members().get().await?,
        ),
        None => (Vec::new(), Vec::new()),
    };
    let following_board = board.followers().find(user.id).await?.is_some();
    let favourite = board.favourited_by().find(user.id).await?.is_some();
    let members = board.members().query().order_by(User::name).get().await?;
    let following_card = match &card {
        Some(card) => card.followers().find(user.id).await?.is_some(),
        None => false,
    };
    if let Some(card) = &mut card {
        card.load((
            Card::column,
            Card::labels,
            Card::assignees,
            Card::followers.query(|followers| followers.order_by(User::name)),
            Card::checklist_items.query(|items| items.order_by(ChecklistItem::position).order_by(ChecklistItem::id)),
            Card::attachments
                .query(|attachments| attachments.order_by(Attachment::created_at).order_by(Attachment::id)),
        ))
        .await?;
    }

    Ok(inertia::render(
        "boards/Show",
        props! { board, workspace, can_configure, can_archive, can_manage_cards, can_delete_cards, columns, archived_columns, cards, archived_cards, card, following_board, following_card, favourite, members, activities, comments, mentionable, labels, assignable, filters },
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
