use laravel::auth::{Access, policy};
use laravel::model::{BelongsTo, BelongsToMany, Faker, HasMany, IntoCreate, create, factory, join_row, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Board, Invitation, User};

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
