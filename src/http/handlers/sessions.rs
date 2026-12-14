use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::head::{self, Head};
use laravel::inertia::{self, Inertia, Page, props};
use laravel::model::update;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::{ValidRequest, invalid};

use crate::http::handlers::{home, locale};
use crate::lang::{Locale, t, t_with};
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(
        required.message("validation.email_required"),
        email.message("validation.email_invalid"),
    )]
    email: String,
    #[validate(required.message("validation.password_required"))]
    password: Password,
    #[serde(default)]
    remember: bool,
}

#[laravel::auth::page(login)]
pub async fn create() -> Page {
    head::merge(Head::new().title(t("titles.login")));

    inertia::render("auth/Login", props! {})
}

pub async fn store(auth: Auth<User>, session: Session, login: ValidRequest<Login>) -> laravel::Result<Redirect> {
    let limit = Limit::per_minute(5);
    let key = format!("login:{}|{}", login.email, login.request().ip());

    if let Err(throttled) = rate_limit::check(&key, limit).await? {
        let seconds = throttled.retry_after().as_secs().max(1);
        invalid!(email => t_with("errors.too_many_attempts", &[("seconds", &seconds.to_string())]));
    }

    let Some(mut user) = auth.validate(&login.email, &login.password).await? else {
        rate_limit::hit(&key, limit).await?;
        invalid!(email => t("errors.bad_credentials"));
    };

    rate_limit::clear(&key).await?;

    if user.locale.is_none()
        && let Some(picked) = session.get::<Option<Locale>>(locale::SESSION_KEY).flatten()
    {
        update!(user { locale: Some(picked) }).await?;
    }

    auth.login(&user).remember(login.remember).await?;

    Ok(Redirect::intended(home::show, ()))
}

pub async fn destroy(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;

    inertia.clear_history();

    Ok(redirect!(create))
}
