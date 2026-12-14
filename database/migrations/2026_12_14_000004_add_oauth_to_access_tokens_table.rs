use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .alter("access_tokens", |table| {
            table.foreign_id("oauth_client_id").nullable().constrained().cascade_on_delete();
            table.timestamp("expires_at").nullable();
        })
        .await
}
