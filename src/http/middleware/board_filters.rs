use laravel::http::header::{LOCATION, REFERER};
use laravel::http::{HeaderValue, Next, middleware};
use laravel::prelude::*;

/// Board filters live only in the query string of the board or open-card page, while the card,
/// column and checklist handlers redirect to the bare page. Carry the filters over so a change
/// made on a filtered board lands back on the same filtered view.
#[middleware]
pub async fn keep_board_filters(request: Request, next: Next) -> Response {
    let filters = request
        .header(REFERER)
        .and_then(|referer| referer.split_once('?'))
        .filter(|(page, _)| is_board_page(page))
        .map(|(_, query)| query.to_owned());

    let mut response = next.run(request).await;

    if let Some(filters) = filters
        && let Some(location) = response.headers().get(LOCATION).and_then(|value| value.to_str().ok())
        && is_board_page(location)
        && let Ok(location) = HeaderValue::from_str(&format!("{location}?{filters}"))
    {
        response.headers_mut().insert(LOCATION, location);
    }

    response
}

/// `/boards/{id}` or `/cards/{id}`, with or without the origin, and without a query string.
fn is_board_page(url: &str) -> bool {
    let path = url
        .split_once("://")
        .map_or(url, |(_, rest)| rest.find('/').map_or("", |at| &rest[at..]));
    let mut segments = path.strip_prefix('/').unwrap_or_default().split('/');

    matches!(
        (segments.next(), segments.next(), segments.next()),
        (Some("boards" | "cards"), Some(id), None) if !id.is_empty() && id.bytes().all(|byte| byte.is_ascii_digit())
    )
}
