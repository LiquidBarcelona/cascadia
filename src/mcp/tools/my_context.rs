use std::collections::HashMap;

use laravel::prelude::*;
use serde::Serialize;
use serde_json::{Value, json};

use crate::http::handlers::workspaces;
use crate::mcp::Connection;
use crate::mcp::tools::{Annotations, Tool, output};
use crate::models::{Board, BoardVisit, TokenScope, User, Workspace};

pub const TOOL_NAME: &str = "get_my_context";

pub const TOOL: Tool = Tool {
    name: TOOL_NAME,
    title: "Get my context",
    description: "Who the person is, today's date, what this connection is allowed to do, and the \
        workspaces and boards they can see, with their favourite and recently visited boards first. \
        Call this before anything else in a conversation: it gives you the ids and names every \
        other tool accepts.",
    input_schema,
    output_schema,
    annotations: Annotations::reading(),
};

pub async fn call(connection: &Connection, _arguments: Value) -> laravel::Result<Value> {
    let user = &connection.user;

    let workspaces = connection
        .token
        .workspaces_of(user)
        .order_by(Workspace::name)
        .order_by(Workspace::id)
        .get()
        .await?;
    let workspace_ids: Vec<u64> = workspaces.iter().map(|workspace| workspace.id).collect();

    let boards = Board::query()
        .filter(Board::workspace_id.is_in(&workspace_ids) & Board::is_active() & Board::visible_to(user))
        .order_by(Board::name)
        .order_by(Board::id)
        .get()
        .await?;
    let ranks = Ranking::for_user(user).await?;

    let mut context = Context {
        user: Person {
            id: user.id,
            name: user.name.clone(),
            email: user.email.clone(),
        },
        today: laravel::now().format("%Y-%m-%d"),
        scope: connection.token.scope,
        workspaces: Vec::with_capacity(workspaces.len()),
    };

    for workspace in workspaces {
        let mut listing = Vec::new();
        for board in boards.iter().filter(|board| board.workspace_id == workspace.id) {
            listing.push(BoardEntry {
                id: board.id,
                name: board.name.clone(),
                url: route!(workspaces::boards::show, board.id)?,
                favourite: ranks.is_favourite(board.id),
            });
        }
        listing.sort_by_key(|entry| ranks.rank_of(entry.id));

        context.workspaces.push(WorkspaceEntry {
            id: workspace.id,
            name: workspace.name.clone(),
            url: route!(workspaces::show, workspace.id)?,
            boards: listing,
        });
    }

    output(&context)
}

#[derive(Serialize)]
struct Context {
    user: Person,
    today: String,
    scope: TokenScope,
    workspaces: Vec<WorkspaceEntry>,
}

#[derive(Serialize)]
struct Person {
    id: u64,
    name: String,
    email: String,
}

#[derive(Serialize)]
struct WorkspaceEntry {
    id: u64,
    name: String,
    url: String,
    boards: Vec<BoardEntry>,
}

#[derive(Serialize)]
struct BoardEntry {
    id: u64,
    name: String,
    url: String,
    favourite: bool,
}

/// Puts the boards a person marked as favourites first, then the ones they opened most recently,
/// then the rest, which the query already sorted by name.
struct Ranking {
    favourites: Vec<u64>,
    visits: HashMap<u64, usize>,
}

impl Ranking {
    async fn for_user(user: &User) -> laravel::Result<Self> {
        let favourites = user
            .favourite_boards()
            .get()
            .await?
            .iter()
            .map(|board| board.id)
            .collect();
        let visits = user
            .visited_boards()
            .query()
            .order_by(BoardVisit::visited_at.desc())
            .order_by(Board::id)
            .get()
            .await?
            .iter()
            .enumerate()
            .map(|(rank, board)| (board.id, rank))
            .collect();

        Ok(Self { favourites, visits })
    }

    fn is_favourite(&self, board: u64) -> bool {
        self.favourites.contains(&board)
    }

    fn rank_of(&self, board: u64) -> (u8, usize) {
        match (self.is_favourite(board), self.visits.get(&board)) {
            (true, _) => (0, 0),
            (false, Some(rank)) => (1, *rank),
            (false, None) => (2, 0),
        }
    }
}

fn input_schema() -> Value {
    json!({
        "type": "object",
        "properties": {},
        "additionalProperties": false,
    })
}

fn output_schema() -> Value {
    json!({
        "type": "object",
        "required": ["user", "today", "scope", "workspaces"],
        "properties": {
            "user": {
                "type": "object",
                "description": "The person this connection acts as.",
                "required": ["id", "name", "email"],
                "properties": {
                    "id": { "type": "integer" },
                    "name": { "type": "string" },
                    "email": { "type": "string" },
                },
            },
            "today": {
                "type": "string",
                "format": "date",
                "description": "Today's date on the server, as YYYY-MM-DD.",
            },
            "scope": {
                "type": "string",
                "enum": ["read", "write"],
                "description": "What this connection may do. A read connection cannot change anything.",
            },
            "workspaces": {
                "type": "array",
                "description": "The workspaces this connection reaches, each with the boards the person can see.",
                "items": {
                    "type": "object",
                    "required": ["id", "name", "url", "boards"],
                    "properties": {
                        "id": { "type": "integer" },
                        "name": { "type": "string" },
                        "url": { "type": "string" },
                        "boards": {
                            "type": "array",
                            "description": "Favourite boards first, then the most recently visited.",
                            "items": {
                                "type": "object",
                                "required": ["id", "name", "url", "favourite"],
                                "properties": {
                                    "id": { "type": "integer" },
                                    "name": { "type": "string" },
                                    "url": { "type": "string" },
                                    "favourite": { "type": "boolean" },
                                },
                            },
                        },
                    },
                },
            },
        },
    })
}
