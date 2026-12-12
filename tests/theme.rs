use laravel::testing::prelude::*;

#[laravel::test]
async fn the_stored_theme_is_applied_before_the_stylesheets_load(app: Application) -> laravel::Result<()> {
    app.get("/login").await.assert_ok().assert_see_in_order(&[
        "localStorage.getItem('cascadia:theme')",
        "document.documentElement.dataset.theme",
        "<link rel=\"stylesheet\"",
    ]);

    Ok(())
}
