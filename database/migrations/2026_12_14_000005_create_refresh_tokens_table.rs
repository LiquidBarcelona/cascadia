use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("refresh_tokens", |table| {
            table.id();
            table.foreign_id("access_token_id").constrained().cascade_on_delete();
            table.string("token_hash").unique();
            table.timestamp("expires_at");
            table.timestamp("used_at").nullable();
            table.timestamp("revoked_at").nullable();
            table.timestamps();
        })
        .await
}
