use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("access_tokens", |table| {
            table.id();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("name");
            table.string("kind");
            table.string("scope");
            table.jsonb("workspace_ids").nullable();
            table.string("token_hash").unique();
            table.timestamp("last_used_at").nullable();
            table.timestamp("revoked_at").nullable();
            table.timestamps();

            table.index(["user_id", "kind"]);
        })
        .await
}
