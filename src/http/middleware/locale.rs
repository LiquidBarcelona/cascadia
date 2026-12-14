use laravel::http::{Next, middleware};
use laravel::prelude::*;
use serde_json::Value;

use crate::http::handlers::locale::SESSION_KEY;
use crate::lang::Locale;
use crate::models::User;

/// Speaks the language the person picked, else the browser's, else Spanish.
///
/// Validation rules only take literal messages, so they name a key (`validation.…`). The session
/// stores them as flashed, and they are translated here on the next request, the one that shows them.
#[middleware]
pub async fn set_locale(request: Request, next: Next) -> Response {
    let locale = preference_of(&request)
        .await
        .or_else(|| request.header("accept-language").and_then(Locale::from_accept_language))
        .unwrap_or_default();
    locale.activate();

    if let Ok(session) = request.session()
        && let Some(mut errors) = session.get::<Value>("errors")
    {
        translate_messages(&mut errors, locale);
        session.put("errors", errors);
    }

    next.run(request).await
}

/// The language the person picked, if they picked one.
pub async fn preference_of(request: &Request) -> Option<Locale> {
    match request.user::<User>().await.ok().flatten() {
        Some(user) => user.locale,
        None => request.session().ok()?.get::<Option<Locale>>(SESSION_KEY).flatten(),
    }
}

fn translate_messages(value: &mut Value, locale: Locale) {
    match value {
        Value::String(message) if locale.has(message) => *message = locale.translate(message, &[]),
        Value::Array(items) => items.iter_mut().for_each(|item| translate_messages(item, locale)),
        Value::Object(fields) => fields.values_mut().for_each(|field| translate_messages(field, locale)),
        _ => {}
    }
}
