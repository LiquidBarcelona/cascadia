use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("authorization_codes", |table| {
            table.id();
            table.foreign_id("oauth_client_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("code_hash").unique();
            table.string("redirect_uri");
            table.string("code_challenge");
            table.string("scope");
            table.jsonb("workspace_ids").nullable();
            table.timestamp("expires_at");
            table.timestamp("used_at").nullable();
            table.timestamps();
        })
        .await
}
