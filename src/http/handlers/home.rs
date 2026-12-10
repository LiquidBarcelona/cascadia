use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::{User, Workspace};

#[laravel::auth::page(home)]
pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let workspaces = user
        .workspaces()
        .joined()
        .query(|workspaces| workspaces.order_by(Workspace::name))
        .get()
        .await?;

    head::merge(Head::new().title("Inicio"));

    Ok(inertia::render("Home", props! { workspaces }))
}
