use laravel::auth::Auth;
use laravel::hash::Password;
use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;

use crate::http::handlers::home;
use crate::models::User;

#[laravel::input]
#[validate(anyone)]
pub struct Registration {
    #[validate(
        required.message("Introduce tu nombre."),
        max_length(255).message("El nombre no puede tener más de :max caracteres."),
    )]
    name: String,
    #[transform(lowercase)]
    #[validate(
        required.message("Introduce tu correo electrónico."),
        email.message("Introduce un correo electrónico válido."),
        max_length(255).message("El correo no puede tener más de :max caracteres."),
        unique(User::email).message("Ya existe una cuenta con este correo electrónico."),
    )]
    email: String,
    #[validate(
        required.message("Introduce una contraseña."),
        password.message("La contraseña debe tener al menos 8 caracteres."),
        confirmed.message("Las contraseñas no coinciden."),
    )]
    password: Password,
}

#[laravel::query]
pub struct RegistrationPrefill {
    email: Option<String>,
}

pub async fn create(Query(prefill): Query<RegistrationPrefill>) -> Page {
    head::merge(Head::new().title("Crear cuenta"));

    inertia::render("auth/Register", props! { email => prefill.email })
}

pub async fn store(auth: Auth<User>, Valid(form): Valid<Registration>) -> laravel::Result<Redirect> {
    let user = create!(User {
        name: &form.name,
        email: &form.email,
        password: &form.password,
    })
    .await?;

    auth.login(&user).await?;

    Ok(Redirect::intended(home::show, ()))
}
