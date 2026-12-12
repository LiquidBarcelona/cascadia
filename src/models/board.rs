use laravel::auth::{Access, policy};
use laravel::db::{self, Builder, Condition, values};
use laravel::model::{BelongsTo, BelongsToMany, Faker, HasMany, IntoCreate, create, factory, join_row, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Activity, Column, Label, User, Workspace};

#[model]
pub struct Board {
    pub id: u64,
    pub workspace_id: u64,
    pub name: String,
    pub visibility: BoardVisibility,
    #[default]
    pub background: BoardBackground,
    pub archived_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub workspace: BelongsTo<Workspace>,
    #[belongs_to_many]
    pub members: BelongsToMany<User, BoardMembership>,
    #[belongs_to_many(table = "board_followers")]
    pub followers: BelongsToMany<User>,
    #[belongs_to_many(table = "board_favourites")]
    pub favourited_by: BelongsToMany<User>,
    #[belongs_to_many]
    pub visitors: BelongsToMany<User, BoardVisit>,
    #[has_many]
    pub columns: HasMany<Column>,
    #[has_many]
    pub labels: HasMany<Label>,
    #[has_many]
    pub activities: HasMany<Activity>,
}

impl Board {
    pub fn visible_to(user: &User) -> Condition {
        Board::workspace.exists_where(Workspace::members.exists_where(User::id.eq(user.id)))
            & (Board::members.exists_where(User::id.eq(user.id)) | Board::visibility.eq(BoardVisibility::Workspace))
    }

    pub fn is_active() -> Condition {
        Board::archived_at.is_null()
    }

    pub fn is_archived() -> Condition {
        Board::archived_at.is_not_null()
    }

    pub async fn role_of(&self, user: &User) -> laravel::Result<Option<BoardRole>> {
        let is_visible = Board::query()
            .filter(Board::id.eq(self.id) & Board::visible_to(user))
            .exists()
            .await?;
        if !is_visible {
            return Ok(None);
        }

        let membership = self.members().joined().find(user.id).await?;

        Ok(Some(membership.map_or(BoardRole::Observer, |member| member.join.role)))
    }

    /// Keeps only the latest visit per user: the home page lists boards by when they were last opened.
    pub async fn record_visit(&self, user: &User) -> laravel::Result<()> {
        db::table("board_visits")
            .upsert(
                values! { board_id: self.id, user_id: user.id, visited_at: laravel::now() },
                ["board_id", "user_id"],
                ["visited_at"],
            )
            .await?;

        Ok(())
    }

    pub fn ordered_columns(&self) -> Builder<Column> {
        self.columns().order_by(Column::position).order_by(Column::id)
    }

    pub fn ordered_labels(&self) -> Builder<Label> {
        self.labels().order_by(Label::name).order_by(Label::id)
    }

    pub fn assignable_members(&self) -> Builder<User> {
        self.members()
            .query()
            .filter(BoardMembership::role.is_in([BoardRole::Admin, BoardRole::Member]))
            .order_by(User::name)
            .order_by(User::id)
    }

    pub fn mentionable_members(&self) -> Builder<User> {
        let in_workspace = User::workspaces.exists_where(Workspace::id.eq(self.workspace_id));
        let members = match self.visibility {
            BoardVisibility::Private => self.members().query().filter(in_workspace),
            BoardVisibility::Workspace => User::query().filter(in_workspace),
        };

        members.order_by(User::name).order_by(User::id)
    }

    pub async fn admin_count(&self) -> laravel::Result<u64> {
        self.members()
            .query()
            .filter(BoardMembership::role.eq(BoardRole::Admin))
            .count()
            .await
    }
}

#[join_row(table = "board_visits")]
pub struct BoardVisit {
    pub visited_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum BoardVisibility {
    Private,
    Workspace,
}

/// The curated set a board admin picks from. Each name maps to a colour in the frontend
/// (`components/board/backgrounds.ts`), so a new one needs both sides.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum BoardBackground {
    Neutral,
    Blue,
    Sky,
    Teal,
    Green,
    Lime,
    Yellow,
    Orange,
    Red,
    Pink,
    Purple,
    Dawn,
    Ocean,
    Meadow,
    Dusk,
    Peach,
    Lagoon,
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
        Ok(match board.role_of(user).await? {
            Some(_) => Access::allow(),
            None => Access::deny("No tienes acceso a este tablero."),
        })
    }

    pub async fn comment(user: &User, board: &Board) -> laravel::Result<Access> {
        Ok(match board.role_of(user).await? {
            Some(_) => Access::allow(),
            None => Access::deny("No puedes comentar en este tablero."),
        })
    }

    pub async fn manage_cards(user: &User, board: &Board) -> laravel::Result<Access> {
        Ok(match board.role_of(user).await? {
            Some(BoardRole::Admin | BoardRole::Member) => Access::allow(),
            _ => Access::deny("Solo los miembros del tablero pueden modificar sus tarjetas."),
        })
    }

    pub async fn delete_cards(user: &User, board: &Board) -> laravel::Result<Access> {
        Ok(if is_visible_to_workspace_admin(user, board).await? {
            Access::allow()
        } else {
            Access::deny("Solo los administradores del espacio pueden eliminar tarjetas.")
        })
    }

    pub async fn archive(user: &User, board: &Board) -> laravel::Result<Access> {
        let allowed = match board.role_of(user).await? {
            Some(BoardRole::Admin) => true,
            Some(_) => {
                Workspace::find_or_fail(board.workspace_id)
                    .await?
                    .has_admin(user)
                    .await?
            }
            None => false,
        };

        Ok(if allowed {
            Access::allow()
        } else {
            Access::deny("Solo los administradores del tablero o del espacio pueden archivarlo.")
        })
    }

    pub async fn delete(user: &User, board: &Board) -> laravel::Result<Access> {
        Ok(if is_visible_to_workspace_admin(user, board).await? {
            Access::allow()
        } else {
            Access::deny("Solo los administradores del espacio pueden eliminar tableros.")
        })
    }

    pub async fn configure(user: &User, board: &Board) -> laravel::Result<Access> {
        Ok(match board.role_of(user).await? {
            Some(BoardRole::Admin) => Access::allow(),
            _ => Access::deny("Solo los administradores del tablero pueden configurarlo."),
        })
    }
}

async fn is_visible_to_workspace_admin(user: &User, board: &Board) -> laravel::Result<bool> {
    Ok(board.role_of(user).await?.is_some()
        && Workspace::find_or_fail(board.workspace_id)
            .await?
            .has_admin(user)
            .await?)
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
