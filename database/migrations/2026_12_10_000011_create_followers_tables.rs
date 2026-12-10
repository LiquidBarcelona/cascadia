use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("card_followers", |table| {
            table.foreign_id("card_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();

            table.unique(["card_id", "user_id"]);
        })
        .await?;

    tx.schema()
        .create("board_followers", |table| {
            table.foreign_id("board_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();

            table.unique(["board_id", "user_id"]);
        })
        .await
}
