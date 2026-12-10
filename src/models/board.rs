use laravel::auth::{Access, policy};
use laravel::db::Condition;
use laravel::model::{BelongsTo, BelongsToMany, Faker, IntoCreate, create, factory, join_row, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{User, Workspace};

#[model]
pub struct Board {
    pub id: u64,
    pub workspace_id: u64,
    pub name: String,
    pub visibility: BoardVisibility,
    pub archived_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub workspace: BelongsTo<Workspace>,
    #[belongs_to_many]
    pub members: BelongsToMany<User, BoardMembership>,
}

impl Board {
    pub fn visible_to(user: &User) -> Condition {
        Board::workspace.exists_where(Workspace::members.exists_where(User::id.eq(user.id)))
            & (Board::members.exists_where(User::id.eq(user.id)) | Board::visibility.eq(BoardVisibility::Workspace))
    }

    pub fn is_active() -> Condition {
        Board::archived_at.is_null()
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum BoardVisibility {
    Private,
    Workspace,
}

#[join_row(table = "board_user")]
pub struct BoardMembership {
    pub role: BoardRole,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum BoardRole {
    Admin,
    Member,
    Observer,
}

pub struct BoardPolicy;

#[policy]
impl BoardPolicy {
    pub async fn view(user: &User, board: &Board) -> laravel::Result<Access> {
        let is_visible = Board::query()
            .filter(Board::id.eq(board.id) & Board::visible_to(user))
            .exists()
            .await?;

        Ok(if is_visible {
            Access::allow()
        } else {
            Access::deny("No tienes acceso a este tablero.")
        })
    }
}

#[factory(Board)]
pub struct BoardFactory;

impl BoardFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Board> {
        create!(Board {
            workspace: Workspace::factory(),
            name: fake.words(2),
            visibility: BoardVisibility::Workspace,
        })
    }
}
