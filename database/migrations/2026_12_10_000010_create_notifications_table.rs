use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("notifications", |table| {
            table.id();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.foreign_id("card_id").constrained().cascade_on_delete();
            table.string("type");
            table.jsonb("data");
            table.timestamp("read_at").nullable();
            table.timestamp("created_at");

            table.index(["user_id", "created_at"]);
        })
        .await
}
