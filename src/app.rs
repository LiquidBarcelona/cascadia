use laravel::foundation::ApplicationBuilder;
use laravel::{Application, inertia, model};

use crate::http::middleware::{HandleInertiaRequests, example_middleware, keep_board_filters, set_locale};
use crate::lang;
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .routes(routes::mcp::routes)
                .routes(routes::oauth::routes)
                .health("/up");
        })
        .with_views(|views, _| {
            views.minijinja(|environment| {
                environment.add_function("t", lang::template_function);
            });
        })
        .with_middleware(|middleware, _| {
            middleware.web(|web| {
                web.append(set_locale)
                    .append(inertia::middleware(HandleInertiaRequests))
                    .append(example_middleware)
                    .append(keep_board_filters);
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
