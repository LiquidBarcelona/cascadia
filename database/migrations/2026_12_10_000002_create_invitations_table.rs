use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("invitations", |table| {
            table.id();
            table.foreign_id("workspace_id").constrained().cascade_on_delete();
            table.foreign_id("inviter_id").references("users").cascade_on_delete();
            table.string("email");
            table.string("role");
            table.timestamp("accepted_at").nullable();
            table.timestamps();

            table.index(["workspace_id", "email"]);
        })
        .await
}
