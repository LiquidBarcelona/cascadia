use laravel::auth::{Authenticate, RedirectIfAuthenticated};
use laravel::prelude::*;

use crate::http::handlers::{home, registrations, sessions, workspaces};

pub fn routes(route: &mut Router) {
    route.middleware(RedirectIfAuthenticated).group(|route| {
        route.get("/register", registrations::create);
        route.post("/register", registrations::store);
        route.get("/login", sessions::create);
        route.post("/login", sessions::store);
    });

    route.middleware(Authenticate).group(|route| {
        route.get("/", home::show);
        route.post("/logout", sessions::destroy);

        route.get("/workspaces/create", workspaces::create);
        route.post("/workspaces", workspaces::store);
        route.get("/workspaces/{workspace}", workspaces::show);

        route.get("/workspaces/{workspace}/boards/create", workspaces::boards::create);
        route.post("/workspaces/{workspace}/boards", workspaces::boards::store);
        route.get("/boards/{board}", workspaces::boards::show);
    });

    route.fallback(async || laravel::abort(404));
}
