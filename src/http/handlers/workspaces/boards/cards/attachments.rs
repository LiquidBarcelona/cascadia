use laravel::http::UploadedFile;
use laravel::http::middleware::LimitUploads;
use laravel::model::create;
use laravel::prelude::*;
use laravel::storage::{self, FileResponse};
use laravel::validation::{Field, RuleError, ValidationRule};
use serde_json::json;

use crate::events;
use crate::http::handlers::workspaces::boards::cards;
use crate::models::{Activity, ActivityType, Attachment, BoardPolicy, Card, User};

/// Room for a full batch of ten 10 MB files plus the multipart overhead...
pub fn upload_limit() -> LimitUploads {
    LimitUploads::megabytes(101)
}

#[laravel::input]
#[validate(authenticated)]
pub struct NewAttachments {
    #[validate(
        required.message("Elige al menos un archivo."),
        max_items(10).message("Puedes subir como máximo :max archivos a la vez."),
        each(
            max_kilobytes(10240).message("Cada archivo puede ocupar como máximo 10 MB."),
            AllowedType,
        ),
    )]
    files: Vec<UploadedFile>,
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    card: Card,
    Valid(input): Valid<NewAttachments>,
) -> laravel::Result<Redirect> {
    let board = cards::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    for file in &input.files {
        let path = file
            .store(format!("attachments/{}", card.id))
            .disk(Attachment::DISK)
            .await?;
        create!(Attachment {
            card: &card,
            user: &user,
            name: file.client_name(),
            path,
            size: file.size(),
        })
        .await?;
        let data = json!({ "attachment": file.client_name() });
        Activity::on_card(&user, board.id, &card, ActivityType::AttachmentAdded, data).await?;
    }
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

pub async fn show(Authenticated(user): Authenticated<User>, attachment: Attachment) -> laravel::Result<FileResponse> {
    let card = Card::find_or_fail(attachment.card_id).await?;
    user.authorize(BoardPolicy::view, &cards::board_of(&card).await?)
        .await?;

    Ok(storage::disk(Attachment::DISK)?
        .download(&attachment.path)?
        .name(&attachment.name))
}

pub async fn destroy(Authenticated(user): Authenticated<User>, attachment: Attachment) -> laravel::Result<Redirect> {
    let card = Card::find_or_fail(attachment.card_id).await?;
    let board = cards::board_of(&card).await?;
    user.authorize(BoardPolicy::manage_cards, &board).await?;

    let data = json!({ "attachment": attachment.name });
    attachment.clone().delete().await?;
    Attachment::delete_files(&[attachment]).await?;
    Activity::on_card(&user, board.id, &card, ActivityType::AttachmentRemoved, data).await?;
    events::card_updated(&board, &card).await?;

    Ok(redirect!(cards::show, &card))
}

/// Images, PDF, Office documents and ZIP archives are recognised by their content; text and CSV
/// have no signature, so only those may go undetected. The name must also carry an allowed
/// extension, so the file opens as what it is once downloaded.
///
/// Legacy Office files are OLE containers, which are only told apart by an ID that not every
/// program writes; an unrecognised one is reported as `msi`, so it is trusted only under a legacy
/// Office name...
struct AllowedType;

const DETECTED_TYPES: [&str; 16] = [
    "jpg", "png", "gif", "bmp", "webp", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp", "zip",
];
const TEXT_EXTENSIONS: [&str; 2] = ["txt", "csv"];
const LEGACY_OFFICE_EXTENSIONS: [&str; 3] = ["doc", "xls", "ppt"];
const NAME_EXTENSIONS: [&str; 19] = [
    "jpg", "jpeg", "png", "gif", "bmp", "webp", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods",
    "odp", "zip", "txt", "csv",
];

impl ValidationRule for AllowedType {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        let allowed = field.value.and_then(|value| value.as_file()).is_some_and(is_allowed);
        if allowed {
            Ok(())
        } else {
            Err(field
                .reject("Tipo de archivo no permitido. Sube imágenes, PDF, documentos de Office, texto, CSV o ZIP."))
        }
    }
}

fn is_allowed(file: &UploadedFile) -> bool {
    let Some(name_extension) = file.client_extension().map(str::to_ascii_lowercase) else {
        return false;
    };
    if !NAME_EXTENSIONS.contains(&name_extension.as_str()) {
        return false;
    }

    match file.extension() {
        Some("msi") => LEGACY_OFFICE_EXTENSIONS.contains(&name_extension.as_str()),
        Some(detected) => DETECTED_TYPES.contains(&detected),
        None => TEXT_EXTENSIONS.contains(&name_extension.as_str()),
    }
}
