use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("cards", |table| {
            table.string("cover_colour").nullable();
            table.foreign_id("cover_attachment_id").nullable().references("attachments").null_on_delete();
        })
        .await
}
