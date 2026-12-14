mod agents;
mod board_filters;
mod handle_inertia_requests;
mod locale;

use laravel::http::{Next, middleware};
use laravel::prelude::*;

pub use agents::{authenticate_agent, read_call, throttle_agent, verify_origin};
pub use board_filters::keep_board_filters;
pub use handle_inertia_requests::HandleInertiaRequests;
pub use locale::{preference_of, set_locale};

#[middleware]
pub async fn example_middleware(request: Request, next: Next) -> Response {
    next.run(request).await
}
