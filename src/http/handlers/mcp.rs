use laravel::http::StatusCode;
use laravel::prelude::*;
use serde_json::{Value, json};

use crate::http::guards::presented_token;
use crate::mcp::{Connection, protocol, tools};
use crate::models::User;

/// The setup page the person is really after when they open the server URL in a browser.
/// It arrives with US-051; until then the redirect lands on a 404.
const AGENTS_PAGE: &str = "/settings/agents";

/// Everything an agent does goes through one `POST`. The endpoint keeps no state between calls
/// and always answers JSON, never an event stream.
pub async fn store(Authenticated(user): Authenticated<User>, request: Request) -> laravel::Result<Response> {
    let call = match parse(&request) {
        Ok(call) => call,
        Err(answer) => return Ok(answer),
    };

    if let Some(version) = request.header("mcp-protocol-version")
        && !protocol::is_supported(version)
    {
        return Ok(error(
            StatusCode::BAD_REQUEST,
            protocol::failure(
                call.id.as_ref(),
                protocol::UNSUPPORTED_VERSION,
                &format!("This server does not speak MCP {version}."),
                json!({ "supported": protocol::SUPPORTED }),
            ),
        ));
    }

    if let Some(mismatch) = header_mismatch(&request, &call) {
        return Ok(error(
            StatusCode::BAD_REQUEST,
            protocol::failure(call.id.as_ref(), protocol::HEADER_MISMATCH, &mismatch, Value::Null),
        ));
    }

    if call.is_notification() {
        return Ok(StatusCode::ACCEPTED.into_response());
    }

    let mut connection = Connection {
        token: presented_token(&request).await?.or_abort(401)?,
        user,
    };
    connection.token.touch_last_used().await?;

    Ok(Json(answer(&connection, &call).await?).into_response())
}

/// A person who opens the server URL in their browser gets the page that explains how to connect.
pub async fn show(request: Request) -> Response {
    if wants_html(&request) {
        return Redirect::to(AGENTS_PAGE).into_response();
    }

    method_not_allowed()
}

pub async fn destroy() -> Response {
    method_not_allowed()
}

async fn answer(connection: &Connection, call: &protocol::Call) -> laravel::Result<Value> {
    let id = call.id.as_ref();

    let result = match call.method.as_str() {
        "server/discover" => protocol::discovery(),
        "initialize" => protocol::initialization(protocol::negotiate(
            call.params.get("protocolVersion").and_then(Value::as_str),
        )),
        "ping" => json!({}),
        "tools/list" => json!({
            "tools": tools::available_to(connection)
                .iter()
                .map(|tool| tool.declaration())
                .collect::<Vec<_>>(),
            "cacheScope": "private",
        }),
        "tools/call" => match call.tool_name() {
            Some(name) => tools::call(connection, name, call.arguments()).await?,
            None => {
                return Ok(protocol::failure(
                    id,
                    protocol::INVALID_PARAMS,
                    "A tools/call request needs a tool name in params.name.",
                    Value::Null,
                ));
            }
        },
        method => {
            return Ok(protocol::failure(
                id,
                protocol::METHOD_NOT_FOUND,
                &format!("This server does not handle \"{method}\"."),
                Value::Null,
            ));
        }
    };

    Ok(protocol::result(id, result))
}

/// The answer to a body that is not JSON at all. `read_call` sends it too, from before the
/// handler runs.
pub fn parse_error() -> Response {
    error(
        StatusCode::BAD_REQUEST,
        protocol::failure(
            None,
            protocol::PARSE_ERROR,
            "The request body is not valid JSON.",
            Value::Null,
        ),
    )
}

/// The call a body carries, or the answer a body that isn't one deserves: `-32700` when it is not
/// even JSON, `-32600` when it is JSON but no call, such as a missing `method` or a batch array.
fn parse(request: &Request) -> Result<protocol::Call, Response> {
    let Some(body) = request
        .content()
        .and_then(|bytes| serde_json::from_slice::<Value>(bytes).ok())
    else {
        return Err(parse_error());
    };

    serde_json::from_value(body.clone()).map_err(|_| {
        error(
            StatusCode::BAD_REQUEST,
            protocol::failure(
                body.get("id"),
                protocol::INVALID_REQUEST,
                "This is not a JSON-RPC call: it needs a \"method\", and this server takes one call per request, not a batch.",
                Value::Null,
            ),
        )
    })
}

/// `Mcp-Method` and `Mcp-Name` let a gateway route a call without reading its body, so they have
/// to say the same thing the body does.
fn header_mismatch(request: &Request, call: &protocol::Call) -> Option<String> {
    if let Some(method) = request.header("mcp-method")
        && method != call.method
    {
        return Some(format!(
            "The Mcp-Method header says \"{method}\" but the body calls \"{}\".",
            call.method
        ));
    }

    let name = request.header("mcp-name")?;
    match call.tool_name() {
        Some(tool) if tool == name => None,
        Some(tool) => Some(format!(
            "The Mcp-Name header says \"{name}\" but the body calls the tool \"{tool}\"."
        )),
        None => Some(format!(
            "The Mcp-Name header says \"{name}\" but the body names no tool."
        )),
    }
}

fn wants_html(request: &Request) -> bool {
    request
        .header("accept")
        .is_some_and(|accept| accept.contains("text/html"))
}

fn method_not_allowed() -> Response {
    error(
        StatusCode::METHOD_NOT_ALLOWED,
        json!({ "error": "Send MCP calls to this address as POST." }),
    )
    .with_header("allow", "POST")
    .into_response()
}

fn error(status: StatusCode, body: Value) -> Response {
    Json(body).with_status(status).into_response()
}
