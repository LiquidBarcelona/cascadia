use laravel::db::Condition;
use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{User, Workspace, WorkspaceRole};

#[model]
pub struct Invitation {
    pub id: u64,
    pub workspace_id: u64,
    pub inviter_id: u64,
    pub email: String,
    pub role: WorkspaceRole,
    pub accepted_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub workspace: BelongsTo<Workspace>,
    #[belongs_to]
    pub inviter: BelongsTo<User>,
}

impl Invitation {
    pub fn is_pending() -> Condition {
        Invitation::accepted_at.is_null()
    }
}

#[factory(Invitation)]
pub struct InvitationFactory;

impl InvitationFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Invitation> {
        create!(Invitation {
            workspace: Workspace::factory(),
            inviter: User::factory(),
            email: fake.unique().email(),
            role: WorkspaceRole::Member,
        })
    }
}
