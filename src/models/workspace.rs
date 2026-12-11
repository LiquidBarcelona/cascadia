use laravel::auth::{Access, policy};
use laravel::db::{self, col};
use laravel::model::{BelongsTo, BelongsToMany, Faker, HasMany, IntoCreate, create, factory, join_row, joined, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Board, BoardMembership, BoardRole, Invitation, User};

#[model]
pub struct Workspace {
    pub id: u64,
    pub name: String,
    pub description: Option<String>,
    pub owner_id: u64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub owner: BelongsTo<User>,
    #[belongs_to_many]
    pub members: BelongsToMany<User, Membership>,
    #[has_many]
    pub boards: HasMany<Board>,
    #[has_many]
    pub invitations: HasMany<Invitation>,
}

impl Workspace {
    pub async fn has_member(&self, user: &User) -> laravel::Result<bool> {
        self.members().query().filter(User::id.eq(user.id)).exists().await
    }

    pub async fn has_admin(&self, user: &User) -> laravel::Result<bool> {
        self.members()
            .query()
            .filter(User::id.eq(user.id) & Membership::role.eq(WorkspaceRole::Admin))
            .exists()
            .await
    }

    pub async fn admin_count(&self) -> laravel::Result<u64> {
        self.members()
            .query()
            .filter(Membership::role.eq(WorkspaceRole::Admin))
            .count()
            .await
    }

    // Boards that would be left without an admin if this user went away.
    pub async fn boards_only_administered_by(&self, user: &User) -> laravel::Result<Vec<Board>> {
        let administered = self
            .boards()
            .filter(Board::members.exists_where(User::id.eq(user.id) & BoardMembership::role.eq(BoardRole::Admin)))
            .order_by(Board::name)
            .get()
            .await?;

        let mut orphaned = Vec::new();
        for board in administered {
            if board.admin_count().await? <= 1 {
                orphaned.push(board);
            }
        }

        Ok(orphaned)
    }

    // Comments, mentions and activity keep pointing at the user, so their name stays in the history.
    // Boards the user alone administered go to `heir`, so none is left without an admin.
    pub async fn remove_member(&self, user: &User, heir: &User) -> laravel::Result<()> {
        let orphaned = self.boards_only_administered_by(user).await?;
        let boards = db::table("boards")
            .select(["id"])
            .filter(col("workspace_id").eq(self.id));
        let columns = db::table("columns")
            .select(["id"])
            .filter(col("board_id").is_in(boards.clone()));
        let cards = db::table("cards")
            .select(["id"])
            .filter(col("column_id").is_in(columns));
        let of_user = col("user_id").eq(user.id);

        db::transaction(async |_| {
            for board in &orphaned {
                let admin = joined!(BoardMembership { role: BoardRole::Admin });
                if board.members().find(heir.id).await?.is_some() {
                    board.members().update_join_row(heir, admin).await?;
                } else {
                    board.members().attach((heir, admin)).await?;
                }
            }
            db::table("card_user")
                .filter(of_user.clone() & col("card_id").is_in(cards.clone()))
                .delete()
                .await?;
            db::table("card_followers")
                .filter(of_user.clone() & col("card_id").is_in(cards.clone()))
                .delete()
                .await?;
            db::table("board_followers")
                .filter(of_user.clone() & col("board_id").is_in(boards.clone()))
                .delete()
                .await?;
            db::table("board_user")
                .filter(of_user.clone() & col("board_id").is_in(boards.clone()))
                .delete()
                .await?;
            self.members().detach(user).await?;

            Ok(())
        })
        .await
    }
}

#[join_row(table = "workspace_user")]
pub struct Membership {
    pub role: WorkspaceRole,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum WorkspaceRole {
    Admin,
    Member,
}

pub struct WorkspacePolicy;

#[policy]
impl WorkspacePolicy {
    pub async fn view(user: &User, workspace: &Workspace) -> laravel::Result<Access> {
        Ok(if workspace.has_member(user).await? {
            Access::allow()
        } else {
            Access::deny("No tienes acceso a este espacio de trabajo.")
        })
    }

    pub async fn manage_members(user: &User, workspace: &Workspace) -> laravel::Result<Access> {
        Ok(if workspace.has_admin(user).await? {
            Access::allow()
        } else {
            Access::deny("Solo los administradores del espacio pueden gestionar sus miembros.")
        })
    }
}

#[factory(Workspace)]
pub struct WorkspaceFactory;

impl WorkspaceFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Workspace> {
        create!(Workspace {
            name: fake.company(),
            description: fake.sentence(),
            owner: User::factory(),
        })
    }
}
