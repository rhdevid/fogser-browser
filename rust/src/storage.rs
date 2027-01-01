use std::fs;
use std::path::PathBuf;

use crate::models::PersistedState;

const STATE_FILE: &str = "fogser_state.json";

pub fn state_path() -> PathBuf {
    PathBuf::from(STATE_FILE)
}

pub fn load_state() -> PersistedState {
    fs::read_to_string(state_path())
        .ok()
        .and_then(|raw| serde_json::from_str::<PersistedState>(&raw).ok())
        .unwrap_or_default()
}

pub fn save_state(state: &PersistedState) {
    if let Ok(json) = serde_json::to_string_pretty(state) {
        let _ = fs::write(state_path(), json);
    }
}
