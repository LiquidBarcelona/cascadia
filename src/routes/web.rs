use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{
    agents, home, invitation_acceptances, locale, my_tasks, notifications, oauth, registrations, search, sessions,
    workspaces,
};

pub fn routes(route: &mut Router) {
    route.put("/locale", locale::update);

    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/register", registrations::create);
        route.post("/register", registrations::store);
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/", home::show);
        route.post("/logout", sessions::destroy);
        route.get("/my-tasks", my_tasks::index);
        route.get("/search", search::index);

        route.get("/oauth/authorize", oauth::authorizations::create);
        route.post("/oauth/authorize", oauth::authorizations::store);

        route.get("/settings/agents", agents::index);
        route.post("/settings/agents/tokens", agents::tokens::store);
        route.post(
            "/access-tokens/{access_token}/revocation",
            agents::tokens::revocations::store,
        );
        route.delete(
            "/access-tokens/{access_token}/revocation",
            agents::tokens::revocations::destroy,
        );
        route.delete("/connections/{access_token}", agents::connections::destroy);

        route.put("/notifications/{notification}", notifications::update);
        route.post("/notifications/read", notifications::reads::store);

        route.get("/workspaces/create", workspaces::create);
        route.post("/workspaces", workspaces::store);
        route.get("/workspaces/{workspace}", workspaces::show);

        route.get("/workspaces/{workspace}/boards/create", workspaces::boards::create);
        route.post("/workspaces/{workspace}/boards", workspaces::boards::store);
        route.get("/boards/{board}", workspaces::boards::show);
        route.get("/boards/{board}/edit", workspaces::boards::edit);
        route.get("/boards/{board}/activity", workspaces::boards::activities::index);
        route.put("/boards/{board}", workspaces::boards::update);
        route.put("/boards/{board}/name", workspaces::boards::names::update);
        route.put("/boards/{board}/background", workspaces::boards::backgrounds::update);
        route.delete("/boards/{board}", workspaces::boards::destroy);
        route.post("/boards/{board}/follow", workspaces::boards::follows::store);
        route.delete("/boards/{board}/follow", workspaces::boards::follows::destroy);
        route.post("/boards/{board}/favourite", workspaces::boards::favourites::store);
        route.delete("/boards/{board}/favourite", workspaces::boards::favourites::destroy);
        route.post("/boards/{board}/archive", workspaces::boards::archives::store);
        route.delete("/boards/{board}/archive", workspaces::boards::archives::destroy);
        route.post("/boards/{board}/members", workspaces::boards::members::store);
        route.put("/boards/{board}/members/{user}", workspaces::boards::members::update);
        route.delete("/boards/{board}/members/{user}", workspaces::boards::members::destroy);
        route.post("/boards/{board}/labels", workspaces::boards::labels::store);
        route.put("/labels/{label}", workspaces::boards::labels::update);
        route.delete("/labels/{label}", workspaces::boards::labels::destroy);
        route.post("/boards/{board}/columns", workspaces::boards::columns::store);
        route.put("/columns/{column}", workspaces::boards::columns::update);
        route.put(
            "/columns/{column}/position",
            workspaces::boards::columns::positions::update,
        );
        route.post(
            "/columns/{column}/archive",
            workspaces::boards::columns::archives::store,
        );
        route.delete(
            "/columns/{column}/archive",
            workspaces::boards::columns::archives::destroy,
        );

        route.post("/columns/{column}/cards", workspaces::boards::cards::store);
        route.get("/cards/{card}", workspaces::boards::cards::show);
        route.put("/cards/{card}/title", workspaces::boards::cards::titles::update);
        route.put(
            "/cards/{card}/description",
            workspaces::boards::cards::descriptions::update,
        );
        route.delete("/cards/{card}", workspaces::boards::cards::destroy);
        route.post("/cards/{card}/archive", workspaces::boards::cards::archives::store);
        route.delete("/cards/{card}/archive", workspaces::boards::cards::archives::destroy);
        route.post("/cards/{card}/follow", workspaces::boards::cards::follows::store);
        route.delete("/cards/{card}/follow", workspaces::boards::cards::follows::destroy);
        route.post("/cards/{card}/labels", workspaces::boards::cards::labels::store);
        route.delete(
            "/cards/{card}/labels/{label}",
            workspaces::boards::cards::labels::destroy,
        );
        route.post("/cards/{card}/assignees", workspaces::boards::cards::assignees::store);
        route.delete(
            "/cards/{card}/assignees/{user}",
            workspaces::boards::cards::assignees::destroy,
        );
        route.put("/cards/{card}/due-date", workspaces::boards::cards::due_dates::update);
        route.delete("/cards/{card}/due-date", workspaces::boards::cards::due_dates::destroy);
        route.put("/cards/{card}/cover", workspaces::boards::cards::covers::update);
        route.delete("/cards/{card}/cover", workspaces::boards::cards::covers::destroy);
        route.put("/cards/{card}/position", workspaces::boards::cards::positions::update);
        route.post(
            "/cards/{card}/checklist-items",
            workspaces::boards::cards::checklist_items::store,
        );
        route.put(
            "/checklist-items/{checklist_item}",
            workspaces::boards::cards::checklist_items::update,
        );
        route.delete(
            "/checklist-items/{checklist_item}",
            workspaces::boards::cards::checklist_items::destroy,
        );
        route.post(
            "/checklist-items/{checklist_item}/completion",
            workspaces::boards::cards::checklist_items::completions::store,
        );
        route.delete(
            "/checklist-items/{checklist_item}/completion",
            workspaces::boards::cards::checklist_items::completions::destroy,
        );
        route.put(
            "/checklist-items/{checklist_item}/position",
            workspaces::boards::cards::checklist_items::positions::update,
        );

        route
            .post(
                "/cards/{card}/attachments",
                workspaces::boards::cards::attachments::store,
            )
            .middleware(workspaces::boards::cards::attachments::upload_limit());
        route.get(
            "/attachments/{attachment}",
            workspaces::boards::cards::attachments::show,
        );
        route.delete(
            "/attachments/{attachment}",
            workspaces::boards::cards::attachments::destroy,
        );

        route.post("/cards/{card}/comments", workspaces::boards::cards::comments::store);
        route.put("/comments/{comment}", workspaces::boards::cards::comments::update);
        route.delete("/comments/{comment}", workspaces::boards::cards::comments::destroy);

        route.get("/workspaces/{workspace}/members", workspaces::members::index);
        route.put("/workspaces/{workspace}/members/{user}", workspaces::members::update);
        route.delete("/workspaces/{workspace}/members/{user}", workspaces::members::destroy);
        route.post("/workspaces/{workspace}/invitations", workspaces::invitations::store);
        route.delete("/invitations/{invitation}", workspaces::invitations::destroy);
    });

    route.get("/invitations/{invitation}/accept", invitation_acceptances::show);

    route.fallback(async || laravel::abort(404));
}
