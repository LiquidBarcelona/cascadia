use laravel::auth::{Access, policy};
use laravel::model::{BelongsTo, BelongsToMany, Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::{Card, User};

#[model]
pub struct Comment {
    pub id: u64,
    pub card_id: u64,
    pub user_id: u64,
    pub body: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub card: BelongsTo<Card>,
    #[belongs_to]
    pub user: BelongsTo<User>,
    #[belongs_to_many(table = "comment_user")]
    pub mentions: BelongsToMany<User>,
}

impl Comment {
    pub fn mentioned_in<'a>(body: &str, members: &'a [User]) -> Vec<&'a User> {
        let mut mentioned: Vec<&User> = Vec::new();
        for (at, _) in body.match_indices('@') {
            let rest = &body[at + 1..];
            let member = members
                .iter()
                .filter(|member| !member.name.is_empty() && is_name_at_start(rest, &member.name))
                .max_by_key(|member| member.name.len());
            if let Some(member) = member
                && !mentioned.iter().any(|known| known.id == member.id)
            {
                mentioned.push(member);
            }
        }

        mentioned
    }
}

fn is_name_at_start(text: &str, name: &str) -> bool {
    let Some(prefix) = text.get(..name.len()) else {
        return false;
    };

    prefix.to_lowercase() == name.to_lowercase()
        && !text[name.len()..].chars().next().is_some_and(char::is_alphanumeric)
}

pub struct CommentPolicy;

#[policy]
impl CommentPolicy {
    pub fn update(user: &User, comment: &Comment) -> Access {
        if user.id == comment.user_id {
            Access::allow()
        } else {
            Access::deny("Solo puedes editar tus propios comentarios.")
        }
    }

    pub fn delete(user: &User, comment: &Comment) -> Access {
        if user.id == comment.user_id {
            Access::allow()
        } else {
            Access::deny("Solo puedes eliminar tus propios comentarios.")
        }
    }
}

#[factory(Comment)]
pub struct CommentFactory;

impl CommentFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Comment> {
        create!(Comment {
            card: Card::factory(),
            user: User::factory(),
            body: fake.sentence(),
        })
    }
}
