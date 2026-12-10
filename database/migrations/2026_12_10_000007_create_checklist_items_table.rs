use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("checklist_items", |table| {
            table.id();
            table.foreign_id("card_id").constrained().cascade_on_delete();
            table.string("text");
            table.boolean("done").default(false);
            table.integer("position");
            table.timestamps();

            table.index(["card_id", "position"]);
        })
        .await
}
