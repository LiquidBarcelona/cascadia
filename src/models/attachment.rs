use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::storage;
use laravel::time::Timestamp;

use crate::models::{Card, User};

#[model]
pub struct Attachment {
    pub id: u64,
    pub card_id: u64,
    pub user_id: u64,
    pub name: String,
    #[serde(skip)]
    pub path: String,
    pub size: u64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub card: BelongsTo<Card>,
    #[belongs_to]
    pub user: BelongsTo<User>,
}

impl Attachment {
    /// Attachments are private: they are only served through the authorized download route.
    pub const DISK: &str = "local";

    pub async fn delete_files(attachments: &[Attachment]) -> laravel::Result<()> {
        let disk = storage::disk(Self::DISK)?;
        for attachment in attachments {
            disk.delete(&attachment.path).await?;
        }

        Ok(())
    }
}

#[factory(Attachment)]
pub struct AttachmentFactory;

impl AttachmentFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Attachment> {
        create!(Attachment {
            card: Card::factory(),
            user: User::factory(),
            name: format!("{}.pdf", fake.word()),
            path: format!("attachments/{}.pdf", fake.uuid()),
            size: 1024_u64,
        })
    }
}
