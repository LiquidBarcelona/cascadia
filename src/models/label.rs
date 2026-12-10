use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::Board;

#[model]
pub struct Label {
    pub id: u64,
    pub board_id: u64,
    pub name: String,
    pub colour: LabelColour,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub board: BelongsTo<Board>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum LabelColour {
    Green,
    Yellow,
    Orange,
    Red,
    Purple,
    Blue,
    Sky,
    Grey,
}

#[factory(Label)]
pub struct LabelFactory;

impl LabelFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Label> {
        create!(Label {
            board: Board::factory(),
            name: fake.word(),
            colour: LabelColour::Green,
        })
    }
}
