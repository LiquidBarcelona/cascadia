mod my_context;

use serde::Serialize;
use serde_json::{Value, json};

use crate::mcp::Connection;

/// Every tool the MCP server offers. A read-only connection is never shown the writing ones.
pub const REGISTRY: &[Tool] = &[my_context::TOOL];

/// One tool as the model sees it.
pub struct Tool {
    pub name: &'static str,
    pub title: &'static str,
    /// Written for the model, in English, like every other string the model reads.
    pub description: &'static str,
    pub input_schema: fn() -> Value,
    pub output_schema: fn() -> Value,
    pub annotations: Annotations,
}

/// What the tool does to the world, so an agent knows when to ask the person first.
/// `openWorldHint` is always false: every tool stays inside this Cascadia.
#[derive(Clone, Copy)]
pub struct Annotations {
    pub read_only: bool,
    pub destructive: bool,
    pub idempotent: bool,
}

impl Annotations {
    pub const fn reading() -> Self {
        Self {
            read_only: true,
            destructive: false,
            idempotent: true,
        }
    }
}

impl Tool {
    pub fn declaration(&self) -> Value {
        json!({
            "name": self.name,
            "title": self.title,
            "description": self.description,
            "inputSchema": (self.input_schema)(),
            "outputSchema": (self.output_schema)(),
            "annotations": {
                "title": self.title,
                "readOnlyHint": self.annotations.read_only,
                "destructiveHint": self.annotations.destructive,
                "idempotentHint": self.annotations.idempotent,
                "openWorldHint": false,
            },
        })
    }
}

pub fn available_to(connection: &Connection) -> Vec<&'static Tool> {
    REGISTRY
        .iter()
        .filter(|tool| tool.annotations.read_only || connection.token.allows_writing())
        .collect()
}

pub async fn call(connection: &Connection, name: &str, arguments: Value) -> laravel::Result<Value> {
    if !available_to(connection).iter().any(|tool| tool.name == name) {
        return Ok(unknown_tool(connection, name));
    }

    match name {
        my_context::TOOL_NAME => my_context::call(connection, arguments).await,
        _ => Ok(unknown_tool(connection, name)),
    }
}

/// The result of a tool that worked: the data, plus the same JSON as text for models that
/// only read `content`.
pub fn output(value: &impl Serialize) -> laravel::Result<Value> {
    let structured = serde_json::to_value(value)?;
    let text = serde_json::to_string_pretty(&structured)?;

    Ok(json!({
        "content": [{ "type": "text", "text": text }],
        "structuredContent": structured,
        "isError": false,
    }))
}

/// A business failure the agent can act on. It never carries anything internal.
pub fn refusal(message: impl Into<String>) -> Value {
    json!({
        "content": [{ "type": "text", "text": message.into() }],
        "isError": true,
    })
}

fn unknown_tool(connection: &Connection, name: &str) -> Value {
    let known = available_to(connection)
        .iter()
        .map(|tool| tool.name)
        .collect::<Vec<_>>()
        .join(", ");

    refusal(format!(
        "There is no tool called \"{name}\". This connection offers: {known}."
    ))
}
