use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("labels", |table| {
            table.id();
            table.foreign_id("board_id").constrained().cascade_on_delete();
            table.string("name");
            table.string("colour");
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("card_label", |table| {
            table.foreign_id("card_id").constrained().cascade_on_delete();
            table.foreign_id("label_id").constrained().cascade_on_delete();

            table.unique(["card_id", "label_id"]);
        })
        .await
}
