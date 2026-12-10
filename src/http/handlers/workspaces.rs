pub mod boards;
pub mod invitations;
pub mod members;

use laravel::db;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, joined};
use laravel::prelude::*;

use crate::models::{Board, Membership, User, Workspace, WorkspacePolicy, WorkspaceRole};

#[laravel::input(fills = Workspace)]
#[validate(authenticated)]
pub struct NewWorkspace {
    #[validate(
        required.message("Introduce un nombre para el espacio."),
        max_length(255).message("El nombre no puede tener más de :max caracteres."),
    )]
    name: String,
    #[validate(max_length(2000).message("La descripción no puede tener más de :max caracteres."))]
    description: Option<String>,
}

pub async fn create() -> Page {
    head::merge(Head::new().title("Nuevo espacio de trabajo"));

    inertia::render("workspaces/Create", props! {})
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<NewWorkspace>,
) -> laravel::Result<Redirect> {
    let workspace = db::transaction(async |_| {
        let workspace = create!(Workspace { owner: &user, ..input }).await?;

        workspace
            .members()
            .attach((
                &user,
                joined!(Membership {
                    role: WorkspaceRole::Admin
                }),
            ))
            .await?;

        Ok(workspace)
    })
    .await?;

    Ok(redirect!(show, &workspace))
}

pub async fn show(Authenticated(user): Authenticated<User>, workspace: Workspace) -> laravel::Result<Page> {
    user.authorize(WorkspacePolicy::view, &workspace).await?;

    let boards = workspace
        .boards()
        .filter(Board::is_active() & Board::visible_to(&user))
        .order_by(Board::name)
        .get()
        .await?;

    head::merge(Head::new().title(&workspace.name));

    Ok(inertia::render("workspaces/Show", props! { workspace, boards }))
}
