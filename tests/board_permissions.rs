use app::models::{
    Board, BoardMembership, BoardPolicy, BoardRole, BoardVisibility, Membership, User, Workspace, WorkspaceRole,
};
use laravel::model::{create, joined};
use laravel::testing::prelude::*;

struct Abilities {
    view: bool,
    comment: bool,
    manage_cards: bool,
    configure: bool,
}

const ADMIN: Abilities = Abilities {
    view: true,
    comment: true,
    manage_cards: true,
    configure: true,
};
const MEMBER: Abilities = Abilities {
    view: true,
    comment: true,
    manage_cards: true,
    configure: false,
};
const OBSERVER: Abilities = Abilities {
    view: true,
    comment: true,
    manage_cards: false,
    configure: false,
};
const NOTHING: Abilities = Abilities {
    view: false,
    comment: false,
    manage_cards: false,
    configure: false,
};

#[laravel::test]
async fn board_admins_can_do_everything(_app: Application) -> laravel::Result<()> {
    let (user, board) = board_with(BoardVisibility::Private, Some(BoardRole::Admin)).await?;

    assert_abilities(&user, &board, ADMIN).await
}

#[laravel::test]
async fn board_members_work_with_cards_but_do_not_configure(_app: Application) -> laravel::Result<()> {
    let (user, board) = board_with(BoardVisibility::Private, Some(BoardRole::Member)).await?;

    assert_abilities(&user, &board, MEMBER).await
}

#[laravel::test]
async fn board_observers_only_view_and_comment(_app: Application) -> laravel::Result<()> {
    let (user, board) = board_with(BoardVisibility::Private, Some(BoardRole::Observer)).await?;

    assert_abilities(&user, &board, OBSERVER).await
}

#[laravel::test]
async fn workspace_members_off_a_workspace_board_are_observers(_app: Application) -> laravel::Result<()> {
    let (user, board) = board_with(BoardVisibility::Workspace, None).await?;

    assert_abilities(&user, &board, OBSERVER).await
}

#[laravel::test]
async fn workspace_members_off_a_private_board_have_no_rights(_app: Application) -> laravel::Result<()> {
    let (user, board) = board_with(BoardVisibility::Private, None).await?;

    assert_abilities(&user, &board, NOTHING).await
}

#[laravel::test]
async fn board_roles_lapse_when_leaving_the_workspace(_app: Application) -> laravel::Result<()> {
    let user = User::factory().create().await?;
    let board = create!(Board::factory() {
        visibility: BoardVisibility::Workspace,
    })
    .await?;
    board
        .members()
        .attach((&user, joined!(BoardMembership { role: BoardRole::Admin })))
        .await?;

    assert_abilities(&user, &board, NOTHING).await
}

async fn board_with(visibility: BoardVisibility, role: Option<BoardRole>) -> laravel::Result<(User, Board)> {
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
    let board = create!(Board::factory() {
        workspace: &workspace,
        visibility,
    })
    .await?;
    if let Some(role) = role {
        board
            .members()
            .attach((&user, joined!(BoardMembership { role })))
            .await?;
    }

    Ok((user, board))
}

async fn assert_abilities(user: &User, board: &Board, expected: Abilities) -> laravel::Result<()> {
    assert_eq!(user.can(BoardPolicy::view, board).await?, expected.view, "view");
    assert_eq!(
        user.can(BoardPolicy::comment, board).await?,
        expected.comment,
        "comment"
    );
    assert_eq!(
        user.can(BoardPolicy::manage_cards, board).await?,
        expected.manage_cards,
        "manage_cards"
    );
    assert_eq!(
        user.can(BoardPolicy::configure, board).await?,
        expected.configure,
        "configure"
    );

    Ok(())
}
