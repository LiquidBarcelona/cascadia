use app::models::{Attachment, Board, BoardVisibility, Card, Column, Comment, User, Workspace};
use app::seeders;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_demo_seeder_builds_a_realistic_workspace(_app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    seeders::demo().await?;

    let workspace = Workspace::query()
        .filter(Workspace::name.eq("Estudio Demo"))
        .first()
        .await?
        .unwrap();
    assert_eq!(workspace.members().count().await?, 5);

    let admin = User::query()
        .filter(User::email.eq("test@example.com"))
        .first()
        .await?
        .unwrap();
    assert!(workspace.has_admin(&admin).await?);

    let boards = workspace.boards().order_by(Board::name).get().await?;
    let names: Vec<_> = boards.iter().map(|board| board.name.as_str()).collect();
    assert_eq!(names, ["Contenidos", "Rediseño web", "Soporte"]);

    let columns = [
        (
            "Rediseño web",
            vec!["Ideas", "Pendiente", "En curso", "Revisión", "Hecho"],
        ),
        ("Contenidos", vec!["Ideas", "Redacción", "Revisión", "Publicado"]),
        (
            "Soporte",
            vec!["Entrada", "Esta semana", "Esperando cliente", "Cerrado"],
        ),
    ];
    for (name, expected) in columns {
        let board = boards.iter().find(|board| board.name == name).unwrap();
        let actual: Vec<String> = board
            .ordered_columns()
            .get()
            .await?
            .into_iter()
            .map(|c| c.name)
            .collect();
        assert_eq!(actual, expected, "columns of {name}");

        let labels = board.labels().count().await?;
        assert!((5..=6).contains(&labels), "{name} has {labels} labels");

        let column_ids: Vec<u64> = board.columns().get().await?.iter().map(|c| c.id).collect();
        let cards = Card::query().filter(Card::column_id.is_in(&column_ids)).get().await?;
        assert!((40..=60).contains(&cards.len()), "{name} has {} cards", cards.len());

        let mut per_column = Vec::new();
        for column in board.ordered_columns().get().await? {
            per_column.push(column.cards().count().await?);
        }
        assert!(
            per_column.iter().any(|count| *count != per_column[0]),
            "{name} is evenly spread"
        );
    }

    assert_eq!(
        boards
            .iter()
            .filter(|b| b.visibility == BoardVisibility::Private)
            .count(),
        1
    );
    assert_eq!(admin.favourite_boards().count().await?, 1);

    assert!(Card::query().filter(Card::due_at.is_not_null()).count().await? > 0);
    assert!(Comment::query().count().await? > 0);
    assert!(Comment::query().filter(Comment::mentions.exists()).count().await? > 0);
    assert!(Attachment::query().count().await? >= 3);
    assert!(Column::query().count().await? == 13);

    Ok(())
}

#[laravel::test]
async fn running_the_demo_seeder_twice_does_not_duplicate_data(_app: Application) -> laravel::Result<()> {
    storage::fake("local")?;
    seeders::demo().await?;
    let cards = Card::query().count().await?;
    let users = User::query().count().await?;

    seeders::demo().await?;

    assert_eq!(Card::query().count().await?, cards);
    assert_eq!(User::query().count().await?, users);
    assert_eq!(
        Workspace::query()
            .filter(Workspace::name.eq("Estudio Demo"))
            .count()
            .await?,
        1
    );

    Ok(())
}
