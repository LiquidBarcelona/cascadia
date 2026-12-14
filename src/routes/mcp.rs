use laravel::prelude::*;

use crate::http::handlers::mcp;
use crate::http::middleware::{authenticate_agent, read_call, throttle_agent, verify_origin};

/// The MCP server lives outside the web and api groups: no session, no CSRF, no `/api` prefix.
/// Its only credential is the bearer token the guard reads.
pub fn routes(route: &mut Router) {
    route.get("/mcp", mcp::show);
    route.delete("/mcp", mcp::destroy);

    route
        .post("/mcp", mcp::store)
        .middleware(verify_origin)
        .middleware(authenticate_agent)
        .middleware(throttle_agent)
        .middleware(read_call);
}
