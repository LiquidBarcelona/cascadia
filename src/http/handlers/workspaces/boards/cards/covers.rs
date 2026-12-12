use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;
use serde_json::json;

use crate::events;
use crate::models::{Activity, ActivityType, Attachment, BoardPolicy, Card, LabelColour, User};

const IMAGE_EXTENSIONS: [&str; 6] = ["jpg", "jpeg", "png", "gif", "webp", "bmp"];

#[laravel::input]
#[validate(authenticated)]
pub struct NewCover {
    #[validate(
        required_without(attachment_id).message("Elige un color o una imagen."),
        prohibits(attachment_id).message("Elige un color o una imagen, no los dos."),
    )]
    colour: Option<LabelColour>,
    attachment_id: Option<u64>,
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    mut card: Card,
    Valid(input): Valid<NewCover>,
) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let image = match input.attachment_id {
        Some(id) => match card.attachments().find(id).await? {
            Some(attachment) if is_image(&attachment) => Some(attachment),
            _ => invalid!(attachment_id => "Elige una imagen adjunta a esta tarjeta."),
        },
        None => None,
    };
    let cover_attachment_id = image.as_ref().map(|image| image.id);
    if (card.cover_colour, card.cover_attachment_id) == (input.colour, cover_attachment_id) {
        return Ok(Redirect::back());
    }

    update!(card {
        cover_colour: input.colour,
        cover_attachment_id,
    })
    .await?;
    let data = match &image {
        Some(image) => json!({ "attachment": image.name }),
        None => json!({ "colour": input.colour }),
    };
    Activity::on_card(&user, board.id, &card, ActivityType::CoverSet, data).await?;
    events::card_updated(&board, &card).await?;

    Ok(Redirect::back())
}

pub async fn destroy(Authenticated(user): Authenticated<User>, mut card: Card) -> laravel::Result<Redirect> {
    let board = super::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    if card.cover_colour.is_some() || card.cover_attachment_id.is_some() {
        update!(card {
            cover_colour: None,
            cover_attachment_id: None,
        })
        .await?;
        Activity::on_card(&user, board.id, &card, ActivityType::CoverRemoved, json!({})).await?;
        events::card_updated(&board, &card).await?;
    }

    Ok(Redirect::back())
}

fn is_image(attachment: &Attachment) -> bool {
    attachment
        .name
        .rsplit_once('.')
        .is_some_and(|(_, extension)| IMAGE_EXTENSIONS.contains(&extension.to_ascii_lowercase().as_str()))
}
