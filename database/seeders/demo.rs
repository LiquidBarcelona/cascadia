use laravel::db::seeder;
use laravel::model::{create, joined};
use laravel::prelude::*;
use laravel::storage;
use laravel::time::Timestamp;

use crate::models::{
    Attachment, Board, BoardBackground, BoardMembership, BoardRole, BoardVisibility, Card, ChecklistItem, Column,
    Comment, Label, LabelColour, Membership, User, Workspace, WorkspaceRole,
};

const WORKSPACE: &str = "Estudio Demo";

const MEMBERS: [(&str, &str); 4] = [
    ("Ana García", "ana.garcia@example.com"),
    ("Luis Martínez", "luis.martinez@example.com"),
    ("Carmen López", "carmen.lopez@example.com"),
    ("Javier Romero", "javier.romero@example.com"),
];

const LABELS: [(&str, LabelColour); 6] = [
    ("Urgente", LabelColour::Red),
    ("Diseño", LabelColour::Purple),
    ("Desarrollo", LabelColour::Blue),
    ("Cliente", LabelColour::Orange),
    ("Mejora", LabelColour::Green),
    ("Bloqueado", LabelColour::Grey),
];

const VERBS: [&str; 6] = ["Diseñar", "Revisar", "Redactar", "Preparar", "Actualizar", "Probar"];

const COMMENTS: [&str; 4] = [
    "@{a} ¿puedes echarle un vistazo cuando tengas un hueco?",
    "Lo hemos hablado con el cliente, @{a} y @{b} tienen el detalle.",
    "Listo por mi parte. @{a}, dime si falta algo.",
    "Me bloquea esto, @{a} ¿alguna novedad?",
];

const PNG: &[u8] = &[
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0d, 0x49,
    0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0xf8, 0xcf, 0xc0, 0xf0, 0x1f, 0x00, 0x05, 0x00, 0x01, 0xff, 0x89, 0x99, 0x3d,
    0x1d, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
];
const PDF: &[u8] = b"%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n";

struct BoardPlan {
    name: &'static str,
    visibility: BoardVisibility,
    background: BoardBackground,
    columns: &'static [&'static str],
    /// How many cards each column gets, so columns are unevenly filled.
    weights: &'static [usize],
    objects: [&'static str; 9],
    /// Indexes into the team (0 is test@example.com) that belong to the board, and the observers among them.
    team: &'static [usize],
    observers: &'static [usize],
}

const BOARDS: [BoardPlan; 3] = [
    BoardPlan {
        name: "Rediseño web",
        visibility: BoardVisibility::Workspace,
        background: BoardBackground::Ocean,
        columns: &["Ideas", "Pendiente", "En curso", "Revisión", "Hecho"],
        weights: &[9, 14, 8, 5, 14],
        objects: [
            "la página de inicio",
            "el menú de navegación",
            "el formulario de contacto",
            "la guía de estilos",
            "el pie de página",
            "la galería de proyectos",
            "las páginas de servicios",
            "el buscador interno",
            "la versión móvil",
        ],
        team: &[0, 1, 2, 3, 4],
        observers: &[],
    },
    BoardPlan {
        name: "Contenidos",
        visibility: BoardVisibility::Workspace,
        background: BoardBackground::Green,
        columns: &["Ideas", "Redacción", "Revisión", "Publicado"],
        weights: &[12, 10, 6, 18],
        objects: [
            "el artículo sobre accesibilidad",
            "la newsletter de diciembre",
            "la entrevista con el cliente",
            "el caso de éxito",
            "la publicación para redes",
            "la nota de prensa",
            "el calendario editorial",
            "la guía descargable",
            "el vídeo de presentación",
        ],
        team: &[0, 1, 2, 3, 4],
        observers: &[3],
    },
    BoardPlan {
        name: "Soporte",
        visibility: BoardVisibility::Private,
        background: BoardBackground::Dusk,
        columns: &["Entrada", "Esta semana", "Esperando cliente", "Cerrado"],
        weights: &[11, 7, 5, 22],
        objects: [
            "la incidencia del correo",
            "la petición de cambio de logo",
            "el error en el formulario",
            "la renovación del dominio",
            "la consulta sobre facturas",
            "el acceso al panel",
            "la copia de seguridad",
            "el certificado SSL",
            "la migración del hosting",
        ],
        team: &[0, 1, 2, 4],
        observers: &[],
    },
];

/// Fills a realistic workspace to check the interface against. Running it again leaves existing data alone.
#[seeder(without_events)]
pub async fn demo() -> laravel::Result<()> {
    if Workspace::query()
        .filter(Workspace::name.eq(WORKSPACE))
        .exists()
        .await?
    {
        return Ok(());
    }

    let mut team = vec![
        User::first_or_create(
            User::email.eq("test@example.com"),
            create!(User::factory() { name: "Test User", email: "test@example.com" }),
        )
        .await?,
    ];
    for (name, email) in MEMBERS {
        team.push(User::first_or_create(User::email.eq(email), create!(User::factory() { name, email })).await?);
    }

    let workspace = create!(Workspace::factory() {
        name: WORKSPACE,
        description: "Datos de ejemplo para revisar la interfaz.",
        owner: &team[0],
    })
    .await?;
    for (index, user) in team.iter().enumerate() {
        let role = if index == 0 {
            WorkspaceRole::Admin
        } else {
            WorkspaceRole::Member
        };
        workspace.members().attach((user, joined!(Membership { role }))).await?;
    }

    for plan in &BOARDS {
        seed_board(&workspace, &team, plan).await?;
    }

    Ok(())
}

async fn seed_board(workspace: &Workspace, team: &[User], plan: &BoardPlan) -> laravel::Result<()> {
    let board = create!(Board::factory() {
        workspace: workspace,
        name: plan.name,
        visibility: plan.visibility,
        background: plan.background,
    })
    .await?;

    let mut members: Vec<&User> = Vec::new();
    let mut assignable: Vec<&User> = Vec::new();
    for &index in plan.team {
        let role = if index == 0 {
            BoardRole::Admin
        } else if plan.observers.contains(&index) {
            BoardRole::Observer
        } else {
            BoardRole::Member
        };
        board
            .members()
            .attach((&team[index], joined!(BoardMembership { role })))
            .await?;
        members.push(&team[index]);
        if role != BoardRole::Observer {
            assignable.push(&team[index]);
        }
    }
    if plan.name == "Rediseño web" {
        board.favourited_by().attach(&team[0]).await?;
    }

    let mut labels = Vec::new();
    for (name, colour) in LABELS.iter().take(if plan.name == "Soporte" { 5 } else { 6 }) {
        labels.push(create!(Label::factory() { board: &board, name: *name, colour: *colour }).await?);
    }

    let mut columns = Vec::new();
    for (position, name) in plan.columns.iter().enumerate() {
        columns.push(create!(Column::factory() { board: &board, name: *name, position: position as i32 }).await?);
    }

    let today = laravel::now().in_tz("UTC")?.date().in_tz("UTC")?.timestamp();
    let mut next = 0;
    for (column, weight) in columns.iter().zip(plan.weights) {
        for position in 0..*weight {
            let card = seed_card(plan, column, position, next, &members, &assignable, &labels, today).await?;
            seed_card_extras(&card, next, &members, &assignable).await?;
            next += 1;
        }
    }

    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn seed_card(
    plan: &BoardPlan,
    column: &Column,
    position: usize,
    n: usize,
    members: &[&User],
    assignable: &[&User],
    labels: &[Label],
    today: Timestamp,
) -> laravel::Result<Card> {
    let mut title = format!(
        "{} {}",
        VERBS[n % VERBS.len()],
        plan.objects[(n / VERBS.len() + n) % plan.objects.len()]
    );
    if n % 9 == 4 {
        title.push_str(" y dejar anotadas todas las decisiones, los pendientes con el cliente y los siguientes pasos para el equipo");
    }
    let description = match n % 3 {
        0 => Some(
            "Hay que cerrar este punto antes de la próxima reunión con el cliente.\n\nConviene coordinarlo con el resto del equipo.",
        ),
        1 => Some("Notas rápidas: revisar los últimos cambios y confirmar que todo encaja."),
        _ => None,
    };
    let due_at = match n % 8 {
        0 => Some(today.minus(3.days())),
        1 => Some(today),
        2 => Some(today.plus(1.day())),
        3 => Some(today.plus(9.days())),
        4 => Some(today.plus(16.days())),
        _ => None,
    };

    let creator = members[n % members.len()];
    let card = create!(Card::factory() {
        column: column,
        creator: creator,
        title: title,
        description: description,
        position: position as i32,
        due_at: due_at,
    })
    .await?;

    for label in labels.iter().cycle().skip(n % labels.len()).take(n % 4) {
        card.labels().attach(label).await?;
    }
    let assignees = [0, 1, 0, 2, 3, 1, 0, 2][n % 8];
    for user in assignable
        .iter()
        .cycle()
        .skip(n % assignable.len())
        .take(assignees.min(assignable.len()))
    {
        card.assignees().attach(*user).await?;
    }

    Ok(card)
}

async fn seed_card_extras(card: &Card, n: usize, members: &[&User], assignable: &[&User]) -> laravel::Result<()> {
    if n.is_multiple_of(3) {
        let done = (n / 3) % 5;
        for position in 0..4 {
            create!(ChecklistItem::factory() {
                card: card,
                text: ["Reunir el material", "Primer borrador", "Revisión interna", "Enviar al cliente"][position],
                done: position < done,
                position: position as i32,
            })
            .await?;
        }
    }

    if n % 4 == 1 {
        for turn in 0..=(n % 2) {
            let author = assignable[(n + turn) % assignable.len()];
            let first = members[(n + turn + 1) % members.len()];
            let second = members[(n + turn + 2) % members.len()];
            let body = COMMENTS[(n + turn) % COMMENTS.len()]
                .replace("{a}", &first.name)
                .replace("{b}", &second.name);
            let comment = create!(Comment::factory() { card: card, user: author, body: body.clone() }).await?;
            for mentioned in
                Comment::mentioned_in(&body, &members.iter().map(|user| (*user).clone()).collect::<Vec<_>>())
            {
                comment.mentions().attach(mentioned).await?;
            }
        }
    }

    if n % 17 == 2 {
        let (name, bytes) = if n.is_multiple_of(2) {
            ("boceto.png", PNG)
        } else {
            ("briefing.pdf", PDF)
        };
        let path = format!("attachments/{}/demo-{name}", card.id);
        storage::disk(Attachment::DISK)?.put(&path, bytes.to_vec()).await?;
        create!(Attachment::factory() {
            card: card,
            user: members[0],
            name: name,
            path: path,
            size: bytes.len() as u64,
        })
        .await?;
    }

    Ok(())
}
