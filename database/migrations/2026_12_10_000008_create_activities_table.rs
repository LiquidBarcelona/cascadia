use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("activities", |table| {
            table.id();
            table.foreign_id("board_id").constrained().cascade_on_delete();
            table.foreign_id("card_id").nullable().constrained().null_on_delete();
            table.foreign_id("user_id").constrained();
            table.string("type");
            table.jsonb("data");
            table.timestamp("created_at");

            table.index(["board_id", "created_at"]);
            table.index(["card_id", "created_at"]);
        })
        .await
}
