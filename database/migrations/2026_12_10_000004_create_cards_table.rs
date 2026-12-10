use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("cards", |table| {
            table.id();
            table.foreign_id("column_id").constrained().cascade_on_delete();
            table.foreign_id("creator_id").references("users").cascade_on_delete();
            table.string("title");
            table.text("description").nullable();
            table.integer("position");
            table.timestamp("due_at").nullable();
            table.timestamp("archived_at").nullable();
            table.timestamps();

            table.index(["column_id", "position"]);
        })
        .await
}
