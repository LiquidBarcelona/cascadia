use app::models::{Membership, User, Workspace, WorkspaceRole};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_create_a_workspace_and_become_its_admin(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    let response = app
        .post("/workspaces")
        .acting_as(&user)
        .form([("name", "Equipo Norte"), ("description", "Proyectos del norte")])
        .await;

    let workspace = Workspace::first_where(Workspace::name.eq("Equipo Norte"))
        .await?
        .expect("the workspace was created");

    assert_eq!(workspace.description.as_deref(), Some("Proyectos del norte"));
    assert_eq!(workspace.owner_id, user.id);
    response.assert_redirect_to(format!("/workspaces/{}", workspace.id));

    let membership = workspace
        .members()
        .joined()
        .find(user.id)
        .await?
        .expect("the creator is a member");
    assert_eq!(membership.join.role, WorkspaceRole::Admin);

    Ok(())
}

#[laravel::test]
async fn a_workspace_needs_a_name(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/workspaces")
        .acting_as(&user)
        .form([("name", ""), ("description", "Sin nombre")])
        .await
        .assert_invalid(&["name"]);

    app.assert_database_missing("workspaces", json!({ "description": "Sin nombre" }))
        .await;

    Ok(())
}

#[laravel::test]
async fn members_can_see_their_workspace(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;
    workspace
        .members()
        .attach((
            &user,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;

    app.get(format!("/workspaces/{}", workspace.id))
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("workspaces/Show")
        .equals("workspace.name", workspace.name.as_str());

    Ok(())
}

#[laravel::test]
async fn users_cannot_see_a_workspace_they_do_not_belong_to(app: Application) -> laravel::Result<()> {
    let outsider = User::factory().create().await?;
    let workspace = Workspace::factory().create().await?;

    app.get(format!("/workspaces/{}", workspace.id))
        .acting_as(&outsider)
        .await
        .assert_forbidden();

    Ok(())
}

#[laravel::test]
async fn the_home_page_lists_only_the_workspaces_the_user_belongs_to(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let mine = Workspace::factory().create().await?;
    mine.members()
        .attach((
            &user,
            joined!(Membership {
                role: WorkspaceRole::Member
            }),
        ))
        .await?;
    Workspace::factory().create().await?;

    app.get("/")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("Home")
        .has_count("workspaces", 1)
        .equals("workspaces.0.id", mine.id);

    Ok(())
}

#[laravel::test]
async fn the_create_workspace_page_renders(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.get("/workspaces/create")
        .acting_as(&user)
        .await
        .assert_inertia()
        .component("workspaces/Create");

    Ok(())
}

#[laravel::test]
async fn an_empty_description_is_stored_as_none(app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;

    app.post("/workspaces")
        .acting_as(&user)
        .form([("name", "Sin descripción"), ("description", "")])
        .await
        .assert_redirect();

    let workspace = Workspace::first_where(Workspace::name.eq("Sin descripción"))
        .await?
        .expect("the workspace was created");
    assert_eq!(workspace.description, None);

    Ok(())
}

#[laravel::test]
async fn the_workspace_page_lists_its_members(app: Application) -> laravel::Result<()> {
    let workspace = Workspace::factory().create().await?;
    let mut members = Vec::new();
    for name in ["Beatriz", "Ana"] {
        let user = create!(User::factory() { name }).await?;
        workspace
            .members()
            .attach((
                &user,
                joined!(Membership {
                    role: WorkspaceRole::Member
                }),
            ))
            .await?;
        members.push(user);
    }

    app.get(format!("/workspaces/{}", workspace.id))
        .acting_as(&members[0])
        .await
        .assert_inertia()
        .has_count("members", 2)
        .equals("members.0.name", "Ana")
        .equals("members.1.id", members[0].id);

    Ok(())
}
