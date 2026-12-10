use laravel::event::Event;

#[derive(Event)]
pub struct ExampleEvent {
    pub id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardCreated {
    pub board_id: u64,
    pub card_id: u64,
    pub column_id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardMoved {
    pub board_id: u64,
    pub card_id: u64,
    pub column_id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardArchived {
    pub board_id: u64,
    pub card_id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardRestored {
    pub board_id: u64,
    pub card_id: u64,
}

#[derive(Event)]
#[event(broadcast(private = "boards.{board_id}"))]
pub struct CardDeleted {
    pub board_id: u64,
    pub card_id: u64,
}
