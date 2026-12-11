use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("cards", |table| {
            table.timestamp("due_soon_notified_for").nullable();
        })
        .await
}
