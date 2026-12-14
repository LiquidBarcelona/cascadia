use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;

use crate::http::handlers::home;
use crate::http::handlers::locale;
use crate::lang::{Locale, t};
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct Registration {
    #[validate(
        required.message("validation.your_name_required"),
        max_length(255).message("validation.name_too_long"),
    )]
    name: String,
    #[transform(lowercase)]
    #[validate(
        required.message("validation.email_required"),
        email.message("validation.email_invalid"),
        max_length(255).message("validation.email_too_long"),
        unique(User::email).message("validation.email_taken"),
    )]
    email: String,
    #[validate(
        required.message("validation.new_password_required"),
        password.message("validation.password_too_short"),
        confirmed.message("validation.password_mismatch"),
    )]
    password: Password,
}

#[laravel::query]
pub struct RegistrationPrefill {
    email: Option<String>,
}

pub async fn create(Query(prefill): Query<RegistrationPrefill>) -> Page {
    head::merge(Head::new().title(t("titles.register")));

    inertia::render("auth/Register", props! { email => prefill.email })
}

pub async fn store(auth: Auth<User>, session: Session, Valid(form): Valid<Registration>) -> laravel::Result<Redirect> {
    let user = create!(User {
        name: &form.name,
        email: &form.email,
        password: &form.password,
        locale: session.get::<Option<Locale>>(locale::SESSION_KEY).flatten(),
    })
    .await?;

    auth.login(&user).await?;

    Ok(Redirect::intended(home::show, ()))
}
