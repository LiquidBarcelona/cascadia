//! The acceptance flow of `docs/spec-cascadia.md`, walked once from registration to card history.

use app::events::CardMoved;
use app::mail::WorkspaceInvitation;
use app::models::{Board, Card, ChecklistItem, Column, Label, User, Workspace};
use laravel::broadcast;
use laravel::mail;
use laravel::testing::prelude::*;

#[laravel::test]
async fn a_team_walks_the_whole_mvp_flow(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let broadcasts = broadcast::fake();

    // Ana crea el espacio e invita a dos compañeros.
    let ana = register(&app, "Ana Giralt", "ana@example.com").await?;
    app.post("/workspaces")
        .acting_as(&ana)
        .form([("name", "Equipo Cascadia"), ("description", "Trabajo del trimestre")])
        .await
        .assert_redirect();
    let workspace = Workspace::first_where(Workspace::name.eq("Equipo Cascadia"))
        .await?
        .expect("el espacio se ha creado");

    for email in ["bruno@example.com", "carla@example.com"] {
        app.post(format!("/workspaces/{}/invitations", workspace.id))
            .acting_as(&ana)
            .form([("email", email), ("role", "member")])
            .await
            .assert_redirect_to(format!("/workspaces/{}/members", workspace.id));
    }

    let bruno = accept_invitation(&app, &mail, "Bruno Mas", "bruno@example.com").await?;
    let carla = accept_invitation(&app, &mail, "Carla Pons", "carla@example.com").await?;
    app.get(format!("/workspaces/{}/members", workspace.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .has_count("members", 3)
        .has_count("invitations", 0);

    // Dos tableros con columnas distintas entre sí.
    let web = create_board(&app, &ana, &workspace, "Lanzamiento web").await?;
    let support = create_board(&app, &ana, &workspace, "Soporte").await?;
    let web_columns = add_columns(&app, &ana, &web, &["Pendiente", "En curso", "Hecho"]).await?;
    let support_columns = add_columns(&app, &ana, &support, &["Recibido", "Resuelto"]).await?;
    assert_ne!(
        names(&web_columns),
        names(&support_columns),
        "los dos tableros tienen columnas distintas"
    );

    // Bruno trabaja en los dos tableros; Carla solo observa.
    for board in [&web, &support] {
        add_board_member(&app, &ana, board, &bruno, "member").await;
        add_board_member(&app, &ana, board, &carla, "observer").await;
    }

    app.post(format!("/boards/{}/labels", web.id))
        .acting_as(&ana)
        .form([("name", "Urgente"), ("colour", "red")])
        .await
        .assert_redirect();
    let urgent = Label::first_where(Label::name.eq("Urgente"))
        .await?
        .expect("la etiqueta se ha creado");

    // Tarjetas con responsables, fecha, etiquetas y checklist.
    let portada = create_card(&app, &ana, &web_columns[0], "Diseñar la portada").await?;
    for assignee in [&ana, &bruno] {
        app.post(format!("/cards/{}/assignees", portada.id))
            .acting_as(&ana)
            .form([("user_id", assignee.id.to_string())])
            .await
            .assert_redirect();
    }
    app.put(format!("/cards/{}/due-date", portada.id))
        .acting_as(&ana)
        .form([("due_on", "2027-03-02")])
        .await
        .assert_redirect();
    app.post(format!("/cards/{}/labels", portada.id))
        .acting_as(&ana)
        .form([("label_id", urgent.id.to_string())])
        .await
        .assert_redirect();
    for text in ["Bocetos", "Revisión con el cliente"] {
        app.post(format!("/cards/{}/checklist-items", portada.id))
            .acting_as(&ana)
            .form([("text", text)])
            .await
            .assert_redirect();
    }

    let incidencia = create_card(&app, &ana, &support_columns[0], "Revisar la incidencia 42").await?;
    for assignee in [&ana, &bruno] {
        app.post(format!("/cards/{}/assignees", incidencia.id))
            .acting_as(&ana)
            .form([("user_id", assignee.id.to_string())])
            .await
            .assert_redirect();
    }
    app.put(format!("/cards/{}/due-date", incidencia.id))
        .acting_as(&ana)
        .form([("due_on", "2027-03-01")])
        .await
        .assert_redirect();

    app.get(format!("/cards/{}", portada.id))
        .acting_as(&ana)
        .await
        .assert_inertia()
        .equals("card.title", "Diseñar la portada")
        .has_count("card.assignees", 2)
        .has_count("card.labels", 1)
        .equals("card.labels.0.name", "Urgente")
        .has_count("card.checklist_items", 2)
        .equals("card.checklist_items.0.text", "Bocetos");

    // Otro miembro avanza la tarjeta y el resto lo ve sin recargar.
    let bocetos = ChecklistItem::first_where(ChecklistItem::text.eq("Bocetos"))
        .await?
        .expect("el elemento existe");
    app.post(format!("/checklist-items/{}/completion", bocetos.id))
        .acting_as(&bruno)
        .await
        .assert_redirect();
    app.put(format!("/cards/{}/position", portada.id))
        .acting_as(&bruno)
        .form([
            ("column_id", web_columns[1].id.to_string()),
            ("position", "0".to_string()),
        ])
        .await
        .assert_redirect();

    let board_channel = format!("private-boards.{}", web.id);
    broadcasts.assert_broadcasted_where::<CardMoved>(|event| {
        event.channels == [board_channel.as_str()] && event.payload["card_id"] == portada.id
    });
    assert_eq!(
        Card::find_or_fail(portada.id).await?.column_id,
        web_columns[1].id,
        "la tarjeta está en la columna de destino"
    );

    // Una mención avisa a la persona mencionada.
    app.post(format!("/cards/{}/comments", portada.id))
        .acting_as(&bruno)
        .form([("body", format!("@{} ¿le echas un ojo?", carla.name))])
        .await
        .assert_redirect();

    app.get("/")
        .acting_as(&carla)
        .await
        .assert_inertia()
        .equals("notifications.unread_count", 1)
        .equals("notifications.recent.0.type", "comment_mention")
        .equals("notifications.recent.0.card_id", portada.id)
        .equals("notifications.recent.0.data.actor", bruno.name.as_str());

    // "Mis tareas" reúne las tarjetas de los dos tableros.
    for user in [&ana, &bruno] {
        app.get("/my-tasks")
            .acting_as(user)
            .await
            .assert_ok()
            .assert_inertia()
            .component("MyTasks")
            .has_count("cards", 2)
            .equals("cards.0.id", incidencia.id)
            .equals("cards.0.column.board.name", "Soporte")
            .equals("cards.1.id", portada.id)
            .equals("cards.1.column.board.name", "Lanzamiento web");
    }

    // Un observador ve y comenta, pero no mueve ni edita.
    app.get(format!("/boards/{}", web.id))
        .acting_as(&carla)
        .await
        .assert_ok()
        .assert_inertia()
        .component("boards/Show")
        .equals("can_manage_cards", false)
        .equals("can_configure", false);
    app.post(format!("/cards/{}/comments", portada.id))
        .acting_as(&carla)
        .form([("body", "Lo miro esta tarde.")])
        .await
        .assert_redirect();
    app.put(format!("/cards/{}/position", portada.id))
        .acting_as(&carla)
        .form([
            ("column_id", web_columns[2].id.to_string()),
            ("position", "0".to_string()),
        ])
        .await
        .assert_forbidden();
    app.put(format!("/cards/{}", portada.id))
        .acting_as(&carla)
        .form([("title", "Otro título"), ("description", "")])
        .await
        .assert_forbidden();
    app.post(format!("/columns/{}/cards", web_columns[0].id))
        .acting_as(&carla)
        .form([("titles[]", "Mía")])
        .await
        .assert_forbidden();
    assert_eq!(
        Card::find_or_fail(portada.id).await?.title,
        "Diseñar la portada",
        "el observador no ha cambiado la tarjeta"
    );

    // El historial dice quién hizo cada cambio.
    app.get(format!("/cards/{}", portada.id))
        .acting_as(&carla)
        .await
        .assert_inertia()
        .has_count("activities", 11)
        .equals("activities.0.type", "comment_added")
        .equals("activities.0.user.name", carla.name.as_str())
        .equals("activities.1.type", "comment_added")
        .equals("activities.1.user.name", bruno.name.as_str())
        .equals("activities.2.type", "card_moved")
        .equals("activities.2.user.name", bruno.name.as_str())
        .equals("activities.2.data.from", "Pendiente")
        .equals("activities.2.data.to", "En curso")
        .equals("activities.3.type", "checklist_item_completed")
        .equals("activities.3.user.name", bruno.name.as_str())
        .equals("activities.3.data.item", "Bocetos")
        .equals("activities.4.type", "checklist_item_added")
        .equals("activities.4.data.item", "Revisión con el cliente")
        .equals("activities.5.type", "checklist_item_added")
        .equals("activities.5.data.item", "Bocetos")
        .equals("activities.6.type", "label_added")
        .equals("activities.6.user.name", ana.name.as_str())
        .equals("activities.6.data.label", "Urgente")
        .equals("activities.7.type", "due_date_set")
        .equals("activities.8.type", "assignee_added")
        .equals("activities.9.type", "assignee_added")
        .equals("activities.10.type", "card_created")
        .equals("activities.10.user.name", ana.name.as_str());

    Ok(())
}

async fn register(app: &Application, name: &str, email: &str) -> laravel::Result<User> {
    app.post("/register")
        .form([
            ("name", name),
            ("email", email),
            ("password", "secret-password"),
            ("password_confirmation", "secret-password"),
        ])
        .await
        .assert_redirect();

    user_with(email).await
}

async fn accept_invitation(app: &Application, mail: &mail::MailFake, name: &str, email: &str) -> laravel::Result<User> {
    let link = mail
        .queued::<WorkspaceInvitation>()
        .into_iter()
        .find(|queued| queued.mailable().email == email)
        .expect("se ha enviado la invitación")
        .mailable()
        .url
        .clone();

    let invitation_page = app.get(link).await;
    invitation_page
        .assert_inertia()
        .component("invitations/Show")
        .equals("invitation.email", email);

    app.post("/register")
        .with_cookies_from(&invitation_page)
        .form([
            ("name", name),
            ("email", email),
            ("password", "secret-password"),
            ("password_confirmation", "secret-password"),
        ])
        .follow_redirects()
        .await
        .assert_inertia()
        .component("workspaces/Show");

    user_with(email).await
}

async fn user_with(email: &str) -> laravel::Result<User> {
    Ok(User::first_where(User::email.eq(email))
        .await?
        .expect("la persona se ha registrado"))
}

async fn create_board(app: &Application, admin: &User, workspace: &Workspace, name: &str) -> laravel::Result<Board> {
    app.post(format!("/workspaces/{}/boards", workspace.id))
        .acting_as(admin)
        .form([("name", name), ("visibility", "workspace")])
        .await
        .assert_redirect();

    Ok(Board::first_where(Board::name.eq(name))
        .await?
        .expect("el tablero se ha creado"))
}

async fn add_columns(app: &Application, admin: &User, board: &Board, names: &[&str]) -> laravel::Result<Vec<Column>> {
    for name in names {
        app.post(format!("/boards/{}/columns", board.id))
            .acting_as(admin)
            .form([("name", *name)])
            .await
            .assert_redirect();
    }

    board.ordered_columns().get().await
}

async fn add_board_member(app: &Application, admin: &User, board: &Board, user: &User, role: &str) {
    app.post(format!("/boards/{}/members", board.id))
        .acting_as(admin)
        .form([("user_id", user.id.to_string()), ("role", role.to_string())])
        .await
        .assert_redirect();
}

async fn create_card(app: &Application, author: &User, column: &Column, title: &str) -> laravel::Result<Card> {
    app.post(format!("/columns/{}/cards", column.id))
        .acting_as(author)
        .form([("titles[]", title)])
        .await
        .assert_redirect();

    Ok(Card::first_where(Card::title.eq(title))
        .await?
        .expect("la tarjeta se ha creado"))
}

fn names(columns: &[Column]) -> Vec<&str> {
    columns.iter().map(|column| column.name.as_str()).collect()
}
