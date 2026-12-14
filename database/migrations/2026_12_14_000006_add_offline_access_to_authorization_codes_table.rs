use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("authorization_codes", |table| {
            table.boolean("offline_access").default(false);
        })
        .await
}
