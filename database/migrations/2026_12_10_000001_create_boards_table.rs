use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("boards", |table| {
            table.id();
            table.foreign_id("workspace_id").constrained().cascade_on_delete();
            table.string("name");
            table.string("visibility");
            table.timestamp("archived_at").nullable();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("board_user", |table| {
            table.foreign_id("board_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("role");
            table.timestamps();

            table.unique(["board_id", "user_id"]);
        })
        .await
}
