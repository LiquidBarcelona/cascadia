mod app;
pub mod config;
pub mod console;
pub mod events;
pub mod http;
pub mod lang;
pub mod listeners;
pub mod mail;
pub mod mcp;
pub mod models;
pub mod notifications;
pub mod oauth;
pub mod routes;
#[path = "../database/seeders/mod.rs"]
pub mod seeders;
pub mod testing;

pub use app::{configure, create};
