use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("boards", |table| {
            table.string("background").default("neutral");
        })
        .await
}
