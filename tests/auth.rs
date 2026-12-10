use app::models::User;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_registration_page_renders(app: Application) {
    app.get("/register").await.assert_inertia().component("auth/Register");
}

#[laravel::test]
async fn the_registration_page_prefills_the_email_from_the_link(app: Application) {
    app.get("/register?email=nueva%40example.com")
        .await
        .assert_inertia()
        .equals("email", "nueva@example.com");
}

#[laravel::test]
async fn visitors_can_register(app: Application) -> laravel::Result<()> {
    let response = app
        .post("/register")
        .form([
            ("name", "Ada Lovelace"),
            ("email", "Ada@Example.com"),
            ("password", "secret-password"),
            ("password_confirmation", "secret-password"),
        ])
        .await;

    let user = User::first_where(User::email.eq("ada@example.com"))
        .await?
        .expect("the user was created");

    assert_eq!(user.name, "Ada Lovelace");
    response.assert_redirect_to("/").assert_authenticated_as(&user);

    Ok(())
}

#[laravel::test]
async fn registration_requires_a_confirmed_password(app: Application) {
    app.post("/register")
        .form([
            ("name", "Ada Lovelace"),
            ("email", "ada@example.com"),
            ("password", "secret-password"),
            ("password_confirmation", "another-password"),
        ])
        .await
        .assert_invalid(&["password"])
        .assert_guest();

    app.assert_database_missing("users", json!({ "email": "ada@example.com" }))
        .await;
}

#[laravel::test]
async fn registration_rejects_a_taken_email(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/register")
        .form([
            ("name", "Someone Else"),
            ("email", user.email.as_str()),
            ("password", "secret-password"),
            ("password_confirmation", "secret-password"),
        ])
        .await
        .assert_invalid(&["email"])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn the_login_page_renders(app: Application) {
    app.get("/login").await.assert_inertia().component("auth/Login");
}

#[laravel::test]
async fn users_can_log_in(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    let response = app
        .post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await;

    response.assert_redirect_to("/").assert_authenticated_as(&user);

    app.get("/")
        .with_cookies_from(&response)
        .await
        .assert_inertia()
        .component("Home")
        .equals("auth.user.name", user.name.as_str());

    Ok(())
}

#[laravel::test]
async fn users_cannot_log_in_with_a_wrong_password(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "wrong-password")])
        .await
        .assert_invalid_messages(&[("email", "Estas credenciales no coinciden")])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn login_is_throttled_after_five_failed_attempts(app: Application) -> laravel::Result<()> {
    let user = create!(User::factory() { password: "password" }).await?;

    for _ in 0..5 {
        app.post("/login")
            .form([("email", user.email.as_str()), ("password", "wrong-password")])
            .await
            .assert_invalid(&["email"]);
    }

    app.post("/login")
        .form([("email", user.email.as_str()), ("password", "password")])
        .await
        .assert_invalid_messages(&[("email", "Demasiados intentos")])
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn logged_in_users_are_sent_home_from_the_login_page(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/login").acting_as(&user).await.assert_redirect_to("/");

    Ok(())
}

#[laravel::test]
async fn users_can_log_out(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/logout")
        .acting_as(&user)
        .await
        .assert_redirect_to("/login")
        .assert_guest();

    Ok(())
}

#[laravel::test]
async fn guests_are_redirected_to_login(app: Application) {
    app.get("/").await.assert_redirect_to("/login");
}

#[laravel::test]
async fn the_home_page_shows_the_user(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Home")
        .equals("auth.user.name", user.name.as_str())
        .equals("auth.user.email", user.email.as_str())
        .missing("auth.user.password");

    Ok(())
}
