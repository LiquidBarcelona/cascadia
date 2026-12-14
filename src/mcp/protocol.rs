use serde::Deserialize;
use serde_json::{Value, json};

use crate::mcp::INSTRUCTIONS;

/// The version with no handshake and no sessions: `server/discover`, `tools/list`, `tools/call`.
pub const CURRENT: &str = "2026-07-28";

/// Versions that still open with `initialize`. Newest first.
pub const LEGACY: [&str; 2] = ["2025-11-25", "2025-06-18"];

pub const SUPPORTED: [&str; 3] = [CURRENT, LEGACY[0], LEGACY[1]];

pub const PARSE_ERROR: i64 = -32700;
pub const INVALID_REQUEST: i64 = -32600;
pub const METHOD_NOT_FOUND: i64 = -32601;
pub const INVALID_PARAMS: i64 = -32602;
pub const HEADER_MISMATCH: i64 = -32020;
pub const UNSUPPORTED_VERSION: i64 = -32022;

/// One JSON-RPC call. A call without an `id` is a notification and gets no response body.
#[derive(Deserialize)]
pub struct Call {
    pub method: String,
    #[serde(default)]
    pub id: Option<Value>,
    #[serde(default)]
    pub params: Value,
}

impl Call {
    pub fn is_notification(&self) -> bool {
        self.id.is_none()
    }

    /// The tool a `tools/call` names, which `Mcp-Name` has to agree with.
    pub fn tool_name(&self) -> Option<&str> {
        self.params.get("name")?.as_str()
    }

    pub fn arguments(&self) -> Value {
        self.params.get("arguments").cloned().unwrap_or_else(|| json!({}))
    }
}

pub fn is_supported(version: &str) -> bool {
    SUPPORTED.contains(&version)
}

/// The version a legacy `initialize` is answered with: the one it asked for when we speak it,
/// else the newest one we speak.
pub fn negotiate(requested: Option<&str>) -> &'static str {
    requested
        .and_then(|version| SUPPORTED.iter().copied().find(|supported| *supported == version))
        .unwrap_or(CURRENT)
}

pub fn result(id: Option<&Value>, result: Value) -> Value {
    json!({ "jsonrpc": "2.0", "id": id.cloned().unwrap_or(Value::Null), "result": result })
}

/// A JSON-RPC error. Pass `Value::Null` as `data` to leave the member out.
pub fn failure(id: Option<&Value>, code: i64, message: &str, data: Value) -> Value {
    let mut error = json!({ "code": code, "message": message });
    if !data.is_null() {
        error["data"] = data;
    }

    json!({ "jsonrpc": "2.0", "id": id.cloned().unwrap_or(Value::Null), "error": error })
}

pub fn discovery() -> Value {
    json!({
        "supportedVersions": SUPPORTED,
        "capabilities": capabilities(),
        "serverInfo": server_info(),
        "instructions": INSTRUCTIONS,
    })
}

pub fn initialization(version: &str) -> Value {
    json!({
        "protocolVersion": version,
        "capabilities": capabilities(),
        "serverInfo": server_info(),
        "instructions": INSTRUCTIONS,
    })
}

fn capabilities() -> Value {
    json!({ "tools": { "listChanged": false } })
}

fn server_info() -> Value {
    json!({
        "name": "cascadia",
        "title": "Cascadia",
        "version": env!("CARGO_PKG_VERSION"),
    })
}
