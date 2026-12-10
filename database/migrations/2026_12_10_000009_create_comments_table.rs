use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("comments", |table| {
            table.id();
            table.foreign_id("card_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained();
            table.text("body");
            table.timestamps();

            table.index(["card_id", "created_at"]);
        })
        .await?;

    tx.schema()
        .create("comment_user", |table| {
            table.foreign_id("comment_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();

            table.unique(["comment_id", "user_id"]);
        })
        .await
}
