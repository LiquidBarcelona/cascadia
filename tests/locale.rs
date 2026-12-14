use app::lang::Locale;
use app::mail::WorkspaceInvitation;
use app::models::{Invitation, Membership, User, Workspace, WorkspaceRole};
use laravel::mail;
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn pages_are_in_spanish_by_default(app: Application) {
    app.get("/login").await.assert_inertia().equals("locale", "es");
}

#[laravel::test]
async fn pages_follow_the_browser_language(app: Application) {
    app.get("/login")
        .header("accept-language", "en-GB,en;q=0.9,es;q=0.8")
        .await
        .assert_inertia()
        .equals("locale", "en");
    app.get("/login")
        .header("accept-language", "fr-FR,fr;q=0.9")
        .await
        .assert_inertia()
        .equals("locale", "es");
}

#[laravel::test]
async fn a_user_can_choose_a_language_over_the_browser(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.put("/locale")
        .acting_as(&user)
        .header("Referer", "/my-tasks")
        .form([("locale", "en")])
        .await
        .assert_redirect_to("/my-tasks");

    let user = User::find_or_fail(user.id).await?;
    assert_eq!(user.locale, Some(Locale::En));
    app.get("/my-tasks")
        .acting_as(&user)
        .header("accept-language", "es-ES")
        .await
        .assert_inertia()
        .equals("locale", "en")
        .equals("locale_preference", "en");

    Ok(())
}

#[laravel::test]
async fn a_user_can_go_back_to_the_browser_language(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { locale: Locale::En }).await?;

    app.put("/locale")
        .acting_as(&user)
        .form([("locale", "")])
        .await
        .assert_redirect();

    let user = User::find_or_fail(user.id).await?;
    assert_eq!(user.locale, None);
    app.get("/my-tasks")
        .acting_as(&user)
        .header("accept-language", "es-ES")
        .await
        .assert_inertia()
        .equals("locale", "es")
        .equals("locale_preference", serde_json::Value::Null);

    Ok(())
}

#[laravel::test]
async fn a_visitor_can_choose_a_language_before_signing_in(app: Application) {
    app.put("/locale")
        .form([("locale", "en")])
        .await
        .assert_redirect()
        .assert_session_has("locale", "en");

    app.get("/login")
        .with_session(json!({ "locale": "en" }))
        .header("accept-language", "es-ES")
        .await
        .assert_inertia()
        .equals("locale", "en")
        .equals("locale_preference", "en");
}

#[laravel::test]
async fn only_known_languages_can_be_chosen(app: Application) {
    app.put("/locale")
        .form([("locale", "fr")])
        .await
        .assert_invalid(&["locale"]);
}

#[laravel::test]
async fn validation_messages_are_in_the_page_language(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let flashed = app
        .post("/workspaces")
        .acting_as(&user)
        .form([("name", "")])
        .await
        .session("errors")
        .cloned()
        .expect("the form was rejected");
    let name_error = |locale| {
        app.get("/workspaces/create")
            .acting_as(&user)
            .with_session(json!({ "errors": flashed }))
            .header("accept-language", locale)
    };

    let spanish = name_error("es").await.assert_inertia().prop("errors.name").cloned();
    let english = name_error("en").await.assert_inertia().prop("errors.name").cloned();

    assert_ne!(spanish, english);
    for message in [&spanish, &english] {
        let message = message
            .as_ref()
            .and_then(|message| message.as_str())
            .expect("a message");
        assert!(!message.starts_with("validation."), "untranslated: {message}");
    }

    Ok(())
}

#[laravel::test]
async fn flash_messages_are_in_the_page_language(app: Application) -> laravel::Result<()> {
    let _mail = mail::fake();
    let owner = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;
    workspace
        .members()
        .attach((
            &owner,
            joined!(Membership {
                role: WorkspaceRole::Admin
            }),
        ))
        .await?;
    let invitation = |locale| {
        app.post(format!("/workspaces/{}/invitations", workspace.id))
            .acting_as(&owner)
            .header("accept-language", locale)
            .form([("email", "nueva@example.com"), ("role", "member")])
    };

    let spanish = invitation("es").await.session("status").cloned();
    Invitation::query().delete().await?;
    let english = invitation("en").await.session("status").cloned();

    assert!(spanish.is_some());
    assert_ne!(spanish, english);

    Ok(())
}

#[laravel::test]
async fn invitations_are_written_in_the_inviters_language(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    let admin = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;
    workspace
        .members()
        .attach((
            &admin,
            joined!(Membership {
                role: WorkspaceRole::Admin
            }),
        ))
        .await?;

    for (locale, email) in [("es", "una@example.com"), ("en", "two@example.com")] {
        app.post(format!("/workspaces/{}/invitations", workspace.id))
            .acting_as(&admin)
            .header("accept-language", locale)
            .form([("email", email), ("role", "member")])
            .await
            .assert_redirect();
    }

    let invitations = mail.queued::<WorkspaceInvitation>();
    let [spanish, english] = invitations.as_slice() else {
        panic!("expected two invitations, got {}", invitations.len());
    };
    assert_ne!(spanish.subject(), english.subject());
    assert_ne!(spanish.html(), english.html());
    for invitation in [spanish, english] {
        let html = invitation.html().expect("an HTML body");
        assert!(html.contains(&workspace.name));
        assert!(!html.contains("mail.invitation."), "untranslated key in {html}");
    }

    Ok(())
}

#[laravel::test]
async fn the_document_declares_its_language(app: Application) {
    app.get("/login")
        .header("accept-language", "en")
        .await
        .assert_see("<html lang=\"en\">");
}

#[test]
fn every_text_exists_in_every_language() {
    let spanish = keys_in("lang/es");
    let english = keys_in("lang/en");

    let only_spanish: Vec<_> = spanish.difference(&english).collect();
    let only_english: Vec<_> = english.difference(&spanish).collect();
    assert!(only_spanish.is_empty(), "missing in English: {only_spanish:?}");
    assert!(only_english.is_empty(), "missing in Spanish: {only_english:?}");
}

fn keys_in(directory: &str) -> std::collections::BTreeSet<String> {
    fn collect(prefix: &str, value: &serde_json::Value, keys: &mut std::collections::BTreeSet<String>) {
        match value.as_object() {
            Some(entries) => entries
                .iter()
                .for_each(|(key, value)| collect(&format!("{prefix}.{key}"), value, keys)),
            None => {
                keys.insert(prefix.to_owned());
            }
        }
    }

    let mut keys = std::collections::BTreeSet::new();
    let directory = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(directory);
    for file in std::fs::read_dir(directory).expect("the language directory exists") {
        let path = file.expect("a readable entry").path();
        let namespace = path
            .file_stem()
            .and_then(|stem| stem.to_str())
            .expect("a file name")
            .to_owned();
        let json = std::fs::read_to_string(&path).expect("a readable file");
        collect(&namespace, &serde_json::from_str(&json).expect("valid JSON"), &mut keys);
    }

    keys
}

#[laravel::test]
async fn the_language_picked_before_signing_up_is_kept_on_the_account(app: Application) -> laravel::Result<()> {
    app.post("/register")
        .with_session(json!({ "locale": "en" }))
        .form([
            ("name", "Ada Lovelace"),
            ("email", "ada@example.com"),
            ("password", "secret-password"),
            ("password_confirmation", "secret-password"),
        ])
        .await
        .assert_redirect_to("/");

    let user = User::first_where(User::email.eq("ada@example.com"))
        .await?
        .expect("the user was created");
    assert_eq!(user.locale, Some(Locale::En));

    Ok(())
}

#[laravel::test]
async fn the_language_picked_before_signing_in_is_kept_on_the_account(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    let response = app
        .post("/login")
        .with_session(json!({ "locale": "en" }))
        .header("accept-language", "es-ES")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    app.get("/")
        .with_cookies_from(&response)
        .header("accept-language", "es-ES")
        .await
        .assert_inertia()
        .equals("locale", "en");

    Ok(())
}

#[laravel::test]
async fn signing_in_keeps_the_language_already_saved_on_the_account(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password", locale: Locale::Es }).await?;

    let response = app
        .post("/login")
        .with_session(json!({ "locale": "en" }))
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    app.get("/")
        .with_cookies_from(&response)
        .await
        .assert_inertia()
        .equals("locale", "es");

    Ok(())
}
