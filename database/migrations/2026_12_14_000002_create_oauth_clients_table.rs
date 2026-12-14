use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("oauth_clients", |table| {
            table.id();
            table.string("client_id").unique();
            table.string("name");
            table.string("logo_uri").nullable();
            table.jsonb("redirect_uris");
            table.timestamps();
        })
        .await
}
