use laravel::auth::Auth;
use laravel::model::update;
use laravel::prelude::*;

use crate::lang::Locale;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct LocaleChoice {
    locale: Option<Locale>,
}

/// Saves the language a person picked, or forgets it (an empty choice) to follow the browser again.
pub async fn update(
    auth: Auth<User>,
    session: Session,
    Valid(input): Valid<LocaleChoice>,
) -> laravel::Result<Redirect> {
    match auth.user().await? {
        Some(mut user) => update!(user { locale: input.locale }).await?,
        None => session.put(SESSION_KEY, input.locale),
    }

    Ok(Redirect::back())
}

pub const SESSION_KEY: &str = "locale";
