use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("workspaces", |table| {
            table.id();
            table.string("name");
            table.text("description").nullable();
            table.foreign_id("owner_id").references("users").restrict_on_delete();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("workspace_user", |table| {
            table.foreign_id("workspace_id").constrained().cascade_on_delete();
            table.foreign_id("user_id").constrained().cascade_on_delete();
            table.string("role");
            table.timestamps();

            table.unique(["workspace_id", "user_id"]);
        })
        .await
}
