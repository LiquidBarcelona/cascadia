use app::models::{
    Activity, ActivityType, Attachment, Board, BoardMembership, BoardRole, Card, Column, Membership, User, Workspace,
    WorkspaceRole,
};
use laravel::http::client::Attachment as Upload;
use laravel::model::{create, joined};
use laravel::storage;
use laravel::testing::prelude::*;

const PDF: &[u8] = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n";

#[laravel::test]
async fn members_attach_several_files_to_a_card(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/attachments", task.id))
        .acting_as(&member)
        .attach("files[]", Upload::from_data(PDF.to_vec(), "Presupuesto.pdf"))
        .attach("files[]", Upload::fake_image("Boceto.png", 20, 20))
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    let attachments = task.attachments().get().await?;
    assert_eq!(attachments.len(), 2);
    for attachment in &attachments {
        disk.assert_exists(&attachment.path).await;
    }

    app.get(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_inertia()
        .has_count("card.attachments", 2)
        .equals("card.attachments.0.name", "Presupuesto.pdf")
        .equals("card.attachments.1.name", "Boceto.png");

    Ok(())
}

#[laravel::test]
async fn text_csv_office_and_zip_files_are_accepted(app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/attachments", task.id))
        .acting_as(&member)
        .attach("files[]", Upload::from_data(b"hola\n".to_vec(), "notas.txt"))
        .attach("files[]", Upload::from_data(b"a,b\n1,2\n".to_vec(), "datos.csv"))
        .attach("files[]", Upload::from_data(zip(), "fotos.zip"))
        .attach("files[]", Upload::from_path("tests/fixtures/informe.docx"))
        .attach("files[]", Upload::from_data(legacy_office(), "hoja.xls"))
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert_eq!(task.attachments().count().await?, 5);

    Ok(())
}

#[laravel::test]
async fn other_file_types_are_rejected(app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    let svg = b"<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>".to_vec();
    let executable = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff\x00\x00".to_vec();
    let rejected = [
        Upload::from_data(svg, "logo.svg"),
        Upload::from_data(executable.clone(), "programa.exe"),
        Upload::from_data(executable, "disfrazado.pdf"),
        Upload::from_data(PDF.to_vec(), "sin-extension"),
        Upload::from_data(legacy_office(), "instalador.pdf"),
    ];
    for file in rejected {
        app.post(format!("/cards/{}/attachments", task.id))
            .acting_as(&member)
            .attach("files[]", file)
            .await
            .assert_invalid(&["files.0"]);
    }

    assert_eq!(task.attachments().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn files_over_ten_megabytes_are_rejected(app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/attachments", task.id))
        .acting_as(&member)
        .attach("files[]", Upload::fake("enorme.txt", 10 * 1024 + 1))
        .await
        .assert_invalid(&["files.0"]);

    app.post(format!("/cards/{}/attachments", task.id))
        .acting_as(&member)
        .attach("files[]", Upload::fake("justo.txt", 10 * 1024))
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert_eq!(task.attachments().count().await?, 1);

    Ok(())
}

#[laravel::test]
async fn at_most_ten_files_per_upload(app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    let mut request = app.post(format!("/cards/{}/attachments", task.id)).acting_as(&member);
    for n in 0..11 {
        request = request.attach(
            "files[]",
            Upload::from_data(b"hola\n".to_vec(), format!("nota-{n}.txt")),
        );
    }
    request.await.assert_invalid(&["files"]);

    assert_eq!(task.attachments().count().await?, 0);

    Ok(())
}

#[laravel::test]
async fn adding_and_removing_attachments_is_recorded_in_the_card_activity(app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let attachment = upload(&app, &member, &task).await?;

    app.delete(format!("/attachments/{}", attachment.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    let activities = task.activities().order_by(Activity::id).get().await?;
    let types: Vec<ActivityType> = activities.iter().map(|activity| activity.r#type).collect();
    assert_eq!(types, [ActivityType::AttachmentAdded, ActivityType::AttachmentRemoved]);
    for activity in &activities {
        assert_eq!(activity.user_id, member.id);
        assert_eq!(activity.data["attachment"], "Presupuesto.pdf");
    }

    Ok(())
}

#[laravel::test]
async fn at_least_one_file_is_needed(app: Application) -> laravel::Result<()> {
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;

    app.post(format!("/cards/{}/attachments", task.id))
        .acting_as(&member)
        .await
        .assert_invalid(&["files"]);

    Ok(())
}

#[laravel::test]
async fn observers_download_but_cannot_upload_or_delete(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let observer = board_user(&board, BoardRole::Observer).await?;
    let task = card(&board).await?;
    let attachment = upload(&app, &member, &task).await?;

    app.get(format!("/attachments/{}", attachment.id))
        .acting_as(&observer)
        .await
        .assert_ok()
        .assert_header("content-disposition", "attachment; filename=\"Presupuesto.pdf\"");

    app.post(format!("/cards/{}/attachments", task.id))
        .acting_as(&observer)
        .attach("files[]", Upload::from_data(PDF.to_vec(), "otro.pdf"))
        .await
        .assert_forbidden();

    app.delete(format!("/attachments/{}", attachment.id))
        .acting_as(&observer)
        .await
        .assert_forbidden();

    assert_eq!(task.attachments().count().await?, 1);
    disk.assert_exists(&attachment.path).await;

    Ok(())
}

#[laravel::test]
async fn members_delete_attachments_and_their_files(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let attachment = upload(&app, &member, &task).await?;

    app.delete(format!("/attachments/{}", attachment.id))
        .acting_as(&member)
        .await
        .assert_redirect_to(format!("/cards/{}", task.id));

    assert_eq!(task.attachments().count().await?, 0);
    disk.assert_missing(&attachment.path).await;

    Ok(())
}

#[laravel::test]
async fn people_who_cannot_see_the_board_cannot_download(app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let outsider = User::factory().create().await?;
    let task = card(&board).await?;
    let attachment = upload(&app, &member, &task).await?;

    app.get(format!("/attachments/{}", attachment.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();

    app.get(format!("/attachments/{}", attachment.id))
        .await
        .assert_redirect_to("/login");

    Ok(())
}

#[laravel::test]
async fn deleting_a_card_removes_its_files(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Member).await?;
    let task = card(&board).await?;
    let attachment = upload(&app, &member, &task).await?;
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    workspace
        .members()
        .update_join_row(
            &member,
            joined!(Membership {
                role: WorkspaceRole::Admin
            }),
        )
        .await?;

    app.post(format!("/cards/{}/archive", task.id))
        .acting_as(&member)
        .await
        .assert_redirect();
    app.delete(format!("/cards/{}", task.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    assert!(Card::find(task.id).await?.is_none());
    disk.assert_missing(&attachment.path).await;

    Ok(())
}

#[laravel::test]
async fn deleting_a_board_removes_the_files_of_its_cards(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("local")?;
    let board = Board::factory().create().await?;
    let member = board_user(&board, BoardRole::Admin).await?;
    let task = card(&board).await?;
    let attachment = upload(&app, &member, &task).await?;
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    workspace
        .members()
        .update_join_row(
            &member,
            joined!(Membership {
                role: WorkspaceRole::Admin
            }),
        )
        .await?;

    app.post(format!("/boards/{}/archive", board.id))
        .acting_as(&member)
        .await
        .assert_redirect();
    app.delete(format!("/boards/{}", board.id))
        .acting_as(&member)
        .await
        .assert_redirect();

    assert!(Board::find(board.id).await?.is_none());
    disk.assert_missing(&attachment.path).await;

    Ok(())
}

async fn upload(app: &Application, user: &User, card: &Card) -> laravel::Result<Attachment> {
    app.post(format!("/cards/{}/attachments", card.id))
        .acting_as(user)
        .attach("files[]", Upload::from_data(PDF.to_vec(), "Presupuesto.pdf"))
        .await
        .assert_redirect();

    Ok(card.attachments().get().await?.remove(0))
}

async fn board_user(board: &Board, role: BoardRole) -> laravel::Result<User> {
    let user = User::factory().create().await?;
    let workspace = Workspace::find_or_fail(board.workspace_id).await?;
    workspace
        .members()
        .attach((
            &user,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;
    board
        .members()
        .attach((&user, joined!(BoardMembership { role })))
        .await?;

    Ok(user)
}

async fn card(board: &Board) -> laravel::Result<Card> {
    let column = create!(Column::factory() { board: board }).await?;

    create!(Card::factory() { column: &column }).await
}

/// An empty ZIP archive: just the end-of-central-directory record.
fn zip() -> Vec<u8> {
    let mut bytes = b"PK\x05\x06".to_vec();
    bytes.extend([0; 18]);
    bytes
}

/// The header of a legacy Office (OLE container) file.
fn legacy_office() -> Vec<u8> {
    let mut bytes = vec![0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1];
    bytes.resize(1024, 0);
    bytes
}
